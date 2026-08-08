import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';
import { initSocket } from './scripts/socketHandler.js';
import { audio } from './scripts/audiomanager.js';


// 🔊 Browser wajib user gesture dulu — init audio saat klik pertama
document.addEventListener('pointerdown', () => audio.init(), { once: true });

// M = mute/unmute
window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'm') {
        console.log('Mute:', audio.toggleMute());
    }
});

// Global game state
window.gameState = {
    roomId: null,
    playerId: null,
    playerName: '',
    isHost: false,
    players: [],
};

initSocket();

// Pastikan container canvas ada
let canvasParent = document.getElementById('game-canvas');
if (!canvasParent) {
    canvasParent = document.createElement('div');
    canvasParent.id = 'game-canvas';
    const gameScreen = document.getElementById('game-screen');
    if (gameScreen) gameScreen.prepend(canvasParent);
    else document.body.appendChild(canvasParent);
}

const config = {
    type: Phaser.AUTO,
    parent: 'game-canvas',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#000000',
    physics: {
        default: 'arcade',
        arcade: { gravity: { y: 0 }, debug: false }
    },
    scene: [MenuScene, GameScene, GameOverScene],
    scale: {
        mode: Phaser.Scale.NONE   // 🔥 KITA yang atur ukuran, bukan Phaser/parent
    }
};

const game = new Phaser.Game(config);
window.game = game;

// 🔥🔥 PAKSA CANVAS FULLSCREEN — terlepas dari CSS parent 🔥🔥
const canvas = game.canvas;
canvas.style.position = 'fixed';
canvas.style.top = '0';
canvas.style.left = '0';
canvas.style.width = '100vw';
canvas.style.height = '100vh';
canvas.style.zIndex = '1';

// HUD & prompt harus DI ATAS canvas
const hud = document.getElementById('game-hud');
if (hud) hud.style.zIndex = '10';
const prompt = document.getElementById('interaction-prompt');
if (prompt) prompt.style.zIndex = '11';

// Paksa ukuran game = ukuran window, kapan pun
function forceResize() {
    game.scale.resize(window.innerWidth, window.innerHeight);
}
forceResize();
window.addEventListener('resize', forceResize);

console.log('🎮 Night Shift: Escape initialized');