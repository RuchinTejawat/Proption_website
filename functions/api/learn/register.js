// POST /api/learn/register { sessionId, name, email, phone, updates }
import { json, configured, callScript, sameSite } from "../../_learn.js";

export async function onRequestPost({ request, env }) {
  if (!configured(env)) return json({ ok: false, error: "closed" }, 503);
  if (!sameSite(request)) return json({ ok: false, error: "denied" }, 403);
  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: "invalid" }, 400); }
  if (b.website) return json({ ok: true, already: true });          // hidden field that only bots fill in
  const name = String(b.name || "").trim(), email = String(b.email || "").trim(), phone = String(b.phone || "").replace(/[^\d]/g, "");
  if (name.length < 2 || name.length > 80) return json({ ok: false, error: "name" }, 400);
  if (email.length > 120 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(email)) return json({ ok: false, error: "email" }, 400);
  if (phone.length < 10 || phone.length > 15) return json({ ok: false, error: "phone" }, 400);
  try {
    const d = await callScript(env, { action: "register", sessionId: String(b.sessionId || "").slice(0, 40), name, email, phone, updates: b.updates === true });
    return json(d, d.ok ? 200 : 409);
  } catch (e) {
    console.error("learn register", e);
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
