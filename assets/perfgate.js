// Statistical Quant System: performance is shown only after the visitor reads and accepts a disclosure.
// - [data-perf-open] buttons open the disclosure, then the full performance (tiles + charts) in a pop-up.
// - The brochure download (it contains the same figures) asks for the same disclosure first.
// Figures are fetched from /api/performance only after the visitor agrees.
(function () {
  const $ = (id) => document.getElementById(id);
  const S = window.SITE;
  const hasOpen = document.querySelector("[data-perf-open]"), hasBro = document.querySelector("[data-brochure], [data-brochure-slot]") || document.getElementById("sys-top");
  if (!hasOpen && !hasBro) return;

  document.body.insertAdjacentHTML("beforeend", `
  <dialog class="modal v4-consent" id="perf-consent" aria-labelledby="pc-title">
    <div class="modal-in">
      <button type="button" class="modal-x" data-close aria-label="Close">✕</button>
      <h3 id="pc-title">Before you continue</h3>
      <p class="modal-sub">Please read this disclosure before viewing the performance of the Statistical Quant System.</p>
      <div class="v4-notice">
        <p><b>Proption Fintech is not registered with SEBI</b> as an investment adviser or research analyst. Nothing here is investment advice, a research report or an offer, and nothing here recommends buying or selling any security.</p>
        <p>The figures are the results of <b>specific live trading accounts</b> traded by our team. They are after brokerage, exchange fees and other trading charges, and before income tax. Your own results would differ with capital, timing, charges and taxes.</p>
        <p><b>The performance data presented herein are not verified by Past Risk and Return Verification Agency (PaRRVA) or any other agency recognized by SEBI for this purpose.</b></p>
        <p>Past performance is not indicative of future results. Trading in options carries a high risk of loss, and option sellers can lose more than the premium they receive.</p>
        <p>You are viewing this information at your own request, for information and education only. Investments in the securities market are subject to market risks; read all related documents carefully.</p>
      </div>
      <label class="v4-agree"><input type="checkbox" id="pc-check"> I have read and understood this disclosure, and I am viewing the performance for information only.</label>
      <div class="v4-actions"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="button" class="btn btn-primary" id="pc-accept" disabled>I agree, show the performance</button></div>
    </div>
  </dialog>
  <dialog class="modal v4-results perf-results" id="perf-results" aria-labelledby="pr-title">
    <div class="modal-in">
      <button type="button" class="modal-x" data-close aria-label="Close">✕</button>
      <div id="perf-host"></div>
    </div>
  </dialog>`);

  const consent = $("perf-consent"), results = $("perf-results"), check = $("pc-check"), accept = $("pc-accept");
  const show = (d) => { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); };
  const hide = (d) => { if (d.close) d.close(); else d.removeAttribute("open"); };
  [consent, results].forEach((d) => {
    d.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => hide(d)));
    d.addEventListener("click", (e) => { if (e.target === d) hide(d); });
  });
  check.addEventListener("change", () => { accept.disabled = !check.checked; });

  let after = null;          // what to do once the visitor agrees
  function ask(then) { after = then; check.checked = false; accept.disabled = true; show(consent); }
  accept.addEventListener("click", () => { hide(consent); const f = after; after = null; if (f) f(); });

  // View performance
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-perf-open]"); if (!b) return;
    e.preventDefault(); ask(openPerformance);
  });

  // Brochure: same disclosure first (skipped while the performance pop-up is open, as it was just accepted)
  let pass = false;
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-brochure]"); if (!b || pass || results.open) return;
    e.preventDefault(); e.stopImmediatePropagation();
    ask(() => { pass = true; b.click(); pass = false; });
  }, true);

  let built = false;
  const YEARS = ["2026", "2027"], CUR = YEARS[YEARS.length - 1], first = YEARS[0];
  function openPerformance() {
    show(results);
    if (built) return;
    built = true;
    const P = S.performance;
    const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15l4-4 4 4 5-6"/></svg>';
    $("perf-host").innerHTML = `<div id="performance" class="perf-in">
      <div class="blk b-blue"><div class="sec-head page"><div><h2 id="pr-title">Statistical Quant System: <span class="g">performance</span></h2>
      ${window.ProptionBrochureButton || ""}</div>
      <p class="sub" id="perf-sub">${String(P.text).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))}</p></div>
      <div class="yr-tabs" role="tablist" aria-label="Year">${YEARS.map((y) => `<button type="button" role="tab" class="yr-tab" data-yr="${y}" aria-selected="${y === first}">${y === CUR ? `${y} so far` : y}</button>`).join("")}</div>
      <div class="tiles">
        ${[["Net PnL", "netPnl"], ["% Return", "returnPct"], ["Sharpe", "sharpe"], ["Win Rate", "winRate"], ["Avg RR", "avgRR"], ["Max DD", "maxDD"], ["Avg Profit", "avgProfit"], ["Avg Capital", "avgCapital"]]
          .map(([l, k]) => `<div class="tile"><div class="k-label">${l}</div><div class="tv" data-k="${k}">—</div></div>`).join("")}
      </div>
      <div class="live-note"><i class="live-dot"></i><span id="updated">Updated from our trading records</span></div></div>
      ${window.ProptionRecord ? window.ProptionRecord.html(`<a class="badge" id="verified-link" href="${S.links.performanceLink || "#"}" target="_blank" rel="noopener">${arrow}${S.links.performanceLabel || "View Performance"}</a>`) : ""}
    </div>`;
    $("perf-host").querySelectorAll(".yr-tab").forEach((b) => b.addEventListener("click", () => pick(b.dataset.yr)));
    pick(first);
  }

  // Year tabs: each year has its own tab in the sheet (see functions/api/performance.js → YEAR_GIDS)
  function pick(y) {
    window.ProptionPerfYear = y;
    $("perf-host").querySelectorAll(".yr-tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.yr === y)));
    const sub = $("perf-sub"); if (sub) sub.textContent = String(S.performance.text).replace(/\b20\d\d\b/, y);
    document.querySelectorAll("#perf-host [data-k]").forEach((el) => { el.textContent = "—"; el.classList.remove("is-pos", "is-neg"); });
    document.querySelectorAll("#perf-host .plot").forEach((el) => { el.innerHTML = '<div class="plot-empty">Loading the record…</div>'; });
    if (window.ProptionLoadPerformance) window.ProptionLoadPerformance();
  }
})();
