# AI Desktop Companion 🐾

A Tauri 2 desktop pet that lives on your screen, powered by [OpenClaw](https://github.com/openclaw/openclaw).

![Tauri](https://img.shields.io/badge/Tauri-2.0-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue) ![Rust](https://img.shields.io/badge/Rust-2021-orange)

## Features

- 🖼️ **Photo-based character** with mood states (idle/happy/thinking/sad)
- ✨ **6 special animations**: hammer, fire, lightning, spin, explode, shrink
- 🎮 **3 mini games**: dodge mouse, whack-a-mole, feed
- 💬 **Chat** with any OpenClaw agent via CLI
- 📝 **Typewriter effect** with auto-scroll speech bubble
- 🔔 **Notification server** (HTTP port 19876) for external push
- 🖥️ **System tray** with show/hide and quit
- 🪟 **Transparent always-on-top window** with drag support

## Setup

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://rustup.rs/)
- [Tauri CLI](https://v2.tauri.app/start/prerequisites/)
- [OpenClaw](https://github.com/openclaw/openclaw) (configured with at least one agent)

### Character Image

Place your character photo at `public/character.jpg` (a square image works best — it will be displayed as a circle).

### Configure Agent

Edit `src-tauri/src/lib.rs` and change the agent name in the `chat` function:

```rust
.args(["agent", "--agent", "butler", "--message", &message, "--json"])
//                          ^^^^^^ change to your agent id
```

### Run

```bash
pnpm install
pnpm tauri dev
```

## Usage

- **Double-click** the character to toggle chat input
- **Right-click** anywhere to open the game menu
- **Single-click** the character for random special animations
- **Drag** the window by clicking anywhere (except chat input)

### Push Notifications

Send notifications to the desktop pet from any script or agent:

```bash
curl -X POST http://127.0.0.1:19876/notify \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello from your agent! 👋","type":"reminder"}'
```

Types: `reminder` (happy), `alert` (urgent), `nudge` (gentle)

## Build

```bash
pnpm tauri build
```

## License

MIT
