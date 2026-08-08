class Item {
    constructor(id, type, data = {}) {
        this.id = id;
        this.type = type; // key, battery, fuse, note, health
        this.x = data.x || 0;
        this.y = data.y || 0;
        this.name = data.name || 'Unknown Item';
        this.description = data.description || '';
        this.color = data.color || null;
        this.content = data.content || null; // For notes
        this.consumable = data.consumable !== false; // Default true
        this.pickedUp = false;
        this.pickedUpBy = null;
    }

    serialize() {
        return {
            id: this.id,
            type: this.type,
            x: this.x,
            y: this.y,
            name: this.name,
            description: this.description,
            color: this.color,
            content: this.content,
            consumable: this.consumable
        };
    }
}

module.exports = Item;