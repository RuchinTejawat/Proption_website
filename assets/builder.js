// Strategy Builder: payoff, breakevens, probability of profit and Greeks for
// NIFTY / SENSEX option strategies. Prices come from /api/chain; all maths runs
// here in the browser.
(function () {
  const $ = (id) => document.getElementById(id);
  const DAY = 86400000;
  const DEFAULTS = {
    nifty: { name: "NIFTY", lot: 65, step: 50, wing: 200, spot: 25600 },
    sensex: { name: "SENSEX", lot: 20, step: 100, wing: 500, spot: 83300 },
  };

  const S = {
    idx: "nifty",
    feed: null,            // last good /api/chain reply
    live: false,
    legs: { nifty: [], sensex: [] },
    manual: { nifty: {}, sensex: {} },
    range: 0.03,
    days: 0,
  };

  // ─── Maths ─────────────────────────────────────────────────────────────
  const SQ2PI = Math.sqrt(2 * Math.PI);
  const pdf = (x) => Math.exp(-0.5 * x * x) / SQ2PI;
  function cdf(x) { // Zelen & Severo, |err| < 7.5e-8
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const p = pdf(x) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x >= 0 ? 1 - p : p;
  }
  const intrinsic = (type, S_, K) => (type === "CE" ? Math.max(S_ - K, 0) : Math.max(K - S_, 0));
  function black(type, F, K, T, v) {
    if (T <= 0 || v <= 0) return intrinsic(type, F, K);
    const sd = v * Math.sqrt(T), d1 = (Math.log(F / K) + 0.5 * sd * sd) / sd, d2 = d1 - sd;
    return type === "CE" ? F * cdf(d1) - K * cdf(d2) : K * cdf(-d2) - F * cdf(-d1);
  }
  function impliedVol(type, price, F, K, T) {
    if (!(price > 0) || !(T > 0)) return null;
    if (price <= intrinsic(type, F, K) + 1e-6) return null;
    let lo = 0.005, hi = 3;
    if (black(type, F, K, T, hi) < price) return null;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (black(type, F, K, T, mid) > price) hi = mid; else lo = mid;
    }
    return (lo + hi) / 2;
  }
  function greeks(type, F, K, T, v) {
    if (T <= 0 || !v) return { delta: type === "CE" ? (F > K ? 1 : 0) : (F < K ? -1 : 0), gamma: 0, theta: 0, vega: 0 };
    const sT = Math.sqrt(T), d1 = (Math.log(F / K) + 0.5 * v * v * T) / (v * sT);
    return {
      delta: type === "CE" ? cdf(d1) : cdf(d1) - 1,
      gamma: pdf(d1) / (F * v * sT),
      theta: -(F * pdf(d1) * v) / (2 * sT) / 365,
      vega: (F * pdf(d1) * sT) / 100,
    };
  }

  // ─── Market context for the selected index ─────────────────────────────
  function market() {
    const d = DEFAULTS[S.idx];
    const f = S.live && S.feed && S.feed[S.idx];
    const m = S.manual[S.idx];
    const spot = (f && f.spot) || m.spot || d.spot;
    const future = (f && f.future) || m.future || spot;
    const lot = (f && f.lot) || m.lot || d.lot;
    const step = (f && f.step) || d.step;
    let expiry = f && f.expiry;
    let T;
    if (expiry) T = Math.max((expiry - Date.now()) / (365 * DAY), 1 / (365 * 24 * 60));
    else T = Math.max((m.dte != null ? m.dte : 3) / 365, 1 / (365 * 24 * 60));
    const chain = (f && f.chain) || [];
    const byStrike = new Map(chain.map((r) => [r[0], r]));
    const atm = (f && f.atm) || Math.round(future / step) * step;
    const ratio = future / spot;
    // ATM implied vol for the probability model
    let atmIv = null;
    const r = byStrike.get(nearestStrike(atm, chain, step));
    if (r) {
      const a = impliedVol("CE", r[1], future, r[0], T), b = impliedVol("PE", r[2], future, r[0], T);
      const ok = [a, b].filter((x) => x);
      if (ok.length) atmIv = ok.reduce((s, x) => s + x, 0) / ok.length;
    }
    const vix = (f && f.vix) || null;
    const popVol = m.vol || atmIv || vix || 0.14;
    return { spot, future, lot, step, expiry, T, chain, byStrike, atm, ratio, atmIv, vix, popVol, name: d.name };
  }
  function nearestStrike(k, chain, step) {
    if (!chain.length) return Math.round(k / step) * step;
    let best = chain[0][0];
    for (const r of chain) if (Math.abs(r[0] - k) < Math.abs(best - k)) best = r[0];
    return best;
  }
  const ltp = (M, type, K) => { const r = M.byStrike.get(K); return r ? (type === "CE" ? r[1] : r[2]) : null; };

  // ─── Strategy maths ────────────────────────────────────────────────────
  function analyse(M) {
    const legs = S.legs[S.idx].filter((l) => l.strike > 0 && l.lots > 0 && l.price >= 0);
    const L = legs.map((l) => {
      const q = (l.side === "B" ? 1 : -1) * l.lots * M.lot;
      const iv = impliedVol(l.type, l.price, M.future, l.strike, M.T) || M.popVol;
      return { ...l, q, iv };
    });
    const expiryPnl = (x) => L.reduce((s, l) => s + l.q * (intrinsic(l.type, x, l.strike) - l.price), 0);
    const Tt = Math.max(M.T - S.days / 365, 0);
    const nowPnl = (x) => L.reduce((s, l) => s + l.q * (black(l.type, x * M.ratio, l.strike, Tt, l.iv) - l.price), 0);

    const net = L.reduce((s, l) => s - l.q * l.price, 0);
    const callQ = L.filter((l) => l.type === "CE").reduce((s, l) => s + l.q, 0);
    const pts = [0, ...[...new Set(L.map((l) => l.strike))].sort((a, b) => a - b)];
    const vals = pts.map(expiryPnl);
    const maxP = callQ > 0 ? Infinity : Math.max(...vals);
    const maxL = callQ < 0 ? -Infinity : Math.min(...vals);

    // breakevens: exact roots of the piecewise-linear expiry payoff
    const be = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], pa = vals[i], pb = vals[i + 1];
      if (pa === 0 && i > 0) be.push(a);
      else if ((pa < 0 && pb > 0) || (pa > 0 && pb < 0)) be.push(a + (-pa * (b - a)) / (pb - pa));
    }
    const last = pts[pts.length - 1], pl = vals[vals.length - 1];
    if (pl === 0 && last > 0) be.push(last);
    if (callQ !== 0 && pl * callQ < 0) be.push(last - pl / callQ);
    const breakevens = [...new Set(be.map((x) => Math.round(x * 100) / 100))].filter((x) => x > 0).sort((a, b) => a - b);

    // probability of profit and expected P&L at expiry (lognormal on the future)
    const sd = M.popVol * Math.sqrt(M.T);
    const prob = (x) => (x <= 0 ? 0 : cdf((Math.log(x / M.future) + 0.5 * sd * sd) / sd));
    const edges = [0, ...breakevens, Infinity];
    let pop = 0;
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i], b = edges[i + 1];
      const mid = b === Infinity ? (a || M.future) * 1.5 + 1 : (a + b) / 2;
      if (expiryPnl(mid) > 0) pop += (b === Infinity ? 1 : prob(b)) - prob(a);
    }
    const G = { delta: 0, gamma: 0, theta: 0, vega: 0 };
    for (const l of L) {
      const g = greeks(l.type, M.future, l.strike, M.T, l.iv);
      G.delta += l.q * g.delta; G.gamma += l.q * g.gamma; G.theta += l.q * g.theta; G.vega += l.q * g.vega;
    }
    return { L, expiryPnl, nowPnl, net, maxP, maxL, breakevens, pop: L.length ? pop : null, G, Tt };
  }

  // ─── Formatting ────────────────────────────────────────────────────────
  const inr = (v, d = 0) => (v < 0 && Math.abs(v) >= 0.5 / Math.pow(10, d) ? "-" : "") + "₹" + Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
  const num = (v, d = 2) => Number(v).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cls = (v) => (v > 0 ? "pos" : v < 0 ? "neg" : "");

  // ─── Rendering ─────────────────────────────────────────────────────────
  function render() {
    const M = market();
    renderMarket(M);
    renderLegs(M);
    const A = analyse(M);
    renderStats(M, A);
    renderChart(M, A);
  }

  function renderMarket(M) {
    const dte = M.T * 365;
    const sl = $("sb-days"), maxD = Math.max(0, Math.floor(dte));
    sl.max = String(maxD);
    if (S.days > maxD) { S.days = maxD; sl.value = String(maxD); }
    const exp = M.expiry ? new Date(M.expiry).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : null;
    const m = S.manual[S.idx];
    const field = (label, val, key, step) => S.live
      ? `<div><span>${label}</span><b>${val}</b></div>`
      : `<div><span>${label}</span><input type="number" step="${step}" data-m="${key}" value="${esc(m[key] ?? "")}" placeholder="${esc(val)}" /></div>`;
    $("sb-market").innerHTML = [
      field("Spot", num(M.spot), "spot", "0.05"),
      field("Future", num(M.future), "future", "0.05"),
      S.live ? `<div><span>Expiry</span><b>${esc(exp || "—")}</b></div>` : field("Days to expiry", num(dte, 1), "dte", "0.1"),
      `<div><span>Days left</span><b>${num(dte, 1)}</b></div>`,
      `<div><span>Lot size</span><b>${M.lot}</b></div>`,
      S.live ? `<div><span>ATM IV</span><b>${M.atmIv ? num(M.atmIv * 100, 1) + "%" : "—"}</b></div>`
        : `<div><span>Volatility %</span><input type="number" step="0.1" data-m="vol" value="${m.vol ? num(m.vol * 100, 1) : ""}" placeholder="14.0" /></div>`,
      `<div><span>India VIX</span><b>${M.vix ? num(M.vix * 100, 2) + "%" : "—"}</b></div>`,
    ].join("");
  }

  function renderLegs(M) {
    const legs = S.legs[S.idx];
    const strikes = M.chain.map((r) => r[0]);
    $("sb-legs").innerHTML = legs.length ? legs.map((l, i) => {
      const live = ltp(M, l.type, l.strike);
      const iv = impliedVol(l.type, l.price, M.future, l.strike, M.T);
      const strikeCtl = strikes.length
        ? `<select data-k="strike" data-i="${i}">${strikes.map((k) => `<option value="${k}"${k === l.strike ? " selected" : ""}>${k}${k === M.atm ? " · ATM" : ""}</option>`).join("")}</select>`
        : `<input type="number" step="${M.step}" data-k="strike" data-i="${i}" value="${l.strike}" />`;
      return `<tr>
        <td data-label="Buy / Sell"><div class="seg"><button class="${l.side === "B" ? "on buy" : ""}" data-k="side" data-v="B" data-i="${i}">B</button><button class="${l.side === "S" ? "on sell" : ""}" data-k="side" data-v="S" data-i="${i}">S</button></div></td>
        <td data-label="Type"><div class="seg"><button class="${l.type === "CE" ? "on" : ""}" data-k="type" data-v="CE" data-i="${i}">CE</button><button class="${l.type === "PE" ? "on" : ""}" data-k="type" data-v="PE" data-i="${i}">PE</button></div></td>
        <td data-label="Strike">${strikeCtl}</td>
        <td data-label="Lots"><input type="number" min="1" step="1" class="lots" data-k="lots" data-i="${i}" value="${l.lots}" /></td>
        <td data-label="Premium"><input type="number" min="0" step="0.05" class="px${l.edited ? " edited" : ""}" data-k="price" data-i="${i}" value="${l.price}" />
          ${l.edited && live != null ? `<button class="sb-link sm" data-k="reset" data-i="${i}" title="Use current price">↺ ${num(live)}</button>` : ""}</td>
        <td data-label="IV" class="mono">${iv ? num(iv * 100, 1) + "%" : "—"}</td>
        <td data-label="Qty" class="mono ${l.side === "B" ? "pos" : "neg"}">${l.side === "B" ? "+" : "-"}${l.lots * M.lot}</td>
        <td class="sb-del"><button class="sb-x" data-k="del" data-i="${i}" aria-label="Remove leg">✕</button></td>
      </tr>`;
    }).join("") : `<tr><td colspan="8" class="sb-empty">No legs yet. Pick a ready-made strategy above or add a leg.</td></tr>`;
  }

  function renderStats(M, A) {
    const has = A.L.length > 0;
    const v = (x) => (x === Infinity ? "Unlimited" : x === -Infinity ? "Unlimited" : inr(x));
    const rr = has && isFinite(A.maxP) && isFinite(A.maxL) && A.maxL < 0 ? num(A.maxP / Math.abs(A.maxL), 2) : "—";
    const tiles = [
      ["Net premium", has ? `${inr(Math.abs(A.net))} <small>${A.net >= 0 ? "received" : "paid"}</small>` : "—", has ? (A.net >= 0 ? "pos" : "neg") : ""],
      ["Max profit", has ? v(A.maxP) : "—", has ? "pos" : ""],
      ["Max loss", has ? v(A.maxL) : "—", has ? "neg" : ""],
      ["Breakevens", has ? (A.breakevens.length ? A.breakevens.map((x) => num(x, 0)).join(" · ") : "None") : "—", ""],
      ["Probability of profit", A.pop != null ? num(A.pop * 100, 1) + "%" : "—", ""],
      ["Reward / risk", rr, ""],
      ["If index is unchanged at expiry", has ? inr(A.expiryPnl(M.spot)) : "—", has ? cls(A.expiryPnl(M.spot)) : ""],
      [S.days ? `P&L at spot on T+${S.days}` : "P&L at spot today", has ? inr(A.nowPnl(M.spot)) : "—", has ? cls(A.nowPnl(M.spot)) : ""],
    ];
    const g = A.G;
    $("sb-stats").innerHTML = `<div class="sb-tiles">${tiles.map(([l, val, c]) => `<div class="tile"><div class="tl">${l}</div><div class="tv ${c}">${val}</div></div>`).join("")}</div>
      <div class="sb-greeks">
        <div class="tl">Position Greeks</div>
        <div class="gk"><span>Delta</span><b class="${cls(g.delta)}">${has ? num(g.delta, 1) : "—"}</b></div>
        <div class="gk"><span>Gamma</span><b>${has ? num(g.gamma, 4) : "—"}</b></div>
        <div class="gk"><span>Theta / day</span><b class="${cls(g.theta)}">${has ? inr(g.theta) : "—"}</b></div>
        <div class="gk"><span>Vega / 1% IV</span><b class="${cls(g.vega)}">${has ? inr(g.vega) : "—"}</b></div>
      </div>
      <div class="sb-mini">Probability uses ${M.popVol === M.atmIv ? "ATM implied volatility" : M.popVol === M.vix ? "India VIX" : "a volatility of"} ${num(M.popVol * 100, 1)}%. Delta is in index units (₹ per 1-point move).</div>`;
  }

  // ─── Chart ─────────────────────────────────────────────────────────────
  function renderChart(M, A) {
    const host = $("sb-chart");
    const W = Math.max(320, host.clientWidth || 800), H = W < 560 ? 300 : 380;
    const pad = { l: W < 560 ? 54 : 70, r: 16, t: 28, b: 34 };
    if (!A.L.length) { host.innerHTML = `<div class="chart-empty" style="height:${H}px">Add a leg to see the payoff.</div>`; return; }
    const x0 = M.spot * (1 - S.range), x1 = M.spot * (1 + S.range), n = 240;
    const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
    const ye = xs.map(A.expiryPnl), yt = xs.map(A.nowPnl);
    let lo = Math.min(...ye, ...yt, 0), hi = Math.max(...ye, ...yt, 0);
    const span = hi - lo || 1; lo -= span * 0.08; hi += span * 0.08;
    const X = (x) => pad.l + ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r);
    const Y = (y) => pad.t + ((hi - y) / (hi - lo)) * (H - pad.t - pad.b);
    const path = (ys) => ys.map((y, i) => `${i ? "L" : "M"}${X(xs[i]).toFixed(1)},${Y(y).toFixed(1)}`).join("");
    const z = Y(0);
    const area = `${path(ye)}L${X(x1).toFixed(1)},${z.toFixed(1)}L${X(x0).toFixed(1)},${z.toFixed(1)}Z`;
    const ticks = (a, b, k) => { const s = niceStep((b - a) / k); const out = []; for (let v = Math.ceil(a / s) * s; v <= b; v += s) out.push(v); return out; };
    const yt_ = ticks(lo, hi, 6), xt = ticks(x0, x1, W < 560 ? 4 : 7);
    const short = (v) => { const a = Math.abs(v); return (v < 0 ? "-" : "") + (a >= 1e5 ? num(a / 1e5, a >= 1e6 ? 0 : 1) + "L" : a >= 1e3 ? num(a / 1e3, 0) + "k" : num(a, 0)); };
    const beMarks = A.breakevens.filter((b) => b > x0 && b < x1).map((b) =>
      `<g><line x1="${X(b)}" x2="${X(b)}" y1="${pad.t}" y2="${H - pad.b}" class="be"/><text x="${X(b)}" y="${H - pad.b - 6}" class="be-t" text-anchor="middle">${num(b, 0)}</text></g>`).join("");
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Payoff chart">
      <defs>
        <clipPath id="cp-up"><rect x="0" y="0" width="${W}" height="${Math.max(0, z)}"/></clipPath>
        <clipPath id="cp-dn"><rect x="0" y="${z}" width="${W}" height="${Math.max(0, H - z)}"/></clipPath>
      </defs>
      ${yt_.map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pad.l - 8}" y="${Y(v) + 4}" text-anchor="end" class="tk">${short(v)}</text>`).join("")}
      ${xt.map((v) => `<text x="${X(v)}" y="${H - 10}" text-anchor="middle" class="tk">${num(v, 0)}</text>`).join("")}
      <path d="${area}" class="fill-up" clip-path="url(#cp-up)"/>
      <path d="${area}" class="fill-dn" clip-path="url(#cp-dn)"/>
      <line x1="${pad.l}" x2="${W - pad.r}" y1="${z}" y2="${z}" class="zero"/>
      ${beMarks}
      <line x1="${X(M.spot)}" x2="${X(M.spot)}" y1="${pad.t}" y2="${H - pad.b}" class="spot"/>
      <text x="${X(M.spot)}" y="${pad.t - 10}" text-anchor="middle" class="spot-t">Spot ${num(M.spot, 0)}</text>
      <path d="${path(yt)}" class="l-t0"/>
      <path d="${path(ye)}" class="l-exp"/>
      <g id="sb-hover" style="display:none"><line y1="${pad.t}" y2="${H - pad.b}" class="hov"/><circle r="4" class="dot-exp"/><circle r="4" class="dot-t0"/></g>
      <rect x="${pad.l}" y="${pad.t}" width="${W - pad.l - pad.r}" height="${H - pad.t - pad.b}" fill="transparent" id="sb-hit"/>
    </svg><div class="chart-tip" id="sb-tip" style="display:none"></div>`;

    const hit = $("sb-hit"), hov = $("sb-hover"), tip = $("sb-tip");
    const move = (ev) => {
      const r = host.querySelector("svg").getBoundingClientRect();
      const px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * (W / r.width);
      const x = x0 + ((Math.min(Math.max(px, pad.l), W - pad.r) - pad.l) / (W - pad.l - pad.r)) * (x1 - x0);
      const e = A.expiryPnl(x), t = A.nowPnl(x);
      hov.style.display = "";
      hov.querySelector("line").setAttribute("x1", X(x)); hov.querySelector("line").setAttribute("x2", X(x));
      const [c1, c2] = hov.querySelectorAll("circle");
      c1.setAttribute("cx", X(x)); c1.setAttribute("cy", Y(e)); c2.setAttribute("cx", X(x)); c2.setAttribute("cy", Y(t));
      const chg = ((x / M.spot - 1) * 100);
      tip.innerHTML = `<div class="d">${M.name} ${num(x, 0)} <span>(${chg >= 0 ? "+" : ""}${num(chg, 2)}%)</span></div>
        <div>At expiry <b class="${cls(e)}">${inr(e)}</b></div><div>${$("sb-t0-label").textContent} <b class="${cls(t)}">${inr(t)}</b></div>`;
      tip.style.display = "";
      const left = (X(x) / W) * r.width;
      tip.style.left = Math.min(Math.max(left + 12, 0), r.width - 190) + "px";
      tip.style.top = "12px";
    };
    hit.addEventListener("mousemove", move);
    hit.addEventListener("touchmove", (e) => { move(e); e.preventDefault(); }, { passive: false });
    hit.addEventListener("touchstart", move, { passive: true });
    hit.addEventListener("mouseleave", () => { hov.style.display = "none"; tip.style.display = "none"; });
  }
  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(Math.abs(raw) || 1))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }

  // ─── Presets ───────────────────────────────────────────────────────────
  const PRESETS = [
    ["Short Straddle", (a, w) => [["S", "CE", a], ["S", "PE", a]]],
    ["Short Strangle", (a, w) => [["S", "CE", a + w], ["S", "PE", a - w]]],
    ["Iron Condor", (a, w) => [["S", "CE", a + w], ["B", "CE", a + 2 * w], ["S", "PE", a - w], ["B", "PE", a - 2 * w]]],
    ["Iron Fly", (a, w) => [["S", "CE", a], ["S", "PE", a], ["B", "CE", a + w], ["B", "PE", a - w]]],
    ["Bull Call Spread", (a, w) => [["B", "CE", a], ["S", "CE", a + w]]],
    ["Bear Put Spread", (a, w) => [["B", "PE", a], ["S", "PE", a - w]]],
    ["Long Straddle", (a, w) => [["B", "CE", a], ["B", "PE", a]]],
  ];
  function applyPreset(i) {
    const M = market(), w = DEFAULTS[S.idx].wing;
    S.legs[S.idx] = PRESETS[i][1](M.atm, w).map(([side, type, k]) => newLeg(M, side, type, nearestStrike(k, M.chain, M.step)));
    render();
  }
  function newLeg(M, side, type, strike) {
    const p = ltp(M, type, strike);
    if (p != null) return { side, type, strike, lots: 1, price: p, edited: false };
    // no live price: start from a model price the visitor can overwrite
    const est = Math.round(black(type, M.future, strike, M.T, M.popVol) * 20) / 20;
    return { side, type, strike, lots: 1, price: est, edited: true };
  }

  // ─── Events ────────────────────────────────────────────────────────────
  $("sb-presets").innerHTML = PRESETS.map((p, i) => `<button class="chip-btn" data-p="${i}">${p[0]}</button>`).join("");
  $("sb-presets").addEventListener("click", (e) => { const b = e.target.closest("[data-p]"); if (b) applyPreset(+b.dataset.p); });

  document.querySelector(".sb-index").addEventListener("click", (e) => {
    const b = e.target.closest("[data-idx]"); if (!b) return;
    S.idx = b.dataset.idx; S.days = 0; $("sb-days").value = "0"; $("sb-days-v").textContent = "T+0"; $("sb-t0-label").textContent = "Today (T+0)";
    document.querySelectorAll(".sb-index button").forEach((x) => x.classList.toggle("on", x === b));
    if (!S.legs[S.idx].length) applyPreset(0); else render();
  });

  $("sb-add").onclick = () => {
    const M = market(), legs = S.legs[S.idx];
    const prev = legs[legs.length - 1];
    legs.push(newLeg(M, prev ? prev.side : "S", prev ? (prev.type === "CE" ? "PE" : "CE") : "CE", M.atm));
    render();
  };
  $("sb-clear").onclick = () => { S.legs[S.idx] = []; render(); };

  $("sb-legs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-k]"); if (!b) return;
    const i = +b.dataset.i, l = S.legs[S.idx][i], M = market();
    if (b.dataset.k === "del") S.legs[S.idx].splice(i, 1);
    else if (b.dataset.k === "reset") { const p = ltp(M, l.type, l.strike); if (p != null) { l.price = p; l.edited = false; } }
    else { l[b.dataset.k] = b.dataset.v; if (b.dataset.k === "type") refreshPrice(l, M); }
    render();
  });
  $("sb-legs").addEventListener("change", (e) => {
    const t = e.target, k = t.dataset.k; if (!k) return;
    const l = S.legs[S.idx][+t.dataset.i], M = market();
    if (k === "strike") { l.strike = +t.value; refreshPrice(l, M); }
    else if (k === "lots") l.lots = Math.max(1, Math.round(+t.value || 1));
    else if (k === "price") { l.price = Math.max(0, +t.value || 0); l.edited = true; }
    render();
  });
  function refreshPrice(l, M) { if (l.edited) return; const p = ltp(M, l.type, l.strike); if (p != null) l.price = p; }

  $("sb-market").addEventListener("change", (e) => {
    const k = e.target.dataset.m; if (!k) return;
    const v = parseFloat(e.target.value);
    S.manual[S.idx][k] = isFinite(v) && v > 0 ? (k === "vol" ? v / 100 : v) : undefined;
    render();
  });
  $("sb-range").onchange = (e) => { S.range = +e.target.value; render(); };
  $("sb-days").oninput = (e) => {
    S.days = +e.target.value;
    const lbl = S.days === 0 ? "Today (T+0)" : `T+${S.days} day${S.days > 1 ? "s" : ""}`;
    $("sb-days-v").textContent = `T+${S.days}`; $("sb-t0-label").textContent = lbl;
    render();
  };
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(render, 120); });

  // ─── Live prices ───────────────────────────────────────────────────────
  function setStatus(ok, text) {
    $("sb-status").textContent = text;
    $("sb-dot").style.display = ok ? "" : "none";
  }
  async function load(first) {
    try {
      const r = await fetch("/api/chain", { cache: "no-store" });
      const d = await r.json();
      if (!d.ok || !(d[S.idx] && d[S.idx].chain && d[S.idx].chain.length)) throw new Error(d.error || "empty");
      S.feed = d; S.live = true;
      for (const k of ["nifty", "sensex"]) {
        const M0 = { byStrike: new Map(((d[k] && d[k].chain) || []).map((r) => [r[0], r])) };
        S.legs[k].forEach((l) => { if (!l.edited) { const p = ltp(M0, l.type, l.strike); if (p != null) l.price = p; } });
      }
      setStatus(true, "Prices as of " + new Date(d.asOf).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }));
    } catch (e) {
      S.live = false;
      setStatus(false, "Live prices unavailable · type spot and premiums yourself");
    }
    if (first && !S.legs[S.idx].length) applyPreset(0); else render();
  }
  load(true);
  setInterval(() => { if (!document.hidden) load(false); }, 30000);
})();
