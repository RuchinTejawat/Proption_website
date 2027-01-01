// Cloudflare Pages Function: GET /api/performance
//
// Reads the daily performance tab of your Google Sheet, computes every number
// the website shows, adds the Nifty 50 benchmark, and caches the result for a
// few minutes so the sheet is not hit on every page view.
//
// ─── SETTINGS YOU MAY WANT TO CHANGE ─────────────────────────────────────────
// You can also set these in Cloudflare (Pages → Settings → Variables) instead
// of editing this file: SHEET_ID, PERF_TAB, PERF_GID, OVERRIDE_TAB, CAPITAL, CACHE_SECONDS
//
// HOW THE SHEET IS READ (first one that works wins):
//   1. GOOGLE_SERVICE_ACCOUNT secret (service-account JSON) — works even when
//      "viewers can't download" is on. Share the sheet with that account's email.
//   2. GOOGLE_API_KEY secret (Google Sheets API key) — sheet shared "Anyone with link".
//   3. Public sheet links (only if downloading is allowed for viewers).
const DEFAULTS = {
  SHEET_ID: "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs", // Account Automation Description_1Cr
  PERF_TAB: "Normalized Performance 2026",
  PERF_GID: "874859976",          // same tab's gid (used by public-link fallback)
  OVERRIDE_TAB: "Website",        // optional tab with key | value rows (see README)
  CAPITAL: "3500000",             // only used if the tab has no "Average Capital" / "Capital" row
  CACHE_SECONDS: "300",           // how long a result is reused (5 minutes)
  DEFAULT_YEAR: "2026",           // year shown when the page does not ask for one
};
// One tab per year: "Normalized Performance <year>". Add a line here for each new year's tab.
const YEAR_GIDS = { "2026": "874859976", "2027": "874862027" };
const SECRETS = ["GOOGLE_SERVICE_ACCOUNT", "GOOGLE_API_KEY"];

// Column positions in the performance tab (A = 0, B = 1, ...)
const COL = { date: 0, gross: 5, charges: 6, netPnl: 7, pctReturn: 8 };
// ─────────────────────────────────────────────────────────────────────────────

export async function onRequestGet(context) {
  const base = { ...DEFAULTS, ...pick(context.env, Object.keys(DEFAULTS).concat(SECRETS)) };
  const url = new URL(context.request.url);
  const fresh = url.searchParams.has("fresh");
  const asked = url.searchParams.get("year");
  if (asked && !YEAR_GIDS[asked]) return json({ ok: false, error: `No performance tab for ${asked}`, years: Object.keys(YEAR_GIDS) }, 404, 0);
  const env = forYear(base, asked || base.DEFAULT_YEAR);
  const y = env.YEAR;

  const cache = caches.default;
  const cacheKey = new Request(url.origin + "/api/performance?v=detail1&y=" + y, { method: "GET" });
  if (!fresh) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  // Build the numbers and store them twice: for a few minutes (normal use) and
  // for a day (backup, shown only if Google is slow or down).
  const backupKey = new Request(url.origin + "/api/performance?v=backup1&y=" + y, { method: "GET" });
  const refresh = buildPerformance(env).then(async (data) => {
    await Promise.all([
      cache.put(cacheKey, json(data, 200, Number(env.CACHE_SECONDS))),
      cache.put(backupKey, json(data, 200, 86400)),
    ]);
    return data;
  });
  context.waitUntil(refresh.catch(() => {}));

  try {
    const backup = fresh ? null : await cache.match(backupKey);
    const wait = backup ? new Promise((ok) => setTimeout(() => ok(null), 1500)) : new Promise(() => {});
    const data = await Promise.race([refresh.catch((e) => { if (backup) return null; throw e; }), wait]);
    if (data) return json(data, 200, Number(env.CACHE_SECONDS));
    return json({ ...(await backup.json()), stale: true }, 200, 0);
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) }, 502, 0);
  }
}

// Settings for one year's tab. The default year keeps any PERF_TAB / PERF_GID set in Cloudflare;
// the "Website" overrides tab only applies to the default year.
export function forYear(env, year) {
  const y = String(year || env.DEFAULT_YEAR || DEFAULTS.DEFAULT_YEAR);
  const isDefault = y === String(env.DEFAULT_YEAR || DEFAULTS.DEFAULT_YEAR);
  return {
    ...env, YEAR: y,
    PERF_TAB: isDefault ? env.PERF_TAB : `Normalized Performance ${y}`,
    PERF_GID: isDefault ? env.PERF_GID : YEAR_GIDS[y] || "",
    OVERRIDE_TAB: isDefault ? env.OVERRIDE_TAB : "",
  };
}

export async function buildPerformance(env, fetchImpl = fetch) {
  if (!env.YEAR) env = forYear({ ...DEFAULTS, ...env }, env.DEFAULT_YEAR);
  const overridesP = readOverrides(env, fetchImpl);   // read both tabs at the same time
  const { rows, source } = await readTab(env, env.PERF_TAB, env.PERF_GID, fetchImpl);
  const avgCap = averageCapital(rows, Number(env.CAPITAL));
  const metrics = computeMetrics(rows, avgCap.value);

  // Zerodha "verified P&L" link, if one is typed anywhere in the tab
  const flat = rows.map(r => r.join(" ")).join("\n");
  const verifiedUrl = (flat.match(/https:\/\/console\.zerodha\.com\/verified\/[A-Za-z0-9]+/) || [null])[0];

  // Optional overrides tab: lets you type an exact value for any metric
  const overrides = await overridesP;

  // Nifty 50 benchmark over the same dates (best effort)
  let benchmark = null;
  if (metrics.series.length) {
    benchmark = await niftySeries(metrics.series[0].date, metrics.series.at(-1).date, fetchImpl).catch(() => null);
  }
  const niftyReturn = benchmark && benchmark.length ? benchmark.at(-1).pct : null;

  const out = {
    ok: true,
    year: env.YEAR,
    years: Object.keys(YEAR_GIDS),
    sheetUrl: env.PERF_GID ? `https://docs.google.com/spreadsheets/d/${env.SHEET_ID}/edit?gid=${env.PERF_GID}#gid=${env.PERF_GID}` : null,
    source,
    updatedAt: new Date().toISOString(),
    verifiedUrl,
    capital: metrics.capital,
    capitalSource: avgCap.source,
    period: { from: metrics.series[0]?.date ?? null, to: metrics.series.at(-1)?.date ?? null },
    stats: {
      returnPct: metrics.returnPct,
      netPnl: metrics.netPnl,
      sharpe: metrics.sharpe,
      winRate: metrics.winRate,
      avgRR: metrics.avgRR,
      maxDD: metrics.maxDD,
      maxDDRs: metrics.maxDDRs,
      avgCapital: metrics.capital,
      avgProfit: metrics.avgProfit,
      avgLoss: metrics.avgLoss,
      tradingDays: metrics.tradingDays,
      niftyReturn,
      alpha: niftyReturn == null ? null : metrics.returnPct - niftyReturn,
    },
    series: metrics.series,          // [{date, pct}] cumulative %
    benchmark,                       // [{date, pct}] cumulative % or null
    detail: buildDetail(rows, metrics.days), // daily, monthly and index split for methodology.html
  };

  for (const [k, v] of Object.entries(overrides)) {
    if (k in out.stats) out.stats[k] = v;
    else if (k === "capital") out.capital = v;
    else if (k === "verifiedUrl") out.verifiedUrl = v;
  }
  if (out.stats.niftyReturn != null && !("alpha" in overrides)) {
    out.stats.alpha = out.stats.returnPct - out.stats.niftyReturn;
  }
  return out;
}

// ─── Metric maths ────────────────────────────────────────────────────────────
// Average capital: the number next to the "Average Capital" label in the tab
// (P22, label in O22). The label is searched anywhere in the tab, so a shifted
// column in the public CSV does not break it. If the label is missing, the
// average of the monthly "Capital" row; last resort the CAPITAL setting.
export function averageCapital(rows, fallback) {
  const norm = (x) => String(x ?? "").trim().toLowerCase();
  const rightOf = (r, i) => r.slice(i + 1).map(toNum).filter((x) => x > 0);
  for (const r of rows) {
    const i = r.findIndex((c) => norm(c) === "average capital");
    if (i >= 0) { const v = rightOf(r, i)[0]; if (v) return { value: v, source: "Average Capital cell" }; }
  }
  for (const r of rows) {
    const i = r.findIndex((c) => norm(c) === "capital");
    if (i >= 0) { const caps = rightOf(r, i).slice(0, 12); if (caps.length) return { value: sum(caps) / caps.length, source: "Capital row average" }; }
  }
  return { value: fallback, source: "CAPITAL setting" };
}

// Return and drawdown are measured on average capital, the same way as the
// sheet (% net return = net PnL / average capital; max DD = worst rupee
// peak-to-trough fall / average capital).
export function computeMetrics(rows, capital) {
  const days = [];
  for (const r of rows.slice(1)) {
    const date = parseDate(r[COL.date]);
    if (!date) continue;
    const pnl = toNum(r[COL.netPnl]);
    const pct = toNum(r[COL.pctReturn]); // already a percent, e.g. -1.00
    if (pnl === null || pct === null) continue;
    if (pnl === 0 && pct === 0) continue;          // weekend / holiday / no trade
    days.push({ date, pnl, pct: pct / 100, gross: toNum(r[COL.gross]) ?? pnl, charges: toNum(r[COL.charges]) ?? 0 });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  let cum = 0, peak = 0, maxDDRs = 0;
  const series = [];
  for (const d of days) {
    cum += d.pnl;
    peak = Math.max(peak, cum);
    maxDDRs = Math.max(maxDDRs, peak - cum);
    series.push({ date: d.date, pct: capital ? round((cum / capital) * 100, 3) : 0 });
  }
  const wins = days.filter(d => d.pnl > 0), losses = days.filter(d => d.pnl < 0);
  const avgProfit = wins.length ? sum(wins.map(d => d.pnl)) / wins.length : 0;
  const avgLoss = losses.length ? sum(losses.map(d => d.pnl)) / losses.length : 0;
  // Sharpe uses each day's % return on the capital used that day (column I)
  const pcts = days.map(d => d.pct);
  const mean = pcts.length ? sum(pcts) / pcts.length : 0;
  const sd = pcts.length > 1 ? Math.sqrt(sum(pcts.map(p => (p - mean) ** 2)) / (pcts.length - 1)) : 0;

  return {
    capital: round(capital, 0),
    returnPct: capital ? round((cum / capital) * 100, 2) : null,
    netPnl: round(cum, 0),
    sharpe: sd ? round((mean / sd) * Math.sqrt(252), 2) : null,
    winRate: days.length ? round((wins.length / days.length) * 100, 1) : null,
    avgRR: avgLoss ? round(avgProfit / -avgLoss, 2) : null,
    maxDD: capital ? round((maxDDRs / capital) * 100, 2) : null,
    maxDDRs: round(maxDDRs, 0),
    avgProfit: round(avgProfit, 0),
    avgLoss: round(avgLoss, 0),
    tradingDays: days.length,
    series,
    days,
  };
}

// Extra numbers for the "Methodology" page (methodology.html).
export function buildDetail(rows, days) {
  const norm = (x) => String(x ?? "").trim().toLowerCase();
  // First row with this label followed by a run of monthly numbers
  const monthly = (label) => {
    for (const r of rows) {
      const i = r.findIndex((c) => norm(c) === label);
      if (i < 0) continue;
      const v = r.slice(i + 1, i + 13).map(toNum);
      if (v.filter((x) => x !== null).length >= 2) return v;
    }
    return [];
  };
  const caps = monthly("capital");
  const total = (a) => (a.length ? round(sum(a.map((x) => x || 0)), 0) : null);
  const byMonth = new Map();
  for (const d of days) {
    const k = d.date.slice(0, 7);
    const m = byMonth.get(k) || { month: k, gross: 0, charges: 0, net: 0, days: 0 };
    m.gross += d.gross; m.charges += d.charges; m.net += d.pnl; m.days++;
    byMonth.set(k, m);
  }
  const months = [...byMonth.values()].map((m) => {
    const capital = caps[Number(m.month.slice(5)) - 1] || null;
    return { month: m.month, days: m.days, capital, gross: round(m.gross, 0), charges: round(m.charges, 0),
      net: round(m.net, 0), pct: capital ? round((m.net / capital) * 100, 2) : null };
  });
  // Drawdown measured on the capital in place on each day, shown next to the average-capital figure
  let c = 0, peak = 0, dd = 0;
  for (const d of days) { c += d.pct; peak = Math.max(peak, c); dd = Math.max(dd, peak - c); }
  return {
    daily: days.map((d) => ({ date: d.date, pnl: round(d.pnl, 0), pct: round(d.pct * 100, 2) })),
    months,
    gross: round(sum(days.map((d) => d.gross)), 0),
    charges: round(sum(days.map((d) => d.charges)), 0),
    nifty: total(monthly("nifty")),
    sensex: total(monthly("sensex")),
    maxDDOnCapital: round(dd * 100, 2),
    sumMonthlyPct: round(sum(months.map((m) => m.pct || 0)), 2),
  };
}

// ─── Optional "Website" overrides tab ────────────────────────────────────────
async function readOverrides(env, fetchImpl) {
  if (!env.OVERRIDE_TAB) return {};
  try {
    const { rows } = await readTab(env, env.OVERRIDE_TAB, null, fetchImpl);
    const out = {};
    for (const [k, v] of rows) {
      if (!k || v === undefined || v === "") continue;
      const n = toNum(v);
      out[String(k).trim()] = n === null ? String(v).trim() : n;
    }
    return out;
  } catch { return {}; }   // tab missing → no overrides
}

// ─── Reading a tab ───────────────────────────────────────────────────────────
export async function readTab(env, tab, gid, fetchImpl) {
  const errors = [];
  const range = encodeURIComponent(`'${tab.replace(/'/g, "''")}'!A1:AF`);
  const api = `https://sheets.googleapis.com/v4/spreadsheets/${env.SHEET_ID}/values/${range}?valueRenderOption=FORMATTED_VALUE`;

  if (env.GOOGLE_SERVICE_ACCOUNT) {
    try {
      const token = await googleToken(env.GOOGLE_SERVICE_ACCOUNT, fetchImpl);
      const r = await fetchImpl(api, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) return { rows: (await r.json()).values || [], source: "service-account" };
      errors.push(`service account: ${r.status} ${await short(r)}`);
    } catch (e) { errors.push(`service account: ${e.message}`); }
  }
  if (env.GOOGLE_API_KEY) {
    try {
      const r = await fetchImpl(`${api}&key=${encodeURIComponent(env.GOOGLE_API_KEY)}`);
      if (r.ok) return { rows: (await r.json()).values || [], source: "api-key" };
      errors.push(`api key: ${r.status} ${await short(r)}`);
    } catch (e) { errors.push(`api key: ${e.message}`); }
  }
  const pub = [`https://docs.google.com/spreadsheets/d/${env.SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(tab)}`];
  if (gid) pub.push(`https://docs.google.com/spreadsheets/d/${env.SHEET_ID}/export?format=csv&gid=${gid}`);
  for (const u of pub) {
    try {
      const r = await fetchImpl(u, { redirect: "follow" });
      const text = await r.text();
      if (r.ok && !text.trim().startsWith("<")) return { rows: parseCSV(text), source: u.includes("gviz") ? "public-gviz" : "public-export" };
      errors.push(`public link: ${r.status}`);
    } catch (e) { errors.push(`public link: ${e.message}`); }
  }
  throw new Error(`Could not read tab "${tab}". ${errors.join(" | ")}. ` +
    `Fix: add a GOOGLE_SERVICE_ACCOUNT secret in Cloudflare (see README), or allow viewers to download the sheet.`);
}
async function short(r) { try { return (await r.text()).slice(0, 160).replace(/\s+/g, " "); } catch { return ""; } }

// Service-account login (signed JWT → access token), cached ~55 minutes
let TOKEN = null;
async function googleToken(saJson, fetchImpl) {
  if (TOKEN && TOKEN.exp > Date.now() + 60000) return TOKEN.value;
  const sa = typeof saJson === "string" ? JSON.parse(saJson) : saJson;
  const now = Math.floor(Date.now() / 1000);
  const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({
    iss: sa.client_email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
    aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600,
  })}`;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned));
  const r = await fetchImpl("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${unsigned}.${b64u(sig)}`,
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`token: ${j.error_description || j.error || r.status}`);
  TOKEN = { value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return TOKEN.value;
}

// ─── Nifty 50 benchmark ──────────────────────────────────────────────────────
async function niftySeries(fromISO, toISO, fetchImpl) {
  const p1 = Math.floor(Date.parse(fromISO + "T00:00:00Z") / 1000) - 7 * 86400;
  const p2 = Math.floor(Date.parse(toISO + "T23:59:59Z") / 1000) + 86400;
  const u = `https://query1.finance.yahoo.com/v8/finance/chart/%5ENSEI?period1=${p1}&period2=${p2}&interval=1d`;
  const r = await fetchImpl(u, { headers: { "User-Agent": "Mozilla/5.0 (compatible; proption-site)" }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) return null;
  const j = await r.json();
  const res = j?.chart?.result?.[0];
  const ts = res?.timestamp || [], close = res?.indicators?.quote?.[0]?.close || [];
  const pts = [];
  for (let i = 0; i < ts.length; i++) {
    if (close[i] == null) continue;
    const d = new Date((ts[i] + 5.5 * 3600) * 1000).toISOString().slice(0, 10);
    pts.push({ date: d, close: close[i] });
  }
  // base = last close before the first trading day of the strategy
  const before = pts.filter(p => p.date < fromISO);
  const base = (before.at(-1) || pts[0])?.close;
  if (!base) return null;
  return pts.filter(p => p.date >= fromISO && p.date <= toISO)
            .map(p => ({ date: p.date, pct: round((p.close / base - 1) * 100, 3) }));
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12 };
export function parseDate(s) {
  if (!s) return null;
  s = String(s).trim();
  let m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s-,]+(\d{4})$/);      // 1 Jan 2026
  if (m) { const mo = MONTHS[m[2].slice(0, 4).toLowerCase()] || MONTHS[m[2].slice(0, 3).toLowerCase()]; if (mo) return iso(+m[3], mo, +m[1]); }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);                           // 2026-01-01
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);                        // 1/31/2026 (US export)
  if (m) return iso(+m[3], +m[1], +m[2]);
  return null;
}
function iso(y, m, d) { return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; }
export function toNum(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).replace(/Rs\.?|₹|,|%|\s/g, "");
  if (s === "" || s === "-") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export function parseCSV(text) {
  const rows = []; let row = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const sum = a => a.reduce((x, y) => x + y, 0);
const round = (n, p) => Math.round(n * 10 ** p) / 10 ** p;
function pick(o, keys) { const r = {}; for (const k of keys) if (o && o[k] != null && o[k] !== "") r[k] = o[k]; return r; }
function json(body, status, maxAge) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": maxAge ? `public, max-age=60, s-maxage=${maxAge}` : "no-store",
    },
  });
}
