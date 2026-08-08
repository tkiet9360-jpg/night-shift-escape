# Night Shift: Escape

![Dashboard Overview](docs/screenshots/dashboard.png)

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js)
![Socket.IO](https://img.shields.io/badge/Socket.IO-realtime-010101?style=flat-square&logo=socket.io)
![Three.js](https://img.shields.io/badge/Three.js-3D_render-000000?style=flat-square&logo=threedotjs)
![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)
![Status](https://img.shields.io/badge/status-playable-brightgreen?style=flat-square)

Night Shift: Escape is a browser-based cooperative horror game where players work together to survive a haunted office environment, solve puzzles, manage sanity, and escape before the monster catches them.

Built as a multiplayer web game with a real-time server, this project combines a Phaser-based game client with an Express + Socket.IO backend for room-based co-op gameplay.

## 🎮 Overview

In Night Shift: Escape, players join a shared room, choose a role, and coordinate their actions to:

- survive the monster
- collect and use items
- solve environmental puzzles
- manage flashlight battery and sanity
- escape through the exit door before the timer runs out

The game mixes action, teamwork, tension, and exploration in a compact but immersive horror experience.

## ✨ Features

- Multiplayer co-op gameplay with room creation and joining
- Real-time player synchronization through Socket.IO
- Role-based gameplay with unique playstyles
- Puzzle system for fusebox and exit door progression
- Monster AI with chase and detection behavior
- Sanity system that affects survival
- Flashlight battery management
- Lobby system for hosting and starting matches
- Responsive browser-based gameplay


### Core gameplay loop

1. Create or join a room
2. Wait for players to connect
3. Start the game
4. Explore the office map
5. Solve puzzles and collect useful items
6. Survive the monster and escape

### Roles

The game assigns roles dynamically, including:

- Technician
- Lockpick
- Watcher
- Runner

Each role supports different strategic approaches during play.

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js, Express, **Socket.IO** (server-authoritative) |
| 3D Client | **Three.js** (first-person, shadows, fog) |
| Audio | **Web Audio API** — fully synthesized SFX |
| Pathfinding | Custom **A\*** grid implementation |
| Build/Dev | Vite |
| Deploy | Render / Railway (single-service) |

## 📁 Project Structure

```text
client/          # Phaser game client and UI
server/          # Express + Socket.IO backend
server/entities/ # Player, monster, and item logic
server/maps/     # Game map and level data
server/puzzles/  # Puzzle logic
server/rooms/    # Room and session management
```

## 🚀 Getting Started

Make sure you have the following installed:

- Node.js 18 or newer
- npm

### Installation

Clone the repository:

```bash
git clone https://github.com/salimz-arch/night-shift-escape.git
cd night-shift-escape

npm install
```

### Run the game

Start both the server and client in development mode:

```bash
npm run dev
```

This will launch:

- Server: http://localhost:3000
- Client: http://localhost:5173

### Alternative commands

Run the server separately:

```bash
npm run dev:server
```

Run the client separately:

```bash
npm run dev:client
```

### Production build

```bash
npm run build
```

## 🎮 Controls

| Key | Action |
|-----|--------|
| `WASD` / Joystick | Move |
| `Mouse` / Touch drag | Look around |
| `Shift` | Run *(the monster hears running!)* |
| `E` / ✋ | Interact |
| `F` | Toggle flashlight |
| `R` | Use battery |
| `Q` | Role ability |
| `M` | Mute |
## 🧠 How to Play

1. Open the game in your browser
2. Enter your player name
3. Create a room or join an existing one using a room code
4. Start the game from the lobby
5. Coordinate with teammates to gather items and solve puzzles
6. Survive the monster and reach the exit

## 🏗️ Development Notes

This project is structured as a lightweight multiplayer game prototype with separate client and server logic. The server is responsible for game state, room management, and real-time events, while the client handles rendering, input, UI, and local scene management.

## 🤝 Contributing

Contributions are welcome. If you want to improve the game, feel free to:

- open an issue
- submit a pull request
- suggest new gameplay ideas or balance improvements




