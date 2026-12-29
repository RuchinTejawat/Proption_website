/**
 * Proption — daily market statistics for proption.in/stats
 *
 * Paste into the Prop_System sheet: Extensions → Apps Script (a new file is fine).
 * Run installDailyTrigger() once and allow the permissions it asks for.
 * You can also run updateMarketStats() by hand at any time.
 *
 * Every day at about 4:15 PM IST it reads 'ATM Fixed SL' (entry rows only) and
 * 'DTE Map V2', works out MARKET statistics only (index move 9:20 AM → 2:30 PM,
 * the 9:20 AM ATM straddle price and India VIX), and writes one small JSON text
 * into cell A1 of the "Market_Stats" tab of the Account Automation sheet.
 * The website rebuilds at 4:45 PM IST and turns that text into the three pages.
 * No P&L, no quantities and nothing else from this sheet leaves it.
 */

const DEST_SHEET_ID = "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs"; // Account Automation Description_1Cr
const DEST_TAB = "Market_Stats";
const TRADES_TAB = "ATM Fixed SL";
const DTE_TAB = "DTE Map V2";

function updateMarketStats() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tr = ss.getSheetByName(TRADES_TAB), dm = ss.getSheetByName(DTE_TAB);
  const trades = tr.getRange(2, 1, tr.getLastRow() - 1, 12).getDisplayValues();
  const dte = dm.getRange(2, 1, dm.getLastRow() - 1, 3).getDisplayValues();
  const stats = computeMarketStats(trades, dte);
  if (!stats) throw new Error("No usable days found; Market_Stats left unchanged.");
  stats.updated = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm");

  const dst = SpreadsheetApp.openById(DEST_SHEET_ID);
  const sh = dst.getSheetByName(DEST_TAB) || dst.insertSheet(DEST_TAB);
  sh.getRange("A1").setNumberFormat("@").setValue(JSON.stringify(stats));
  sh.getRange("A2").setValue("Written by Proption_Market_Stats in the Prop_System sheet. Read by proption.in at build time. Do not edit.");
}

// Run once. Re-running replaces the old trigger instead of adding a second one.
function installDailyTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(function (t) { return t.getHandlerFunction() === "updateMarketStats"; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("updateMarketStats").timeBased()
    .everyDays(1).atHour(16).nearMinute(15).inTimezone("Asia/Kolkata").create();
}

/* ---------- pure calculation (no Google APIs; the website repo tests this same code) ---------- */
function computeMarketStats(trades, dteRows) {
  var num = function (x) { var s = String(x == null ? "" : x).replace(/,/g, "").trim(); if (s === "") return null; var n = parseFloat(s); return isFinite(n) ? n : null; };
  var tmin = function (t) { var m = String(t).match(/(\d+):(\d+)(?::\d+)?\s*(AM|PM)?/i); if (!m) return -1; var h = +m[1] % 12 + (/pm/i.test(m[3] || "") ? 12 : 0); if (!m[3] && +m[1] >= 12) h = +m[1]; return h * 60 + +m[2]; };
  var MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
  var dteMap = {};
  dteRows.forEach(function (r) {
    var m = String(r[0]).trim().match(/^(\d{1,2}) (\w{3}) (\d{4})$/); if (!m || !MON[m[2]]) return;
    var d = m[3] + "-" + MON[m[2]] + "-" + ("0" + m[1]).slice(-2);
    var dn = String(r[1] || "").trim(), ds = String(r[2] || "").trim();
    dteMap[d] = { NIFTY: /^\d+$/.test(dn) ? +dn : null, SENSEX: /^\d+$/.test(ds) ? +ds : null };
  });
  var vixBy = {}, days = {}, cur = null;
  trades.forEach(function (r) {
    var id = String(r[0]).trim(); if (!id) return;
    var date = String(r[1]).trim(), time = String(r[2]).trim();
    if (id.indexOf(".") < 0) { vixBy[date + "|" + time] = num(r[11]); return; }
    var typ = String(r[5]).trim(), K = num(r[6]), px = num(r[9]);
    if ((typ !== "CE" && typ !== "PE") || K == null) return;
    var idx = K > 40000 ? "SENSEX" : "NIFTY", key = date + "|" + idx, t = tmin(time);
    var day = days[key] || (days[key] = { d: date, idx: idx, e: {} });
    var e = day.e[t] || (day.e[t] = { vix: vixBy[date + "|" + time] });
    e[typ] = { K: K, px: px };
  });
  var res = [];
  Object.keys(days).forEach(function (k) {
    var day = days[k], a = day.e[560], b = day.e[870];          // 9:20 AM and 2:30 PM
    if (!a || !b || !a.CE || !a.PE || !b.CE || !b.PE) return;
    if (!a.CE.px || !a.PE.px || b.CE.px == null || b.PE.px == null) return;
    var s1 = a.CE.K + a.CE.px - a.PE.px, s2 = b.CE.K + b.CE.px - b.PE.px;
    var dd = dteMap[day.d]; var dte = dd ? dd[day.idx] : null;
    if (dte == null) return;
    res.push({ d: day.d, idx: day.idx, dte: dte, vix: a.vix, strad: (a.CE.px + a.PE.px) / s1 * 100, move: (s2 - s1) / s1 * 100 });
  });
  if (!res.length) return null;
  res.sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : 0; });

  var r2 = function (x) { return Math.round(x * 100) / 100; }, r1 = function (x) { return Math.round(x * 10) / 10; };
  var median = function (a) { a = a.slice().sort(function (x, y) { return x - y; }); var n = a.length, h = n >> 1; return n % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
  var B = [0, 0.25, 0.5, 1, 2, 99];
  var summ = function (g) {
    var m = g.map(function (o) { return Math.abs(o.move); }), n = g.length;
    var share = function (f) { return r1(g.filter(f).length / n * 100); };
    var dist = []; for (var i = 0; i < 5; i++) dist.push(r1(m.filter(function (x) { return x >= B[i] && x < B[i + 1]; }).length / n * 100));
    return { n: n, strad: r2(median(g.map(function (o) { return o.strad; }))), move: r2(median(m)), avg: r2(m.reduce(function (s, x) { return s + x; }, 0) / n),
      inside: share(function (o) { return Math.abs(o.move) < o.strad; }), dist: dist,
      over1: share(function (o) { return Math.abs(o.move) >= 1; }), up: share(function (o) { return o.move > 0; }) };
  };
  var VIX = [["Below 12", 0, 12], ["12 to 15", 12, 15], ["15 to 18", 15, 18], ["18 to 22", 18, 22], ["22 and above", 22, 999]];
  var out = { from: res[0].d, to: res[res.length - 1].d, dte: {}, vix: {}, latest: {} };
  ["NIFTY", "SENSEX"].forEach(function (ix) {
    var g = res.filter(function (o) { return o.idx === ix; }); if (!g.length) return;
    var D = out.dte[ix] = {};
    g.map(function (o) { return o.dte; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort().forEach(function (v) {
      D[String(v)] = summ(g.filter(function (o) { return o.dte === v; }));
    });
    D.all = summ(g);
    out.vix[ix] = {};
    VIX.forEach(function (b) { var s = g.filter(function (o) { return o.vix != null && o.vix >= b[1] && o.vix < b[2]; }); if (s.length) out.vix[ix][b[0]] = summ(s); });
    var L = g[g.length - 1];
    out.latest[ix] = { d: L.d, dte: L.dte, vix: L.vix, strad: r2(L.strad), move: r2(L.move), inside: Math.abs(L.move) < L.strad };
    out[ix === "SENSEX" ? "sensex_from" : "nifty_from"] = g[0].d;
  });
  return out;
}

if (typeof module !== "undefined") module.exports = { computeMarketStats: computeMarketStats };
