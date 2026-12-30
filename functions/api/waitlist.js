// POST /api/waitlist { name, phone, email, risk, experience, consent }
// Early-access list for the Intraday Stock System calls. Saved to the "Stock Calls Waitlist" tab of the private
// Learn sheet through its Apps Script (same secrets as the Academy: LEARN_SCRIPT_URL, LEARN_SECRET). No payment.
import { json, configured, callScript, sameSite } from "../_learn.js";

const RISKS = ["₹1,000", "₹2,500", "₹5,000", "₹10,000", "Not sure yet"];
const EXP = ["New to trading", "Less than 1 year", "1 to 3 years", "More than 3 years"];

export async function onRequestPost({ request, env }) {
  if (!configured(env)) return json({ ok: false, error: "closed" }, 503);
  if (!sameSite(request)) return json({ ok: false, error: "denied" }, 403);
  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: "invalid" }, 400); }
  if (b.website) return json({ ok: true });                      // hidden field that only bots fill in
  const name = String(b.name || "").trim(), email = String(b.email || "").trim(), phone = String(b.phone || "").replace(/[^\d]/g, "").replace(/^91(?=\d{10}$)/, "");
  if (name.length < 2 || name.length > 80) return json({ ok: false, error: "name" }, 400);
  if (!/^[6-9]\d{9}$/.test(phone)) return json({ ok: false, error: "phone" }, 400);
  if (email.length > 120 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(email)) return json({ ok: false, error: "email" }, 400);
  if (b.consent !== true) return json({ ok: false, error: "consent" }, 400);
  const risk = RISKS.includes(b.risk) ? b.risk : "Not sure yet", experience = EXP.includes(b.experience) ? b.experience : "";
  try {
    const d = await callScript(env, { action: "waitlist", name, phone, email, risk, experience });
    return json(d.ok ? { ok: true, again: !!d.again } : { ok: false, error: d.error || "unavailable" }, d.ok ? 200 : 502);
  } catch (e) {
    console.error("waitlist", e);
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
