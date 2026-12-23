// Draws the Methodology page (methodology.html): pricing lab, position and risk.
// Text, risk table and lab start values live in site.config.js → system. The live record is in record.js.
(function () {
  const Y = window.SITE.system;
  // An old saved copy of this page does not load the chart file: fetch the current page once.
  if (!window.ProptionCharts) {
    const u = new URL(location.href);
    if (!u.searchParams.has("v")) { u.searchParams.set("v", "2"); location.replace(u); }
    return;
  }
  const { $, esc, MN, minus, sg, num, lakh, nice, sum, T, L, svg, bar, ticks, plot, showTip, hideTip, phi } = window.ProptionCharts;

  // ─── Normal model ────────────────────────────────────────────────────────
  const cdf = (x) => { // Abramowitz–Stegun 7.1.26
    const z = Math.abs(x) / Math.SQRT2, t = 1 / (1 + 0.3275911 * z);
    const e = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
    return x >= 0 ? (1 + e) / 2 : (1 - e) / 2;
  };
  const sdPts = (S, vix, days) => S * (vix / 100) * Math.sqrt(days / 365);
  // Expected payoff under the bell curve, centred on the index level
  const price = (S, K, vix, days, cp) => { const s = sdPts(S, vix, days), d = (cp * (S - K)) / s; return cp * (S - K) * cdf(d) + s * phi(d); };

  // ─── Top of page ─────────────────────────────────────────────────────────
  $("sys-top").innerHTML = `<span class="badge">${esc(Y.badge)}</span><h1>${esc(Y.title)}</h1><p>${esc(Y.text)}</p>
    <nav class="sys-jump" aria-label="On this page">${[["#model", "Pricing model"], ["#position", "Position"], ["#risk", "Risk limits"], ["./#performance", "See the live performance"]].map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</nav>`;

  // ─── Flow of the model ───────────────────────────────────────────────────
  const bell = "M4,46C28,46 34,8 50,8S72,46 96,46", ic = (b) => `<svg viewBox="0 0 100 52" fill="none" stroke="var(--c1)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
  $("flow").innerHTML = [
    ["Read the market", "Index, synthetic future, VIX, time left and the option chain", '<path d="M12,14V48M32,20V44M52,8V38M72,14V34M92,2V26"/><path d="M8,22h8v18h-8zM28,26h8v12h-8zM48,14h8v16h-8zM68,18h8v10h-8zM88,8h8v12h-8z" fill="var(--card)"/>'],
    ["Scale volatility", "VIX adjusted to the time left until expiry", '<path d="M6,44C30,40 50,30 94,8M6,44C30,46 50,48 94,50"/>'],
    ["Build the curve", "A probability for every closing level", `<path d="${bell}"/><path d="M4,48H96" stroke="var(--axis)"/>`],
    ["Price each strike", "Probability times payoff, added up", `<path d="${bell}" stroke="var(--c1-soft)"/><path d="M4,46H50L92,10" stroke="var(--c2)"/>`],
    ["Measure the gap", "Market price against model price", '<path d="M8,16H92"/><path d="M8,36H92" stroke="var(--c2)"/><path d="M50,20V32M46,24l4,-4 4,4M46,28l4,4 4,-4" stroke="var(--c0)"/>'],
    ["Check the risk", "Hedges, stops and the worst case", '<path d="M6,44H24L42,12H58L76,44H94"/><path d="M4,28H96" stroke="var(--axis)"/>'],
  ].map(([t, p, s]) => `<li>${ic(s)}<strong>${t}</strong><span>${p}</span></li>`).join("");

  // ─── Pricing lab ─────────────────────────────────────────────────────────
  const st = { ix: "SENSEX" }, inp = ["spot", "strike", "vix", "days", "short", "wing"].reduce((o, k) => { o[k] = $("i-" + k); return o; }, {});
  function preset(ix) {
    const p = Y.lab[ix], q = p.step, m = Math.round(p.spot / q) * q; st.ix = ix; st.step = q;
    Object.assign(inp.spot, { min: m - 40 * q, max: m + 40 * q, step: 1 }); inp.spot.value = p.spot;
    Object.assign(inp.strike, { min: m - 20 * q, max: m + 20 * q, step: q }); inp.strike.value = m;
    inp.vix.value = p.vix; inp.days.value = p.days; inp.short.value = 0.3; inp.wing.value = 2;
    document.querySelectorAll("[data-ix]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ix === ix));
  }
  const val = (k) => Number(inp[k].value);
  const dl = (a) => a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  let goLab, goSurf, goPay;
  function update() {
    const S = val("spot"), K = val("strike"), vix = val("vix"), days = val("days"), sd = sdPts(S, vix, days);
    $("o-spot").textContent = num(S); $("o-strike").textContent = num(K); $("o-vix").textContent = `${vix.toFixed(1)}%`; $("o-days").textContent = days;
    const c = price(S, K, vix, days, 1), p = price(S, K, vix, days, -1), left = days > 1 ? c + p - price(S, K, vix, days - 1, 1) - price(S, K, vix, days - 1, -1) : null;
    $("lab-out").innerHTML = dl([["Call, theoretical", num(c, 1)], ["Put, theoretical", num(p, 1)], ["Combined", num(c + p, 1)], ["One-standard-deviation move", `±${num(sd)}`], ["Chance of closing above strike", `${(cdf((S - K) / sd) * 100).toFixed(0)}%`], ["Combined value lost in the next day", left == null ? "All by expiry" : num(left, 1)]]);
    goLab(); goSurf(); goPay();
  }
  function lab(w) {
    const S = val("spot"), K = val("strike"), sd = sdPts(S, val("vix"), val("days")), H = w < 500 ? 300 : 430, pl = 6, pr = 6, t = 12, b = 26, R = 3.2 * sd, X = (v) => pl + ((v - S + R) / (2 * R)) * (w - pl - pr), base = H - b, n = w < 500 ? 25 : 41; let g = "";
    for (let i = 0; i < n; i++) { const a = S - R + (2 * R * i) / n, m = a + R / n, h = (phi((m - S) / sd) / phi(0)) * (base - t) * 0.94, pr1 = cdf((a + (2 * R) / n - S) / sd) - cdf((a - S) / sd);
      g += bar(X(a) + 1, (w - pl - pr) / n - 2, base, base - h, "var(--c1-soft)", `Close near ${num(m)}\nProbability ${(pr1 * 100).toFixed(1)}%\nCall pays ${num(Math.max(m - K, 0))}, put pays ${num(Math.max(K - m, 0))}`); }
    const ym = Math.max(S + R - K, K - S + R, 1), Yy = (v) => base - (v / ym) * (base - t), cl = (v) => Math.max(S - R, Math.min(S + R, v)), k = cl(K);
    g += `<g pointer-events="none"><path d="M${X(S - R)},${Yy(Math.max(K - S + R, 0))}L${X(k)},${Yy(Math.max(K - k, 0))}" fill="none" stroke="var(--c3)" stroke-width="2.5"/><path d="M${X(k)},${Yy(Math.max(k - K, 0))}L${X(S + R)},${Yy(Math.max(S + R - K, 0))}" fill="none" stroke="var(--c2)" stroke-width="2.5"/>`;
    g += L(X(S), t, X(S), base, "var(--axis)", 'stroke-dasharray="4 4"') + `</g>` + L(pl, base, w - pr, base, "var(--axis)");
    [-2, 0, 2].concat(w < 500 ? [] : [-1, 1]).forEach((q) => { g += T(X(S + q * sd), H - 6, num(S + q * sd)); });
    return svg(w, H, g, "Probability of each closing level with call and put payoffs");
  }
  function surface(w) {
    const S = val("spot"), vix = val("vix"), q = st.step * (st.ix === "NIFTY" ? 2 : 3), m = Math.round(S / st.step) * st.step, D = [7, 5, 4, 3, 2, 1, 0.5], n = 11, pl = 62, cw = Math.max(54, (w - pl) / n), W = pl + cw * n, rh = 32, H = 24 + D.length * rh + 4;
    const v = D.map((d) => Array.from({ length: n }, (_, i) => { const K = m + (i - 5) * q; return [K, price(S, K, vix, d, 1) + price(S, K, vix, d, -1)]; })), f = v.flat().map((a) => a[1]), lo = Math.min(...f), hi = Math.max(...f); let g = "";
    v[0].forEach(([K], i) => { g += T(pl + cw * i + cw / 2, 14, num(K)); });
    v.forEach((r, j) => { g += T(0, 24 + j * rh + rh / 2 + 4, `${D[j]} ${D[j] === 1 ? "day" : "days"}`, "start"); r.forEach(([K, z], i) => { const p = 10 + 90 * ((z - lo) / (hi - lo || 1));
      g += `<rect x="${pl + cw * i + 1}" y="${24 + j * rh + 1}" width="${cw - 2}" height="${rh - 2}" rx="4" fill="var(--c1)" fill-opacity="${(p / 100).toFixed(2)}" data-tip="Strike ${num(K)}, ${D[j]} ${D[j] === 1 ? "day" : "days"} left\nCall and put combined ${num(z, 1)}"/><text x="${pl + cw * i + cw / 2}" y="${24 + j * rh + rh / 2 + 4}" text-anchor="middle" pointer-events="none" style="fill:${p > 78 ? "#fff" : "var(--text)"}">${num(z)}</text>`; }); });
    return svg(W, H, g, "Combined theoretical price by strike and days to expiry");
  }
  function payoff(w) {
    const S = val("spot"), vix = val("vix"), days = val("days"), sd = sdPts(S, vix, days), q = st.step, r = (v) => Math.round(v / q) * q, sh = val("short"), wg = val("wing");
    const c1 = r(S + sh * sd), p1 = r(S - sh * sd), c2 = Math.max(c1 + q, r(c1 + wg * sd)), p2 = Math.min(p1 - q, r(p1 - wg * sd));
    const cr = price(S, c1, vix, days, 1) + price(S, p1, vix, days, -1) - price(S, c2, vix, days, 1) - price(S, p2, vix, days, -1);
    const pay = (x) => cr - Math.max(x - c1, 0) + Math.max(x - c2, 0) - Math.max(p1 - x, 0) + Math.max(p2 - x, 0), mxL = Math.max(c2 - c1, p1 - p2) - cr, bu = c1 + cr, bl = p1 - cr;
    $("o-short").textContent = `${sh.toFixed(1)}σ`; $("o-wing").textContent = `${wg.toFixed(1)}σ`;
    $("pos-out").innerHTML = dl([["Sell", `${num(p1)} put, ${num(c1)} call`], ["Buy", `${num(p2)} put, ${num(c2)} call`], ["Maximum profit", `${num(cr)} points`], ["Maximum loss", `${num(mxL)} points`], ["Breakevens", `${num(bl)} and ${num(bu)}`], ["Chance of finishing in profit", `${((cdf((bu - S) / sd) - cdf((bl - S) / sd)) * 100).toFixed(0)}%`]]);
    const H = w < 500 ? 290 : 380, lo = p2 - 0.5 * sd, hi = c2 + 0.5 * sd, X = (v) => 6 + ((v - lo) / (hi - lo)) * (w - 12), t = 26, b = 28, Yy = (v) => t + ((cr - v) / (cr + mxL)) * (H - t - b), z = Yy(0), pts = [lo, p2, p1, c1, c2, hi].map((x) => [X(x), Yy(pay(x))]);
    let g = `<path d="M${X(bl)},${z}L${X(p1)},${Yy(cr)}L${X(c1)},${Yy(cr)}L${X(bu)},${z}Z" fill="var(--c1)" opacity=".16"/><path d="M${pts[0]}L${pts[1]}L${X(bl)},${z}H${pts[0][0]}Z M${X(bu)},${z}L${pts[4]}L${pts[5]}V${z}Z" fill="var(--neg)" opacity=".16"/>`;
    g += L(6, z, w - 6, z, "var(--axis)") + `<path d="M${pts.map((p) => p.join(",")).join("L")}" fill="none" stroke="var(--text)" stroke-width="2.5" stroke-linejoin="round"/>` + L(X(S), t, X(S), H - b, "var(--axis)", 'stroke-dasharray="4 4"');
    g += T(X((p1 + c1) / 2), t - 9, `Maximum profit ${num(cr)}`, "middle", "val") + (w > 500 ? T(w - 8, z + 18, `Loss capped at ${num(mxL)}`, "end", "val") : "") + T(X(bl) - 6, z - 7, num(bl), "end") + T(X(bu) + 6, z - 7, num(bu), "start") + T(X(p2), H - 6, num(p2)) + T(X(c2), H - 6, num(c2)) + T(X(S), H - 6, `Index ${num(S)}`);
    return svg(w, H, g, "Profit and loss at expiry of a hedged short position");
  }
  function gap(w) {
    const E = Y.example, rows = E.rows.map(([K, c, p]) => { const m = price(E.spot, K, E.vix, E.days, 1) + price(E.spot, K, E.vix, E.days, -1); return [K, c + p, m]; }), H = 280, pl = 40, t = 26, b = 26, all = rows.flatMap((r) => [r[1], r[2]]), lo = Math.floor(Math.min(...all) / 25 - 0.4) * 25, hi = Math.ceil(Math.max(...all) / 25) * 25, Yy = (v) => t + (1 - (v - lo) / (hi - lo)) * (H - t - b), sp = (w - pl) / rows.length; let g = "";
    ticks(lo, hi, 4).forEach((v) => { g += L(pl, Yy(v), w, Yy(v)) + T(pl - 8, Yy(v) + 4, num(v), "end"); });
    rows.forEach(([K, a, m], i) => { const x = pl + sp * i + sp / 2, tp = `Strike ${num(K)}\nMarket ${num(a, 1)}\nModel ${num(m, 1)}\nGap ${a > m ? "+" : ""}${num(a - m, 1)}`;
      g += `<g data-tip="${tp}"><rect x="${x - sp / 2}" y="${t}" width="${sp}" height="${H - t - b}" fill="transparent"/><line x1="${x}" x2="${x}" y1="${Yy(a)}" y2="${Yy(m)}" stroke="var(--axis)" stroke-width="3"/><circle cx="${x}" cy="${Yy(m)}" r="6" fill="var(--c1)" stroke="var(--card)" stroke-width="2"/><circle cx="${x}" cy="${Yy(a)}" r="6" fill="var(--c2)" stroke="var(--card)" stroke-width="2"/></g>` + T(x, Math.min(Yy(a), Yy(m)) - 11, `${a > m ? "+" : ""}${num(a - m)}`, "middle", "val");
      if (w > 640 || i % 3 === 0) g += T(x, H - 5, num(K)); });
    return svg(w, H, g, "Market and model price of call and put combined at each strike");
  }

  $("ex-title").textContent = `${Y.example.title}. Index points, with the gap above each pair.`;
  preset("SENSEX");
  goLab = plot("c-lab", lab); goSurf = plot("c-surface", surface); goPay = plot("c-payoff", payoff); plot("c-gap", gap);
  Object.values(inp).forEach((i) => i.addEventListener("input", update));
  document.querySelectorAll("[data-ix]").forEach((b) => b.addEventListener("click", () => { preset(b.dataset.ix); update(); }));
  update();

  plot("c-slots", (w) => {
    const X = (m) => 10 + ((m - 555) / 375) * (w - 20), at = [560, 570]; for (let m = 585; m <= 885; m += 15) at.push(m);
    const f = (m) => { const h = Math.floor(m / 60); return `${h > 12 ? h - 12 : h}:${String(m % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`; };
    return svg(w, 84, `<rect x="10" y="26" width="${w - 20}" height="8" rx="4" fill="var(--cell)"/>${at.map((m) => `<rect x="${X(m) - 3}" y="14" width="6" height="32" rx="3" fill="var(--c1)" data-tip="Entry slot ${f(m)}"/>`).join("")}${T(X(555), 70, "Market opens 9:15", "start")}${T(X(930), 70, "Closes 3:30", "end")}${w > 520 ? T(X(735), 70, "12:15 PM") : ""}`, "Timeline of 23 entry slots");
  });

  $("t-risk").innerHTML = `<table><thead><tr><th>Limit</th><th>Rule</th><th>What it protects against</th></tr></thead><tbody>${Y.risk.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("")}</tbody></table>`;
})();
