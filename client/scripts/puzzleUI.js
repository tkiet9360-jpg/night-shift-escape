export class PuzzleUI {
    constructor(scene) {
        this.scene = scene;
        this.modal = document.getElementById('puzzle-modal');
        this.content = document.getElementById('puzzle-content');
        this.closeBtn = this.modal.querySelector('.modal-close');

        this.setupListeners();
    }

    setupListeners() {
        this.closeBtn.addEventListener('click', () => this.hide());
        this.modal.addEventListener('click', (e) => {
            if (e.target === this.modal) this.hide();
        });
    }

    show(puzzleData) {
        this.modal.classList.remove('hidden');
        this.renderPuzzle(puzzleData);
    }

    hide() {
        this.modal.classList.add('hidden');
    }

    renderPuzzle(puzzleData) {
        switch (puzzleData.type) {
            case 'fuse':
                this.renderFusePuzzle(puzzleData);
                break;
            case 'door':
                this.renderDoorPuzzle(puzzleData);
                break;
            default:
                this.content.innerHTML = '<p>Unknown puzzle type</p>';
        }
    }

    renderFusePuzzle(data) {
        const installedHTML = data.data.installedFuses
            .map(color => `<div class="fuse-slot filled ${color}">${color}</div>`)
            .join('');

        const emptySlots = data.data.requiredFuses.length - data.data.installedFuses.length;
        const emptyHTML = Array(emptySlots)
            .fill('<div class="fuse-slot empty">?</div>')
            .join('');

        this.content.innerHTML = `
      <div class="puzzle fuse-puzzle">
        <h2>⚡ Fuse Box</h2>
        <p>Install fuses in the correct order</p>
        ${data.data.hint
                ? `<p style="color:#ffcc00;margin:8px 0;">🔧 Technician hint: fuse berikutnya = <b>${data.data.hint.toUpperCase()}</b></p>`
                : ''}
        
        <div class="fuse-container">
          <div class="fuse-slots">
            ${installedHTML}
            ${emptyHTML}
          </div>
          
          <div class="fuse-inventory">
            <h3>Your Fuses:</h3>
            <div class="inventory-fuses" id="puzzle-fuse-inventory">
              <!-- Fuses will be inserted here -->
            </div>
          </div>
        </div>
        
        ${data.data.solved ? '<p class="solved-text">✅ SOLVED!</p>' : ''}
      </div>
    `;

        // Render player's fuses from inventory
        this.renderPlayerFuses(data);
    }

    renderPlayerFuses(puzzleData) {
        const container = document.getElementById('puzzle-fuse-inventory');
        if (!container) return;

        // Get player inventory from game state
        const inventory = window.gameState.currentInventory || [];
        const fuses = inventory.filter(item => item.type === 'fuse');

        if (fuses.length === 0) {
            container.innerHTML = '<p class="no-fuses">No fuses in inventory</p>';
            return;
        }

        container.innerHTML = fuses.map(fuse => `
      <div class="fuse-item ${fuse.color}" data-id="${fuse.id}" data-color="${fuse.color}">
        <div class="fuse-icon">${fuse.color.toUpperCase()}</div>
        <button class="btn-use-fuse">Use</button>
      </div>
    `).join('');

        // Add click handlers
        container.querySelectorAll('.btn-use-fuse').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const fuseEl = e.target.closest('.fuse-item');
                const fuseId = fuseEl.dataset.id;
                this.useFuseOnPuzzle(fuseId, puzzleData.puzzleId);
            });
        });
    }

    useFuseOnPuzzle(fuseId, puzzleId) {
        import('./socketHandler.js').then(({ socket }) => {
            socket.emit('useItem', {
                roomId: window.gameState.roomId,
                itemId: fuseId,
                targetId: puzzleId
            });

            // Close puzzle - akan di-reopen jika belum solved
            this.hide();
        });
    }

    renderDoorPuzzle(data) {
        const playerHasKey = window.gameState.currentInventory?.some(
            i => i.id === 'key_exit'
        );

        this.content.innerHTML = `
      <div class="puzzle door-puzzle">
        <h2>🚪 Exit Door</h2>
        <p>${data.data.locked ? 'The door is locked. Find the right key!' : 'Door is unlocked!'}</p>
        
        <div class="door-status">
          ${data.data.solved
                ? '<div class="status-unlocked">🔓 UNLOCKED - ESCAPE!</div>'
                : '<div class="status-locked">🔒 LOCKED</div>'}
        </div>
        
        ${!data.data.solved && playerHasKey
                ? `<button class="btn-use-key" id="btn-use-exit-key">Use Exit Key</button>`
                : !data.data.solved
                    ? '<p class="hint">Hint: You need an Exit Key</p>'
                    : ''}
      </div>
    `;

        // Add use key handler
        const useKeyBtn = document.getElementById('btn-use-exit-key');
        if (useKeyBtn) {
            useKeyBtn.addEventListener('click', () => {
                import('./socketHandler.js').then(({ socket }) => {
                    socket.emit('useItem', {
                        roomId: window.gameState.roomId,
                        itemId: 'key_exit',
                        targetId: data.puzzleId
                    });
                    this.hide();
                });
            });
        }
    }
}