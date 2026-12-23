// Draws the "Methodology" page (methodology.html): live record, pricing lab, position and risk.
// Text, earlier years, risk table and lab start values live in site.config.js → system.
(function () {
  const Y = window.SITE.system, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const minus = (s) => String(s).replace("-", "−");
  const sg = (v, d = 2) => `${v > 0 ? "+" : ""}${minus(Number(v).toFixed(d))}%`;
  const num = (v, d = 0) => minus(Number(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const lakh = (v) => `${v < 0 ? "−" : ""}₹${(Math.abs(v) / 1e5).toFixed(2)} lakh`;
  const nice = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${MN[m - 1]} ${y}`; };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const T = (x, y, s, a = "middle", c = "") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}"${c ? ` class="${c}"` : ""}>${s}</text>`;
  const L = (x1, y1, x2, y2, c = "var(--grid)", x = "") => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" ${x}/>`;
  const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" style="${w ? `min-width:${Math.min(w, 9999)}px;` : ""}max-width:none" role="img" aria-label="${esc(label)}">${body}</svg>`;
  // Bar with a rounded data end that sits on the baseline
  const bar = (x, w, y0, y1, fill, tip) => {
    const up = y1 < y0, h = Math.abs(y1 - y0), r = Math.min(4, w / 2, h), s = up ? 1 : -1;
    return `<path d="M${x},${y0}V${y1 + s * r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + s * r}V${y0}Z" fill="${fill}"${tip ? ` data-tip="${esc(tip)}"` : ""}/>`;
  };
  const ticks = (lo, hi, n = 4) => {
    const raw = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(raw)), k = raw / p, st = (k <= 1 ? 1 : k <= 2 ? 2 : k <= 5 ? 5 : 10) * p;
    const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(6)); return out;
  };

  // Redraws a chart when its box changes width
  const draws = [];
  const plot = (id, fn) => { const el = $(id); const go = () => { const w = Math.floor(el.clientWidth); if (w > 0) { el._w = w; el.innerHTML = fn(w, el) || ""; if (el._after) el._after(); } }; draws.push([el, go]); go(); return go; };
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => draws.forEach(([el, go]) => { if (Math.floor(el.clientWidth) !== el._w) go(); }), 150); });

  // ─── Tooltip: any mark with data-tip ─────────────────────────────────────
  const tip = $("sys-tip");
  const showTip = (txt, x, y) => { tip.textContent = txt; tip.style.opacity = 1; const r = tip.getBoundingClientRect();
    tip.style.transform = `translate(${Math.max(8, Math.min(x + 14, innerWidth - r.width - 8))}px,${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px)`; };
  const hideTip = () => { tip.style.opacity = 0; };
  const onTip = (e) => { const m = e.target.closest && e.target.closest("[data-tip]"); if (m) showTip(m.dataset.tip, e.clientX, e.clientY); else if (!(e.target.closest && e.target.closest("#c-equity"))) hideTip(); };
  document.addEventListener("pointermove", onTip); document.addEventListener("pointerdown", onTip);
  addEventListener("scroll", hideTip, { passive: true });

  // ─── Normal model ────────────────────────────────────────────────────────
  const phi = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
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
    <nav class="sys-jump" aria-label="On this page">${[["record", "Live record"], ["model", "Pricing model"], ["position", "Position"], ["risk", "Risk limits"], ["method", "Calculations"]].map(([h, t]) => `<a href="#${h}">${t}</a>`).join("")}</nav>
    <div class="sys-kpis" id="kpis">${["Net return", "Net profit", "Maximum drawdown", "Winning days", "Average win to loss", "Trading days"].map((l) => `<div><div class="v">…</div><div class="l">${l}</div></div>`).join("")}</div>
    <div class="sys-live" id="live">Loading the live record…</div>`;

  // ─── Live record ─────────────────────────────────────────────────────────
  const recordIds = ["c-equity", "c-calendar", "c-months", "c-hist", "c-bridge", "c-week"];
  const fail = () => {
    $("live").textContent = "The live record is temporarily unavailable. Please try again in a few minutes.";
    document.querySelectorAll("#kpis .v").forEach((e) => { e.textContent = "—"; });
    recordIds.forEach((i) => { $(i).innerHTML = '<div class="empty">Live data is temporarily unavailable.</div>'; });
    document.querySelectorAll("#record details").forEach((e) => { if (e.querySelector("#t-months")) e.hidden = true; });
    years(null); notes(null);
  };
  fetch("/api/performance").then((r) => r.json()).then((d) => { if (!d || !d.ok || !d.detail || !d.series.length) return fail(); record(d); }).catch((e) => { console.error(e); fail(); });

  function record(d) {
    const s = d.stats, x = d.detail, yr = d.period.to.slice(0, 4);
    const k = [[`${s.returnPct.toFixed(1)}%`, `Net return in ${yr}, on average capital`], [lakh(s.netPnl), "Net profit, after charges"], [`${s.maxDD.toFixed(1)}%`, "Maximum drawdown, on average capital"],
      [`${s.winRate.toFixed(1)}%`, "Winning days"], [s.avgRR.toFixed(2), "Average win to average loss"], [String(s.tradingDays), `Trading days in ${yr}`]];
    $("kpis").innerHTML = k.map(([v, l]) => `<div><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join("");
    $("live").textContent = `Record to ${nice(d.period.to)}. Page data refreshed ${new Date(d.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })} IST.`;
    const bm = d.benchmark && d.benchmark.length ? d.benchmark : null;
    $("lg-equity").innerHTML = `<span><i style="background:var(--c1)"></i>Our system ${sg(s.returnPct)}</span>${bm ? `<span><i style="background:var(--c0)"></i>Nifty 50 ${sg(bm.at(-1).pct)}</span>` : ""}<span><i style="background:var(--neg)"></i>Drawdown</span>`;
    plot("c-equity", (w, el) => equity(w, el, d.series, bm));
    plot("c-calendar", (w) => calendar(w, x.daily));
    plot("c-months", (w) => months(w, x.months));
    $("t-months").innerHTML = `<table><thead><tr><th>Month</th><th class="n">Capital</th><th class="n">Gross</th><th class="n">Charges</th><th class="n">Net</th><th class="n">Return</th></tr></thead><tbody>${x.months.map((m) => `<tr><th>${MN[+m.month.slice(5) - 1]}</th><td class="n">${m.capital ? num(m.capital) : "—"}</td><td class="n">${num(m.gross)}</td><td class="n">${num(m.charges)}</td><td class="n">${num(m.net)}</td><td class="n">${m.pct == null ? "—" : sg(m.pct)}</td></tr>`).join("")}</tbody></table><p class="fine">Amounts in ₹.</p>`;
    plot("c-hist", (w) => hist(w, x.daily));
    plot("c-bridge", (w) => bridge(w, x, s));
    plot("c-week", (w) => week(w, x.daily));
    years(d); notes(d);
  }

  function equity(w, el, a, b) {
    const pl = 44, pr = 14, t0 = Date.parse(a[0].date), t1 = Date.parse(a.at(-1).date), H1 = 270, gap = 34, H2 = 96, H = H1 + gap + H2 + 24;
    const X = (s) => pl + ((Date.parse(s) - t0) / (t1 - t0 || 1)) * (w - pl - pr);
    let pk = 0; const dd = a.map((p) => { pk = Math.max(pk, p.pct); return { date: p.date, v: p.pct - pk }; });
    const all = a.concat(b || []).map((p) => p.pct), lo = Math.min(0, ...all), hi = Math.max(1, ...all) * 1.05, mn = Math.min(-0.5, ...dd.map((p) => p.v)) * 1.08;
    const Y1 = (v) => 10 + (1 - (v - lo) / (hi - lo)) * (H1 - 10), top = H1 + gap, Y2 = (v) => top + (v / mn) * H2;
    let g = ""; ticks(lo, hi, 5).forEach((v) => { g += L(pl, Y1(v), w - pr, Y1(v), v === 0 ? "var(--axis)" : "var(--grid)") + T(pl - 8, Y1(v) + 4, `${minus(v)}%`, "end"); });
    ticks(mn, 0, 2).forEach((v) => { g += L(pl, Y2(v), w - pr, Y2(v), v === 0 ? "var(--axis)" : "var(--grid)") + T(pl - 8, Y2(v) + 4, `${minus(v)}%`, "end"); });
    const y = +a[0].date.slice(0, 4), every = w < 560 ? 2 : 1;
    for (let m = 0; m < 12; m += every) { const iso = `${y}-${String(m + 1).padStart(2, "0")}-01`, t = Date.parse(iso); if (t <= t1 - 5 * 864e5) g += T(Math.max(pl, X(iso)), H - 4, MN[m], "start"); }
    const line = (p, f, v) => "M" + p.map((q) => `${X(q.date).toFixed(1)},${f(q[v]).toFixed(1)}`).join("L");
    const P = line(a, Y1, "pct"), D = line(dd, Y2, "v"), xe = X(a.at(-1).date).toFixed(1), xs = X(a[0].date).toFixed(1);
    const bmap = new Map((b || []).map((q) => [q.date, q.pct]));
    el._after = () => {
      const sv = el.querySelector("svg"), hx = sv.querySelector(".hx"), hd = sv.querySelector(".hd");
      const mv = (e) => {
        const r = sv.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * w; let i = 0, bst = 1e9;
        a.forEach((q, j) => { const z = Math.abs(X(q.date) - px); if (z < bst) { bst = z; i = j; } });
        const q = a[i], cx = X(q.date); hx.setAttribute("x1", cx); hx.setAttribute("x2", cx); hx.setAttribute("opacity", 1); hd.setAttribute("cx", cx); hd.setAttribute("cy", Y1(q.pct)); hd.setAttribute("opacity", 1);
        const n = bmap.get(q.date);
        showTip(`${nice(q.date)}\nSystem ${sg(q.pct)}${n == null ? "" : `\nNifty 50 ${sg(n)}`}\nDrawdown ${sg(dd[i].v)}`, e.clientX, e.clientY);
      };
      sv.addEventListener("pointermove", mv); sv.addEventListener("pointerdown", mv);
      sv.addEventListener("pointerleave", () => { hideTip(); hx.setAttribute("opacity", 0); hd.setAttribute("opacity", 0); });
    };
    return svg(w, H, `${g}<path d="${P}L${xe},${Y1(0)}L${xs},${Y1(0)}Z" fill="var(--c1)" opacity=".1"/>${b ? `<path d="${line(b, Y1, "pct")}" fill="none" stroke="var(--c0)" stroke-width="2"/>` : ""}
      <path d="${P}" fill="none" stroke="var(--c1)" stroke-width="2" stroke-linejoin="round"/><path d="${D}L${xe},${top}L${xs},${top}Z" fill="var(--neg)" opacity=".22"/><path d="${D}" fill="none" stroke="var(--neg)" stroke-width="1.5"/>
      <line class="hx" y1="10" y2="${top + H2}" stroke="var(--axis)" opacity="0"/><circle class="hd" r="5" fill="var(--c1)" stroke="var(--card)" stroke-width="2" opacity="0"/>`, "Cumulative net return with drawdown below");
  }

  const mix = (v, mx) => { const p = Math.round(18 + 82 * Math.min(1, Math.abs(v) / mx)); return `color-mix(in srgb, var(${v >= 0 ? "--c1" : "--neg"}) ${p}%, var(--cell))`; };
  function calendar(w, days) {
    const y = +days[0].date.slice(0, 4), m = new Map(days.map((d) => [d.date, d])), j1 = Date.UTC(y, 0, 1), off = (new Date(j1).getUTCDay() + 6) % 7;
    const last = Date.parse(days.at(-1).date), pl = 38, wk = 53, c = Math.max(13, Math.min(20, (w - pl) / wk)), W = pl + wk * c, H = 22 + 5 * c + 34, mx = 2;
    let g = "", pm = -1;
    ["Mon", "Tue", "Wed", "Thu", "Fri"].forEach((n, i) => { if (i % 2 === 0) g += T(0, 22 + i * c + c / 2 + 4, n, "start"); });
    for (let t = j1; t <= Date.UTC(y, 11, 31); t += 864e5) {
      const dt = new Date(t), wd = (dt.getUTCDay() + 6) % 7; if (wd > 4) continue;
      const wi = Math.floor(((t - j1) / 864e5 + off) / 7), x = pl + wi * c, yy = 22 + wd * c, iso = dt.toISOString().slice(0, 10), q = m.get(iso);
      if (dt.getUTCMonth() !== pm) { pm = dt.getUTCMonth(); g += T(x, 13, MN[pm], "start"); }
      g += `<rect x="${(x + 1).toFixed(1)}" y="${(yy + 1).toFixed(1)}" width="${(c - 2).toFixed(1)}" height="${(c - 2).toFixed(1)}" rx="3" fill="${q ? mix(q.pct, mx) : "var(--cell)"}"${t > last ? ' opacity=".45"' : ""} data-tip="${q ? `${nice(iso)}\n${sg(q.pct)}  ${lakh(q.pnl)}` : `${nice(iso)}\n${t > last ? "Not yet traded" : "No trade"}`}"/>`;
    }
    const ly = H - 14; g += T(pl, ly + 10, "−2%", "start"); [-2, -1.3, -0.6, 0, 0.6, 1.3, 2].forEach((v, i) => { g += `<rect x="${pl + 34 + i * 17}" y="${ly}" width="15" height="12" rx="3" fill="${v ? mix(v, mx) : "var(--cell)"}"/>`; }); g += T(pl + 34 + 7 * 17 + 4, ly + 10, "+2% or more", "start");
    return svg(W, H, g, "Calendar of daily returns");
  }

  function months(w, ms) {
    const H = 250, pl = 4, pr = 4, v = ms.map((m) => m.pct || 0), hi = Math.max(1, ...v), lo = Math.min(0, ...v), t = 24, b = lo < 0 ? 24 : 8, sp = (w - pl - pr) / 12;
    const Yy = (q) => t + (1 - (q - lo) / (hi - lo)) * (H - t - b), z = Yy(0), bw = Math.min(24, sp - 6); let g = "";
    ms.forEach((m) => { const i = +m.month.slice(5) - 1, x = pl + sp * i + sp / 2, q = m.pct || 0, y = Yy(q);
      g += bar(x - bw / 2, bw, z, y, q >= 0 ? "var(--c1)" : "var(--neg)", `${MN[i]}\n${sg(q)}  ${lakh(m.net)}\n${m.days} trading days`) + T(x, q >= 0 ? y - 6 : y + 15, minus(q.toFixed(1)), "middle", "val") + T(x, q >= 0 ? z + 15 : z - 6, w < 460 ? MN[i][0] : MN[i]); });
    return svg(w, H, L(pl, z, w - pr, z, "var(--axis)") + g, "Net return for each month, in percent");
  }

  function hist(w, days) {
    const v = days.map((d) => d.pct), st = 0.25, lo = Math.floor(Math.min(...v) / st) * st, hi = Math.ceil((Math.max(...v) + 1e-9) / st) * st, n = Math.round((hi - lo) / st), bins = Array(n).fill(0);
    v.forEach((q) => { bins[Math.min(n - 1, Math.floor((q - lo) / st + 1e-9))]++; });
    const mu = sum(v) / v.length, sd = Math.sqrt(sum(v.map((q) => (q - mu) ** 2)) / (v.length - 1)), H = 250, pl = 28, pr = 6, t = 22, b = 26;
    const X = (q) => pl + ((q - lo) / (hi - lo)) * (w - pl - pr), mx = Math.max(...bins) * 1.08, Yy = (q) => t + (1 - q / mx) * (H - t - b); let g = "";
    ticks(0, mx, 4).forEach((q) => { if (q % 1 === 0) g += L(pl, Yy(q), w - pr, Yy(q), q ? "var(--grid)" : "var(--axis)") + T(pl - 6, Yy(q) + 4, q, "end"); });
    bins.forEach((c, i) => { if (!c) return; const a = lo + i * st, x = X(a) + 1; g += bar(x, X(a + st) - X(a) - 2, Yy(0), Yy(c), a >= 0 ? "var(--c1)" : "var(--neg)", `${minus(a.toFixed(2))}% to ${minus((a + st).toFixed(2))}%\n${c} ${c === 1 ? "day" : "days"}`); });
    let p = ""; for (let i = 0; i <= 80; i++) { const q = lo + ((hi - lo) * i) / 80; p += `${i ? "L" : "M"}${X(q).toFixed(1)},${Yy(v.length * st * phi((q - mu) / sd) / sd).toFixed(1)}`; }
    g += `<path d="${p}" fill="none" stroke="var(--text)" stroke-width="2" stroke-dasharray="5 4"/>`;
    for (let q = Math.ceil(lo); q <= hi; q++) g += T(X(q), H - 6, `${minus(q)}%`);
    g += T(w - pr, 12, `Average ${sg(mu)} a day, spread ${sd.toFixed(2)}%`, "end");
    return svg(w, H, g, "Histogram of daily returns with a normal curve");
  }

  function bridge(w, x, s) {
    // Index split in the sheet is net of charges, so it is shown as parts of the net result
    const st = [["Gross profit", 0, x.gross, "var(--c1)"], ["Charges", x.gross, x.gross + x.charges, "var(--neg)"], ["Net profit", 0, s.netPnl, "var(--c1)"]];
    const split = x.nifty != null && x.sensex != null && Math.abs(x.nifty + x.sensex - s.netPnl) < Math.max(100, Math.abs(s.netPnl) * 0.01);
    if (split) st.push(["from Nifty", 0, x.nifty, "var(--c1-soft)"], ["from Sensex", x.nifty, x.nifty + x.sensex, "var(--c1-soft)"]);
    const H = 250, t = 24, b = 26, all = st.flatMap((q) => [q[1], q[2]]), hi = Math.max(...all, 1), lo = Math.min(0, ...all), Yy = (q) => t + (1 - (q - lo) / (hi - lo)) * (H - t - b), sp = w / st.length, bw = Math.min(64, sp - 14); let g = "";
    st.forEach(([n, a, c, f], i) => { const cx = sp * i + sp / 2, y = Math.min(Yy(a), Yy(c)), h = Math.max(2, Math.abs(Yy(a) - Yy(c)));
      g += `<rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="4" fill="${f}" data-tip="${esc(n)}\n${lakh(c - a)}"/>` + T(cx, y - 7, minus(((c - a) / 1e5).toFixed(2)), "middle", "val") + T(cx, H - 6, w < 430 ? n.replace(" profit", "").replace("from ", "") : n);
      if (i < st.length - 1 && i !== 2) g += L(cx + bw / 2, Yy(c), cx + sp - bw / 2, Yy(c), "var(--axis)", 'stroke-dasharray="3 3"'); });
    return svg(w, H, L(0, Yy(0), w, Yy(0), "var(--axis)") + g, "Gross profit, charges and net profit, with the split by index");
  }

  function week(w, days) {
    const N = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], g5 = N.map((_, i) => days.filter((d) => (new Date(d.date).getUTCDay() + 6) % 7 === i));
    const v = g5.map((q) => (q.length ? sum(q.map((d) => d.pct)) / q.length : 0)), H = 250, t = 24, b = 24, hi = Math.max(0.05, ...v), lo = Math.min(0, ...v), Yy = (q) => t + (1 - (q - lo) / (hi - lo)) * (H - t - b - 18) , z = Yy(0), sp = w / 5; let g = "";
    v.forEach((q, i) => { const x = sp * i + sp / 2, y = Yy(q), d = g5[i], wr = d.length ? (d.filter((e) => e.pnl > 0).length / d.length) * 100 : 0;
      g += bar(x - 12, 24, z, y, q >= 0 ? "var(--c1)" : "var(--neg)", `${N[i]}\nAverage ${sg(q)}\n${d.length} days, ${wr.toFixed(0)}% winning`) + T(x, q >= 0 ? y - 6 : y + 15, sg(q), "middle", "val") + T(x, H - 5, w < 460 ? N[i].slice(0, 3) : N[i]); });
    return svg(w, H, L(0, z, w, z, "var(--axis)") + g, "Average daily return for each weekday");
  }

  function years(d) {
    const h = Y.history.slice(); if (d) h.push({ year: d.period.to.slice(0, 4), ret: d.stats.returnPct, dd: d.stats.maxDD, nifty: d.stats.niftyReturn, note: `To ${nice(d.period.to)}` });
    plot("c-years", (w) => {
      const H = 260, t = 22, b = 26, v = h.flatMap((q) => [q.ret, q.nifty || 0]), hi = Math.max(...v), lo = Math.min(0, ...v), Yy = (q) => t + (1 - (q - lo) / (hi - lo)) * (H - t - b - (lo < 0 ? 14 : 0)), z = Yy(0), sp = w / h.length, bw = Math.min(24, sp / 2 - 4); let g = "";
      h.forEach((q, i) => { const x = sp * i + sp / 2, tp = `${q.year}${q.note ? ` (${q.note})` : ""}\nSystem ${sg(q.ret, 1)}${q.nifty == null ? "" : `\nNifty 50 ${sg(q.nifty, 1)}`}\nMax drawdown ${q.dd.toFixed(1)}%`;
        g += bar(x - bw - 1, bw, z, Yy(q.ret), "var(--c1)", tp) + T(x - bw / 2 - 1, Yy(q.ret) - 6, q.ret.toFixed(w < 560 ? 0 : 1), "middle", "val");
        if (q.nifty != null) { g += bar(x + 1, bw, z, Yy(q.nifty), "var(--c0)", tp); if (w >= 560) g += T(x + bw / 2 + 2, q.nifty >= 0 ? Yy(q.nifty) - 6 : Yy(q.nifty) + 14, minus(q.nifty.toFixed(1))); }
        g += T(x, H - 5, w < 460 ? `’${q.year.slice(2)}` : q.year); });
      return svg(w, H, L(0, z, w, z, "var(--axis)") + g, "Annual return of the system and the Nifty 50, in percent");
    });
    $("t-years").innerHTML = `<table><thead><tr><th>Year</th><th class="n">System</th><th class="n">Nifty 50</th><th class="n">Difference, points</th><th class="n">Max drawdown</th><th>Note</th></tr></thead><tbody>${h.map((q) => `<tr><th>${q.year}</th><td class="n">${sg(q.ret, 1)}</td><td class="n">${q.nifty == null ? "—" : sg(q.nifty, 1)}</td><td class="n">${q.nifty == null ? "—" : sg(q.ret - q.nifty, 1).replace("%", "")}</td><td class="n">${q.dd.toFixed(1)}%</td><td>${esc(q.note || "")}</td></tr>`).join("")}</tbody></table>`;
  }

  function notes(d) {
    const s = d && d.stats, x = d && d.detail;
    const n = [
      ["Net return", s ? `Net profit of ${lakh(s.netPnl)} divided by average capital of ${lakh(s.avgCapital)}. Adding up the monthly returns instead gives ${x.sumMonthlyPct.toFixed(1)}%. The two differ because capital changed during the year.` : "Net profit divided by average capital for the year."],
      ["Maximum drawdown", s ? `The largest fall from an earlier high was ${lakh(s.maxDDRs)}, or ${s.maxDD.toFixed(1)}% of average capital. Measured on the capital in place on each day, the largest fall was ${(Math.round(x.maxDDOnCapital * 10) / 10).toFixed(1)}%.` : "The largest fall in profit from an earlier high, divided by average capital."],
      ["Daily and monthly returns", "Net profit for the day or month, divided by the capital in place at that time. Days without a trade are left out."],
      ["Charges and tax", "Results are after brokerage, exchange fees and other trading charges, and before income tax."],
      ["Nifty 50 comparison", "The change in the price index, without dividends. It is shown for context. Selling options carries different risks from owning shares."],
      ["Model limits", "Theoretical prices rest on assumptions about volatility and a bell-shaped spread of returns. Markets can move further and faster than that. Models on this page are illustrations, not advice."],
      ["Earlier years", "Results for 2019 to 2025 come from our own records and are not recalculated by this page."],
      ["Your results may differ", "Figures relate to specific accounts. Capital, timing, charges and taxes vary. Past performance does not guarantee future returns."],
    ];
    $("notes").innerHTML = n.map(([h, p]) => `<div><h3>${h}</h3><p>${esc(p)}</p></div>`).join("");
  }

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
      g += `<rect x="${pl + cw * i + 1}" y="${24 + j * rh + 1}" width="${cw - 2}" height="${rh - 2}" rx="4" fill="color-mix(in srgb, var(--c1) ${p.toFixed(0)}%, var(--card))" data-tip="Strike ${num(K)}, ${D[j]} ${D[j] === 1 ? "day" : "days"} left\nCall and put combined ${num(z, 1)}"/><text x="${pl + cw * i + cw / 2}" y="${24 + j * rh + rh / 2 + 4}" text-anchor="middle" pointer-events="none" style="fill:${p > 78 ? "#fff" : "var(--text)"}">${num(z)}</text>`; }); });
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
