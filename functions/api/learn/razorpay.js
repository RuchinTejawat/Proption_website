// POST /api/learn/razorpay: Razorpay's webhook, event "order.paid".
// Completes a registration even if the student closed the browser right after paying.
import { json, configured, canPay, signedBy, recordPayment } from "../../_learn.js";

export async function onRequestPost({ request, env }) {
  if (!configured(env) || !canPay(env) || !env.RAZORPAY_WEBHOOK_SECRET) return json({ ok: false }, 503);
  const raw = await request.text();
  if (!(await signedBy(env.RAZORPAY_WEBHOOK_SECRET, raw, request.headers.get("x-razorpay-signature")))) return json({ ok: false }, 400);
  const e = JSON.parse(raw), order = e.payload?.order?.entity, pay = e.payload?.payment?.entity;
  if (e.event !== "order.paid" || !order?.notes?.regId || !pay) return json({ ok: true, ignored: true });   // e.g. payments from your other pages
  const d = await recordPayment(env, order, pay.id);
  // "busy" and "server" are temporary: an error code makes Razorpay try again later.
  return json({ ok: !!d.ok }, d.ok || !["busy", "server"].includes(d.error) ? 200 : 503);
}
