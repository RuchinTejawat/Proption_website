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

const S_TAB = 'Sessions', R_TAB = 'Registrations', D_TAB = 'Class days';
const S_COLS = ['ID', 'Status', 'Type', 'Title', 'Summary', 'What you will learn (one per line)', 'Date', 'Start time (IST)',
  'Minutes', 'Platform', 'Meeting link', 'Price', 'Seats', 'Recording link', 'Notes link', 'Registered', 'Taught by', 'About the teacher', 'Thumbnail'];
const S_REG = S_COLS.indexOf('Registered') + 1;
const R_COLS = ['Registered at', 'Session ID', 'Session', 'Name', 'Email', 'WhatsApp', 'Wants updates', 'Reg ID', 'Status',
  'Confirmation sent', '1-day reminder', '1-hour reminder', 'Clicked Join', 'Amount paid', 'Payment ID', 'Order ID', 'Later class reminders'];
// One row for every class of a batch AFTER the first one. Add rows whenever a date is decided.
// A row with the same date and time as the first class only gives that class its topic.
const D_COLS = ['Session ID', 'Date', 'Start time (IST)', 'Minutes', 'Topic', 'Recording link'];
const HOLD = 15 * 60000;   // a seat is kept this long while someone is paying
const R = { at: 0, sid: 1, session: 2, name: 3, email: 4, phone: 5, updates: 6, id: 7, status: 8, confirm: 9, day: 10, hour: 11, joined: 12, amount: 13, pay: 14, order: 15, log: 16 };

// ─── Run once ──────────────────────────────────────────────────────────────
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TZ);
  const s = tab_(ss, S_TAB, S_COLS), r = tab_(ss, R_TAB, R_COLS), d = tab_(ss, D_TAB, D_COLS);
  const list = (col, items) => s.getRange(2, col, 500, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(items, true).setAllowInvalid(false).build());
  list(2, ['Draft', 'Open', 'Closed', 'Completed', 'Cancelled']);   // Completed ends a paid batch
  list(3, ['Webinar', 'Live class']);
  list(10, ['Google Meet', 'Zoom']);
  s.getRange(2, 7, 500, 1).setNumberFormat('dd mmm yyyy');
  s.getRange(2, 8, 500, 1).setNumberFormat('h:mm am/pm');
  d.getRange(2, 2, 500, 1).setNumberFormat('dd mmm yyyy');
  d.getRange(2, 3, 500, 1).setNumberFormat('h:mm am/pm');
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
    else if (body.action === 'paid') out = paid_(body);
    else if (body.action === 'joined') out = joined_(body);
    else if (body.action === 'waitlist') out = waitlist_(body);
    else if (body.action === 'tg_start') out = tgStart_(body);
    else if (body.action === 'tg_cmd') out = tgCmd_(body);
    else out = { ok: false, error: 'unknown' };
  } catch (err) {
    console.error(err);
    out = { ok: false, error: 'server' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) { return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function rows_(name, n) {
  const sh = sheet_(name), last = sh ? sh.getLastRow() : 0;
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, n).getValues();
}

function readSessions_() {
  const sh = sheet_(S_TAB), last = sh.getLastRow();
  if (last < 2) return [];
  const range = sh.getRange(2, 1, last - 1, S_COLS.length);
  const vals = range.getValues(), shown = range.getDisplayValues();
  const used = {};
  vals.forEach((v) => { used[String(v[0])] = true; });
  if (vals.some((v) => String(v[3]).trim() && !String(v[0]).trim())) rows_(R_TAB, 2).forEach((x) => { used[String(x[R.sid])] = true; });   // never reuse an ID that has registrations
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
    const minutes = Number(v[8]) || 60, price = Number(String(v[11]).replace(/[^\d.]/g, '')) || 0;
    out.push({
      row: i + 2, id: id, status: String(v[1]).trim() || 'Draft', type: String(v[2]).trim() || 'Webinar',
      title: String(v[3]).trim(), summary: String(v[4]).trim(),
      learn: String(v[5]).split('\n').map((x) => x.trim()).filter(String),
      start: start, end: start ? start + minutes * 60000 : null, minutes: minutes,
      platform: String(v[9]).trim() || 'Google Meet', link: String(v[10]).trim(),
      price: price, seats: Number(v[12]) || (price ? 25 : 100),
      recording: String(v[13]).trim(), notes: String(v[14]).trim(),
      teacher: String(v[16]).trim(), teacherIntro: String(v[17]).trim(), thumb: String(v[18]).trim(),   // empty = the usual teacher, set on the website
    });
  });
  const days = classDays_();
  out.forEach((s) => {
    const first = s.start ? [{ start: s.start, end: s.end, minutes: s.minutes, topic: (days.filter((d) => d.sid === s.id && d.start === s.start)[0] || {}).topic || '', recording: s.recording, main: true }] : [];
    s.classes = first.concat(days.filter((d) => d.sid === s.id && d.start !== s.start)).sort((a, b) => a.start - b.start);
  });
  return out;
}

function classDays_() {
  const sh = sheet_(D_TAB), last = sh ? sh.getLastRow() : 0;
  if (last < 2) return [];
  const range = sh.getRange(2, 1, last - 1, D_COLS.length), vals = range.getValues(), shown = range.getDisplayValues();
  return vals.map((v, i) => {
    const start = startOf_(v[1], shown[i][2]), minutes = Number(v[3]) || 60;
    return { sid: String(v[0]).trim(), start: start, end: start + minutes * 60000, minutes: minutes, topic: String(v[4]).trim(), recording: String(v[5]).trim() };
  }).filter((d) => d.sid && d.start);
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
    if (String(r[R.status]) !== 'Registered') blocked.push(String(r[R.id]));
    if (holdsSeat_(r)) count[r[R.sid]] = (count[r[R.sid]] || 0) + 1;
  });
  const sessions = readSessions_().filter((s) => s.status !== 'Draft' && s.start);
  sessions.forEach((s) => { s.registered = count[s.id] || 0; delete s.row; });
  return { ok: true, version: 2, sessions: sessions, blocked: blocked };
}

// Registered students hold a seat; someone who has started paying holds one for 15 minutes.
function holdsSeat_(r) {
  const st = String(r[R.status]);
  return st === 'Registered' || (st === 'Pending payment' && Date.now() - new Date(r[R.at]).getTime() < HOLD);
}

function register_(b) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  let session, reg, row, again = false;
  try {
    session = readSessions_().filter((s) => s.id === String(b.sessionId))[0];
    if (!session || session.status !== 'Open' || !session.start || session.end < Date.now()) return { ok: false, error: 'closed' };
    const paid = session.price > 0;
    if (paid && !b.canPay) return { ok: false, error: 'paid' };
    const all = rows_(R_TAB, R_COLS.length);
    const mine = all.map((r, i) => ({ r: r, row: i + 2 })).filter((x) => String(x.r[R.sid]) === session.id && String(x.r[R.status]) !== 'Cancelled');
    const email = String(b.email).trim().toLowerCase();
    const old = mine.filter((x) => String(x.r[R.email]).toLowerCase() === email)[0];
    const taken = mine.filter((x) => x !== old && holdsSeat_(x.r)).length;
    if (old && String(old.r[R.status]) === 'Registered') { again = true; reg = old.r; row = old.row; }
    else if (taken >= session.seats) return { ok: false, error: 'full' };
    else if (old) {                                   // started paying earlier: use the same row again
      reg = old.r; row = old.row;
      reg[R.at] = new Date(); reg[R.name] = safe_(b.name); reg[R.phone] = safe_(b.phone); reg[R.updates] = b.updates ? 'Yes' : 'No';
      sheet_(R_TAB).getRange(row, 1, 1, R.updates + 1).setValues([reg.slice(0, R.updates + 1)]);
    } else {
      reg = [new Date(), session.id, safe_(session.title), safe_(b.name), safe_(email), safe_(b.phone), b.updates ? 'Yes' : 'No',
        Utilities.getUuid().replace(/-/g, '').slice(0, 16), paid ? 'Pending payment' : 'Registered', '', '', '', '', '', '', '', ''];
      const sh = sheet_(R_TAB);
      row = sh.getLastRow() + 1;
      if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
      sh.getRange(row, 1, 1, reg.length).setValues([reg]);
      sheet_(S_TAB).getRange(session.row, S_REG).setValue(mine.filter((x) => String(x.r[R.status]) === 'Registered').length + (paid ? 0 : 1));
    }
    SpreadsheetApp.flush();
    if (paid && !again) return { ok: true, pay: { regId: reg[R.id], sessionId: session.id, amount: session.price, title: session.title } };
  } finally { lock.releaseLock(); }

  if (again) {
    // Never show the private link on screen to someone who only typed an email address: send it by email, at most every 10 minutes.
    const cache = CacheService.getScriptCache(), key = 'again-' + reg[R.id];
    if (!cache.get(key)) { cache.put(key, '1', 600); send_(session, reg, row, 'confirm'); }
    return { ok: true, already: true };
  }
  return { ok: true, token: token_(session.id, reg[R.id]), emailed: send_(session, reg, row, 'confirm') };
}

// Called only after the website has checked the payment with Razorpay. Safe to call twice for the same payment.
function paid_(b) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  let session, reg, row;
  try {
    const all = rows_(R_TAB, R_COLS.length);
    for (let i = 0; i < all.length; i++) if (String(all[i][R.id]) === String(b.regId)) { reg = all[i]; row = i + 2; break; }
    if (!reg) return { ok: false, error: 'unknown registration' };
    session = readSessions_().filter((s) => s.id === String(reg[R.sid]))[0];
    const pid = (b.test ? 'TEST ' : '') + String(b.paymentId), had = String(reg[R.pay]);
    if (had.indexOf(String(b.paymentId)) < 0) {
      const status = String(reg[R.status]), sh = sheet_(R_TAB);
      if (status === 'Pending payment') {
        reg[R.status] = 'Registered'; reg[R.pay] = pid;
        sh.getRange(row, R.status + 1).setValue('Registered');
        sh.getRange(row, R.amount + 1, 1, 3).setValues([[Number(b.amount), pid, String(b.orderId)]]);
        const n = all.filter((r) => String(r[R.sid]) === String(reg[R.sid]) && String(r[R.status]) === 'Registered').length;
        if (session) sheet_(S_TAB).getRange(session.row, S_REG).setValue(n);
      } else sh.getRange(row, R.pay + 1).setValue((had ? had + ', ' : '') + pid + ' (' + status + ' already: CHECK AND REFUND)');
      SpreadsheetApp.flush();
    }
  } finally { lock.releaseLock(); }
  if (String(reg[R.status]) !== 'Registered' || !session) return { ok: false, error: 'check' };
  if (!reg[R.confirm]) {
    const cache = CacheService.getScriptCache(), key = 'paid-' + reg[R.id];   // the browser and Razorpay both report the payment
    if (!cache.get(key)) { cache.put(key, '1', 120); send_(session, reg, row, 'confirm'); }
  }
  return { ok: true, token: token_(session.id, reg[R.id]) };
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

// Students typed into the Registrations tab by hand, for example after a UPI payment: Session ID, Name, Email, WhatsApp
// and Amount paid are enough. Within 10 minutes this fills in the rest and emails the student their link.
function addTyped_() {
  const sh = sheet_(R_TAB), isNew = (r) => !String(r[R.id]).trim() && String(r[R.sid]).trim() && String(r[R.email]).trim();
  if (!rows_(R_TAB, R_COLS.length).some(isNew)) return;
  const lock = LockService.getScriptLock(), send = [];
  if (!lock.tryLock(20000)) return;
  try {
    const all = rows_(R_TAB, R_COLS.length), sessions = readSessions_();
    all.forEach((r, i) => {
      if (!isNew(r)) return;
      const row = i + 2, sid = String(r[R.sid]).trim().toUpperCase(), email = String(r[R.email]).trim().toLowerCase();
      const s = sessions.filter((x) => x.id.toUpperCase() === sid)[0];
      const say = (t) => sh.getRange(row, R.status + 1).setValue(t);
      if (!s || !s.start) return say('CHECK SESSION ID');
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(email)) return say('CHECK EMAIL');
      if (all.some((x) => x !== r && String(x[R.sid]) === s.id && String(x[R.email]).toLowerCase() === email && String(x[R.status]) === 'Registered')) return say('ALREADY REGISTERED');
      r[R.at] = new Date(); r[R.sid] = s.id; r[R.session] = safe_(s.title); r[R.email] = email;
      r[R.id] = Utilities.getUuid().replace(/-/g, '').slice(0, 16); r[R.status] = 'Registered';
      if (!r[R.updates]) r[R.updates] = 'No';
      sh.getRange(row, 1, 1, R.status + 1).setValues([r.slice(0, R.status + 1).map((v) => (typeof v === 'string' ? safe_(v) : v))]);
      const n = all.filter((x) => String(x[R.sid]) === s.id && String(x[R.status]) === 'Registered').length;
      sheet_(S_TAB).getRange(s.row, S_REG).setValue(n);
      send.push([s, r, row]);
    });
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  send.forEach((x) => send_(x[0], x[1], x[2], 'confirm'));
}

// ─── Emails ────────────────────────────────────────────────────────────────
// Runs every 10 minutes: 1-hour reminders first, then confirmations that did not go out, then 1-day reminders.
function sendReminders() {
  const cache = CacheService.getScriptCache();
  if (cache.get('reminders')) return;
  cache.put('reminders', '1', 540);
  try {
    addTyped_();
    const now = Date.now(), byId = {};
    readSessions_().forEach((s) => { if ((s.status === 'Open' || s.status === 'Closed') && s.start) byId[s.id] = s; });
    const regs = rows_(R_TAB, R_COLS.length).map((r, i) => ({ r: r, row: i + 2, s: byId[r[R.sid]] }))
      .filter((x) => x.s && String(x.r[R.status]) === 'Registered');
    const h = 3600000, left = (x) => x.s.start - now;
    const run = (kind, test) => regs.filter((x) => !x.r[R[kind]] && test(x)).forEach((x) => { if (Date.now() - now < 240000) send_(x.s, x.r, x.row, kind); });
    run('hour', (x) => left(x) > 0 && left(x) <= 65 * 60000 && now - new Date(x.r[R.at]).getTime() > h);
    later_(regs, now, 'hour', (ms) => ms > 0 && ms <= 65 * 60000);
    run('confirm', (x) => (x.s.price || x.s.end > now) && now - new Date(x.r[R.at]).getTime() > 5 * 60000);
    run('day', (x) => left(x) > 3 * h && left(x) <= 24 * h && now - new Date(x.r[R.at]).getTime() > 6 * h);
    later_(regs, now, 'day', (ms) => ms > 3 * h && ms <= 24 * h);
  } finally { cache.remove('reminders'); }
}

// Reminders for the classes after the first one. What was sent is noted in the last column, so nobody gets one twice.
function later_(regs, now, kind, due) {
  regs.forEach((x) => x.s.classes.forEach((c) => {
    const key = kind + ' ' + Utilities.formatDate(new Date(c.start), TZ, 'yyyy-MM-dd HH:mm');
    if (c.main || !due(c.start - now) || String(x.r[R.log]).indexOf(key) >= 0 || Date.now() - now > 240000) return;
    if (!send_(x.s, x.r, x.row, kind, c)) return;
    x.r[R.log] = (x.r[R.log] ? x.r[R.log] + '; ' : '') + key;
    sheet_(R_TAB).getRange(x.row, R.log + 1).setValue(x.r[R.log]);
  }));
}

function send_(s, reg, row, kind, c) {
  try {
    if (MailApp.getRemainingDailyQuota() < 1) return false;
    const cls = c || s;
    const when = (s.price && kind === 'confirm' ? 'First class: ' : '') + Utilities.formatDate(new Date(cls.start), TZ, "EEE, d MMM yyyy, h:mm a") + ' IST';
    const url = SITE_URL + '/session#' + token_(s.id, reg[R.id]);
    const cal = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(s.title) +
      '&dates=' + stamp_(cls.start) + '/' + stamp_(cls.end) + '&details=' + encodeURIComponent('Join from your page: ' + url);
    const subject = { confirm: 'You are registered: ', day: 'Tomorrow: ', hour: 'Starting soon: ' }[kind] + s.title + (c && c.topic ? ' (' + c.topic + ')' : '');
    const lead = {
      confirm: 'Your seat is confirmed. Keep this email, because it has your personal link.' +
        (s.price ? ' Use the same link for every class of your batch. New class dates appear on that page, and we email you before each class.' +
          (reg[R.pay] ? ' Payment reference: ' + String(reg[R.pay]) + '.' : '') : ''),
      day: 'A reminder that your session is coming up.',
      hour: 'Your session starts within the hour. The Join button opens 15 minutes before the start.',
    }[kind];
    const name = String(reg[R.name]).replace(/^'/, '');
    const text = 'Hi ' + name + ',\n\n' + lead + '\n\n' + s.title + '\n' + when + ' (' + cls.minutes + ' minutes, ' + s.platform + ')\n\nYour page: ' + url +
      '\n\nAdd to Google Calendar: ' + cal + '\n\nThis session is for education only and is not investment advice.\n' + FROM_NAME;
    const html = '<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.55;color:#0f1b3d;max-width:560px">' +
      '<p>Hi ' + h_(name) + ',</p><p>' + lead + '</p>' +
      '<p style="border-left:3px solid #1f5ae6;padding-left:14px"><strong>' + h_(s.title) + '</strong><br>' + when + '<br>' + cls.minutes + ' minutes on ' + h_(s.platform) + '</p>' +
      '<p><a href="' + url + '" style="display:inline-block;background:#1f5ae6;color:#fff;text-decoration:none;padding:12px 22px;border-radius:24px">Open your session page</a></p>' +
      '<p><a href="' + h_(cal) + '" style="color:#1f5ae6">Add to Google Calendar</a></p>' +
      '<p style="font-size:13px;color:#5a6585">This session is for education only and is not investment advice. To cancel your seat or have your details deleted, reply to this email.</p></div>';
    MailApp.sendEmail({ to: String(reg[R.email]).replace(/^'/, ''), subject: subject, body: text, htmlBody: html, name: FROM_NAME, replyTo: REPLY_TO });
    if (!c) sheet_(R_TAB).getRange(row, R[kind] + 1).setValue(new Date());
    return true;
  } catch (err) { console.error(err); return false; }
}
function stamp_(ms) { return Utilities.formatDate(new Date(ms), 'UTC', "yyyyMMdd'T'HHmmss'Z'"); }
function h_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }


// ─── Intraday Stock System: early-access list ─────────────────────────────
// Filled from the form on proption.in/intraday-stocks. One row per mobile number (a repeat updates the row).
const W_TAB = 'Stock Calls Waitlist';
const W_COLS = ['Joined at', 'Name', 'WhatsApp', 'Email', 'Risk per day (and per entry)', 'Trading experience', 'Agreed to be contacted', 'Status', 'Notes'];
function waitlist_(b) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(W_TAB) || tab_(ss, W_TAB, W_COLS);
    sh.getRange(2, 3, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    const phone = safe_(b.phone), n = sh.getLastRow();
    const phones = n > 1 ? sh.getRange(2, 3, n - 1, 1).getDisplayValues().map((r) => String(r[0])) : [];
    const at = phones.indexOf(phone);
    const row = [new Date(), safe_(b.name), phone, safe_(String(b.email).toLowerCase()), safe_(b.risk), safe_(b.experience), 'Yes'];
    if (at >= 0) sh.getRange(at + 2, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row.concat([FREE_ACCESS.autoActivate ? 'Given access' : 'New', '']));
    if (!FREE_ACCESS.autoActivate) return { ok: true, again: at >= 0 };
    const sub = addSubscriber_(b);
    return { ok: true, again: at >= 0, link: sub.link, linked: sub.linked };
  } finally { lock.releaseLock(); }
}

// Free access while the service is free: every sign-up becomes an Active subscriber at once and gets their
// personal Telegram link on the confirmation screen and by email. Set autoActivate to false to approve by hand.
const FREE_ACCESS = { autoActivate: true, days: 0 };   // days: free period length (0 = no end date)

function subTab_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SUB_TAB);
  if (!sh) {
    sh = tab_(ss, SUB_TAB, SUB_COLS);
    sh.getRange(2, SB.phone + 1, 999, 1).setNumberFormat('@');
    sh.getRange(2, SB.chat + 1, 999, 1).setNumberFormat('@');
    sh.getRange(2, SB.ends + 1, 999, 1).setNumberFormat('dd mmm yyyy');
    sh.getRange(2, SB.risk + 1, 999, 1).setNumberFormat('#,##0');
  }
  return sh;
}
function addSubscriber_(b) {
  const bot = PropertiesService.getScriptProperties().getProperty('TG_BOT_USERNAME');
  const sh = subTab_(), n = sh.getLastRow();
  const v = n > 1 ? sh.getRange(2, 1, n - 1, SUB_COLS.length).getValues() : [];
  const phone = String(b.phone), i = v.findIndex((r) => String(r[SB.phone]) === phone);
  const riskDay = Math.round(Number(b.riskDay)) || 0;
  let code, linked = false, row;
  if (i >= 0) {                                  // already a subscriber: refresh details, keep the same code
    row = i + 2; code = String(v[i][SB.code]).trim(); linked = !!String(v[i][SB.chat]).trim();
    sh.getRange(row, 1, 1, 4).setValues([[safe_(b.name), phone, safe_(String(b.email).toLowerCase()), riskDay]]);
    if (String(v[i][SB.status]) === 'Expired' || !String(v[i][SB.status])) sh.getRange(row, SB.status + 1).setValue('Active');
  } else {
    row = sh.getLastRow() + 1;
    const ends = FREE_ACCESS.days ? new Date(Date.now() + FREE_ACCESS.days * 86400000) : '';
    sh.getRange(row, 1, 1, 6).setValues([[safe_(b.name), phone, safe_(String(b.email).toLowerCase()), riskDay, 'Active', ends]]);
    sh.getRange(row, SB.notes + 1).setValue('Free access from website');
  }
  if (!code) code = Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
  const link = bot ? 'https://t.me/' + bot + '?start=' + code : '';
  sh.getRange(row, SB.code + 1, 1, 2).setValues([[code, link]]);
  if (link && !linked) emailStartLink_(b, link, riskDay);
  return { link: link, linked: linked };
}
function emailStartLink_(b, link, riskDay) {
  try {
    const first = String(b.name).trim().split(/\s+/)[0];
    const perEntry = Math.round(riskDay / 12).toLocaleString('en-IN');
    MailApp.sendEmail({
      to: String(b.email), name: 'Proption Fintech', replyTo: REPLY_TO,
      subject: 'Connect Telegram to get the Intraday Stock System calls',
      htmlBody: `<p>Hi ${h_(first)},</p><p>You're in. Tap the button below on the phone where you use Telegram, then press <b>Start</b>. Calls will arrive there from 9:20 AM to 2:30 PM, sized for ₹${perEntry} risk per entry.</p>` +
        `<p><a href="${h_(link)}" style="display:inline-block;background:#1f5bd8;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">Connect Telegram</a></p>` +
        `<p style="color:#666;font-size:13px">This link is personal and works for one Telegram account only. Please don't share it.</p>` +
        `<p style="color:#666;font-size:12px">Research Analyst: CA Prachi Mehta, SEBI Registered Research Analyst, Reg. No. INH000017879.</p>`,
    });
  } catch (e) { console.error('start link email', e); }
}

// ─── Intraday Stock System: subscribers and their Telegram link ────────────
// Tab "Stock Subscribers": one row per subscriber. You type Name, WhatsApp, Email, Risk per day, Status and Plan ends;
// menu "Stock calls → Make start links" fills Code and Start link. When the person taps the link and presses Start,
// proption.in/api/telegram asks this script to fill Telegram chat. The calls script in LiveOptions sends only to rows
// whose Status is Active, Telegram chat is filled and Plan ends is today or later (or empty).
const SUB_TAB = 'Stock Subscribers';
const SUB_COLS = ['Name', 'WhatsApp', 'Email', 'Risk per day (₹)', 'Status', 'Plan ends', 'Code', 'Start link',
  'Telegram chat', 'Telegram name', 'Linked at', 'Notes'];
const SB = { name: 0, phone: 1, email: 2, risk: 3, status: 4, ends: 5, code: 6, link: 7, chat: 8, tgname: 9, linked: 10, notes: 11 };

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Stock calls')
    .addItem('Set up the Stock Subscribers tab', 'setupSubscribers')
    .addItem('Make start links', 'makeStartLinks')
    .addToUi();
}
function setupSubscribers() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(SUB_TAB) || tab_(ss, SUB_TAB, SUB_COLS);
  sh.getRange(1, 1, 1, SUB_COLS.length).setValues([SUB_COLS]).setFontWeight('bold');
  sh.getRange(2, SB.phone + 1, 999, 1).setNumberFormat('@');
  sh.getRange(2, SB.chat + 1, 999, 1).setNumberFormat('@');
  sh.getRange(2, SB.ends + 1, 999, 1).setNumberFormat('dd mmm yyyy');
  sh.getRange(2, SB.risk + 1, 999, 1).setNumberFormat('#,##0');
  sh.getRange(2, SB.status + 1, 999, 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Active', 'Paused', 'Expired', 'Blocked'], true).setAllowInvalid(false).build());
  SpreadsheetApp.getUi().alert('The Stock Subscribers tab is ready. Add a row per person, then use "Make start links".');
}
function makeStartLinks() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  let bot = props.getProperty('TG_BOT_USERNAME');
  if (!bot) {
    const r = ui.prompt('Bot username', 'Type your Telegram bot\'s username (it ends in "bot"), for example ProptionCallsBot.', ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return;
    bot = r.getResponseText().trim().replace(/^@/, '');
    if (!/^\w{5,}bot$/i.test(bot)) { ui.alert('That does not look like a bot username.'); return; }
    props.setProperty('TG_BOT_USERNAME', bot);
  }
  const sh = sheet_(SUB_TAB); if (!sh) { ui.alert('Run "Set up the Stock Subscribers tab" first.'); return; }
  const n = sh.getLastRow(); if (n < 2) { ui.alert('Add a subscriber row first.'); return; }
  const v = sh.getRange(2, 1, n - 1, SUB_COLS.length).getValues();
  let made = 0;
  v.forEach((r, i) => {
    if (!String(r[SB.name]).trim() || String(r[SB.code]).trim()) return;
    const code = Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
    sh.getRange(i + 2, SB.code + 1, 1, 2).setValues([[code, 'https://t.me/' + bot + '?start=' + code]]);
    if (!String(r[SB.status]).trim()) sh.getRange(i + 2, SB.status + 1).setValue('Active');
    made++;
  });
  ui.alert(made ? `Made ${made} start link(s). Send each person their own link.` : 'Every row already has a link.');
}
function subRows_() {
  const sh = sheet_(SUB_TAB); if (!sh) return { sh: null, v: [] };
  const n = sh.getLastRow();
  return { sh: sh, v: n < 2 ? [] : sh.getRange(2, 1, n - 1, SUB_COLS.length).getValues() };
}
function subInfo_(r) {
  const ends = r[SB.ends] instanceof Date ? Utilities.formatDate(r[SB.ends], TZ, 'd MMM yyyy') : String(r[SB.ends] || '');
  return { name: String(r[SB.name]), riskDay: Number(r[SB.risk]) || 0, status: String(r[SB.status]), ends: ends };
}
function tgStart_(b) {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    const code = String(b.code || '').trim().toUpperCase(), chat = String(b.chatId || '').trim();
    if (!code || !/^-?\d+$/.test(chat)) return { ok: false, error: 'invalid' };
    const { sh, v } = subRows_(); if (!sh) return { ok: false, error: 'unknown' };
    const i = v.findIndex((r) => String(r[SB.code]).trim().toUpperCase() === code);
    if (i < 0) return { ok: false, error: 'unknown' };
    const r = v[i], have = String(r[SB.chat]).trim();
    if (have && have !== chat) return { ok: false, error: 'used' };
    if (!have) sh.getRange(i + 2, SB.chat + 1, 1, 3).setValues([[chat, safe_(b.tgName || ''), new Date()]]);
    return Object.assign({ ok: true, again: !!have }, subInfo_(r));
  } finally { lock.releaseLock(); }
}
function tgCmd_(b) {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    const chat = String(b.chatId || '').trim();
    const { sh, v } = subRows_(); if (!sh) return { ok: false, error: 'notlinked' };
    const i = v.findIndex((r) => String(r[SB.chat]).trim() === chat);
    if (i < 0) return { ok: false, error: 'notlinked' };
    const r = v[i], row = i + 2, st = String(r[SB.status]);
    if (b.cmd === 'risk') {
      const d = Math.round(Number(b.arg));
      if (!(d >= 1200 && d <= 1000000)) return { ok: false, error: 'risk' };
      sh.getRange(row, SB.risk + 1).setValue(d); r[SB.risk] = d;
    } else if (b.cmd === 'pause') {
      if (st === 'Active') { sh.getRange(row, SB.status + 1).setValue('Paused'); r[SB.status] = 'Paused'; }
    } else if (b.cmd === 'resume') {
      if (st === 'Paused') { sh.getRange(row, SB.status + 1).setValue('Active'); r[SB.status] = 'Active'; }
    } else if (b.cmd === 'blocked') {
      sh.getRange(row, SB.status + 1).setValue('Blocked'); r[SB.status] = 'Blocked';
    }
    return Object.assign({ ok: true }, subInfo_(r));
  } finally { lock.releaseLock(); }
}
