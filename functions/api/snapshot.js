// Cloudflare Pages Function: GET /api/snapshot
//
// End-of-day table for the Research page: model (expected payoff) price and
// market price for 10 strikes of NIFTY and SENSEX. It reads the
// "Research_Snapshot" tab of the Account Automation sheet, which a script in
// the LiveOptions sheet fills once a day after market close. The LiveOptions
// sheet itself is never read from here.
import { readTab, toNum } from "./performance.js";

const DEFAULTS = {
  SHEET_ID: "17cfDVer-_asbVh2n-GQQEr6pzwi67_j93nmq8z9OeYs",
  SNAPSHOT_TAB: "Research_Snapshot",
  SNAPSHOT_GID: "771001",
  SNAPSHOT_CACHE_SECONDS: "1800",
};

export async function onRequestGet(context) {
  const env = { ...DEFAULTS };
  for (const k of [...Object.keys(DEFAULTS), "GOOGLE_SERVICE_ACCOUNT", "GOOGLE_API_KEY"]) {
    if (context.env[k]) env[k] = context.env[k];
  }
  const url = new URL(context.request.url);
  const cache = caches.default;
  const key = new Request(url.origin + "/api/snapshot", { method: "GET" });
  if (!url.searchParams.has("fresh")) { const hit = await cache.match(key); if (hit) return hit; }

  try {
    const { rows } = await readTab(env, env.SNAPSHOT_TAB, env.SNAPSHOT_GID, fetch);
    const body = parseSnapshot(rows);
    const res = new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${Number(env.SNAPSHOT_CACHE_SECONDS)}` },
    });
    context.waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: "unavailable" }), { status: 502, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  }
}

export function parseSnapshot(rows) {
  // A1 holds "As of: 23 Dec 2026, market close" (column A is all text, so the public CSV keeps it)
  const asOf = String((rows[0] || [])[0] || "").replace(/^as of:?\s*/i, "").trim();
  const out = { ok: true, asOf, indices: {} };
  for (const r of rows.slice(2)) {
    const ix = String(r[0] || "").trim().toUpperCase();
    if (ix !== "NIFTY" && ix !== "SENSEX") continue;
    const strike = toNum(r[3]);
    if (!(strike > 0)) continue;
    const t = (out.indices[ix] ||= { spot: toNum(r[1]), future: toNum(r[2]), rows: [] });
    t.rows.push({ strike, ceModel: toNum(r[4]), ceLtp: toNum(r[5]), peLtp: toNum(r[6]), peModel: toNum(r[7]) });
  }
  for (const t of Object.values(out.indices)) t.rows.sort((a, b) => a.strike - b.strike);
  out.ok = Object.keys(out.indices).length > 0;
  return out;
}
