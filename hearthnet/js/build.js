// =========================================================
// Hearthnet 200 — the working samples
//   201 guestbook preview · 202 webring · 203 forum
//   204 homepage decorator · 205 chat room
// Built with DOM methods and textContent, so typed text can't inject HTML.
// =========================================================

(() => {
  const { store, motionOK, PALETTE, COLOUR, mount } = Hearth;

  function el(tag, props = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("aria") || k.startsWith("data") || k === "role" || k === "type") n.setAttribute(k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()), v);
      else n[k] = v;
    }
    n.append(...kids);
    return n;
  }

  // ---------- 201: the last three guestbook entries ----------
  const preview = document.getElementById("gb-preview");
  HearthEntries.all().slice(0, 3).forEach((e) => {
    preview.append(el("li", { class: "entry" },
      el("p", { class: "entry__msg", text: `"${e.message}"` }),
      el("p", { class: "entry__meta" }, el("strong", { text: e.name }), e.place ? ` from ${e.place}` : "", el("span", { text: `· ${Hearth.timeAgo(e.time)}` }))));
  });

  // ---------- 202: the Gardening Ring ----------
  const RING = [
    { name: "Mossboard", url: "mossboard.example", by: "Sara K., moderator", line: "The gardeners' forum. 1,200 members, one seed swap a year." },
    { name: "Tomato Diaries", url: "tomatodiaries.example", by: "Ingrid, Linköping", line: "One balcony, fourteen varieties, a photo every morning." },
    { name: "Seed Library", url: "fröbiblioteket.example", by: "Norrköping library volunteers", line: "Borrow a packet in spring, bring seeds back in autumn." },
    { name: "Slug Watch", url: "slugwatch.example", by: "Pelle, Söderköping", line: "A map of every slug seen since the wet summer of 2023." },
    { name: "Bee Garden", url: "beegarden.example", by: "Östergötland beekeepers", line: "What to plant for bees, month by month. New on the ring." },
    { name: "Allotment 47", url: "lott47.example", by: "Ahmed and Lena", line: "The logbook of plot 47: weather, harvests, one stubborn fox." },
    { name: "Compost Heap", url: "compostheap.example", by: "Oskar, Gothenburg", line: "A homepage about one compost heap. Updated weekly. Riveting." },
    { name: "Rhubarb Ring", url: "rhubarb.example", by: "Maja, Norrköping", line: "Recipes. Only rhubarb. Forty-one so far." },
  ];
  // stations drawn round a rectangle: top row left to right, bottom row right to left
  const SLOTS = [[1, 1], [1, 2], [1, 3], [1, 4], [3, 4], [3, 3], [3, 2], [3, 1]];
  const map = document.getElementById("ring-map");
  const site = document.getElementById("ring-site");
  let at = store.get("hearthnet-ring", 0) % RING.length;
  const stations = RING.map((s, i) => {
    const b = el("button", { class: "station", type: "button", text: String(i + 1).padStart(2, "0"), ariaLabel: `${s.name}, site ${i + 1} of ${RING.length}` });
    b.style.gridRow = SLOTS[i][0];
    b.style.gridColumn = SLOTS[i][1];
    b.addEventListener("click", () => ring(i));
    map.append(b);
    return b;
  });
  const mid = el("p", { class: "c", text: "Gardening Ring" });
  mid.style.gridRow = 2; mid.style.gridColumn = "2 / 4"; mid.style.justifySelf = "center"; mid.style.zIndex = 1;
  map.append(mid);

  function ring(i) {
    at = (i + RING.length) % RING.length;
    store.set("hearthnet-ring", at);
    stations.forEach((b, k) => b.setAttribute("aria-current", String(k === at)));
    const s = RING[at];
    site.replaceChildren(
      el("p", { class: "y", text: `Site ${at + 1} of ${RING.length}` }),
      el("h4", { text: s.name }),
      el("p", { class: "c", text: s.url }),
      el("p", { text: s.line }),
      el("p", { class: "by", text: s.by }));
  }
  ring(at);
  document.getElementById("ring-prev").addEventListener("click", () => ring(at - 1));
  document.getElementById("ring-next").addEventListener("click", () => ring(at + 1));
  document.getElementById("ring-random").addEventListener("click", () => {
    let j = at;
    while (j === at) j = Math.floor(Math.random() * RING.length);
    ring(j);
  });

  // ---------- 203: Mossboard's board ----------
  const THREADS = [
    { title: "Tomatoes splitting after rain?", re: 23, last: "Ingrid · 2h", posts: [
      ["Ingrid", "Half my Sungolds split overnight. Too much water at once?"],
      ["Pelle", "Yes. Water little and often, and pick them a day early when rain is coming."],
      ["Sara", "Moved the best answers to the Tomato FAQ. Thanks both!"] ] },
    { title: "Show us your compost heap", re: 112, last: "Oskar · 5h", posts: [
      ["Oskar", "Week 31 of the heap. It is warm in the middle. I am proud."],
      ["Maja", "Your homepage about it is the best thing on the ring."] ] },
    { title: "Seed swap list 2026", re: 48, last: "Maja · 1d", posts: [
      ["Maja", "List is up on the homepage. Add yours in this thread by Friday."],
      ["Ahmed", "Plot 47 has too many runner beans. Taking anything in return."] ] },
    { title: "Slugs. Again.", re: 67, last: "Pelle · 2d", posts: [
      ["Pelle", "Updated the Slug Watch map. Söderköping is under siege."],
      ["Lena", "Beer traps worked for us. The hedgehog worked better."] ] },
    { title: "New members, say hello here", re: 214, last: "Sara · 3d", posts: [
      ["Sara", "Tell us where you grow and what went wrong this year. Everyone has one."] ] },
  ];
  const threads = document.getElementById("threads");
  THREADS.forEach((t, i) => {
    const id = `thread-${i}`;
    const btn = el("button", { type: "button", ariaExpanded: "false", ariaControls: id },
      el("span", { text: t.title }), el("span", { class: "n", text: String(t.re) }), el("span", { class: "who", text: t.last }));
    const posts = el("div", { class: "posts", id, hidden: true },
      ...t.posts.map(([who, text]) => el("div", { class: "post" }, el("p", { text: who }), el("p", { text })))
    );
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      threads.querySelectorAll("button[aria-expanded]").forEach((b) => b.setAttribute("aria-expanded", "false"));
      threads.querySelectorAll(".posts").forEach((p) => { p.hidden = true; });
      btn.setAttribute("aria-expanded", String(open));
      posts.hidden = !open;
    });
    threads.append(btn, posts);
  });

  // ---------- 204: homepage decorator ----------
  const DECO_KEY = "hearthnet-homepage-v1";
  const DEFAULT = { name: "Ingrid's tomato corner", tile: "stars", colour: "y", counter: true, marquee: true, uc: false, ring: true, gb: true };
  const form = document.getElementById("deco-form");
  const pv = document.getElementById("deco-preview");
  const swatches = document.getElementById("deco-colour");
  const NAMES = { r: "Red", g: "Green", y: "Yellow", b: "Blue", m: "Magenta", c: "Cyan", w: "White" };
  Object.entries(NAMES).forEach(([k, name]) => {
    const input = el("input", { type: "radio", name: "colour", value: k, ariaLabel: name });
    const sw = el("span");
    sw.style.background = PALETTE[COLOUR[k]];
    swatches.append(el("label", { title: name }, input, sw));
  });

  let deco = { ...DEFAULT, ...store.get(DECO_KEY, {}) };
  function fill() {
    form.homepage.value = deco.name;
    form.querySelector(`[name="tile"][value="${deco.tile}"]`).checked = true;
    form.querySelector(`[name="colour"][value="${deco.colour}"]`).checked = true;
    ["counter", "marquee", "uc", "ring", "gb"].forEach((k) => { form[k].checked = !!deco[k]; });
  }

  // tiles: small mosaic patterns repeated over the preview, one digit per block
  const TILES = {
    stars: ["0000000000", "0000000000", "0000700000", "0007770000", "0000700000", "0000000000", "0000000000", "0000000030", "0000000000"],
    bricks: ["1111111101", "1111111101", "0000000000", "1101111111", "1101111111", "0000000000"],
    flowers: ["0000000000", "0005000000", "0053500000", "0005000000", "0002000000", "0002200000", "0002000000", "0000000000", "0000000000"],
    waves: ["4444444444", "0400000400", "0040004000", "0004040000", "0000400000", "0000000000"],
  };
  function tileArt(kind, cols, rows) {
    const t = TILES[kind];
    const w = cols * 2, h = rows * 3;
    let d = "";
    for (let y = 0; y < h; y++) {
      const line = t[y % t.length];
      for (let x = 0; x < w; x++) d += line[x % line.length];
    }
    return { w, h, d };
  }

  function render() {
    const kids = [];
    let tile = null;
    if (deco.tile !== "none") {
      tile = el("canvas", { class: "tile mosaic", ariaHidden: "true" });
      kids.push(tile);
    }
    const title = el("p", { class: "preview__name dh", text: deco.name || "My homepage" });
    title.style.background = PALETTE[COLOUR[deco.colour]];
    title.style.color = deco.colour === "b" ? "#fff" : "#000";
    kids.push(title);
    if (deco.marquee) kids.push(el("p", { class: "preview__marquee preview__box" }, el("span", { text: `Welcome to ${deco.name || "my homepage"}! Sign my guestbook before you go!` })));
    kids.push(el("p", { class: "preview__box", text: "About me: I grow things and write about it here." }));
    if (deco.uc) kids.push(el("p", { class: "preview__uc", text: "UNDER CONSTRUCTION" }));
    if (deco.counter) {
      const c = el("p", { class: "preview__box counter" }, el("span", { text: "Visitors" }));
      const dg = el("span", { class: "counter__digits", ariaHidden: "true" });
      "004711".split("").forEach((n) => dg.append(el("span", { text: n })));
      c.append(dg);
      kids.push(c);
    }
    if (deco.gb) kids.push(el("p", { class: "preview__box" }, el("a", { href: "guestbook.html", text: "Sign my guestbook" })));
    if (deco.ring) kids.push(el("p", { class: "preview__box band band--c" }, el("span", { text: "< Prev" }), el("span", { text: "Gardening Ring" }), el("span", { text: "Next >" })));
    pv.replaceChildren(...kids);
    // the boxes sit on black so they stay readable over any tile
    pv.querySelectorAll(".preview__box:not(.band)").forEach((b) => { b.style.background = "#000"; });
    if (tile) {
      const cs = getComputedStyle(pv);
      const px = parseFloat(cs.fontSize);
      const cols = Math.max(10, Math.round(pv.clientWidth / (px * 0.6)));
      const rows = Math.max(6, Math.round(pv.clientHeight / (px * 1.35)));
      mount(tile, tileArt(deco.tile, cols, rows), { bg: 0 });
      tile.style.aspectRatio = "auto";
    }
  }

  function read() {
    deco = {
      name: form.homepage.value.trim(),
      tile: form.tile.value,
      colour: form.colour.value,
      counter: form.counter.checked, marquee: form.marquee.checked, uc: form.uc.checked, ring: form.ring.checked, gb: form.gb.checked,
    };
    store.set(DECO_KEY, deco);
    render();
  }
  form.addEventListener("input", read);
  form.addEventListener("change", read);
  form.addEventListener("submit", (e) => e.preventDefault());
  document.getElementById("deco-reset").addEventListener("click", () => { deco = { ...DEFAULT }; store.set(DECO_KEY, deco); fill(); render(); });
  fill();
  // wait for the fonts so the tile grid matches the text rows
  (document.fonts?.ready || Promise.resolve()).then(render);
  let rt = 0;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(render, 150); });

  // ---------- 205: the chat room ----------
  const log = document.getElementById("chat-log");
  const chatForm = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const label = document.getElementById("chat-label");
  const send = document.getElementById("chat-send");
  const count = document.getElementById("chat-count");
  let me = null;

  function say(who, text, cls = "") {
    const p = el("p", { class: cls });
    if (who) p.append(el("span", { class: "who", text: `<${who}> ` }));
    p.append(text);
    log.append(p);
    log.scrollTop = log.scrollHeight;
  }
  function sys(text) { say(null, `* ${text}`, "sys"); }

  sys("Room opened at 18:00 by Maja (host)");
  say("Pelle", "evening all. anyone tried garlic spray on slugs?");
  say("Maja", "Only on my dinner, Pelle.");
  say("Ahmed", "plot 47 report: the fox took a glove. again.");

  const REPLIES = [
    [/slug|snail/i, ["Pelle", "Slugs! Finally someone gets it. Check Slug Watch on the ring, 202."]],
    [/tomato/i, ["Maja", "Ingrid is the tomato person here. She'll be on later."]],
    [/hello|hi\b|hey|hej/i, ["Maja", "Hello again! Kettle's on."]],
    [/price|cost|how much/i, ["Maja", "The studio's prices are on page 500, I'm told. I just host."]],
    [/\?$/, ["Ahmed", "Good question. Ask it in the forum too, it stays there."]],
  ];
  const FALLBACK = [["Pelle", "ha, true"], ["Ahmed", "noted for the plot 47 logbook"], ["Maja", "Lovely to have you in."]];
  let fb = 0;

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    input.value = "";
    if (!me) {
      me = text.slice(0, 16);
      sys(`${me} has joined #the-allotment`);
      count.textContent = "4 here";
      label.textContent = "Message";
      input.placeholder = "Say something";
      input.maxLength = 120;
      send.textContent = "Send";
      setTimeout(() => say("Maja", `Hello ${me}, welcome in! We're talking slugs and foxes.`), motionOK ? 900 : 0);
      return;
    }
    say(me, text, "me");
    const hit = REPLIES.find(([re]) => re.test(text));
    const [who, line] = hit ? hit[1] : FALLBACK[fb++ % FALLBACK.length];
    setTimeout(() => say(who, line), motionOK ? 1100 + Math.random() * 900 : 0);
  });
})();
