# SparkDots

An installable PC desktop clone of always-on AI agents (**Dots**) with a **Gemini-inspired UI**, cute customizable bots, **isolated per-bot browsers and computers**, **24/7 background task scheduling**, **easy app connectors**, and **permission-gated PC control**.

## Features

- **Cute Customizable Bots (Dots)** — Comes with 4 starter bots (*Mochi*, *Nova*, *Pip*, *Atlas*) and a **Bot Studio** to create custom bots with animated SVG avatars (shape, color, eyes, blush, glasses, headphones, crown, antenna), personality prompts, memory, and action policies (`auto`, `ask`, `handoff`).
- **Gemini-Inspired Desktop UI** — Sleek dark aurora aesthetic with soft blue/violet/pink accents, rounded pill inputs, collapsible sidebar, activity badges, and instant bot switching.
- **Dedicated Browser per Bot** — Every bot uses its own isolated Chromium session (`persist:bot-<id>`) via Electron `<webview>`. Cookies, logins, and tabs stay strictly separate so you can watch or take over anytime.
- **Dedicated Computer per Bot** — Every bot gets its own isolated workspace folder (`<userData>/computers/<botId>`) with a built-in file manager, code/note editor, and sandboxed shell terminal.
- **24/7 Background Scheduler** — Minimizes to the system tray and keeps running recurring tasks on intervals (1m, 5m, 15m, 1h, daily) with live activity logs (`running`, `scheduled`, `completed`).
- **Easy App Connectors Hub** — Plug in GitHub, Gmail, Slack, Discord, Notion, Google Drive, Google Calendar, or any custom REST/MCP webhook with simple token/URL setup and connection testing.
- **Permission-Gated Local PC Control** — Off by default per bot. When enabled, bots can inspect CPU/RAM/OS stats, read/write clipboard, launch desktop apps/URLs, and run approved commands with an explicit **Ask First** confirmation dialog.
- **Flexible AI Brain** — Supports **Gemini API**, **OpenAI API**, **Anthropic Claude API**, **Ollama (local)**, plus a built-in **Demo Mode** so it works out of the box with no API key.

## Quick Start

```bash
git clone https://github.com/shauryamishra654123/sparkdots.git
cd sparkdots
npm install
npm start
```

## Build Installable PC App (`.exe`)

To package SparkDots into a Windows installer (`release/SparkDots-Setup-1.0.0.exe`):

```bash
npm run dist:win
```

For macOS (`.dmg`) or Linux (`.AppImage`):

```bash
npm run dist:mac
npm run dist:linux
```

## Architecture

```text
sparkdots/
├── package.json
├── assets/
│   └── icon.svg
└── src/
    ├── main/
    │   ├── main.js            # Electron window, system tray, IPC, lifecycle
    │   ├── preload.js         # Secure contextBridge API
    │   ├── botEngine.js       # Bot store, memory, 24/7 scheduler, activity log
    │   ├── computerManager.js # Per-bot isolated workspace folder & shell
    │   ├── pcControl.js       # Permission-gated local PC automation
    │   ├── connectorHub.js    # App & custom MCP/webhook connectors
    │   └── llmClient.js       # Gemini / OpenAI / Anthropic / Ollama / Demo
    └── renderer/
        ├── index.html         # Gemini-inspired desktop shell
        ├── styles.css         # Dark aurora theme & animations
        ├── botAvatars.js      # Cute animated SVG bot generator
        └── app.js             # Full interactive UI & per-bot <webview>
```

## License

MIT
