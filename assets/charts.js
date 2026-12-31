// Shared drawing helpers for the Performance section (record.js) and the Research page (system.js).
(function () {
  const $ = (id) => document.getElementById(id);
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
  const plot = (id, fn) => { const el = $(id); const go = () => { const w = Math.floor(el.clientWidth); if (w > 0) { el._w = w; el.innerHTML = fn(w, el) || ""; if (el._after) el._after(); } }; const i = draws.findIndex((d) => d[0] === el); if (i >= 0) draws[i][1] = go; else draws.push([el, go]); go(); return go; };
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => draws.forEach(([el, go]) => { if (Math.floor(el.clientWidth) !== el._w) go(); }), 150); });

  // ─── Tooltip: any mark with data-tip ─────────────────────────────────────
  const tip = document.createElement("div"); tip.className = "sys-tip"; tip.setAttribute("role", "status"); document.body.appendChild(tip);
  // Styled here too, so the tip works on pages without system.css
  Object.assign(tip.style, { position: "fixed", left: "0", top: "0", zIndex: "2147483000", pointerEvents: "none", opacity: "0", transition: "opacity .1s",
    background: "var(--text, #0f172a)", color: "var(--bg, #fff)", fontSize: "13px", lineHeight: "1.45", padding: "8px 11px", borderRadius: "8px", maxWidth: "240px", whiteSpace: "pre-line", margin: "0" });
  // A popup (modal dialog) sits above the whole page, so the tip must live inside it while it is open.
  const home = (el) => { const d = el && el.closest && el.closest("dialog[open]"); const want = d || document.body; if (tip.parentNode !== want) want.appendChild(tip); };
  const showTip = (txt, x, y, el) => { home(el); tip.textContent = txt; tip.style.opacity = 1; const r = tip.getBoundingClientRect();
    tip.style.transform = `translate(${Math.max(8, Math.min(x + 14, innerWidth - r.width - 8))}px,${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px)`; };
  const hideTip = () => { tip.style.opacity = 0; };
  const onTip = (e) => { const m = e.target.closest && e.target.closest("[data-tip]"); if (m) showTip(m.dataset.tip, e.clientX, e.clientY, m); else if (!(e.target.closest && e.target.closest("#c-equity"))) hideTip(); };
  document.addEventListener("pointermove", onTip); document.addEventListener("pointerdown", onTip);
  addEventListener("scroll", hideTip, { passive: true });

  const phi = (x) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);   // normal density
  window.ProptionCharts = { $, esc, MN, minus, sg, num, lakh, nice, sum, T, L, svg, bar, ticks, plot, showTip, hideTip, phi };
})();
