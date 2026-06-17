# CLAUDE.md — project guide for AI assistants

This is a standalone **B2B Monthly Stats dashboard**. It's a faithful port of
RoofIgnite's `b2b-monthly-stats` module (originally Next.js/TypeScript on
Cloudflare) into a tiny, dependency-light **Node + Express** app so it runs and
deploys anywhere with `npm start`. Owner: Avi (a RoofIgnite mentee).

## What it does

Reads a **B2B Sales Tracker** Google Sheet + pulls **Meta (Facebook) ad spend**
live, then renders a top-to-bottom funnel breakdown (month → week → day) with
~70 metric columns and KPI threshold coloring (green/yellow/red). Clicking a
count cell opens a drill-down of the underlying lead rows.

## Architecture (data flow)

```
Google Sheet (B2B Sales Tracker)  ──┐
   lib/sheet.js  (CSV export, or Sheets API if GOOGLE_SHEETS_API_KEY set)
                                     ├─►  lib/stats.js  ──►  server.js (Express API)  ──►  public/app.js (UI)
Meta Graph API (account insights) ──┘
   lib/meta.js   (daily spend/impressions/clicks/link clicks)
```

- **`config.js`** — all tunables + env vars. Defaults point at Avi's live sheet.
- **`lib/sheet.js`** — returns the tracker tab as a raw 2D array. Uses the public
  CSV export by default (the sheet is shared "anyone with the link"); switches to
  the Google Sheets API when `GOOGLE_SHEETS_API_KEY` is set.
- **`lib/meta.js`** — `fetchDailyInsights()` hits `act_<id>/insights` with
  `level=account`, `time_increment=1`, fields `spend,impressions,clicks,
  inline_link_clicks`. Returns `[]` (graceful) if no token, so funnel metrics
  still render.
- **`lib/stats.js`** — the metric engine. **This is the heart of the system and
  the part to treat as canonical.** It classifies each tracker row, buckets into
  month/week/day, and derives every ratio. Do not "simplify" the qualification
  logic — it intentionally mirrors RoofIgnite exactly (see Definitions below).
- **`server.js`** — Express. Endpoints: `/api/stats`, `/api/daily`, `/api/drill`,
  `/api/meta-debug`, `/api/health`. Caches upstream pulls for `CACHE_SECONDS`.
- **`public/`** — `index.html` + `styles.css` + `app.js`. `app.js` builds the
  table; its `COLUMNS` array is the source of truth for column order/labels and
  must stay aligned with the keys `lib/stats.js` emits.
- **`thresholds.json`** — KPI targets for the coloring. `direction:"higher"` =
  bigger is better; `"lower"` = smaller is better. green ≥ target, yellow ≥ 70%,
  else red.

## Key definitions (ported verbatim from RoofIgnite — keep these exact)

- **Lead** = any tracker row with a parseable `Date`.
- **Qualified lead** = `Paper Qualified` == "Yes".
- **Confirmed set** = `Setting Status` == "Confirmed".
- **Show** = a **Closer is assigned** AND `Sales Status` == "Show". (The closer
  gate is deliberate — without a name in the Closer column, shows count as 0.)
- **Close** = `Outcome` == "Won" AND `Pricing / Pitch` > 0.
- **Pending** = closer assigned, `Sales Status` blank, and appt date ≥ today.
- **No-shows** = Total appts − Shows − Pending (derived, never counted directly).
- **Weeks** bucket by day-of-month: 1–7, 8–14, 15–21, 22–end.
- Cohort bucketing only (by lead intake date). RoofIgnite's cash-basis lens was
  dropped because Avi doesn't track per-deal collection dates yet.

Columns are matched **by header name** (see `SALES_TRACKER_COLS` in
`lib/stats.js`), so extra/reordered columns in the sheet don't matter; a missing
column just reads as empty.

## Config that matters

- Sheet is at `config.sheet` (id `1YBO_x1d17_...`, tab `RooflgnIte All`, gid
  `608076989`, header row index `12` = row 13). Data rows start at row 15.
- Meta creds: `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID` in `.env`.
- Year defaults to the current calendar year (`STATS_YEAR` to override).

## Common changes

- **Tune KPI colors** → edit `thresholds.json`.
- **Add/remove a column** → add the key in `lib/stats.js` `buildStatRow()` and a
  matching `COLUMNS` entry in `public/app.js` (and, if it should color, a
  `thresholds.json` line). Keep the group spans in `GROUP_DEFS` summing to
  `COLUMNS.length`.
- **Point at a different sheet** → change `SHEET_ID`/`SHEET_GID`/`SHEET_TAB` in
  `.env`. If columns are named the same, nothing else changes.
- **Verify a change** → `npm start`, hit `/api/stats` (JSON) and the page.

## Gotchas

- The sheet must stay shared **"anyone with the link can view"** for the no-key
  CSV path to work. If it's made private, set `GOOGLE_SHEETS_API_KEY` instead.
- Meta tokens from Graph API Explorer expire in ~1h; use a **System User token**
  (expiration "Never") for production. See `SETUP_FOR_AVI.md`.
- The `[hidden]` attribute on the drill panel is honored via a
  `.drill-panel[hidden]{display:none}` rule — don't remove it or the panel shows
  on load.
