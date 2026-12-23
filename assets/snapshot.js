// Research page: end-of-day "Expected Payoff | LTP | Strike | LTP | Expected Payoff" tables.
// Data: /api/snapshot (the Research_Snapshot tab, filled once a day after market close).
(function () {
  const box = document.getElementById("eod-tables"), note = document.getElementById("eod-asof");
  if (!box) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const f = (v, d) => (v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const table = (name, t) => {
    const atm = t.rows.reduce((b, r) => (Math.abs(r.strike - t.spot) < Math.abs(b - t.spot) ? r.strike : b), t.rows[0].strike);
    return `<div class="eod-wrap"><table class="eod">
      <thead>
        <tr class="eod-top"><th>Spot</th><td class="box">${f(t.spot, 2)}</td><th class="ix">${esc(name)}</th><td class="box">${f(t.future, 1)}</td><th>Syn. future</th></tr>
        <tr class="eod-side"><th colspan="2" class="side">CE</th><th class="k"></th><th colspan="2" class="side">PE</th></tr>
        <tr class="eod-head"><th>Theoretical price</th><th>LTP</th><th class="k">Strike</th><th>LTP</th><th>Theoretical price</th></tr>
      </thead>
      <tbody>${t.rows.map((r) => `<tr><td>${f(r.ceModel, 2)}</td><td>${f(r.ceLtp, 1)}</td><td class="k${r.strike === atm ? " atm" : ""}">${r.strike}</td><td>${f(r.peLtp, 1)}</td><td>${f(r.peModel, 2)}</td></tr>`).join("")}</tbody>
    </table></div>`;
  };
  fetch("/api/snapshot").then((r) => r.json()).then((d) => {
    if (!d || !d.ok) throw new Error("no data");
    const order = ["NIFTY", "SENSEX"].filter((k) => d.indices[k] && d.indices[k].rows.length);
    box.innerHTML = order.map((k) => table(k, d.indices[k])).join("");
    note.textContent = `As of ${d.asOf || "the last trading day"}. Strike nearest the index is highlighted.`;
  }).catch(() => { note.textContent = "The end-of-day snapshot is not available right now."; box.innerHTML = ""; });
})();
