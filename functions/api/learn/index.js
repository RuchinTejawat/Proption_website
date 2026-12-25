// GET /api/learn: the public list of sessions. Meeting and recording links are never included.
import { json, configured, getSessions } from "../../_learn.js";

export async function onRequestGet(context) {
  if (!configured(context.env)) return json({ ok: true, sessions: [] });
  try {
    const { sessions } = await getSessions(context), now = Date.now();
    const list = sessions.filter((s) => s.end > now || (s.status !== "Cancelled" && now - s.end < 90 * 86400000)).map((s) => ({
      id: s.id, type: s.type, title: s.title, summary: s.summary, learn: s.learn, start: s.start, end: s.end, minutes: s.minutes,
      platform: s.platform, price: s.price, seatsLeft: Math.max(0, s.seats - s.registered), status: s.status, recorded: !!s.recording,
    })).sort((a, b) => a.start - b.start);
    return json({ ok: true, sessions: list }, 200, "public, max-age=30");
  } catch (e) {
    console.error("learn", e);
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
