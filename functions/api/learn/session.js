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
    const now = Date.now(), url = meetingUrl(s.link);
    const state = s.status === "Cancelled" ? "cancelled" : now < s.start - JOIN_EARLY ? "early" : now > s.end + JOIN_LATE ? "over" : url ? "open" : "nolink";
    if (b.join) {
      if (state !== "open") return json({ ok: false, error: state }, 409);
      context.waitUntil(callScript(env, { action: "joined", regId: t.regId }).catch((e) => console.error("learn joined", e)));
      return json({ ok: true, url });
    }
    return json({
      ok: true, state, now, opensAt: s.start - JOIN_EARLY,
      session: { id: s.id, type: s.type, title: s.title, summary: s.summary, learn: s.learn, start: s.start, end: s.end, minutes: s.minutes, platform: s.platform },
      recording: state === "over" ? webUrl(s.recording) : null, notes: webUrl(s.notes),
    });
  } catch (e) {
    console.error("learn session", e);
    return json({ ok: false, error: "unavailable" }, 502);
  }
}
