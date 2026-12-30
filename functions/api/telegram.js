// POST /api/telegram — Telegram calls this when someone presses Start in the bot or types a command.
// Set up once from the LiveOptions sheet: menu "Proption Calls → 5. Connect bot to website".
// Cloudflare needs the secret TG_BOT_TOKEN (the same token BotFather gave you), plus the Academy's
// LEARN_SCRIPT_URL and LEARN_SECRET (subscribers live in the "Stock Subscribers" tab of the Proption Academy sheet).
// Telegram proves each request with a header derived from the bot token, so nobody else can call this.
import { configured, callScript } from "../_learn.js";

export async function webhookSecret(token) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("proption-webhook:" + token));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}

const HELP = [
  "<b>Commands</b>",
  "/status: your plan and risk",
  "/risk 24000: change your risk per day (₹); calls are sized at one twelfth of it per entry",
  "/pause: stop calls for now",
  "/resume: start them again",
].join("\n");

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const statusText = (d) =>
  `<b>${esc(d.name)}</b>\nStatus: ${esc(d.status || "–")}${d.ends ? ` · plan ends ${esc(d.ends)}` : ""}\n` +
  `Risk per day: ${inr(d.riskDay)} → ${inr(d.riskDay / 12)} per entry`;

export async function onRequestPost({ request, env }) {
  const ok = () => new Response("ok");
  if (!env.TG_BOT_TOKEN) return new Response("not set up", { status: 503 });
  if (request.headers.get("x-telegram-bot-api-secret-token") !== (await webhookSecret(env.TG_BOT_TOKEN))) return new Response("denied", { status: 403 });
  let u; try { u = await request.json(); } catch { return ok(); }

  const send = (chat, text) => fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/sendMessage`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true }),
  }).catch(() => {});

  // Someone blocked the bot: mark the row so no more calls are sent.
  const mc = u.my_chat_member;
  if (mc && mc.chat && mc.chat.type === "private" && mc.new_chat_member && mc.new_chat_member.status === "kicked") {
    if (configured(env)) await callScript(env, { action: "tg_cmd", chatId: String(mc.chat.id), cmd: "blocked" }).catch(() => {});
    return ok();
  }

  const m = u.message;
  if (!m || !m.chat || m.chat.type !== "private" || typeof m.text !== "string") return ok();
  const chat = String(m.chat.id), text = m.text.trim();
  const [cmdRaw, ...rest] = text.split(/\s+/), cmd = cmdRaw.toLowerCase().replace(/@\w+$/, ""), arg = rest.join(" ");
  if (!configured(env)) { await send(chat, "Sorry, sign-ups are not open just now."); return ok(); }

  try {
    if (cmd === "/start") {
      if (!arg) { await send(chat, "Hello! To get the calls, please open the personal link we sent you. It connects this chat to your subscription."); return ok(); }
      const name = [m.from && m.from.first_name, m.from && m.from.username ? "@" + m.from.username : ""].filter(Boolean).join(" ");
      const d = await callScript(env, { action: "tg_start", code: arg.slice(0, 40), chatId: chat, tgName: name });
      if (d.ok) await send(chat, `${d.again ? "You're already connected" : "Welcome " + esc(d.name.split(" ")[0]) + ", you're connected"}.\n\n` + statusText(d) +
        "\n\nCalls arrive here from 9:20 AM to 2:30 PM, with stop-loss and target alerts, a 3:20 PM reminder and a 4 PM summary.\n\n" + HELP);
      else if (d.error === "used") await send(chat, "This link has already been used on another Telegram account. Please contact us if that wasn't you.");
      else await send(chat, "This link isn't valid. Please use the personal link we sent you, or contact us.");
      return ok();
    }
    const map = { "/status": "status", "/risk": "risk", "/pause": "pause", "/resume": "resume" };
    if (!map[cmd]) { await send(chat, HELP); return ok(); }
    const val = cmd === "/risk" ? Number(arg.replace(/[^\d]/g, "")) : null;
    if (cmd === "/risk" && !val) { await send(chat, "Send it like this: /risk 24000"); return ok(); }
    const d = await callScript(env, { action: "tg_cmd", chatId: chat, cmd: map[cmd], arg: val });
    if (!d.ok) {
      await send(chat, d.error === "notlinked" ? "This chat isn't connected to a subscription. Please open the personal link we sent you."
        : d.error === "risk" ? "Please choose a risk per day between ₹1,200 and ₹10,00,000." : "Sorry, something went wrong. Please try again.");
      return ok();
    }
    const head = { status: "", risk: "✅ Risk updated.\n\n", pause: "⏸ Calls paused. Send /resume to start again.\n\n", resume: "▶️ Calls resumed.\n\n" }[map[cmd]];
    await send(chat, head + statusText(d));
  } catch (e) {
    console.error("telegram", e);
    await send(chat, "Sorry, something went wrong. Please try again in a minute.");
  }
  return ok();
}
