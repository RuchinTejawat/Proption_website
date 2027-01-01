/**
 * Proption — Option Chain push (goes in the LiveOptions sheet's Apps Script)
 *
 * Every minute during market hours, copies the NIFTY and SENSEX option chains
 * (Nifty_Calc_SA, Sensex_Calc_SA) into the "Option_Chain" tab of the Account
 * Automation sheet, which the website reads. Only these columns are copied:
 * EV, Max profit, PMP, POP, BE, LTP, Strike (both sides). OI, IV, theta and
 * everything else in LiveOptions (including the Details tab) are never copied.
 *
 * Setup, once:
 *   1. Extensions > Apps Script in LiveOptions, + > Script, name it Proption_Option_Chain,
 *      paste this file, Save.
 *   2. Pick "ocpStart" in the function list and press Run. Allow the permissions.
 *   That's all. "ocpStop" turns it off, "ocpPushNow" sends one update right away.
 *
 * Every name starts with "ocp" so nothing clashes with the other scripts in LiveOptions.
 */

const OCP_TARGET_ID = "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs"; // Account Automation
const OCP_TAB = "Option_Chain";
const OCP_SOURCES = [
  { tab: "Nifty_Calc_SA", name: "NIFTY", col: 0 },   // written to A:M
  { tab: "Sensex_Calc_SA", name: "SENSEX", col: 14 }, // written to O:AA
];
// Source columns, zero-based: E G H I J M N O R S T U W
//   CE EV, Max Profit, PMP_Sell, POP_sell, CE BE, CE LTP, Strike, PE LTP, PE BE, POP_sell, PMP_Sell, Max Profit, PE EV
const OCP_COLS = [4, 6, 7, 8, 9, 12, 13, 14, 17, 18, 19, 20, 22];
const OCP_ROWS = 60, OCP_WIDTH = 27;
const OCP_HOURS = { from: "09:10", to: "15:45" }; // IST, Monday to Friday

function ocpTick() {
  const now = new Date();
  const day = Number(Utilities.formatDate(now, "Asia/Kolkata", "u")); // 1 = Monday … 7 = Sunday
  const hm = Utilities.formatDate(now, "Asia/Kolkata", "HH:mm");
  if (day > 5 || hm < OCP_HOURS.from || hm > OCP_HOURS.to) return;
  ocpPush_();
}

function ocpPushNow() { ocpPush_(); SpreadsheetApp.getActive().toast("Option chain sent to the website sheet.", "Proption", 5); }

function ocpPush_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const src = SpreadsheetApp.getActive();
    const grid = [];
    for (let r = 0; r < OCP_ROWS; r++) grid.push(new Array(OCP_WIDTH).fill(""));

    for (const s of OCP_SOURCES) {
      const sh = src.getSheetByName(s.tab);
      if (!sh) continue;
      grid[0][s.col] = s.name;
      // Label / value pairs: spot, synthetic future, ATM, VIX, lot size, expiry, time of update…
      const meta = sh.getRange("A2:B12").getDisplayValues();
      meta.forEach((m, i) => { grid[1 + i][s.col] = m[0]; grid[1 + i][s.col + 1] = m[1]; });
      // Chain: header row is sheet row 2, strikes below it
      const data = sh.getRange(2, 1, OCP_ROWS - 14, 23).getDisplayValues();
      let out = 13;
      data.forEach((row, i) => {
        if (i > 0 && String(row[13]).trim() === "") return; // no strike
        if (out >= OCP_ROWS) return;
        OCP_COLS.forEach((c, j) => { grid[out][s.col + j] = row[c]; });
        out++;
      });
    }

    const tgt = SpreadsheetApp.openById(OCP_TARGET_ID).getSheetByName(OCP_TAB);
    if (!tgt) throw new Error('Tab "' + OCP_TAB + '" not found in the Account Automation sheet.');
    const range = tgt.getRange(1, 1, OCP_ROWS, OCP_WIDTH);
    range.setNumberFormat("@");   // keep every value exactly as shown (13.47%, 31,447.00 …)
    range.setValues(grid);
  } finally {
    lock.releaseLock();
  }
}

function ocpStart() {
  ocpStop();
  ScriptApp.newTrigger("ocpTick").timeBased().everyMinutes(1).create();
  ocpPush_();
  SpreadsheetApp.getActive().toast("Option chain updates are on: every minute, 9:10 AM to 3:45 PM, Monday to Friday.", "Proption", 8);
}

function ocpStop() {
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === "ocpTick") ScriptApp.deleteTrigger(t); });
}
