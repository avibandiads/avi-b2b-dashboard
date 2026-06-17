// ============================================================================
// AVI — B2B MONTHLY STATS  ·  server
//
// Endpoints:
//   GET /                       → the dashboard UI
//   GET /api/stats              → months + weeks (+ thresholds, brand, meta)
//   GET /api/daily?start=&end=  → per-day rows for a week (drill on the chevron)
//   GET /api/drill?metric=&start=&end=  → underlying lead records for a cell
//   GET /api/meta-debug         → check the Facebook token + ad account
//   GET /api/health             → liveness
// ============================================================================

'use strict';

const path = require('path');
const express = require('express');

const config = require('./config');
const thresholds = require('./thresholds.json');
const { getSheetValues } = require('./lib/sheet');
const { fetchDailyInsights, checkAccount } = require('./lib/meta');
const { computeStats, computeDaily, drillDown, todayIso } = require('./lib/stats');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

// Strip the leading "_comment" key out of thresholds before sending to the UI.
const cleanThresholds = Object.fromEntries(
  Object.entries(thresholds).filter(([k]) => !k.startsWith('_'))
);

// ─── Tiny in-memory cache for the upstream pulls ────────────────────────────
let cache = { at: 0, salesRows: null, adsDaily: null, error: null };

async function loadUpstream() {
  const fresh = config.cacheSeconds > 0 && (Date.now() - cache.at) < config.cacheSeconds * 1000;
  if (fresh && cache.salesRows) return cache;

  const sales = getSheetValues(config.sheet);
  const ads = (config.meta.accessToken && config.meta.adAccountId)
    ? fetchDailyInsights(config.meta.accessToken, config.meta.adAccountId, config.meta.spendStartDate, todayIso())
    : Promise.resolve([]);

  // Sheet failure is fatal; Meta failure is not (funnel metrics still render).
  const [salesRows, adsSettled] = await Promise.all([sales, ads.catch((e) => ({ __metaError: e.message }))]);
  let adsDaily = [];
  let metaError = null;
  if (Array.isArray(adsSettled)) adsDaily = adsSettled;
  else if (adsSettled && adsSettled.__metaError) metaError = adsSettled.__metaError;

  cache = { at: Date.now(), salesRows, adsDaily, error: null, metaError };
  return cache;
}

function metaStatus() {
  if (!config.meta.accessToken || !config.meta.adAccountId) return 'not-configured';
  if (cache.metaError) return `error: ${cache.metaError}`;
  return 'ok';
}

app.get('/api/stats', async (req, res) => {
  try {
    const year = parseInt(req.query.year || config.year, 10);
    const { salesRows, adsDaily } = await loadUpstream();
    const data = computeStats(salesRows, config.sheet.headerRowIndex, adsDaily, year);
    res.json({
      brand: config.brand,
      thresholds: cleanThresholds,
      adSpendStatus: metaStatus(),
      adSpendDays: adsDaily.length,
      ...data,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/daily', async (req, res) => {
  try {
    const { start, end } = req.query;
    if (!start || !end) return res.status(400).json({ error: 'missing start/end' });
    const { salesRows, adsDaily } = await loadUpstream();
    const days = computeDaily(salesRows, config.sheet.headerRowIndex, adsDaily, start, end);
    res.json({ start, end, days });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/drill', async (req, res) => {
  try {
    const { metric, start, end } = req.query;
    if (!metric || !start || !end) return res.status(400).json({ error: 'missing metric/start/end' });
    const { salesRows } = await loadUpstream();
    res.json(drillDown(salesRows, config.sheet.headerRowIndex, metric, start, end));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/meta-debug', async (req, res) => {
  const result = await checkAccount(config.meta.accessToken, config.meta.adAccountId);
  res.json(result);
});

app.get('/api/health', (req, res) => res.json({ ok: true, brand: config.brand }));

app.listen(config.port, () => {
  console.log(`[avi-b2b-dashboard] listening on http://localhost:${config.port}`);
  console.log(`  sheet: ${config.sheet.sheetId} (${config.sheet.apiKey ? 'Sheets API' : 'CSV export gid ' + config.sheet.gid})`);
  console.log(`  meta:  ${config.meta.accessToken && config.meta.adAccountId ? 'configured' : 'NOT configured (ad-spend columns will be blank)'}`);
});
