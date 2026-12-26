// GET /live/S002: the link to share. Shows a preview card on WhatsApp, LinkedIn, X and others, then opens that session on the Academy page.
// It never contains the meeting link: people still have to register or pay.
import { configured, getSessions } from "../_learn.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function onRequestGet(context) {
  const { origin } = new URL(context.request.url), id = String(context.params.id || "").toUpperCase();
  let s = null;
  if (configured(context.env) && /^[A-Z0-9]{1,40}$/.test(id)) {
    try { s = (await getSessions(context, id)).sessions.find((x) => x.id.toUpperCase() === id && x.status !== "Cancelled" && x.end > Date.now()); }
    catch (e) { console.error("live", e); }
  }
  if (!s) return Response.redirect(origin + "/academy#live", 302);
  const when = new Date(s.start).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).replace(/\b(am|pm)\b/, (x) => x.toUpperCase()) + " IST";
  const title = `${s.title} | ${s.price ? "Live batch" : s.type === "Webinar" ? "Free live webinar" : "Free live class"}`;
  const text = `${s.price ? "Starts " : ""}${when} on ${s.platform}, with ${s.teacher || "Ruchin Tejawat"}. ${s.price ? `All 6 modules, taught live. ₹${s.price.toLocaleString("en-IN")} including GST.` : "Register free on proption.in."}`;
  const to = `/academy#${s.id}`, url = `${origin}/live/${s.id}`;
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(text)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Proption Fintech"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(text)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${origin}/assets/share-live.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Proption Academy: live classes on statistical options trading">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${esc(to)}"><script>location.replace(${JSON.stringify(to)})</script></head>
<body style="font-family:sans-serif;padding:40px"><a href="${esc(to)}">Open ${esc(s.title)}</a></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=60" } });
}
