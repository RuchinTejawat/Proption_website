// "Download brochure (PDF)": builds the PDF in the visitor's browser, new on every click.
// Numbers come from /api/performance (your Google Sheet). Text comes from about.html, research.html and
// site.config.js, so editing those also updates the brochure. Nothing here needs changing day to day.
(function () {
  const S = window.SITE, A4 = [595.28, 841.89], W = A4[0], H = A4[1], M = 44, CW = W - 2 * M;
  const root = document.currentScript.src.replace(/assets\/brochure\.js.*$/, "");
  const C = { ink: "#0f1b3d", text: "#3b4664", mute: "#66708c", line: "#dfe4f0", grid: "#e9edf6", axis: "#aab3c8", blue: "#1f5ae6", soft: "#b9cbf7", pale: "#f3f6fe", orange: "#c2571f", grey: "#8a93ab", cell: "#e9edf6", navy: "#0d1a3e", white: "#ffffff" };
  const js = (src) => new Promise((ok, no) => { const s = document.createElement("script"); s.src = root + src; s.onload = ok; s.onerror = () => no(new Error("Could not load " + src)); document.head.appendChild(s); });
  const get = async (u, how) => { const r = await fetch(root + u, { cache: "no-store" }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r[how](); };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const b64 = (buf) => { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192)); return btoa(s); };

  // ─── Latest numbers: never build a brochure without them ─────────────────
  async function live() {
    let last = null, err;
    for (let i = 0; i < 3; i++) {
      try { const d = await get("api/performance", "json"); if (d && d.ok && d.detail && d.series.length) { last = d; if (!d.stale) return d; } else err = new Error("no data"); } catch (e) { err = e; }
      await wait(2500);
    }
    if (last) return last; throw err;
  }
  let libs;
  const prepare = () => libs || (libs = (async () => {
    if (!window.jspdf) await js("assets/brochure/jspdf.umd.min.js");
    if (!window.ProptionCharts) await js("assets/charts.js?v=3");
    if (!window.ProptionRecord || !window.ProptionRecord.noteList) await js("assets/record.js?v=4");
    const f = await Promise.all(["inter-400", "inter-600", "poppins-600"].map((n) => get(`assets/brochure/${n}.ttf`, "arrayBuffer")));
    return f.map(b64);
  })().catch((e) => { libs = null; throw e; }));

  async function build() {
    const [fonts, d, aboutHtml, researchHtml] = await Promise.all([prepare(), live(), get("about", "text"), get("research", "text")]);
    const doc = new window.jspdf.jsPDF({ unit: "pt", format: "a4", compress: true });
    [["Inter", "normal"], ["Inter", "bold"], ["Poppins", "bold"]].forEach(([n, st], i) => { doc.addFileToVFS(`f${i}.ttf`, fonts[i]); doc.addFont(`f${i}.ttf`, n, st); });
    const { MN, minus, sg, num, lakh, nice, sum, ticks, phi } = window.ProptionCharts;
    const parse = (h) => new DOMParser().parseFromString(h, "text/html"), AB = parse(aboutHtml), RS = parse(researchHtml);
    const tx = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
    // Pages get rearranged, so find a card by its heading or its chart, not by the section it sits in. Missing text is logged.
    const found = (el, what) => { if (!el || !tx(el)) console.warn(`[site] brochure: "${what}" was not found on the page`); return el; };
    const card = (D, title) => found([...D.querySelectorAll(".card")].find((e) => tx(e.querySelector("h3")) === title), title);
    const one = (D, q) => tx(D.querySelector(q)), many = (D, q, ...parts) => [...D.querySelectorAll(q)].map((e) => parts.map((p) => tx(e.querySelector(p))));
    const s = d.stats, x = d.detail, bm = d.benchmark && d.benchmark.length ? d.benchmark : null, days = x.daily, yr = d.period.to.slice(0, 4);
    const stamp = new Date(d.updatedAt).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
    const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
    const inr = (v) => { const a = Math.abs(v), g = v < 0 ? "−" : ""; return a >= 1e7 ? `${g}₹${(a / 1e7).toFixed(2)} Cr` : a >= 1e5 ? `${g}₹${(a / 1e5).toFixed(2)} L` : `${g}₹${num(a)}`; };

    // ─── Drawing helpers ───────────────────────────────────────────────────
    let y = 0;
    const font = (f, z, c) => { doc.setFont(f === "h" ? "Poppins" : "Inter", f === "r" ? "normal" : "bold"); doc.setFontSize(z); doc.setTextColor(c); };
    const t = (str, X, Y, o = {}) => { font(o.f || "r", o.z || 9.5, o.c || C.text); doc.text(String(str), X, Y, { align: o.a || "left" }); };
    // Wrapped text; returns its height
    const p = (str, X, Y, w, o = {}) => { const z = o.z || 9.5, lh = o.lh || z * 1.5; font(o.f || "r", z, o.c || C.text); const l = doc.splitTextToSize(String(str), w); if (!o.dry) l.forEach((q, i) => doc.text(q, X, Y + i * lh)); return l.length * lh; };
    const wide = (str, f, z) => { font(f, z, C.ink); return doc.getTextWidth(String(str)); };
    const ln = (x1, y1, x2, y2, c = C.line, w = 0.6, dash) => { doc.setDrawColor(c); doc.setLineWidth(w); doc.setLineDashPattern(dash || [], 0); doc.line(x1, y1, x2, y2); if (dash) doc.setLineDashPattern([], 0); };
    const box = (X, Y, w, h, fill, r = 6, stroke) => { if (fill) doc.setFillColor(fill); if (stroke) { doc.setDrawColor(stroke); doc.setLineWidth(0.7); } doc.roundedRect(X, Y, w, h, Math.min(r, w / 2, h / 2), Math.min(r, w / 2, h / 2), fill && stroke ? "FD" : fill ? "F" : "S"); };
    const alpha = (a, fn) => { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: a })); fn(); doc.restoreGraphicsState(); };
    const poly = (pts, o) => { const rel = pts.slice(1).map((q, i) => [q[0] - pts[i][0], q[1] - pts[i][1]]); if (o.fill) doc.setFillColor(o.fill); if (o.line) { doc.setDrawColor(o.line); doc.setLineWidth(o.w || 1.3); doc.setLineJoin("round"); doc.setLineDashPattern(o.dash || [], 0); } doc.lines(rel, pts[0][0], pts[0][1], [1, 1], o.fill ? "F" : "S", !!o.fill); if (o.dash) doc.setLineDashPattern([], 0); };
    const bar = (X, w, y0, y1, c) => { doc.setFillColor(c); doc.rect(X, Math.min(y0, y1), w, Math.max(0.6, Math.abs(y1 - y0)), "F"); };
    const logo = (X, Y, z) => { box(X, Y, z, z, C.blue, z / 4); const k = z / 36, q = (a) => a.map(([m, n]) => [X + m * k, Y + n * k]); doc.setLineCap("round"); poly(q([[9, 23], [15, 17], [19, 21], [27, 13]]), { line: C.white, w: 2.6 * k }); poly(q([[22, 13], [27, 13], [27, 18]]), { line: C.white, w: 2.6 * k }); doc.setLineCap("butt"); };
    let part_ = "";
    const page = (part) => { part_ = part; doc.addPage(); logo(M, 30, 18); t(S.brand.name, M + 25, 43, { f: "b", z: 9.5, c: C.ink }); t(part, W - M, 43, { z: 9, c: C.mute, a: "right" }); ln(M, 58, W - M, 58); y = 98; };
    const need = (h) => { if (y + h > H - 50) page(part_); };   // start a new page when the next piece does not fit
    const h1 = (str, sub) => { y += p(str, M, y, CW, { f: "h", z: 23, c: C.ink, lh: 28 }) - 10; if (sub) y += p(sub, M, y + 3, CW * 0.88, { z: 10, c: C.mute, lh: 15 }) + 3; y += 14; };
    const h2 = (str, X = M, Y) => { t(str, X, Y == null ? y : Y, { f: "b", z: 12, c: C.ink }); if (Y == null) y += 8; };
    const legend = (items, X, Y) => items.forEach(([c, n]) => { box(X, Y - 6.5, 7.5, 7.5, c, 2); t(n, X + 11.5, Y, { z: 8.5 }); X += wide(n, "r", 8.5) + 28; });
    // Table: columns = [{ w, a, f }], first column is bold
    const table = (head, rows, cols, X = M, z = 9) => {
      const at = cols.reduce((a, c) => a.concat(a.at(-1) + c.w), [X]);
      const put = (c, i, Y, o) => (cols[i].a === "right" ? t(c, at[i + 1] - 4, Y, { ...o, a: "right" }) : p(c, at[i] + (i && cols[i - 1].a ? 16 : 0), Y, cols[i].w - 12, { ...o, lh: z * 1.4 }));
      const full = at.at(-1) - X; y += 8;
      if (head) { head.forEach((c, i) => put(c, i, y, { z: z - 0.5, c: C.mute })); y += 7; ln(X, y, X + full, y, C.axis); y += 13; } else y += 4;
      rows.forEach((r, k) => { const hh = Math.max(...r.map((c, i) => (cols[i].a === "right" ? z * 1.4 : p(c, 0, 0, cols[i].w - 12, { z, f: i ? "r" : "b", lh: z * 1.4, dry: true })))); need(hh); r.forEach((c, i) => put(c, i, y, { z, f: i ? "r" : "b", c: i ? C.text : C.ink })); y += hh - z * 1.4 + 6; if (k < rows.length - 1) ln(X, y, X + full, y); y += 13; });
    };
    // Heading and paragraph blocks in columns
    const blocks = (items, n, gap = 26, z = 9.3) => { const w = (CW - gap * (n - 1)) / n; for (let i = 0; i < items.length; i += n) { need(Math.max(...items.slice(i, i + n).map(([a, b]) => p(a, 0, 0, w, { f: "b", z: 10.5, lh: 14, dry: true }) + p(b, 0, 0, w, { z, dry: true })))); const hs = items.slice(i, i + n).map(([a, b], j) => { const X = M + j * (w + gap), hh = p(a, X, y, w, { f: "b", z: 10.5, c: C.ink, lh: 14 }); return hh + p(b, X, y + hh + 1, w, { z }); }); y += Math.max(...hs) + 13; } };
    const fine = (str) => { y += p(str, M, y, CW, { z: 8, c: C.mute, lh: 11.5 }) + 6; };

    // ─── Charts ────────────────────────────────────────────────────────────
    const T0 = Date.parse(d.series[0].date), T1 = Date.parse(d.series.at(-1).date);
    let pk = 0; const dd = d.series.map((q) => { pk = Math.max(pk, q.pct); return { date: q.date, v: q.pct - pk }; });
    function equity(X, Y, w, h1_, h2_) {
      const pl = 32, gx = (i) => X + pl + ((Date.parse(i) - T0) / (T1 - T0 || 1)) * (w - pl), all = d.series.concat(bm || []).map((q) => q.pct), lo = Math.min(0, ...all), hi = Math.max(1, ...all) * 1.05, mn = Math.min(-0.5, ...dd.map((q) => q.v)) * 1.08;
      const f1 = (v) => Y + (1 - (v - lo) / (hi - lo)) * h1_, top = Y + h1_ + 22, f2 = (v) => top + (v / mn) * h2_;
      ticks(lo, hi, 5).forEach((v) => { ln(X + pl, f1(v), X + w, f1(v), v ? C.grid : C.axis); t(`${minus(v)}%`, X + pl - 6, f1(v) + 3, { z: 8, c: C.mute, a: "right" }); });
      ticks(mn, 0, 2).forEach((v) => { ln(X + pl, f2(v), X + w, f2(v), v ? C.grid : C.axis); t(`${minus(v)}%`, X + pl - 6, f2(v) + 3, { z: 8, c: C.mute, a: "right" }); });
      const P = d.series.map((q) => [gx(q.date), f1(q.pct)]), D = dd.map((q) => [gx(q.date), f2(q.v)]);
      alpha(0.1, () => poly(P.concat([[P.at(-1)[0], f1(0)], [P[0][0], f1(0)]]), { fill: C.blue })); alpha(0.22, () => poly(D.concat([[D.at(-1)[0], top], [D[0][0], top]]), { fill: C.orange }));
      if (bm) poly(bm.map((q) => [gx(q.date), f1(q.pct)]), { line: C.grey, w: 1.2 });
      poly(P, { line: C.blue, w: 1.6 }); poly(D, { line: C.orange, w: 1 });
      for (let m = 0; m < 12; m++) { const i = `${yr}-${String(m + 1).padStart(2, "0")}-01`, q = Date.parse(i); if (q >= T0 - 6 * 864e5 && q <= T1 - 5 * 864e5) t(MN[m], Math.max(X + pl, gx(i)), top + h2_ + 13, { z: 8, c: C.mute }); }
    }
    function months(X, Y, w, h) {
      const v = x.months.map((m) => m.pct || 0), hi = Math.max(1, ...v), lo = Math.min(0, ...v), f = (q) => Y + 12 + (1 - (q - lo) / (hi - lo)) * (h - 24), z = f(0), sp = w / 12;
      ln(X, z, X + w, z, C.axis); x.months.forEach((m) => { const i = +m.month.slice(5) - 1, cx = X + sp * i + sp / 2, q = m.pct || 0, up = q >= 0; bar(cx - 9, 18, z, f(q), up ? C.blue : C.orange); t(minus(q.toFixed(1)), cx, up ? f(q) - 4 : f(q) + 10, { f: "b", z: 8, c: C.ink, a: "center" }); t(MN[i], cx, up ? z + 11 : z - 5, { z: 8, c: C.mute, a: "center" }); });
    }
    const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const mix = (v) => { const q = 0.18 + 0.82 * Math.min(1, Math.abs(v) / 2), a = rgb(C.cell), b = rgb(v >= 0 ? C.blue : C.orange); return "#" + a.map((c, k) => Math.round(c + (b[k] - c) * q).toString(16).padStart(2, "0")).join(""); };
    function calendar(X, Y, w) {
      const m = new Map(days.map((q) => [q.date, q])), j1 = Date.UTC(+yr, 0, 1), off = (new Date(j1).getUTCDay() + 6) % 7, pl = 24, c = (w - pl) / 53; let pm = -1;
      ["Mon", "", "Wed", "", "Fri"].forEach((n, i) => n && t(n, X, Y + 12 + i * c + c / 2 + 3, { z: 7.5, c: C.mute }));
      for (let q = j1; q <= Date.UTC(+yr, 11, 31); q += 864e5) { const dt = new Date(q), wd = (dt.getUTCDay() + 6) % 7; if (wd > 4) continue; const wi = Math.floor(((q - j1) / 864e5 + off) / 7), cx = X + pl + wi * c, r = m.get(dt.toISOString().slice(0, 10)); if (dt.getUTCMonth() !== pm) { pm = dt.getUTCMonth(); t(MN[pm], cx, Y + 6, { z: 7.5, c: C.mute }); } box(cx + 0.6, Y + 12 + wd * c + 0.6, c - 1.2, c - 1.2, r ? mix(r.pct) : C.cell, 1.5); }
      const ly = Y + 12 + 5 * c + 9; t("−2%", X + pl, ly + 7, { z: 7.5, c: C.mute }); [-2, -1.3, -0.6, 0, 0.6, 1.3, 2].forEach((v, i) => box(X + pl + 22 + i * 11, ly, 9.5, 8.5, v ? mix(v) : C.cell, 1.5)); t("+2% or more", X + pl + 22 + 80, ly + 7, { z: 7.5, c: C.mute }); return 12 + 5 * c + 20;
    }
    function hist(X, Y, w, h) {
      const v = days.map((q) => q.pct), st = 0.25, lo = Math.floor(Math.min(...v) / st) * st, hi = Math.ceil((Math.max(...v) + 1e-9) / st) * st, n = Math.round((hi - lo) / st), b = Array(n).fill(0); v.forEach((q) => { b[Math.min(n - 1, Math.floor((q - lo) / st + 1e-9))]++; });
      const mu = sum(v) / v.length, sd = Math.sqrt(sum(v.map((q) => (q - mu) ** 2)) / (v.length - 1)), mx = Math.max(...b) * 1.08, pl = 18, gx = (q) => X + pl + ((q - lo) / (hi - lo)) * (w - pl), f = (q) => Y + (1 - q / mx) * h;
      ticks(0, mx, 4).forEach((q) => { if (q % 1 === 0) { ln(X + pl, f(q), X + w, f(q), q ? C.grid : C.axis); t(q, X + pl - 5, f(q) + 3, { z: 7.5, c: C.mute, a: "right" }); } });
      b.forEach((c, i) => { if (c) { const a = lo + i * st; bar(gx(a) + 0.7, gx(a + st) - gx(a) - 1.4, f(0), f(c), a >= -1e-9 ? C.blue : C.orange); } });
      poly(Array.from({ length: 61 }, (_, i) => { const q = lo + ((hi - lo) * i) / 60; return [gx(q), f((v.length * st * phi((q - mu) / sd)) / sd)]; }), { line: C.ink, w: 1.1, dash: [3, 2.5] });
      for (let q = Math.ceil(lo); q <= hi; q++) t(`${minus(q)}%`, gx(q), Y + h + 11, { z: 7.5, c: C.mute, a: "center" }); return `Average ${sg(mu)} a day, spread ${sd.toFixed(2)}%. Dashed line: normal curve.`;
    }
    function week(X, Y, w, h) {
      const N = ["Mon", "Tue", "Wed", "Thu", "Fri"], v = N.map((_, i) => { const a = days.filter((q) => (new Date(q.date).getUTCDay() + 6) % 7 === i).map((q) => q.pct); return a.length ? sum(a) / a.length : 0; }), hi = Math.max(0.05, ...v), lo = Math.min(0, ...v), f = (q) => Y + 10 + (1 - (q - lo) / (hi - lo)) * (h - 22), z = f(0), sp = w / 5;
      ln(X, z, X + w, z, C.axis); v.forEach((q, i) => { const cx = X + sp * i + sp / 2, up = q >= 0; bar(cx - 10, 20, z, f(q), up ? C.blue : C.orange); t(sg(q), cx, up ? f(q) - 4 : f(q) + 10, { f: "b", z: 8, c: C.ink, a: "center" }); t(N[i], cx, Y + h + 11, { z: 8, c: C.mute, a: "center" }); });
    }
    function bridge(X, Y, w, h) {
      const st = [["Gross", 0, x.gross, C.blue], ["Costs", x.gross, x.gross + x.charges, C.orange], ["Net", 0, s.netPnl, C.blue]]; if (x.nifty != null && x.sensex != null && Math.abs(x.nifty + x.sensex - s.netPnl) < Math.max(100, Math.abs(s.netPnl) * 0.01)) st.push(["Nifty", 0, x.nifty, C.soft], ["Sensex", x.nifty, x.nifty + x.sensex, C.soft]);
      const all = st.flatMap((q) => [q[1], q[2]]), hi = Math.max(1, ...all), lo = Math.min(0, ...all), f = (q) => Y + 10 + (1 - (q - lo) / (hi - lo)) * (h - 10), sp = w / st.length; ln(X, f(0), X + w, f(0), C.axis);
      st.forEach(([n, a, b, c], i) => { const cx = X + sp * i + sp / 2; { const bw = Math.min(30, sp - 9); bar(cx - bw / 2, bw, f(a), f(b), c); }; t(minus(((b - a) / 1e5).toFixed(2)), cx, Math.min(f(a), f(b)) - 4, { f: "b", z: 8, c: C.ink, a: "center" }); t(n, cx, Y + h + 11, { z: 8, c: C.mute, a: "center" }); });
    }
    const hy = (S.performance.history || []).concat({ year: yr, ret: s.returnPct, dd: s.maxDD, nifty: s.niftyReturn, note: `To ${nice(d.period.to)}` });
    function years(X, Y, w, h) {
      const v = hy.flatMap((q) => [q.ret, q.nifty || 0]), hi = Math.max(...v), lo = Math.min(0, ...v), f = (q) => Y + 10 + (1 - (q - lo) / (hi - lo)) * (h - (lo < 0 ? 24 : 10)), z = f(0), sp = w / hy.length; ln(X, z, X + w, z, C.axis);
      hy.forEach((q, i) => { const cx = X + sp * i + sp / 2; [[q.ret, -19, C.blue, 1], [q.nifty, 1, C.grey, 0]].forEach(([u, o, c, b]) => { if (u == null) return; bar(cx + o, 18, z, f(u), c); t(minus(u.toFixed(1)), cx + o + 9, u >= 0 ? f(u) - 4 : f(u) + 9, { f: b ? "b" : "r", z: 8, c: b ? C.ink : C.mute, a: "center" }); }); t(q.year, cx, Y + h + 11, { z: 8.5, c: C.mute, a: "center" }); });
    }

    // ─── Pricing model (same maths as the Research page) ───────────────────
    const cdf = (v) => { const z = Math.abs(v) / Math.SQRT2, q = 1 / (1 + 0.3275911 * z), e = 1 - ((((1.061405429 * q - 1.453152027) * q + 1.421413741) * q - 0.284496736) * q + 0.254829592) * q * Math.exp(-z * z); return v >= 0 ? (1 + e) / 2 : (1 - e) / 2; };
    const sdp = (a, v, n) => a * (v / 100) * Math.sqrt(n / 365), price = (a, K, v, n, k) => { const z = sdp(a, v, n), q = (k * (a - K)) / z; return k * (a - K) * cdf(q) + z * phi(q); };
    const Y_ = S.system, E = Y_.example, both = (K, n) => price(E.spot, K, E.vix, n, 1) + price(E.spot, K, E.vix, n, -1);

    // ─── 1. Cover ──────────────────────────────────────────────────────────
    doc.setFillColor(C.navy); doc.rect(0, 0, W, H, "F");
    logo(M, 52, 34); t(S.brand.name, M + 46, 75, { f: "b", z: 15, c: C.white });
    y = 190; y += p("Proption Quant Intraday System", M, y, 440, { f: "h", z: 40, c: C.white, lh: 47 });
    p("About us, our research and our performance", M, y - 8, 420, { z: 14, c: "#b8c6ee" });
    { const cy = 390, ch = 190, all = d.series.concat(bm || []).map((q) => q.pct), lo = Math.min(0, ...all), hi = Math.max(1, ...all), gx = (i) => M + ((Date.parse(i) - T0) / (T1 - T0 || 1)) * CW, f = (v) => cy + (1 - (v - lo) / (hi - lo)) * ch, P = d.series.map((q) => [gx(q.date), f(q.pct)]);
      ln(M, f(0), W - M, f(0), "#3c4f86", 0.7); alpha(0.25, () => poly(P.concat([[P.at(-1)[0], f(0)], [P[0][0], f(0)]]), { fill: "#4b82ff" })); if (bm) poly(bm.map((q) => [gx(q.date), f(q.pct)]), { line: "#8794bd", w: 1.2 }); poly(P, { line: "#6f9bff", w: 2 });
      t(`Cumulative net return in ${yr}: our system ${sg(s.returnPct)}${bm ? `, Nifty 50 ${sg(bm.at(-1).pct)} (grey)` : ""}`, M, cy + ch + 22, { z: 9, c: "#b8c6ee" }); }
    [[`${s.returnPct.toFixed(2)}%`, `Net return in ${yr}`], [`${s.maxDD.toFixed(2)}%`, "Maximum drawdown"], [Number(s.sharpe).toFixed(2), "Sharpe ratio"], [String(s.tradingDays), "Trading days"]].forEach(([v, k], i) => { const X = M + (CW / 4) * i; t(v, X, 672, { f: "h", z: 23, c: C.white }); t(k, X, 690, { z: 9.5, c: "#b8c6ee" }); });
    ln(M, 722, W - M, 722, "#3c4f86"); t(`Prepared ${today}. Trading record to ${nice(d.period.to)}.`, M, 742, { z: 9, c: "#d5ddf5" });
    p("Return and drawdown are measured on average capital, after charges and before tax. Past performance does not guarantee future returns. Proption Fintech is not a SEBI-registered entity; see the last page.", M, 758, CW, { z: 8.5, c: "#b8c6ee", lh: 12.5 });

    // ─── 2. About us ───────────────────────────────────────────────────────
    page("About us"); const intro = [...AB.querySelectorAll(".sys-top p")]; found(intro[0], "About us introduction"); h1(one(AB, ".sys-top h1"), tx(intro[0]));
    if (intro[1]) y += p(tx(intro[1]), M, y - 6, CW * 0.94, { z: 10, lh: 15 }) + 10;
    h2("What we do"); y += 14; blocks(many(AB, "#work .ab-three > div", "h3", "p"), 3); y += 5;
    // Core system. (The risk limits have their own page in the Research part.)
    h2(one(AB, "#core-system h2")); y += 12; y += p(one(AB, "#core-system .ab-body"), M, y, CW, { z: 9.3 }) + 7;
    { const g = 26, w = (CW - g) / 2, y0 = y; y += Math.max(...[...AB.querySelectorAll("#core-system .sys-card")].map((e, i) => { const X = M + i * (w + g); let k = y0; t(one(e, "h3"), X, k, { f: "b", z: 10.5, c: C.ink }); k += 16; e.querySelectorAll("li").forEach((l) => { doc.setFillColor(C.blue); doc.circle(X + 2.5, k - 3, 1.7, "F"); k += p(tx(l), X + 11, k, w - 14, { z: 9.2, lh: 13 }) + 3; }); return k - y0; })) + 9; }
    need(95); h2(one(AB, "#adapting h2")); y += 14; blocks(many(AB, "#adapting .ab-three > div", "h3", "p"), 3); y += 3;
    need(82); h2(one(AB, "#principles h2")); y += 13; blocks(many(AB, "#principles .sys-notes > div", "h4", "p"), 4, 16, 8.8);

    // ─── 3. How we work ────────────────────────────────────────────────────
    page("About us"); h1(one(AB, "#research h2"), one(AB, "#research .sub"));
    { const y0 = y, w = (CW - 28) / 2; h2("What we test"); table(null, many(AB, "#research tbody tr", "th", "td"), [{ w: 66 }, { w: w - 66 }]); const yl = y; y = y0; h2("What we ask before trusting a result", M + w + 28, y); y += 20;
      many(AB, ".ab-ask li", "strong", "span").forEach(([a, b], i) => { const X = M + w + 28; t(i + 1, X, y, { f: "b", z: 9.5, c: C.blue }); t(a, X + 15, y, { f: "b", z: 9.5, c: C.ink }); y += p(b, X + 15, y + 13, w - 15, { z: 9, c: C.mute, lh: 12.5 }) + 21; }); y = Math.max(y, yl) + 2; }
    fine(one(AB, "#research .fine")); y += 17;
    y += p(one(AB, "#technology h2"), M, y, CW, { f: "h", z: 18, c: C.ink }) - 11; y += p(one(AB, "#technology .sub"), M, y + 2, CW * 0.9, { z: 9.5, c: C.mute }) + 4;
    { const w1 = CW - 136, L_ = [...AB.querySelectorAll(".ab-stack > *")], y0 = y - 6; y = y0; box(M, y, CW, L_.length * 37 + 18, C.pale, 10); y += 14;
      L_.forEach((e, i) => { if (e.classList.contains("ab-row")) { const k = [...e.children], w = (w1 - 24 - 8 * (k.length - 1)) / k.length; k.forEach((c, j) => { box(M + 12 + j * (w + 8), y, w, 28, C.white, 5, C.line); t(tx(c), M + 12 + j * (w + 8) + w / 2, y + 17.5, { f: "b", z: 8.5, c: C.ink, a: "center" }); }); }
        else { const key = e.classList.contains("key"); box(M + 12, y, w1 - 24, 28, key ? C.blue : C.white, 5, key ? C.blue : C.line); t(one(e, "strong"), M + 22, y + 17.5, { f: "b", z: 9, c: key ? C.white : C.ink }); p(one(e, "span"), M + 112, y + 12, w1 - 146, { z: 7.6, c: key ? C.white : C.mute, lh: 9.6 }); }
        if (i < L_.length - 1) { const cx = M + w1 / 2; poly([[cx - 3, y + 31], [cx, y + 34], [cx + 3, y + 31]], { line: C.blue, w: 1.2 }); } y += 37; });
      const X = M + w1 - 2, hh = L_.length * 37 - 12; box(X, y0 + 14, 126, hh, C.white, 5, C.blue); t(one(AB, ".ab-watch strong"), X + 12, y0 + 33, { f: "b", z: 9, c: C.ink }); [...AB.querySelectorAll(".ab-watch span")].forEach((e, i) => t(tx(e), X + 12, y0 + 54 + i * 22, { z: 8.5 })); y += 24; }
    blocks(many(AB, "#technology .sys-notes > div", "h4", "p"), 2);

    // ─── 4. Team ───────────────────────────────────────────────────────────
    page("About us"); h1(one(AB, "#team h2"), one(AB, "#team .sub"));
    const ini = (n) => n.replace(/^CA\s+/, "").split(/\s+/).map((q) => q[0]).slice(0, 2).join("").toUpperCase();
    // Photo from assets/team, cropped to a square with rounded corners; initials if there is no photo yet
    const pic = (u) => new Promise((ok) => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = root + u; });
    const face = async (q, X, Y, z) => {
      const list = !q.photo ? [] : /\.\w+$/.test(q.photo) ? [q.photo] : ["jpg", "jpeg", "png", "webp"].map((e) => `${q.photo}.${e}`);
      for (const u of list) {
        const m = await pic(u); if (!m) continue;
        const N_ = 480, k = Math.min(m.naturalWidth, m.naturalHeight), cv = document.createElement("canvas"), g = cv.getContext("2d"), r = N_ * 0.08; cv.width = cv.height = N_;
        g.fillStyle = "#fff"; g.fillRect(0, 0, N_, N_); g.beginPath(); g.moveTo(r, 0); g.arcTo(N_, 0, N_, N_, r); g.arcTo(N_, N_, 0, N_, r); g.arcTo(0, N_, 0, 0, r); g.arcTo(0, 0, N_, 0, r); g.clip();
        g.drawImage(m, (m.naturalWidth - k) / 2, (m.naturalHeight - k) * 0.12, k, k, 0, 0, N_, N_);   // keeps a little more of the top, where faces are
        doc.addImage(cv.toDataURL("image/jpeg", 0.88), "JPEG", X, Y, z, z, u, "FAST"); return;
      }
      box(X, Y, z, z, C.pale, 8); t(ini(q.name), X + z / 2, Y + z / 2 + z * 0.12, { f: "b", z: z * 0.33, c: C.blue, a: "center" });
    };
    const person = async (q, X, w, z, dry) => { const tw = w - z - 14, Xt = X + z + 14; let k = y + 11; if (!dry) { await face(q, X, y, z); t(q.name, Xt, k, { f: "b", z: 12, c: C.ink }); } k += 5; k += p(q.role, Xt, k + 9, tw, { f: "b", z: 8.6, c: C.blue, lh: 12, dry }); if (!dry) t(q.exp, Xt, k + 9, { z: 8.6, c: C.mute }); k += 17; k += p(q.bio, Xt, k + 9, tw, { z: 9.4, lh: 14, dry }) + 8; for (let i = 0; i < q.points.length; i += 2) { const hs = q.points.slice(i, i + 2).map((v, n) => { const cx = Xt + n * (tw / 2), cy = k + 9; if (!dry) { doc.setFillColor(C.blue); doc.circle(cx + 2.5, cy - 3, 1.7, "F"); } return p(v, cx + 11, cy, tw / 2 - 16, { z: 9, c: C.ink, lh: 12.5, dry }); }); k += Math.max(...hs) + 4.5; } return Math.max(k - y, z); };
    for (const q of S.about.team) { const z = 96; need(await person(q, M, CW, z, true)); y += await person(q, M, CW, z); y += 16; ln(M, y, W - M, y); y += 24; }

    // ─── 5. Research: pricing model ────────────────────────────────────────
    page("Research"); h1(one(RS, "#model h2"), one(RS, "#model .sub"));
    { const F = Y_.flow || [], w = CW / 3; F.forEach(([a, b], i) => { const X = M + (i % 3) * w, Y = y + Math.floor(i / 3) * 62; doc.setFillColor(C.blue); doc.circle(X + 8, Y + 1, 8, "F"); t(i + 1, X + 8, Y + 4, { f: "b", z: 8.5, c: C.white, a: "center" }); t(a, X + 23, Y + 4, { f: "b", z: 10, c: C.ink }); p(b, X + 23, Y + 18, w - 36, { z: 8.6, c: C.mute, lh: 12 }); }); y += Math.ceil(F.length / 3) * 62 + 8; }
    h2("Probability of each close, and what the options pay"); y += 10; y += p(`${E.title}, at-the-money strike. India VIX ${E.vix}%, ${E.days} days left.`, M, y, CW, { z: 8.8, c: C.mute }) + 2;
    { const Sx = E.spot, K = Math.round(Sx / 100) * 100, z = sdp(Sx, E.vix, E.days), R = 3.2 * z, n = 41, h = 165, gx = (v) => M + ((v - Sx + R) / (2 * R)) * CW, b = y + h; for (let i = 0; i < n; i++) { const a = Sx - R + (2 * R * i) / n, m = a + R / n; bar(gx(a) + 0.8, CW / n - 1.6, b, b - (phi((m - Sx) / z) / phi(0)) * h * 0.94, C.soft); }
      const ym = R + Math.abs(Sx - K), f = (v) => b - (v / ym) * h; poly([[gx(Sx - R), f(K - Sx + R)], [gx(K), b]], { line: "#0b8a63", w: 1.7 }); poly([[gx(K), b], [gx(Sx + R), f(Sx + R - K)]], { line: C.orange, w: 1.7 }); ln(M, b, W - M, b, C.axis); ln(gx(Sx), y, gx(Sx), b, C.axis, 0.7, [3, 3]); [-2, -1, 0, 1, 2].forEach((q) => t(num(Sx + q * z), gx(Sx + q * z), b + 12, { z: 8, c: C.mute, a: "center" })); y = b + 30; legend([[C.soft, "Probability of each close"], [C.orange, "Call payoff"], ["#0b8a63", "Put payoff"]], M, y); y += 34; }
    h2("The formulas"); const FC = card(RS, "The formulas");
    { const rows = [...(FC ? FC.querySelectorAll("tbody tr") : [])], w = [112, 212]; y += 18; rows.forEach((r, i) => { const c = r.children; t(tx(c[0]), M, y, { f: "b", z: 9, c: C.ink }); let X = M + w[0]; c[1].childNodes.forEach((q) => { const sb = q.nodeName === "SUB", str = q.textContent, z = sb ? 6.4 : 9.2; t(str, X, y + (sb ? 2 : 0), { z, c: C.ink }); X += wide(str, "r", z); }); const hh = p(tx(c[2]), M + w[0] + w[1], y, CW - w[0] - w[1], { z: 9, lh: 12.6 }); y += hh - 12.6 + 7; if (i < rows.length - 1) ln(M, y, W - M, y); y += 13; }); y += 4; }
    { const f = FC && FC.querySelector(".fine"); if (f) fine(tx(f)); }

    // ─── 6. Research: prices, position ─────────────────────────────────────
    page("Research"); h1("From price to position", one(RS, "#position .sub"));
    h2("Market price against model price"); y += 10; y += p(`${E.title}. Call and put combined, in index points, with the gap above each pair.`, M, y, CW, { z: 8.8, c: C.mute }) + 4;
    { const R = E.rows.map(([K, c, q]) => [K, c + q, both(K, E.days)]), all = R.flatMap((r) => [r[1], r[2]]), lo = Math.floor(Math.min(...all) / 25 - 0.4) * 25, hi = Math.ceil(Math.max(...all) / 25) * 25, h = 150, pl = 28, f = (v) => y + 12 + (1 - (v - lo) / (hi - lo)) * h, sp = (CW - pl) / R.length;
      ticks(lo, hi, 4).forEach((v) => { ln(M + pl, f(v), W - M, f(v), C.grid); t(num(v), M + pl - 6, f(v) + 3, { z: 8, c: C.mute, a: "right" }); }); R.forEach(([K, a, m], i) => { const cx = M + pl + sp * i + sp / 2; ln(cx, f(a), cx, f(m), C.axis, 2); [[m, C.blue], [a, C.orange]].forEach(([v, c]) => { doc.setFillColor(c); doc.circle(cx, f(v), 4, "F"); }); t(`${a > m ? "+" : ""}${num(a - m)}`, cx, Math.min(f(a), f(m)) - 8, { f: "b", z: 8.5, c: C.ink, a: "center" }); t(num(K), cx, y + h + 27, { z: 8, c: C.mute, a: "center" }); }); y += h + 48; legend([[C.orange, "Market"], [C.blue, "Model"]], M, y); y += 16; }
    { const g = RS.querySelector("#c-gap"), f = found(g && g.closest("figure").querySelector(".fine"), "note under market price against model price"); if (f) fine(tx(f)); y += 22; }
    { const Sx = E.spot, z = sdp(Sx, E.vix, E.days), r = (v) => Math.round(v / 100) * 100, c1 = r(Sx + 0.3 * z), p1 = r(Sx - 0.3 * z), c2 = r(c1 + 2 * z), p2 = r(p1 - 2 * z), pr = (K, k) => price(Sx, K, E.vix, E.days, k), cr = pr(c1, 1) + pr(p1, -1) - pr(c2, 1) - pr(p2, -1), pay = (v) => cr - Math.max(v - c1, 0) + Math.max(v - c2, 0) - Math.max(p1 - v, 0) + Math.max(p2 - v, 0), mxL = Math.max(c2 - c1, p1 - p2) - cr, bu = c1 + cr, bl = p1 - cr;
      h2("Shape of a hedged position"); y += 10; y += p(`Example priced by the model: sell the ${num(p1)} put and ${num(c1)} call, buy the ${num(p2)} put and ${num(c2)} call.`, M, y, CW, { z: 8.8, c: C.mute }) + 12;
      const h = 150, lo = p2 - 0.5 * z, hi = c2 + 0.5 * z, gx = (v) => M + ((v - lo) / (hi - lo)) * CW, f = (v) => y + ((cr - v) / (cr + mxL)) * h, o = f(0), pts = [lo, p2, p1, c1, c2, hi].map((v) => [gx(v), f(pay(v))]);
      alpha(0.16, () => { poly([[gx(bl), o], pts[2], pts[3], [gx(bu), o]], { fill: C.blue }); poly([pts[0], pts[1], [gx(bl), o], [pts[0][0], o]], { fill: C.orange }); poly([[gx(bu), o], pts[4], pts[5], [pts[5][0], o]], { fill: C.orange }); });
      ln(M, o, W - M, o, C.axis); ln(gx(Sx), y, gx(Sx), y + h, C.axis, 0.7, [3, 3]); poly(pts, { line: C.ink, w: 1.7 }); t(`Maximum profit ${num(cr)}`, gx((p1 + c1) / 2), y - 5, { f: "b", z: 8.5, c: C.ink, a: "center" }); t(`Loss capped at ${num(mxL)}`, gx(p2) + 30, y + h - 6, { f: "b", z: 8.5, c: C.ink }); t(num(bl), gx(bl) - 5, o - 5, { z: 8, c: C.mute, a: "right" }); t(num(bu), gx(bu) + 5, o - 5, { z: 8, c: C.mute }); [[p2, num(p2)], [Sx, `Index ${num(Sx)}`], [c2, num(c2)]].forEach(([v, n]) => t(n, gx(v), y + h + 14, { z: 8, c: C.mute, a: "center" })); y += h + 32; }
    fine("Index points. The model shows what the premium is worth on these assumptions. It is an illustration, not a trade recommendation.");

    // ─── 7. Research: risk limits ──────────────────────────────────────────
    page("Research"); h1(one(RS, "#risk h2"), one(RS, "#risk .sub")); y -= 8;
    table(["Limit", "Rule", "What it protects against"], Y_.risk, [{ w: 105 }, { w: 225 }, { w: CW - 330 }], M, 9.4); y += 14;
    RS.querySelectorAll("#risk .sys-note").forEach((n) => { const a = one(n, "h3"), b = one(n, "p"), hh = p(b, 0, 0, CW - 36, { z: 9.4, dry: true }); box(M, y, CW, hh + 44, C.pale, 8); t(a, M + 18, y + 24, { f: "b", z: 11, c: C.ink }); p(b, M + 18, y + 41, CW - 36, { z: 9.4 }); y += hh + 60; });

    // ─── 8. Performance ────────────────────────────────────────────────────
    const N = window.ProptionRecord.noteList(d);
    page("Performance"); h1("Performance", `Net results from 1 January ${yr} to ${nice(d.period.to)}, after all charges, including every losing day.`);
    { const w = CW / 4, K = [["Net return", `${s.returnPct.toFixed(2)}%`], ["Net profit", inr(s.netPnl)], ["Maximum drawdown", `${s.maxDD.toFixed(2)}%`], ["Sharpe ratio", Number(s.sharpe).toFixed(2)], ["Winning days", `${Number(s.winRate).toFixed(1)}%`], ["Average win to loss", Number(s.avgRR).toFixed(2)], ["Trading days", s.tradingDays], ["Average capital", inr(s.avgCapital)]]; box(M, y - 4, CW, 106, C.pale, 10); K.forEach(([k, v], i) => { const X = M + 16 + (i % 4) * w, Y = y + 24 + Math.floor(i / 4) * 47; t(v, X, Y, { f: "h", z: 15, c: C.ink }); t(k, X, Y + 13, { z: 8.4, c: C.mute }); }); y += 134; }
    h2("Growth and drawdown"); y += 12; legend([[C.blue, `Our system ${sg(s.returnPct)}`]].concat(bm ? [[C.grey, `Nifty 50 ${sg(bm.at(-1).pct)}`]] : [], [[C.orange, "Drawdown"]]), M, y); y += 14; equity(M, y, CW, 180, 58); y += 180 + 22 + 58 + 46;
    h2("Month by month"); y += 10; t("Net return on that month’s capital, in percent.", M, y, { z: 8.8, c: C.mute }); y += 8; months(M, y, CW, 122);

    // ─── 9. Performance detail ─────────────────────────────────────────────
    page("Performance"); h1("The record in detail"); h2("Every day of the year"); y += 10; t("One square for each trading day, as a percentage of the capital in place that day.", M, y, { z: 8.8, c: C.mute }); y += 14; y += calendar(M, y, CW) + 26;
    { const g = 24, w = (CW - 2 * g) / 3, X2 = M + w + g, X3 = X2 + w + g, y0 = y; h2("Spread of daily results", M, y0); h2("By day of the week", X2, y0); h2("Gross to net, ₹ lakh", X3, y0); y += 20; const note = hist(M, y, w, 112); week(X2, y - 6, w, 118); bridge(X3, y - 6, w, 118); y += 138; p(note, M, y, w, { z: 8, c: C.mute, lh: 11 }); p("Average result per trading day, on that day’s capital.", X2, y, w, { z: 8, c: C.mute, lh: 11 }); p("Net profit is split by index in the light bars.", X3, y, w, { z: 8, c: C.mute, lh: 11 }); y += 44; }
    h2("Monthly results"); table(["Month", "Capital, ₹", "Gross, ₹", "Charges, ₹", "Net, ₹", "Return"], x.months.map((m) => [MN[+m.month.slice(5) - 1], m.capital ? num(m.capital) : "—", num(m.gross), num(m.charges), num(m.net), m.pct == null ? "—" : sg(m.pct)]), [{ w: 72 }].concat(Array(5).fill({ w: (CW - 72) / 5, a: "right" })), M, 8.4);

    // ─── 10. Years ─────────────────────────────────────────────────────────
    page("Performance"); h1("Year by year"); legend([[C.blue, "Our system"], [C.grey, "Nifty 50 price index"]], M, y - 4); y += 8; years(M, y, CW, 135); y += 164;
    table(["Year", "System", "Nifty 50", "Max drawdown", "Note"], hy.map((q) => [q.year, sg(q.ret, 1), q.nifty == null ? "—" : sg(q.nifty, 1), `${q.dd.toFixed(1)}%`, q.note || ""]), [{ w: 56 }, { w: 66, a: "right" }, { w: 72, a: "right" }, { w: 92, a: "right" }, { w: CW - 286 }].map((c, i) => (i === 4 ? { w: c.w } : c)), M, 8.8);
    y += 12; h2("How these numbers are calculated"); y += 14; blocks(N, 2, 26, 8.6);

    // ─── 11. Registration and contact ──────────────────────────────────────
    page("Important information"); h1("Registration, risk and contact"); h2("Registration status"); y += 12; y += p(tx(parse(S.footer.regulatory).body), M, y, CW) + 18;
    h2("Risk"); y += 12; y += p("Trading in options carries a high risk of loss, and option sellers can lose more than the premium they receive. Hedges, stops and limits reduce risk but do not remove it. A stop can fill at a worse price than planned, and some days have closed past the daily limit.", M, y, CW) + 8; y += p("Past performance does not guarantee future returns. Figures relate to specific accounts. Your results may differ with capital, timing, charges and taxes. Results for earlier years come from our own records.", M, y, CW) + 18;
    h2("About this brochure"); y += 12; y += p(`This brochure is for information only. It is not investment advice, a recommendation to trade, or an offer to manage money. It was created on ${today} using trading records last updated on ${stamp}. Please download a new copy for the latest figures.`, M, y, CW) + 18;
    h2("Standard disclaimer"); y += 12; y += p(S.footer.standardDisclaimer, M, y, CW) + 18;
    h2("Investor grievance"); y += 12; y += p(`Please write to ${S.contact.email}. For grievances about the SEBI Registered Research Analyst, you can also use SEBI SCORES (scores.sebi.gov.in) or the Online Dispute Resolution portal (smartodr.in).`, M, y, CW) + 28;
    box(M, y, CW, 122, C.navy, 12); t("Talk to us", M + 24, y + 38, { f: "h", z: 18, c: C.white }); [S.contact.phone, S.contact.email, S.contact.address, "proption.in"].forEach((q, i) => t(q, M + 24, y + 60 + i * 15, { z: 9.5, c: "#d5ddf5" })); doc.link(M + 24, y + 96, 80, 14, { url: "https://www.proption.in" });
    { const w = 128, X = W - M - 24 - w, Y = y + 46; box(X, Y, w, 32, C.blue, 16); t("Book a call", X + w / 2, Y + 20, { f: "b", z: 10.5, c: C.white, a: "center" }); doc.link(X, Y, w, 32, { url: S.links.bookCall }); }

    // Footers
    const n = doc.getNumberOfPages(); for (let i = 2; i <= n; i++) { doc.setPage(i); ln(M, H - 42, W - M, H - 42); t(`Figures to ${nice(d.period.to)}. Past performance does not guarantee future returns. Proption Fintech is not SEBI registered.`, M, H - 28, { z: 7.5, c: C.mute }); t(`${i} / ${n}`, W - M, H - 28, { z: 7.5, c: C.mute, a: "right" }); }
    doc.setProperties({ title: "Proption Fintech brochure", author: S.brand.name, subject: `Trading record to ${d.period.to}` });
    const ist = new Date(Date.now() + 198e5).toISOString().slice(0, 10);
    return { doc, name: `Proption_Brochure_${ist}.pdf` };
  }

  window.ProptionBrochure = { build, download: async () => { const { doc, name } = await build(); await doc.save(name, { returnPromise: true }); } };
})();
