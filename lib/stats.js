// ============================================================================
// B2B MONTHLY STATS — metric engine
//
// Faithful JS port of RoofIgnite's b2b-monthly-stats.ts. Same Paper/Setter/
// Closer qualification logic, same close definition (Outcome=Won AND
// Pricing > 0), same pending rule (Sales Status blank AND Appt Date >= today),
// same derived no-shows (Total - Shows - Pending), same weekly buckets
// (1-7 / 8-14 / 15-21 / 22-end). Single-pass aggregation per year.
//
// Cohort bucketing only (by lead intake date). The cash-basis lens from the
// RoofIgnite original is intentionally dropped — Avi doesn't track a
// per-deal collection date yet, so there's nothing to re-bucket on.
// ============================================================================

'use strict';

// ─── Date helpers ───────────────────────────────────────────────────────────

/** Normalize a raw cell to YYYY-MM-DD, or null if unparseable. Handles
 *  Google Sheets serial numbers (Sheets API path) and m/d/yyyy / ISO strings
 *  (CSV path). */
function normalizeDate(value) {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'number') {
    if (value <= 0 || value > 100000) return null; // sanity clamp
    const ms = Date.UTC(1899, 11, 30) + value * 86400000;
    return toIsoDate(new Date(ms));
  }

  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return null;

    const mdy = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
    if (mdy) {
      const mo = parseInt(mdy[1], 10);
      const dy = parseInt(mdy[2], 10);
      let yr = parseInt(mdy[3], 10);
      if (yr < 100) yr += 2000;
      if (mo < 1 || mo > 12 || dy < 1 || dy > 31) return null;
      return `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
    }

    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (iso) {
      return `${iso[1]}-${String(+iso[2]).padStart(2, '0')}-${String(+iso[3]).padStart(2, '0')}`;
    }

    const d = new Date(s);
    if (!isNaN(d.getTime())) return toIsoDate(d);
  }
  return null;
}

function toIsoDate(d) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Week number for a day-of-month, matching the sheet's buckets. */
function weekNumberForDay(day) {
  if (day >= 22) return 4;
  if (day >= 15) return 3;
  if (day >= 8) return 2;
  return 1;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function monthEnd(year, monthNum) {
  const next = new Date(Date.UTC(year, monthNum, 1));
  next.setUTCDate(next.getUTCDate() - 1);
  return toIsoDate(next);
}

function weeksForMonth(year, monthNum) {
  const last = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const pad = (n) => String(n).padStart(2, '0');
  const ym = `${year}-${pad(monthNum)}`;
  return [
    { label: 'Week 1', weekNum: 1, start: `${ym}-01`, end: `${ym}-07` },
    { label: 'Week 2', weekNum: 2, start: `${ym}-08`, end: `${ym}-14` },
    { label: 'Week 3', weekNum: 3, start: `${ym}-15`, end: `${ym}-21` },
    { label: 'Week 4', weekNum: 4, start: `${ym}-22`, end: `${ym}-${pad(last)}` },
  ];
}

// ─── Raw metric bucket ──────────────────────────────────────────────────────

function zeroRaw() {
  return {
    leads: 0, qualified_leads: 0, closes: 0, frontend_cash: 0, sales_commission: 0,
    calls_requested: 0, call_requested_qualified: 0,
    confirmed_sets: 0, confirmed_sets_qualified: 0, confirmed_sets_paper_qual: 0,
    show_ups: 0, qualified_appts: 0,
    total_appts_raw: 0, total_appts_paper: 0,
    total_appts_conf_raw: 0, total_appts_conf_set_qual: 0,
    total_appts_not_conf_raw: 0, total_appts_not_conf_paper: 0,
    shows_paper: 0, shows_conf_raw: 0, shows_conf_set_qual: 0,
    shows_not_conf_raw: 0, shows_not_conf_paper: 0,
    pending_raw: 0, pending_paper: 0,
    pending_conf_raw: 0, pending_conf_set_qual: 0,
    pending_not_conf_raw: 0, pending_not_conf_paper: 0,
    no_shows_raw: 0, no_shows_paper: 0,
    no_shows_conf_raw: 0, no_shows_conf_set_qual: 0,
    no_shows_not_conf_raw: 0, no_shows_not_conf_paper: 0,
    ad_spend: 0, impressions: 0, clicks: 0, link_clicks: 0,
  };
}

// ─── Row classification ─────────────────────────────────────────────────────

function toNum(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return v;
  const n = parseFloat(String(v).replace(/[$,%\s]/g, ''));
  return isNaN(n) ? 0 : n;
}

function isYes(v) {
  return v !== null && v !== undefined && String(v).trim().toLowerCase() === 'yes';
}

function classifyRow(row, cols, today) {
  const cell = (key) => {
    const i = cols[key];
    return i !== undefined && i !== -1 && i < row.length ? row[i] : undefined;
  };

  const rowDate = normalizeDate(cell('DATE'));
  const outcome = String(cell('OUTCOME') ?? '').trim().toLowerCase();
  const paper_qual = isYes(cell('PAPER_QUALIFIED'));
  const requested_call = isYes(cell('REQUESTED_CALL'));
  const setting_status = String(cell('SETTING_STATUS') ?? '').trim().toLowerCase();
  const confirmed = setting_status === 'confirmed';
  const setter_qual = isYes(cell('SETTER_QUALIFIED'));
  const closer = String(cell('CLOSER') ?? '').trim();
  const closer_assigned = closer !== '';
  const sales_status = String(cell('SALES_STATUS') ?? '').trim();
  const is_show = sales_status.toLowerCase() === 'show';
  const sales_blank = sales_status === '';
  const closer_qual = isYes(cell('CLOSER_QUALIFIED'));
  const pricing = toNum(cell('PRICING_PITCH'));
  const commission = toNum(cell('SALES_COMMISSION'));
  const appt_date = normalizeDate(cell('APPT_DATE'));
  const appt_future = appt_date !== null && appt_date >= today;
  const is_close = outcome === 'won' && pricing > 0;
  const lead_name = String(cell('LEAD_NAME') ?? '').trim();
  const payment_date = normalizeDate(cell('PAYMENT_DATE'));

  return {
    date: rowDate, outcome, paper_qual, requested_call, setting_status, confirmed,
    setter_qual, closer, closer_assigned, sales_status, is_show, sales_blank,
    closer_qual, pricing, commission, appt_date, appt_future, is_close, lead_name,
    payment_date,
  };
}

function applyRow(m, c) {
  m.leads += 1;
  if (c.is_close) { m.closes += 1; m.frontend_cash += c.pricing; }
  if (c.paper_qual) m.qualified_leads += 1;
  if (c.requested_call) m.calls_requested += 1;
  if (c.requested_call && c.paper_qual) m.call_requested_qualified += 1;
  if (c.confirmed) m.confirmed_sets += 1;
  if (c.confirmed && c.setter_qual) m.confirmed_sets_qualified += 1;
  if (c.confirmed && c.paper_qual) m.confirmed_sets_paper_qual += 1;
  if (c.closer_assigned && c.is_show) m.show_ups += 1;
  if (c.is_show && c.closer_qual) m.qualified_appts += 1;
  m.sales_commission += c.commission;

  if (!c.closer_assigned) return;

  m.total_appts_raw += 1;
  if (c.paper_qual) m.total_appts_paper += 1;
  if (c.confirmed) m.total_appts_conf_raw += 1;
  if (c.confirmed && c.setter_qual) m.total_appts_conf_set_qual += 1;
  if (c.requested_call && !c.confirmed) m.total_appts_not_conf_raw += 1;
  if (c.requested_call && !c.confirmed && c.paper_qual) m.total_appts_not_conf_paper += 1;

  if (c.is_show) {
    if (c.paper_qual) m.shows_paper += 1;
    if (c.confirmed) m.shows_conf_raw += 1;
    if (c.confirmed && c.setter_qual) m.shows_conf_set_qual += 1;
    if (c.requested_call && !c.confirmed) m.shows_not_conf_raw += 1;
    if (c.requested_call && !c.confirmed && c.paper_qual) m.shows_not_conf_paper += 1;
  }

  if (c.sales_blank && c.appt_future) {
    m.pending_raw += 1;
    if (c.paper_qual) m.pending_paper += 1;
    if (c.confirmed) m.pending_conf_raw += 1;
    if (c.confirmed && c.setter_qual) m.pending_conf_set_qual += 1;
    if (c.requested_call && !c.confirmed) m.pending_not_conf_raw += 1;
    if (c.requested_call && !c.confirmed && c.paper_qual) m.pending_not_conf_paper += 1;
  }
}

function deriveNoShows(m) {
  m.no_shows_raw = m.total_appts_raw - m.show_ups - m.pending_raw;
  m.no_shows_paper = m.total_appts_paper - m.shows_paper - m.pending_paper;
  m.no_shows_conf_raw = m.total_appts_conf_raw - m.shows_conf_raw - m.pending_conf_raw;
  m.no_shows_conf_set_qual = m.total_appts_conf_set_qual - m.shows_conf_set_qual - m.pending_conf_set_qual;
  m.no_shows_not_conf_raw = m.total_appts_not_conf_raw - m.shows_not_conf_raw - m.pending_not_conf_raw;
  m.no_shows_not_conf_paper = m.total_appts_not_conf_paper - m.shows_not_conf_paper - m.pending_not_conf_paper;
}

// ─── Column name → key mapping (matched against the sheet header by name) ────

const SALES_TRACKER_COLS = {
  DATE: 'Date',
  OUTCOME: 'Outcome',
  PAPER_QUALIFIED: 'Paper Qualified',
  REQUESTED_CALL: 'Requested Call',
  SETTING_STATUS: 'Setting Status',
  SETTER_QUALIFIED: 'Setter Qualified',
  APPT_DATE: 'Date Appt Is Set For',
  CLOSER: 'Closer',
  SALES_STATUS: 'Sales Status',
  CLOSER_QUALIFIED: 'Closer Qualified',
  PRICING_PITCH: 'Pricing / Pitch',
  SALES_COMMISSION: 'Sales Commission',
  LEAD_NAME: 'Name of Lead',
  LEAD_EMAIL: 'Lead Email',
  PAYMENT_DATE: 'Date Cash Collected',
  SETTER_NOTES: 'Setter Call Notes',
  NOTES: 'Notes',
};

function findColumnIndex(header, name) {
  for (let i = 0; i < header.length; i++) {
    if (header[i] !== null && header[i] !== undefined && String(header[i]).trim() === name) return i;
  }
  return -1;
}

/** Build the {KEY: colIndex} map from a header row. */
function buildColMap(header) {
  const cols = {};
  for (const [k, name] of Object.entries(SALES_TRACKER_COLS)) {
    cols[k] = findColumnIndex(header, name);
  }
  return cols;
}

// ─── Single-pass aggregation ────────────────────────────────────────────────

/**
 * @param salesRows   full 2D array of the tracker tab
 * @param cols        {KEY: index} map from buildColMap
 * @param adsDaily    [{date:'YYYY-MM-DD', spend, impressions, clicks, linkClicks}]
 * @param year        calendar year to bucket
 * @param headerRowIndex  0-based index of the header row
 */
function aggregateFullYear(salesRows, cols, adsDaily, year, headerRowIndex) {
  const today = todayIso();
  const monthBuckets = {};
  const weekBuckets = {};
  const dayBuckets = {};
  for (let m = 1; m <= 12; m++) {
    monthBuckets[m] = zeroRaw();
    for (let w = 1; w <= 4; w++) weekBuckets[`${m}-${w}`] = zeroRaw();
  }

  // Sales tracker — cohort bucketing on the lead intake date.
  for (let i = headerRowIndex + 1; i < salesRows.length; i++) {
    const row = salesRows[i];
    if (!row) continue;
    const c = classifyRow(row, cols, today);
    if (!c.date) continue;
    const yr = parseInt(c.date.slice(0, 4), 10);
    if (yr !== year) continue;
    const mo = parseInt(c.date.slice(5, 7), 10);
    const day = parseInt(c.date.slice(8, 10), 10);
    const wk = weekNumberForDay(day);

    applyRow(monthBuckets[mo], c);
    applyRow(weekBuckets[`${mo}-${wk}`], c);
    if (!dayBuckets[c.date]) dayBuckets[c.date] = zeroRaw();
    applyRow(dayBuckets[c.date], c);
  }

  // Ad metrics — daily rows pulled live from Meta (or empty if not configured).
  for (const r of adsDaily || []) {
    const d = normalizeDate(r.date);
    if (!d) continue;
    if (parseInt(d.slice(0, 4), 10) !== year) continue;
    const mo = parseInt(d.slice(5, 7), 10);
    const day = parseInt(d.slice(8, 10), 10);
    const wk = weekNumberForDay(day);
    const add = (b) => {
      b.ad_spend += toNum(r.spend);
      b.impressions += toNum(r.impressions);
      b.clicks += toNum(r.clicks);
      b.link_clicks += toNum(r.linkClicks);
    };
    add(monthBuckets[mo]);
    add(weekBuckets[`${mo}-${wk}`]);
    if (!dayBuckets[d]) dayBuckets[d] = zeroRaw();
    add(dayBuckets[d]);
  }

  for (const m in monthBuckets) deriveNoShows(monthBuckets[m]);
  for (const k in weekBuckets) deriveNoShows(weekBuckets[k]);
  for (const k in dayBuckets) deriveNoShows(dayBuckets[k]);

  return { monthBuckets, weekBuckets, dayBuckets };
}

// ─── Derived ratios ─────────────────────────────────────────────────────────

function safeDiv(num, den) {
  if (den === 0 || !isFinite(den)) return null;
  return num / den;
}

function buildStatRow(m, label, start, end, kind) {
  const totalCost = m.ad_spend + m.sales_commission;
  return {
    ...m,
    label, kind, start_date: start, end_date: end,

    fe_roas_ad: safeDiv(m.frontend_cash, m.ad_spend),
    fe_roas_total: safeDiv(m.frontend_cash, totalCost),
    aov: safeDiv(m.frontend_cash, m.closes),
    cac_ad: safeDiv(m.ad_spend, m.closes),
    cac_total: safeDiv(totalCost, m.closes),
    cpl: safeDiv(m.ad_spend, m.leads),
    cpql: safeDiv(m.ad_spend, m.qualified_leads),
    pct_leads_qualified: safeDiv(m.qualified_leads, m.leads),
    cprc: safeDiv(m.ad_spend, m.calls_requested),
    cpqrc: safeDiv(m.ad_spend, m.call_requested_qualified),
    pct_leads_self_request: safeDiv(m.calls_requested, m.leads),
    pct_calls_requested_qualified: safeDiv(m.call_requested_qualified, m.calls_requested),
    cpcs: safeDiv(m.ad_spend, m.confirmed_sets),
    cpqcs: safeDiv(m.ad_spend, m.confirmed_sets_paper_qual),
    pct_leads_booked: safeDiv(m.confirmed_sets, m.leads),
    pct_leads_booked_qualified: safeDiv(m.confirmed_sets_qualified, m.leads),
    pct_leads_qualified_setter: safeDiv(m.confirmed_sets_qualified, m.confirmed_sets),
    cpbc: safeDiv(m.ad_spend, m.show_ups),
    cpqbc: safeDiv(m.ad_spend, m.shows_paper),
    pct_sales_calls_qualified: safeDiv(m.qualified_appts, m.show_ups),
    call_to_close: safeDiv(m.closes, m.show_ups),
    offer_to_close: safeDiv(m.closes, m.qualified_appts),
    show_assigned_raw: safeDiv(m.show_ups, m.calls_requested),
    show_assigned_paper: safeDiv(m.shows_paper, m.total_appts_paper),
    show_conf_raw: safeDiv(m.shows_conf_raw, m.total_appts_conf_raw),
    show_conf_qualified: safeDiv(m.shows_conf_set_qual, m.total_appts_conf_set_qual),
    show_not_conf_raw: safeDiv(m.shows_not_conf_raw, m.total_appts_not_conf_raw),
    show_not_conf_paper: safeDiv(m.shows_not_conf_paper, m.total_appts_not_conf_paper),
    show_resolved_raw: safeDiv(m.show_ups, m.total_appts_raw - m.pending_raw),
    show_resolved_paper: safeDiv(m.shows_paper, m.total_appts_paper - m.pending_paper),
    show_resolved_conf_raw: safeDiv(m.shows_conf_raw, m.total_appts_conf_raw - m.pending_conf_raw),
    show_resolved_conf_qualified: safeDiv(m.shows_conf_set_qual, m.total_appts_conf_set_qual - m.pending_conf_set_qual),
    show_resolved_not_conf_raw: safeDiv(m.shows_not_conf_raw, m.total_appts_not_conf_raw - m.pending_not_conf_raw),
    show_resolved_not_conf_paper: safeDiv(m.shows_not_conf_paper, m.total_appts_not_conf_paper - m.pending_not_conf_paper),
    lp_conv: safeDiv(m.leads, m.link_clicks),
    lp_conv_qual: safeDiv(m.qualified_leads, m.link_clicks),
    cpm: m.impressions ? (m.ad_spend / m.impressions) * 1000 : null,
    cpc_link: safeDiv(m.ad_spend, m.link_clicks),
    cpc_all: safeDiv(m.ad_spend, m.clicks),
    link_ctr: safeDiv(m.link_clicks, m.impressions),
    ctr_all: safeDiv(m.clicks, m.impressions),
  };
}

// ─── Entrypoints ────────────────────────────────────────────────────────────

function computeStats(salesRows, headerRowIndex, adsDaily, year) {
  const header = salesRows[headerRowIndex] ?? [];
  const cols = buildColMap(header);
  const { monthBuckets, weekBuckets } = aggregateFullYear(salesRows, cols, adsDaily, year, headerRowIndex);

  const months = [];
  for (let m = 1; m <= 12; m++) {
    const mStart = `${year}-${String(m).padStart(2, '0')}-01`;
    const mEnd = monthEnd(year, m);
    const monthRow = buildStatRow(monthBuckets[m], MONTH_NAMES[m - 1], mStart, mEnd, 'month');
    const weeks = weeksForMonth(year, m).map((w) =>
      buildStatRow(weekBuckets[`${m}-${w.weekNum}`], w.label, w.start, w.end, 'week'));
    months.push({ month: MONTH_NAMES[m - 1], monthNum: m, row: monthRow, weeks });
  }
  return { year, months };
}

function computeDaily(salesRows, headerRowIndex, adsDaily, startIso, endIso) {
  const year = parseInt(startIso.slice(0, 4), 10);
  const header = salesRows[headerRowIndex] ?? [];
  const cols = buildColMap(header);
  const { dayBuckets } = aggregateFullYear(salesRows, cols, adsDaily, year, headerRowIndex);

  const out = [];
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  for (let t = start; t <= end; t += 86400000) {
    const d = new Date(t);
    const iso = toIsoDate(d);
    const raw = dayBuckets[iso] ?? zeroRaw();
    const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    out.push(buildStatRow(raw, label, iso, iso, 'day'));
  }
  return out;
}

// ─── Drill-down ─────────────────────────────────────────────────────────────

const METRIC_FILTERS = {
  leads: () => true,
  qualified_leads: (c) => c.paper_qual,
  closes: (c) => c.is_close,
  frontend_cash: (c) => c.is_close,
  sales_commission: (c) => c.commission > 0,
  calls_requested: (c) => c.requested_call,
  call_requested_qualified: (c) => c.requested_call && c.paper_qual,
  confirmed_sets: (c) => c.confirmed,
  confirmed_sets_qualified: (c) => c.confirmed && c.setter_qual,
  show_ups: (c) => c.closer_assigned && c.is_show,
  qualified_appts: (c) => c.is_show && c.closer_qual,
  total_appts_raw: (c) => c.closer_assigned,
  total_appts_paper: (c) => c.closer_assigned && c.paper_qual,
  total_appts_conf_raw: (c) => c.closer_assigned && c.confirmed,
  total_appts_conf_set_qual: (c) => c.closer_assigned && c.confirmed && c.setter_qual,
  total_appts_not_conf_raw: (c) => c.closer_assigned && c.requested_call && !c.confirmed,
  total_appts_not_conf_paper: (c) => c.closer_assigned && c.requested_call && !c.confirmed && c.paper_qual,
  shows_paper: (c) => c.closer_assigned && c.is_show && c.paper_qual,
  shows_conf_raw: (c) => c.closer_assigned && c.is_show && c.confirmed,
  shows_conf_set_qual: (c) => c.closer_assigned && c.is_show && c.confirmed && c.setter_qual,
  shows_not_conf_raw: (c) => c.closer_assigned && c.is_show && c.requested_call && !c.confirmed,
  shows_not_conf_paper: (c) => c.closer_assigned && c.is_show && c.requested_call && !c.confirmed && c.paper_qual,
  pending_raw: (c) => c.closer_assigned && c.sales_blank && c.appt_future,
  pending_paper: (c) => c.closer_assigned && c.sales_blank && c.appt_future && c.paper_qual,
  pending_conf_raw: (c) => c.closer_assigned && c.sales_blank && c.appt_future && c.confirmed,
  pending_conf_set_qual: (c) => c.closer_assigned && c.sales_blank && c.appt_future && c.confirmed && c.setter_qual,
  pending_not_conf_raw: (c) => c.closer_assigned && c.sales_blank && c.appt_future && c.requested_call && !c.confirmed,
  pending_not_conf_paper: (c) => c.closer_assigned && c.sales_blank && c.appt_future && c.requested_call && !c.confirmed && c.paper_qual,
};

const NO_SHOW_METRICS = {
  no_shows_raw: () => true,
  no_shows_paper: (c) => c.paper_qual,
  no_shows_conf_raw: (c) => c.confirmed,
  no_shows_conf_set_qual: (c) => c.confirmed && c.setter_qual,
  no_shows_not_conf_raw: (c) => c.requested_call && !c.confirmed,
  no_shows_not_conf_paper: (c) => c.requested_call && !c.confirmed && c.paper_qual,
};

function drillDown(salesRows, headerRowIndex, metric, startIso, endIso) {
  const header = salesRows[headerRowIndex] ?? [];
  const cols = buildColMap(header);
  const today = todayIso();
  const filter = METRIC_FILTERS[metric];
  const isNoShow = NO_SHOW_METRICS[metric];
  if (!filter && !isNoShow) throw new Error(`Unknown drill-down metric: ${metric}`);

  const out = [];
  for (let i = headerRowIndex + 1; i < salesRows.length; i++) {
    const row = salesRows[i];
    if (!row) continue;
    const c = classifyRow(row, cols, today);
    if (!c.date) continue;
    if (c.date < startIso || c.date > endIso) continue;

    if (isNoShow) {
      if (!c.closer_assigned) continue;
      if (c.is_show) continue;
      if (c.sales_blank && c.appt_future) continue;
      if (!isNoShow(c)) continue;
    } else if (!filter(c)) {
      continue;
    }

    const getCol = (key) => {
      const i2 = cols[key];
      return i2 !== -1 && i2 !== undefined && i2 < row.length ? String(row[i2] ?? '').trim() : '';
    };

    out.push({
      rowNumber: i + 1,
      date: c.date,
      leadName: c.lead_name,
      leadEmail: getCol('LEAD_EMAIL'),
      closer: c.closer,
      outcome: c.outcome,
      salesStatus: c.sales_status,
      settingStatus: c.setting_status,
      paperQualified: c.paper_qual,
      setterQualified: c.setter_qual,
      closerQualified: c.closer_qual,
      requestedCall: c.requested_call,
      pricing: c.pricing || null,
      commission: c.commission || null,
      apptDate: c.appt_date,
      paymentDate: c.payment_date,
      setterNotes: getCol('SETTER_NOTES'),
      notes: getCol('NOTES'),
    });
  }

  const summary = { count: out.length };
  if (metric === 'closes' || metric === 'frontend_cash') {
    summary.totalCash = out.reduce((s, r) => s + (r.pricing ?? 0), 0);
    const byCloser = new Map();
    for (const r of out) {
      const k = r.closer || '(unassigned)';
      const b = byCloser.get(k) ?? { count: 0, cash: 0 };
      b.count += 1; b.cash += r.pricing ?? 0;
      byCloser.set(k, b);
    }
    summary.byCloser = [...byCloser.entries()].map(([closer, v]) => ({ closer, ...v })).sort((a, b) => b.cash - a.cash);
  }
  if (metric === 'sales_commission') {
    summary.totalCommission = out.reduce((s, r) => s + (r.commission ?? 0), 0);
  }
  return { metric, start: startIso, end: endIso, summary, rows: out };
}

module.exports = {
  normalizeDate, todayIso, MONTH_NAMES,
  buildColMap, computeStats, computeDaily, drillDown,
};
