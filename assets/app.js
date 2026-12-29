// Remove any service worker left over from the old site, so browsers stop showing saved copies.
if ("serviceWorker" in navigator) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
// Renders the site from site.config.js and fills live numbers from /api/performance.
// You normally don't need to edit this file — change text in site.config.js.
(function () {
  // An old saved copy of the home page does not know about the chart files: fetch the current page once.
  if (document.getElementById("performance") && !window.ProptionRecord) {
    const u = new URL(location.href);
    if (!u.searchParams.has("v")) { u.searchParams.set("v", "2"); location.replace(u); return; }
  }
  const S = window.SITE;
  if (S.theme === "dark") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", S.theme || "light");
  const LOGO = S.theme === "dark" ? "assets/logo-dark.svg" : "assets/logo-light.svg";
  { const fav = document.querySelector('link[rel="icon"]'); if (fav) fav.href = (document.body.dataset.base || "") + LOGO; }
  const BASE = document.body.dataset.base || "";          // "../" on legal pages
  const isHome = !!document.getElementById("hero");   // only the home page has the hero
  const SECTIONS = ["hero", "strip", "explore", "performance", "strategies", "academy", "cta"];
  const $ = (id) => document.getElementById(id);
  const link = (h) => (/^(https?:|mailto:|tel:)/.test(h) ? h : h.startsWith("#") ? (isHome ? h : (BASE || "./") + h) : BASE + h);
  const ext = (h) => (/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : "");
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  const I = {
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    trend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M10 8.5l5 3.5-5 3.5z"/></svg>',
    bars: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h16M7 16V9M12 16V5M17 16v-4"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 010 7M18.5 14.8c1.7.9 2.7 2.7 3 5.2"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h6a3 3 0 013 3v12a2 2 0 00-2-2H3zM21 5h-6a3 3 0 00-3 3v12a2 2 0 012-2h7z"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/></svg>',
    menu: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  };
  const btn = (href, label, cls = "btn-primary") => `<a class="btn ${cls}" href="${esc(link(href))}"${ext(href)}>${esc(label)} ${I.arrow}</a>`;
  const feats = (list) => `<div class="feats">${list.map((f) => `<span>${I[f.icon] || I.shield}${f.strong ? `<strong>${esc(f.strong)}</strong>` : ""} ${esc(f.text)}</span>`).join("")}</div>`;

  // ─── Header ──────────────────────────────────────────────────────────────
  $("nav").innerHTML = `<div class="container nav-in">
      <a class="brand" href="${isHome ? "#hero" : BASE || "./"}"><img src="${BASE}${LOGO}" alt="">${esc(S.brand.name)}</a>
      <nav class="nav-links" id="navlinks">${S.nav.map((n) => `<a href="${esc(link(n.href))}">${esc(n.label)}</a>`).join("")}</nav>
      <div style="display:flex;gap:10px;align-items:center">
        ${btn(S.links.bookCall, "Book a Call", "btn-primary btn-sm")}
        <button class="menu-btn" aria-label="Menu" id="menubtn">${I.menu}</button>
      </div></div>`;
  $("menubtn").onclick = () => $("navlinks").classList.toggle("open");
  $("navlinks").addEventListener("click", () => $("navlinks").classList.remove("open"));

  // ─── Footer ──────────────────────────────────────────────────────────────
  const col = (title, items) => `<div><h5>${title}</h5><ul>${items.map(([t, h]) => `<li><a href="${esc(link(h))}">${esc(t)}</a></li>`).join("")}</ul></div>`;
  const c = S.contact, F = S.footer;
  $("footer").innerHTML = `<div class="container">
    <div class="f-grid">
      <div class="f-about">
        <a class="brand" href="${isHome ? "#hero" : BASE || "./"}"><img src="${BASE}${LOGO}" alt="">${esc(S.brand.name)}</a>
        <p>${esc(S.brand.tagline)}</p>
        <div class="f-contact">
          <div>${I.pin}<span>${esc(c.address)}</span></div>
          <div>${I.mail}<a href="mailto:${esc(c.email)}">${esc(c.email)}</a></div>
          <div>${I.phone}<a href="tel:${esc(c.phone.replace(/\s/g, ""))}">${esc(c.phone)}</a></div>
        </div>
      </div>
      ${col("Company", F.company)}${col("Disclosures", F.disclosures)}${col("Legal", F.legal)}
    </div>
    <div class="f-legal">
      <div><strong>Investor Grievance:</strong> In case of any grievance, please write to <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>. For research-related grievances pertaining to the SEBI Registered Research Analyst, you may also escalate to SEBI via the SCORES portal at <a href="https://scores.sebi.gov.in" target="_blank" rel="noopener">scores.sebi.gov.in</a> or use the Online Dispute Resolution (ODR) portal at <a href="https://smartodr.in" target="_blank" rel="noopener">smartodr.in</a>.</div>
      <div class="reg-box"><div class="h">Regulatory Disclosure</div>${F.regulatory} <a href="${esc(link("legal/sebi-disclosure.html"))}">Read the full regulatory disclosure →</a></div>
      <div><strong>Standard Disclaimer:</strong> ${esc(F.standardDisclaimer)}</div>
      <div class="f-bottom"><span>© ${new Date().getFullYear()} ${esc(S.brand.name)}. All rights reserved.</span><span>Made in India 🇮🇳</span></div>
    </div></div>`;

  // ─── "Download brochure (PDF)" buttons ───────────────────────────────────
  // assets/brochure.js builds the PDF on each click from the latest numbers. It loads only when needed.
  const DL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>';
  window.ProptionBrochureButton = `<div class="bro"><button type="button" class="btn btn-primary" data-brochure>${DL}<span>Download brochure (PDF)</span></button><small role="status">About us, research and performance, with the latest figures.</small></div>`;
  document.querySelectorAll("[data-brochure-slot]").forEach((el) => { el.innerHTML = window.ProptionBrochureButton; });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-brochure]"); if (!b || b.disabled) return;
    const label = b.querySelector("span"), note = b.parentElement.querySelector("small"), say = (m) => { note.textContent = m; };
    b.disabled = true; label.textContent = "Preparing your brochure…"; say("Collecting the latest figures. This takes a few seconds.");
    try {
      if (!window.ProptionBrochure) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = `${BASE}assets/brochure.js?v=8`; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      await window.ProptionBrochure.download();
      say("Your brochure has been downloaded. Download it again any time for the latest figures.");
    } catch (err) { console.error("[site] brochure:", err); say("The brochure could not be created just now. Please check your connection and try again."); }
    label.textContent = "Download brochure (PDF)"; b.disabled = false;
  });

  // ─── Legal pages: a menu of all the policies beside the text ─────────────
  const doc = document.querySelector("main.doc");
  if (doc) {
    const here = location.pathname.split("/").pop().replace(/\.html$/, "");
    const group = (t, list) => `<strong>${t}</strong>${list.map(([t, h]) => `<a href="${esc(link(h))}"${h.split("/").pop().replace(/\.html$/, "") === here ? ' aria-current="page"' : ""}>${esc(t)}</a>`).join("")}`;
    const text = document.createElement("div"); text.className = "doc-text"; text.append(...doc.childNodes);
    const menu = document.createElement("nav"); menu.className = "doc-menu"; menu.setAttribute("aria-label", "Policies and disclosures");
    menu.innerHTML = group("Disclosures", F.disclosures) + group("Legal", F.legal) + group("Help", F.company.filter(([, h]) => /contact/.test(h)));
    doc.append(menu, text); doc.classList.add("doc-split");
  }

  if (!SECTIONS.some((id) => document.getElementById(id))) return; // legal pages stop here
  const hashOpeners = {};

  // Each section is drawn separately, so a typo in one part of site.config.js
  // can't stop the rest of the page (or the live numbers) from loading.
  const safe = (name, fn, id) => { if (id && !$(id)) return; try { fn(); } catch (e) { console.error(`[site] "${name}" section failed:`, e); } };

  // ─── Hero ────────────────────────────────────────────────────────────────
  safe("Hero", () => {
  const H = S.hero;
  $("hero").innerHTML = `
    <div>
      <h1><span>${esc(H.line1)}</span><span class="g">${esc(H.line2)}</span><span>${esc(H.line3)}</span><span class="o">${esc(H.line4)}</span></h1>
      <p class="lead">${esc(H.text)}</p>
      <div class="hero-ctas">${btn("strategies", H.primaryCta)}<a class="btn btn-ghost" href="${esc(S.links.watchDemo)}"${ext(S.links.watchDemo)}>${I.play}${esc(H.secondaryCta)}</a></div>
    </div>
    <div class="hero-art">${H.visual ? `<div id="viz-hero"></div>` : `<div class="screen">${candleArt()}</div>`}
      <div class="hero-stats">
        <div><div class="v" data-k="returnPct">—</div><div class="l" data-k="yearRet">Net return</div></div>
        <div><div class="v" data-k="maxDD">—</div><div class="l">Max drawdown</div></div>
        <div><div class="v" data-k="tradingDays">—</div><div class="l">Trading days</div></div>
      </div>
    ${H.founder ? `<a class="founder" href="about"><img src="${esc(H.founder.photo)}" alt="${esc(H.founder.name)}" width="48" height="48"><span><strong>${esc(H.founder.name)}</strong><small>${esc(H.founder.line)}</small></span></a>` : ""}</div>`;
  if (H.visual) window.ProptionVisuals.mount($("viz-hero"), H.visual);
  }, "hero");

  safe("Strip", () => {
  $("strip").innerHTML = `<div class="container strip-in">
    <div><div class="k-label" data-k="yearRetUp">Net Return</div><div class="k-val" data-k="returnPct">—</div><div class="k-sub" data-k="returnNote">since 1 Jan · after charges</div></div>
    <div><div class="k-label">Net PnL</div><div class="k-val" data-k="netPnl">—</div><div class="k-sub" data-k="capitalNote">&nbsp;</div></div>
    <div><div class="k-label">Sharpe Ratio</div><div class="k-val white" data-k="sharpe">—</div><div class="k-sub">risk-adjusted</div></div>
    <div><div class="k-label">Win Rate</div><div class="k-val" data-k="winRate">—</div><div class="k-sub" data-k="rrNote">&nbsp;</div></div>
  </div>`;
  }, "strip");

  // ─── Performance ─────────────────────────────────────────────────────────
  safe("Performance", () => {
  const P = S.performance;
  $("performance").innerHTML = `
    <div class="blk b-blue"><div class="sec-head page"><div><h2>${esc(P.titleA)} <span class="g">${esc(P.titleB)}</span></h2>
    ${window.ProptionBrochureButton}</div>
    <p class="sub">${esc(P.text)}</p></div>
    <div class="tiles">
      ${[["Net PnL", "netPnl"], ["% Return", "returnPct"], ["Sharpe", "sharpe"], ["Win Rate", "winRate"], ["Avg RR", "avgRR"], ["Max DD", "maxDD"], ["Avg Profit", "avgProfit"], ["Avg Capital", "avgCapital"]]
        .map(([l, k]) => `<div class="tile"><div class="k-label">${l}</div><div class="tv" data-k="${k}">—</div></div>`).join("")}
    </div>
    <div class="live-note"><i class="live-dot"></i><span id="updated">Updated from our trading records</span></div></div>
    ${window.ProptionRecord ? window.ProptionRecord.html(`<a class="badge" id="verified-link" href="${esc(S.links.performanceLink || "#")}" target="_blank" rel="noopener">${I.chart}${esc(S.links.performanceLabel || "View Performance")}</a>`) : ""}`;
  }, "performance");

  // ─── Quant Strategies ─────────────────────────────────────────────────────────────────
  safe("Quant Strategies", () => {
  const M = S.strategy, SH = S.strategiesHero, V0 = S.stocksV4;
  if ($("strat-hero") && SH) $("strat-hero").innerHTML = `
    <div>
      <h1><span>${esc(SH.line1)}</span><span class="g">${esc(SH.line2)}</span><span>${esc(SH.line3)}</span><span class="o">${esc(SH.line4)}</span></h1>
      <p class="lead">${esc(SH.text)}</p>
      <div class="hero-ctas"><a class="btn btn-primary" href="#sqs">${esc(M.name)} ${I.arrow}</a>${V0 ? `<a class="btn btn-ghost" href="#v4">${esc(V0.name)}</a>` : ""}</div>
    </div>
    <div class="hero-art">
      <div class="sh-list">
        <a class="sh-item" href="#sqs"><span class="sh-n">01</span><span><strong>${esc(M.name)}</strong><small>NIFTY 50 and SENSEX index options, hedged, with entries spread from 9:20 AM to 2:45 PM.</small><span class="sh-tags"><i>Index options</i><i>Hedged</i><i>Min. ${esc(M.minCapital)}</i></span></span>${I.arrow}</a>
        ${V0 ? `<a class="sh-item" href="#v4"><span class="sh-n">02</span><span><strong>${esc(V0.name)}</strong><small>NSE stocks, buy or sell, up to 12 entries a day from 9:20 AM to 2:30 PM.</small><span class="sh-tags"><i>NSE stocks</i><i>Fixed risk per entry</i><i>Out by 3:20 PM</i></span></span>${I.arrow}</a>` : ""}
      </div>
      <div class="hero-stats">${SH.stats.map(([v, l]) => `<div><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join("")}</div>
    </div>`;
  $("strategies").innerHTML = `
    <div class="blk b-white" id="sqs">${M.eyebrow ? `<div class="sh-eyebrow">${esc(M.eyebrow)}</div>` : ""}<div class="product even">
      <div><h3>${esc(M.name)}</h3><p>${esc(M.text)}</p>${feats(M.features)}
        ${(M.how || []).length ? `<dl class="how">${M.how.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}</div>
      <div class="side">
        <div class="k-label" data-k="sideLabel">Net return</div>
        <div class="big" data-k="returnPct">—</div>
        <div class="note" data-k="sideNote">Live account · after charges</div>
        <div class="kv"><span>Min. Capital</span><span>${esc(M.minCapital)}</span></div>
        <div class="kv"><span>Avg. Capital (live)</span><span class="mono" data-k="avgCapital">—</span></div>
        <div class="kv"><span>Win Rate</span><span class="mono" data-k="winRate">—</span></div>
        <div class="kv"><span>Sharpe</span><span class="mono" data-k="sharpe">—</span></div>
        <div class="kv"><span>Max DD</span><span class="mono" data-k="maxDD">—</span></div>
        <a class="btn btn-primary btn-block" href="${esc(S.links.bookCall)}"${ext(S.links.bookCall)}>${esc(M.cta)} ${I.arrow}</a>
      </div>
    </div></div>
    ${S.stocksV4 ? (() => { const V = S.stocksV4; return `
    <div class="blk b-blue" id="v4">${V.eyebrow ? `<div class="sh-eyebrow">${esc(V.eyebrow)}</div>` : ""}<div class="product even">
      <div><h3>${esc(V.name)}</h3><p>${esc(V.text)}</p>${feats(V.features)}
        <dl class="how">${V.how.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl></div>
      <div class="side">
        <div class="k-label">${esc(V.sideLabel)}</div>
        <div class="big v4-hide" aria-hidden="true">₹•,••,•••</div>
        <div class="note">${esc(V.sideNote)}</div>
        ${V.facts.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join("")}
        ${V.hidden.map((k) => `<div class="kv"><span>${esc(k)}</span><span class="mono v4-hide" aria-hidden="true">••.••</span></div>`).join("")}
        <button type="button" class="btn btn-primary btn-block" data-v4-open>${esc(V.cta)} ${I.arrow}</button>
        <a class="v4-more" href="${esc(link(V.more))}">How the system works</a>
      </div>
    </div></div>`; })() : ""}`;
  }, "strategies");

  // ─── Academy ─────────────────────────────────────────────────────────────
  safe("Academy", () => {
  const A = S.academy;
  // One tab per section; assets/learn.js switches between them and fills in the live sessions.
  const L = S.learn, tabs = [["overview", A.overviewTitle], ["webinars", L.webinars.title], ["classes", L.classes.title], ["courses", A.recordedTitle]];
  $("academy").innerHTML = `
    <div class="ac-bar"><nav aria-label="Academy sections">${tabs.map(([id, t]) => `<a href="#${id}" data-tab="${id}">${esc(t)}</a>`).join("")}</nav></div>
    <div class="ac-view" id="overview">
    <div class="${A.visual ? "acad-head" : ""}">
      <div>
        <h2>${esc(A.titleA)} <span class="o">${esc(A.titleB)}</span></h2>
        <p class="sub">${esc(A.overviewText)}</p>
        <h3 class="ac-topics-h">${esc(A.topicsTitle)}</h3>
        <ol class="ac-topics">${A.curriculum.modules.map((m, i) => `<li><span aria-hidden="true">${i + 1}</span>${esc(m.title.replace(/-/g, "\u2011"))}</li>`).join("")}</ol>
        <div class="ls-go"><a class="btn btn-primary" href="#webinars">${esc(A.overviewCta)}</a><a class="btn btn-ghost" href="#classes">${esc(A.overviewCta2)}</a></div>
      </div>
      ${A.visual ? `<figure class="ac-viz"><div id="viz-acad"></div><figcaption>${esc(A.visualCaption || "")}</figcaption></figure>` : ""}
    </div>
    <h3 class="ac-pick">${esc(A.pickTitle)}</h3><div class="ls-cards ac-paths" id="ac-paths"></div>
    </div>
    <div class="ac-view" id="webinars" hidden></div>
    <div class="ac-view" id="classes" hidden></div>
    <div class="ac-view" id="courses" hidden><h2>${esc(A.recordedTitle)}</h2>
    <article class="ls-feat ls-web"><div class="ls-left" id="ac-pic"></div>
      <div class="ls-info"><p class="ls-when"><span>Recorded course</span>${esc(A.tag)}</p>
        <h3>${esc(A.name)}</h3><p class="ls-sum">${esc(A.text)}</p>
        <ul class="ls-tags">${A.features.map((x) => `<li>${esc((x.strong + " " + x.text).trim())}</li>`).join("")}</ul>
        <dl class="ac-facts">${A.details.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${A.fee ? `<p class="ls-fee"><b>${esc(A.fee)}</b> ${esc(A.feeNote || "")}</p>` : ""}
        <div class="ls-go"><a class="btn btn-ghost" id="curr-btn" href="${esc(link(S.links.curriculum))}"${ext(S.links.curriculum)}>${esc(A.cta)}</a>${A.curriculum && A.curriculum.enrollLink ? `<a class="btn btn-primary" href="${esc(A.curriculum.enrollLink)}" target="_blank" rel="noopener">${esc(A.curriculum.enrollLabel)} ${I.arrow}</a>` : ""}</div></div>
      <div id="ac-who"></div></article></div>
    <div class="ls-note"><strong>Please note</strong><p>${esc(L.note)}</p></div>`;
  if (A.mentor) {
    const MT = A.mentor;
    $("overview").insertAdjacentHTML("beforeend", `<div class="mentor card">
      <img src="${esc(MT.photo)}" alt="${esc(MT.name.replace(/^Learn directly from /, ""))}" loading="lazy" width="1100" height="771">
      <div class="mentor-body">
        <span class="chip">${esc(MT.label)}</span>
        <h3>${esc(MT.name)}</h3>
        <p>${esc(MT.text)}</p>
        <ul class="ticks">${MT.points.map((x) => `<li>${I.shield}<span>${esc(x)}</span></li>`).join("")}</ul>
        <a class="btn btn-ghost btn-sm" href="about">${esc(MT.cta)} ${I.arrow}</a>
      </div></div>`);
  }
  if (A.visual) window.ProptionVisuals.mount($("viz-acad"), A.visual);
  // Curriculum pop-up
  const CU = A.curriculum;
  if (CU) {
    const dlg = document.createElement("dialog");
    dlg.className = "modal"; dlg.id = "curriculum";
    dlg.innerHTML = `<div class="modal-in">
      <button class="modal-x" aria-label="Close">✕</button>
      <h3>${esc(CU.title)}</h3><div class="modal-sub">${esc(CU.subtitle)}</div>
      <div class="facts cu-rec">${CU.facts.map(([k, v]) => `<div><div class="k-label">${esc(k)}</div><div class="fv">${esc(v)}</div></div>`).join("")}</div>
      <p class="cu-live" hidden>${esc(CU.liveNote)}</p>
      <h4 class="cu-rec">What you'll get</h4>
      <ul class="ticks cu-rec">${CU.benefits.map((b) => `<li>${I.shield}<span>${esc(b)}</span></li>`).join("")}</ul>
      <h4>Curriculum</h4>
      <div class="mods">${CU.modules.map((m, i) => `<details${i === 0 ? " open" : ""}><summary><span class="mn">Module ${i + 1}</span>${esc(m.title)}</summary>
        <ol>${m.topics.map((t) => `<li>${esc(t)}</li>`).join("")}</ol></details>`).join("")}</div>
      <p class="modal-note">${esc(CU.note)}</p>
      <a class="btn btn-primary btn-block" href="${esc(CU.enrollLink)}" target="_blank" rel="noopener">${esc(CU.enrollLabel)} ${I.arrow}</a>
    </div>`;
    document.body.appendChild(dlg);
    // Opened from a paid live session, the last button is about that session instead of the recorded course.
    const last = dlg.querySelector(".modal-in > .btn"), lastHtml = last.innerHTML;
    window.ProptionCurriculum = (s) => {
      dlg.querySelectorAll(".cu-rec").forEach((x) => { x.style.display = s ? "none" : ""; });
      dlg.querySelector(".cu-live").hidden = !s; dlg.querySelector("h3").textContent = s ? s.title : CU.title;
      dlg.querySelector(".modal-sub").textContent = s ? s.note : CU.subtitle;
      last.href = s ? s.href : CU.enrollLink; last.innerHTML = s ? `${esc(s.label)} ${I.arrow}` : lastHtml;
      last.onclick = s && s.act ? (e) => { e.preventDefault(); dlg.close(); s.act(); } : null;
      dlg.showModal(); document.body.style.overflow = "hidden"; dlg.querySelector(".modal-in").scrollTop = 0;
    };
    const open = () => window.ProptionCurriculum();
    const close = () => dlg.close();
    dlg.addEventListener("close", () => { document.body.style.overflow = ""; if (location.hash === "#curriculum") history.replaceState(null, "", location.pathname); });
    dlg.querySelector(".modal-x").onclick = close;
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });   // click outside closes
    if (S.links.curriculum === "#curriculum") $("curr-btn").addEventListener("click", (e) => { e.preventDefault(); open(); });
    hashOpeners["#curriculum"] = open;                                          // shareable link
  }
  }, "academy");

  // About Us is its own page now; old "#about" links still work.
  hashOpeners["#about"] = () => { location.href = "about"; };
  // Performance, Quant Strategies and Academy have their own pages; old "#…" links still work.
  [["#performance", "performance"], ["#strategies", "strategies"], ["#academy", "academy"], ["#curriculum", "academy#curriculum"]].forEach(([h, url]) => {
    const id = h === "#curriculum" ? "academy" : h.slice(1);
    if (!$(id)) hashOpeners[h] = () => { location.href = url; };
  });

  // ─── Explore (home page): one card per page ──────────────────────────────
  safe("Explore", () => {
  const cards = S.explore || [
    { icon: "chart", title: "Performance", text: "Every trading day since 1 January, after charges: growth, drawdown, month by month and year by year.", href: "performance", cta: "See performance" },
    { icon: "trend", title: "Quant Strategies", text: "Our systematic index-options strategy: how it trades, the capital it needs and its live numbers.", href: "strategies", cta: "View strategies" },
    { icon: "bars", title: "Research", text: "The pricing model behind each trade, position sizing and the risk limits we work to.", href: "research", cta: "Read the research" },
    { icon: "book", title: "Academy", text: "Live webinars and classes, and a recorded course, on the statistics behind options trading.", href: "academy", cta: "Explore the Academy" },
  ];
  $("explore").innerHTML = `<div class="explore-grid">${cards.map((c) => `<a class="card explore-card" href="${esc(link(c.href))}">
      <span class="ex-ic">${I[c.icon] || I.chart}</span><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p><span class="ex-cta">${esc(c.cta)} ${I.arrow}</span></a>`).join("")}</div>`;
  }, "explore");

  // ─── CTA ─────────────────────────────────────────────────────────────────
  safe("CTA", () => {
  const C = S.cta;
  $("cta").innerHTML = `<div class="cta-panel">
    <h2>${esc(C.titleA)}<br><span class="g">${esc(C.titleB)}</span><br>${esc(C.titleC)}</h2>
    <p>${esc(C.text)}</p>${btn(S.links.bookCall, C.button)}</div>`;
  }, "cta");

  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const fn = hashOpeners[a.getAttribute("href")];
    if (fn) { e.preventDefault(); $("navlinks").classList.remove("open"); fn(); }
  });
  if (hashOpeners[location.hash]) hashOpeners[location.hash]();

  // ─── Live data ───────────────────────────────────────────────────────────
  // Tries up to three times. If the server sent its backup copy, fetch once more for the latest.
  function load(tries, again) {
    fetch("/api/performance").then((r) => r.json()).then((d) => {
      if (!d || !d.ok) throw new Error((d && d.error) || "no data");
      fill(d);
      if (d.stale && !again) setTimeout(() => load(1, true), 6000);
    }).catch((e) => {
      console.error("[site] performance:", e);
      if (tries > 1) setTimeout(() => load(tries - 1, again), 2000);
      else if (!again && window.ProptionRecord && $("performance")) window.ProptionRecord.fail();
    });
  }
  if (document.querySelector("[data-k]")) load(3, false);

  function fill(d) {
    if (!d || !d.ok) { if (window.ProptionRecord && $("performance")) window.ProptionRecord.fail(); return; }
    const s = d.stats;
    const pct = (v) => (v == null ? "—" : `${Number(v).toFixed(2)}%`);
    const signed = (v) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}%`);
    const yr = (d.period && d.period.from ? d.period.from.slice(0, 4) : String(new Date().getFullYear()));
    const vals = {
      returnPct: pct(s.returnPct), returnPctSigned: signed(s.returnPct),
      netPnl: inr(s.netPnl), sharpe: s.sharpe == null ? "—" : Number(s.sharpe).toFixed(2),
      winRate: s.winRate == null ? "—" : `${Number(s.winRate).toFixed(1)}%`,
      avgRR: s.avgRR == null ? "—" : Number(s.avgRR).toFixed(2),
      maxDD: pct(s.maxDD), avgProfit: inrFull(s.avgProfit),
      avgCapital: inr(s.avgCapital),
      returnNote: s.avgCapital ? `on avg capital ${inr(s.avgCapital)} · after charges` : "since 1 Jan · after charges",
      niftySigned: signed(s.niftyReturn), alphaSigned: signed(s.alpha),
      capitalNote: s.tradingDays ? `net of charges · ${s.tradingDays} trading days` : "net of charges",
      rrNote: s.avgRR == null ? "" : `avg RR ${Number(s.avgRR).toFixed(2)}`,
      tradingDays: s.tradingDays ? String(s.tradingDays) : "—",
      yearRet: `${yr} net return`, yearRetUp: `${yr} Net Return`, sideLabel: `Net return in ${yr}`,
      sideNote: s.tradingDays ? `Live account · ${s.tradingDays} trading days · after charges` : "Live account · after charges",
    };
    // green for gains / good, red for losses; capital and day counts stay neutral
    const tone = {
      returnPct: s.returnPct, returnPctSigned: s.returnPct, netPnl: s.netPnl, niftySigned: s.niftyReturn, alphaSigned: s.alpha,
      sharpe: s.sharpe, winRate: s.winRate == null ? null : s.winRate - 50, avgRR: s.avgRR == null ? null : s.avgRR - 1,
      avgProfit: 1, maxDD: s.maxDD == null ? null : -1,
    };
    const isValue = (el) => el.matches(".k-val, .v, .tv, .big, .mono");
    document.querySelectorAll("[data-k]").forEach((el) => {
      const k = el.dataset.k; if (!(k in vals)) return;
      el.textContent = vals[k];
      if (!isValue(el)) return;
      const t = tone[k];
      el.classList.toggle("is-pos", t != null && t >= 0 && k in tone);
      el.classList.toggle("is-neg", t != null && t < 0);
    });
    const vl = $("verified-link");
    const vu = S.links.performanceLink || d.verifiedUrl; if (vl) { if (vu) vl.href = vu; else vl.removeAttribute("href"); }
    if ($("updated")) $("updated").textContent = `Updated from our trading records · Last updated ${new Date(d.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}`;
    if (window.ProptionRecord && $("performance")) window.ProptionRecord.fill(d);
    if (window.ProptionVisuals) window.ProptionVisuals.setData(d);
  }

  // ₹13.29 L / ₹1.20 Cr style
  function inr(v) {
    if (v == null || isNaN(v)) return "—";
    const a = Math.abs(v), sg = v < 0 ? "-" : "";
    if (a >= 1e7) return `${sg}₹${(a / 1e7).toFixed(2)} Cr`;
    if (a >= 1e5) return `${sg}₹${(a / 1e5).toFixed(2)} L`;
    return `${sg}₹${Math.round(a).toLocaleString("en-IN")}`;
  }
  function inrFull(v) { return v == null ? "—" : `₹${Math.round(v).toLocaleString("en-IN")}`; }


  // Decorative candlestick screen for the hero (generated, no image files)
  function candleArt() {
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const W = 640, H = 440, n = 64; let v = 300, out = "", vol = "";
    for (let i = 0; i < 8; i++) out += `<line x1="0" x2="${W}" y1="${40 + i * 48}" y2="${40 + i * 48}" stroke="#1d3a33" stroke-width="1"/>`;
    for (let i = 0; i < 14; i++) out += `<line y1="0" y2="${H}" x1="${i * 48}" x2="${i * 48}" stroke="#14302a" stroke-width="1"/>`;
    for (let i = 0; i < n; i++) {
      const drift = i < 20 ? 0.6 : i < 44 ? -1.6 : -1.1;
      const o = v, c = v + (rnd() - 0.5) * 34 + drift * 4; const hi = Math.min(o, c) - rnd() * 14, lo = Math.max(o, c) + rnd() * 14;
      const x = 14 + i * 9.6, up = c < o, col = up ? "#19e28f" : "#f39a2b";
      out += `<line x1="${x}" x2="${x}" y1="${hi}" y2="${lo}" stroke="${col}" stroke-width="1.4"/><rect x="${x - 3}" y="${Math.min(o, c)}" width="6" height="${Math.max(2, Math.abs(c - o))}" fill="${col}" rx="1"/>`;
      const vh = 12 + rnd() * 40; vol += `<rect x="${x - 3}" y="${H - vh}" width="6" height="${vh}" fill="${up ? "#12b874" : "#0f8f5d"}" opacity=".7"/>`;
      v = Math.max(80, Math.min(330, c));
    }
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><rect width="${W}" height="${H}" fill="#08100e"/>${out}
      <path d="M0 ${H - 70} C 200 ${H - 64}, 420 ${H - 92}, ${W} ${H - 100}" stroke="#f7a531" stroke-width="2.5" fill="none" opacity=".8"/>${vol}
      <rect width="${W}" height="${H}" fill="url(#vg)"/><defs><radialGradient id="vg" cx=".6" cy=".4" r=".9"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient></defs></svg>`;
  }
})();
