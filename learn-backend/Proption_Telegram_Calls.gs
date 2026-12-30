/**
 * Proption — Intraday stock calls to Telegram   (paste into the LiveOptions sheet)
 *
 * STEP 1 (test): posts the Intraday Stock System's calls from 'Stocks_intraday_V4' to a private
 * Telegram channel, as a subscriber would see them:
 *   • each new call the moment the scanner writes it (stock, side, entry, stop-loss, target, quantity)
 *   • "Stop-loss hit" / "Target hit" when the scanner marks it
 *   • 3:20 PM reminder to close open positions
 *   • 4:00 PM summary of every call today
 * Every message sent is written to the "Telegram_Log" tab (keep it: research records must be kept).
 *
 * All names in this file start with "ptc" so they can't clash with other scripts in the same project.
 * SETUP: reload the sheet → menu "Proption Calls" → 1. Set bot token → 2. Find my channel →
 *        3. Send test message → 4. Start. The bot token is kept in the script's private settings,
 *        never in a cell.
 *
 * PERSONAL CALLS (STEP 2): every call, alert, reminder and summary is also sent privately to each active
 * subscriber in the "Stock Subscribers" tab of the Proption Academy sheet, with the quantity worked out from
 * their own risk per day ÷ 12. Menu → 5. Connect bot to website (once), so subscribers can press Start.
 */

const PTC_VERSION = "2026-12-30 v8";
const PTC_CALLS_TAB = "Stocks_intraday_V4";
const PTC_LOG_TAB = "Telegram_Log";
const PTC_SUBS_SHEET_ID = "1yBGaYS3dASiPmYUvC3YCb8govZFTOJ1SWv49k0ZhPus";   // Proption Academy
const PTC_SUBS_TAB = "Stock Subscribers";
const PTC_WEBSITE_HOOK = "https://proption.in/api/telegram";
const PTC = {
  personal: true,                 // also send each message privately to active subscribers
  maxCallsPerStockPerDay: 0,      // 0 = post every call, even when the same stock repeats (set e.g. 2 to cap repeats)
  maxDelayMinutes: 15,            // a call found later than this after its entry time is not sent (logged as LATE)
  sizeAtRisk: 1000,               // the quantity shown in each call is for this risk per entry (₹)
  raLine: "Research Analyst: CA Prachi Mehta · SEBI RA No. INH000017879",   // shown under every call and the summary
};
// Sheet columns (A = 0)
const PTC_COL = { date: 0, no: 1, stock: 2, side: 4, entry: 5, time: 6, sl: 7, target: 8, risk: 10, ltp: 11, pct: 12, pnl: 13, status: 14, id: 16 };

/* ───────── Menu and setup ───────── */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Proption Calls")
    .addItem("1. Set bot token", "ptcSetBotToken")
    .addItem("2. Find my channel", "ptcFindChannel")
    .addItem("2b. Type channel ID instead", "ptcSetChannelManually")
    .addItem("3. Send test message", "ptcSendTest")
    .addSeparator()
    .addItem("4. Start (every minute in market hours)", "ptcStartCalls")
    .addItem("5. Connect bot to website (for personal calls)", "ptcConnectWebsite")
    .addItem("Stop", "ptcStopCalls")
    .addSeparator()
    .addItem("Test: replay today's calls now", "ptcReplayToday")
    .addItem("Check setup", "ptcCheckSetup")
    .addToUi();
}
function ptcSetBotToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("Bot token", "Paste the token that @BotFather gave you. It is stored privately in this script, not in the sheet.", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const t = r.getResponseText().trim();
  if (!/^\d+:[\w-]{30,}$/.test(t)) { ui.alert("That doesn't look like a bot token. It should look like 123456789:ABC..."); return; }
  PropertiesService.getScriptProperties().setProperty("TG_TOKEN", t);
  const me = ptcTg_("getMe", {});
  ui.alert(me && me.ok ? `Saved. Your bot is @${me.result.username}.` : "Saved, but Telegram did not accept the token. Check it and try again.");
}
function ptcFindChannel() {
  const ui = SpreadsheetApp.getUi();
  const me = ptcTg_("getMe", {});
  if (!me || !me.ok) { ui.alert("The bot token isn't working. Run step 1 again."); return; }
  const hook = ptcTg_("getWebhookInfo", {});
  if (hook && hook.ok && hook.result.url) {
    ui.alert("The bot is connected to the website (step 5), so it can't search for channels. Use \"2b. Type channel ID instead\".");
    return;
  }
  const u = ptcTg_("getUpdates", { allowed_updates: ["channel_post", "my_chat_member", "message"] });
  const chats = {}, seen = [];
  ((u && u.result) || []).forEach((x) => {
    const c = (x.channel_post && x.channel_post.chat) || (x.my_chat_member && x.my_chat_member.chat) || (x.message && x.message.chat);
    if (c) seen.push(c.type + (c.title ? ` "${c.title}"` : ""));
    if (c && (c.type === "channel" || c.type === "supergroup" || c.type === "group")) chats[c.id] = c.title;
  });
  const ids = Object.keys(chats);
  if (!ids.length) {
    ui.alert(`No channel found for @${me.result.username}.\n\nTelegram has ${seen.length} recent update(s) for this bot${seen.length ? ": " + seen.join(", ") : ""}.\n\n` +
      "Check that this exact bot is in the channel's Administrators list, then post a NEW message in the channel and try again. " +
      "Or use \"2b. Type channel ID instead\".");
    return;
  }
  const id = ids[ids.length - 1];
  PropertiesService.getScriptProperties().setProperty("TG_CHAT", id);
  ui.alert(`Channel saved: "${chats[id]}".`);
}
function ptcSetChannelManually() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt("Channel ID", "Open web.telegram.org, open your channel, and copy the number at the end of the address (it starts with -). " +
    "If it does not start with -100, the script adds it. A public channel's @username also works.", ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  let id = r.getResponseText().trim().replace(/^.*#/, "");
  if (/^-?\d+$/.test(id) && !/^-100/.test(id)) id = "-100" + id.replace(/^-/, "");
  if (!/^(-100\d+|@\w{5,})$/.test(id)) { ui.alert("That doesn't look like a channel ID."); return; }
  const c = ptcTg_("getChat", { chat_id: id });
  if (!c || !c.ok) { ui.alert("The bot can't see that channel. Make sure the bot is an admin of it, then try again."); return; }
  PropertiesService.getScriptProperties().setProperty("TG_CHAT", String(c.result.id));
  ui.alert(`Channel saved: "${c.result.title}".`);
}
function ptcSendTest() {
  const ok = ptcSend_("✅ <b>Proption test</b>\nThe Intraday Stock System alerts are connected to this channel.", "TEST", "test-" + Date.now());
  SpreadsheetApp.getUi().alert(ok ? "Sent. Check the channel." : "Could not send. Check steps 1 and 2.");
}
function ptcConnectWebsite() {
  const ui = SpreadsheetApp.getUi();
  const token = PropertiesService.getScriptProperties().getProperty("TG_TOKEN");
  if (!token) { ui.alert("Run step 1 first."); return; }
  const r = ptcTg_("setWebhook", { url: PTC_WEBSITE_HOOK, secret_token: ptcWebhookSecret_(token), allowed_updates: ["message", "my_chat_member"], drop_pending_updates: true });
  if (!r || !r.ok) { ui.alert("Telegram did not accept it: " + (r ? `${r.error_code || ""} ${r.description || ""}` : "no answer")); return; }
  Utilities.sleep(1500);
  const h = ptcTg_("getWebhookInfo", {});
  ui.alert("Connected to " + (h && h.ok ? h.result.url : PTC_WEBSITE_HOOK) + ".\n\nNow open your personal Start link and press Start. " +
    "If the bot doesn't reply within a few seconds, run Check setup: it will show Telegram's last error from the website.");
}
function ptcWebhookSecret_(token) {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, "proption-webhook:" + token, Utilities.Charset.UTF_8);
  return d.map((b) => ((b + 256) % 256).toString(16).padStart(2, "0")).join("").slice(0, 48);
}
// Sends every call of today (repeats included) again, marked as a test, to the channel and to connected
// subscribers. It does not change what the normal every-minute run has already sent.
function ptcReplayToday() {
  const ui = SpreadsheetApp.getUi();
  const today = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd");
  const rows = ptcTodaysRows_(today).filter((r) => String(r[PTC_COL.status]).toUpperCase().indexOf("SKIPPED") !== 0);
  if (!rows.length) { ui.alert("No calls in " + PTC_CALLS_TAB + " for today yet."); return; }
  const ok = ui.alert("Test replay", `Send all ${rows.length} of today's calls again, marked TEST, to the channel` +
    (PTC.personal ? " and to every connected subscriber" : "") + "?", ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const tag = "🧪 <b>TEST REPLAY</b> (not a live call)\n";
  let n = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], key = "test-" + today + "-" + i;
    if (ptcSend_(tag + ptcCallText_(r), "TEST", key)) n++;
    else if (i === 0) { ui.alert("Telegram refused the first message:\n\n" + PTC_LAST_ERROR + "\n\n" + ptcExplain_(PTC_LAST_ERROR)); return; }
    ptcBroadcast_((sub) => tag + ptcCallText_(r, sub), "TEST-DM", key);
    Utilities.sleep(400);
  }
  ui.alert(`Sent ${n} of ${rows.length} calls to the channel. Subscriber results are in the ${PTC_LOG_TAB} tab (TEST-DM rows).`);
}
function ptcCheckSetup() {
  const p = PropertiesService.getScriptProperties();
  const me = ptcTg_("getMe", {}), chat = p.getProperty("TG_CHAT"), hook = ptcTg_("getWebhookInfo", {});
  let ch = null; if (chat) ch = ptcTg_("getChat", { chat_id: chat });
  let admin = null; if (chat && me && me.ok) admin = ptcTg_("getChatMember", { chat_id: chat, user_id: String(me.result.id) });
  const subs = ptcSubscribers_().length;
  const meRaw = PTC_LAST_RAW;
  const lines = [
    "Script version: " + PTC_VERSION,
    "Bot token: " + (me && me.ok ? "OK, @" + me.result.username : "problem → " + meRaw),
    "Channel: " + (!chat ? "not saved → run 2b" : ch && ch.ok ? `"${ch.result.title}" (${chat})` : `${chat}, but the bot can't open it → re-add the bot as admin, then 2b`),
    "Bot in channel: " + (admin && admin.ok ? admin.result.status + (admin.result.can_post_messages === false ? " (cannot post!)" : "") : (admin ? admin.description || "unknown" : "–")),
    "Website connection (step 5): " + (hook && hook.ok && hook.result.url ? "connected to " + hook.result.url : "not connected → run step 5"),
    hook && hook.ok && hook.result.last_error_message ? "  Last error from website: " + hook.result.last_error_message +
      (/403/.test(hook.result.last_error_message) ? " (TG_BOT_TOKEN in Cloudflare doesn't match this bot)" : /503/.test(hook.result.last_error_message) ? " (TG_BOT_TOKEN not saved in Cloudflare, or site not redeployed)" : "") : "",
    hook && hook.ok && hook.result.pending_update_count ? "  Messages waiting for the website: " + hook.result.pending_update_count : "",
    "Every-minute run: " + (ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === "ptcTick") ? "on" : "off → run step 4 (Start)"),
    "Connected active subscribers: " + subs,
    "Script files in this project: open Apps Script and check there is only ONE file with this code.",
  ];
  SpreadsheetApp.getUi().alert("Setup check\n\n" + lines.filter(String).join("\n"));
}
function ptcExplain_(err) {
  if (/not a member|chat not found|need administrator|not enough rights/i.test(err)) return "The bot can't post in the saved channel. Make sure THIS bot (the token from step 1) is an admin of the channel with 'Post messages', then run 2b with the channel ID again.";
  if (/Unauthorized|401/i.test(err)) return "The bot token isn't valid any more. Run step 1 again with the current token from BotFather.";
  if (/can't parse entities/i.test(err)) return "The message formatting was rejected. Tell Claude this exact error.";
  if (/No channel is saved/i.test(err)) return "Use menu Proption Calls → 2b. Type channel ID instead, and paste your channel's ID (from web.telegram.org). Then run 5. Connect bot to website again and try this test once more.";
  if (/Too Many Requests|429/i.test(err)) return "Telegram asked us to slow down. Wait a minute and try again.";
  return "Send this error to Claude.";
}
function ptcStartCalls() {
  ptcStopCalls();
  ScriptApp.newTrigger("ptcTick").timeBased().everyMinutes(1).create();
  SpreadsheetApp.getUi().alert("Started. Calls will post every trading day from 9:15 AM to 4:05 PM.");
}
function ptcStopCalls() {
  ScriptApp.getProjectTriggers().filter((t) => ["ptcTick", "tick"].indexOf(t.getHandlerFunction()) >= 0).forEach((t) => ScriptApp.deleteTrigger(t));
}

/* ───────── Every minute ───────── */
function ptcTick() {
  const tz = "Asia/Kolkata", now = new Date();
  if (Number(Utilities.formatDate(now, tz, "u")) >= 6) return;
  const hm = Number(Utilities.formatDate(now, tz, "H")) * 60 + Number(Utilities.formatDate(now, tz, "m"));
  if (hm < 555 || hm > 965) return;                       // 9:15 AM – 4:05 PM
  const today = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try {
    const sent = ptcSentToday_(today);
    const rows = ptcTodaysRows_(today);
    const perStock = {};
    // 1. New calls, in the order the scanner wrote them
    rows.forEach((r) => {
      const id = r[PTC_COL.id] || `${today}-${r[PTC_COL.no]}-${r[PTC_COL.stock]}`;
      const st = String(r[PTC_COL.status]).toUpperCase();
      if (st.indexOf("SKIPPED") === 0) return;
      perStock[r[PTC_COL.stock]] = (perStock[r[PTC_COL.stock]] || 0) + 1;
      const over = PTC.maxCallsPerStockPerDay && perStock[r[PTC_COL.stock]] > PTC.maxCallsPerStockPerDay;
      if (!sent["CALL|" + id] && !sent["LATE|" + id]) {
        const late = PTC.maxDelayMinutes && hm - ptcTmin_(r[PTC_COL.time]) > PTC.maxDelayMinutes;
        if (over) { if (!sent["SKIP|" + id]) { ptcLog_("SKIP", id, "", "not posted: more than " + PTC.maxCallsPerStockPerDay + " calls in " + r[PTC_COL.stock] + " today"); sent["SKIP|" + id] = 1; } }
        else if (late) { ptcLog_("LATE", id, "", `not posted: found ${hm - ptcTmin_(r[PTC_COL.time])} min after its ${ptcHhmm_(r[PTC_COL.time])} entry`); sent["LATE|" + id] = 1; }
        else if (ptcSend_(ptcCallText_(r), "CALL", id)) sent["CALL|" + id] = 1;
      }
      if (sent["CALL|" + id] && !sent["DMCALL|" + id]) { ptcBroadcast_((sub) => ptcCallText_(r, sub), "DMCALL", id); sent["DMCALL|" + id] = 1; }
      // 2. Stop-loss / target alerts for calls that were posted
      if (sent["CALL|" + id] && !sent["EXIT|" + id] && (st === "SL HIT" || st === "TARGET HIT")) {
        if (ptcSend_(ptcExitText_(r, st), "EXIT", id)) sent["EXIT|" + id] = 1;
      }
      if (sent["EXIT|" + id] && !sent["DMEXIT|" + id]) { ptcBroadcast_(() => ptcExitText_(r, st), "DMEXIT", id); sent["DMEXIT|" + id] = 1; }
    });
    // 3. 3:20 PM close reminder
    const CLOSE_TXT = "⏰ <b>3:20 PM: close all open intraday positions now.</b>";
    if (hm >= 920 && !sent["CLOSE|" + today]) { ptcSend_(CLOSE_TXT, "CLOSE", today); ptcBroadcast_(() => CLOSE_TXT, "DMCLOSE", today); }
    // 4. 4:00 PM summary
    if (hm >= 960 && !sent["SUMMARY|" + today]) { const t = ptcSummaryText_(rows, sent, today); ptcSend_(t, "SUMMARY", today); ptcBroadcast_(() => t, "DMSUMMARY", today); }
  } finally { lock.releaseLock(); }
}

/* ───────── Messages ───────── */
function ptcCallText_(r, sub) {
  const e = ptcNum_(r[PTC_COL.entry]), sl = ptcNum_(r[PTC_COL.sl]), tgt = ptcNum_(r[PTC_COL.target]);
  const buy = String(r[PTC_COL.side]).toUpperCase() === "BUY";
  const risk = sub ? sub.riskDay / 12 : PTC.sizeAtRisk;
  const qty = e && sl && e !== sl ? Math.floor(risk / Math.abs(e - sl)) : null;
  return [
    `${buy ? "🟢 <b>BUY" : "🔴 <b>SELL"} ${ptcEsc_(r[PTC_COL.stock])}</b> · ${ptcHhmm_(r[PTC_COL.time])}`,
    `Entry ${ptcFmt_(e)} · Stop-loss ${ptcFmt_(sl)} · Target ${ptcFmt_(tgt)}`,
    qty ? (sub ? `<b>Your quantity: ${qty.toLocaleString("en-IN")}</b> (₹${Math.round(risk).toLocaleString("en-IN")} risk)`
             : `Quantity for ₹${PTC.sizeAtRisk.toLocaleString("en-IN")} risk: ${qty.toLocaleString("en-IN")}`) : "",
    "Intraday only: close by 3:20 PM.",
    `<i>${ptcEsc_(PTC.raLine)}</i>`,
  ].filter(String).join("\n");
}
function ptcExitText_(r, st) {
  const hit = st === "TARGET HIT";
  return `${hit ? "🎯 <b>Target hit" : "🛑 <b>Stop-loss hit"}: ${ptcEsc_(r[PTC_COL.stock])}</b> (${String(r[PTC_COL.side]).toUpperCase() === "BUY" ? "buy" : "sell"} from ${ptcHhmm_(r[PTC_COL.time])})\n` +
    `Exit ${ptcFmt_(ptcNum_(r[PTC_COL.ltp]))} · ${ptcPctTxt_(r[PTC_COL.pct])}`;
}
function ptcSummaryText_(rows, sent, today) {
  const posted = rows.filter((r) => sent["CALL|" + (r[PTC_COL.id] || `${today}-${r[PTC_COL.no]}-${r[PTC_COL.stock]}`)]);
  if (!posted.length) return "📋 <b>Today's summary</b>\nNo calls today.";
  let up = 0, down = 0, rr = 0;
  const lines = posted.map((r) => {
    const st = String(r[PTC_COL.status]).toUpperCase();
    const res = ptcNum_(r[PTC_COL.pnl]), risk = ptcNum_(r[PTC_COL.risk]) || 1, R = res / risk;
    rr += R; if (res > 0) up++; else if (res < 0) down++;
    const how = st === "SL HIT" ? "stop-loss" : st === "TARGET HIT" ? "target" : "closed 3:20 PM";
    return `${ptcHhmm_(r[PTC_COL.time])} ${String(r[PTC_COL.side]).toUpperCase() === "BUY" ? "Buy" : "Sell"} ${ptcEsc_(r[PTC_COL.stock])}: ${ptcPctTxt_(r[PTC_COL.pct])} (${how})`;
  });
  return `📋 <b>Today's summary</b> · ${posted.length} calls\n` + lines.join("\n") +
    `\n\n${up} gained, ${down} lost · net ${rr >= 0 ? "+" : ""}${rr.toFixed(1)} × the risk per entry\n<i>${ptcEsc_(PTC.raLine)}</i>`;
}

/* ───────── Sheet helpers ───────── */
function ptcTodaysRows_(today) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PTC_CALLS_TAB);
  const n = sh.getLastRow(); if (n < 2) return [];
  const start = Math.max(2, n - 400);                     // today's rows are at the bottom
  return sh.getRange(start, 1, n - start + 1, 17).getDisplayValues()
    .filter((r) => String(r[PTC_COL.date]).trim() === today && String(r[PTC_COL.stock]).trim());
}
function ptcLogSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(PTC_LOG_TAB);
  if (!sh) { sh = ss.insertSheet(PTC_LOG_TAB); sh.appendRow(["Sent at", "Kind", "Key", "Telegram message id", "Text"]); sh.setFrozenRows(1); }
  return sh;
}
function ptcSentToday_(today) {
  const sh = ptcLogSheet_(), n = sh.getLastRow(), seen = {};
  if (n < 2) return seen;
  const start = Math.max(2, n - 600);
  sh.getRange(start, 1, n - start + 1, 3).getDisplayValues().forEach((r) => {
    if (String(r[0]).indexOf(today) === 0 || String(r[2]).indexOf(today) >= 0 || String(r[2]).indexOf(today.replace(/-/g, "")) >= 0) seen[r[1] + "|" + r[2]] = 1;
  });
  return seen;
}
function ptcLog_(kind, key, msgId, text) {
  ptcLogSheet_().appendRow([Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss"), kind, key, msgId, text]);
}

/* ───────── Personal messages to subscribers ───────── */
function ptcSubscribers_() {
  if (!PTC.personal) return [];
  let sh;
  try { sh = SpreadsheetApp.openById(PTC_SUBS_SHEET_ID).getSheetByName(PTC_SUBS_TAB); } catch (e) { return []; }
  if (!sh || sh.getLastRow() < 2) return [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().map((r, i) => ({
    row: i + 2, name: String(r[0]), riskDay: Number(r[3]) || 0, status: String(r[4]).trim(), ends: r[5], chat: String(r[8]).trim(),
  })).filter((s) => s.status === "Active" && /^-?\d+$/.test(s.chat) && s.riskDay >= 1200 &&
    (!(s.ends instanceof Date) || s.ends >= today));
}
// Sends one message to every active subscriber, 25 at a time (Telegram allows about 30 a second).
function ptcBroadcast_(textFor, kind, key) {
  const subs = ptcSubscribers_(); if (!subs.length) return;
  const token = PropertiesService.getScriptProperties().getProperty("TG_TOKEN"); if (!token) return;
  let ok = 0; const failed = [], blocked = [];
  for (let i = 0; i < subs.length; i += 25) {
    const batch = subs.slice(i, i + 25);
    const res = UrlFetchApp.fetchAll(batch.map((s) => ({
      url: `https://api.telegram.org/bot${token}/sendMessage`, method: "post", muteHttpExceptions: true,
      payload: { chat_id: s.chat, text: textFor(s), parse_mode: "HTML", disable_web_page_preview: true, protect_content: true },
    })));
    res.forEach((r, j) => {
      const code = r.getResponseCode();
      if (code === 200) ok++;
      else { failed.push(batch[j].name); if (code === 403) blocked.push(batch[j]); }
    });
    if (i + 25 < subs.length) Utilities.sleep(1100);
  }
  if (blocked.length) {
    const sh = SpreadsheetApp.openById(PTC_SUBS_SHEET_ID).getSheetByName(PTC_SUBS_TAB);
    blocked.forEach((s) => sh.getRange(s.row, 5).setValue("Blocked"));
  }
  ptcLog_(kind, key, `sent ${ok}${failed.length ? ", failed " + failed.length : ""}`, failed.length ? "not delivered: " + failed.join(", ") : `to ${ok} subscriber(s)`);
}

/* ───────── Telegram ───────── */
let PTC_LAST_ERROR = "";
function ptcSend_(text, kind, key) {
  const chat = PropertiesService.getScriptProperties().getProperty("TG_CHAT");
  if (!chat) { PTC_LAST_ERROR = "No channel is saved in this script."; return false; }
  const r = ptcTg_("sendMessage", { chat_id: chat, text: text, parse_mode: "HTML", disable_web_page_preview: true });
  if (!r || !r.ok) {
    PTC_LAST_ERROR = r ? `${r.error_code || ""} ${r.description || "unknown error"}` : (PTC_LAST_RAW || "no answer from Telegram");
    ptcLog_("FAIL", key, "", `channel ${chat}: ${PTC_LAST_ERROR}`);
    return false;
  }
  ptcLog_(kind, key, r.result.message_id, text.replace(/<[^>]+>/g, ""));
  return true;
}
let PTC_LAST_RAW = "";
function ptcTg_(method, payload) {
  const token = PropertiesService.getScriptProperties().getProperty("TG_TOKEN");
  if (!token) { PTC_LAST_RAW = "no bot token saved in this script"; return null; }
  try {
    const res = UrlFetchApp.fetch(`https://api.telegram.org/bot${token}/${method}`,
      { method: "post", contentType: "application/json", payload: JSON.stringify(payload || {}), muteHttpExceptions: true });
    const body = res.getContentText();
    PTC_LAST_RAW = `${method} → HTTP ${res.getResponseCode()}: ${body.slice(0, 200)}`;
    try { return JSON.parse(body); } catch (e) { return { ok: false, description: "not JSON: " + body.slice(0, 120) }; }
  } catch (e) { PTC_LAST_RAW = `${method} → ${e.message}`; return null; }
}

/* ───────── Small helpers ───────── */
function ptcNum_(v) { const n = parseFloat(String(v).replace(/[,₹\s%]/g, "")); return isFinite(n) ? n : null; }
function ptcFmt_(n) { return n == null ? "–" : n.toLocaleString("en-IN", { maximumFractionDigits: 2 }); }
function ptcTmin_(t) { const m = String(t).match(/(\d{1,2}):(\d{2})/); return m ? +m[1] * 60 + +m[2] : 0; }
function ptcHhmm_(t) { const m = String(t).match(/(\d{1,2}):(\d{2})/); if (!m) return String(t); let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return `${h}:${m[2]} ${ap}`; }
function ptcPctTxt_(p) { const n = ptcNum_(p); return n == null ? "" : `${n > 0 ? "+" : ""}${n.toFixed(2)}%`; }
function ptcEsc_(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
