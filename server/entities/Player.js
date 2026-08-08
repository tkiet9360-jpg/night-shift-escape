const config = require('../config');

class Player {
    constructor(id, name) {
        this.id = id;
        this.name = name;
        this.role = null;
        this.x = 100;
        this.y = 100;
        this.rotation = 0;
        this.alive = true;
        this.isRunning = false;
        this.inventory = [];
        this.stamina = config.player.maxStamina;
        this.flashlightBattery = config.player.flashlightBattery;
        this.flashlightOn = true;
        this.sanity = 100;
        this.lastMoveTime = Date.now();
    }

    updatePosition(x, y, rotation, isRunning) {
        this.x = x;
        this.y = y;
        this.rotation = rotation;
        this.isRunning = isRunning;
        this.lastMoveTime = Date.now();

        // Update stamina
        if (isRunning) {
            this.stamina = Math.max(0, this.stamina - config.player.staminaDrain * 0.05);
        } else {
            this.stamina = Math.min(
                config.player.maxStamina,
                this.stamina + config.player.staminaRegen * 0.05
            );
        }

        // Flashlight battery drain
        if (this.flashlightOn) {
            this.flashlightBattery = Math.max(
                0,
                this.flashlightBattery - config.player.flashlightDrain * 0.05
            );
        }
    }

    toggleFlashlight() {
        if (this.flashlightBattery > 0) {
            this.flashlightOn = !this.flashlightOn;
        }
        return this.flashlightOn;
    }

    damage(amount) {
        this.sanity = Math.max(0, this.sanity - amount);
        if (this.sanity <= 0) {
            this.alive = false;
        }
        return this.alive;
    }

    addItem(item) {
        if (this.inventory.length < 10) { // Max 10 items
            this.inventory.push(item);
            return true;
        }
        return false;
    }

    removeItem(itemId) {
        const index = this.inventory.findIndex(i => i.id === itemId);
        if (index !== -1) {
            return this.inventory.splice(index, 1)[0];
        }
        return null;
    }

    hasItem(itemId) {
        return this.inventory.some(i => i.id === itemId);
    }

    serialize() {
        return {
            id: this.id,
            name: this.name,
            role: this.role,
            x: this.x,
            y: this.y,
            rotation: this.rotation,
            alive: this.alive,
            isRunning: this.isRunning,
            inventory: this.inventory,
            stamina: this.stamina,
            flashlightBattery: this.flashlightBattery,
            flashlightOn: this.flashlightOn,
            sanity: this.sanity
        };
    }
}

module.exports = Player;