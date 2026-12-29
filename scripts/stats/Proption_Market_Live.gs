/**
 * Proption — live daily record for proption.in/stats   (paste into the LiveOptions sheet)
 *
 * Extensions → Apps Script → new file → paste → run installLiveTrigger() once and allow permissions.
 * Your price feed into Nifty_Calc_SA / Sensex_Calc_SA must be running at 9:20 AM and 2:30 PM.
 *
 * At 9:20 AM it notes, for Nifty and Sensex: the synthetic future, the ATM straddle (call + put
 * LTP at the strike nearest the synthetic future), India VIX and the days to expiry.
 * At 2:30 PM it notes the synthetic future again and works out the move.
 * It appends one row per index per day to the "Market_Live" tab of the Account Automation sheet.
 * Only those numbers leave this sheet: no token, no Details tab, no formulas.
 */

const LIVE_DEST_ID = "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs"; // Account Automation Description_1Cr
const LIVE_TAB = "Market_Live";
const LIVE_HEADER = ["date", "index", "dte", "vix", "straddle_pct", "move_pct", "fut_920", "time_920", "fut_1430", "time_1430"];
const LIVE_SOURCES = [
  // index, tab, synthetic future cell, table (CE EP, CE LTP, Strike, PE LTP, PE EP), expiry cell
  { index: "NIFTY",  tab: "Overall Payoff",        fut: "I1", table: "F4:J13", expTab: "CE Payoff",        exp: "F3" },
  { index: "SENSEX", tab: "Overall Payoff_Sensex", fut: "H6", table: "E9:I18", expTab: "CE Payoff_Sensex", exp: "F3" },
];
const VIX_CELL = ["CE Payoff", "C6"];            // =GOOGLEFINANCE("INDEXNSE:INDIA_VIX")/100

// Runs every minute; does real work only once in each window.
function liveTick() {
  const now = new Date();
  const tz = "Asia/Kolkata";
  const dow = Number(Utilities.formatDate(now, tz, "u"));
  if (dow >= 6) return;
  const hm = Number(Utilities.formatDate(now, tz, "H")) * 60 + Number(Utilities.formatDate(now, tz, "m"));
  if (hm >= 560 && hm <= 575) recordOpen_(now);        // 9:20 – 9:35
  else if (hm >= 870 && hm <= 885) recordMid_(now);    // 2:30 – 2:45
}

function recordOpen_(now) {
  const tz = "Asia/Kolkata", today = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const sh = liveSheet_();
  const have = existing_(sh, today);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const vixRaw = num_(ss.getSheetByName(VIX_CELL[0]).getRange(VIX_CELL[1]).getValue());
  const vix = vixRaw ? Math.round(vixRaw * 10000) / 100 : "";
  LIVE_SOURCES.forEach(function (s) {
    if (have[s.index]) return;
    const src = ss.getSheetByName(s.tab); if (!src) return;
    const fut = num_(src.getRange(s.fut).getValue());
    if (!(fut > 0)) return;
    let best = null;
    src.getRange(s.table).getValues().forEach(function (r) {
      const k = num_(r[2]), ce = num_(r[1]), pe = num_(r[3]);
      if (k > 0 && ce > 0 && pe > 0 && (!best || Math.abs(k - fut) < Math.abs(best.k - fut))) best = { k: k, ce: ce, pe: pe };
    });
    if (!best) return;
    const exp = ss.getSheetByName(s.expTab).getRange(s.exp).getValue();
    const dte = tradingDaysTo_(now, exp);
    if (dte == null) return;
    sh.appendRow([today, s.index, dte, vix, Math.round((best.ce + best.pe) / fut * 1000000) / 10000, "", fut, Utilities.formatDate(now, tz, "HH:mm"), "", ""]);
  });
}

function recordMid_(now) {
  const tz = "Asia/Kolkata", today = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const sh = liveSheet_();
  const rows = sh.getDataRange().getDisplayValues();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  LIVE_SOURCES.forEach(function (s) {
    for (let i = rows.length - 1; i >= 1; i--) {
      if (rows[i][0] !== today || rows[i][1] !== s.index) continue;
      if (rows[i][5] !== "") return;                         // already done
      const f1 = num_(rows[i][6]), f2 = num_(ss.getSheetByName(s.tab).getRange(s.fut).getValue());
      if (!(f1 > 0) || !(f2 > 0)) return;
      sh.getRange(i + 1, 6).setValue(Math.round((f2 - f1) / f1 * 1000000) / 10000);
      sh.getRange(i + 1, 9, 1, 2).setValues([[f2, Utilities.formatDate(now, tz, "HH:mm")]]);
      return;
    }
  });
}

function liveSheet_() {
  const dst = SpreadsheetApp.openById(LIVE_DEST_ID);
  let sh = dst.getSheetByName(LIVE_TAB);
  if (!sh) { sh = dst.insertSheet(LIVE_TAB); sh.getRange("A:B").setNumberFormat("@"); sh.appendRow(LIVE_HEADER); }
  return sh;
}
function existing_(sh, today) {
  const seen = {};
  sh.getDataRange().getDisplayValues().forEach(function (r) { if (r[0] === today) seen[r[1]] = true; });
  return seen;
}
// Weekdays after today up to and including the expiry date (exchange holidays are not removed).
function tradingDaysTo_(now, exp) {
  if (!(exp instanceof Date)) { exp = new Date(exp); if (isNaN(exp)) return null; }
  const tz = "Asia/Kolkata";
  const a = new Date(Utilities.formatDate(now, tz, "yyyy-MM-dd") + "T00:00:00Z");
  const b = new Date(Utilities.formatDate(exp, tz, "yyyy-MM-dd") + "T00:00:00Z");
  if (b < a) return null;
  let n = 0;
  for (let d = new Date(a); d < b; d.setUTCDate(d.getUTCDate() + 1)) {
    const next = new Date(d); next.setUTCDate(next.getUTCDate() + 1);
    const w = next.getUTCDay(); if (w !== 0 && w !== 6) n++;
  }
  return n;
}
function num_(v) { const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[,₹\s%]/g, "")); return isFinite(n) ? n : null; }

// Run once. Re-running replaces the old trigger instead of adding a second one.
function installLiveTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(function (t) { return t.getHandlerFunction() === "liveTick"; })
    .forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("liveTick").timeBased().everyMinutes(1).create();
}
