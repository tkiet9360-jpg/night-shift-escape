const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const cors = require('cors');
const config = require('./config');
const roomManager = require('./rooms/RoomManager');

const app = express();
app.use(cors(config.server.cors));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: config.server.cors });

roomManager.setIO(io);

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        activeRooms: roomManager.getActiveRoomCount(),
        totalPlayers: roomManager.getTotalPlayerCount()
    });
});

// In production, serve the Vite build from this same origin as Socket.IO.
const clientBuildPath = path.join(__dirname, '..', 'dist');
const clientIndexPath = path.join(clientBuildPath, 'index.html');

// Handle the homepage explicitly before static middleware. This avoids
// directory/index redirects and guarantees the game entry point is served.
app.get(['/', '/index.html'], (req, res, next) => {
    res.sendFile(clientIndexPath, (error) => {
        if (error) {
            console.error('[client] Failed to serve built index.html:', error.message);
            next(error);
        }
    });
});

app.use(express.static(clientBuildPath));
app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io/')) return next();
    res.sendFile(path.join(clientBuildPath, 'index.html'), (error) => {
        if (error) next(error);
    });
});

io.on('connection', (socket) => {
    console.log(`[+] Player connected: ${socket.id}`);

    // ============ CREATE ROOM ============
    socket.on('createRoom', ({ playerName }) => {
        try {
            const room = roomManager.createRoom(socket, playerName);
            socket.join(room.id);
            socket.emit('roomCreated', {
                roomId: room.id,
                playerId: socket.id,
                players: room.getPlayersList()
            });
            console.log(`[Room ${room.id}] Created by ${playerName} | Players: ${room.getPlayerCount()}`);
        } catch (error) {
            console.error('[createRoom] Error:', error.message);
            socket.emit('error', { message: error.message });
        }
    });

    // ============ JOIN ROOM ============
    socket.on('joinRoom', ({ roomId, playerName }) => {
        try {
            const { room, player } = roomManager.addPlayerToRoom(roomId, socket, playerName);
            socket.join(roomId);
            socket.emit('joinedRoom', {
                roomId: room.id,
                playerId: socket.id,
                players: room.getPlayersList()
            });
            io.to(roomId).emit('playerJoined', {
                player: player,
                players: room.getPlayersList()
            });
            console.log(`[Room ${roomId}] ${playerName} joined | Players: ${room.getPlayerCount()}`);
        } catch (error) {
            console.error('[joinRoom] Error:', error.message);
            socket.emit('error', { message: error.message });
        }
    });

    // ============ START GAME (host only) ============
    socket.on('startGame', ({ roomId }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        if (room.host !== socket.id) {
            socket.emit('error', { message: 'Only host can start the game' });
            return;
        }
        if (room.getPlayerCount() < config.game.minPlayers) {
            socket.emit('error', { message: `Need at least ${config.game.minPlayers} players` });
            return;
        }
        room.startGame();
        io.to(roomId).emit('gameStarted', {
            players: room.getPlayersList(),
            mapData: room.getMapData(),
            items: room.getItemsState()
        });
        console.log(`[Room ${roomId}] 🎮 GAME STARTED`);
    });

    // ============ PLAYER MOVE ============
    socket.on('playerMove', ({ roomId, x, y, rotation, isRunning }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        const player = room.getPlayer(socket.id);
        if (!player) return;
        player.updatePosition(x, y, rotation, isRunning);
        socket.to(roomId).emit('playerMoved', {
            playerId: socket.id, x, y, rotation, isRunning
        });
    });

    // ============ INTERACT ============
    socket.on('interact', ({ roomId, targetId, type }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        const result = room.handleInteraction(socket.id, targetId, type);
        io.to(roomId).emit('interactionResult', {
            playerId: socket.id, targetId, type, result
        });
    });

    // ============ PICKUP ITEM ============
    socket.on('pickupItem', ({ roomId, itemId }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        const result = room.pickupItem(socket.id, itemId);
        if (result.success) {
            io.to(roomId).emit('itemPickedUp', {
                playerId: socket.id,
                itemId,
                inventory: room.getPlayer(socket.id).inventory
            });
        } else {
            socket.emit('error', { message: result.message });
        }
    });

    // ============ USE ITEM ============
    socket.on('useItem', ({ roomId, itemId, targetId }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        const result = room.useItem(socket.id, itemId, targetId);
        io.to(roomId).emit('itemUsed', {
            playerId: socket.id, itemId, targetId, result,
            inventory: room.getPlayer(socket.id).inventory
        });
    });

    // ============ USE ABILITY (Role) ============
    socket.on('useAbility', ({ roomId, targetId }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        const result = room.handleAbility(socket.id, targetId);
        io.to(roomId).emit('abilityResult', { playerId: socket.id, targetId, ...result });
    });

    // ============ TOGGLE FLASHLIGHT ============
    socket.on('toggleFlashlight', ({ roomId }) => {
        const room = roomManager.getRoom(roomId);
        if (!room) return;
        const player = room.getPlayer(socket.id);
        if (!player) return;
        if (player.flashlightBattery > 0) {
            player.flashlightOn = !player.flashlightOn;
        } else {
            player.flashlightOn = false;
        }
        io.to(roomId).emit('flashlightToggled', {
            playerId: socket.id,
            on: player.flashlightOn,
            battery: player.flashlightBattery
        });
    });

    // ============ DISCONNECT ============
    socket.on('disconnect', () => {
        console.log(`[-] Player disconnected: ${socket.id}`);
        const result = roomManager.removePlayerFromAllRooms(socket.id);
        if (result) {
            io.to(result.roomId).emit('playerLeft', {
                playerId: socket.id,
                players: result.room.getPlayersList()
            });
        }
    });
});

server.listen(config.server.port, () => {
    console.log(`🎮 Server running on port ${config.server.port}`);
});
