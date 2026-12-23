// Fills the About Us page (about.html): facts, team and registration come from site.config.js.
(function () {
  const S = window.SITE, B = S.about, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const initials = (n) => n.replace(/^CA\s+/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const face = (p) => `<div class="ab-face"${p.photo ? ` data-photo="${esc(p.photo)}" data-name="${esc(p.name)}"` : ""}>${esc(initials(p.name))}</div>`;
  // Shows initials first, then swaps in the photo if one is there. A name without an ending tries each type.
  const showPhotos = () => document.querySelectorAll("[data-photo]").forEach((el) => {
    const n = el.dataset.photo, list = /\.\w+$/.test(n) ? [n] : ["jpg", "jpeg", "png", "webp"].map((x) => `${n}.${x}`), im = new Image();
    im.className = "ab-face"; im.alt = el.dataset.name; im.onload = () => el.replaceWith(im); im.onerror = () => { if (list.length) im.src = list.shift(); }; im.src = list.shift();
  });
  $("ab-facts").innerHTML = B.facts.map(([v, k]) => `<div><strong>${esc(v)}</strong><span>${esc(k)}</span></div>`).join("");
  const card = (p) => `<article class="ab-person${p.featured ? " big" : p.lead ? " lead" : ""}">${face(p)}<div>
    <h3>${esc(p.name)}</h3><p class="ab-role">${esc(p.role)}</p><p class="ab-exp">${esc(p.exp)}</p>
    <p>${esc(p.bio)}</p><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></article>`;
  $("ab-team").innerHTML = B.team.map(card).join("");
  showPhotos();
  $("ab-reg").innerHTML = S.footer.regulatory + ' <a href="legal/sebi-disclosure.html">Read the full disclosure</a>.';
  $("ab-call").href = S.links.bookCall;
  if (location.hash) { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }
})();
