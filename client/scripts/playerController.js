import { socket } from './socketHandler.js';

export class PlayerController {
    constructor(scene, playerSprite, isLocalPlayer = true) {
        this.scene = scene;
        this.sprite = playerSprite;
        this.isLocalPlayer = isLocalPlayer;

        // 💨 RUNNER: lebih cepat!
        const me = (window.gameState.players || []).find(p => p.id === window.gameState.playerId);
        const isRunner = me && me.role === 'RUNNER';
        this.speed = isRunner ? 200 : 160;
        this.runSpeed = isRunner ? 300 : 240;

        this.isRunning = false;
        this.rotation = 0;

        if (isLocalPlayer) {
            this.setupInput();
        }
    }

    setupInput() {
        this.cursors = this.scene.input.keyboard.createCursorKeys();
        this.keys = this.scene.input.keyboard.addKeys({
            W: Phaser.Input.Keyboard.KeyCodes.W,
            A: Phaser.Input.Keyboard.KeyCodes.A,
            S: Phaser.Input.Keyboard.KeyCodes.S,
            D: Phaser.Input.Keyboard.KeyCodes.D,
            SHIFT: Phaser.Input.Keyboard.KeyCodes.SHIFT,
            E: Phaser.Input.Keyboard.KeyCodes.E,
            F: Phaser.Input.Keyboard.KeyCodes.F,
            SPACE: Phaser.Input.Keyboard.KeyCodes.SPACE
        });
    }

    update(time, delta) {
        if (!this.isLocalPlayer) return;

        let velocityX = 0;
        let velocityY = 0;

        if (this.cursors.left.isDown || this.keys.A.isDown) velocityX = -1;
        else if (this.cursors.right.isDown || this.keys.D.isDown) velocityX = 1;

        if (this.cursors.up.isDown || this.keys.W.isDown) velocityY = -1;
        else if (this.cursors.down.isDown || this.keys.S.isDown) velocityY = 1;

        if (velocityX !== 0 && velocityY !== 0) {
            velocityX *= 0.707;
            velocityY *= 0.707;
        }

        this.isRunning = this.keys.SHIFT.isDown && (velocityX !== 0 || velocityY !== 0);
        const currentSpeed = this.isRunning ? this.runSpeed : this.speed;

        this.sprite.setVelocity(velocityX * currentSpeed, velocityY * currentSpeed);

        if (velocityX !== 0 || velocityY !== 0) {
            this.rotation = Math.atan2(velocityY, velocityX);
            this.sprite.rotation = this.rotation;
        }

        if (!this._lastUpdate || time - this._lastUpdate > 50) {
            this.sendPositionUpdate();
            this._lastUpdate = time;
        }

        if (Phaser.Input.Keyboard.JustDown(this.keys.E)) {
            this.handleInteraction();
        }

        if (Phaser.Input.Keyboard.JustDown(this.keys.F)) {
            this.toggleFlashlight();
        }
    }

    sendPositionUpdate() {
        if (!window.gameState.roomId) return;

        socket.emit('playerMove', {
            roomId: window.gameState.roomId,
            x: this.sprite.x,
            y: this.sprite.y,
            rotation: this.rotation,
            isRunning: this.isRunning
        });
    }

    handleInteraction() {
        const interactables = this.scene.interactables;
        if (!interactables) return;

        for (const obj of interactables.getChildren()) {
            const dist = Phaser.Math.Distance.Between(
                this.sprite.x, this.sprite.y, obj.x, obj.y
            );

            if (dist < 60) {
                socket.emit('interact', {
                    roomId: window.gameState.roomId,
                    targetId: obj.interactId,
                    type: obj.interactType
                });
                break;
            }
        }
    }

    toggleFlashlight() {
        socket.emit('toggleFlashlight', { roomId: window.gameState.roomId });
        this.scene.events.emit('toggleFlashlight');
    }
}