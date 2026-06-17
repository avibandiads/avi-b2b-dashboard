'use strict';
// ============================================================================
// B2B Monthly Stats — front-end. Builds the colored month/week/day table from
// /api/stats, expands weeks into days, colors cells against KPI thresholds,
// and opens a drill-down panel listing the underlying leads for any cell.
// ============================================================================

// [key, label, format, drillMetric|null]
const COLUMNS = [
  ['start_date', 'Start Date', 'date', null],
  ['end_date', 'End Date', 'date', null],
  ['ad_spend', 'Ad Spend', 'money', null],
  ['sales_commission', 'Sales Commission', 'money', 'sales_commission'],
  ['closes', 'Closes', 'int', 'closes'],
  ['frontend_cash', 'Frontend Cash Collected', 'money', 'frontend_cash'],

  ['fe_roas_ad', 'Frontend ROAS (Ad Spend)', 'roas', null],
  ['fe_roas_total', 'Frontend ROAS (Total)', 'roas', null],
  ['aov', 'AOV', 'money', null],
  ['cac_ad', 'CAC (Ad Spend)', 'money', null],
  ['cac_total', 'CAC (Total)', 'money', null],
  ['cpl', 'CPLead', 'money', null],
  ['cpql', 'CPQLead', 'money', null],
  ['pct_leads_qualified', '% of Leads Qualified', 'pct', null],
  ['cprc', 'CPRequestedCall', 'money', null],
  ['cpqrc', 'CPQRequestedCall', 'money', null],
  ['pct_leads_self_request', '% Leads Self-Request Appts', 'pct', null],
  ['pct_calls_requested_qualified', '% of Calls Requested Qualified', 'pct', null],
  ['cpcs', 'CPSet', 'money', null],
  ['cpqcs', 'CPQSet', 'money', null],
  ['pct_leads_booked', '% of Leads Booked', 'pct', null],
  ['pct_leads_booked_qualified', '% of Leads Booked Qualified', 'pct', null],
  ['pct_leads_qualified_setter', '% Leads Qualified Setter Definition', 'pct', null],
  ['cpbc', 'CPShow', 'money', null],
  ['cpqbc', 'CPQShow', 'money', null],
  ['pct_sales_calls_qualified', '% Sales Calls Taken Qualified', 'pct', null],

  ['call_to_close', 'Call to Close Rate', 'pct', null],
  ['offer_to_close', 'Offer to Close Rate', 'pct', null],

  ['show_assigned_raw', 'Show Up (Assigned Raw)', 'pct', null],
  ['show_assigned_paper', 'Show % (Assigned Paper)', 'pct', null],
  ['show_conf_raw', 'Show % (Setter Confirmed Raw)', 'pct', null],
  ['show_conf_qualified', 'Show % (Setter Confirmed Qualified)', 'pct', null],
  ['show_not_conf_raw', 'Show % NOT Confirmed By Setter (RAW)', 'pct', null],
  ['show_not_conf_paper', 'Show Rate % NOT Confirmed By Setter (Paper Qualified)', 'pct', null],

  ['show_resolved_raw', 'Show Up (Resolved Raw)', 'pct', null],
  ['show_resolved_paper', 'Show % (Resolved Paper)', 'pct', null],
  ['show_resolved_conf_raw', 'Show % (Resolved Setter Confirmed Raw)', 'pct', null],
  ['show_resolved_conf_qualified', 'Show % (Resolved Setter Confirmed Qualified)', 'pct', null],
  ['show_resolved_not_conf_raw', 'Show % (Resolved NOT Confirmed By Setter RAW)', 'pct', null],
  ['show_resolved_not_conf_paper', 'Show Rate % (Resolved NOT Confirmed By Setter Paper Qualified)', 'pct', null],

  ['lp_conv', 'LP Conversion %', 'pct', null],
  ['lp_conv_qual', 'LP Conversion Qualified %', 'pct', null],
  ['cpm', 'CPM', 'money', null],
  ['cpc_link', 'CPC Link', 'money', null],
  ['cpc_all', 'CPC (All)', 'money', null],
  ['link_ctr', 'Link CTR', 'pct', null],
  ['ctr_all', 'CTR (All)', 'pct', null],
  ['impressions', 'Impressions', 'int', null],
  ['clicks', 'Clicks (All)', 'int', null],
  ['link_clicks', 'Link Clicks', 'int', null],

  ['leads', 'Leads', 'int', 'leads'],
  ['qualified_leads', 'Qualified Leads', 'int', 'qualified_leads'],
  ['calls_requested', 'Calls Requested', 'int', 'calls_requested'],
  ['call_requested_qualified', 'Call Requested Qualified', 'int', 'call_requested_qualified'],
  ['confirmed_sets', 'Confirmed Sets', 'int', 'confirmed_sets'],
  ['confirmed_sets_qualified', 'Confirmed Sets Qualified', 'int', 'confirmed_sets_qualified'],
  ['total_appts_raw', 'Total Appts (Raw)', 'int', 'total_appts_raw'],
  ['total_appts_paper', 'Total Appts (Paper Qualified)', 'int', 'total_appts_paper'],
  ['total_appts_conf_raw', 'Total Appts (Confirmed RAW)', 'int', 'total_appts_conf_raw'],
  ['total_appts_conf_set_qual', 'Total Appts (Confirmed Setter Qualified)', 'int', 'total_appts_conf_set_qual'],
  ['total_appts_not_conf_raw', 'Total Appts (NOT Confirmed RAW)', 'int', 'total_appts_not_conf_raw'],
  ['total_appts_not_conf_paper', 'Total Appts (NOT Confirmed Paper Qualified)', 'int', 'total_appts_not_conf_paper'],
  ['show_ups', 'Shows (Raw)', 'int', 'show_ups'],
  ['shows_paper', 'Shows (Paper Qualified)', 'int', 'shows_paper'],
  ['shows_conf_raw', 'Shows (Confirmed RAW)', 'int', 'shows_conf_raw'],
  ['shows_conf_set_qual', 'Shows (Confirmed Setter Qualified)', 'int', 'shows_conf_set_qual'],
  ['shows_not_conf_raw', 'Shows (NOT Confirmed RAW)', 'int', 'shows_not_conf_raw'],
  ['shows_not_conf_paper', 'Shows (NOT Confirmed Paper Qualified)', 'int', 'shows_not_conf_paper'],
  ['qualified_appts', 'Shows (Closer Qualified)', 'int', 'qualified_appts'],
  ['pending_raw', 'Pending Appt (Raw)', 'int', 'pending_raw'],
  ['pending_paper', 'Pending Appt (Paper Qualified)', 'int', 'pending_paper'],
  ['pending_conf_raw', 'Pending Appt (Confirmed RAW)', 'int', 'pending_conf_raw'],
  ['pending_conf_set_qual', 'Pending Appt (Confirmed Setter Qualified)', 'int', 'pending_conf_set_qual'],
  ['pending_not_conf_raw', 'Pending Appt (NOT Confirmed RAW)', 'int', 'pending_not_conf_raw'],
  ['pending_not_conf_paper', 'Pending Appt (NOT Confirmed Paper Qualified)', 'int', 'pending_not_conf_paper'],
  ['no_shows_raw', 'No Shows (Raw)', 'int', 'no_shows_raw'],
  ['no_shows_paper', 'No Shows (Paper Qualified)', 'int', 'no_shows_paper'],
  ['no_shows_conf_raw', 'No Shows (Confirmed RAW)', 'int', 'no_shows_conf_raw'],
  ['no_shows_conf_set_qual', 'No Shows (Confirmed Setter Qualified)', 'int', 'no_shows_conf_set_qual'],
  ['no_shows_not_conf_raw', 'No Shows (NOT Confirmed RAW)', 'int', 'no_shows_not_conf_raw'],
  ['no_shows_not_conf_paper', 'No Shows (NOT Confirmed Paper Qualified)', 'int', 'no_shows_not_conf_paper'],
];

// Group bands (row 1 of the sheet). Spans are derived from the column counts
// below so the header always tiles COLUMNS exactly (no off-by-one drift).
const GROUP_DEFS = [
  ['Layer 1', 6, '#434343'],
  ['Funnel Metrics Top Down (based on ad spend only not sales commissions)', 20, '#38761d'],
  ['Close Rates', 2, '#1155cc'],
  ['Show Up Rates (Assigned)', 6, '#0b5394'],
  ['Show Up Rates (Resolved)', 6, '#0b5394'],
  ['Ad Metrics & LP Conversion', 10, '#38761d'],
  ['Manual Data to Fill In', 31, '#bf9000'],
];

const METRIC_LABELS = Object.fromEntries(COLUMNS.filter((c) => c[3]).map((c) => [c[3], c[1]]));

// Per-column header background buckets.
const BLUE = '#3c78d8', GREEN = '#6aa84f', TEAL = '#76a5af', TAN = '#f1c232';
const BLUE_COLS = new Set(['start_date','end_date','ad_spend','sales_commission','closes','frontend_cash','pct_leads_qualified','pct_leads_self_request','pct_calls_requested_qualified','pct_leads_booked','pct_leads_booked_qualified','pct_sales_calls_qualified','call_to_close','offer_to_close','show_assigned_raw','show_assigned_paper','show_conf_raw','show_conf_qualified','show_not_conf_raw','show_not_conf_paper','show_resolved_raw','show_resolved_paper','show_resolved_conf_raw','show_resolved_conf_qualified','show_resolved_not_conf_raw','show_resolved_not_conf_paper','lp_conv','lp_conv_qual']);
const GREEN_COLS = new Set(['cprc','cpqrc','cpcs','cpqcs','pct_leads_qualified_setter','cpbc','cpqbc','cpm','cpc_link','cpc_all','link_ctr','ctr_all','impressions','clicks','link_clicks']);
const TEAL_COLS = new Set(['fe_roas_ad','fe_roas_total','aov','cac_ad','cac_total','cpl','cpql']);

function headerBgFor(key) {
  if (BLUE_COLS.has(key)) return { bg: BLUE, fg: '#fff' };
  if (GREEN_COLS.has(key)) return { bg: GREEN, fg: '#fff' };
  if (TEAL_COLS.has(key)) return { bg: TEAL, fg: '#fff' };
  return { bg: TAN, fg: '#1a1a1a' };
}

const STICKY = { LABEL_W: 110, DATE_W: 90 };

// ── formatting ──
function fmtDateIso(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${parseInt(m)}/${parseInt(d)}/${y.slice(2)}`;
}
function fmtMoney(v) {
  if (v === null || v === undefined) return '';
  const n = Number(v);
  if (!isFinite(n)) return '';
  if (Math.abs(n) >= 1000) return '$' + Math.round(n).toLocaleString();
  return '$' + n.toFixed(2);
}
const fmtInt = (v) => (v === null || v === undefined) ? '' : Number(v).toLocaleString();
const fmtPct = (v) => (v === null || v === undefined) ? '—' : (Number(v) * 100).toFixed(1) + '%';
const fmtRoas = (v) => (v === null || v === undefined) ? '—' : Number(v).toFixed(2);

function fmtCell(val, fmt) {
  if (val === null || val === undefined || val === '') {
    if (fmt === 'date' || fmt === 'int') return { text: '', dim: true };
    return { text: '—', dim: true };
  }
  switch (fmt) {
    case 'date': return { text: fmtDateIso(val), dim: false };
    case 'money': return { text: fmtMoney(val), dim: false };
    case 'int': return { text: fmtInt(val), dim: false };
    case 'pct': return { text: fmtPct(val), dim: false };
    case 'roas': return { text: fmtRoas(val), dim: false };
  }
  return { text: String(val), dim: false };
}

function colorClassFor(key, val, thresholds) {
  if (val === null || val === undefined) return '';
  const n = Number(val);
  if (!isFinite(n) || n === 0) return '';
  const t = thresholds[key];
  if (!t) return '';
  const ratio = t.direction === 'higher' ? n / t.target : t.target / n;
  if (ratio >= 1) return 'good';
  if (ratio >= 0.7) return 'mid';
  return 'bad';
}

// ── state ──
let STATE = { thresholds: {}, months: [], year: null, expanded: {} };

// ── header build ──
function buildHead() {
  const thead = document.getElementById('thead');
  thead.innerHTML = '';

  const gRow = document.createElement('tr');
  gRow.className = 'group-row';
  // First band also covers the sticky Month label column.
  GROUP_DEFS.forEach((g, i) => {
    const th = document.createElement('th');
    th.colSpan = i === 0 ? g[1] + 1 : g[1];
    th.style.background = g[2];
    th.style.color = '#fff';
    th.textContent = g[0];
    gRow.appendChild(th);
  });
  thead.appendChild(gRow);

  const cRow = document.createElement('tr');
  cRow.className = 'col-row';
  const labelTh = document.createElement('th');
  labelTh.className = 'label-th';
  labelTh.textContent = 'Month';
  cRow.appendChild(labelTh);

  COLUMNS.forEach((c, idx) => {
    const th = document.createElement('th');
    const { bg, fg } = headerBgFor(c[0]);
    th.style.background = bg; th.style.color = fg;
    th.textContent = c[1];
    if (idx === 0) { th.className = 'sticky-th'; th.style.left = STICKY.LABEL_W + 'px'; th.style.minWidth = STICKY.DATE_W + 'px'; th.style.width = STICKY.DATE_W + 'px'; }
    if (idx === 1) { th.className = 'sticky-th'; th.style.left = (STICKY.LABEL_W + STICKY.DATE_W) + 'px'; th.style.minWidth = STICKY.DATE_W + 'px'; th.style.width = STICKY.DATE_W + 'px'; }
    cRow.appendChild(th);
  });
  thead.appendChild(cRow);
}

// ── row build ──
function makeRow(row, kind, label, opts = {}) {
  const tr = document.createElement('tr');
  tr.className = `${kind}-row` + (opts.expanded ? ' expanded' : '');

  const labelTd = document.createElement('td');
  labelTd.className = 'col-label';
  const chevron = kind === 'week' ? (opts.expanded ? '▼ ' : '▶ ') : '';
  labelTd.textContent = chevron + label;
  if (opts.onLabelClick) labelTd.onclick = opts.onLabelClick;
  tr.appendChild(labelTd);

  COLUMNS.forEach(([key, , fmt, metric], idx) => {
    const val = row[key];
    const { text, dim } = fmtCell(val, fmt);
    const color = colorClassFor(key, val, STATE.thresholds);
    const clickable = !!metric && val !== null && val !== undefined && val !== 0;
    const td = document.createElement('td');
    td.className = [color, dim ? 'dim' : '', clickable ? 'clickable' : ''].filter(Boolean).join(' ');
    if (idx === 0) { td.classList.add('col-sticky'); td.style.left = STICKY.LABEL_W + 'px'; }
    if (idx === 1) { td.classList.add('col-sticky'); td.style.left = (STICKY.LABEL_W + STICKY.DATE_W) + 'px'; }
    td.textContent = text;
    if (clickable) td.onclick = () => openDrill(metric, row.start_date, row.end_date, label);
    tr.appendChild(td);
  });
  return tr;
}

// In-place expand/collapse: flip the chevron and insert/remove day rows
// directly after the week row. No node replacement.
async function toggleWeek(week, weekTr) {
  const key = `${week.start_date}:${week.end_date}`;
  const labelTd = weekTr.querySelector('.col-label');
  if (STATE.expanded[key]) {
    STATE.expanded[key].forEach((n) => n.remove());
    delete STATE.expanded[key];
    weekTr.classList.remove('expanded');
    labelTd.textContent = '▶ ' + week.label;
    return;
  }
  labelTd.textContent = '▼ ' + week.label;
  weekTr.classList.add('expanded');
  const r = await fetch(`/api/daily?start=${week.start_date}&end=${week.end_date}`);
  if (!r.ok) { labelTd.textContent = '▶ ' + week.label; weekTr.classList.remove('expanded'); return; }
  const json = await r.json();
  const nodes = [];
  let anchor = weekTr;
  json.days.forEach((d) => {
    const dTr = makeRow(d, 'day', d.label);
    anchor.after(dTr); anchor = dTr; nodes.push(dTr);
  });
  STATE.expanded[key] = nodes;
}

function buildBody() {
  const tbody = document.getElementById('tbody');
  tbody.innerHTML = '';
  STATE.expanded = {};

  STATE.months.forEach((m) => {
    tbody.appendChild(makeRow(m.row, 'month', m.month));
    m.weeks.forEach((w) => {
      const tr = makeRow(w, 'week', w.label, { onLabelClick: () => toggleWeek(w, tr) });
      tbody.appendChild(tr);
    });
  });

  const total = buildYearTotal(STATE.months, STATE.year);
  if (total) tbody.appendChild(makeRow(total, 'total', total.label));
}

// ── year total (sum raw cols, re-derive ratios) ──
function buildYearTotal(months, year) {
  if (!months.length) return null;
  const rows = months.map((m) => m.row);
  const sd = (n, d) => (d > 0 ? n / d : null);
  const sum = (k) => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);

  const f = {};
  ['ad_spend','sales_commission','closes','frontend_cash','leads','qualified_leads','calls_requested','call_requested_qualified','confirmed_sets','confirmed_sets_qualified','show_ups','qualified_appts','total_appts_raw','total_appts_paper','total_appts_conf_raw','total_appts_conf_set_qual','total_appts_not_conf_raw','total_appts_not_conf_paper','shows_paper','shows_conf_raw','shows_conf_set_qual','shows_not_conf_raw','shows_not_conf_paper','pending_raw','pending_paper','pending_conf_raw','pending_conf_set_qual','pending_not_conf_raw','pending_not_conf_paper','no_shows_raw','no_shows_paper','no_shows_conf_raw','no_shows_conf_set_qual','no_shows_not_conf_raw','no_shows_not_conf_paper','impressions','clicks','link_clicks','confirmed_sets_paper_qual'].forEach((k) => { f[k] = sum(k); });

  const totalCost = f.ad_spend + f.sales_commission;
  const starts = rows.map((r) => r.start_date).filter(Boolean).sort();
  const ends = rows.map((r) => r.end_date).filter(Boolean).sort();

  return Object.assign({}, f, {
    label: `${year} TOTAL`, kind: 'month',
    start_date: starts[0] || '', end_date: ends[ends.length - 1] || '',
    fe_roas_ad: sd(f.frontend_cash, f.ad_spend),
    fe_roas_total: sd(f.frontend_cash, totalCost),
    aov: sd(f.frontend_cash, f.closes),
    cac_ad: sd(f.ad_spend, f.closes),
    cac_total: sd(totalCost, f.closes),
    cpl: sd(f.ad_spend, f.leads),
    cpql: sd(f.ad_spend, f.qualified_leads),
    pct_leads_qualified: sd(f.qualified_leads, f.leads),
    cprc: sd(f.ad_spend, f.calls_requested),
    cpqrc: sd(f.ad_spend, f.call_requested_qualified),
    pct_leads_self_request: sd(f.calls_requested, f.leads),
    pct_calls_requested_qualified: sd(f.call_requested_qualified, f.calls_requested),
    cpcs: sd(f.ad_spend, f.confirmed_sets),
    cpqcs: sd(f.ad_spend, f.confirmed_sets_paper_qual),
    pct_leads_booked: sd(f.confirmed_sets, f.leads),
    pct_leads_booked_qualified: sd(f.confirmed_sets_qualified, f.leads),
    pct_leads_qualified_setter: sd(f.confirmed_sets_qualified, f.confirmed_sets),
    cpbc: sd(f.ad_spend, f.show_ups),
    cpqbc: sd(f.ad_spend, f.shows_paper),
    pct_sales_calls_qualified: sd(f.qualified_appts, f.show_ups),
    call_to_close: sd(f.closes, f.show_ups),
    offer_to_close: sd(f.closes, f.qualified_appts),
    show_assigned_raw: sd(f.show_ups, f.calls_requested),
    show_assigned_paper: sd(f.shows_paper, f.total_appts_paper),
    show_conf_raw: sd(f.shows_conf_raw, f.total_appts_conf_raw),
    show_conf_qualified: sd(f.shows_conf_set_qual, f.total_appts_conf_set_qual),
    show_not_conf_raw: sd(f.shows_not_conf_raw, f.total_appts_not_conf_raw),
    show_not_conf_paper: sd(f.shows_not_conf_paper, f.total_appts_not_conf_paper),
    show_resolved_raw: sd(f.show_ups, f.total_appts_raw - f.pending_raw),
    show_resolved_paper: sd(f.shows_paper, f.total_appts_paper - f.pending_paper),
    show_resolved_conf_raw: sd(f.shows_conf_raw, f.total_appts_conf_raw - f.pending_conf_raw),
    show_resolved_conf_qualified: sd(f.shows_conf_set_qual, f.total_appts_conf_set_qual - f.pending_conf_set_qual),
    show_resolved_not_conf_raw: sd(f.shows_not_conf_raw, f.total_appts_not_conf_raw - f.pending_not_conf_raw),
    show_resolved_not_conf_paper: sd(f.shows_not_conf_paper, f.total_appts_not_conf_paper - f.pending_not_conf_paper),
    lp_conv: sd(f.leads, f.link_clicks),
    lp_conv_qual: sd(f.qualified_leads, f.link_clicks),
    cpm: f.impressions > 0 ? (f.ad_spend / f.impressions) * 1000 : null,
    cpc_link: sd(f.ad_spend, f.link_clicks),
    cpc_all: sd(f.ad_spend, f.clicks),
    link_ctr: sd(f.link_clicks, f.impressions),
    ctr_all: sd(f.clicks, f.impressions),
  });
}

// ── drill panel ──
async function openDrill(metric, start, end, label) {
  const overlay = document.getElementById('drill-overlay');
  const panel = document.getElementById('drill-panel');
  overlay.hidden = false; panel.hidden = false;
  document.getElementById('drill-title').textContent = METRIC_LABELS[metric] || metric;
  document.getElementById('drill-sub').textContent = `${label} · ${fmtDateIso(start)} – ${fmtDateIso(end)}`;
  const body = document.getElementById('drill-body');
  body.innerHTML = '<div class="muted">Loading records…</div>';
  try {
    const r = await fetch(`/api/drill?metric=${encodeURIComponent(metric)}&start=${start}&end=${end}`);
    const json = await r.json();
    if (!r.ok || json.error) throw new Error(json.error || `HTTP ${r.status}`);
    renderDrill(body, json);
  } catch (e) {
    body.innerHTML = `<div class="status err">${e.message}</div>`;
  }
}

function renderDrill(body, data) {
  const s = data.summary;
  let html = `<div class="drill-summary"><b>${fmtInt(s.count)}</b> record${s.count === 1 ? '' : 's'}`;
  if (s.totalCash !== undefined) html += ` · Cash: <b>${fmtMoney(s.totalCash)}</b>`;
  if (s.totalCommission !== undefined) html += ` · Commission: <b>${fmtMoney(s.totalCommission)}</b>`;
  if (s.byCloser && s.byCloser.length) {
    html += '<div class="closer-chips">' + s.byCloser.map((c) => `<span><b>${esc(c.closer)}</b> — ${c.count} · ${fmtMoney(c.cash)}</span>`).join('') + '</div>';
  }
  html += '</div>';

  if (!data.rows.length) {
    html += '<div class="empty">No records match.</div>';
    body.innerHTML = html; return;
  }
  html += '<table class="drill-table"><thead><tr>' +
    ['Date','Lead','Email','Closer','Setting','Sales','Pricing','Appt','PQ','SQ','CQ']
      .map((h, i) => `<th${i === 6 ? ' class="num"' : ''}>${h}</th>`).join('') +
    '</tr></thead><tbody>';
  data.rows.forEach((r) => {
    html += '<tr>' +
      `<td>${fmtDateIso(r.date)}</td>` +
      `<td>${esc(r.leadName) || '(unnamed)'}</td>` +
      `<td class="muted">${esc(r.leadEmail)}</td>` +
      `<td>${esc(r.closer)}</td>` +
      `<td>${esc(r.settingStatus)}</td>` +
      `<td>${esc(r.salesStatus)}</td>` +
      `<td class="num">${r.pricing ? fmtMoney(r.pricing) : ''}</td>` +
      `<td>${fmtDateIso(r.apptDate)}</td>` +
      `<td>${r.paperQualified ? '✓' : ''}</td>` +
      `<td>${r.setterQualified ? '✓' : ''}</td>` +
      `<td>${r.closerQualified ? '✓' : ''}</td>` +
      '</tr>';
  });
  html += '</tbody></table>';
  body.innerHTML = html;
}

function esc(s) { return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function closeDrill() {
  document.getElementById('drill-overlay').hidden = true;
  document.getElementById('drill-panel').hidden = true;
}

// ── load ──
async function load() {
  const status = document.getElementById('status');
  status.className = 'status'; status.textContent = 'Loading…';
  try {
    const r = await fetch('/api/stats');
    const json = await r.json();
    if (!r.ok || json.error) throw new Error(json.error || `HTTP ${r.status}`);
    document.getElementById('brand').textContent = json.brand || 'B2B Monthly Stats';
    document.title = json.brand || 'B2B Monthly Stats';
    STATE.thresholds = json.thresholds || {};
    STATE.months = json.months || [];
    STATE.year = json.year;
    buildHead(); buildBody();
    status.textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    document.getElementById('error').hidden = true;
    renderAdBadge(json.adSpendStatus, json.adSpendDays);
  } catch (e) {
    status.className = 'status err'; status.textContent = 'Error';
    const err = document.getElementById('error');
    err.hidden = false; err.textContent = 'Error: ' + e.message;
  }
}

function renderAdBadge(statusStr, days) {
  const b = document.getElementById('adspend-badge');
  if (statusStr === 'ok') { b.className = 'badge ok'; b.textContent = `Meta ad spend · ${days} day${days === 1 ? '' : 's'}`; }
  else if (statusStr === 'not-configured') { b.className = 'badge warn'; b.textContent = 'Meta not connected — funnel only'; }
  else { b.className = 'badge err'; b.textContent = 'Meta ' + (statusStr || 'error'); }
}

document.getElementById('refresh').onclick = load;
document.getElementById('drill-close').onclick = closeDrill;
document.getElementById('drill-overlay').onclick = closeDrill;
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrill(); });
load();
