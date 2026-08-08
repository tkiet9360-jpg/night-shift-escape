const config = require('../config');
const Pathfinding = require('../utils/pathfinding');
const officeMap = require('../maps/officemap');

class Monster {
    constructor() {
        this.x = 0;
        this.y = 0;
        this.speed = config.monster.speed;
        this.chaseSpeed = config.monster.chaseSpeed;
        this.state = 'patrol';
        this.target = null;
        this.visionRange = config.monster.visionRange;
        this.visionAngle = config.monster.visionAngle;
        this.lastKnownPos = null;
        this.searchTimer = 0;
        this.direction = 0;
        this.damageCooldown = 0;

        this.gracePeriod = 20;
        this.awakeAnnounced = false;

        // ✅ BARU: grid dari MAP ASCII
        this.grid = new Pathfinding(officeMap.cols, officeMap.rows, officeMap.tileSize);
        officeMap.walls.forEach(([tx, ty]) => this.grid.blocked.add(tx + ',' + ty));

        this.patrolPoints = officeMap.patrolPoints;
        this.currentPatrolIndex = 0;

        this.path = [];
        this.repathTimer = 0;
    }

    spawn(x, y) {
        this.x = x;
        this.y = y;
    }

    update(players, dt) {
        const events = [];

        this.damageCooldown = Math.max(0, this.damageCooldown - dt);
        this.repathTimer -= dt;

        // Grace period: patrol saja, tidak bisa chase
        if (this.gracePeriod > 0) {
            this.gracePeriod -= dt;
            this.patrolMove(dt, this.speed * 0.7);

            if (this.gracePeriod <= 0 && !this.awakeAnnounced) {
                this.awakeAnnounced = true;
                events.push({ type: 'awake' });
            }
            return events;
        }

        switch (this.state) {
            case 'patrol':
                this.patrolMove(dt, this.speed * 0.7);
                this.checkVision(players);
                break;

            case 'suspicious':
                this.moveToPoint(this.lastKnownPos, dt, this.speed);
                if (this.path.length === 0 && this.distanceTo(this.lastKnownPos) < 50) {
                    this.state = 'search';
                    this.searchTimer = 5;
                }
                this.checkVision(players);
                break;

            case 'chase':
                if (this.target && this.target.alive) {
                    // 🔥 Kejar lewat JALUR A*, bukan garis lurus!
                    this.moveToPoint({ x: this.target.x, y: this.target.y }, dt, this.chaseSpeed, true);

                    const dist = this.distanceTo(this.target);
                    if (dist < 40 && this.damageCooldown <= 0) {
                        this.target.damage(100);
                        this.damageCooldown = 2;
                        events.push({ type: 'kill', playerId: this.target.id });
                        this.target = null;
                        this.state = 'search';
                        this.searchTimer = 3;
                    }

                    if (dist > 500) {
                        this.state = 'search';
                        this.searchTimer = 8;
                    }
                } else {
                    this.state = 'search';
                    this.searchTimer = 5;
                }
                this.checkVision(players);
                break;

            case 'search':
                this.searchTimer -= dt;
                if (this.searchTimer <= 0) {
                    this.state = 'patrol';
                    this.target = null;
                    this.path = [];
                } else {
                    this.wander(dt);
                }
                this.checkVision(players);
                break;
        }

        return events;
    }

    patrolMove(dt, speed) {
        const target = this.patrolPoints[this.currentPatrolIndex];
        this.moveToPoint(target, dt, speed);

        if (this.distanceTo(target) < 30) {
            this.currentPatrolIndex = (this.currentPatrolIndex + 1) % this.patrolPoints.length;
            this.path = [];
        }
    }

    // 🔥 Minta jalur A* ke titik target, lalu ikuti
    moveToPoint(point, dt, speed, aggressiveRepath = false) {
        if (!point) return;

        if (this.repathTimer <= 0 || this.path.length === 0) {
            this.path = this.grid.findPath(this.x, this.y, point.x, point.y);
            this.repathTimer = aggressiveRepath ? 0.3 : 0.8; // chase = repath lebih sering
        }

        this.followPath(dt, speed);
    }

    followPath(dt, speed) {
        if (this.path.length === 0) return;

        const node = this.path[0];
        const dx = node.x - this.x;
        const dy = node.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 10) {
            this.path.shift();
            return;
        }

        this.direction = Math.atan2(dy, dx);
        this.x += (dx / dist) * speed * dt;
        this.y += (dy / dist) * speed * dt;
    }

    wander(dt) {
        if (!this.lastKnownPos) {
            this.state = 'patrol';
            return;
        }

        const angle = Date.now() * 0.001;
        const t = {
            x: this.lastKnownPos.x + Math.cos(angle) * 100,
            y: this.lastKnownPos.y + Math.sin(angle) * 100
        };
        this.moveToPoint(t, dt, this.speed * 0.5);
    }

    checkVision(players) {
        for (const player of players) {
            if (!player.alive) continue;

            const dist = this.distanceTo(player);

            // Lari = ketahuan dari jauh
            if (player.isRunning && dist < this.visionRange * 1.5) {
                this.startChase(player);
                return;
            }

            if (dist > this.visionRange) continue;

            const angleToPlayer = Math.atan2(player.y - this.y, player.x - this.x);
            const angleDiff = Math.abs(this.normalizeAngle(angleToPlayer - this.direction));
            const halfAngle = (this.visionAngle / 2) * (Math.PI / 180);

            if (angleDiff < halfAngle) {
                this.startChase(player);
                return;
            }
        }
    }

    startChase(player) {
        this.target = player;
        this.state = 'chase';
        this.lastKnownPos = { x: player.x, y: player.y };
        this.path = [];        // 🔥 paksa hitung jalur baru
        this.repathTimer = 0;
    }

    distanceTo(entity) {
        if (!entity) return Infinity;
        const dx = entity.x - this.x;
        const dy = entity.y - this.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    normalizeAngle(angle) {
        while (angle > Math.PI) angle -= 2 * Math.PI;
        while (angle < -Math.PI) angle += 2 * Math.PI;
        return angle;
    }
}

module.exports = Monster;