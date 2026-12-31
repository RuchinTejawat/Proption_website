// Intraday Stock System (V4): blurred preview -> regulatory notice -> record pop-up.
// The record is fetched from /api/v4 only after the visitor agrees, so it is never in the page source.
(function () {
  const DIALOGS = "<dialog class=\"modal v4-consent\" id=\"v4-consent\" aria-labelledby=\"v4c-title\">\n    <div class=\"modal-in\">\n      <button type=\"button\" class=\"modal-x\" data-close aria-label=\"Close\">\u2715</button>\n      <h3 id=\"v4c-title\">Before you continue</h3>\n      <p class=\"modal-sub\">Please read this regulatory notice.</p>\n      <div class=\"v4-notice\">\n        <p><b>Proption Fintech is not registered with SEBI</b> as an investment adviser or research analyst. Nothing on this page is investment advice, a research report or a recommendation to buy or sell any security.</p>\n        <p>The record you are about to see is of <b>simulated (paper) trades</b> taken by our scanner on live market prices. No real orders were placed. Results are before brokerage, taxes, slippage and other charges, which would lower them.</p>\n        <p><b>The performance data presented herein are not verified by Past Risk and Return Verification Agency (PaRRVA) or any other agency recognized by SEBI for this purpose.</b></p>\n        <p>The record covers a short period. Past results do not indicate or guarantee future results. Intraday trading in stocks, especially with leverage, can lose money quickly, and the loss can exceed the risk planned for a trade.</p>\n        <p>You are viewing this information at your own request, for education only. Investments in the securities market are subject to market risks; read all related documents carefully.</p>\n      </div>\n      <label class=\"v4-agree\"><input type=\"checkbox\" id=\"v4-check\"> I have read and understood this notice, and I am viewing the record for information only.</label>\n      <div class=\"v4-actions\"><button type=\"button\" class=\"btn btn-ghost\" data-close>Cancel</button><button type=\"button\" class=\"btn btn-primary\" id=\"v4-accept\" disabled>I agree, show the record</button></div>\n    </div>\n  </dialog>\n\n  <dialog class=\"modal v4-results\" id=\"v4-results\" aria-labelledby=\"v4r-title\">\n    <div class=\"modal-in\">\n      <button type=\"button\" class=\"modal-x\" data-close aria-label=\"Close\">\u2715</button>\n      <h3 id=\"v4r-title\">Intraday Stock System: record</h3>\n      <p class=\"modal-sub\" id=\"v4-period\">Loading\u2026</p>\n      <div id=\"v4-body\" class=\"v4-body\"></div>\n    </div>\n  </dialog>";
  const $ = (id) => document.getElementById(id);
  if (!document.querySelector("[data-v4-open]")) return;
  if (!$("v4-consent")) document.body.insertAdjacentHTML("beforeend", DIALOGS);
  const consent = $("v4-consent"), results = $("v4-results"), check = $("v4-check"), accept = $("v4-accept");
  const show = (d) => { if (d.showModal) d.showModal(); else d.setAttribute("open", ""); };
  const hide = (d) => { if (d.close) d.close(); else d.removeAttribute("open"); };
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => hide(b.closest("dialog"))));
  [consent, results].forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) hide(d); }));
  check.addEventListener("change", () => { accept.disabled = !check.checked; });
  document.addEventListener("click", (e) => { if (!e.target.closest || !e.target.closest("[data-v4-open]")) return; e.preventDefault(); check.checked = false; accept.disabled = true; show(consent); });
  accept.addEventListener("click", () => { hide(consent); showRecord(); });

  let data = null;
  async function showRecord() {
    show(results);
    if (data) return;
    try {
      const r = await fetch("/api/v4", { cache: "no-store", headers: { accept: "application/json" } });
      const j = await r.json();
      if (!j.ok) throw new Error();
      data = j; render(j);
    } catch (e) {
      $("v4-period").textContent = "";
      $("v4-body").innerHTML = '<p class="v4-err">The record could not be loaded just now. Please try again in a few minutes.</p>';
    }
  }

  const C = window.ProptionCharts;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const nice = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${MN[m - 1]} ${y}`; };
  const short = (iso) => { const [, m, d] = iso.split("-"); return `${+d} ${MN[m - 1]}`; };
  const inr = (v, sign) => `${v < 0 ? "−" : sign && v > 0 ? "+" : ""}₹${Math.abs(Math.round(v)).toLocaleString("en-IN")}`;
  const cls = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "");
  const pr = (v) => (Number.isFinite(v) ? v.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "–");

  function render(d) {
    $("v4-period").textContent = `${nice(d.from)} to ${nice(d.to)} · ${d.tradingDays} trading days · ${d.trades} entries · ${inr(d.riskPerTrade)} risk per entry · simulated, before charges · updated after 3:30 PM each trading day`;
    const R = d.riskPerTrade;
    const kpi = (v, label, sub, c = "") => `<div><b class="${c}">${v}</b><span>${label}</span>${sub ? `<em>${sub}</em>` : ""}</div>`;
    const months = d.months.map((m) => { const [y, mo] = m.month.split("-"); return `<tr><th>${MN[mo - 1]} ${y}</th><td class="n">${m.days}</td><td class="n">${m.up}</td><td class="n ${cls(m.pnl)}">${inr(m.pnl, 1)}</td><td class="n ${cls(m.pnl)}">${(m.pnl / R).toFixed(1)}</td></tr>`; }).join("");
    const exits = Object.entries(d.exits).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><th>${esc(k)}</th><td class="n">${v}</td><td class="n">${(v / d.trades * 100).toFixed(1)}%</td></tr>`).join("");
    $("v4-body").innerHTML = `
      <div class="v4-kpis">
        ${kpi(inr(d.total, 1), "Net result", `${d.totalR > 0 ? "+" : ""}${d.totalR} times the risk per entry`, cls(d.total))}
        ${kpi(`${d.upDays} / ${d.downDays}`, "Up days / down days", `${(d.upDays / d.tradingDays * 100).toFixed(0)}% of days up`)}
        ${kpi(inr(d.maxDD), "Largest drop from a peak", `${d.maxDDR} times the risk per entry, ${short(d.ddFrom)} to ${short(d.ddTo)}`, "neg")}
        ${kpi(d.profitFactor.toFixed(2), "Profit factor", "Total gains ÷ total losses")}
        ${kpi(`${d.tradeWinPct}%`, "Entries that made money", `Average gain ${inr(d.avgWin)} · loss ${inr(Math.abs(d.avgLoss))}`)}
        ${kpi(inr(d.avgDay, 1), "Average day", `Best ${inr(d.bestDay, 1)} · worst ${inr(d.worstDay, 1)}`, cls(d.avgDay))}
        ${kpi(d.avgEntries, "Entries a day", `in ${d.avgStocks} different stocks on average`)}
        ${kpi(`${d.repeatDays} of ${d.tradingDays}`, "Days one stock took 3+ entries", `Up to ${d.maxRepeat} entries in one stock`)}
      </div>
      <h4>Running total</h4><div class="plot" id="v4-eq"></div>
      <h4>Result of each day</h4><div class="plot" id="v4-days"></div>
      <div class="v4-two">
        <div><h4>By month</h4><div class="tbl"><table><thead><tr><th>Month</th><th class="n">Days</th><th class="n">Up days</th><th class="n">Result</th><th class="n">× risk</th></tr></thead><tbody>${months}</tbody></table></div></div>
        <div><h4>How entries ended</h4><div class="tbl"><table><thead><tr><th>Exit</th><th class="n">Entries</th><th class="n">Share</th></tr></thead><tbody>${exits}</tbody></table></div></div>
      </div>
      <p class="fine">Simulated (paper) trades on live market prices; no real orders. Results are before brokerage, taxes and slippage. The performance data presented herein are not verified by Past Risk and Return Verification Agency (PaRRVA) or any other agency recognized by SEBI for this purpose. Proption Fintech is not registered with SEBI; this is not investment advice or a recommendation. Past results do not guarantee future results.</p>`;
    charts(d);
  }

  function charts(d) {
    if (!C) return;
    const days = d.days;
    C.plot("v4-eq", (w) => {
      const h = 240, l = 62, r = 12, t = 12, b = 26, iw = w - l - r, ih = h - t - b;
      const vals = [0, ...days.map((x) => x.cum)], lo = Math.min(...vals), hi = Math.max(...vals);
      const ticks = C.ticks(lo, hi, 4), y0 = Math.min(lo, ticks[0]), y1 = Math.max(hi, ticks[ticks.length - 1]);
      const X = (i) => l + (iw * i) / Math.max(1, days.length), Y = (v) => t + ih - ((v - y0) / (y1 - y0 || 1)) * ih;
      let s = ticks.map((v) => C.L(l, Y(v), w - r, Y(v)) + C.T(l - 8, Y(v) + 4, (v / 1e5).toFixed(1) + "L", "end")).join("");
      const pts = [[X(0), Y(0)], ...days.map((x, i) => [X(i + 1), Y(x.cum)])];
      s += `<path d="M${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join("L")}L${X(days.length).toFixed(1)},${Y(Math.max(y0, 0)).toFixed(1)}L${X(0).toFixed(1)},${Y(Math.max(y0, 0)).toFixed(1)}Z" fill="var(--c1-soft)" opacity=".6"/>`;
      s += `<path d="M${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join("L")}" fill="none" stroke="var(--c1)" stroke-width="2.2"/>`;
      s += days.map((x, i) => `<circle cx="${X(i + 1).toFixed(1)}" cy="${Y(x.cum).toFixed(1)}" r="6" fill="transparent" data-tip="${esc(`${nice(x.date)}\nRunning total ${inr(x.cum, 1)}`)}"/>`).join("");
      const step = Math.ceil(days.length / Math.max(2, Math.floor(iw / 90)));
      s += days.map((x, i) => (i % step === 0 ? C.T(X(i + 1), h - 8, short(x.date)) : "")).join("");
      return C.svg(0, h, s, "Running total of the record").replace('viewBox="0 0 0', `viewBox="0 0 ${w}`);
    });
    C.plot("v4-days", (w) => {
      const h = 200, l = 62, r = 12, t = 10, b = 26, iw = w - l - r, ih = h - t - b;
      const vals = days.map((x) => x.pnl), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
      const ticks = C.ticks(lo, hi, 4), y0 = Math.min(lo, ticks[0]), y1 = Math.max(hi, ticks[ticks.length - 1]);
      const Y = (v) => t + ih - ((v - y0) / (y1 - y0 || 1)) * ih, bw = iw / days.length;
      let s = ticks.map((v) => C.L(l, Y(v), w - r, Y(v)) + C.T(l - 8, Y(v) + 4, (v / 1e5).toFixed(1) + "L", "end")).join("");
      const tipOf = (x) => `${nice(x.date)}\nP&L ${inr(x.pnl, 1)}\n${x.entries} entries in ${x.stocks} stock${x.stocks > 1 ? "s" : ""}`;
      s += days.map((x, i) => C.bar(l + i * bw + bw * 0.15, bw * 0.7, Y(0), Y(x.pnl), x.pnl >= 0 ? "var(--c1)" : "var(--neg)", tipOf(x))).join("");
      // A full-height strip over each day, so even a small bar is easy to hover or tap
      s += days.map((x, i) => `<rect class="hov" x="${(l + i * bw).toFixed(1)}" y="${t}" width="${bw.toFixed(1)}" height="${ih}" fill="transparent" data-tip="${esc(tipOf(x))}"/>`).join("");
      const step = Math.ceil(days.length / Math.max(2, Math.floor(iw / 90)));
      s += days.map((x, i) => (i % step === 0 ? C.T(l + i * bw + bw / 2, h - 8, short(x.date)) : "")).join("");
      return C.svg(0, h, s, "Result of each day").replace('viewBox="0 0 0', `viewBox="0 0 ${w}`);
    });
  }
})();
