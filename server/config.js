require('dotenv').config();

module.exports = {
    server: {
        port: process.env.PORT || 3000,
        cors: {
            origin: process.env.CLIENT_URL || "http://localhost:5173",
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

        // 🔥 [x, y, w, h] — HARUS sama dengan dinding di client GameScene
        walls: [
            [750, 10, 1536, 40],      // atas
            [750, 990, 1536, 40],     // bawah
            [10, 500, 40, 1024],      // kiri
            [1490, 500, 40, 1024],    // kanan
            [400, 300, 256, 128],     // ruang tengah kiri-atas
            [1000, 300, 256, 128],    // ruang tengah kanan-atas
            [400, 700, 256, 128],     // ruang tengah kiri-bawah
            [1000, 700, 256, 128],    // ruang tengah kanan-bawah
        ],

        // Rute patrol monster (semua di area terbuka)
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
        staminaDrain: 20, // per detik saat lari
        staminaRegen: 15, // per detik saat jalan
        flashlightBattery: 100,
        flashlightDrain: 0.5, // per detik
    },

    roles: {
        TECHNICIAN: { name: 'Technician', icon: '🔧' },
        LOCKPICK: { name: 'Lockpick', icon: '🔑' },
        WATCHER: { name: 'Watcher', icon: '👁️' },
        RUNNER: { name: 'Runner', icon: '💨' },
    }
};