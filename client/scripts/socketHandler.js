// Global socket instance
let socket = null;

const SERVER_URL = window.location.hostname === 'localhost'
    ? 'http://localhost:3000'
    : window.location.origin;

export function initSocket() {
    socket = io(SERVER_URL, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5
    });

    setupSocketListeners();
    return socket;
}

function setupSocketListeners() {
    // Connection events
    socket.on('connect', () => {
        console.log('✅ Connected to server:', socket.id);
    });

    socket.on('disconnect', () => {
        console.log('❌ Disconnected from server');
        showNotification('Disconnected from server. Reconnecting...', 'error');
    });

    socket.on('reconnect', (attempt) => {
        console.log(`✅ Reconnected after ${attempt} attempts`);
        showNotification('Reconnected!', 'success');
    });

    // Error handler
    socket.on('error', (data) => {
        console.error('Socket error:', data);
        showNotification(data.message || 'An error occurred', 'error');
    });
}

export function showNotification(message, type = 'info') {
    // Simple notification system
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 1rem 2rem;
    background: ${type === 'error' ? '#c00' : type === 'success' ? '#0a0' : '#666'};
    color: white;
    border-radius: 5px;
    z-index: 9999;
    font-family: 'Courier New', monospace;
    animation: slideIn 0.3s;
  `;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

export { socket };