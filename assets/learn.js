// Live Sessions page (#learn) and a student's own page (#mysession). Text is in site.config.js → learn.
(function () {
  const S = window.SITE, L = S.learn, $ = (id) => document.getElementById(id), TZ = "Asia/Kolkata";
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const f = (ms, o) => new Date(ms).toLocaleString("en-IN", { timeZone: TZ, ...o });
  const time = (ms) => f(ms, { hour: "numeric", minute: "2-digit" }).toUpperCase();
  const full = (s) => `${f(s.start, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${time(s.start)} IST`;
  const wa = (t) => S.links.bookCall.split("?")[0] + "?text=" + encodeURIComponent(t);
  const post = async (path, body) => {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json();
  };
  const learnList = (s) => (s.learn.length ? `<ul class="ls-learn">${s.learn.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");

  if ($("learn")) listPage();
  if ($("mysession")) { sessionPage(); addEventListener("hashchange", () => location.reload()); }

  // ─── Live Sessions ───────────────────────────────────────────────────────
  async function listPage() {
    $("learn").innerHTML = `<h2>${esc(L.title)}</h2><p class="sub">${esc(L.text)}</p><div id="ls-list" aria-live="polite"><p class="ls-meta">Loading sessions…</p></div>
      <div id="ls-past"></div>
      <div class="ls-course"><div><h3>${esc(L.course.title)}</h3><p>${esc(L.course.text)}</p></div>
        <a class="btn btn-ghost" href="${esc(S.academy.curriculum.enrollLink)}" target="_blank" rel="noopener">${esc(L.course.cta)}</a></div>
      <p class="ls-fine">${esc(L.note)}</p>`;
    let d;
    try { d = await (await fetch("/api/learn")).json(); if (!d.ok) throw 0; }
    catch { $("ls-list").innerHTML = `<div class="ls-empty"><p>The schedule could not be loaded. Please refresh the page, or ask us on WhatsApp.</p><a class="btn btn-ghost" href="${esc(wa("Hi, when is your next live session?"))}" target="_blank" rel="noopener">Ask on WhatsApp</a></div>`; return; }
    const now = Date.now(), up = d.sessions.filter((s) => s.end > now), past = d.sessions.filter((s) => s.end <= now).reverse();
    $("ls-list").innerHTML = up.length ? up.map(row).join("")
      : `<div class="ls-empty"><p>${esc(L.empty)}</p><a class="btn btn-primary" href="${esc(wa("Hi, please tell me when your next live session is scheduled."))}" target="_blank" rel="noopener">Tell me about the next one</a></div>`;
    if (past.length) $("ls-past").innerHTML = `<div class="ls-past"><h3>Past sessions</h3><ul>${past.map((s) => `<li>${esc(s.title)}<span>${f(s.start, { day: "numeric", month: "short", year: "numeric" })}</span></li>`).join("")}</ul></div>`;
    $("ls-list").addEventListener("click", (e) => { const b = e.target.closest("[data-reg]"); if (b) form(up.find((s) => s.id === b.dataset.reg)); });
  }

  function row(s) {
    const price = s.price ? `₹${s.price.toLocaleString("en-IN")}` : "Free";
    let act;
    if (s.status === "Cancelled") act = `<small>This session is cancelled.</small>`;
    else if (s.status === "Closed") act = `<small>Registration is closed.</small>`;
    else if (!s.seatsLeft) act = `<small>All seats are taken.</small>`;
    else if (s.price) act = `<a class="btn btn-primary" href="${esc(wa(`Hi, I'd like to join "${s.title}" on ${f(s.start, { day: "numeric", month: "long" })}.`))}" target="_blank" rel="noopener">Enquire on WhatsApp</a>`;
    else act = `<button type="button" class="btn btn-primary" data-reg="${esc(s.id)}">Register</button>`;
    if (s.status === "Open" && s.seatsLeft) act += `<small>${s.seatsLeft} ${s.seatsLeft === 1 ? "seat" : "seats"} left</small>`;
    return `<article class="ls-row"><div class="ls-date"><span>${f(s.start, { weekday: "short" })}</span><b>${f(s.start, { day: "numeric" })}</b><span>${f(s.start, { month: "short", year: "numeric" })}</span></div>
      <div><h3>${esc(s.title)}</h3><p class="ls-meta">${esc(s.type)}, ${time(s.start)} to ${time(s.end)} IST, on ${esc(s.platform)}</p>
        ${s.summary ? `<p class="ls-sum">${esc(s.summary)}</p>` : ""}${learnList(s)}</div>
      <div class="ls-act"><div class="ls-price">${price}</div>${act}</div></article>`;
  }

  const ERR = {
    name: "Please enter your full name.", email: "Please check your email address.", phone: "Please enter a WhatsApp number with at least 10 digits.",
    full: "The last seat was just taken. Please choose another session.", closed: "Registration for this session has closed.",
  };
  function form(s) {
    const dlg = document.createElement("dialog");
    dlg.className = "modal"; dlg.setAttribute("aria-labelledby", "ls-ft");
    dlg.innerHTML = `<div class="modal-in"><button class="modal-x" type="button" aria-label="Close">✕</button>
      <h3 id="ls-ft">${esc(s.title)}</h3><p class="ls-meta">${full(s)}</p>
      <form class="ls-form" novalidate>
        <label>Full name<input name="name" autocomplete="name" maxlength="80" required></label>
        <label>Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
        <label>WhatsApp number<input name="phone" type="tel" autocomplete="tel" maxlength="20" required></label>
        <input class="ls-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label class="ls-check"><input type="checkbox" name="updates"><span>Tell me about future sessions and courses</span></label>
        <p class="ls-err" role="alert"></p>
        <button class="btn btn-primary btn-block">Register</button>
        <small>We use these details to run this session and send its reminders. See our <a href="legal/privacy" target="_blank">privacy policy</a>.</small>
      </form></div>`;
    document.body.appendChild(dlg); dlg.showModal(); document.body.style.overflow = "hidden";
    dlg.addEventListener("close", () => { document.body.style.overflow = ""; dlg.remove(); });
    dlg.querySelector(".modal-x").onclick = () => dlg.close();
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    const fm = dlg.querySelector("form"), btn = fm.querySelector("button"), err = fm.querySelector(".ls-err");
    fm.addEventListener("submit", async (e) => {
      e.preventDefault(); err.textContent = ""; btn.disabled = true; btn.textContent = "Registering…";
      const v = (n) => fm.elements[n].value;
      let d;
      try { d = await post("/api/learn/register", { sessionId: s.id, name: v("name"), email: v("email"), phone: v("phone"), website: v("website"), updates: fm.elements.updates.checked }); }
      catch { d = { ok: false }; }
      if (d.ok && d.token) { location.href = "session#" + d.token; return; }
      if (d.ok) { fm.outerHTML = `<p>This email is already registered. We have sent your session link to it again. Please check your inbox and spam folder.</p>`; return; }
      err.textContent = ERR[d.error] || "Registration did not go through. Please try again in a minute.";
      btn.disabled = false; btn.textContent = "Register";
      if (fm.elements[d.error]) fm.elements[d.error].focus();
    });
  }

  // ─── A student's own page ────────────────────────────────────────────────
  async function sessionPage() {
    const token = location.hash.slice(1), box = $("mysession");
    let d = null, skew = 0, timer;
    const get = async () => { try { const x = await post("/api/learn/session", { token }); if (x.ok) skew = x.now - Date.now(); return x; } catch { return { ok: false, error: "unavailable" }; } };
    d = await get();
    if (!d.ok) {
      box.innerHTML = d.error === "link"
        ? `<h1>This link does not work</h1><p>Please open the link from your registration email again. If it still fails, message us on WhatsApp and we will help.</p><div class="ls-links"><a class="btn btn-primary" href="learn">See live sessions</a><a class="btn btn-ghost" href="${esc(wa("Hi, my live session link is not working."))}" target="_blank" rel="noopener">WhatsApp us</a></div>`
        : `<h1>The page could not be loaded</h1><p>Please check your connection and refresh the page.</p>`;
      return;
    }
    const s = d.session;
    const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
    document.title = `${s.title} — Proption Fintech`;
    box.innerHTML = `<span class="badge">You are registered</span><h1>${esc(s.title)}</h1><p class="ls-meta">${full(s)}, ${s.minutes} minutes on ${esc(s.platform)}</p>
      <div class="ls-join" id="ls-join" aria-live="polite"></div>
      ${s.summary ? `<p>${esc(s.summary)}</p>` : ""}${learnList(s)}<p class="ls-fine">${esc(L.note)}</p>`;
    draw();
    function draw() {
      clearTimeout(timer);
      const j = $("ls-join"), now = Date.now() + skew;
      const notes = d.notes ? `<a class="btn btn-ghost" href="${esc(d.notes)}" target="_blank" rel="noopener">Session notes</a>` : "";
      if (d.state === "open") {
        j.innerHTML = `<p>${now < s.start ? "The room is open. We start at " + time(s.start) + "." : "The session is on now."}</p><div class="ls-links"><button type="button" class="btn btn-primary" id="ls-go">Join on ${esc(s.platform)}</button>${notes}</div><small id="ls-say">Please keep this page to yourself. Each registration is for one person.</small>`;
        $("ls-go").onclick = join;
      } else if (d.state === "early") {
        j.innerHTML = `<p>${countdown(s.start - now)}</p><div class="ls-links"><a class="btn btn-primary" href="${esc(gcal())}" target="_blank" rel="noopener">Add to Google Calendar</a><button type="button" class="btn btn-ghost" id="ls-ics">Other calendars</button>${notes}</div><small>The Join button appears here at ${time(d.opensAt)} IST, 15 minutes before the start. Bookmark this page or use the link in your email.</small>`;
        $("ls-ics").onclick = ics;
      } else if (d.state === "nolink") j.innerHTML = `<p>The room is being set up. The Join button will appear here shortly.</p>`;
      else if (d.state === "cancelled") j.innerHTML = `<p>This session has been cancelled. We are sorry for the change of plan.</p><a class="btn btn-primary" href="learn">See other sessions</a>`;
      else j.innerHTML = `<p>${d.recording ? "This session is over. The recording is ready." : "This session is over. Thank you for joining."}</p><div class="ls-links">${d.recording ? `<a class="btn btn-primary" href="${esc(d.recording)}" target="_blank" rel="noopener">Watch the recording</a>` : ""}${notes}<a class="btn btn-ghost" href="learn">See other sessions</a></div>`;
      const wait = d.state === "early" ? Math.min(60000, Math.max(1000, d.opensAt - now + 500)) : d.state === "nolink" ? 20000 : 0;
      if (wait) timer = setTimeout(async () => {
        // ask the server again only close to the opening time; until then just update the countdown
        if (d.state === "nolink" || d.opensAt - (Date.now() + skew) < 60000) { const x = await get(); if (x.ok) d = x; }
        draw();
      }, wait);
    }
    async function join() {
      const b = $("ls-go"); b.disabled = true;
      let x; try { x = await post("/api/learn/session", { token, join: true }); } catch { x = {}; }
      if (x.ok) { location.href = x.url; b.disabled = false; return; }
      b.disabled = false; $("ls-say").textContent = "The room could not be opened. Please press Join again.";
      const y = await get(); if (y.ok && y.state !== d.state) { d = y; draw(); }
    }
    function gcal() { return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(s.title)}&dates=${stamp(s.start)}/${stamp(s.end)}&details=${encodeURIComponent("Join from your page: " + location.href)}`; }
    function ics() {
      const t = (x) => x.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
      const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Proption//Live Sessions//EN", "BEGIN:VEVENT", `UID:${s.id}@proption.in`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(s.start)}`, `DTEND:${stamp(s.end)}`,
        `SUMMARY:${t(s.title)}`, `URL:${location.href}`, `DESCRIPTION:${t("Join from your page: " + location.href)}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Session starts soon", "TRIGGER:-PT15M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "text/calendar" })); a.download = "proption-session.ics"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  }
  function countdown(ms) {
    const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), n = (x, w) => `${x} ${w}${x === 1 ? "" : "s"}`;
    return "Starts in " + (d ? n(d, "day") + (h ? " and " + n(h, "hour") : "") : h ? n(h, "hour") + (m % 60 ? " and " + n(m % 60, "minute") : "") : n(m, "minute")) + ".";
  }
})();
