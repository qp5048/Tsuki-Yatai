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
