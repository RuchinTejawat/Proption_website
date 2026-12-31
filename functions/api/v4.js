// Cloudflare Pages Function: GET /api/v4
//
// Record of the Intraday Stock System (V4) for the /intraday-stocks page. The page asks for this
// only after a visitor has read and accepted the regulatory notice.
// Reads the "V4_Record" tab of the Account Automation sheet. That tab holds one formula
// (QUERY + IMPORTRANGE) that copies only the trade columns of 'Stocks_intraday_V4' from the
// LiveOptions sheet; LiveOptions itself is never read from here.
import { readTab, toNum, parseDate } from "./performance.js";

const DEFAULTS = {
  SHEET_ID: "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs",
  V4_TAB: "V4_Record",
  V4_GID: "771004",
  V4_CACHE_SECONDS: "300",
};

export async function onRequestGet(context) {
  const env = { ...DEFAULTS };
  for (const k of [...Object.keys(DEFAULTS), "GOOGLE_SERVICE_ACCOUNT", "GOOGLE_API_KEY"]) if (context.env[k]) env[k] = context.env[k];
  const url = new URL(context.request.url);
  const cache = caches.default;
  // The saved copy lives 5 minutes at most and is named after today's IST date, so a new day never waits on yesterday's copy.
  const ist = new Date(Date.now() + 330 * 60000), today = ist.toISOString().slice(0, 10), closed = ist.getUTCHours() * 60 + ist.getUTCMinutes() >= 15 * 60 + 30;
  const key = new Request(`${url.origin}/api/v4?v=3&d=${today}&c=${closed ? 1 : 0}`, { method: "GET" });
  const out = (body) => new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-cache", "x-robots-tag": "noindex" } });
  if (!url.searchParams.has("fresh")) { const hit = await cache.match(key); if (hit) return out(await hit.text()); }
  try {
    const { rows } = await readTab(env, env.V4_TAB, env.V4_GID, fetch);
    // Today's entries count only after the market closes (3:30 PM IST); until then their P&L is still moving.
    const body = JSON.stringify(buildV4(rows, closed ? null : today));
    context.waitUntil(cache.put(key, new Response(body, { headers: { "content-type": "application/json", "cache-control": `max-age=${Number(env.V4_CACHE_SECONDS)}` } })));
    return out(body);
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "unavailable" }), { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
}

export function buildV4(rows, skipDate = null) {
  const head = (rows[0] || []).map((h) => String(h || "").trim().toLowerCase());
  const col = (name, fallback) => { const i = head.indexOf(name.toLowerCase()); return i >= 0 ? i : fallback; };
  const C = { date: col("Date", 0), no: col("EntryNo", 1), stock: col("StockName", 2), side: col("Side", 3), entry: col("EntryPrice", 4),
    time: col("EntryTime", 5), sl: col("StopLoss", 6), target: col("Target", 7), risk: col("RiskAmount", 9), exit: col("LTP", 10),
    pnl: col("PnL", 12), status: col("Status", 13) };

  const trades = [];
  for (const r of rows.slice(1)) {
    const date = parseDate(r[C.date]), stock = String(r[C.stock] || "").trim(), status = String(r[C.status] || "").trim().toUpperCase();
    if (!date || !stock || status.startsWith("SKIPPED") || date === skipDate) continue;
    const pnl = toNum(r[C.pnl]);
    if (!Number.isFinite(pnl)) continue;
    trades.push({ date, time: String(r[C.time] || "").slice(0, 5).replace(/:$/, ""), stock, side: String(r[C.side] || "").trim().toUpperCase(),
      entry: toNum(r[C.entry]), sl: toNum(r[C.sl]), target: toNum(r[C.target]), exit: toNum(r[C.exit]), risk: toNum(r[C.risk]), pnl, status });
  }
  if (!trades.length) return { ok: false, error: "no trades" };
  trades.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : tmin(a.time) - tmin(b.time)));

  const r0 = (x) => Math.round(x), r2 = (x) => Math.round(x * 100) / 100, r1 = (x) => Math.round(x * 10) / 10;
  const riskList = trades.map((t) => t.risk).filter((x) => x > 0).sort((a, b) => a - b);
  const riskPerTrade = riskList.length ? Math.round(riskList[riskList.length >> 1] / 100) * 100 : 10000;

  // Days
  const byDay = new Map();
  for (const t of trades) { const d = byDay.get(t.date) || { date: t.date, pnl: 0, n: 0, stocks: new Map() }; d.pnl += t.pnl; d.n++; d.stocks.set(t.stock, (d.stocks.get(t.stock) || 0) + 1); byDay.set(t.date, d); }
  let eq = 0, peak = 0, maxDD = 0, ddFrom = null, ddTo = null, peakDate = null;
  const days = [...byDay.values()].map((d) => {
    eq += d.pnl;
    if (eq > peak) { peak = eq; peakDate = d.date; }
    if (peak - eq > maxDD) { maxDD = peak - eq; ddFrom = peakDate; ddTo = d.date; }
    const top = Math.max(...d.stocks.values());
    return { date: d.date, pnl: r0(d.pnl), cum: r0(eq), entries: d.n, stocks: d.stocks.size, topRepeat: top };
  });
  const dayP = days.map((d) => d.pnl);
  const wins = trades.filter((t) => t.pnl > 0), losses = trades.filter((t) => t.pnl < 0);
  const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -losses.reduce((s, t) => s + t.pnl, 0);
  const total = trades.reduce((s, t) => s + t.pnl, 0);

  // Months
  const months = {};
  for (const d of days) { const m = d.date.slice(0, 7); (months[m] ||= { month: m, pnl: 0, days: 0, up: 0 }); months[m].pnl += d.pnl; months[m].days++; if (d.pnl > 0) months[m].up++; }

  // Exits
  const exits = {};
  for (const t of trades) { const k = t.status === "EOD EXIT" ? "Closed at 3:20 PM" : t.status === "SL HIT" ? "Stop-loss hit" : t.status === "TARGET HIT" ? "Target hit" : "Other / still marked open"; exits[k] = (exits[k] || 0) + 1; }

  return {
    ok: true,
    from: days[0].date, to: days[days.length - 1].date, tradingDays: days.length, trades: trades.length, riskPerTrade,
    total: r0(total), totalR: r1(total / riskPerTrade), avgDay: r0(total / days.length),
    upDays: dayP.filter((x) => x > 0).length, downDays: dayP.filter((x) => x < 0).length,
    bestDay: Math.max(...dayP), worstDay: Math.min(...dayP),
    maxDD: r0(maxDD), maxDDR: r1(maxDD / riskPerTrade), ddFrom, ddTo,
    tradeWinPct: r1(wins.length / trades.length * 100), avgWin: r0(gw / (wins.length || 1)), avgLoss: r0(-gl / (losses.length || 1)),
    payoff: r2((gw / (wins.length || 1)) / ((gl / (losses.length || 1)) || 1)), profitFactor: r2(gl ? gw / gl : 0),
    avgEntries: r1(trades.length / days.length), avgStocks: r1(days.reduce((s, d) => s + d.stocks, 0) / days.length),
    repeatDays: days.filter((d) => d.topRepeat >= 3).length, maxRepeat: Math.max(...days.map((d) => d.topRepeat)),
    exits, months: Object.values(months).map((m) => ({ ...m, pnl: r0(m.pnl) })), days,
  };
}

function tmin(t) { const m = String(t).match(/(\d+):(\d+)/); return m ? +m[1] * 60 + +m[2] : 0; }
