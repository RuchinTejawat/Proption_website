// ═══════════════════════════════════════════════════════════════════════════
//  PROPTION LEARN: webinars and live classes
//  Paste this into Extensions → Apps Script of a NEW, PRIVATE Google Sheet.
//  Never use the performance sheet: this one holds student details and meeting links.
//  Setup steps are in README.md → "Webinars and live classes".
// ═══════════════════════════════════════════════════════════════════════════
const SITE_URL = 'https://proption.in';
const FROM_NAME = 'Proption Academy';
const REPLY_TO = 'proptionfintech@gmail.com';
const TZ = 'Asia/Kolkata';

const S_TAB = 'Sessions', R_TAB = 'Registrations';
const S_COLS = ['ID', 'Status', 'Type', 'Title', 'Summary', 'What you will learn (one per line)', 'Date', 'Start time (IST)',
  'Minutes', 'Platform', 'Meeting link', 'Price', 'Seats', 'Recording link', 'Notes link', 'Registered'];
const R_COLS = ['Registered at', 'Session ID', 'Session', 'Name', 'Email', 'WhatsApp', 'Wants updates', 'Reg ID', 'Status',
  'Confirmation sent', '1-day reminder', '1-hour reminder', 'Clicked Join'];
const R = { at: 0, sid: 1, session: 2, name: 3, email: 4, phone: 5, updates: 6, id: 7, status: 8, confirm: 9, day: 10, hour: 11, joined: 12 };

// ─── Run once ──────────────────────────────────────────────────────────────
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);
  const s = tab_(ss, S_TAB, S_COLS), r = tab_(ss, R_TAB, R_COLS);
  const list = (col, items) => s.getRange(2, col, 500, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(items, true).setAllowInvalid(false).build());
  list(2, ['Draft', 'Open', 'Closed', 'Cancelled']);
  list(3, ['Webinar', 'Live class']);
  list(10, ['Google Meet', 'Zoom']);
  s.getRange(2, 7, 500, 1).setNumberFormat('dd mmm yyyy');
  s.getRange(2, 8, 500, 1).setNumberFormat('h:mm am/pm');
  r.getRange(2, 2, r.getMaxRows() - 1, 7).setNumberFormat('@');
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('LEARN_SECRET')) props.setProperty('LEARN_SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'sendReminders') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('sendReminders').timeBased().everyMinutes(10).create();
  console.log('Setup done. Emails left today: ' + MailApp.getRemainingDailyQuota());
  console.log('LEARN_SECRET (paste into Cloudflare, keep private): ' + props.getProperty('LEARN_SECRET'));
}

function tab_(ss, name, cols) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  sh.setFrozenRows(1);
  return sh;
}

// ─── The website calls this ────────────────────────────────────────────────
function doPost(e) {
  let out;
  try {
    const body = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('LEARN_SECRET');
    if (!secret || body.secret !== secret) out = { ok: false, error: 'denied' };
    else if (body.action === 'sessions') out = listSessions_();
    else if (body.action === 'register') out = register_(body);
    else if (body.action === 'joined') out = joined_(body);
    else out = { ok: false, error: 'unknown' };
  } catch (err) {
    console.error(err);
    out = { ok: false, error: 'server' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function rows_(name, n) {
  const sh = sheet_(name), last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, n).getValues();
}

function readSessions_() {
  const sh = sheet_(S_TAB), last = sh.getLastRow();
  if (last < 2) return [];
  const range = sh.getRange(2, 1, last - 1, S_COLS.length);
  const vals = range.getValues(), shown = range.getDisplayValues();
  const used = {};
  vals.forEach((v) => { used[String(v[0])] = true; });
  let next = 1;
  const out = [];
  vals.forEach((v, i) => {
    if (!String(v[3]).trim()) return;
    let id = String(v[0]).trim();
    if (!/^[A-Za-z0-9]+$/.test(id)) {               // new row: give it an ID
      do { id = 'S' + String(next++).padStart(3, '0'); } while (used[id]);
      used[id] = true;
      sh.getRange(i + 2, 1).setValue(id);
    }
    const start = startOf_(v[6], shown[i][7]);
    const minutes = Number(v[8]) || 60;
    out.push({
      row: i + 2, id: id, status: String(v[1]).trim() || 'Draft', type: String(v[2]).trim() || 'Webinar',
      title: String(v[3]).trim(), summary: String(v[4]).trim(),
      learn: String(v[5]).split('\n').map((x) => x.trim()).filter(String),
      start: start, end: start ? start + minutes * 60000 : null, minutes: minutes,
      platform: String(v[9]).trim() || 'Google Meet', link: String(v[10]).trim(),
      price: Number(String(v[11]).replace(/[^\d.]/g, '')) || 0, seats: Number(v[12]) || 100,
      recording: String(v[13]).trim(), notes: String(v[14]).trim(),
    });
  });
  return out;
}

// Date cell + "7:00 PM" or "19:00" → milliseconds, always Indian time. Null if either is unclear.
function startOf_(date, time) {
  let ymd = null;
  if (date instanceof Date) ymd = Utilities.formatDate(date, TZ, 'yyyy-MM-dd');
  const m = String(time).trim().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/i);
  if (!ymd || !m) return null;
  let h = Number(m[1]);
  if (m[3]) h = (h % 12) + (/pm/i.test(m[3]) ? 12 : 0);
  if (h > 23 || Number(m[2] || 0) > 59) return null;
  return Date.parse(ymd + 'T' + String(h).padStart(2, '0') + ':' + (m[2] || '00') + ':00+05:30');
}

function listSessions_() {
  const regs = rows_(R_TAB, R_COLS.length), count = {}, blocked = [];
  regs.forEach((r) => {
    if (String(r[R.status]) === 'Cancelled') blocked.push(String(r[R.id]));
    else count[r[R.sid]] = (count[r[R.sid]] || 0) + 1;
  });
  const sessions = readSessions_().filter((s) => s.status !== 'Draft' && s.start);
  sessions.forEach((s) => { s.registered = count[s.id] || 0; delete s.row; });
  return { ok: true, sessions: sessions, blocked: blocked };
}

function register_(b) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  let session, reg, row, again = false;
  try {
    session = readSessions_().filter((s) => s.id === String(b.sessionId))[0];
    if (!session || session.status !== 'Open' || !session.start || session.end < Date.now()) return { ok: false, error: 'closed' };
    if (session.price > 0) return { ok: false, error: 'paid' };
    const all = rows_(R_TAB, R_COLS.length);
    const mine = all.map((r, i) => ({ r: r, row: i + 2 })).filter((x) => String(x.r[R.sid]) === session.id && String(x.r[R.status]) !== 'Cancelled');
    const email = String(b.email).trim().toLowerCase();
    const old = mine.filter((x) => String(x.r[R.email]).toLowerCase() === email)[0];
    if (old) { again = true; reg = old.r; row = old.row; }
    else {
      if (mine.length >= session.seats) return { ok: false, error: 'full' };
      reg = [new Date(), session.id, safe_(session.title), safe_(b.name), safe_(email), safe_(b.phone), b.updates ? 'Yes' : 'No',
        Utilities.getUuid().replace(/-/g, '').slice(0, 16), 'Registered', '', '', '', ''];
      const sh = sheet_(R_TAB);
      row = sh.getLastRow() + 1;
      if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
      sh.getRange(row, 1, 1, reg.length).setValues([reg]);
      sheet_(S_TAB).getRange(session.row, S_COLS.length).setValue(mine.length + 1);
      SpreadsheetApp.flush();
    }
  } finally { lock.releaseLock(); }

  if (again) {
    // Never show the private link on screen to someone who only typed an email address: send it by email, at most every 10 minutes.
    const cache = CacheService.getScriptCache(), key = 'again-' + reg[R.id];
    if (!cache.get(key)) { cache.put(key, '1', 600); send_(session, reg, row, 'confirm'); }
    return { ok: true, already: true };
  }
  return { ok: true, token: token_(session.id, reg[R.id]), emailed: send_(session, reg, row, 'confirm') };
}

function joined_(b) {
  const all = rows_(R_TAB, R_COLS.length);
  for (let i = 0; i < all.length; i++) {
    if (String(all[i][R.id]) === String(b.regId)) {
      if (!all[i][R.joined]) sheet_(R_TAB).getRange(i + 2, R.joined + 1).setValue(new Date());
      break;
    }
  }
  return { ok: true };
}

// Text typed by visitors must never run as a formula.
function safe_(v) { v = String(v == null ? '' : v).trim().slice(0, 200); return /^[=+\-@]/.test(v) ? "'" + v : v; }

function token_(sid, rid) {
  const secret = PropertiesService.getScriptProperties().getProperty('LEARN_SECRET');
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(sid + '.' + rid, secret)).replace(/=+$/, '');
  return sid + '.' + rid + '.' + sig;
}

// ─── Emails ────────────────────────────────────────────────────────────────
// Runs every 10 minutes: 1-hour reminders first, then confirmations that did not go out, then 1-day reminders.
function sendReminders() {
  const cache = CacheService.getScriptCache();
  if (cache.get('reminders')) return;
  cache.put('reminders', '1', 540);
  try {
    const now = Date.now(), byId = {};
    readSessions_().forEach((s) => { if ((s.status === 'Open' || s.status === 'Closed') && s.start) byId[s.id] = s; });
    const regs = rows_(R_TAB, R_COLS.length).map((r, i) => ({ r: r, row: i + 2, s: byId[r[R.sid]] }))
      .filter((x) => x.s && String(x.r[R.status]) !== 'Cancelled');
    const h = 3600000, left = (x) => x.s.start - now;
    const run = (kind, test) => regs.filter((x) => !x.r[R[kind]] && test(x)).forEach((x) => { if (Date.now() - now < 240000) send_(x.s, x.r, x.row, kind); });
    run('hour', (x) => left(x) > 0 && left(x) <= 65 * 60000 && now - new Date(x.r[R.at]).getTime() > h);
    run('confirm', (x) => x.s.end > now && now - new Date(x.r[R.at]).getTime() > 5 * 60000);
    run('day', (x) => left(x) > 3 * h && left(x) <= 24 * h && now - new Date(x.r[R.at]).getTime() > 6 * h);
  } finally { cache.remove('reminders'); }
}

function send_(s, reg, row, kind) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return false;
    const when = Utilities.formatDate(new Date(s.start), TZ, "EEE, d MMM yyyy, h:mm a") + ' IST';
    const url = SITE_URL + '/session#' + token_(s.id, reg[R.id]);
    const cal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(s.title) +
      '&dates=' + stamp_(s.start) + '/' + stamp_(s.end) + '&details=' + encodeURIComponent('Join from your page: ' + url);
    const subject = { confirm: 'You are registered: ', day: 'Tomorrow: ', hour: 'Starting soon: ' }[kind] + s.title;
    const lead = {
      confirm: 'Your seat is confirmed. Keep this email, because it has your personal link.',
      day: 'A reminder that your session is coming up.',
      hour: 'Your session starts within the hour. The Join button opens 15 minutes before the start.',
    }[kind];
    const name = String(reg[R.name]).replace(/^'/, '');
    const text = 'Hi ' + name + ',\n\n' + lead + '\n\n' + s.title + '\n' + when + ' (' + s.minutes + ' minutes, ' + s.platform + ')\n\nYour page: ' + url +
      '\n\nAdd to Google Calendar: ' + cal + '\n\nThis session is for education only and is not investment advice.\n' + FROM_NAME;
    const html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#0f1b3d;max-width:560px">' +
      '<p>Hi ' + h_(name) + ',</p><p>' + lead + '</p>' +
      '<p style="border-left:3px solid #1f5ae6;padding-left:14px"><strong>' + h_(s.title) + '</strong><br>' + when + '<br>' + s.minutes + ' minutes on ' + h_(s.platform) + '</p>' +
      '<p><a href="' + url + '" style="display:inline-block;background:#1f5ae6;color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px">Open your session page</a></p>' +
      '<p><a href="' + h_(cal) + '" style="color:#1f5ae6">Add to Google Calendar</a></p>' +
      '<p style="font-size:13px;color:#5a6585">This session is for education only and is not investment advice. To cancel your seat or have your details deleted, reply to this email.</p></div>';
    MailApp.sendEmail({ to: String(reg[R.email]).replace(/^'/, ''), subject: subject, body: text, htmlBody: html, name: FROM_NAME, replyTo: REPLY_TO });
    sheet_(R_TAB).getRange(row, R[kind] + 1).setValue(new Date());
    return true;
  } catch (err) { console.error(err); return false; }
}
function stamp_(ms) { return Utilities.formatDate(new Date(ms), 'UTC', "yyyyMMdd'T'HHmmss'Z'"); }
function h_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
