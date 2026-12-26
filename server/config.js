require('dotenv').config();

module.exports = {
    server: {
        port: process.env.PORT || 3000,
        cors: {
            // The client and Socket.IO are served from one origin in production.
            // Allow same-origin deployment without requiring a separate CLIENT_URL.
            origin: process.env.CLIENT_URL || true,
            methods: ["GET", "POST"],
            credentials: true
        }
    },

    game: {
        maxPlayers: 4,
        minPlayers: 1,
        gameDuration: 900, // 15 menit dalam detik
        lobbyCountdown: 10, // 10 detik sebelum start
        roomCleanupTime: 600000, // 10 menit (ms)
    },

    monster: {
        speed: 120,
        chaseSpeed: 180,
        visionRange: 300,
        visionAngle: 90, // derajat
        damageCooldown: 2000, // ms
    },

    map: {
        tileSize: 50,
        cols: 30,
        rows: 20,
        walls: [
            [750, 10, 1536, 40],
            [750, 990, 1536, 40],
            [10, 500, 40, 1024],
            [1490, 500, 40, 1024],
            [400, 300, 256, 128],
            [1000, 300, 256, 128],
            [400, 700, 256, 128],
            [1000, 700, 256, 128],
        ],
        patrolPoints: [
            { x: 750, y: 500 },
            { x: 1300, y: 500 },
            { x: 750, y: 150 },
            { x: 200, y: 500 },
            { x: 1300, y: 850 },
            { x: 750, y: 850 },
        ],
    },

    player: {
        speed: 160,
        runSpeedMultiplier: 1.5,
        maxStamina: 100,
        staminaDrain: 20,
        staminaRegen: 15,
        flashlightBattery: 100,
        flashlightDrain: 0.5,
    },

    roles: {
        TECHNICIAN: { name: 'Technician', icon: '🔧' },
        LOCKPICK: { name: 'Lockpick', icon: '🔑' },
        WATCHER: { name: 'Watcher', icon: '👁️' },
        RUNNER: { name: 'Runner', icon: '💨' },
    }
};
