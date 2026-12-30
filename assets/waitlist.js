// Early-access list for the Intraday Stock System calls → /api/waitlist (no payment).
(function () {
  const f = document.getElementById("wl-form"); if (!f) return;
  const msg = f.querySelector(".wl-msg"), btn = f.querySelector("button[type=submit]");
  const say = (t, cls) => { msg.textContent = t; msg.className = "wl-msg " + (cls || ""); };
  const ERR = { name: "Please enter your full name.", phone: "Please enter a 10-digit Indian mobile number.", email: "Please enter a valid email.",
    consent: "Please tick the box so we can contact you.", closed: "Sign-ups are not open just now. Please try again later." };
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f).entries());
    const body = { name: v.name, phone: v.phone, email: v.email, risk: v.risk, experience: v.experience, consent: !!f.consent.checked, website: v.website };
    if (!body.consent) return say(ERR.consent, "err");
    btn.disabled = true; say("Saving…");
    try {
      const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (d.ok) { f.querySelectorAll("input,select").forEach((x) => (x.disabled = true)); say(d.again ? "You're already on the list. We've updated your details." : "You're on the list. We'll contact you on WhatsApp before the service opens.", "ok"); return; }
      say(ERR[d.error] || "Something went wrong. Please try again in a minute.", "err");
    } catch { say("Something went wrong. Please try again in a minute.", "err"); }
    btn.disabled = false;
  });
})();
