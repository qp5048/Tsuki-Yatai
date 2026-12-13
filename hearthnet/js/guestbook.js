// =========================================================
// Hearthnet 600 — a working guestbook saved in localStorage
// A quote from page 501 arrives as ?message= and fills the form.
// =========================================================

(() => {
  const { timeAgo } = Hearth;
  const form = document.getElementById("gb-form");
  const list = document.getElementById("gb-list");
  const total = document.getElementById("gb-total");
  const countEl = document.getElementById("gb-count");
  const errorEl = document.getElementById("gb-error");
  const message = document.getElementById("gb-message");
  const nameEl = document.getElementById("gb-name");
  const MAX = 240;

  // Built with DOM methods and textContent, so visitors can't inject HTML
  function entryNode(entry, isNew) {
    const li = document.createElement("li");
    li.className = `entry${isNew ? " is-new" : ""}`;
    const msg = document.createElement("p");
    msg.className = "entry__msg";
    msg.textContent = `"${entry.message}"`;
    const meta = document.createElement("p");
    meta.className = "entry__meta";
    const who = document.createElement("strong");
    who.textContent = entry.name;
    meta.append(who);
    if (entry.place) meta.append(`from ${entry.place}`);
    const when = document.createElement("span");
    when.textContent = `· ${timeAgo(entry.time)}`;
    meta.append(when);
    if (!entry.sample) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "entry__remove";
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove your entry: ${entry.message.slice(0, 30)}`);
      remove.addEventListener("click", () => {
        HearthEntries.save(HearthEntries.mine().filter((e) => e.id !== entry.id));
        render();
        form.querySelector("button[type=submit]").focus();
      });
      meta.append(remove);
    }
    li.append(msg, meta);
    return li;
  }

  function render(newId) {
    const all = HearthEntries.all();
    list.replaceChildren(...all.map((e) => entryNode(e, e.id === newId)));
    total.textContent = `${all.length} signed`;
  }
  render();

  function count() {
    const left = MAX - message.value.length;
    countEl.textContent = `${left} character${left === 1 ? "" : "s"} left`;
  }
  message.addEventListener("input", count);

  // a quote sent from page 501
  const pre = new URLSearchParams(location.search).get("message");
  if (pre) { message.value = pre.slice(0, MAX); count(); }

  form.addEventListener("submit", (e) => {
    e.preventDefault(); // stays in the browser, nothing is sent
    const data = new FormData(form);
    const name = String(data.get("name")).trim();
    const place = String(data.get("place")).trim();
    const text = String(data.get("message")).trim();

    const problems = [];
    nameEl.setAttribute("aria-invalid", String(!name));
    message.setAttribute("aria-invalid", String(text.length < 3));
    if (!name) problems.push("your name");
    if (text.length < 3) problems.push("a message of at least three letters");
    if (problems.length) {
      errorEl.textContent = `Please add ${problems.join(" and ")}.`;
      errorEl.hidden = false;
      (name ? message : nameEl).focus();
      return;
    }
    errorEl.hidden = true;

    const entry = { id: `m${Date.now()}`, name, place, message: text, time: Date.now() };
    HearthEntries.save([entry, ...HearthEntries.mine()]);
    form.reset();
    count();
    if (pre) history.replaceState(null, "", location.pathname + location.hash);
    render(entry.id);
    list.firstElementChild?.scrollIntoView({ behavior: Hearth.motionOK ? "smooth" : "auto", block: "center" });
  });
})();
