// Live record: the charts in the Performance section of the home page.
// Data comes from /api/performance (your Google Sheet). Earlier years are in site.config.js → performance.history.
(function () {
  const { $, esc, MN, minus, sg, num, lakh, nice, sum, T, L, svg, bar, ticks, plot, showTip, hideTip, phi } = window.ProptionCharts;
  const history = window.SITE.performance.history || [];
  const fig = (id, title, text, h, full, extra = "", legend = "") => `<figure class="card sys-card${full ? " full" : ""}"><figcaption><h3>${title}</h3><p>${text}</p></figcaption>${legend}
    <div class="plot${id === "c-calendar" ? " scroll-x" : ""}" id="${id}" style="min-height:${h}px"><div class="plot-empty">Loading the record…</div></div>${extra}</figure>`;
  const table = (id) => `<details><summary>View as a table</summary><div class="tbl" id="${id}"></div></details>`;

  const html = (link = "") => `<div class="blk b-white"><div class="sys-grid">
    ${fig("c-equity", "Growth and drawdown", "Cumulative net return on average capital, with the fall from the latest high below it.", 424, true, "", '<div class="sys-legend" id="lg-equity"></div>')}
    ${fig("c-calendar", "Every day of the year", "One square for each trading day, as a percentage of the capital in place that day.", 150, true)}
  </div></div><div class="blk b-blue"><div class="sys-grid">
    ${fig("c-months", "Month by month", "Net return on that month’s capital.", 250, false, table("t-months"))}
    ${fig("c-hist", "Spread of daily results", "How often each size of day has happened, against a normal curve with the same average and spread.", 250, false)}
    ${fig("c-bridge", "From gross to net", "Where the year’s profit came from and what charges took, in ₹ lakh.", 250, false)}
    ${fig("c-week", "By day of the week", "Average result per trading day, on that day’s capital.", 250, false)}
  </div></div><div class="blk b-white"><div class="sys-grid">
    ${fig("c-years", "Year by year against the Nifty 50", "Annual net return beside the price change in the index.", 260, true, table("t-years"), '<div class="sys-legend"><span><i style="background:var(--c1)"></i>Our system</span><span><i style="background:var(--c0)"></i>Nifty 50</span></div>')}
  </div></div>
  <div class="blk b-blue"><div class="notes-top"><h3 class="sys-noteshead">How these numbers are calculated</h3>${link}</div><div class="sys-notes" id="notes"></div></div>`;

  function fail() {
    ["c-equity", "c-calendar", "c-months", "c-hist", "c-bridge", "c-week"].forEach((i) => { $(i).innerHTML = '<div class="plot-empty">Performance is temporarily unavailable. Please try again in a few minutes.</div>'; });
    $("t-months").parentElement.hidden = true; years(null); notes(null);
  }

  const seen = {};   // years already loaded, so the year-by-year chart can show them side by side
  function fill(d) {
    if (!d || !d.ok || !d.detail || !d.series.length) return fail();
    seen[d.period.to.slice(0, 4)] = d;
    $("t-months").parentElement.hidden = false;
    const s = d.stats, x = d.detail, bm = d.benchmark && d.benchmark.length ? d.benchmark : null;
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

  // Colour for a day: blend from the empty-cell colour to blue (gain) or orange (loss)
  const rgb = (name) => { const h = getComputedStyle(document.getElementById("performance") || document.documentElement).getPropertyValue(name).trim().replace("#", ""); return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)); };
  const mix = (v, mx) => { const p = 0.18 + 0.82 * Math.min(1, Math.abs(v) / mx), a = rgb("--cell"), b = rgb(v >= 0 ? "--c1" : "--neg"); return `rgb(${a.map((c, k) => Math.round(c + (b[k] - c) * p)).join(",")})`; };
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
    if (days.length < 5) return `<div class="plot-empty">The spread appears after a few more trading days.</div>`;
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
    const h = history.slice();
    const live = Object.values(seen); if (d && !live.includes(d)) live.push(d);
    live.sort((a, b) => a.period.to.localeCompare(b.period.to)).forEach((q) => {
      const yr = q.period.to.slice(0, 4), full = q.period.to.slice(5) >= "12-24";
      h.push({ year: yr, ret: q.stats.returnPct, dd: q.stats.maxDD, nifty: q.stats.niftyReturn, note: full ? "" : `To ${nice(q.period.to)}` });
    });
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

  function noteList(d) {
    const s = d && d.stats, x = d && d.detail;
    return [
      ["Net return", s ? `Net profit of ${lakh(s.netPnl)} divided by average capital of ${lakh(s.avgCapital)}. Adding up the monthly returns instead gives ${x.sumMonthlyPct.toFixed(1)}%. The two differ because capital changed during the year.` : "Net profit divided by average capital for the year."],
      ["Maximum drawdown", s ? `The largest fall from an earlier high was ${lakh(s.maxDDRs)}, or ${s.maxDD.toFixed(1)}% of average capital. Measured on the capital in place on each day, the largest fall was ${(Math.round(x.maxDDOnCapital * 10) / 10).toFixed(1)}%.` : "The largest fall in profit from an earlier high, divided by average capital."],
      ["Daily and monthly returns", "Net profit for the day or month, divided by the capital in place at that time. Days without a trade are left out."],
      ["Charges and tax", "Results are after brokerage, exchange fees and other trading charges, and before income tax."],
      ["Nifty 50 comparison", "The change in the price index, without dividends. It is shown for context. Selling options carries different risks from owning shares."],
      ["Earlier years", "Results for 2019 to 2025 come from our own records and are not recalculated here."],
      ["Your results may differ", "Figures relate to specific accounts. Capital, timing, charges and taxes vary. Past performance does not guarantee future returns."],
    ];
  }
  function notes(d) {
    $("notes").innerHTML = noteList(d).map(([h, p]) => `<div><h4>${h}</h4><p>${esc(p)}</p></div>`).join("");
  }

  window.ProptionRecord = { html, fill, fail, noteList };
})();
