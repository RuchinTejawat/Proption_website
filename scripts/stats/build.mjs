// Builds the /stats market-statistics pages from a stats object (see Proption_Market_Stats.gs).
// Used by the prerender build step every deploy; can also run alone:  node scripts/stats/build.mjs
// The stats hold market behaviour only (index move 9:20 AM -> 2:30 PM, ATM straddle, India VIX), never strategy P&L.
import { writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://proption.in";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const d = (s) => { const [y, m, dd] = s.split("-").map(Number); return `${dd} ${MONTHS[m - 1]} ${y}`; };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const f2 = (x) => `${x.toFixed(2)}%`, f1 = (x) => `${x.toFixed(1)}%`;
const bar = (x, scale = 100) => `<span class="st-bar"><em>${f1(x)}</em><i style="width:${Math.round(Math.max(2, x / scale * 100))}px"></i></span>`;
const dteName = (k) => (k === "0" ? "0 (expiry day)" : k);
const dteKeys = (D) => Object.keys(D).filter((k) => k !== "all").sort((a, b) => a - b);
const BUCKETS = ["Under 0.25%", "0.25% to 0.5%", "0.5% to 1%", "1% to 2%", "Over 2%"];


// ---- From one row per trading day to the numbers on the pages ----
// rows: [date "YYYY-MM-DD", "NIFTY"|"SENSEX", dte, vix, straddle % of index, move % 9:20 -> 2:30]
export function parseDayRows(rows) {
  const n = (x) => { const v = parseFloat(String(x ?? "").replace(/,/g, "")); return Number.isFinite(v) ? v : null; };
  const out = [];
  for (const r of rows || []) {
    const d = String(r[0] || "").trim(), idx = String(r[1] || "").trim().toUpperCase();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || (idx !== "NIFTY" && idx !== "SENSEX")) continue;
    const dte = n(r[2]), strad = n(r[4]), move = n(r[5]);
    if (dte == null || !(strad > 0) || move == null) continue;
    out.push({ d, idx, dte: Math.round(dte), vix: n(r[3]), strad, move });
  }
  return out;
}

export function aggregate(backtest, live = []) {
  const have = new Set(backtest.map((o) => o.d + "|" + o.idx));
  const lastBt = backtest.reduce((m, o) => (o.d > m ? o.d : m), "");
  const extra = live.filter((o) => !have.has(o.d + "|" + o.idx) && o.d > lastBt);
  const all = [...backtest, ...extra].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const r2 = (x) => Math.round(x * 100) / 100, r1 = (x) => Math.round(x * 10) / 10;
  const median = (a) => { a = [...a].sort((x, y) => x - y); const k = a.length, h = k >> 1; return k % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
  const B = [0, 0.25, 0.5, 1, 2, 99];
  const summ = (g) => {
    const m = g.map((o) => Math.abs(o.move)), k = g.length, share = (f) => r1(g.filter(f).length / k * 100);
    return { n: k, strad: r2(median(g.map((o) => o.strad))), move: r2(median(m)), avg: r2(m.reduce((s, x) => s + x, 0) / k),
      inside: share((o) => Math.abs(o.move) < o.strad), dist: B.slice(0, 5).map((lo, i) => r1(m.filter((x) => x >= lo && x < B[i + 1]).length / k * 100)),
      over1: share((o) => Math.abs(o.move) >= 1), up: share((o) => o.move > 0) };
  };
  const VIX = [["Below 12", 0, 12], ["12 to 15", 12, 15], ["15 to 18", 15, 18], ["18 to 22", 18, 22], ["22 and above", 22, 999]];
  const out = { dte: {}, vix: {}, latest: {}, live_days: 0 };
  let used = [];
  for (const ix of ["NIFTY", "SENSEX"]) {
    const allowed = new Set(backtest.filter((o) => o.idx === ix).map((o) => o.dte));
    const g = all.filter((o) => o.idx === ix && allowed.has(o.dte));
    if (!g.length) continue;
    used = used.concat(g);
    const D = (out.dte[ix] = {});
    for (const v of [...allowed].sort((a, b) => a - b)) { const s = g.filter((o) => o.dte === v); if (s.length) D[String(v)] = summ(s); }
    D.all = summ(g);
    out.vix[ix] = {};
    for (const [lab, lo, hi] of VIX) { const s = g.filter((o) => o.vix != null && o.vix >= lo && o.vix < hi); if (s.length) out.vix[ix][lab] = summ(s); }
    const L = all.filter((o) => o.idx === ix).at(-1);
    out.latest[ix] = { d: L.d, dte: L.dte, vix: L.vix, strad: r2(L.strad), move: r2(L.move), inside: Math.abs(L.move) < L.strad };
    out[ix === "SENSEX" ? "sensex_from" : "nifty_from"] = g[0].d;
  }
  used.sort((a, b) => (a.d < b.d ? -1 : 1));
  out.from = used[0].d; out.to = all.at(-1).d;
  out.live_days = extra.length; out.backtest_to = lastBt;
  return out;
}

export function validStats(A) {
  return !!(A && A.from && A.to && A.dte && A.dte.NIFTY && A.dte.NIFTY["0"] && A.dte.NIFTY.all && A.vix && A.vix.NIFTY);
}

export function buildStatsPages(A, root) {
  const FROM = d(A.from), TO = d(A.to), SX = A.sensex_from ? d(A.sensex_from) : null;
  const N = A.dte.NIFTY, S = A.dte.SENSEX || null;
  const DSET = Object.keys(N).filter((k) => k !== "all").sort().join(", ").replace(/, (\d)$/, " or $1");
  const PAGES = {
    "expiry-day-straddle": "Expiry day vs other days: ATM straddle price and the actual move",
    "nifty-sensex-intraday-move": "How much Nifty and Sensex move in a day",
    "india-vix-and-nifty-move": "India VIX and the actual Nifty move",
  };
  const DESC = {
    "expiry-day-straddle": `Nifty and Sensex, ${FROM} to ${TO}: the 9:20 AM at-the-money straddle price by days to expiry, against how far the index actually moved by 2:30 PM. Updated daily.`,
    "nifty-sensex-intraday-move": `How far Nifty and Sensex move between 9:20 AM and 2:30 PM, by days to expiry: share of days under 0.25%, 0.5%, 1% and 2%, and share of up days. Data ${FROM} to ${TO}, updated daily.`,
    "india-vix-and-nifty-move": `India VIX at 9:20 AM against Nifty's actual move by 2:30 PM, ${FROM} to ${TO}: straddle price, median move and share of days over 1% for each VIX level. Updated daily.`,
  };

  const latest = () => {
    const L = A.latest || {};
    const one = (name, x) => x ? `<tr><th>${name}</th><td>${d(x.d)}</td><td>${dteName(String(x.dte))}</td><td class="n">${x.vix != null ? x.vix.toFixed(2) : "–"}</td><td class="n">${f2(x.strad)}</td><td class="n">${x.move > 0 ? "+" : ""}${f2(x.move)}</td><td>${x.inside ? "Inside" : "Outside"}</td></tr>` : "";
    const rows = one("Nifty", L.NIFTY) + one("Sensex", L.SENSEX);
    return rows ? `<div class="card st-card"><h3>Latest day in the data</h3><p>The newest trading day for each index, added to the tables above. These pages are rebuilt every trading day.</p>
<div class="tbl"><table><thead><tr><th>Index</th><th>Date</th><th>Days to expiry</th><th class="n">India VIX</th><th class="n">ATM straddle</th><th class="n">Move by 2:30 PM</th><th>Against the straddle</th></tr></thead><tbody>${rows}</tbody></table></div></div>` : "";
  };

  const method = () => `<div class="card st-card st-prose"><h3>How this was measured</h3>
<ul><li>Period: ${FROM} to ${TO} for Nifty${SX ? `; Sensex from ${SX}, when its weekly options became actively traded` : ""}. Only trading days with ${DSET} trading days to the weekly expiry are included.</li>
<li>The index level is taken from the option market itself: the synthetic future at the at-the-money strike (strike + call price − put price), at 9:20 AM and again at 2:30 PM, from 1-minute option prices.</li>
<li>"Move" is the change in that level from 9:20 AM to 2:30 PM, as a percentage, without the sign unless stated. The last 45 minutes of the session are not included.</li>
<li>"ATM straddle" is the at-the-money call plus put at 9:20 AM, as a percentage of the index. On days before expiry it also prices the days still to come, not only today.</li>
${A.live_days ? `<li>Days after ${d(A.backtest_to)} (${A.live_days} index-days) are recorded live from option prices at about 9:20 AM and 2:30 PM, with India VIX from Google Finance; they are replaced by the full 1-minute data once it is processed each month.</li>` : ""}
<li>Figures are medians or shares of days. India VIX is its value at 9:20 AM. The pages are rebuilt every trading day${A.updated ? `; last rebuilt ${esc(A.updated)} IST` : ""}.</li></ul>
<p class="fine">Market statistics for education only. They describe how the index and its options behaved in the past; they are not the results of any Proption strategy, not investment advice and not a recommendation to buy or sell any option. Past market behaviour does not predict future behaviour. Proption Fintech is not a SEBI-registered entity.</p></div>`;

  const more = (cur) => {
    let links = Object.entries(PAGES).filter(([k]) => k !== cur).map(([k, v]) => {
      const t = DESC[k].slice(0, 110); return `<a href="${k}"><b>${esc(v)}</b><span>${esc(t.slice(0, t.lastIndexOf(" ")))}…</span></a>`;
    }).join("");
    links += '<a href="../tools"><b>Free options calculators</b><span>Expected move from IV, probability of staying in a range and position size.</span></a>';
    return `<div class="st-card"><h3>More market statistics</h3><div class="st-more">${links}</div></div>`;
  };

  const page = (slug, h2, intro, key, body, faq) => {
    const title = PAGES[slug];
    const ld = [{ "@context": "https://schema.org", "@type": "Dataset", name: title, description: DESC[slug], url: `${SITE}/stats/${slug}`,
      temporalCoverage: `${A.from}/${A.to}`, dateModified: (A.updated || A.to).slice(0, 10), spatialCoverage: "India (NSE, BSE)",
      creator: { "@type": "Organization", name: "Proption Fintech", url: SITE + "/" }, isAccessibleForFree: true,
      keywords: ["Nifty", "Sensex", "India VIX", "options", "straddle", "expiry day", "intraday move"],
      variableMeasured: ["ATM straddle price at 9:20 AM (% of index)", "Index move 9:20 AM to 2:30 PM (%)", "India VIX at 9:20 AM"] },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }];
    const keys = key.map(([v, t]) => `<div><b>${v}</b><span>${esc(t)}</span></div>`).join("");
    const faqs = faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("");
    return `<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)} — Proption Fintech</title>
  <meta name="description" content="${esc(DESC[slug])}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(DESC[slug])}" />
  <meta property="og:type" content="article" />
  <meta name="theme-color" content="#ffffff" />
  <link rel="icon" href="../assets/logo-light.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Space+Grotesk:wght@500;600;700&family=Poppins:wght@500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../assets/styles.css?v=49" />
  <link rel="stylesheet" href="../assets/system.css?v=7" />
  <link rel="stylesheet" href="../assets/stats.css?v=2" />
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
</head>
<body data-base="../">
  <header class="nav" id="nav"></header>
  <main>
    <section class="section container page-top">
      <div class="blk b-blue">
        <div class="sec-head page"><div><span class="badge">Market statistics · data to ${d(A.to)}</span><h2>${h2}</h2></div>
          <p class="sub">${intro}</p></div>
        <div class="st-key">${keys}</div>
      </div>
      ${body}
      ${latest()}
      <div class="card st-card st-prose"><h3 style="margin-top:0">Questions</h3>${faqs}</div>
      ${method()}
      ${more(slug)}
    </section>
  </main>
  <footer class="footer" id="footer"></footer>
  <script src="../site.config.js?v=58"></script>
  <script src="../assets/app.js?v=61"></script>
</body>
</html>
`;
  };

  const out = {};
  const nk = dteKeys(N), first = nk[0], last = nk[nk.length - 1];

  // 1. Expiry day vs other days
  let rows = "";
  for (const [name, D] of [["Nifty", N], ["Sensex", S]]) if (D) for (const k of dteKeys(D)) {
    const r = D[k];
    rows += `<tr><th>${name}</th><td>${dteName(k)}</td><td class="n">${r.n}</td><td class="n">${f2(r.strad)}</td><td class="n">${f2(r.move)}</td><td>${bar(r.inside)}</td></tr>`;
  }
  const N0 = N["0"], NL = N[last], S0 = S && S["0"];
  const body1 = `<div class="card st-card"><h3>ATM straddle at 9:20 AM against the move by 2:30 PM</h3>
<p>Medians of all days in the period. The last column is the share of days on which the index moved less than the 9:20 AM straddle price.</p>
<div class="tbl"><table><thead><tr><th>Index</th><th>Days to expiry</th><th class="n">Days</th><th class="n">Straddle price</th><th class="n">Actual move</th><th>Move smaller than straddle</th></tr></thead><tbody>${rows}</tbody></table></div></div>
<div class="card st-card st-prose"><h3 style="margin-top:0">What the numbers show</h3>
<p>The day's move is about the same size whatever the days to expiry: a median of ${f2(N0.move)} on Nifty's expiry day and ${f2(NL.move)} ${last} days before. What changes is the option price. The 9:20 AM straddle costs ${f2(N0.strad)} of the index on expiry day and ${f2(NL.strad)} ${last} days before, because it is still paying for the days that are left.</p>
<p>So on expiry day the straddle and the move are much closer: the move stayed inside the straddle on ${f1(N0.inside)} of Nifty expiry days${S0 ? ` and ${f1(S0.inside)} of Sensex expiry days` : ""}, against ${f1(NL.inside)} on Nifty ${last} days before expiry. On ${f1(100 - N0.inside)} of Nifty expiry days the move was bigger than the whole straddle.</p></div>`;
  const faq1 = [["Does Nifty move more on expiry day?", `Not by much. From ${FROM} to ${TO}, Nifty's median move from 9:20 AM to 2:30 PM was ${f2(N0.move)} on expiry day, ` + nk.filter((k) => k !== "0").map((k) => `${f2(N[k].move)} ${k} day${k === "1" ? "" : "s"} before`).join(" and ") + "."],
    ["How often does the index move more than the ATM straddle on expiry day?", `Nifty moved more than its 9:20 AM straddle price by 2:30 PM on ${f1(100 - N0.inside)} of expiry days${S0 ? `, and Sensex on ${f1(100 - S0.inside)}` : ""}.`],
    ["Why is the straddle cheaper on expiry day?", "An option's time value runs out at expiry. On expiry day the straddle only prices the rest of that day, while a day or more earlier it also prices the days still to come."]];
  out["expiry-day-straddle"] = page("expiry-day-straddle", 'Expiry day vs <span class="g">other days</span>',
    `Does the at-the-money straddle cover the day's move? Nifty and Sensex, ${FROM} to ${TO}, by trading days to the weekly expiry.`,
    [[f2(N0.move), "Nifty median move on expiry day, 9:20 AM to 2:30 PM"], [f2(N0.strad), "Nifty ATM straddle at 9:20 AM on expiry day"], [f1(N0.inside), "Nifty expiry days the move stayed inside the straddle"]], body1, faq1);

  // 2. Intraday move distribution
  const distTable = (name, D) => {
    let rows = "";
    for (const k of [...dteKeys(D), "all"]) {
      const r = D[k];
      rows += `<tr><th>${k === "all" ? "All days" : dteName(k)}</th><td class="n">${r.n}</td>` + r.dist.map((x) => `<td class="n">${f1(x)}</td>`).join("") + `<td class="n">${f2(r.move)}</td><td class="n">${f1(r.up)}</td></tr>`;
    }
    return `<div class="card st-card"><h3>${name}: size of the move, 9:20 AM to 2:30 PM</h3>
<p>Share of days in each range of move, either direction.</p>
<div class="tbl"><table><thead><tr><th>Days to expiry</th><th class="n">Days</th>${BUCKETS.map((b) => `<th class="n">${b}</th>`).join("")}<th class="n">Median move</th><th class="n">Up days</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  };
  const na = N.all;
  const body2 = distTable("Nifty", N) + (S ? distTable("Sensex", S) : "") + `<div class="card st-card st-prose"><h3 style="margin-top:0">What the numbers show</h3>
<p>Most days are quiet. Nifty moved less than 0.5% between 9:20 AM and 2:30 PM on ${f1(na.dist[0] + na.dist[1])} of days, and less than 1% on ${f1(100 - na.over1)}. Moves over 1% came on ${f1(na.over1)} of days, and moves over 2% on ${f1(na.dist[4])}, but those few days matter most for anyone selling options.</p>
<p>Direction was close to a coin toss: Nifty was higher at 2:30 PM than at 9:20 AM on ${f1(na.up)} of days${S ? `, and Sensex on ${f1(S.all.up)}` : ""}.</p></div>`;
  const faq2 = [["How much does Nifty move in a day on average?", `From ${FROM} to ${TO}, the median Nifty move from 9:20 AM to 2:30 PM was ${f2(na.move)} and the average was ${f2(na.avg)}, either direction.`],
    ["How often does Nifty move more than 1% in a day?", `On ${f1(na.over1)} of days between 9:20 AM and 2:30 PM, and more than 2% on ${f1(na.dist[4])} of days.`],
    ["Is Nifty more likely to go up or down during the day?", `Neither by much: Nifty finished higher at 2:30 PM than at 9:20 AM on ${f1(na.up)} of days.`]];
  out["nifty-sensex-intraday-move"] = page("nifty-sensex-intraday-move", 'How much Nifty and Sensex <span class="g">move in a day</span>',
    `The size of the intraday move from 9:20 AM to 2:30 PM, by trading days to the weekly expiry. Nifty ${FROM} to ${TO}${SX ? `, Sensex from ${SX}` : ""}.`,
    [[f2(na.move), "Nifty median move, 9:20 AM to 2:30 PM"], [f1(100 - na.over1), "Nifty days with a move under 1%"], [f1(na.up), "Nifty days higher at 2:30 PM than at 9:20 AM"]], body2, faq2);

  // 3. India VIX
  const V = A.vix.NIFTY, VL = Object.keys(V);
  const lo = V[VL[0]], hi = V[VL[VL.length - 1]], loL = VL[0].toLowerCase(), hiL = VL[VL.length - 1].toLowerCase();
  const ins = VL.map((k) => V[k].inside);
  rows = VL.map((lab) => { const r = V[lab]; return `<tr><th>${lab}</th><td class="n">${r.n}</td><td class="n">${f2(r.strad)}</td><td class="n">${f2(r.move)}</td><td>${bar(r.over1, 40)}</td><td class="n">${f1(r.inside)}</td></tr>`; }).join("");
  const ratio = lo.over1 > 0 ? Math.round(hi.over1 / lo.over1) : null;
  const body3 = `<div class="card st-card"><h3>Nifty: India VIX at 9:20 AM against the move by 2:30 PM</h3>
<p>Medians for each VIX level, all days in the data together.</p>
<div class="tbl"><table><thead><tr><th>India VIX</th><th class="n">Days</th><th class="n">ATM straddle</th><th class="n">Actual move</th><th>Days with a move over 1%</th><th class="n">Move smaller than straddle</th></tr></thead><tbody>${rows}</tbody></table></div></div>
<div class="card st-card st-prose"><h3 style="margin-top:0">What the numbers show</h3>
<p>VIX does what it says. With VIX ${loL} the median Nifty move was ${f2(lo.move)} and only ${f1(lo.over1)} of days moved more than 1%. With VIX ${hiL} the median move was ${f2(hi.move)} and ${f1(hi.over1)} of days moved more than 1%${ratio && ratio >= 2 ? `, roughly ${ratio} times as often` : ""}.</p>
<p>Option prices rise with VIX too, so the share of days on which the move stayed inside the straddle changes much less, from ${f1(Math.min(...ins))} to ${f1(Math.max(...ins))} across the VIX levels. A high VIX means bigger moves and bigger premiums together, not an easier market for either buyers or sellers.</p></div>`;
  const faq3 = [["Does a high India VIX mean bigger Nifty moves?", `Yes. From ${FROM} to ${TO}, with India VIX ${hiL} at 9:20 AM, Nifty's median move by 2:30 PM was ${f2(hi.move)}, against ${f2(lo.move)} with VIX ${loL}.`],
    ["How often does Nifty move more than 1% when VIX is high?", `On ${f1(hi.over1)} of days with VIX ${hiL}, against ${f1(lo.over1)} of days with VIX ${loL}.`],
    ["Are options better value to sell when VIX is high?", `Not on this measure. Premiums rise with VIX, but so do moves: the share of days on which Nifty stayed inside its 9:20 AM straddle ranged only from ${f1(Math.min(...ins))} to ${f1(Math.max(...ins))} across VIX levels.`]];
  out["india-vix-and-nifty-move"] = page("india-vix-and-nifty-move", 'India VIX and the <span class="g">actual Nifty move</span>',
    `Does India VIX tell you how much Nifty will move today? VIX at 9:20 AM against the move by 2:30 PM, ${FROM} to ${TO}.`,
    [[f2(lo.move), `Median Nifty move with VIX ${loL}`], [f2(hi.move), `Median Nifty move with VIX ${hiL}`], [f1(hi.over1), `Days over 1% with VIX ${hiL}`]], body3, faq3);

  for (const [slug, html] of Object.entries(out)) writeFileSync(join(root, "stats", slug + ".html"), html);
  return Object.keys(out);
}

// Run alone: node scripts/stats/build.mjs  (uses the saved stats.json)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const here = dirname(fileURLToPath(import.meta.url));
  const A = aggregate(parseDayRows(JSON.parse(readFileSync(join(here, "days.json"), "utf8"))));
  console.log("built", buildStatsPages(A, join(here, "..", "..")));
}
