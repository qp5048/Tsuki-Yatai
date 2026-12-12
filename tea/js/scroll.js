// How far the page has scrolled through a tall section, 0 to 1:
// 0 while its top is still below the top of the window, 1 once its
// bottom has reached the bottom of the window.
export function scrollProgress(top, height, viewport) {
  const run = height - viewport;
  if (run <= 0) return 1;
  return Math.min(1, Math.max(0, -top / run));
}

// Scroll progress -> seconds into the pour. The lift (first 0.9 s) and the
// return (after 2.75 s) take 15% of the scroll each; the pour gets the rest.
const KNOTS = [[0, 0], [0.15, 0.9], [0.85, 2.75], [1, 3.6]];
export function pourTimeAt(p, duration) {
  const s = duration / 3.6;
  for (let i = 1; i < KNOTS.length; i++) {
    const [p0, t0] = KNOTS[i - 1], [p1, t1] = KNOTS[i];
    if (p <= p1) return s * (t0 + ((t1 - t0) * (Math.max(p, p0) - p0)) / (p1 - p0));
  }
  return duration;
}
