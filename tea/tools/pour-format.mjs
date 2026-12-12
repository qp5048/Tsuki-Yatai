// Packs recorded pour frames for js/pour-data.js: every coordinate as int16
// inside `bounds`, -32768 in x for a slot with no particle in that frame.
export const DEAD = -32768;

export function encodePour(frames, bounds) {
  const slots = frames[0].length / 3;
  const q = new Int16Array(frames.length * slots * 3);
  const span = bounds.max.map((v, k) => v - bounds.min[k]);
  frames.forEach((f, fi) => {
    for (let s = 0; s < slots; s++) {
      const o = (fi * slots + s) * 3;
      if (Number.isNaN(f[s * 3])) { q[o] = DEAD; continue; }
      for (let k = 0; k < 3; k++) {
        const u = Math.min(1, Math.max(0, (f[s * 3 + k] - bounds.min[k]) / span[k]));
        q[o + k] = Math.round(u * 65534) - 32767;
      }
    }
  });
  return new Uint8Array(q.buffer);
}
