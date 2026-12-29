"""Builds the /stats market-statistics pages from stats.json.
stats.json holds aggregates only (no strategy P&L): see README "Market statistics pages".
Run: python3 scripts/stats/build_stats_pages.py"""
import json, os, datetime, html
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A = json.load(open(os.path.join(os.path.dirname(__file__), "stats.json")))
SITE = "https://proption.in"
d = lambda s: datetime.date.fromisoformat(s).strftime("%-d %B %Y")
FROM, TO, SX = d(A["from"]), d(A["to"]), d(A["sensex_from"])
pct = lambda x: f"{x:.2f}%"
p1 = lambda x: f"{x:.1f}%"
def bar(x, scale=100):
    return f'<span class="st-bar"><em>{p1(x)}</em><i style="width:{max(2, x / scale * 100):.0f}px"></i></span>'
DTE_NAME = {"0": "0 (expiry day)", "1": "1", "2": "2"}
BUCKETS = ["Under 0.25%", "0.25% to 0.5%", "0.5% to 1%", "1% to 2%", "Over 2%"]

PAGES = {
 "expiry-day-straddle": "Expiry day vs other days: ATM straddle price and the actual move",
 "nifty-sensex-intraday-move": "How much Nifty and Sensex move in a day",
 "india-vix-and-nifty-move": "India VIX and the actual Nifty move",
}
DESC = {
 "expiry-day-straddle": f"Nifty and Sensex, {FROM} to {TO}: the 9:20 AM at-the-money straddle price by days to expiry, against how far the index actually moved by 2:30 PM.",
 "nifty-sensex-intraday-move": f"How far Nifty and Sensex move between 9:20 AM and 2:30 PM, by days to expiry: share of days under 0.25%, 0.5%, 1% and 2%, and share of up days. Data {FROM} to {TO}.",
 "india-vix-and-nifty-move": f"India VIX at 9:20 AM against Nifty's actual move by 2:30 PM, {FROM} to {TO}: straddle price, median move and share of days over 1% for each VIX level.",
}

def method(extra=""):
    return f"""<div class="card st-card st-prose"><h3>How this was measured</h3>
<ul><li>Period: {FROM} to {TO} for Nifty; Sensex from {SX}, when its weekly options became actively traded. Only trading days with 0, 1 or 2 trading days to the weekly expiry are included.</li>
<li>The index level is taken from the option market itself: the synthetic future at the at-the-money strike (strike + call price − put price), at 9:20 AM and again at 2:30 PM, from 1-minute option prices.</li>
<li>"Move" is the change in that level from 9:20 AM to 2:30 PM, as a percentage, without the sign unless stated. The last 45 minutes of the session are not included.</li>
<li>"ATM straddle" is the at-the-money call plus put at 9:20 AM, as a percentage of the index. On days 1 and 2 before expiry it also prices the days still to come, not only today.</li>
<li>Figures are medians or shares of days. India VIX is its value at 9:20 AM.</li>{extra}</ul>
<p class="fine">Market statistics for education only. They describe how the index and its options behaved in the past; they are not the results of any Proption strategy, not investment advice and not a recommendation to buy or sell any option. Past market behaviour does not predict future behaviour. Proption Fintech is not a SEBI-registered entity.</p></div>"""

def more(cur):
    links = "".join(f'<a href="{k}"><b>{html.escape(v)}</b><span>{html.escape(DESC[k][:110].rsplit(" ",1)[0])}…</span></a>' for k, v in PAGES.items() if k != cur)
    links += '<a href="../tools"><b>Free options calculators</b><span>Expected move from IV, probability of staying in a range and position size.</span></a>'
    return f'<div class="st-card"><h3>More market statistics</h3><div class="st-more">{links}</div></div>'

def page(slug, h2, intro, key, body, faq):
    title = PAGES[slug]
    ld = [{"@context": "https://schema.org", "@type": "Dataset", "name": title, "description": DESC[slug],
           "url": f"{SITE}/stats/{slug}", "temporalCoverage": f'{A["from"]}/{A["to"]}', "spatialCoverage": "India (NSE, BSE)",
           "creator": {"@type": "Organization", "name": "Proption Fintech", "url": SITE + "/"},
           "isAccessibleForFree": True, "keywords": ["Nifty", "Sensex", "India VIX", "options", "straddle", "expiry day", "intraday move"],
           "variableMeasured": ["ATM straddle price at 9:20 AM (% of index)", "Index move 9:20 AM to 2:30 PM (%)", "India VIX at 9:20 AM"]},
          {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}]
    keys = "".join(f"<div><b>{v}</b><span>{html.escape(t)}</span></div>" for v, t in key)
    faqs = "".join(f"<h3>{html.escape(q)}</h3><p>{html.escape(a)}</p>" for q, a in faq)
    return f"""<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{html.escape(title)} — Proption Fintech</title>
  <meta name="description" content="{html.escape(DESC[slug])}" />
  <meta property="og:title" content="{html.escape(title)}" />
  <meta property="og:description" content="{html.escape(DESC[slug])}" />
  <meta property="og:type" content="article" />
  <meta name="theme-color" content="#ffffff" />
  <link rel="icon" href="../assets/logo-light.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Space+Grotesk:wght@500;600;700&family=Poppins:wght@500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../assets/styles.css?v=40" />
  <link rel="stylesheet" href="../assets/system.css?v=7" />
  <link rel="stylesheet" href="../assets/stats.css?v=2" />
  <script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>
</head>
<body data-base="../">
  <header class="nav" id="nav"></header>
  <main>
    <section class="section container page-top">
      <div class="blk b-blue">
        <div class="sec-head page"><div><span class="badge">Market statistics</span><h2>{h2}</h2></div>
          <p class="sub">{intro}</p></div>
        <div class="st-key">{keys}</div>
      </div>
      {body}
      <div class="card st-card st-prose"><h3 style="margin-top:0">Questions</h3>{faqs}</div>
      {method()}
      {more(slug)}
    </section>
  </main>
  <footer class="footer" id="footer"></footer>
  <script src="../site.config.js?v=52"></script>
  <script src="../assets/app.js?v=54"></script>
</body>
</html>
"""

N, S = A["dte"]["NIFTY"], A["dte"]["SENSEX"]

# 1. Expiry day straddle
rows = ""
for name, D in (("Nifty", N), ("Sensex", S)):
    for k in ("0", "1", "2"):
        if k in D:
            r = D[k]
            rows += f'<tr><th>{name}</th><td>{DTE_NAME[k]}</td><td class="n">{r["n"]}</td><td class="n">{pct(r["strad"])}</td><td class="n">{pct(r["move"])}</td><td>{bar(r["inside"])}</td></tr>'
body1 = f"""<div class="card st-card"><h3>ATM straddle at 9:20 AM against the move by 2:30 PM</h3>
<p>Medians of all days in the period. The last column is the share of days on which the index moved less than the 9:20 AM straddle price.</p>
<div class="tbl"><table><thead><tr><th>Index</th><th>Days to expiry</th><th class="n">Days</th><th class="n">Straddle price</th><th class="n">Actual move</th><th>Move smaller than straddle</th></tr></thead><tbody>{rows}</tbody></table></div></div>
<div class="card st-card st-prose"><h3 style="margin-top:0">What the numbers show</h3>
<p>The day's move is about the same size whatever the days to expiry: a median of {pct(N["0"]["move"])} on Nifty's expiry day and {pct(N["2"]["move"])} two days before. What changes is the option price. The 9:20 AM straddle costs {pct(N["0"]["strad"])} of the index on expiry day and {pct(N["2"]["strad"])} two days before, because it is still paying for the days that are left.</p>
<p>So on expiry day the straddle and the move are much closer: the move stayed inside the straddle on {p1(N["0"]["inside"])} of Nifty expiry days and {p1(S["0"]["inside"])} of Sensex expiry days, against {p1(N["2"]["inside"])} on Nifty two days before expiry. About one expiry day in three, the move was bigger than the whole straddle.</p></div>"""
faq1 = [("Does Nifty move more on expiry day?", f"Not by much. From {FROM} to {TO}, Nifty's median move from 9:20 AM to 2:30 PM was {pct(N['0']['move'])} on expiry day, {pct(N['1']['move'])} one day before and {pct(N['2']['move'])} two days before."),
        ("How often does the index move more than the ATM straddle on expiry day?", f"Nifty moved more than its 9:20 AM straddle price by 2:30 PM on {p1(100-N['0']['inside'])} of expiry days, and Sensex on {p1(100-S['0']['inside'])}."),
        ("Why is the straddle cheaper on expiry day?", "An option's time value runs out at expiry. On expiry day the straddle only prices the rest of that day, while one or two days earlier it also prices the days still to come.")]
p1html = page("expiry-day-straddle", 'Expiry day vs <span class="g">other days</span>',
  f"Does the at-the-money straddle cover the day's move? Nifty and Sensex, {FROM} to {TO}, by trading days to the weekly expiry.",
  [(pct(N["0"]["move"]), "Nifty median move on expiry day, 9:20 AM to 2:30 PM"), (pct(N["0"]["strad"]), "Nifty ATM straddle at 9:20 AM on expiry day"), (p1(N["0"]["inside"]), "Nifty expiry days the move stayed inside the straddle")],
  body1, faq1)

# 2. Intraday move distribution
def dist_table(name, D):
    rows = ""
    for k in ("0", "1", "2", "all"):
        if k in D:
            r = D[k]; lab = "All days" if k == "all" else DTE_NAME[k]
            rows += f'<tr><th>{lab}</th><td class="n">{r["n"]}</td>' + "".join(f'<td class="n">{p1(x)}</td>' for x in r["dist"]) + f'<td class="n">{pct(r["move"])}</td><td class="n">{p1(r["up"])}</td></tr>'
    return f"""<div class="card st-card"><h3>{name}: size of the move, 9:20 AM to 2:30 PM</h3>
<p>Share of days in each range of move, either direction.</p>
<div class="tbl"><table><thead><tr><th>Days to expiry</th><th class="n">Days</th>{''.join(f'<th class="n">{b}</th>' for b in BUCKETS)}<th class="n">Median move</th><th class="n">Up days</th></tr></thead><tbody>{rows}</tbody></table></div></div>"""
na = N["all"]
body2 = dist_table("Nifty", N) + dist_table("Sensex", S) + f"""<div class="card st-card st-prose"><h3 style="margin-top:0">What the numbers show</h3>
<p>Most days are quiet. Nifty moved less than 0.5% between 9:20 AM and 2:30 PM on {p1(na["dist"][0]+na["dist"][1])} of days, and less than 1% on {p1(100-na["over1"])}. Moves over 1% came on about one day in eight, and moves over 2% on {p1(na["dist"][4])} of days, but those few days matter most for anyone selling options.</p>
<p>Direction was close to a coin toss: Nifty was higher at 2:30 PM than at 9:20 AM on {p1(na["up"])} of days, and Sensex on {p1(S["all"]["up"])}.</p></div>"""
faq2 = [("How much does Nifty move in a day on average?", f"From {FROM} to {TO}, the median Nifty move from 9:20 AM to 2:30 PM was {pct(na['move'])} and the average was {pct(na['avg'])}, either direction."),
        ("How often does Nifty move more than 1% in a day?", f"On {p1(na['over1'])} of days between 9:20 AM and 2:30 PM, and more than 2% on {p1(na['dist'][4])} of days."),
        ("Is Nifty more likely to go up or down during the day?", f"Neither by much: Nifty finished higher at 2:30 PM than at 9:20 AM on {p1(na['up'])} of days.")]
p2html = page("nifty-sensex-intraday-move", 'How much Nifty and Sensex <span class="g">move in a day</span>',
  f"The size of the intraday move from 9:20 AM to 2:30 PM, by trading days to the weekly expiry. Nifty {FROM} to {TO}, Sensex from {SX}.",
  [(pct(na["move"]), "Nifty median move, 9:20 AM to 2:30 PM"), (p1(100 - na["over1"]), "Nifty days with a move under 1%"), (p1(na["up"]), "Nifty days higher at 2:30 PM than at 9:20 AM")],
  body2, faq2)

# 3. VIX
V = A["vix"]["NIFTY"]
rows = "".join(f'<tr><th>{lab}</th><td class="n">{r["n"]}</td><td class="n">{pct(r["strad"])}</td><td class="n">{pct(r["move"])}</td><td>{bar(r["over1"], 40)}</td><td class="n">{p1(r["inside"])}</td></tr>' for lab, r in V.items())
lo, hi = V["Below 12"], V["22 and above"]
body3 = f"""<div class="card st-card"><h3>Nifty: India VIX at 9:20 AM against the move by 2:30 PM</h3>
<p>Medians for each VIX level, all days with 0, 1 or 2 days to expiry together.</p>
<div class="tbl"><table><thead><tr><th>India VIX</th><th class="n">Days</th><th class="n">ATM straddle</th><th class="n">Actual move</th><th>Days with a move over 1%</th><th class="n">Move smaller than straddle</th></tr></thead><tbody>{rows}</tbody></table></div></div>
<div class="card st-card st-prose"><h3 style="margin-top:0">What the numbers show</h3>
<p>VIX does what it says. With VIX under 12 the median Nifty move was {pct(lo["move"])} and only {p1(lo["over1"])} of days moved more than 1%. With VIX at 22 or above the median move was {pct(hi["move"])} and {p1(hi["over1"])} of days moved more than 1%, roughly ten times as often.</p>
<p>Option prices rise with VIX too, so the share of days on which the move stayed inside the straddle hardly changes, at around 80% to 86% at every level. A high VIX means bigger moves and bigger premiums together, not an easier market for either buyers or sellers.</p></div>"""
faq3 = [("Does a high India VIX mean bigger Nifty moves?", f"Yes. From {FROM} to {TO}, with India VIX at 22 or above at 9:20 AM, Nifty's median move by 2:30 PM was {pct(hi['move'])}, against {pct(lo['move'])} with VIX below 12."),
        ("How often does Nifty move more than 1% when VIX is high?", f"On {p1(hi['over1'])} of days with VIX at 22 or above, against {p1(lo['over1'])} of days with VIX below 12."),
        ("Are options better value to sell when VIX is high?", "Not on this measure. Premiums rise with VIX, but so do moves: the share of days on which Nifty stayed inside its 9:20 AM straddle was about the same at every VIX level.")]
p3html = page("india-vix-and-nifty-move", 'India VIX and the <span class="g">actual Nifty move</span>',
  f"Does India VIX tell you how much Nifty will move today? VIX at 9:20 AM against the move by 2:30 PM, {FROM} to {TO}.",
  [(pct(lo["move"]), "Median Nifty move with VIX below 12"), (pct(hi["move"]), "Median Nifty move with VIX at 22 or above"), (p1(hi["over1"]), "Days over 1% with VIX at 22 or above")],
  body3, faq3)

for slug, h in (("expiry-day-straddle", p1html), ("nifty-sensex-intraday-move", p2html), ("india-vix-and-nifty-move", p3html)):
    open(os.path.join(ROOT, "stats", slug + ".html"), "w").write(h)
print("built", list(PAGES))
