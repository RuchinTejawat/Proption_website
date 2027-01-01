// Option Chain page: fetches /api/chain every minute and draws the selected index.
(function () {
  const root = document.getElementById("oc");
  if (!root) return;
  const body = document.getElementById("oc-body");
  const statusEl = document.getElementById("oc-status");
  const statusText = document.getElementById("oc-status-text");
  const REFRESH = 60000;
  let data = null, ix = "NIFTY", last = {}, timer = null, nextAt = 0;
  try { ix = localStorage.getItem("oc-ix") || "NIFTY"; } catch (e) {}

  const f2 = (n) => n == null ? "–" : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const f1 = (n) => n == null ? "–" : n.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f0 = (n) => n == null ? "–" : Math.round(n).toLocaleString("en-IN");
  const fp = (n) => n == null ? "–" : n.toFixed(1) + "%";
  const rs = (n) => n == null ? "–" : "₹" + Math.round(n).toLocaleString("en-IN");
  const pop = (n) => n == null ? "–" : `<span class="oc-pop"><i style="--w:${Math.max(0, Math.min(100, n)).toFixed(0)}%"></i>${fp(n)}</span>`;
  const time = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }); };
  const date = (iso) => { const d = new Date(iso); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }); };

  function setTab() {
    root.querySelectorAll(".oc-toggle button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.ix === ix)));
  }

  function draw() {
    setTab();
    const t = data && data.indices && data.indices[ix];
    if (!t) { body.innerHTML = `<tr><td colspan="13" class="oc-empty">${data ? "No data for " + ix + " right now." : "Loading the option chain…"}</td></tr>`; return; }
    const S = (k, v) => { const el = root.querySelector(`[data-k="${k}"]`); if (el) el.textContent = v; };
    S("spot", f2(t.spot)); S("future", f2(t.future)); S("atm", f0(t.atm)); S("vix", t.vix == null ? "–" : t.vix.toFixed(2) + "%");
    S("lot", t.lot == null ? "–" : String(t.lot)); S("expiry", date(t.expiry));
    const spot = t.spot || t.future;
    const atm = t.atm != null ? t.atm : t.chain.reduce((a, r) => Math.abs(r.strike - spot) < Math.abs(a - spot) ? r.strike : a, t.chain[0].strike);
    // Highlights per side: the strike with the highest EV, and the strike whose PMP is the smallest value above 50%
    const pick = (side, key, test, better) => { let best = null; for (const r of t.chain) { const v = r[side][key]; if (v == null || !test(v)) continue; if (best == null || better(v, best.v)) best = { k: r.strike, v }; } return best ? best.k : null; };
    const hi = {
      ceEv: pick("ce", "ev", () => true, (a, b) => a > b), peEv: pick("pe", "ev", () => true, (a, b) => a > b),
      cePmp: pick("ce", "pmp", (v) => v > 50, (a, b) => a < b), pePmp: pick("pe", "pmp", (v) => v > 50, (a, b) => a < b),
    };
    const mark = (cond, cls) => cond ? " " + cls : "";
    const prev = last[ix] || {};
    const seen = {};
    body.innerHTML = t.chain.map((r) => {
      const ceI = spot && r.strike < spot ? " itm" : "", peI = spot && r.strike > spot ? " itm" : "";
      const fl = (side, v) => (prev[r.strike + side] != null && v != null && prev[r.strike + side] !== v) ? " oc-flash" : "";
      seen[r.strike + "c"] = r.ce.ltp; seen[r.strike + "p"] = r.pe.ltp;
      return `<tr class="${r.strike === atm ? "atm" : ""}">
        <td class="x${ceI}${mark(r.strike === hi.ceEv, "hi-ev")}">${rs(r.ce.ev)}</td><td class="x${ceI}">${rs(r.ce.maxProfit)}</td><td class="x${ceI}${mark(r.strike === hi.cePmp, "hi-pmp")}">${fp(r.ce.pmp)}</td>
        <td class="${ceI}">${pop(r.ce.pop)}</td><td class="b${ceI}">${f1(r.ce.be)}</td><td class="ltp${ceI}${fl("c", r.ce.ltp)}">${f2(r.ce.ltp)}</td>
        <td class="k">${f0(r.strike)}</td>
        <td class="ltp${peI}${fl("p", r.pe.ltp)}">${f2(r.pe.ltp)}</td><td class="b${peI}">${f1(r.pe.be)}</td><td class="${peI}">${pop(r.pe.pop)}</td>
        <td class="x${peI}${mark(r.strike === hi.pePmp, "hi-pmp")}">${fp(r.pe.pmp)}</td><td class="x${peI}">${rs(r.pe.maxProfit)}</td><td class="x${peI}${mark(r.strike === hi.peEv, "hi-ev")}">${rs(r.pe.ev)}</td></tr>`;
    }).join("");
    last[ix] = seen;
    status(t);
  }

  function status(t) {
    const upd = t && t.updated ? new Date(t.updated) : null;
    const fresh = upd && (Date.now() - upd.getTime()) < 5 * 60000;
    statusEl.classList.toggle("live", !!fresh);
    const secs = Math.max(0, Math.round((nextAt - Date.now()) / 1000));
    statusText.textContent = upd
      ? (fresh ? `Delayed by 1 min · data as of ${time(t.updated)} · refresh in ${secs}s` : `Last update ${date(t.updated)}, ${time(t.updated)} IST · market closed or paused`)
      : "Waiting for data";
  }

  async function load() {
    try {
      const r = await fetch("/api/chain", { cache: "no-store", headers: { accept: "application/json" } });
      const j = await r.json();
      if (j && j.ok) data = j;
      else if (!data) body.innerHTML = `<tr><td colspan="13" class="oc-empty">The option chain is not available right now. It will try again in a minute.</td></tr>`;
    } catch (e) {
      if (!data) body.innerHTML = `<tr><td colspan="13" class="oc-empty">Could not reach the data. It will try again in a minute.</td></tr>`;
    }
    nextAt = Date.now() + REFRESH;
    if (data) draw();
  }

  root.querySelectorAll(".oc-toggle button").forEach((b) => b.addEventListener("click", () => {
    ix = b.dataset.ix; try { localStorage.setItem("oc-ix", ix); } catch (e) {}
    draw();
  }));
  const more = document.getElementById("oc-more");
  if (more) more.addEventListener("click", () => {
    const on = root.classList.toggle("all");
    more.setAttribute("aria-pressed", String(on));
    more.textContent = on ? "Show fewer columns" : "Show all columns";
  });

  // Keep the CALLS / PUTS headings over their own columns when some columns are hidden on phones
  function fitHeads() {
    const cells = [...root.querySelectorAll("#oc-table thead tr:nth-child(2) th")];
    const k = cells.findIndex((c) => c.classList.contains("k"));
    const vis = (arr) => arr.filter((c) => getComputedStyle(c).display !== "none").length || 1;
    const ce = root.querySelector(".oc-side .ce"), pe = root.querySelector(".oc-side .pe");
    if (ce) ce.colSpan = vis(cells.slice(0, k));
    if (pe) pe.colSpan = vis(cells.slice(k + 1));
  }
  window.addEventListener("resize", fitHeads);
  if (more) more.addEventListener("click", fitHeads);
  fitHeads();

  setTab();
  load();
  timer = setInterval(load, REFRESH);
  setInterval(() => { const t = data && data.indices && data.indices[ix]; if (t) status(t); }, 1000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() > nextAt - 5000) load(); });
})();
