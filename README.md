# proption.in

Website for Proption Fintech. Plain HTML/CSS/JS — no build step — hosted on
Cloudflare Pages, deployed automatically from GitHub. Performance numbers are
read live from Google Sheets.

## What's where

| File | What it's for |
|---|---|
| `site.config.js` | **All text, prices, links, team, footer, and which animation shows in each section.** Edit this for 90% of changes. |
| `assets/hero.js` | The four animations: equity curve (hero), market tape + option chain (Quant Strategies), probability engine (Academy). |
| `functions/api/performance.js` | Reads the Google Sheet and computes the live numbers. Sheet ID / tab / capital at the top. |
| `research.html`, `assets/system.js` | The **Research** page (`proption.in/research`): pricing lab, position, risk limits. Its text and risk table are in `site.config.js` → `system`. |
| `assets/record.js` | The live record charts in the **Performance** section of the home page. Earlier years are in `site.config.js` → `performance.history`. |
| `assets/charts.js`, `assets/system.css` | Drawing helpers and styles shared by both. |
| `assets/styles.css` | Colours and layout. Theme colours are at the top (`--green`, `--orange`, …). |
| `assets/app.js` | Builds the page from the config. Usually no need to touch. |
| `legal/*.html` | Terms, Privacy, Investor Charter, etc. Edit the text between the ✏️ comments. |
| `index.html` | Page title, SEO description. |

## Changing the look

In `site.config.js`, set `theme: "light"` (white, navy, blue, dark green) or `theme: "dark"` (black with neon green). Colours for both live in `assets/styles.css` under THEMES.

## Making a change

1. On github.com open the file (e.g. `site.config.js`) → pencil icon → edit → **Commit changes**.
2. Cloudflare rebuilds in ~1 minute. Done.

## Live numbers (Google Sheet)

The site reads tab **Normalized Performance 2026** of
*Account Automation Description_1Cr* (`gid=874859976`) by default.
Each year has its own tab, **Normalized Performance <year>**, and the performance pop-up
has a tab per year (`/api/performance?year=2027`). For a new year, add its tab's gid to
`YEAR_GIDS` in `functions/api/performance.js` and the year to `YEARS` in `assets/perfgate.js`.

In every year's tab:

- Column A = date, column H = Net PnL (₹), column I = % return for the day
- Rows with 0 PnL (weekends/holidays) are skipped
- **1Y return** = sum of daily % returns (correct even when capital changes, e.g. 35 L → 1 Cr)
- **Net PnL** = sum of column H · **Max DD** from the cumulative % curve
- **Win rate / Avg RR / Avg profit** from days with a profit or loss · **Sharpe** = annualised from daily %
- **Zerodha Verified P&L** button uses any `console.zerodha.com/verified/...` link typed in that tab
- **Nifty 50** line is fetched automatically for the same dates

**Access to the sheet.** Your sheet has *"viewers can't download"* turned on, which blocks
public links. So the site logs in with a Google **service account** instead:

1. Use a service account you already have (its JSON key file) or create one in Google Cloud
   (IAM → Service accounts → Keys → Add key → JSON). Enable the *Google Sheets API* in that project.
2. Share the sheet with the service account's email (`...@...iam.gserviceaccount.com`) as **Viewer**.
3. Cloudflare → your Pages project → **Settings → Variables and secrets → Add** →
   Type **Secret**, name `GOOGLE_SERVICE_ACCOUNT`, value = the whole JSON file contents. Save.
4. **Deployments → ⋯ on the latest → Retry deployment**.

Alternatives: a `GOOGLE_API_KEY` secret (sheet shared "Anyone with the link"), or allow
viewers to download the sheet. `/api/performance` shows which method worked in `"source"`.
Results are cached for 5 minutes. Add `?fresh` to `/api/performance` to force a refresh.

### Want to type an exact number yourself?

Add a tab called **Website** with two columns (no header needed):

```
returnPct     37.96
netPnl        1329000
sharpe        1.48
winRate       47.7
avgRR         1.37
maxDD         9.85
avgProfit     32786
niftyReturn   1.92
verifiedUrl   https://console.zerodha.com/verified/xxxx
```

Any key you put there overrides the calculated value; leave a key out to keep it automatic.
Those cells can be formulas, so you control the maths in the sheet.

### Pointing to a different sheet or tab

In Cloudflare: **Pages → your project → Settings → Variables and secrets** add
`SHEET_ID`, `PERF_GID`, `OVERRIDE_TAB`, `CAPITAL` or `CACHE_SECONDS`. Redeploy.

## Research page: end-of-day model vs market table

`research.html` shows "Expected payoff | LTP | Strike | LTP | Expected payoff" for NIFTY and SENSEX, from
`/api/snapshot` (`functions/api/snapshot.js`). It reads the **Research_Snapshot** tab of the Account Automation
sheet. A script in the LiveOptions sheet (Proption_Research_Snapshot.gs) copies the values there once each weekday
at about 3:40 PM IST. The LiveOptions sheet is never read by the website.

## Search engines and AI tools (prerender)

Most page text is drawn by JavaScript from `site.config.js`, which many AI crawlers do not run. At each deploy,
`scripts/prerender/prerender.mjs` runs the same scripts once and writes the text into each page's HTML, plus
structured data (Organization, founder, Course). In the browser a one-line inline script empties those blocks just
before the page scripts redraw them, so the site looks and behaves exactly as before.

- Cloudflare → Pages → proption-website → Settings → Build → **Build command**:
  `cd scripts/prerender && npm install --no-audit --no-fund && node prerender.mjs && rm -rf node_modules`
  (Build output directory stays `/`.)
- Without the build command the site still works; it just isn't prerendered.
- `robots.txt`, `sitemap.xml` and `llms.txt` are plain files at the root. Add new pages to `sitemap.xml` and to
  `PAGES` in the prerender script.

## First-time deploy (GitHub → Cloudflare Pages)

1. Push this folder to a GitHub repo (e.g. `proption-site`).
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build settings: Framework **None**, build command **empty**, output directory **`/`**. Save and deploy.
4. You get `proption-site.pages.dev`. Check it, then **Custom domains → Set up a custom domain → proption.in**
   (and `www.proption.in`). If the domain's DNS is already on Cloudflare it's one click; otherwise
   Cloudflare shows the CNAME to add at your registrar.
5. When the new site looks right, remove proption.in from Lovable so the domain points only here.

## Running it on your computer (optional)

```
npx wrangler pages dev .
```
Opens http://localhost:8788 with the live sheet data.

## About Us page
Text is in `about.html`. The team comes from `site.config.js` → `about`. Styles: `assets/about.css`.

## Brochure (PDF)
The "Download brochure (PDF)" buttons (Performance, Research, About Us) run `assets/brochure.js`. It builds a new PDF in the visitor's browser on every click: numbers from `/api/performance`, text from `about.html`, `research.html` and `site.config.js`. There is no stored PDF to update. Fonts and the PDF library are in `assets/brochure/`.

## Team photos
Square pictures in `assets/team/`, named in `site.config.js` → `about.team`. About Us and the brochure both use them. To replace one, upload it under a new file name and change the name in `site.config.js`; reusing a name can leave visitors with the old picture.

## Webinars and live classes
The Academy page (`academy.html`) lists sessions above the recorded course; proption.in/learn forwards there; `session.html` is each student's own page with the Join button.
Sessions and registrations live in a **separate private Google Sheet**. Do not use the performance sheet, which is linked publicly.

**One-time setup**
1. Create a new Google Sheet (sheets.new). Do not share it.
2. Extensions → Apps Script → delete what is there → paste `learn-backend/Learn.gs` → Save.
3. Choose `setup` in the toolbar → Run → allow access. The log shows `LEARN_SECRET`.
4. Deploy → New deployment → Web app → Execute as **Me**, Who has access **Anyone** → Deploy. Copy the web app URL.
5. Cloudflare → Pages project → Settings → Variables and secrets → add two **Secrets**: `LEARN_SCRIPT_URL` (the URL) and `LEARN_SECRET`. Retry the latest deployment.

**Adding a session**: fill one row in the `Sessions` tab and set Status to `Open`. Leave ID and Registered empty. The site updates in a minute or two.
- `Draft` hides it, `Closed` stops registration, `Cancelled` shows it as cancelled (tell registered students yourself).
- Meeting link accepts only meet.google.com and Zoom links. Students receive it only when they press Join, from 15 minutes before the start.
- A session with a price is a **live batch**: Price 25000 (including GST), Seats 25, Date = first class, one Meeting link for the whole batch.
  Add a row in `Class days` for every later class (Session ID, date, time). Students see it on their page and get reminders.
  Set Status to `Closed` to stop sales early and `Completed` when the batch ends.
- **Teacher**: leave `Taught by` empty for the first person in `site.config.js` → `learn.teachers`. Type another listed name to use that person. For a guest, type the name and fill in `About the teacher`.
- **Thumbnail**: leave empty and the website draws one. To use your own poster (16:9, for example 1280 × 720), paste an image link, or a Google Drive link shared as "Anyone with the link".
- After the session, paste a Recording link; registered students see it on their page.
- To cancel one student's seat, set Status to `Cancelled` in the `Registrations` tab.

If you change Learn.gs later: Deploy → Manage deployments → Edit → Version: New version. This keeps the same URL.

**Online payment (Razorpay)**: add three Cloudflare **Secrets**: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
In Razorpay add a webhook to `https://proption.in/api/learn/razorpay` with the event `order.paid` and the same webhook secret.
Until the first two are set, paid batches show "Enquire on WhatsApp". With test keys (`rzp_test_`) the sheet marks payments as TEST.
A second payment by the same student is noted in the Payment ID column as CHECK AND REFUND. Refunds are made in the Razorpay dashboard; then set the student's Status to `Cancelled`.

**Sharing**: every open session has a Share button. The link looks like `proption.in/live/S002`; it shows a preview card (picture: `assets/share-live.png`) and opens that session. It never contains the meeting link.

**Adding a student by hand** (paid by UPI or bank transfer): in `Registrations` fill in Session ID, Name, Email, WhatsApp and, if you like, Amount paid and Payment ID. Leave Reg ID and Status empty. Within 10 minutes the script fills in the rest and emails the student their link. If something is wrong, the Status column says what to check.

## Market statistics pages (/stats) — update daily

Three pages: `stats/expiry-day-straddle.html`, `stats/nifty-sensex-intraday-move.html`, `stats/india-vix-and-nifty-move.html`.
Market behaviour only (index move 9:20 AM → 2:30 PM, 9:20 ATM straddle as % of index, India VIX), never strategy P&L.

Data: one row per trading day — `date | index | dte | vix | straddle_pct | move_pct` — in two tabs of the Account Automation sheet:
- `Market_Stats` (gid 771002): backtest days, written by `scripts/stats/Proption_Market_Stats.gs` in the Prop_System sheet
  (run `updateMarketStats()` after each monthly backtest).
- `Market_Live` (gid 771003): each new day recorded live at ~9:20 AM and ~2:30 PM by `scripts/stats/Proption_Market_Live.gs`
  in the LiveOptions sheet (1-minute trigger; needs the price feed running). Backtest rows replace live rows for the same day.

Every build (including the 4:45 PM weekday redeploy) reads both tabs, computes the tables in `scripts/stats/build.mjs`
(`aggregate`), rewrites the three pages and prerenders them. If Market_Stats can't be read, `scripts/stats/days.json`
(the last saved backtest days) is used. Run alone: `node scripts/stats/build.mjs`.

## Intraday Stock System (V4) page (/intraday-stocks)

- Public text explains how V4 works. The record (metrics, charts, last three days' entries) is blurred and is fetched from
  `/api/v4` only after the visitor ticks and accepts the regulatory notice (asked every time the button is clicked).
- Data: tab `V4_Record` (gid 771004) of the Account Automation sheet holds one formula,
  `=QUERY(IMPORTRANGE(LiveOptions, "Stocks_intraday_V4!A1:O"), "select …")`, which copies only the trade columns
  (no instrument token, no trade id, nothing from other tabs). It updates by itself as the scanner writes rows.
- `functions/api/v4.js` computes the metrics; cached 15 minutes. Notice text lives in `intraday-stocks.html`.

## Performance behind a disclosure (Statistical Quant System)

- There is no Performance page any more: `/performance` redirects to `/strategies#sqs` (`_redirects`).
- No performance figure is shown anywhere without the visitor first ticking and accepting a disclosure.
  `assets/perfgate.js` adds the disclosure; "View performance" on the Statistical Quant System card then opens
  the full performance (tiles + all charts from `record.js`) in a pop-up and only then calls `/api/performance`.
- The brochure (it contains the same figures) asks for the same disclosure before downloading.
- The home hero and strip show facts (`hero.facts`, `strip` in site.config.js), not figures.

## Intraday Stock System: early-access list (/intraday-stocks#join)

- Form on the page → `POST /api/waitlist` → Learn Apps Script action `waitlist` → tab "Stock Calls Waitlist" in the
  private Learn sheet (one row per mobile number; a repeat updates it). Uses the Academy secrets LEARN_SCRIPT_URL / LEARN_SECRET.
- After changing `learn-backend/Learn.gs`, redeploy the web app: Deploy → Manage deployments → Edit → Version: New version → Deploy.
- Telegram alerts for the calls: `Proption_Telegram_Calls.gs` in the LiveOptions sheet (menu "Proption Calls").

## Personal Telegram calls (Intraday Stock System)

- Subscribers: tab "Stock Subscribers" in the Proption Academy sheet (menu "Stock calls" from Learn.gs: set up the tab,
  make start links). Status Active + Telegram chat filled + Plan ends today or later ⇒ receives calls.
- `functions/api/telegram.js`: Telegram webhook. /start CODE links the chat; /status, /risk N, /pause, /resume.
  Needs Cloudflare secret TG_BOT_TOKEN (+ LEARN_SCRIPT_URL, LEARN_SECRET). Request header checked against a secret derived from the token.
- `learn-backend/Proption_Telegram_Calls.gs` (in LiveOptions): posts to the test channel and privately to every active
  subscriber (quantity = risk per day ÷ 12 ÷ |entry − stop-loss|, protect_content on). Menu 5 points the bot at the website.

- Free access (for now): the form on /intraday-stocks#join adds each person to "Stock Subscribers" as Active
  (Learn.gs `FREE_ACCESS`: autoActivate, days) and returns their personal Telegram link, shown as "Connect Telegram"
  and emailed. The bot username must be saved once (Stock calls → Make start links asks for it).

## Option Chain page (/option-chain)
- NIFTY and SENSEX chain (data delayed by 1 minute) for the nearest weekly expiry, with a NIFTY/SENSEX toggle. The page polls `/api/chain` every 60 seconds.
- `/api/chain` reads the **Option_Chain** tab (gid 771005) of the Account Automation sheet. That tab pulls only the needed columns from LiveOptions `Nifty_Calc_SA` / `Sensex_Calc_SA` with IMPORTRANGE + QUERY (no OI, IV or theta). The LiveOptions sheet is never read by the website.
- Columns: EV, Max profit, PMP, POP, Breakeven, LTP | Strike | LTP, Breakeven, POP, PMP, Max profit, EV. On phones only LTP and POP show, with a "Show all columns" button.
- Server cache: 45 seconds; browsers don't cache.

## Tools page (hidden)
- /tools is hidden: no links in the menu, footer, sitemap, llms.txt or stats pages, and the page carries `noindex`. The page file still exists, so it can be brought back by restoring the links.
