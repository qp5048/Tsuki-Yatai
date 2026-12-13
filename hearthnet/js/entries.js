// =========================================================
// Hearthnet — the guestbook's entries, shared by 100, 201 and 600
// Sample entries are fictional; your own live only in this browser.
// =========================================================

(() => {
  const KEY = "hearthnet-guestbook-v1"; // same key as the old site, so old entries survive
  const HOUR = 1000 * 60 * 60;
  const SAMPLES = [
    { id: "s1", name: "Ingrid", place: "Linköping", message: "Found you through the gardening webring. Lovely little place, it feels like 1998 in the best way.", time: Date.now() - HOUR * 26, sample: true },
    { id: "s2", name: "Oskar", place: "Gothenburg", message: "Our model railway club would love a forum like Mossboard. Do you do layouts with lots of photos?", time: Date.now() - HOUR * 24 * 4, sample: true },
    { id: "s3", name: "Maja", place: "Norrköping", message: "Signed! Bring back the visitor counter everywhere.", time: Date.now() - HOUR * 24 * 9, sample: true },
    { id: "s4", name: "Leif", place: "Västervik", message: "I ran a BBS in 1993. This is the first studio that understood why we loved it.", time: Date.now() - HOUR * 24 * 16, sample: true },
  ];

  const Entries = {
    KEY,
    mine() { return Hearth.store.get(KEY, []); },
    save(list) { Hearth.store.set(KEY, list.slice(0, 20)); },
    all() { return [...Entries.mine(), ...SAMPLES].sort((a, b) => b.time - a.time); },
    samples: SAMPLES,
  };
  window.HearthEntries = Entries;
})();
