import { audio } from "../scripts/audiomanager.js";

export class GameOverScene extends Phaser.Scene {
    constructor() {
        super('GameOverScene');
        this.gameResult = null;
    }

    init(data) {
        this.gameResult = data;
    }

    create() {
        // 🧹 Bersihkan HUD elemen dari ronde sebelumnya
        const badge = document.getElementById('role-badge');
        if (badge) badge.remove();
        const sanityWrap = document.getElementById('sanity-wrap');
        if (sanityWrap) sanityWrap.remove();

        // Switch screen
        audio.stopAmbient();
        const gameScreen = document.getElementById('game-screen');
        const gameoverScreen = document.getElementById('gameover-screen');

        if (gameScreen) gameScreen.classList.remove('active');
        if (gameoverScreen) gameoverScreen.classList.add('active');

        const title = document.getElementById('gameover-title');
        const message = document.getElementById('gameover-message');
        const timeSurvived = document.getElementById('time-survived');

        if (this.gameResult) {
            if (title) {
                if (this.gameResult.won) {
                    title.textContent = '🎉 KALIAN LOLOS!';
                    title.className = 'win';
                } else {
                    title.textContent = '💀 GAME OVER';
                    title.className = 'lose';
                }
            }

            if (message) {
                message.textContent = this.gameResult.message || 'Permainan berakhir.';
            }

            if (timeSurvived) {
                const time = this.gameResult.timeSurvived || 0;
                const minutes = Math.floor(time / 60);
                const seconds = Math.floor(time % 60);
                timeSurvived.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            }
        }

        // Tombol kembali ke menu
        const btnBack = document.getElementById('btn-back-menu');
        if (btnBack) {
            btnBack.onclick = () => {
                // Reset state
                window.gameState = {
                    roomId: null,
                    playerId: null,
                    playerName: '',
                    isHost: false,
                    players: []
                };

                if (gameoverScreen) gameoverScreen.classList.remove('active');
                this.scene.start('MenuScene');
            };
        }
    }
}