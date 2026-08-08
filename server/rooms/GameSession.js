const Player = require('../entities/Player');
const Monster = require('../entities/Monster');
const Item = require('../entities/Item');
const puzzleHandler = require('../puzzles/puzzleHandler');
const officeMap = require('../maps/officemap');
const config = require('../config');

class GameSession {
    constructor(id, hostId, io) {
        this.id = id;
        this.host = hostId;
        this.io = io;
        this.players = new Map();
        this.items = new Map();
        this.puzzles = new Map();
        this.monster = null;
        this.state = 'lobby';
        this.timer = config.game.gameDuration;
        this.tickInterval = null;
        this.cleanupTimer = null;
        this.createdAt = Date.now();
    }

    addPlayer(playerId, name) {
        const player = new Player(playerId, name);
        this.players.set(playerId, player);
        return player;
    }

    removePlayer(playerId) { this.players.delete(playerId); }
    hasPlayer(playerId) { return this.players.has(playerId); }
    getPlayer(playerId) { return this.players.get(playerId); }
    getPlayerCount() { return this.players.size; }

    getPlayersList() {
        const list = [];
        for (const player of this.players.values()) {
            list.push({
                id: player.id, name: player.name, role: player.role,
                alive: player.alive, x: player.x, y: player.y
            });
        }
        return list;
    }

    setCleanupTimer(callback, delay) {
        if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
        this.cleanupTimer = setTimeout(callback, delay);
    }

    startGame() {
        if (this.state !== 'lobby') return;

        this.state = 'playing';
        this.assignRoles();
        this.spawnItems();
        this.spawnPuzzles();
        this.spawnMonster();
        this.startGameLoop();

        console.log(`[Room ${this.id}] Game started with ${this.getPlayerCount()} players`);
    }

    assignRoles() {
        const roles = Object.keys(config.roles);
        const shuffled = roles.sort(() => Math.random() - 0.5);
        let i = 0;
        for (const player of this.players.values()) {
            player.role = shuffled[i % shuffled.length];
            i++;
        }
    }

    // 🔥 Item dari MAP
    spawnItems() {
        officeMap.items.forEach(spawn => {
            const item = new Item(spawn.id, spawn.type, spawn);
            this.items.set(spawn.id, item);
        });
    }

    // 🔥 Puzzle dari MAP
    spawnPuzzles() {
        const fb = officeMap.puzzles.fusebox;
        this.puzzles.set('fusebox', {
            id: 'fusebox', type: 'fuse', x: fb.x, y: fb.y,
            solved: false,
            requiredFuses: ['red', 'blue', 'yellow'],
            installedFuses: []
        });

        const ex = officeMap.puzzles.exit_door;
        this.puzzles.set('exit_door', {
            id: 'exit_door', type: 'door', x: ex.x, y: ex.y,
            locked: true, requires: ['key_exit'], solved: false
        });
    }

    // 🔥 Monster dari MAP
    spawnMonster() {
        this.monster = new Monster();
        this.monster.spawn(officeMap.monsterSpawn.x, officeMap.monsterSpawn.y);
    }

    startGameLoop() {
        this.tickInterval = setInterval(() => this.tick(), 50);
    }

    tick() {
        if (this.state !== 'playing') return;

        const dt = 0.05;

        this.timer -= dt;
        if (this.timer <= 0) {
            this.endGame(false, 'Time is up! The building collapsed!');
            return;
        }

        if (this.monster) {
            const playerArray = Array.from(this.players.values()).filter(p => p.alive);
            const events = this.monster.update(playerArray, dt);

            if (events && events.length > 0) {
                for (const event of events) {
                    if (event.type === 'kill') {
                        const player = this.players.get(event.playerId);
                        if (player) {
                            player.alive = false;
                            this.io.to(this.id).emit('playerKilled', {
                                playerId: event.playerId,
                                playerName: player.name
                            });
                        }
                    } else if (event.type === 'awake') {
                        this.io.to(this.id).emit('monsterAwake');
                    }
                }
            }

            this.io.to(this.id).emit('monsterUpdate', {
                x: this.monster.x, y: this.monster.y,
                state: this.monster.state,
                targetId: this.monster.target ? this.monster.target.id : null
            });
        }

        // 🧠 SANITY SYSTEM
        this.sanityTimer -= dt;
        const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);

        for (const p of alivePlayers) {
            const inDark = !p.flashlightOn || p.flashlightBattery <= 0;

            let drain = 0;
            if (inDark) drain += 2;
            if (this.monster) {
                const md = Math.hypot(this.monster.x - p.x, this.monster.y - p.y);
                if (md < 300) drain += 3 * (1 - md / 300);
            }

            let regen = 0;
            if (!inDark) regen += 1.5;
            const nearMate = alivePlayers.some(o => o !== p && Math.hypot(o.x - p.x, o.y - p.y) < 150);
            if (nearMate) regen += 1;

            p.sanity = Math.max(0, Math.min(100, p.sanity + (regen - drain) * dt));

            if (p.sanity <= 0) {
                p.alive = false;
                this.io.to(this.id).emit('playerKilled', {
                    playerId: p.id, playerName: p.name, cause: 'insanity'
                });
            }
        }

        if (this.sanityTimer <= 0) {
            this.sanityTimer = 0;
            for (const p of alivePlayers) {
                this.io.to(this.id).emit('sanityUpdate', {
                    playerId: p.id,
                    sanity: Math.round(p.sanity),
                    flashlightOn: p.flashlightOn,
                    flashlightBattery: Math.round(p.flashlightBattery)
                });
            }
        }

        this.checkWinCondition();
        this.checkLoseCondition();

        if (Math.floor(this.timer) !== Math.floor(this.timer + dt)) {
            this.io.to(this.id).emit('timerUpdate', { timer: Math.floor(this.timer) });
        }
    }

    checkWinCondition() {
        const exitPuzzle = this.puzzles.get('exit_door');
        if (exitPuzzle && exitPuzzle.solved) {
            const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);
            if (alivePlayers.length > 0) {
                this.endGame(true, `${alivePlayers.length} players escaped!`);
            }
        }
    }

    checkLoseCondition() {
        const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);
        if (alivePlayers.length === 0) {
            this.endGame(false, 'All players are dead!');
        }
    }

    endGame(won, message) {
        this.state = 'finished';
        clearInterval(this.tickInterval);

        this.io.to(this.id).emit('gameEnded', {
            won, message,
            timeSurvived: config.game.gameDuration - this.timer,
            players: this.getPlayersList()
        });

        console.log(`[Room ${this.id}] Game ended: ${won ? 'WIN' : 'LOSE'} - ${message}`);
    }

    handleInteraction(playerId, targetId, type) {
        const player = this.players.get(playerId);
        if (!player || !player.alive) {
            return { success: false, message: 'Player not found or dead' };
        }

        if (type === 'puzzle') {
            const puzzle = this.puzzles.get(targetId);
            if (!puzzle) return { success: false, message: 'Puzzle not found' };
            return puzzleHandler.handleInteraction(player, puzzle);
        }

        return { success: false, message: 'Unknown interaction type' };
    }

    pickupItem(playerId, itemId) {
        const player = this.players.get(playerId);
        const item = this.items.get(itemId);

        if (!player || !player.alive) return { success: false, message: 'Player not found' };
        if (!item || item.pickedUp) return { success: false, message: 'Item not available' };

        player.inventory.push(item.serialize());
        item.pickedUp = true;
        item.pickedUpBy = playerId;

        return { success: true };
    }

    useItem(playerId, itemId, targetId) {
        const player = this.players.get(playerId);
        if (!player) return { success: false };

        const itemIndex = player.inventory.findIndex(i => i.id === itemId);
        if (itemIndex === -1) return { success: false, message: 'Item not in inventory' };

        const item = player.inventory[itemIndex];

        // 🔋 BATTERY: pakai ke diri sendiri (targetId 'self')
        if (targetId === 'self' && item.type === 'battery') {
            player.inventory.splice(itemIndex, 1);
            player.flashlightBattery = 100;
            player.flashlightOn = true;
            return { success: true, message: '🔋 Senter terisi penuh!' };
        }

        const puzzle = this.puzzles.get(targetId);
        if (!puzzle) return { success: false, message: 'Invalid target' };

        const result = puzzleHandler.useItemOnPuzzle(item, puzzle);

        if (result.success) {
            if (item.consumable) player.inventory.splice(itemIndex, 1);
            this.io.to(this.id).emit('puzzleUpdate', { puzzleId: puzzle.id, puzzle });
        }

        return result;
    }

    // 🎭 Handle role abilities
    handleAbility(playerId, targetId) {
        const player = this.players.get(playerId);
        if (!player || !player.alive) return { success: false };

        // 🔑 LOCKPICK: congkel exit door tanpa key (6 detik)
        if (player.role === 'LOCKPICK' && targetId === 'exit_door') {
            const door = this.puzzles.get('exit_door');
            if (!door || door.solved) return { success: false, message: 'Door already open' };
            if (this.lockpicking) return { success: false, message: 'Already picking the lock...' };

            this.lockpicking = true;
            setTimeout(() => {
                this.lockpicking = false;
                if (this.state !== 'playing') return;

                const d = this.puzzles.get('exit_door');
                if (d && !d.solved) {
                    d.locked = false;
                    d.solved = true;
                    this.io.to(this.id).emit('puzzleUpdate', { puzzleId: d.id, puzzle: d });
                    this.io.to(this.id).emit('abilityResult', {
                        playerId, success: true,
                        message: '🔓 LOCKPICK BERHASIL! PINTU KELUAR TERBUKA!'
                    });
                }
            }, 6000);

            return { success: true, message: '🔧 Mengcongkel pintu... (6 detik)' };
        }

        return { success: false, message: 'Ability tidak bisa dipakai di sini' };
    }

    // 🔥 Kirim MAP ke client biar dunia sinkron dengan server
    getMapData() {
        return {
            tileSize: officeMap.tileSize,
            cols: officeMap.cols,
            rows: officeMap.rows,
            walls: officeMap.walls,
            spawns: officeMap.spawns,
            puzzles: officeMap.puzzles,
            monsterSpawn: officeMap.monsterSpawn
        };
    }

    getItemsState() {
        const items = [];
        for (const item of this.items.values()) {
            if (!item.pickedUp) items.push(item.serialize());
        }
        return items;
    }

    cleanup() {
        if (this.tickInterval) clearInterval(this.tickInterval);
        if (this.cleanupTimer) clearTimeout(this.cleanupTimer);
    }
}

module.exports = GameSession;