// Cloudflare Pages Function: GET /api/chain
//
// Live option chain for the Option Chain page (NIFTY and SENSEX). It reads the
// "Option_Chain" tab of the Account Automation sheet, which pulls only the
// chain columns from LiveOptions with IMPORTRANGE (no OI, IV or theta). The
// LiveOptions sheet itself is never read from here.
//
// Tab layout: A1 "NIFTY", A2:B12 label/value pairs (spot, future, ATM, VIX,
// lot size, expiry, time of the last update...), A14 header row and the chain
// below it in A:M. The same for SENSEX in O:AA.
import { readTab, toNum, parseCSV } from "./performance.js";

const DEFAULTS = {
  SHEET_ID: "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs",
  CHAIN_TAB: "Option_Chain",
  CHAIN_GID: "771005",
  CHAIN_CACHE_SECONDS: "45",
};

export async function onRequestGet(context) {
  const env = { ...DEFAULTS };
  for (const k of [...Object.keys(DEFAULTS), "GOOGLE_SERVICE_ACCOUNT", "GOOGLE_API_KEY"]) {
    if (context.env[k]) env[k] = context.env[k];
  }
  const url = new URL(context.request.url);
  const cache = caches.default;
  // One shared copy for at most 45 seconds, so every visitor polling each minute sees fresh numbers
  const key = new Request(url.origin + "/api/chain?v=1", { method: "GET" });
  const out = (body, status = 200) => new Response(body, { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
  if (!url.searchParams.has("fresh")) { const hit = await cache.match(key); if (hit) return out(await hit.text()); }
  try {
    const { rows } = await readTab(env, env.CHAIN_TAB, env.CHAIN_GID, fetch);
    let parsed = parseChain(rows);
    if (!parsed.ok) {
      // Second try: the plain CSV export of the tab, which keeps every cell as shown
      const r = await fetch(`https://docs.google.com/spreadsheets/d/${env.SHEET_ID}/export?format=csv&gid=${env.CHAIN_GID}`, { redirect: "follow" });
      const text = await r.text();
      if (r.ok && !text.trim().startsWith("<")) parsed = parseChain(parseCSV(text));
    }
    const body = JSON.stringify(parsed);
    context.waitUntil(cache.put(key, new Response(body, { headers: { "content-type": "application/json", "cache-control": `max-age=${Number(env.CHAIN_CACHE_SECONDS)}` } })));
    return out(body);
  } catch (e) {
    return out(JSON.stringify({ ok: false, error: "unavailable" }), 502);
  }
}

const pct = (v) => {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = toNum(s);
  if (n == null || !isFinite(n)) return null;
  return s.includes("%") ? n : (Math.abs(n) <= 1.5 ? n * 100 : n);
};
const num = (v) => { const n = toNum(v); return n == null || !isFinite(n) ? null : n; };

// "1/5/2027 15:30:00" (sheet locale M/D/YYYY) → ISO string in IST
function when(v) {
  const m = String(v || "").match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const [, mo, d, y, h, mi, s] = m;
  const p = (x) => String(x).padStart(2, "0");
  return `${y}-${p(mo)}-${p(d)}T${p(h)}:${p(mi)}:${p(s || 0)}+05:30`;
}

function block(rows, col, fallbackName) {
  // Find the chain's header row ("Strike" in the 7th column of the block), so the reader
  // does not depend on exact row numbers (the public CSV can drop empty rows).
  let head = -1;
  for (let r = 0; r < rows.length; r++) if (/^strike$/i.test(String((rows[r] || [])[col + 6] || "").trim())) { head = r; break; }
  if (head < 0) return null;
  const first = String((rows[0] || [])[col] || "").trim().toUpperCase();
  const name = /^(NIFTY|SENSEX)$/.test(first) ? first : fallbackName;
  const meta = {};
  for (let r = 0; r < head; r++) {
    const k = String((rows[r] || [])[col] || "").trim().toLowerCase();
    const v = (rows[r] || [])[col + 1];
    if (k && v !== undefined && String(v).trim() !== "") meta[k] = v;
  }
  const find = (re) => { for (const k of Object.keys(meta)) if (re.test(k)) return meta[k]; return null; };
  const chain = [];
  for (let r = head + 1; r < rows.length; r++) {
    const c = (rows[r] || []).slice(col, col + 13);
    const strike = num(c[6]);
    if (!(strike > 0)) continue;
    chain.push({
      strike,
      ce: { ev: num(c[0]), maxProfit: num(c[1]), pmp: pct(c[2]), pop: pct(c[3]), be: num(c[4]), ltp: num(c[5]) },
      pe: { ltp: num(c[7]), be: num(c[8]), pop: pct(c[9]), pmp: pct(c[10]), maxProfit: num(c[11]), ev: num(c[12]) },
    });
  }
  chain.sort((a, b) => a.strike - b.strike);
  return {
    name,
    spot: num(find(/spot/)),
    future: num(find(/synthetic/)),
    atm: num(find(/^atm/)),
    step: num(find(/step/)),
    vix: pct(find(/vix/)),
    lot: num(find(/lot/)),
    expiry: when(find(/expiry date/)),
    updated: when(find(/^today/)),
    daysToExpiry: num(find(/time to expiry/)),
    chain,
  };
}

export function parseChain(rows) {
  const out = { ok: false, indices: {} };
  for (const [col, nm] of [[0, "NIFTY"], [14, "SENSEX"]]) {
    const b = block(rows, col, nm);
    if (b && b.chain.length) out.indices[b.name] = b;
  }
  out.ok = Object.keys(out.indices).length > 0;
  return out;
}
