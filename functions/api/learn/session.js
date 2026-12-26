// POST /api/learn/session { token, join }: a student's own session page.
// The meeting link is returned only when a registered student presses Join inside the joining window.
import { json, configured, getSessions, checkToken, callScript, meetingUrl, webUrl, sameSite, JOIN_EARLY, JOIN_LATE } from "../../_learn.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!configured(env)) return json({ ok: false, error: "unavailable" }, 503);
  if (!sameSite(request)) return json({ ok: false, error: "denied" }, 403);
  try {
    const b = await request.json().catch(() => ({}));
    const t = await checkToken(env, b.token);
    if (!t) return json({ ok: false, error: "link" }, 404);
    const { sessions, blocked } = await getSessions(context, t.sessionId);
    const s = sessions.find((x) => x.id === t.sessionId);
    if (!s || blocked.includes(t.regId)) return json({ ok: false, error: "link" }, 404);
    const now = Date.now(), url = meetingUrl(s.link), classes = s.classes || [{ start: s.start, end: s.end, minutes: s.minutes, topic: "", recording: s.recording }];
    // The class that matters now: the first one that is not finished yet. A paid batch without one is waiting for its next date.
    const c = classes.find((x) => now <= x.end + JOIN_LATE);
    const state = s.status === "Cancelled" ? "cancelled" : !c ? (s.price && s.status !== "Completed" ? "waiting" : "over") : now < c.start - JOIN_EARLY ? "early" : url ? "open" : "nolink";
    if (b.join) {
      if (state !== "open") return json({ ok: false, error: state }, 409);
      context.waitUntil(callScript(env, { action: "joined", regId: t.regId }).catch((e) => console.error("learn joined", e)));
      return json({ ok: true, url });
    }
    const at = c || classes[classes.length - 1];
    return json({
      ok: true, state, now, opensAt: at.start - JOIN_EARLY, batch: s.price > 0,
      session: { id: s.id, type: s.type, title: s.title, summary: s.summary, learn: s.learn, teacher: s.teacher || "", teacherIntro: s.teacherIntro || "", start: at.start, end: at.end, minutes: at.minutes, platform: s.platform },
      classes: classes.map((x) => ({ start: x.start, end: x.end, topic: x.topic, recording: x.end < now ? webUrl(x.recording) : null })),
      recording: state === "over" ? webUrl(at.recording) : null, notes: webUrl(s.notes),
    });
  } catch (e) {
    console.error("learn session", e);
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
