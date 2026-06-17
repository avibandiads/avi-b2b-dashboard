// ============================================================================
// META (FACEBOOK) ADS — live daily spend / impressions / clicks
//
// Same approach as the RoofIgnite dashboard: hit the account-level Insights
// endpoint with time_increment=1 to get one row per day, then hand those
// rows to the stats engine which buckets them into month / week / day.
//
// Fields:  spend, impressions, clicks, inline_link_clicks
//   · clicks            → "Clicks (All)"  (CTR All, CPC All)
//   · inline_link_clicks→ "Link Clicks"   (Link CTR, CPC Link, LP Conversion)
//
// If META_ACCESS_TOKEN / META_AD_ACCOUNT_ID aren't set, returns [] so the
// dashboard still renders all the sheet-derived funnel metrics — only the
// ad-spend / cost columns go blank.
// ============================================================================

'use strict';

const META_API_VERSION = 'v21.0';
const META_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

/** Follow Graph API cursor pagination, collecting every data row. */
async function metaGetAll(baseUrl, params) {
  const out = [];
  let url = `${baseUrl}?${new URLSearchParams(params).toString()}`;
  let guard = 0;
  while (url && guard < 50) {
    guard++;
    const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
    const json = await r.json();
    if (!r.ok || json.error) {
      const msg = json.error ? `${json.error.message} (code ${json.error.code})` : `HTTP ${r.status}`;
      throw new Error(`Meta API: ${msg}`);
    }
    if (Array.isArray(json.data)) out.push(...json.data);
    url = json.paging && json.paging.next ? json.paging.next : null;
  }
  return out;
}

/** Normalize an ad-account id to the `act_` form Meta expects. */
function normalizeAccountId(id) {
  const s = String(id || '').trim();
  if (!s) return '';
  return s.startsWith('act_') ? s : `act_${s.replace(/^act_/, '')}`;
}

/**
 * Pull daily account-level insights for [startDate, endDate] (inclusive,
 * YYYY-MM-DD).
 * @returns {Promise<Array<{date,spend,impressions,clicks,linkClicks}>>}
 */
async function fetchDailyInsights(accessToken, adAccountId, startDate, endDate) {
  const acct = normalizeAccountId(adAccountId);
  if (!accessToken || !acct) return [];

  const rows = await metaGetAll(`${META_BASE}/${acct}/insights`, {
    access_token: accessToken,
    level: 'account',
    fields: 'spend,impressions,clicks,inline_link_clicks',
    time_range: JSON.stringify({ since: startDate, until: endDate }),
    time_increment: '1',
    limit: '500',
  });

  return rows.map((r) => ({
    date: String(r.date_start || '').slice(0, 10),
    spend: parseFloat(r.spend || '0') || 0,
    impressions: parseInt(r.impressions || '0', 10) || 0,
    clicks: parseInt(r.clicks || '0', 10) || 0,
    linkClicks: parseInt(r.inline_link_clicks || '0', 10) || 0,
  })).filter((r) => r.date);
}

/** Quick credential check used by /api/meta-debug. */
async function checkAccount(accessToken, adAccountId) {
  const acct = normalizeAccountId(adAccountId);
  if (!accessToken || !acct) return { ok: false, error: 'Missing META_ACCESS_TOKEN or META_AD_ACCOUNT_ID' };
  const url = `${META_BASE}/${acct}?fields=name,account_status,currency&access_token=${encodeURIComponent(accessToken)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  const json = await r.json();
  if (!r.ok || json.error) {
    return { ok: false, error: json.error ? json.error.message : `HTTP ${r.status}` };
  }
  return { ok: true, account: acct, name: json.name, status: json.account_status, currency: json.currency };
}

module.exports = { fetchDailyInsights, checkAccount, normalizeAccountId };
