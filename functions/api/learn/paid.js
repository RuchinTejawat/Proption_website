// POST /api/learn/paid { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// The student's browser calls this right after paying. Nothing is trusted until the signature and Razorpay's own record agree.
import { json, configured, sameSite, canPay, razorpay, signedBy, recordPayment } from "../../_learn.js";

export async function onRequestPost({ request, env }) {
  if (!configured(env) || !canPay(env)) return json({ ok: false, error: "unavailable" }, 503);
  if (!sameSite(request)) return json({ ok: false, error: "denied" }, 403);
  const b = await request.json().catch(() => ({}));
  const oid = String(b.razorpay_order_id || ""), pid = String(b.razorpay_payment_id || "");
  if (!/^order_\w+$/.test(oid) || !/^pay_\w+$/.test(pid) || !(await signedBy(env.RAZORPAY_KEY_SECRET, `${oid}|${pid}`, b.razorpay_signature))) return json({ ok: false, error: "signature" }, 400);
  try {
    let [order, pay] = await Promise.all([razorpay(env, `/orders/${oid}`), razorpay(env, `/payments/${pid}`)]);
    if (pay.order_id !== oid || pay.amount !== order.amount) return json({ ok: false, error: "mismatch" }, 400);
    if (pay.status === "authorized") pay = await razorpay(env, `/payments/${pid}/capture`, { amount: pay.amount, currency: "INR" });
    if (pay.status !== "captured") return json({ ok: false, error: "unpaid" }, 409);
    const d = await recordPayment(env, order, pid);
    return json(d, d.ok ? 200 : 409);
  } catch (e) {
    console.error("learn paid", e);            // Razorpay's webhook still completes the registration
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
