// =========================================================
// Hearthnet 100 — visitor counter and the rotating guestbook subpages
// =========================================================

(() => {
  const { store, motionOK } = Hearth;

  // ---------- Visitor counter (the most 90s thing on the page) ----------
  const visits = store.get("hearthnet-visits", 0) + 1;
  store.set("hearthnet-visits", visits);
  const visitor = 2026 + visits * 3; // a believable number that grows on every visit
  const digits = String(visitor).padStart(6, "0").split("");
  document.getElementById("visitor-text").textContent = `number ${visitor}`;
  document.querySelectorAll("#visitor-counter span").forEach((span, i) => {
    if (!motionOK) { span.textContent = digits[i]; return; }
    // roll each digit like an odometer
    let n = 0;
    const target = Number(digits[i]);
    const spins = 8 + i * 3;
    const tick = () => {
      span.textContent = String(n % 10);
      if (n++ < spins + target) setTimeout(tick, 45);
      else span.textContent = digits[i];
    };
    setTimeout(tick, 500);
  });

  // ---------- Subpages: guestbook entries rotate like 1/3, 2/3, 3/3 ----------
  const entries = HearthEntries.all().slice(0, 5);
  const quote = document.getElementById("ticker-quote");
  const no = document.getElementById("ticker-no");
  const hold = document.getElementById("ticker-hold");
  let i = 0;
  let held = !motionOK; // reduced motion: subpages wait for a key press

  function show(k) {
    i = (k + entries.length) % entries.length;
    const e = entries[i];
    const p = document.createElement("p");
    p.textContent = `"${e.message}"`;
    const f = document.createElement("footer");
    f.textContent = e.place ? `${e.name}, ${e.place}` : e.name;
    quote.replaceChildren(p, f);
    no.textContent = `${i + 1}/${entries.length}`;
  }
  show(0);

  function setHold(on) {
    held = on;
    hold.setAttribute("aria-pressed", String(on));
    hold.textContent = on ? "Held" : "Hold";
  }
  setHold(held);

  document.getElementById("ticker-prev").addEventListener("click", () => show(i - 1));
  document.getElementById("ticker-next").addEventListener("click", () => show(i + 1));
  hold.addEventListener("click", () => setHold(!held));
  // pause while someone reads with the pointer or keyboard inside
  const box = quote.parentElement;
  let inside = false;
  box.addEventListener("pointerenter", () => { inside = true; });
  box.addEventListener("pointerleave", () => { inside = false; });
  box.addEventListener("focusin", () => { inside = true; });
  box.addEventListener("focusout", () => { inside = false; });
  setInterval(() => { if (!held && !inside && !document.hidden) show(i + 1); }, 7000);
})();
