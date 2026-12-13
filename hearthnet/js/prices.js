// =========================================================
// Hearthnet 500 — currency switch, the quote builder, the Reveal key
// All prices are fictional.
// =========================================================

(() => {
  const { store } = Hearth;
  const SEK_PER_EUR = 11.5; // fixed, illustrative rate
  let currency = store.get("hearthnet-currency", "eur");

  function money(eur) {
    return currency === "sek"
      ? `${(Math.round((eur * SEK_PER_EUR) / 100) * 100).toLocaleString("sv-SE")} kr`
      : `€${eur.toLocaleString("en-GB")}`;
  }
  function moneySmall(eur) {
    return currency === "sek" ? `${Math.round(eur * SEK_PER_EUR)} kr` : `€${eur}`;
  }

  // ---------- Currency ----------
  const curButtons = document.querySelectorAll("[data-currency]");
  function setCurrency(c) {
    currency = c;
    store.set("hearthnet-currency", c);
    curButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.currency === c)));
    document.querySelectorAll("[data-price]").forEach((el) => { el.textContent = money(Number(el.dataset.price)); });
    quote();
  }
  curButtons.forEach((b) => b.addEventListener("click", () => setCurrency(b.dataset.currency)));

  // ---------- Quote ----------
  const PLANS = {
    seedling: { name: "Seedling", price: 900, max: 100, weeks: [5, 6], includes: ["ring"] },
    grove: { name: "Grove", price: 2400, max: 2000, weeks: [7, 9], includes: ["forum", "homepages", "chat", "ring", "training"] },
  };
  const EXTRAS = [
    { id: "forum", name: "Forum", price: 600, weeks: 1 },
    { id: "homepages", name: "Member homepages", price: 450, weeks: 1 },
    { id: "chat", name: "Chat rooms", price: 400, weeks: 1 },
    { id: "ring", name: "Your own webring", price: 250, weeks: 0 },
    { id: "news", name: "Monthly newsletter", price: 300, weeks: 0 },
    { id: "training", name: "Moderator training", price: 350, weeks: 0 },
    { id: "season", name: "A second season of care", price: 700, weeks: 0 },
  ];
  const form = document.getElementById("quote");
  const extrasBox = document.getElementById("q-extras");
  const members = document.getElementById("q-members");
  const membersOut = document.getElementById("q-members-out");
  const linesBox = document.getElementById("q-lines");
  const totalEl = document.getElementById("q-total");
  const hostEl = document.getElementById("q-host");
  const weeksEl = document.getElementById("q-weeks");
  const sendEl = document.getElementById("q-send");

  EXTRAS.forEach((x) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "extra";
    input.value = x.id;
    const text = document.createElement("span");
    label.append(input, text);
    extrasBox.append(label);
    x.input = input;
    x.text = text;
  });

  const saved = store.get("hearthnet-quote", null);
  if (saved) {
    form.querySelector(`[name="plan"][value="${saved.plan}"]`).checked = true;
    members.value = saved.members;
    const inPlan = PLANS[saved.plan]?.includes || [];
    EXTRAS.forEach((x) => { x.input.checked = saved.extras.includes(x.id) && !inPlan.includes(x.id); });
  } else {
    EXTRAS.find((x) => x.id === "news").input.checked = true;
  }

  function line(label, value) {
    const p = document.createElement("p");
    p.className = "line";
    const a = document.createElement("span");
    a.textContent = label;
    const d = document.createElement("span");
    d.className = "dots";
    d.setAttribute("aria-hidden", "true");
    const v = document.createElement("span");
    v.className = "v";
    v.textContent = value;
    p.append(a, d, v);
    return p;
  }

  function quote() {
    let planId = form.plan.value;
    const n = Number(members.value);
    // too many members for a Seedling: move up, and say so
    if (planId === "seedling" && n > PLANS.seedling.max) {
      planId = "grove";
      form.querySelector('[name="plan"][value="grove"]').checked = true;
    }
    const plan = PLANS[planId];
    membersOut.textContent = n.toLocaleString("en-GB");

    const lines = [line(`${plan.name} build`, money(plan.price))];
    let total = plan.price;
    let weeks = [...plan.weeks];
    const chosen = [];
    EXTRAS.forEach((x) => {
      const included = plan.includes.includes(x.id);
      x.input.disabled = included;
      // ticks the plan put there itself come off again when the plan changes
      if (included) { if (!x.input.checked) x.input.dataset.auto = "1"; x.input.checked = true; }
      else if (x.input.dataset.auto) { x.input.checked = false; delete x.input.dataset.auto; }
      x.text.textContent = included ? `${x.name}, included` : `${x.name} +${money(x.price)}`;
      if (x.input.checked) chosen.push(x.id);
      if (x.input.checked && !included) {
        lines.push(line(x.name, `+${money(x.price)}`));
        total += x.price;
        weeks = weeks.map((w) => w + x.weeks);
      }
    });
    linesBox.replaceChildren(...lines);
    totalEl.textContent = money(total);
    // hosting at cost: a small server, plus a little per thousand members
    const host = 6 + Math.ceil(n / 500) * 3;
    hostEl.textContent = `${moneySmall(host)} a month`;
    weeksEl.textContent = `${weeks[0]}–${weeks[1]} weeks`;

    store.set("hearthnet-quote", { plan: planId, members: n, extras: chosen });
    const names = chosen.filter((id) => !plan.includes.includes(id)).map((id) => EXTRAS.find((x) => x.id === id).name.toLowerCase());
    const msg = `Hello! We'd like a ${plan.name} for about ${n} members${names.length ? `, with ${names.join(", ")}` : ""}. The quote says ${money(total)}.`;
    sendEl.href = `guestbook.html?message=${encodeURIComponent(msg)}#p601`;
  }

  form.addEventListener("input", quote);
  form.addEventListener("change", quote);
  form.addEventListener("submit", (e) => e.preventDefault());

  // the plan buttons above the quote pre-select their plan
  document.querySelectorAll("[data-plan]").forEach((a) => a.addEventListener("click", () => {
    form.querySelector(`[name="plan"][value="${a.dataset.plan}"]`).checked = true;
    if (a.dataset.plan === "seedling" && Number(members.value) > 100) members.value = 60;
    quote();
  }));

  setCurrency(currency);

  // ---------- Reveal ----------
  const all = document.getElementById("reveal-all");
  const items = [...document.querySelectorAll("#faq details")];
  function sync() {
    const open = items.every((d) => d.open);
    all.setAttribute("aria-pressed", String(open));
    all.textContent = open ? "Conceal all" : "Reveal all";
  }
  all.addEventListener("click", () => {
    const open = all.getAttribute("aria-pressed") !== "true";
    items.forEach((d) => { d.open = open; });
    sync();
  });
  items.forEach((d) => d.addEventListener("toggle", sync));
})();
