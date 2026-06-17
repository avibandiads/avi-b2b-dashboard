// ============================================================================
// SHEET READER
//
// Returns the tracker tab as a raw 2D array (rows of cells), same shape the
// stats engine expects. Two paths:
//
//   1. Google Sheets API  — used when GOOGLE_SHEETS_API_KEY is set. Most
//      robust; returns unformatted values + serial-number dates (matches the
//      RoofIgnite dashboard exactly).
//   2. CSV export (no key) — fallback. Works because Avi's sheet is shared
//      "anyone with the link can view". Needs the tab's gid. Returns
//      formatted strings (e.g. "5/20/2026"), which the stats engine's
//      normalizeDate() already handles.
// ============================================================================

'use strict';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

/** Minimal RFC-4180 CSV parser (handles quoted fields, embedded commas,
 *  escaped quotes, and \r\n). Returns a 2D array of strings. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n') {
      row.push(field); field = '';
      rows.push(row); row = [];
    } else if (ch === '\r') {
      // swallow — handled by the \n branch
    } else {
      field += ch;
    }
  }
  // flush trailing field/row
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

async function fetchViaApi(sheetId, tab, apiKey) {
  const url = `${SHEETS_API_BASE}/${sheetId}/values/${encodeURIComponent(`'${tab}'`)}`
    + `?key=${apiKey}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`;
  const r = await fetch(url);
  if (!r.ok) {
    const body = await r.text();
    throw new Error(`Sheets API ${r.status} on '${tab}': ${body.slice(0, 300)}`);
  }
  const data = await r.json();
  return data.values ?? [];
}

async function fetchViaCsv(sheetId, gid) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
  const r = await fetch(url, { redirect: 'follow' });
  if (!r.ok) {
    throw new Error(`CSV export ${r.status} for gid ${gid}. Is the sheet shared "anyone with the link"?`);
  }
  const text = await r.text();
  if (text.trim().startsWith('<!DOCTYPE html') || text.includes('<html')) {
    throw new Error('CSV export returned HTML (login page). The sheet must be shared "anyone with the link can view".');
  }
  return parseCsv(text);
}

/**
 * @param {object} cfg  { sheetId, tab, gid, apiKey }
 * @returns {Promise<string[][]>}
 */
async function getSheetValues(cfg) {
  if (cfg.apiKey) return fetchViaApi(cfg.sheetId, cfg.tab, cfg.apiKey);
  return fetchViaCsv(cfg.sheetId, cfg.gid);
}

module.exports = { getSheetValues, parseCsv };
