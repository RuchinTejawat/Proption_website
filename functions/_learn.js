// Shared by /api/learn, /api/learn/register and /api/learn/session.
// Talks to the Apps Script in the private "Learn" sheet (learn-backend/Learn.gs).
// Cloudflare needs two secrets: LEARN_SCRIPT_URL and LEARN_SECRET.
export const JOIN_EARLY = 15 * 60000;   // Join opens this long before the start
export const JOIN_LATE = 30 * 60000;    // and stays open this long after the planned end
// Each Cloudflare location keeps its own copy. Under 1 minute old: use it. Up to 5 minutes: use it and refresh in the
// background. Older: fetch first, and fall back to the copy (kept 1 hour) only if the sheet does not answer.
const FRESH = 60000, STALE = 300000, USABLE = 3600000;

export const json = (body, status = 200, cache = "no-store") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache } });

export const configured = (env) => !!(env.LEARN_SCRIPT_URL && env.LEARN_SECRET);

export async function callScript(env, body, timeout = 25000) {
  const r = await fetch(env.LEARN_SCRIPT_URL, {
    method: "POST", headers: { "content-type": "application/json" }, redirect: "follow",
    body: JSON.stringify({ ...body, secret: env.LEARN_SECRET }), signal: AbortSignal.timeout(timeout),
  });
  if (!r.ok) throw new Error("script " + r.status);
  return r.json();
}

// Sessions, including private meeting links: only for use inside these functions.
// needId: a session the caller must find. If the saved copy does not have it, the sheet is read again at once.
export async function getSessions(context, needId) {
  const { env } = context, cache = caches.default;
  // The copy is stored under an address outside proption.in that contains the hashed secret, so no visitor can request it.
  const key = new Request("https://learn-cache.invalid/" + (await sha(env.LEARN_SECRET)));
  const refresh = async () => {
    const d = await callScript(env, { action: "sessions" });
    if (!d.ok) throw new Error(d.error);
    d.at = Date.now();
    await cache.put(key, new Response(JSON.stringify(d), { headers: { "cache-control": `max-age=${USABLE / 1000}` } }));
    return d;
  };
  const hit = await cache.match(key);
  if (!hit) return refresh();
  const d = await hit.json();
  const age = Date.now() - d.at, missing = needId && !d.sessions.some((x) => x.id === needId);
  if (age > STALE || missing) {
    try { return await refresh(); } catch (e) { console.error("learn refresh", e); return d; }
  }
  if (age > FRESH) context.waitUntil(refresh().catch((e) => console.error("learn refresh", e)));
  return d;
}

export function meetingUrl(link) {
  try {
    const u = new URL(link), h = u.hostname;
    if (u.protocol === "https:" && (h === "meet.google.com" || /(^|\.)zoom\.(us|com)$/.test(h))) return u.href;
  } catch {}
  return null;
}
export const webUrl = (link) => { try { const u = new URL(link); return u.protocol === "https:" ? u.href : null; } catch { return null; } };

export async function checkToken(env, token) {
  const m = /^([A-Za-z0-9]{1,40})\.([a-f0-9]{16})\.([A-Za-z0-9_-]{43})$/.exec(String(token || ""));
  if (!m) return null;
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(env.LEARN_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sig = Uint8Array.from(atob(m[3].replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  return (await crypto.subtle.verify("HMAC", k, sig, enc.encode(`${m[1]}.${m[2]}`))) ? { sessionId: m[1], regId: m[2] } : null;
}

export function sameSite(request) {
  const o = request.headers.get("origin");
  try { return !!o && new URL(o).host === new URL(request.url).host; } catch { return false; }
}

async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("cache:" + s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// ─── Razorpay ──────────────────────────────────────────────────────────────
// Secrets: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET.
export const canPay = (env) => !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

export async function razorpay(env, path, body) {
  const r = await fetch((env.RAZORPAY_API || "https://api.razorpay.com/v1") + path, {
    method: body ? "POST" : "GET",
    headers: { authorization: "Basic " + btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`), "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`razorpay ${path.split("/")[1]} ${r.status}`);
  return r.json();
}

// Razorpay signs with HMAC-SHA256, written in hex.
export async function signedBy(secret, text, hex) {
  if (!secret || !/^[a-f0-9]{64}$/.test(String(hex || ""))) return false;
  const enc = new TextEncoder(), key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16)), enc.encode(text));
}

// Records a finished payment in the sheet. The order says who paid and for what: it was created by our own server.
export const recordPayment = (env, order, paymentId) => callScript(env, {
  action: "paid", regId: String(order.notes?.regId || ""), paymentId, orderId: order.id, amount: order.amount / 100, test: env.RAZORPAY_KEY_ID.startsWith("rzp_test_"),
});
