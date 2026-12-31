// Live sessions on the Academy page (#learn) and a student's own page (#mysession). Text is in site.config.js → learn.
(function () {
  const S = window.SITE, L = S.learn, $ = (id) => document.getElementById(id), TZ = "Asia/Kolkata";
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const f = (ms, o) => new Date(ms).toLocaleString("en-IN", { timeZone: TZ, ...o });
  const time = (ms) => f(ms, { hour: "numeric", minute: "2-digit" }).toUpperCase();
  const full = (s) => `${f(s.start, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, ${time(s.start)} IST`;
  const wa = (t) => S.links.bookCall.split("?")[0] + "?text=" + encodeURIComponent(t);
  const enquire = (s) => wa(`Hi, I'd like to join "${s.title}" on ${f(s.start, { day: "numeric", month: "long" })}.`);
  const post = async (path, body) => {
    const r = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.json();
  };
  // One labelled block inside a session: a small sub-heading, then its content.
  const block = (head, html) => `<div class="ls-block"><h5>${esc(head)}</h5>${html}</div>`;
  const learnList = (s) => (s.learn.length ? `<ul class="ls-learn">${s.learn.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  const about = (s) => (s.summary ? block("About this session", `<p>${esc(s.summary)}</p>`) : "") + (s.learn.length ? block("What you will learn", learnList(s)) : "");

  // Who teaches: the name in the sheet, or the first teacher in site.config.js. A guest without a photo gets initials.
  const teacher = (s) => {
    const known = s.teacher ? L.teachers.find((t) => t.name.toLowerCase() === s.teacher.toLowerCase()) : L.teachers[0];
    const t = { ...(known || { name: s.teacher }) };
    if (s.teacherIntro) t.intro = s.teacherIntro;
    return t;
  };
  const who = (s) => {
    const t = teacher(s), pic = t.photo ? `<img src="${esc(t.photo)}" alt="" width="64" height="64">` : `<span aria-hidden="true">${esc(t.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase())}</span>`;
    return `<div class="ls-who">${pic}<div><strong>${esc(t.name)}</strong>${t.role ? `<em>${esc(t.role)}</em>` : ""}${t.intro ? `<p>${esc(t.intro)}</p>` : ""}</div></div>`;
  };
  const teacherCard = (s) => block("Your teacher", who(s));
  const day = (ms) => f(ms, { day: "numeric", month: "short" });
  // Closed at first, to keep the card short; the line shows how many classes there are and the dates they run between.
  const schedule = (s) => s.classes && s.classes.length > 1
    ? `<details class="ls-block ls-drop"><summary><span><b>Class schedule</b><span>${s.classes.length} classes, ${day(s.classes[0].start)} to ${day(s.classes[s.classes.length - 1].start)}</span></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><ol class="ls-days">${s.classes.map((c, i) => `<li><span>${f(c.start, { weekday: "short", day: "numeric", month: "short" })}, ${time(c.start)}</span><b>${esc(c.topic || (i ? `Class ${i + 1}` : "First class"))}</b></li>`).join("")}</ol><p class="ls-hint">${esc(L.scheduleNote)}</p></details>`
    : block("Class dates", `<p>${esc(L.batchText)}</p>`);

  let payOnline = false;
  if ($("mysession")) { sessionPage(); addEventListener("hashchange", () => location.reload()); }

  // ─── Live Sessions ───────────────────────────────────────────────────────
  // The Academy's tabs. Each has its own address: academy#webinars, academy#classes, academy#courses, or academy#S001 for one session.
  let sessions = [];
  const TABS = ["overview", "webinars", "classes", "courses"], alias = { recorded: "courses", curriculum: "courses" };
  function show(first) {
    const h = location.hash.slice(1), s = sessions.find((x) => x.id === h);
    const id = s ? (isWebinar(s) ? "webinars" : "classes") : TABS.includes(h) ? h : alias[h] || "overview";
    TABS.forEach((t) => { $(t).hidden = t !== id; });
    document.querySelectorAll("[data-tab]").forEach((a) => {
      const on = a.dataset.tab === id; if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      if (on) a.parentNode.scrollTo({ left: a.offsetLeft - 60 });
      if (on) document.title = `${id === "overview" ? "Academy" : a.textContent} — ${S.brand.name}`;
    });
    const el = s && document.getElementById(h);
    document.querySelectorAll(".ls-mark").forEach((x) => x.classList.remove("ls-mark"));
    if (el) el.classList.add("ls-mark");
    if (el && el.classList.contains("ls-card")) el.scrollIntoView({ block: "start", behavior: "instant" });
    else if (!first) scrollTo({ top: 0, behavior: "instant" });
  }

  async function listPage() {
    ["webinars", "classes"].forEach((id) => { $(id).innerHTML = `<h2>${esc(L[id].title)}</h2><p class="ls-meta">Loading sessions…</p>`; });
    paths(null); show(true);
    $("academy").addEventListener("click", (e) => {
      const t = e.target.closest('a[href^="#"]'), id = t && t.getAttribute("href").slice(1);
      if (!TABS.includes(id)) return;
      e.preventDefault(); if (location.hash !== "#" + id) history.pushState(null, "", "#" + id); show();
    });
    addEventListener("popstate", () => show());
    let d;
    try { d = await (await fetch("/api/learn")).json(); if (!d.ok) throw 0; payOnline = !!d.payOnline; }
    catch { ["webinars", "classes"].forEach((id) => { $(id).innerHTML = `<h2>${esc(L[id].title)}</h2><div class="ls-empty"><p>The schedule could not be loaded. Please refresh the page, or ask us on WhatsApp.</p><a class="btn btn-ghost" href="${esc(wa("Hi, when is your next live session?"))}" target="_blank" rel="noopener">Ask on WhatsApp</a></div>`; }); return; }
    const now = Date.now(), up = d.sessions.filter((s) => s.end > now), past = d.sessions.filter((s) => s.end <= now).reverse();
    sessions = up;
    [["webinars", isWebinar], ["classes", (s) => !isWebinar(s)]].forEach(([id, is]) => section(id, up.filter(is), past.filter(is)));
    paths(up); tick(); setInterval(tick, 1000);
    ["webinars", "classes"].forEach((v) => $(v).addEventListener("click", (e) => { const b = e.target.closest("[data-reg]"); if (b) form(up.find((s) => s.id === b.dataset.reg));
      const sh = e.target.closest("[data-share]"); if (sh) share(up.find((s) => s.id === sh.dataset.share));
      const c = e.target.closest("[data-curr]"), s = c && up.find((x) => x.id === c.dataset.curr);
      if (s) window.ProptionCurriculum({ title: s.title, note: full(s), label: payOnline ? "Join this batch" : L.payLink ? "Enroll Now" : "Enquire on WhatsApp", href: payOnline || !L.payLink ? enquire(s) : L.payLink, act: payOnline && s.seatsLeft ? () => form(s) : null }); }));
    if (/^S\d+$/.test(location.hash.slice(1))) show(true);   // came from a shared link
  }

  // Overview: one card for each of the other tabs, showing what is on next.
  const nextOf = (list) => list.find((s) => s.status === "Open" && s.seatsLeft) || list[0];
  function paths(up) {
    const A = S.academy, n = A.curriculum.modules.length;
    const one = (id, title, pic, when, head, text, cta) => `<a class="ls-card" href="#${id}">${pic}<div><h3>${esc(title)}</h3>${when ? `<p class="ls-when">${when}</p>` : ""}<p class="ac-head">${esc(head)}</p><p class="ls-by">${esc(text)}</p><span class="ac-go">${esc(cta)}</span></div></a>`;
    const live = (id, cta) => {
      const s = up && nextOf(up.filter((x) => isWebinar(x) === (id === "webinars")));
      const blank = `<div class="ls-thumb ch" aria-hidden="true">${curve}<div class="ls-tx"><b>${esc(L[id].title)}</b></div></div>`;
      return s ? one(id, L[id].title, thumb(s), range(s), s.title, s.price ? `₹${s.price.toLocaleString("en-IN")} ${L.priceNote}, ${s.platform}` : `Free, ${s.platform}`, cta) : one(id, L[id].title, blank, "", up ? "Dates coming soon" : "", up ? "" : L[id].text, cta);
    };
    const steps = `<svg viewBox="0 0 320 180" preserveAspectRatio="xMaxYMax slice">${[0, 1, 2, 3, 4, 5].map((i) => `<rect class="${i === 5 ? "b1" : "b2"}" x="${182 + i * 21}" y="${140 - i * 17}" width="17" height="${26 + i * 17}" rx="2"/>`).join("")}<path class="x" d="M176 166H312"/></svg>`;
    const course = `<div class="ls-thumb ch long" aria-hidden="true">${steps}<div class="ls-tx"><span>Recorded course</span><b>${esc(A.name)}</b><i>${n} modules</i></div><em>${esc(A.badge)}</em></div>`;
    $("ac-pic").innerHTML = course; $("ac-who").innerHTML = who({});   // the Courses tab
    $("ac-paths").innerHTML = live("webinars", "See webinars") + live("classes", "See live classes")
      + one("courses", A.recordedTitle, course, "", A.name, "Recorded, at your own pace", "See the course");
    $("ac-paths").querySelectorAll("img[data-own]").forEach((im) => { im.onerror = () => { im.parentNode.outerHTML = drawn(up.find((s) => s.id === im.dataset.own)); }; });
  }

  // Two sections: free webinars, and live classes (paid batches and any other class).
  const isWebinar = (s) => s.type === "Webinar" && !s.price;
  function section(id, list, past) {
    const T = L[id], main = nextOf(list);   // the large one
    $(id).innerHTML = `<h2>${esc(T.title)}</h2>` + (main ? feature(main) + list.filter((s) => s !== main).map((s) => feature(s, true)).join("")
      : `<div class="ls-empty"><p>${esc(T.empty)}</p><a class="btn btn-primary" href="${esc(wa(T.ask))}" target="_blank" rel="noopener">Tell me about the next one</a></div>`)
      + (past.length ? `<div class="ls-past"><h3>${esc(T.past)}</h3><ul>${past.map((s) => `<li>${esc(s.title)}<span>${f(s.start, { day: "numeric", month: "short", year: "numeric" })}</span></li>`).join("")}</ul></div>` : "");
    $(id).querySelectorAll(".ls-thumb img[data-own]").forEach((im) => { im.onerror = () => { im.parentNode.outerHTML = drawn(list.find((s) => s.id === im.dataset.own)); }; });
  }

  const kindOf = (s) => (s.price ? "Live batch" : s.type === "Webinar" ? "Live webinar" : "Live class");
  const range = (s) => `${f(s.start, { weekday: "short", day: "numeric", month: "short" })}, ${s.price ? time(s.start) : `${time(s.start)} to ${time(s.end)}`} IST`;

  // Thumbnail: the image from the sheet, or one drawn from the title. A Google Drive share link works if anyone with the link can view it.
  function thumb(s) {
    if (!s.thumb) return drawn(s);
    const g = /^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?.*id=)([\w-]+)/.exec(s.thumb);
    return `<div class="ls-thumb"><img data-own="${esc(s.id)}" src="${esc(g ? `https://drive.google.com/thumbnail?id=${g[1]}&sz=w1280` : s.thumb)}" alt="" referrerpolicy="no-referrer"></div>`;
  }
  const curve = '<svg viewBox="0 0 320 180" preserveAspectRatio="xMaxYMax slice"><path class="b2" d="M176 166L176 150.8 182 143.8 188 134.9 194 124.0 200 111.5 206 98.1 212 84.7 218 72.4 224 62.6 230 56.2 236 54.0 242 56.2 248 62.6 254 72.4 260 84.7 266 98.1 272 111.5 278 124.0 284 134.9 290 143.8 296 150.8V166Z"/><path class="b1" d="M206 166L206 98.1 212 84.7 218 72.4 224 62.6 230 56.2 236 54.0 242 56.2 248 62.6 254 72.4 260 84.7 266 98.1V166Z"/><path class="l" d="M146 164.8 152 163.8 158 162.2 164 159.7 170 156.0 176 150.8 182 143.8 188 134.9 194 124.0 200 111.5 206 98.1 212 84.7 218 72.4 224 62.6 230 56.2 236 54.0 242 56.2 248 62.6 254 72.4 260 84.7 266 98.1 272 111.5 278 124.0 284 134.9 290 143.8 296 150.8 302 156.0 308 159.7 314 162.2 320 163.8"/><path class="d" d="M236 54V166M206 98V166M266 98V166"/><path class="x" d="M146 166H320"/></svg>';
  function drawn(s) {
    const t = teacher(s), photo = !isWebinar(s) && t.photo;
    const art = photo ? `<img src="${esc(s.teacher ? t.photo : t.thumb || t.photo)}" alt="">`
      : curve;
    return `<div class="ls-thumb ${photo ? "ph" : "ch"}${s.title.length > 32 ? " long" : ""}" aria-hidden="true">${art}<div class="ls-tx"><span>${esc(kindOf(s))}</span><b>${esc(s.title)}</b><i>${f(s.start, { day: "numeric", month: "long" })}, ${time(s.start)} IST</i></div><em>${esc(S.academy.badge)}</em></div>`;
  }

  function buttons(s) {
    const curr = s.price && s.status === "Open" && window.ProptionCurriculum ? `<button type="button" class="btn btn-ghost" data-curr="${esc(s.id)}">View curriculum</button>` : "";
    const share = `<button type="button" class="ls-share" data-share="${esc(s.id)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>Share</button>`;
    const say = s.status === "Cancelled" ? "This session is cancelled." : s.status !== "Open" ? "Registration is closed." : !s.seatsLeft ? "All seats are taken." : "";
    const go = say ? `<p class="ls-say">${say}</p>`
      : s.price && !payOnline && L.payLink ? `<a class="btn btn-primary" href="${esc(L.payLink)}" target="_blank" rel="noopener">Enroll Now</a>${L.payNote ? `<p class="ls-paynote" role="note"><b>Important:</b> ${esc(L.payNote).replace(/(\+91[\s\d]{10,14}\d)/, (n) => `<a href="https://wa.me/${n.replace(/\D/g, "")}" target="_blank" rel="noopener">${n}</a>`)}</p>` : ""}`
      : s.price && !payOnline ? `<a class="btn btn-primary" href="${esc(enquire(s))}" target="_blank" rel="noopener">Enquire on WhatsApp</a>`
      : `<button type="button" class="btn btn-primary" data-reg="${esc(s.id)}">${s.price ? "Join this batch" : "Register free"}</button>`;
    return `<div class="ls-go">${go}${curr}${s.status === "Open" ? share : ""}</div>`;
  }
  const price = (s) => (s.price ? `<p class="ls-fee"><b>₹${s.price.toLocaleString("en-IN")}</b> ${esc(L.priceNote)}</p>` : "");
  const meta = (s) => [`${s.minutes} minutes${s.price ? " a class" : ""}`, s.platform, s.price ? "" : "Free", s.status === "Open" && s.seatsLeft ? `${s.seatsLeft} ${s.seatsLeft === 1 ? "seat" : "seats"} left` : ""].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join("");
  // Short points become tags; longer ones stay a list.
  const points = (s) => (!s.learn.length ? "" : s.learn.every((x) => x.length <= 34) ? `<ul class="ls-tags">${s.learn.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : learnList(s));

  function feature(s, later) {   // every upcoming session gets the same large layout; only the first is labelled "Next"
    const n = S.academy.curriculum.modules.length;
    return `<article class="ls-feat ls-web" id="${esc(s.id)}"><div class="ls-left">${thumb(s)}</div>
      <div class="ls-info"><p class="ls-when"><span>${later ? "Upcoming" : "Next"} ${kindOf(s).toLowerCase()}</span>${range(s)}</p>
        <h3>${esc(s.title)}</h3>
        ${s.summary ? `<p class="ls-sum">${esc(s.summary)}</p>` : s.price ? `<p class="ls-sum">All ${n} modules of the ${esc(S.academy.name)}, taught live.</p>` : ""}${points(s)}${s.price ? schedule(s) : ""}
        ${s.status === "Open" ? `<div class="ls-count" data-start="${s.start}"><p>Starts in</p><div>${["Days", "Hours", "Min", "Sec"].map((x) => `<span><b>00</b>${x}</span>`).join("")}</div></div>` : ""}
        ${price(s)}${buttons(s)}<p class="ls-bits">${meta(s)}</p></div>${who(s)}</article>`;
  }
  function card(s) {
    return `<article class="ls-card" id="${esc(s.id)}">${thumb(s)}<div><p class="ls-when">${range(s)}</p><h3>${esc(s.title)}</h3><p class="ls-by">With ${esc(teacher(s).name)}</p>${s.summary ? `<p class="ls-sum">${esc(s.summary)}</p>` : ""}${s.price ? schedule(s) : points(s)}${price(s)}${buttons(s)}<p class="ls-bits">${meta(s)}</p></div></article>`;
  }

  // Countdown on the large sessions
  function tick() {
    document.querySelectorAll(".ls-count").forEach((el) => {
      const left = Math.floor((el.dataset.start - Date.now()) / 1000);
      if (left <= 0) { el.innerHTML = "<p>Started</p>"; el.className = "ls-count on"; return; }
      const v = [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60];
      el.querySelectorAll("b").forEach((b, i) => { b.textContent = String(v[i]).padStart(2, "0"); });
    });
  }

  // Share pop-up. The link opens this session on the Academy page; it is never the meeting link.
  function share(s) {
    const url = `${location.origin}/live/${s.id}`, kind = s.price ? "Live batch" : s.type === "Webinar" ? "Free live webinar" : "Free live class";
    const day = f(s.start, { weekday: "long", day: "numeric", month: "long" }), call = s.price ? "Details and enrolment" : "Register free";
    // Title, details and link are separate paragraphs. WhatsApp shows *text* as bold.
    const lines = (b) => `${b(s.title)}\n${kind} with ${teacher(s).name}, ${S.academy.badge}\n\n${b(s.price ? "Starts:" : "Date:")} ${day}\n${b("Time:")} ${time(s.start)} IST\n${b("Where:")} ${s.platform}\n${b("Fee:")} ${s.price ? `₹${s.price.toLocaleString("en-IN")} ${L.priceNote}` : "Free"}\n\n${b(call + ":")}\n`;
    const msg = lines((x) => x), bold = lines((x) => `*${x.replace(/\*/g, "")}*`);
    const e = encodeURIComponent, dlg = document.createElement("dialog");
    const to = [["WhatsApp", `https://wa.me/?text=${e(bold + url)}`], ["Telegram", `https://t.me/share/url?url=${e(url)}&text=${e(msg.replace(/\n\n[^\n]*\n$/, ""))}`],
      ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`], ["X", `https://twitter.com/intent/tweet?text=${e(msg + url)}`],
      ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`]];
    dlg.className = "modal"; dlg.setAttribute("aria-labelledby", "ls-st");
    dlg.innerHTML = `<div class="modal-in"><button class="modal-x" type="button" aria-label="Close">✕</button><h3 id="ls-st">Share this session</h3>
      <div class="ls-to">${to.map(([n, h]) => `<a class="btn btn-ghost" href="${esc(h)}" target="_blank" rel="noopener">${n}</a>`).join("")}${navigator.share ? `<button type="button" class="btn btn-ghost" data-more>More apps</button>` : ""}</div>
      <label class="ls-msg">Message<textarea rows="10" readonly>${esc(msg + url)}</textarea></label>
      <div class="ls-links"><button type="button" class="btn btn-primary" data-copy="link">Copy link</button><button type="button" class="btn btn-ghost" data-copy="msg">Copy message</button></div><p class="ls-meta" role="status"></p></div>`;
    document.body.appendChild(dlg); dlg.showModal(); document.body.style.overflow = "hidden";
    dlg.addEventListener("close", () => { document.body.style.overflow = ""; dlg.remove(); });
    dlg.addEventListener("click", async (ev) => {
      if (ev.target === dlg || ev.target.closest(".modal-x")) return dlg.close();
      if (ev.target.closest("[data-more]")) return navigator.share({ title: s.title, text: msg.trim(), url }).catch(() => {});
      const c = ev.target.closest("[data-copy]"); if (!c) return;
      const text = c.dataset.copy === "link" ? url : msg + url, note = dlg.querySelector("[role=status]");
      try { await navigator.clipboard.writeText(text); note.textContent = c.dataset.copy === "link" ? "Link copied." : "Message copied."; }
      catch { dlg.querySelector("textarea").select(); note.textContent = "Copying is blocked here. The message is selected, so copy it from the box."; }
    });
  }

  const ERR = {
    name: "Please enter your full name.", email: "Please check your email address.", phone: "Please enter a WhatsApp number with at least 10 digits.",
    full: "The last seat was just taken. Please choose another session.", closed: "Registration for this session has closed.",
  };
  function form(s) {
    const go = s.price ? `Pay ₹${s.price.toLocaleString("en-IN")}` : "Register";
    const dlg = document.createElement("dialog"); let paying = false;
    dlg.className = "modal"; dlg.setAttribute("aria-labelledby", "ls-ft");
    dlg.innerHTML = `<div class="modal-in"><button class="modal-x" type="button" aria-label="Close">✕</button>
      <h3 id="ls-ft">${esc(s.title)}</h3><p class="ls-meta">${s.price ? "Batch starts " : ""}${full(s)}</p>
      <form class="ls-form" novalidate>
        <label>Full name<input name="name" autocomplete="name" maxlength="80" required></label>
        <label>Email<input name="email" type="email" autocomplete="email" maxlength="120" required></label>
        <label>WhatsApp number<input name="phone" type="tel" autocomplete="tel" maxlength="20" required></label>
        <input class="ls-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <label class="ls-check"><input type="checkbox" name="updates"><span>Tell me about future sessions and courses</span></label>
        <p class="ls-err" role="alert"></p>
        <button class="btn btn-primary btn-block">${go}</button>
        ${s.price ? `<small>${esc(L.priceNote.charAt(0).toUpperCase() + L.priceNote.slice(1))}. Payment is handled by Razorpay. By paying you accept our <a href="legal/terms" target="_blank">terms</a> and <a href="legal/refund" target="_blank">refund policy</a>.</small>` : ""}
        <small>We use these details to run this session and send its reminders. See our <a href="legal/privacy" target="_blank">privacy policy</a>.</small>
      </form></div>`;
    document.body.appendChild(dlg); dlg.showModal(); document.body.style.overflow = "hidden";
    dlg.addEventListener("close", () => { document.body.style.overflow = ""; if (!paying) dlg.remove(); });
    dlg.querySelector(".modal-x").onclick = () => dlg.close();
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    const fm = dlg.querySelector("form"), btn = fm.querySelector("button"), err = fm.querySelector(".ls-err");
    fm.addEventListener("submit", async (e) => {
      e.preventDefault(); err.textContent = ""; btn.disabled = true; btn.textContent = s.price ? "Opening payment…" : "Registering…";
      const v = (n) => fm.elements[n].value;
      let d;
      try { d = await post("/api/learn/register", { sessionId: s.id, name: v("name"), email: v("email"), phone: v("phone"), website: v("website"), updates: fm.elements.updates.checked }); }
      catch { d = { ok: false }; }
      if (d.ok && d.pay) {
        const back = (m) => { paying = false; if (!dlg.open) { dlg.showModal(); document.body.style.overflow = "hidden"; } btn.disabled = false; btn.textContent = go; err.textContent = m; };
        try { await checkout(d.pay, { name: v("name"), email: v("email"), contact: v("phone") }, () => { paying = true; dlg.close(); }, back, () => { paying = false; dlg.remove(); }); }
        catch { back("The payment window could not be opened. Please check your connection and try again."); }
        return;
      }
      if (d.ok && d.token) { location.href = "session#" + d.token; return; }
      if (d.ok) { fm.outerHTML = `<p>This email is already registered. We have sent your session link to it again. Please check your inbox and spam folder.</p>`; return; }
      err.textContent = ERR[d.error] || "Registration did not go through. Please try again in a minute.";
      btn.disabled = false; btn.textContent = go;
      if (fm.elements[d.error]) fm.elements[d.error].focus();
    });
  }

  // Razorpay's own payment window. Our form closes first, because it would otherwise cover that window.
  async function checkout(p, prefill, opening, back, done) {
    if (!window.Razorpay) await new Promise((ok, no) => { const x = document.createElement("script"); x.src = "https://checkout.razorpay.com/v1/checkout.js"; x.onload = ok; x.onerror = no; document.head.appendChild(x); });
    const rz = new window.Razorpay({
      key: p.key, order_id: p.order, amount: p.amount, currency: "INR", name: S.brand.name, description: p.title, prefill, theme: { color: "#1f5ae6" },
      modal: { ondismiss: () => back("Payment was not completed. Your seat is held for 15 minutes, so you can try again.") },
      handler: async (res) => {
        done();
        const box = $("classes"); box.innerHTML = `<div class="ls-empty" role="status"><p>Payment received. Confirming your seat…</p></div>`; box.scrollIntoView({ block: "center" });
        let d; try { d = await post("/api/learn/paid", res); } catch { d = {}; }
        if (d.ok && d.token) { location.href = "session#" + d.token; return; }
        box.innerHTML = `<div class="ls-empty" role="status"><p>We have received your payment, and your seat is being confirmed. You will get an email with your session link in a few minutes. Please do not pay again. Payment reference: ${esc(res.razorpay_payment_id)}</p><a class="btn btn-primary" href="${esc(wa("Hi, I have paid for the live batch. Payment reference: " + res.razorpay_payment_id))}" target="_blank" rel="noopener">WhatsApp us</a></div>`;
      },
    });
    opening(); rz.open();
  }

  // ─── A student's own page ────────────────────────────────────────────────
  async function sessionPage() {
    const token = location.hash.slice(1), box = $("mysession");
    let d = null, skew = 0, timer;
    const get = async () => { try { const x = await post("/api/learn/session", { token }); if (x.ok) skew = x.now - Date.now(); return x; } catch { return { ok: false, error: "unavailable" }; } };
    d = await get();
    if (!d.ok) {
      box.innerHTML = d.error === "link"
        ? `<h1>This link does not work</h1><p>Please open the link from your registration email again. If it still fails, message us on WhatsApp and we will help.</p><div class="ls-links"><a class="btn btn-primary" href="academy">See live sessions</a><a class="btn btn-ghost" href="${esc(wa("Hi, my live session link is not working."))}" target="_blank" rel="noopener">WhatsApp us</a></div>`
        : `<h1>The page could not be loaded</h1><p>Please check your connection and refresh the page.</p>`;
      return;
    }
    let s = d.session;
    const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
    document.title = `${s.title} — Proption Fintech`;
    box.innerHTML = `<span class="badge">You are registered</span><h1>${esc(s.title)}</h1><p class="ls-meta" id="ls-when"></p>
      <div class="ls-join" id="ls-join" aria-live="polite"></div>
      ${about(s)}${teacherCard(s)}<div id="ls-classes"></div><div class="ls-note"><strong>Please note</strong><p>${esc(L.note)}</p></div>`;
    draw();
    function draw() {
      clearTimeout(timer);
      const j = $("ls-join"), now = Date.now() + skew;
      s = d.session;
      $("ls-when").textContent = d.state === "waiting" ? `Live batch on ${s.platform}` : `${full(s)}, ${s.minutes} minutes on ${s.platform}`;
      if (d.batch) $("ls-classes").innerHTML = `<div class="ls-past"><h3>Your classes</h3><ul>${d.classes.map((c, i) => `<li>Class ${i + 1}${c.topic ? ": " + esc(c.topic) : ""}<span>${c.recording ? `<a href="${esc(c.recording)}" target="_blank" rel="noopener">Watch recording</a>, ` : ""}${f(c.start, { weekday: "short", day: "numeric", month: "short" })}, ${time(c.start)}</span></li>`).join("")}</ul></div>`;
      const notes = d.notes ? `<a class="btn btn-ghost" href="${esc(d.notes)}" target="_blank" rel="noopener">Session notes</a>` : "";
      if (d.state === "open") {
        j.innerHTML = `<p>${now < s.start ? "The room is open. We start at " + time(s.start) + "." : "The session is on now."}</p><div class="ls-links"><button type="button" class="btn btn-primary" id="ls-go">Join on ${esc(s.platform)}</button>${notes}</div><small id="ls-say">Please keep this page to yourself. Each registration is for one person.</small>`;
        $("ls-go").onclick = join;
      } else if (d.state === "early") {
        j.innerHTML = `<p>${countdown(s.start - now)}</p><div class="ls-links"><a class="btn btn-primary" href="${esc(gcal())}" target="_blank" rel="noopener">Add to Google Calendar</a><button type="button" class="btn btn-ghost" id="ls-ics">Other calendars</button>${notes}</div><small>The Join button appears here at ${time(d.opensAt)} IST, 15 minutes before the start. Bookmark this page or use the link in your email.</small>`;
        $("ls-ics").onclick = ics;
      } else if (d.state === "nolink") j.innerHTML = `<p>The room is being set up. The Join button will appear here shortly.</p>`;
      else if (d.state === "waiting") j.innerHTML = `<p>The next class date will appear here soon.</p>${notes ? `<div class="ls-links">${notes}</div>` : ""}<small>We will also email you before the class. Keep this link, because it works for the whole batch.</small>`;
      else if (d.state === "cancelled") j.innerHTML = `<p>This session has been cancelled. We are sorry for the change of plan.</p><a class="btn btn-primary" href="academy">See other sessions</a>`;
      else j.innerHTML = `<p>${d.recording ? "This session is over. The recording is ready." : "This session is over. Thank you for joining."}</p><div class="ls-links">${d.recording ? `<a class="btn btn-primary" href="${esc(d.recording)}" target="_blank" rel="noopener">Watch the recording</a>` : ""}${notes}<a class="btn btn-ghost" href="academy">See other sessions</a></div>`;
      const wait = d.state === "early" ? Math.min(60000, Math.max(1000, d.opensAt - now + 500)) : d.state === "nolink" ? 20000 : d.state === "waiting" ? 300000 : d.batch && d.state === "open" ? Math.max(60000, s.end - now + 31 * 60000) : 0;
      if (wait) timer = setTimeout(async () => {
        // ask the server again only close to the opening time; until then just update the countdown
        if (d.state !== "early" || d.opensAt - (Date.now() + skew) < 60000) { const x = await get(); if (x.ok) d = x; }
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
  if ($("overview")) listPage();

  function countdown(ms) {
    const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), n = (x, w) => `${x} ${w}${x === 1 ? "" : "s"}`;
    return "Starts in " + (d ? n(d, "day") + (h ? " and " + n(h, "hour") : "") : h ? n(h, "hour") + (m % 60 ? " and " + n(m % 60, "minute") : "") : n(m, "minute")) + ".";
  }
})();
