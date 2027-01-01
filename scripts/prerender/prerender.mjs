// Prerender: runs the site's own scripts once at deploy time (in a light DOM, no browser)
// and writes the text they produce into each page's HTML, so search engines and AI tools
// that don't run JavaScript can read the pages. In the browser nothing changes: a tiny
// inline script empties those containers just before the page scripts fill them again.
//
// Cloudflare Pages build command (run from the repo root):
//   cd scripts/prerender && npm install --no-audit --no-fund && node prerender.mjs && rm -rf node_modules
// If it fails, the build stops and the last deployment stays live; nothing is half-written.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { parseHTML } from "linkedom";
import { buildPerformance, readTab } from "../../functions/api/performance.js";
import { buildStatsPages, validStats, aggregate, parseDayRows } from "../stats/build.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SITE_URL = "https://proption.in";
const PAGES = ["index.html", "strategies.html", "academy.html", "about.html", "research.html", "tools.html", "option-chain.html", "intraday-stocks.html", "statistical-quant-system.html",
  ...readdirSync(join(ROOT, "legal")).filter((f) => f.endsWith(".html")).map((f) => "legal/" + f),
  ...readdirSync(join(ROOT, "stats")).filter((f) => f.endsWith(".html")).map((f) => "stats/" + f)];

// Live performance numbers, read once from the public sheet (same code as /api/performance).
let perf = null;
try { perf = await buildPerformance({ SHEET_ID: "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs", PERF_TAB: "Normalized Performance 2026", PERF_GID: "874859976", OVERRIDE_TAB: "Website", CAPITAL: "3500000", CACHE_SECONDS: "300" }, fetch); }
catch (e) { console.warn("[prerender] performance numbers not available, pages keep their placeholders:", e.message); }

// Market statistics pages (/stats). One row per trading day from two tabs of the Account Automation sheet:
//   Market_Stats — backtest days, written by Proption_Market_Stats.gs (Prop_System sheet) after each monthly backtest
//   Market_Live  — days recorded live at 9:20 / 2:30 by Proption_Market_Live.gs (LiveOptions sheet)
// If Market_Stats can't be read, the saved scripts/stats/days.json is used, so the build never fails because of it.
{
  const SHEET = { SHEET_ID: "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs" };
  const daysFile = join(ROOT, "scripts", "stats", "days.json");
  let bt = [], live = [], from = "saved days.json";
  try {
    const { rows } = await readTab(SHEET, "Market_Stats", "771002", fetch);
    bt = parseDayRows(rows);
    if (bt.length > 500) { from = "Market_Stats tab"; writeFileSync(daysFile, JSON.stringify(rows.slice(1))); } else bt = [];
  } catch (e) { console.warn("[prerender] Market_Stats tab not available:", e.message); }
  if (!bt.length) bt = parseDayRows(JSON.parse(readFileSync(daysFile, "utf8")));
  try { live = parseDayRows((await readTab(SHEET, "Market_Live", "771003", fetch)).rows); }
  catch (e) { console.warn("[prerender] Market_Live tab not available:", e.message); }
  const stats = aggregate(bt, live);
  stats.updated = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).replace(",", "");
  if (validStats(stats)) console.log(`[prerender] stats pages from ${from} + ${stats.live_days} live days, data to ${stats.to}:`, buildStatsPages(stats, ROOT).join(", "));
  else console.warn("[prerender] stats incomplete; keeping the committed /stats pages");
}

const never = () => new Promise(() => {});
// A script error after the page has rendered (a timer, a scroll call) must not stop the build.
process.on("uncaughtException", (e) => console.warn("[prerender] ignored late script error:", e.message));
process.on("unhandledRejection", (e) => console.warn("[prerender] ignored late script error:", e && e.message));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let SITE = null;

async function render(file) {
  const src = readFileSync(join(ROOT, file), "utf8");
  const base = file.includes("/") ? "../" : "";
  const out = parseHTML(src).document;                    // what we write: the original page, plus filled containers
  const { document, window } = parseHTML(src);             // where the scripts run
  const empty = [...out.querySelectorAll("body [id]")].filter((el) => !el.children.length && !el.textContent.trim()).map((el) => el.id);

  const noop = () => {};
  for (const k of ["scrollTo", "scrollBy", "scrollIntoView", "focus", "showModal", "close"]) if (!window.HTMLElement.prototype[k]) window.HTMLElement.prototype[k] = noop;
  const timers = [];
  const ctx = {
    document, console, URL, URLSearchParams, Intl, Date, Math, JSON, Promise, Map, Set, Array, Object, Number, String, Boolean, RegExp, Error,
    encodeURIComponent, decodeURIComponent, isNaN, isFinite, parseFloat, parseInt,
    location: new URL(SITE_URL + "/" + file.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "")),
    navigator: { userAgent: "prerender", language: "en-IN" }, history: { replaceState: noop, pushState: noop },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop }, sessionStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop, addListener: noop }),
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
    Image: class { set src(v) {} },
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame: noop, performance: { now: () => Date.now() },
    setTimeout: (fn, ms) => { const t = setTimeout(fn, Math.min(ms || 0, 50)); timers.push(t); return t; }, clearTimeout,
    setInterval: () => 0, clearInterval: noop,
    getComputedStyle: () => ({ getPropertyValue: () => "" }),
    addEventListener: noop, removeEventListener: noop, scrollTo: noop, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
    HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, Event: window.Event, CustomEvent: window.CustomEvent,
    fetch: async (url) => {
      const u = String(url);
      if (u.includes("/api/performance") && perf) return { ok: true, json: async () => perf };
      return never();                                       // sessions, snapshot: filled in the browser
    },
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);

  for (const s of document.querySelectorAll("script[src]")) {
    const path = s.getAttribute("src").split("?")[0];
    if (/^https?:/.test(path)) continue;
    try { vm.runInContext(readFileSync(join(ROOT, file.includes("/") ? dirname(file) : "", path), "utf8"), ctx, { filename: path }); }
    catch (e) { console.warn(`[prerender] ${file}: ${path} stopped early (${e.message}); keeping what it rendered`); }
  }
  await sleep(300);
  SITE = SITE || ctx.SITE;

  // Copy the filled containers into the original page and mark them.
  let filled = 0;
  for (const id of empty) {
    const from = document.getElementById(id), to = out.getElementById(id);
    if (!from || !to || !from.innerHTML.trim()) continue;
    from.querySelectorAll("canvas, script, dialog").forEach((n) => n.remove());
    from.querySelectorAll("svg").forEach((n) => { if (n.outerHTML.length > 4000) n.remove(); });   // keep icons, drop big charts
    to.innerHTML = from.innerHTML;
    to.setAttribute("data-pre", "");
    filled++;
  }
  if (filled) {
    const clear = out.createElement("script");
    clear.textContent = 'document.querySelectorAll("[data-pre]").forEach(function(e){e.replaceChildren()})';
    const first = out.querySelector("body script[src]");
    first ? first.before(clear) : out.body.append(clear);
  }
  addHead(out, file);
  writeFileSync(join(ROOT, file), "<!doctype html>\n" + out.documentElement.outerHTML + "\n");
  console.log(`[prerender] ${file}: ${filled} sections written`);
}

function addHead(doc, file) {
  const path = "/" + file.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "");
  if (!doc.querySelector('link[rel="canonical"]')) {
    const l = doc.createElement("link"); l.setAttribute("rel", "canonical"); l.setAttribute("href", SITE_URL + path); doc.head.append(l);
  }
  const S = SITE || {};
  const org = { "@type": "Organization", "@id": SITE_URL + "/#org", name: "Proption Fintech", url: SITE_URL, logo: SITE_URL + "/assets/logo-light.svg",
    description: "Quant research and options-trading education firm from Udaipur, India, built on rules-based index-options strategies.",
    founder: { "@id": SITE_URL + "/about#founder" }, sameAs: ["https://www.youtube.com/@RuchinTejawat92"] };
  const founder = { "@type": "Person", "@id": SITE_URL + "/about#founder", name: "Ruchin Tejawat", jobTitle: "Founder",
    alumniOf: [{ "@type": "CollegeOrUniversity", name: "Indian Institute of Technology Kanpur" }], worksFor: { "@id": SITE_URL + "/#org" },
    knowsAbout: ["Options trading", "Quantitative finance", "Volatility", "Option Greeks", "Position sizing"] };
  const graph = [org];
  if (path === "/") graph.push({ "@type": "WebSite", "@id": SITE_URL + "/#site", url: SITE_URL, name: "Proption Fintech", publisher: { "@id": SITE_URL + "/#org" } }, founder);
  if (path === "/about") graph.push(founder);
  if (path === "/academy") {
    const A = S.academy || {};
    graph.push({ "@type": "Course", name: A.name || "Statistical Options Trading Program", description: A.text || "", provider: { "@id": SITE_URL + "/#org" },
      instructor: { "@id": SITE_URL + "/about#founder" }, inLanguage: ["en", "hi"],
      hasCourseInstance: [{ "@type": "CourseInstance", courseMode: "online", courseWorkload: "PT15H" }] });
  }
  if (path === "/tools") for (const [id, name, text] of [["expected-move", "Expected move from implied volatility", "Works out the one and two standard deviation move of an index from spot, implied volatility and days to expiry."],
      ["probability", "Probability the index stays in a range", "Works out the chance an index ends expiry between two levels, from implied volatility (lognormal model)."],
      ["position-size", "Options position size calculator", "Works out how many lots to trade from capital, risk per trade and stop-loss."]])
    graph.push({ "@type": "WebApplication", "@id": `${SITE_URL}/tools#${id}`, name, description: text, url: `${SITE_URL}/tools#${id}`, applicationCategory: "FinanceApplication", operatingSystem: "Any", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, provider: { "@id": SITE_URL + "/#org" } });
  const tag = doc.createElement("script"); tag.setAttribute("type", "application/ld+json");
  tag.textContent = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  doc.head.append(tag);
}

for (const f of PAGES) await render(f);
process.exit(0);
