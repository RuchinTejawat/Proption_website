// Cloudflare Pages Function: GET /api/chain
//
// Feeds the Strategy Builder page. It calls a Google Apps Script web app that
// lives inside the LiveOptions sheet and returns only the option-chain columns
// (strike, CE LTP, PE LTP) plus spot, future, lot size, expiry and VIX.
//
// The script address (with its access key) is kept in Cloudflare as the
// secret CHAIN_SOURCE_URL — it is never in this repository or sent to visitors.
// Everything returned below is rebuilt field by field, so nothing else that the
// source might send can pass through to the browser.
//
// Optional Cloudflare variable: CHAIN_CACHE_SECONDS (default 15).

export async function onRequestGet(context) {
  const src = context.env.CHAIN_SOURCE_URL;
  const ttl = Math.max(5, Number(context.env.CHAIN_CACHE_SECONDS) || 15);
  if (!src) return reply({ ok: false, error: "not_configured" }, 0);

  const url = new URL(context.request.url);
  const cache = caches.default;
  const cacheKey = new Request(url.origin + "/api/chain", { method: "GET" });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let raw;
  try {
    const r = await fetch(src, { redirect: "follow", headers: { accept: "application/json" } });
    raw = await r.json();
  } catch (e) {
    return reply({ ok: false, error: "source_unavailable" }, 0);
  }
  if (!raw || raw.ok !== true) return reply({ ok: false, error: "source_error" }, 0);

  const out = { ok: true, asOf: num(raw.asOf) || Date.now(), nifty: clean(raw.nifty), sensex: clean(raw.sensex) };
  const res = reply(out, ttl);
  context.waitUntil(cache.put(cacheKey, res.clone()));
  return res;
}

function clean(t) {
  if (!t || typeof t !== "object") return null;
  let vix = num(t.vix);
  if (vix != null && vix > 1) vix = vix / 100; // "14.03%" read as 14.03
  const chain = Array.isArray(t.chain)
    ? t.chain
        .map((r) => (Array.isArray(r) ? [num(r[0]), num(r[1]), num(r[2])] : null))
        .filter((r) => r && r[0] > 0)
        .slice(0, 400)
    : [];
  return {
    spot: num(t.spot), future: num(t.future), atm: num(t.atm), step: num(t.step),
    vix, lot: num(t.lot), expiry: num(t.expiry), chain,
  };
}

function num(v) {
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

function reply(body, ttl) {
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    },
  });
}
