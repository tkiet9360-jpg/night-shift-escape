import { socket } from '../scripts/socketHandler.js';
import { PlayerController } from '../scripts/playerController.js';
import { PuzzleUI } from '../scripts/puzzleUI.js';
import { audio } from '../scripts/audiomanager.js';

const ROLE_META = {
    TECHNICIAN: { icon: '🔧', name: 'Technician', desc: 'Passive: hint fuse berikutnya di puzzle' },
    LOCKPICK: { icon: '🔑', name: 'Lockpick', desc: 'Q dekat pintu: congkel tanpa key (6s)' },
    WATCHER: { icon: '👁️', name: 'Watcher', desc: 'Q: lihat monster tembus dinding (3s)' },
    RUNNER: { icon: '💨', name: 'Runner', desc: 'Passive: gerak lebih cepat' },
};

export class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
        this.localPlayer = null;
        this.otherPlayers = new Map();
        this.monster = null;
        this.interactables = null;
        this.items = null;
        this.puzzleUI = null;
        this.lightingEnabled = true;
        this.timer = 900;
        this.monsterDistance = Infinity;
        this.stepTimer = 0;
        this.heartbeatTimer = 0;
        this.myRole = null;
        this.watcherActiveUntil = 0;
        this.watcherCooldownUntil = 0;
        this.watcherMarker = null;
        // 🧠 Sanity
        this.mySanity = 100;
        this.flashlightOn = true;
        this.whisperTimer = 0;
        this.hallucTimer = 0;
    }

    preload() { this.createPlaceholderTextures(); }

    createPlaceholderTextures() {
        ['player', 'other_player', 'monster', 'wall', 'floor', 'puzzle',
            'key', 'battery', 'fuse_red', 'fuse_blue', 'fuse_yellow', 'note', 'lighting'
        ].forEach(key => { if (this.textures.exists(key)) this.textures.remove(key); });

        let g = this.make.graphics({ add: false });
        g.fillStyle(0x00ff00, 1); g.fillCircle(16, 16, 14);
        g.lineStyle(2, 0xffffff, 1); g.strokeCircle(16, 16, 14);
        g.generateTexture('player', 32, 32); g.destroy();

        g = this.make.graphics({ add: false });
        g.fillStyle(0x0066ff, 1); g.fillCircle(16, 16, 14);
        g.generateTexture('other_player', 32, 32); g.destroy();

        g = this.make.graphics({ add: false });
        g.fillStyle(0xff0000, 1); g.fillCircle(20, 20, 18);
        g.generateTexture('monster', 40, 40); g.destroy();

        g = this.make.graphics({ add: false });
        g.fillStyle(0x333344, 1); g.fillRect(0, 0, 64, 64);
        g.lineStyle(2, 0x222233, 1); g.strokeRect(0, 0, 64, 64);
        g.generateTexture('wall', 64, 64); g.destroy();

        g = this.make.graphics({ add: false });
        g.fillStyle(0x1a1a1a, 1); g.fillRect(0, 0, 64, 64);
        g.lineStyle(1, 0x202020, 1); g.strokeRect(0, 0, 64, 64);
        g.generateTexture('floor', 64, 64); g.destroy();

        g = this.make.graphics({ add: false });
        g.fillStyle(0x666666, 1); g.fillRect(0, 0, 64, 64);
        g.generateTexture('puzzle', 64, 64); g.destroy();

        this.createItemTexture('key', 0xffcc00);
        this.createItemTexture('battery', 0xffff00);
        this.createItemTexture('fuse_red', 0xff0000);
        this.createItemTexture('fuse_blue', 0x0066ff);
        this.createItemTexture('fuse_yellow', 0xffee00);
        this.createItemTexture('note', 0xffffff);
    }

    createItemTexture(id, color) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(color, 1); g.fillCircle(12, 12, 10);
        g.lineStyle(2, 0xffffff, 0.8); g.strokeCircle(12, 12, 10);
        g.generateTexture(id, 24, 24); g.destroy();
    }

    create() {
        console.log('🎬 GameScene create() dimulai...');

        this.debugText = this.add.text(16, 16, '⏳ Loading...', {
            fontSize: '18px', color: '#00ff00', backgroundColor: '#000000', padding: { x: 10, y: 10 }
        }).setScrollFactor(0).setDepth(9999);

        this.scale.resize(window.innerWidth, window.innerHeight);
        this.time.delayedCall(100, () => this.scale.resize(window.innerWidth, window.innerHeight));
        this.time.delayedCall(500, () => this.scale.resize(window.innerWidth, window.innerHeight));

        const steps = [
            ['world', () => this.setupWorld()],
            ['localPlayer', () => this.spawnLocalPlayer()],
            ['otherPlayers', () => this.spawnOtherPlayers()],
            ['items', () => this.spawnItems()],
            ['monster', () => this.spawnMonster()],
            ['lighting', () => this.setupLighting()],
            ['camera', () => this.setupCamera()],
            ['puzzleUI', () => { if (document.getElementById('puzzle-modal')) this.puzzleUI = new PuzzleUI(this); }],
            ['sockets', () => this.setupSocketListeners()],
            ['inventory', () => this.updateInventoryUI()],
            ['audio', () => { audio.startAmbient(); }],
            ['sanityHUD', () => this.setupSanityHUD()],
        ];

        for (const [name, fn] of steps) {
            try {
                fn();
                console.log('✅ OK:', name);
                this.debugText.setText('⏳ ' + name + '...');
            } catch (e) {
                console.error('❌ CRASH di step "' + name + '":', e);
                this.debugText.setText('❌ ERROR: ' + name + '\n' + e.message)
                    .setColor('#ff0000').setBackgroundColor('#330000');
                return;
            }
        }

        this.keyL = this.input.keyboard.addKey('L');
        this.keyQ = this.input.keyboard.addKey('Q');
        this.keyR = this.input.keyboard.addKey('R');
        this.setupRole();
        this.debugText.setText('✅ GAME OK — WASD/L/Q/R/M/F');
        console.log('🎬 GameScene create() SELESAI');
    }

    // ============ 🎭 ROLE ============
    setupRole() {
        const me = (window.gameState.players || []).find(p => p.id === window.gameState.playerId);
        this.myRole = me && me.role;
        const meta = ROLE_META[this.myRole] || { icon: '❓', name: 'None', desc: '' };

        let badge = document.getElementById('role-badge');
        if (!badge) {
            badge = document.createElement('div');
            badge.id = 'role-badge';
            badge.style.cssText = 'position:fixed;left:20px;bottom:120px;z-index:10;background:rgba(0,0,0,0.8);border:2px solid #cc0000;padding:8px 14px;color:#fff;font-family:monospace;font-size:14px;border-radius:4px;';
            document.body.appendChild(badge);
        }
        badge.textContent = `${meta.icon} ${meta.name}`;
        badge.title = meta.desc;

        const banner = this.add.text(this.cameras.main.width / 2, 180,
            `${meta.icon} Kamu adalah ${meta.name}!\n${meta.desc}`,
            { fontSize: '22px', color: '#ffcc00', stroke: '#000000', strokeThickness: 4, align: 'center' }
        ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
        this.tweens.add({ targets: banner, alpha: 0, delay: 3500, duration: 800, onComplete: () => banner.destroy() });
    }

    useAbility() {
        const now = Date.now();

        if (this.myRole === 'WATCHER') {
            if (now < this.watcherCooldownUntil) {
                this.showAbilityMessage(`Cooldown ${Math.ceil((this.watcherCooldownUntil - now) / 1000)}s`, '#ff6600');
                return;
            }
            this.watcherActiveUntil = now + 3000;
            this.watcherCooldownUntil = now + 30000;
            this.showAbilityMessage('👁️ Watcher Vision aktif!', '#00ccff');
            return;
        }

        if (this.myRole === 'LOCKPICK') {
            const map = window.gameState.mapData;
            if (!map || !map.puzzles || !map.puzzles.exit_door) return;
            const door = map.puzzles.exit_door;
            const dist = Phaser.Math.Distance.Between(this.localPlayer.sprite.x, this.localPlayer.sprite.y, door.x, door.y);
            if (dist < 70) {
                socket.emit('useAbility', { roomId: window.gameState.roomId, targetId: 'exit_door' });
            } else {
                this.showAbilityMessage('Dekat exit door dulu!', '#ff6600');
            }
            return;
        }

        if (this.myRole === 'TECHNICIAN') { this.showAbilityMessage('Buka fuse box (E) untuk hint!', '#ffcc00'); return; }
        if (this.myRole === 'RUNNER') { this.showAbilityMessage('Kamu Runner — Shift buat lari!', '#ffcc00'); return; }
    }

    updateWatcher() {
        const now = Date.now();
        const active = now < this.watcherActiveUntil && this.monster;

        if (active && !this.watcherMarker) {
            this.watcherMarker = this.add.circle(0, 0, 26, 0xff0000, 0)
                .setStrokeStyle(3, 0xff0000).setDepth(1003);
        }
        if (this.watcherMarker) {
            if (active) {
                this.watcherMarker.setVisible(true);
                this.watcherMarker.setPosition(this.monster.sprite.x, this.monster.sprite.y);
            } else {
                this.watcherMarker.setVisible(false);
            }
        }
    }

    showAbilityMessage(text, color = '#ffcc00') {
        const t = this.add.text(this.cameras.main.width / 2, 150, text, {
            fontSize: '20px', color: color, stroke: '#000000', strokeThickness: 4
        }).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
        this.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 600, onComplete: () => t.destroy() });
    }

    // ============ 🧠 SANITY ============
    setupSanityHUD() {
        if (document.getElementById('sanity-wrap')) return;
        const wrap = document.createElement('div');
        wrap.id = 'sanity-wrap';
        wrap.style.cssText = 'position:fixed;left:20px;bottom:190px;z-index:10;background:rgba(0,0,0,0.75);padding:8px 12px;border-radius:5px;font-family:monospace;color:#fff;font-size:14px;';
        wrap.innerHTML = '🧠 <div style="display:inline-block;width:150px;height:12px;background:#222;border-radius:3px;vertical-align:middle;overflow:hidden;"><div id="sanity-bar" style="height:100%;width:100%;background:linear-gradient(90deg,#ff00ff,#9900cc);transition:width .3s;"></div></div>';
        document.body.appendChild(wrap);
    }

    updateSanityEffects(delta) {
        const s = this.mySanity;

        // 👂 Bisikan saat sanity < 50
        this.whisperTimer -= delta;
        if (s < 50 && this.whisperTimer <= 0) {
            this.whisperTimer = 4000 + Math.random() * 5000;
            audio.playWhisper();
        }

        // 🌀 Distorsi kamera saat sanity < 30
        if (s < 30) {
            const zoom = 1 + Math.sin(this.time.now / 300) * 0.015;
            this.cameras.main.setZoom(zoom);
            if (Math.random() < 0.005) this.cameras.main.shake(120, 0.004);
        } else {
            this.cameras.main.setZoom(1);
        }

        // 👤 Halusinasi bayangan saat sanity < 30
        this.hallucTimer -= delta;
        if (s < 30 && this.hallucTimer <= 0) {
            this.hallucTimer = 6000 + Math.random() * 6000;
            this.spawnHallucination();
        }
    }

    spawnHallucination() {
        const angle = Math.random() * Math.PI * 2;
        const dist = 250 + Math.random() * 150;
        const x = this.localPlayer.sprite.x + Math.cos(angle) * dist;
        const y = this.localPlayer.sprite.y + Math.sin(angle) * dist;

        const ghost = this.add.sprite(x, y, 'monster')
            .setAlpha(0).setDepth(1001).setTint(0x000000); // bayangan hitam
        audio.playWhisper();

        this.tweens.add({
            targets: ghost, alpha: 0.6, duration: 300, yoyo: true,
            onComplete: () => ghost.destroy()
        });
    }
    // ============ ================ ============

    setupWorld() {
        const map = window.gameState.mapData;
        const ts = map.tileSize;
        const s = ts / 64;

        for (let tx = 0; tx < map.cols; tx++)
            for (let ty = 0; ty < map.rows; ty++)
                this.add.image(tx * ts + ts / 2, ty * ts + ts / 2, 'floor').setScale(s);

        this.walls = this.physics.add.staticGroup();
        map.walls.forEach(([tx, ty]) => {
            this.walls.create(tx * ts + ts / 2, ty * ts + ts / 2, 'wall').setScale(s).refreshBody();
        });

        this.interactables = this.physics.add.staticGroup();
        const fb = this.interactables.create(map.puzzles.fusebox.x, map.puzzles.fusebox.y, 'puzzle');
        fb.interactId = 'fusebox'; fb.interactType = 'puzzle'; fb.setScale(s); fb.setTint(0xffff00);

        const ed = this.interactables.create(map.puzzles.exit_door.x, map.puzzles.exit_door.y, 'puzzle');
        ed.interactId = 'exit_door'; ed.interactType = 'puzzle'; ed.setScale(s); ed.setTint(0x00ff00);

        this.interactionPrompt = document.getElementById('interaction-prompt');
    }

    spawnLocalPlayer() {
        const map = window.gameState.mapData;
        const players = window.gameState.players || [];
        const myData = players.find(p => p.id === window.gameState.playerId) || { name: 'You' };
        const idx = Math.max(0, players.findIndex(p => p.id === window.gameState.playerId));
        const spawn = (map.spawns && map.spawns[idx]) || map.spawns[0] || { x: 100, y: 100 };

        const sprite = this.physics.add.sprite(spawn.x, spawn.y, 'player');
        sprite.setCollideWorldBounds(true);
        this.physics.add.collider(sprite, this.walls);

        const label = this.add.text(spawn.x, spawn.y - 30, myData.name + ' (You)', {
            fontSize: '14px', color: '#00ff00', stroke: '#000000', strokeThickness: 3
        }).setOrigin(0.5);

        this.localPlayer = { sprite, label, controller: new PlayerController(this, sprite, true) };
    }

    spawnOtherPlayers() {
        (window.gameState.players || []).forEach((playerData) => {
            if (playerData.id === window.gameState.playerId) return;
            const sprite = this.physics.add.sprite(playerData.x || 200, playerData.y || 200, 'other_player');
            sprite.setCollideWorldBounds(true);
            this.physics.add.collider(sprite, this.walls);
            const label = this.add.text(sprite.x, sprite.y - 30, playerData.name, {
                fontSize: '14px', color: '#0066ff', stroke: '#000000', strokeThickness: 3
            }).setOrigin(0.5);
            this.otherPlayers.set(playerData.id, { sprite, label, data: playerData });
        });
    }

    spawnItems() {
        this.items = this.physics.add.staticGroup();
        if (!window.gameState.items) return;
        window.gameState.items.forEach(itemData => {
            const texture = itemData.type === 'fuse' ? `fuse_${itemData.color}` : itemData.type;
            const sprite = this.items.create(itemData.x, itemData.y, texture);
            sprite.itemData = itemData;
            this.physics.add.overlap(this.localPlayer.sprite, sprite, () => this.handleItemPickup(sprite));
        });
    }

    spawnMonster() {
        const map = window.gameState.mapData;
        const ms = map.monsterSpawn || { x: 700, y: 850 };
        this.monster = { sprite: this.physics.add.sprite(ms.x, ms.y, 'monster'), state: 'patrol' };
        this.dangerOverlay = this.add.rectangle(
            this.cameras.main.width / 2, this.cameras.main.height / 2,
            this.cameras.main.width, this.cameras.main.height, 0xff0000, 0
        ).setScrollFactor(0).setDepth(1001);
    }

    setupCamera() {
        const map = window.gameState.mapData;
        const W = map.cols * map.tileSize;
        const H = map.rows * map.tileSize;
        this.cameras.main.setBounds(0, 0, W, H);
        this.physics.world.setBounds(0, 0, W, H);
        this.cameras.main.startFollow(this.localPlayer.sprite, true, 0.1, 0.1);
    }

    setupLighting() {
        const w = this.scale.width;
        const h = this.scale.height;
        this.lightCanvas = document.createElement('canvas');
        this.lightCanvas.width = w;
        this.lightCanvas.height = h;
        this.lightTexture = this.textures.addCanvas('lighting', this.lightCanvas);
        this.darkness = this.add.image(w / 2, h / 2, 'lighting')
            .setScrollFactor(0).setDepth(1000).setOrigin(0.5, 0.5);
    }

    updateLighting() {
        if (Phaser.Input.Keyboard.JustDown(this.keyL)) {
            this.lightingEnabled = !this.lightingEnabled;
        }

        if (!this.lightingEnabled) { this.darkness.setVisible(false); return; }
        this.darkness.setVisible(true);

        const w = this.scale.width;
        const h = this.scale.height;
        if (this.lightCanvas.width !== w || this.lightCanvas.height !== h) {
            this.lightCanvas.width = w;
            this.lightCanvas.height = h;
        }

        const ctx = this.lightCanvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.93)';
        ctx.fillRect(0, 0, w, h);

        const cam = this.cameras.main;

        // 🔦 Lubang senter HANYA jika senter NYALA
        if (this.flashlightOn) {
            const sx = (this.localPlayer.sprite.x - cam.scrollX) * cam.zoom;
            const sy = (this.localPlayer.sprite.y - cam.scrollY) * cam.zoom;
            ctx.globalCompositeOperation = 'destination-out';
            const gradient = ctx.createRadialGradient(sx, sy, 40, sx, sy, 220);
            gradient.addColorStop(0, 'rgba(0,0,0,1)');
            gradient.addColorStop(0.6, 'rgba(0,0,0,0.85)');
            gradient.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(sx, sy, 220, 0, Math.PI * 2);
            ctx.fill();
        }

        this.otherPlayers.forEach(other => {
            const ox = (other.sprite.x - cam.scrollX) * cam.zoom;
            const oy = (other.sprite.y - cam.scrollY) * cam.zoom;
            const g2 = ctx.createRadialGradient(ox, oy, 10, ox, oy, 80);
            g2.addColorStop(0, 'rgba(0,0,0,0.9)');
            g2.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g2;
            ctx.beginPath();
            ctx.arc(ox, oy, 80, 0, Math.PI * 2);
            ctx.fill();
        });

        if (this.monster) {
            const mx = (this.monster.sprite.x - cam.scrollX) * cam.zoom;
            const my = (this.monster.sprite.y - cam.scrollY) * cam.zoom;
            const dist = Phaser.Math.Distance.Between(
                this.localPlayer.sprite.x, this.localPlayer.sprite.y,
                this.monster.sprite.x, this.monster.sprite.y
            );
            if (dist < 300) {
                const g3 = ctx.createRadialGradient(mx, my, 5, mx, my, 60);
                g3.addColorStop(0, 'rgba(0,0,0,0.7)');
                g3.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g3;
                ctx.beginPath();
                ctx.arc(mx, my, 60, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.globalCompositeOperation = 'source-over';
        this.lightTexture.refresh();
    }

    setupSocketListeners() {
        ['playerMoved', 'monsterUpdate', 'monsterAwake', 'playerKilled', 'timerUpdate',
            'itemPickedUp', 'puzzleUpdate', 'interactionResult', 'gameEnded', 'itemUsed',
            'abilityResult', 'sanityUpdate', 'flashlightToggled'
        ].forEach(ev => socket.off(ev));

        socket.on('itemUsed', (data) => {
            if (data.playerId === window.gameState.playerId) {
                window.gameState.currentInventory = data.inventory;
                this.updateInventoryUI();
                if (data.result) {
                    if (data.result.puzzleSolved) audio.playPuzzleSolved();
                    if (data.result.message) this.showAbilityMessage(data.result.message);
                }
            }
        });

        socket.on('playerMoved', (data) => {
            const other = this.otherPlayers.get(data.playerId);
            if (other) {
                other.sprite.setPosition(data.x, data.y);
                if (data.rotation !== undefined) other.sprite.rotation = data.rotation;
                other.label.setPosition(data.x, data.y - 30);
            }
        });

        socket.on('monsterUpdate', (data) => {
            if (!this.monster) return;
            this.monster.sprite.setPosition(data.x, data.y);
            this.monster.state = data.state;
            const dist = Phaser.Math.Distance.Between(
                this.localPlayer.sprite.x, this.localPlayer.sprite.y, data.x, data.y
            );
            this.monsterDistance = dist;
            this.dangerOverlay.setAlpha(Math.max(0, 1 - dist / 400) * 0.3);
        });

        socket.on('monsterAwake', () => {
            audio.playGrowl();
            const warn = this.add.text(this.cameras.main.width / 2, 120,
                '👹 MONSTER TERBANGUN... JANGAN BERISIK!',
                { fontSize: '28px', color: '#ff0000', stroke: '#000000', strokeThickness: 4 }
            ).setOrigin(0.5).setScrollFactor(0).setDepth(1002);
            this.tweens.add({ targets: warn, alpha: 0, delay: 2500, duration: 1000, onComplete: () => warn.destroy() });
        });

        socket.on('playerKilled', (data) => {
            audio.playJumpscare();
            const icon = data.cause === 'insanity' ? '🤯' : '💀';
            if (data.playerId === window.gameState.playerId) {
                this.localPlayer.sprite.setTint(0xff0000).setAlpha(0.5);
                this.showAbilityMessage(data.cause === 'insanity' ? '🤯 Kamu kehilangan akal sehat!' : '💀 Ketangkap monster!', '#ff0000');
            } else {
                const other = this.otherPlayers.get(data.playerId);
                if (other) {
                    other.sprite.setTint(0xff0000).setAlpha(0.5);
                    other.label.setText(`${icon} ${other.data.name}`);
                }
            }
        });

        socket.on('timerUpdate', (data) => {
            this.timer = data.timer;
            this.updateTimerDisplay();
        });

        socket.on('itemPickedUp', (data) => {
            if (data.playerId === window.gameState.playerId) {
                audio.playPickup();
                window.gameState.currentInventory = data.inventory;
                this.updateInventoryUI();
            }
            this.items.getChildren().forEach(sprite => {
                if (sprite.itemData && sprite.itemData.id === data.itemId) sprite.destroy();
            });
        });

        socket.on('puzzleUpdate', (data) => console.log('🧩 Puzzle updated:', data));

        socket.on('interactionResult', (data) => {
            if (data.playerId === window.gameState.playerId && data.result.success) {
                if (this.puzzleUI) this.puzzleUI.show({ puzzleId: data.targetId, ...data.result });
            }
        });

        socket.on('abilityResult', (data) => {
            if (data.message) this.showAbilityMessage(data.message);
        });

        // 🧠 SANITY UPDATE dari server
        socket.on('sanityUpdate', (data) => {
            if (data.playerId !== window.gameState.playerId) return;
            this.mySanity = data.sanity;
            this.flashlightOn = data.flashlightOn;

            const sb = document.getElementById('sanity-bar');
            if (sb) sb.style.width = data.sanity + '%';
            const fb = document.getElementById('flashlight-bar');
            if (fb) fb.style.width = data.flashlightBattery + '%';
        });

        // 🔦 Toggle senter (feedback instan dari server)
        socket.on('flashlightToggled', (data) => {
            if (data.playerId === window.gameState.playerId) {
                this.flashlightOn = data.on;
            }
        });

        socket.on('gameEnded', (data) => this.scene.start('GameOverScene', data));
    }

    update(time, delta) {
        if (!this.localPlayer) return;

        this.localPlayer.controller.update(time, delta);
        this.localPlayer.label.setPosition(this.localPlayer.sprite.x, this.localPlayer.sprite.y - 30);

        this.updateLighting();
        this.checkInteractionPrompt();

        // 🎭 Q ability + watcher marker
        if (Phaser.Input.Keyboard.JustDown(this.keyQ)) this.useAbility();
        this.updateWatcher();

        // 🔋 R = pakai battery
        if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
            const inv = window.gameState.currentInventory || [];
            const bat = inv.find(i => i.type === 'battery');
            if (bat) {
                socket.emit('useItem', { roomId: window.gameState.roomId, itemId: bat.id, targetId: 'self' });
            } else {
                this.showAbilityMessage('Tidak ada battery!', '#ff6600');
            }
        }

        // 🧠 Sanity effects
        this.updateSanityEffects(delta);

        // 👣 Footstep
        const body = this.localPlayer.sprite.body;
        if (body) {
            const moving = (body.velocity.x !== 0 || body.velocity.y !== 0);
            if (moving) {
                this.stepTimer += delta;
                const interval = this.localPlayer.controller.isRunning ? 260 : 400;
                if (this.stepTimer >= interval) {
                    this.stepTimer = 0;
                    audio.playFootstep(this.localPlayer.controller.isRunning);
                }
            } else {
                this.stepTimer = 0;
            }
        }

        // 💓 Heartbeat
        if (this.monsterDistance < 450) {
            const interval = 300 + (this.monsterDistance / 450) * 900;
            this.heartbeatTimer += delta;
            if (this.heartbeatTimer >= interval) {
                this.heartbeatTimer = 0;
                audio.playHeartbeat();
            }
        } else {
            this.heartbeatTimer = 0;
        }
    }

    checkInteractionPrompt() {
        let near = false;
        this.interactables.getChildren().forEach(obj => {
            const dist = Phaser.Math.Distance.Between(
                this.localPlayer.sprite.x, this.localPlayer.sprite.y, obj.x, obj.y
            );
            if (dist < 60) near = true;
        });
        if (this.interactionPrompt) this.interactionPrompt.classList.toggle('hidden', !near);
    }

    handleItemPickup(sprite) {
        if (!sprite.itemData) return;
        socket.emit('pickupItem', { roomId: window.gameState.roomId, itemId: sprite.itemData.id });
    }

    updateInventoryUI() {
        const inventoryEl = document.getElementById('inventory');
        if (!inventoryEl) return;
        const inventory = window.gameState.currentInventory || [];
        let html = '';
        for (let i = 0; i < 10; i++) {
            const item = inventory[i];
            html += item
                ? `<div class="inventory-slot" title="${item.name}">${this.getItemIcon(item)}</div>`
                : `<div class="inventory-slot empty"></div>`;
        }
        inventoryEl.innerHTML = html;
    }

    getItemIcon(item) {
        if (item.type === 'fuse' && item.color) {
            return { red: '🔴', blue: '🔵', yellow: '🟡' }[item.color] || '🔌';
        }
        return { key: '🔑', battery: '🔋', note: '📄', health: '❤️' }[item.type] || '❓';
    }

    updateTimerDisplay() {
        const minutes = Math.floor(this.timer / 60);
        const seconds = Math.floor(this.timer % 60);
        const timerEl = document.getElementById('timer-display');
        if (timerEl) timerEl.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        if (timerEl) {
            const parent = timerEl.parentElement;
            parent.classList.remove('warning', 'danger');
            if (this.timer < 60) parent.classList.add('danger');
            else if (this.timer < 180) parent.classList.add('warning');
        }
    }
}