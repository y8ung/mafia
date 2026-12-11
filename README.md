# MafiaRegistry

Official family registry + live Discord roster.

## Architecture

- **Frontend**: React + Vite → deployed to **GitHub Pages** (static).
- **Backend**: Express (`server.ts`) → deployed to **Render** (`https://mafia-e6uj.onrender.com`).
- **Static fallback**: `data/roster.json` is copied to `public/roster.json` at build time,
  so the site still shows the last known roster when Render is asleep.

## Data flow
