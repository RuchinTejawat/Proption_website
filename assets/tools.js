// Free calculators page (tools.html). Pure arithmetic on what the visitor types; no data is sent anywhere.
(function () {
  const SQ2PI = Math.sqrt(2 * Math.PI);
  const pdf = (x) => Math.exp(-0.5 * x * x) / SQ2PI;
  const cdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const p = pdf(x) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x >= 0 ? 1 - p : p; };
  const n = (v, d = 0) => Number(v).toLocaleString("en-IN", { maximumFractionDigits: d, minimumFractionDigits: d });
  const inr = (v) => "₹" + n(Math.round(v));
  const num = (f, k) => parseFloat(f.elements[k].value);
  const bad = (msg) => `<p class="tl-err">${msg}</p>`;
  const row = (k, v, strong) => `<div class="tl-row${strong ? " big" : ""}"><span>${k}</span><b>${v}</b></div>`;

  const calcs = {
    em(f) {
      const s = num(f, "spot"), iv = num(f, "iv") / 100, d = num(f, "days"), basis = +f.elements.basis.value;
      if (!(s > 0 && iv > 0 && d > 0)) return bad("Enter a spot price, an IV and the days to expiry, all above zero.");
      const sd = iv * Math.sqrt(d / basis), m1 = s * sd;
      return row("1σ move (about 68%)", `± ${n(m1)} pts (${n(sd * 100, 2)}%)`, true)
        + row("1σ range", `${n(s - m1)} to ${n(s + m1)}`)
        + row("2σ move (about 95%)", `± ${n(2 * m1)} pts`)
        + row("2σ range", `${n(s - 2 * m1)} to ${n(s + 2 * m1)}`)
        + row("Daily 1σ move", `± ${n(s * iv / Math.sqrt(basis))} pts`);
    },
    pop(f) {
      const s = num(f, "spot"), iv = num(f, "iv") / 100, d = num(f, "days"), lo = num(f, "lo"), hi = num(f, "hi");
      if (!(s > 0 && iv > 0 && d > 0)) return bad("Enter a spot price, an IV and the days to expiry, all above zero.");
      if (!(lo > 0 && hi > lo)) return bad("The upper level must be above the lower level.");
      const sdt = iv * Math.sqrt(d / 365), P = (x) => cdf((Math.log(x / s) + 0.5 * sdt * sdt) / sdt);
      const inside = P(hi) - P(lo), below = P(lo), above = 1 - P(hi);
      return row("Chance the index ends between the levels", `${n(inside * 100, 1)}%`, true)
        + row("Ends below the lower level", `${n(below * 100, 1)}%`)
        + row("Ends above the upper level", `${n(above * 100, 1)}%`)
        + row("Levels from spot", `${n((lo / s - 1) * 100, 2)}% / +${n((hi / s - 1) * 100, 2)}%`);
    },
    size(f) {
      const cap = num(f, "cap"), risk = num(f, "risk") / 100, sl = num(f, "sl");
      const custom = f.elements.lot.value === "custom";
      f.querySelector(".tl-custom").hidden = !custom;
      const lot = custom ? num(f, "lotc") : +f.elements.lot.value;
      if (!(cap > 0 && risk > 0 && sl > 0 && lot > 0)) return bad("Enter capital, risk %, stop-loss points and a lot size, all above zero.");
      const budget = cap * risk, perLot = sl * lot, lots = Math.floor(budget / perLot);
      return row("Lots you can trade", lots > 0 ? n(lots) : "0, the stop is too wide for this risk", true)
        + row("Most you can lose (your risk)", inr(budget))
        + row("Loss per lot at the stop-loss", inr(perLot))
        + row("Loss if the stop is hit with these lots", inr(lots * perLot))
        + row("Quantity", `${n(lots * lot)} units`);
    },
  };

  document.querySelectorAll(".tl-calc").forEach((f) => {
    const run = () => { f.querySelector(".tl-out").innerHTML = calcs[f.dataset.calc](f); };
    f.addEventListener("input", run); f.addEventListener("change", run);
    f.addEventListener("submit", (e) => { e.preventDefault(); run(); });
    run();
  });
})();
