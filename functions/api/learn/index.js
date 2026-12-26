// A paid batch that has started is not listed until its status is Completed.
// GET /api/learn: the public list of sessions. Meeting and recording links are never included.
import { json, configured, getSessions, canPay, webUrl } from "../../_learn.js";

export async function onRequestGet(context) {
  if (!configured(context.env)) return json({ ok: true, sessions: [] });
  try {
    const { sessions, version } = await getSessions(context), now = Date.now();
    const payOnline = canPay(context.env) && version >= 2;
    const list = sessions.filter((s) => s.end > now || (s.status !== "Cancelled" && (!s.price || s.status === "Completed") && now - s.end < 90 * 86400000)).map((s) => ({
      id: s.id, type: s.type, title: s.title, summary: s.summary, learn: s.learn, start: s.start, end: s.end, minutes: s.minutes,
      platform: s.platform, price: s.price, seatsLeft: Math.max(0, s.seats - s.registered), status: s.status, recorded: !!s.recording,
      teacher: s.teacher || "", teacherIntro: s.teacherIntro || "", thumb: webUrl(s.thumb) || "",
      classes: s.price ? (s.classes || []).map((c) => ({ start: c.start, topic: c.topic })) : [],   // the batch's class dates, never its links
    })).sort((a, b) => a.start - b.start);
    return json({ ok: true, payOnline, sessions: list }, 200, "public, max-age=30");
  } catch (e) {
    console.error("learn", e);
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
