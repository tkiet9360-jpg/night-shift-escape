const GameSession = require('./GameSession');
const config = require('../config');
const { v4: uuidv4 } = require('uuid');

class RoomManager {
    constructor() {
        this.rooms = new Map();
        this.io = null;
    }

    setIO(io) {
        this.io = io;
    }

    generateRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No I, O, 0, 1 (confusing)
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += chars[Math.floor(Math.random() * chars.length)];
        }
        // Pastikan tidak duplikat
        if (this.rooms.has(code)) return this.generateRoomCode();
        return code;
    }

    createRoom(socket, hostName) {
        if (this.getTotalPlayerCount() > 1000) {
            throw new Error('Server is full. Please try again later.');
        }

        const roomId = this.generateRoomCode();
        const room = new GameSession(roomId, socket.id, this.io);

        room.addPlayer(socket.id, hostName);
        this.rooms.set(roomId, room);

        // Auto cleanup jika room kosong setelah 10 menit
        room.setCleanupTimer(() => {
            if (room.getPlayerCount() === 0) {
                this.destroyRoom(roomId);
            }
        }, config.game.roomCleanupTime);

        return room;
    }

    addPlayerToRoom(roomId, socket, playerName) {
        const room = this.rooms.get(roomId);

        if (!room) {
            throw new Error('Room not found');
        }

        if (room.state !== 'lobby') {
            throw new Error('Game already in progress');
        }

        if (room.getPlayerCount() >= config.game.maxPlayers) {
            throw new Error('Room is full');
        }

        const player = room.addPlayer(socket.id, playerName);
        return { room, player };
    }

    getRoom(roomId) {
        return this.rooms.get(roomId);
    }

    removePlayerFromAllRooms(playerId) {
        for (const [roomId, room] of this.rooms.entries()) {
            if (room.hasPlayer(playerId)) {
                room.removePlayer(playerId);

                // Jika room kosong, hancurkan
                if (room.getPlayerCount() === 0) {
                    this.destroyRoom(roomId);
                }

                return { roomId, room };
            }
        }
        return null;
    }

    destroyRoom(roomId) {
        const room = this.rooms.get(roomId);
        if (room) {
            room.cleanup();
            this.rooms.delete(roomId);
            console.log(`[Room] Destroyed: ${roomId}`);
        }
    }

    getActiveRoomCount() {
        return this.rooms.size;
    }

    getTotalPlayerCount() {
        let total = 0;
        for (const room of this.rooms.values()) {
            total += room.getPlayerCount();
        }
        return total;
    }
}

module.exports = new RoomManager();