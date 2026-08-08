import { socket } from '../scripts/socketHandler.js';

export class MenuScene extends Phaser.Scene {
    constructor() {
        super('MenuScene');
    }

    create() {
        // 🧹 Bersihkan HUD elemen dari ronde sebelumnya
        const badge = document.getElementById('role-badge');
        if (badge) badge.remove();
        const sanityWrap = document.getElementById('sanity-wrap');
        if (sanityWrap) sanityWrap.remove();

        // Switch screen
        document.getElementById('loading-screen').classList.remove('active');
        document.getElementById('menu-screen').classList.add('active');
        document.getElementById('lobby-screen').classList.remove('active');
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('gameover-screen').classList.remove('active');

        this.setupMenuListeners();
        this.setupSocketListeners(); // 🔥 FIX #2: sekarang dipanggil untuk SEMUA player
    }

    setupMenuListeners() {
        const playerNameInput = document.getElementById('player-name');
        const btnCreate = document.getElementById('btn-create');
        const btnJoinToggle = document.getElementById('btn-join-toggle');
        const btnJoin = document.getElementById('btn-join');
        const joinPanel = document.getElementById('join-panel');

        btnCreate.onclick = () => {
            const name = playerNameInput.value.trim() || 'Player';
            window.gameState.playerName = name;
            console.log('📤 Emit createRoom...');
            socket.emit('createRoom', { playerName: name });
        };

        btnJoinToggle.onclick = () => {
            joinPanel.classList.toggle('hidden');
        };

        btnJoin.onclick = () => {
            const name = playerNameInput.value.trim() || 'Player';
            const roomCode = document.getElementById('room-code').value.trim().toUpperCase();

            if (!roomCode || roomCode.length !== 6) {
                alert('Masukkan kode room 6 karakter!');
                return;
            }

            window.gameState.playerName = name;
            console.log('📤 Emit joinRoom:', roomCode);
            socket.emit('joinRoom', { roomId: roomCode, playerName: name });
        };
    }

    setupSocketListeners() {
        // 🔥 FIX #3: hapus listener lama dulu biar tidak dobel saat scene restart
        socket.off('roomCreated');
        socket.off('joinedRoom');
        socket.off('playerJoined');
        socket.off('playerLeft');
        socket.off('gameStarted');

        // ---- Host berhasil buat room ----
        socket.on('roomCreated', (data) => {
            console.log('📥 roomCreated:', data);
            window.gameState.roomId = data.roomId;
            window.gameState.playerId = data.playerId;
            window.gameState.isHost = true;
            window.gameState.players = data.players;
            this.switchToLobby();
        });

        // ---- Player berhasil join room ----
        socket.on('joinedRoom', (data) => {
            console.log('📥 joinedRoom:', data);
            window.gameState.roomId = data.roomId;
            window.gameState.playerId = data.playerId;
            window.gameState.isHost = false;
            window.gameState.players = data.players;
            this.switchToLobby();
        });

        // ---- Ada player baru masuk ----
        socket.on('playerJoined', (data) => {
            console.log('📥 playerJoined:', data.players);
            window.gameState.players = data.players;
            this.updateLobbyPlayers();
        });

        // ---- Ada player keluar ----
        socket.on('playerLeft', (data) => {
            console.log('📥 playerLeft');
            window.gameState.players = data.players;
            this.updateLobbyPlayers();
        });

        // ---- 🔥 FIX #2: GAME START — sekarang SEMUA player (host & non-host) menerima ini ----
        socket.on('gameStarted', (data) => {
            console.log('📥 gameStarted! Masuk ke game...');
            window.gameState.players = data.players;
            window.gameState.mapData = data.mapData;
            window.gameState.items = data.items;

            document.getElementById('lobby-screen').classList.remove('active');
            document.getElementById('game-screen').classList.add('active');
            this.scene.start('GameScene');
        });
    }

    switchToLobby() {
        document.getElementById('menu-screen').classList.remove('active');
        document.getElementById('lobby-screen').classList.add('active');
        document.getElementById('lobby-room-code').textContent = window.gameState.roomId;

        this.updateLobbyPlayers();

        const hostControls = document.getElementById('host-controls');
        const waitingText = document.getElementById('waiting-text');

        if (window.gameState.isHost) {
            hostControls.classList.remove('hidden');
            waitingText.classList.add('hidden');
            this.setupHostControls();
        } else {
            hostControls.classList.add('hidden');
            waitingText.classList.remove('hidden');
        }
    }

    setupHostControls() {
        const btnStart = document.getElementById('btn-start');

        // pakai onclick biar tidak dobel saat dipanggil berulang
        btnStart.onclick = () => {
            console.log('📤 Emit startGame...');
            socket.emit('startGame', { roomId: window.gameState.roomId });
        };
    }

    updateLobbyPlayers() {
        const list = document.getElementById('lobby-players');
        const players = window.gameState.players || [];

        if (!list) return;

        list.innerHTML = players.map(player => `
      <li>
        <div class="player-icon">${(player.name || '?').charAt(0).toUpperCase()}</div>
        <span>${player.name}${player.id === window.gameState.playerId ? ' (You)' : ''}</span>
      </li>
    `).join('');

        document.getElementById('player-count').textContent = players.length;
        console.log(` Lobby update: ${players.length}/4 players`);
    }
}