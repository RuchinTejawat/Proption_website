/**
 * Proption — backtest days for proption.in/stats   (paste into the Prop_System sheet)
 *
 * Extensions → Apps Script → paste → run updateMarketStats() after each monthly backtest
 * (or run installDailyTrigger() once and it runs itself every evening; it is cheap).
 *
 * Reads 'ATM Fixed SL' (entry prices only) and 'DTE Map V2' and writes ONE ROW PER TRADING
 * DAY of market data — date, index, days to expiry, India VIX, 9:20 ATM straddle (% of index),
 * index move 9:20 → 2:30 PM (%) — into the "Market_Stats" tab of the Account Automation sheet.
 * No P&L, quantities or trades leave this sheet. Days recorded live (Market_Live tab, written by
 * Proption_Market_Live.gs in LiveOptions) are replaced by these rows once the backtest covers them.
 */

const DEST_SHEET_ID = "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs"; // Account Automation Description_1Cr
const DEST_TAB = "Market_Stats";
const TRADES_TAB = "ATM Fixed SL";
const DTE_TAB = "DTE Map V2";
const HEADER = ["date", "index", "dte", "vix", "straddle_pct", "move_pct"];

function updateMarketStats() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const tr = ss.getSheetByName(TRADES_TAB), dm = ss.getSheetByName(DTE_TAB);
  const trades = tr.getRange(2, 1, tr.getLastRow() - 1, 12).getDisplayValues();
  const dte = dm.getRange(2, 1, dm.getLastRow() - 1, 3).getDisplayValues();
  const days = computeMarketDays(trades, dte);
  if (!days.length) throw new Error("No usable days found; Market_Stats left unchanged.");
  const out = [HEADER].concat(days.map(function (o) {
    return [o.d, o.idx, o.dte, o.vix == null ? "" : o.vix, Math.round(o.strad * 10000) / 10000, Math.round(o.move * 10000) / 10000];
  }));
  const dst = SpreadsheetApp.openById(DEST_SHEET_ID);
  const sh = dst.getSheetByName(DEST_TAB) || dst.insertSheet(DEST_TAB);
  sh.clearContents();
  if (sh.getMaxRows() < out.length + 5) sh.insertRowsAfter(sh.getMaxRows(), out.length + 5 - sh.getMaxRows());
  if (sh.getMaxColumns() < 6) sh.insertColumnsAfter(sh.getMaxColumns(), 6 - sh.getMaxColumns());
  sh.getRange(1, 1, out.length, 2).setNumberFormat("@");
  sh.getRange(1, 1, out.length, 6).setValues(out);
}

// Optional: run once to refresh every evening at about 4:15 PM IST.
function installDailyTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(function (t) { return t.getHandlerFunction() === "updateMarketStats"; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("updateMarketStats").timeBased()
    .everyDays(1).atHour(16).nearMinute(15).inTimezone("Asia/Kolkata").create();
}

/* ---------- pure calculation (no Google APIs; the website repo tests this same code) ---------- */
function computeMarketDays(trades, dteRows) {
  var num = function (x) { var s = String(x == null ? "" : x).replace(/,/g, "").trim(); if (s === "") return null; var n = parseFloat(s); return isFinite(n) ? n : null; };
  var tmin = function (t) { var m = String(t).match(/(\d+):(\d+)(?::\d+)?\s*(AM|PM)?/i); if (!m) return -1; var h = +m[1] % 12 + (/pm/i.test(m[3] || "") ? 12 : 0); if (!m[3]) h = +m[1]; return h * 60 + +m[2]; };
  var MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
  var dteMap = {};
  dteRows.forEach(function (r) {
    var m = String(r[0]).trim().match(/^(\d{1,2}) (\w{3}) (\d{4})$/); if (!m || !MON[m[2]]) return;
    var d = m[3] + "-" + MON[m[2]] + "-" + ("0" + m[1]).slice(-2);
    var dn = String(r[1] || "").trim(), ds = String(r[2] || "").trim();
    dteMap[d] = { NIFTY: /^\d+$/.test(dn) ? +dn : null, SENSEX: /^\d+$/.test(ds) ? +ds : null };
  });
  var vixBy = {}, days = {};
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
    var day = days[k], a = day.e[560], b = day.e[870];          // 9:20 AM and 2:30 PM entries
    if (!a || !b || !a.CE || !a.PE || !b.CE || !b.PE) return;
    if (!a.CE.px || !a.PE.px || b.CE.px == null || b.PE.px == null) return;
    var s1 = a.CE.K + a.CE.px - a.PE.px, s2 = b.CE.K + b.CE.px - b.PE.px;   // synthetic future
    var dd = dteMap[day.d]; var dte = dd ? dd[day.idx] : null;
    if (dte == null) return;
    res.push({ d: day.d, idx: day.idx, dte: dte, vix: a.vix, strad: (a.CE.px + a.PE.px) / s1 * 100, move: (s2 - s1) / s1 * 100 });
  });
  res.sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : x.idx < y.idx ? -1 : 1; });
  return res;
}

if (typeof module !== "undefined") module.exports = { computeMarketDays: computeMarketDays };
