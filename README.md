# study-chess

Pixel-accurate Next.js clone of [study-chess-silk.vercel.app](https://study-chess-silk.vercel.app/), with a real master-game database and Stockfish-powered explanations.

## Features

- Five public routes: `/`, `/games`, `/game/[id]`, `/openings`, `/play`
- Real 432,591-game SQLite corpus (PGN Mentor + Lichess opening names), indexed at build time
- Stockfish.js engine analysis and rule-based coach explanations
- Persistent `/play` session (localStorage) and Web Audio sound effects
- Chinese/English UI
- Responsive layout with outside-board coordinates
- Playwright/agent-browser visual regression against the original site (`scripts/visual-regression.mjs`)

## Setup

```bash
npm install
# download source PGN data into /tmp/pm (network required)
node scripts/fetch-data.mjs
# parse and build data/games.db (~260 MB, not committed)
node scripts/build-index.mjs
npm run build
npm start
```

The app expects `data/games.db` at runtime. Raw PGN archives and the generated database are excluded from git.

## Verification

```bash
node scripts/visual-regression.mjs          # replica vs stored originals
node scripts/visual-regression.mjs --live   # recapture original live, then diff
```

Reports are written to `audit/visual-report.md`.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS v4, chess.js, stockfish, better-sqlite3-style Node SQLite (`node:sqlite`).
