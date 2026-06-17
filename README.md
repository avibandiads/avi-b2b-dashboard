# B2B Monthly Stats Dashboard

A self-contained funnel dashboard that turns a **B2B Sales Tracker** Google Sheet
and **Meta (Facebook) ad spend** into the month → week → day breakdown used by
RoofIgnite's B2B Monthly Stats board — same ~70 metric columns, same KPI
red/yellow/green coloring, same click-to-drill into the underlying leads.

Built for Avi (RoofIgnite mentee). Port of RoofIgnite's `b2b-monthly-stats`
module into a tiny Node + Express app.

## Quick start

```bash
npm install
npm start          # → http://localhost:3000
```

The sheet is pre-configured, so funnel metrics work immediately. To get the
**ad-spend / cost columns**, add your Facebook credentials — see
**[SETUP_FOR_AVI.md](SETUP_FOR_AVI.md)** for the full walkthrough.

```bash
cp .env.example .env   # then fill in META_ACCESS_TOKEN + META_AD_ACCOUNT_ID
```

## What's where

| File | Purpose |
|---|---|
| `config.js` | All settings + env vars |
| `lib/stats.js` | Metric engine (the funnel math) |
| `lib/sheet.js` | Reads the tracker (CSV export, or Sheets API) |
| `lib/meta.js` | Pulls daily Meta ad insights |
| `server.js` | Express API + serves the UI |
| `public/` | The dashboard front-end |
| `thresholds.json` | KPI color targets |
| `SETUP_FOR_AVI.md` | Step-by-step setup incl. Facebook token |
| `CLAUDE.md` | Project guide for AI assistants |

## API

- `GET /api/stats` — months + weeks (+ thresholds)
- `GET /api/daily?start=&end=` — per-day rows for a week
- `GET /api/drill?metric=&start=&end=` — underlying lead records for a cell
- `GET /api/meta-debug` — verify the Facebook token + ad account
- `GET /api/health` — liveness

## Deploy

Any Node host. On Render: New Web Service → build `npm install`, start
`npm start`, add the env vars from `.env`. See SETUP_FOR_AVI.md §4.
