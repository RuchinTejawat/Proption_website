// Early-access list for the Intraday Stock System calls → /api/waitlist (no payment).
(function () {
  const f = document.getElementById("wl-form"); if (!f) return;
  const msg = f.querySelector(".wl-msg"), btn = f.querySelector("button[type=submit]");
  const say = (t, cls) => { msg.textContent = t; msg.className = "wl-msg " + (cls || ""); };
  const ERR = { name: "Please enter your full name.", phone: "Please enter a 10-digit Indian mobile number.", email: "Please enter a valid email.",
    consent: "Please tick the box so we can contact you.", risk: "Please enter a risk per day between ₹1,200 and ₹10,00,000.", closed: "Sign-ups are not open just now. Please try again later." };
  // Show the per-entry share as they type
  const inp = f.riskDay, hint = document.getElementById("wl-hint"), base = hint ? hint.textContent : "";
  const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
  if (inp && hint) inp.addEventListener("input", () => {
    const d = Number(inp.value.replace(/[^\d]/g, ""));
    if (d) inp.value = d.toLocaleString("en-IN");
    hint.innerHTML = d >= 1200 ? `${inr(d)} a day = <b>${inr(d / 12)} per entry</b> across up to 12 entries.` : base;
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f).entries());
    const riskDay = Number(String(v.riskDay || "").replace(/[^\d]/g, ""));
    if (!(riskDay >= 1200 && riskDay <= 1000000)) return say(ERR.risk, "err");
    const body = { name: v.name, phone: v.phone, email: v.email, riskDay, experience: v.experience, consent: !!f.consent.checked, website: v.website };
    if (!body.consent) return say(ERR.consent, "err");
    btn.disabled = true; say("Saving…");
    try {
      const r = await fetch("/api/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (d.ok) {
        const done = document.getElementById("wl-done");
        if (d.link && done) {
          document.getElementById("wl-tg").href = d.link;
          const c = document.getElementById("wl-copy");
          c.onclick = async () => { try { await navigator.clipboard.writeText(d.link); c.textContent = "Copied"; } catch { prompt("Copy this link:", d.link); } };
          f.hidden = true; done.hidden = false; done.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        f.querySelectorAll("input,select").forEach((x) => (x.disabled = true));
        say(d.linked ? "Your Telegram is already connected. We've updated your details." : "You're signed up. We'll send you your Telegram link shortly.", "ok");
        return;
      }
      say(ERR[d.error] || "Something went wrong. Please try again in a minute.", "err");
    } catch { say("Something went wrong. Please try again in a minute.", "err"); }
    btn.disabled = false;
  });
})();
