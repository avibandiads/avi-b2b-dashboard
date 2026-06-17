// ============================================================================
// CONFIG — everything tunable lives here or in environment variables.
// Defaults point at Avi's live B2B Sales Tracker so the dashboard works the
// moment it boots, even before any .env exists.
// ============================================================================

'use strict';

require('dotenv').config();

module.exports = {
  // Brand label shown in the header.
  brand: process.env.BRAND_NAME || 'Avi — B2B Monthly Stats',

  // ── Google Sheet (the B2B Sales Tracker) ──────────────────────────────────
  sheet: {
    // Spreadsheet id from the sheet URL: .../d/<THIS PART>/edit
    sheetId: process.env.SHEET_ID || '1YBO_x1d17_VzlMXDXO6lAd9XzXoirl69HTAf_TTFn1I',
    // Tab name (used by the Google Sheets API path).
    tab: process.env.SHEET_TAB || 'RooflgnIte All',
    // Tab gid from the URL: ...#gid=<THIS PART> (used by the no-key CSV path).
    gid: process.env.SHEET_GID || '608076989',
    // 0-based index of the header row. Avi's tracker = row 13 = index 12.
    headerRowIndex: parseInt(process.env.HEADER_ROW_INDEX || '12', 10),
    // Optional — set to use the Google Sheets API instead of CSV export.
    apiKey: process.env.GOOGLE_SHEETS_API_KEY || '',
  },

  // ── Meta (Facebook) Ads ───────────────────────────────────────────────────
  meta: {
    accessToken: process.env.META_ACCESS_TOKEN || '',
    adAccountId: process.env.META_AD_ACCOUNT_ID || '',
    // Don't ask Meta for spend before ads existed. Avi launched 2026-05-20.
    spendStartDate: process.env.META_SPEND_START || '2026-05-01',
  },

  // Year the dashboard aggregates. Defaults to the current calendar year.
  year: parseInt(process.env.STATS_YEAR || String(new Date().getFullYear()), 10),

  // Cache the upstream pulls (sheet + Meta) for this many seconds so a page
  // refresh doesn't re-hit Google/Meta every time. 0 disables caching.
  cacheSeconds: parseInt(process.env.CACHE_SECONDS || '120', 10),

  port: parseInt(process.env.PORT || '3000', 10),
};
