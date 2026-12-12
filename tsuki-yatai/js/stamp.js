// The orange date a point-and-shoot camera burnt into the corner of a photo.
// Each photo gets its own date, the same on every visit.

export function dateStamp(id) {
  let h = 2166136261;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const next = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) ^ Math.imul(h ^ (h >>> 13), 3266489917)) >>> 0);
  const year = 1996 + (next() % 8);
  const month = 1 + (next() % 12);
  const day = 1 + (next() % new Date(year, month, 0).getDate());
  const two = (n) => String(n % 100).padStart(2, "0");
  return `'${two(year)} ${two(month)} ${two(day)}`;
}

// The date as an LCD would burn it in: seven-segment digits, drawn as SVG
// so it needs no font. Cell 10 x 18 units, a 1-unit gap between digits.
const SEGMENTS = {
  0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc",
  5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg",
};
const h = (x, y) => `M${x + 1.6} ${y}h4.8l1.2 1.2-1.2 1.2h-4.8l-1.2-1.2z`;
const v = (x, y) => `M${x} ${y + 1.6}l1.2-1.2 1.2 1.2v4.6l-1.2 1.2-1.2-1.2z`;
const SEG_PATH = {
  a: (x) => h(x + 0.4, 0), g: (x) => h(x + 0.4, 7.8), d: (x) => h(x + 0.4, 15.6),
  f: (x) => v(x, 0.4), b: (x) => v(x + 7.6, 0.4), e: (x) => v(x, 8.2), c: (x) => v(x + 7.6, 8.2),
};

export function sevenSegment(text) {
  let x = 0;
  const paths = [];
  for (const ch of String(text)) {
    if (ch === "'") { paths.push(`M${x + 0.6} 0h1.6l-0.8 3.6h-1.2z`); x += 4; continue; }
    if (ch === " ") { x += 5; continue; }
    for (const s of SEGMENTS[ch] || "") paths.push(SEG_PATH[s](x));
    x += 11;
  }
  const w = Math.max(1, Math.ceil(x));
  return `<svg viewBox="0 0 ${w} 18" width="${w}" height="18" aria-hidden="true" focusable="false">${paths.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
}

// A flash snapshot: white border, the photo, the burnt-in date. When the
// photo cannot load, the print shows its subject in words instead.
// tag: "figure" on its own, "span" inside a button.
export function printMarkup({ src, srcset = "", sizes = "", alt, id, tilt = 0, loading = "lazy", tag = "figure" }) {
  const set = srcset ? ` srcset="${srcset}" sizes="${sizes}"` : "";
  return `<${tag} class="print" style="--tilt:${tilt}deg" data-alt="${alt}">
      <span class="print__photo">
        <img src="${src}"${set} alt="${alt}" loading="${loading}" decoding="async" onerror="this.closest('.print').classList.add('is-missing')">
        <span class="print__date">${sevenSegment(dateStamp(id))}</span>
      </span>
    </${tag}>`;
}

// A small, steady tilt per photo, as if each was stuck down by hand.
export function tiltFor(id, max = 2.6) {
  let h = 7;
  for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 1000003;
  return Math.round(((h % 1000) / 1000 - 0.5) * 2 * max * 10) / 10;
}
