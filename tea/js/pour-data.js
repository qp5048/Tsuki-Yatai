// The pre-computed pour (tools/pour-sim.mjs): particle positions per frame
// plus the teapot's pose and the tea level, sampled at any time in seconds.
const DEAD = -32768;

// one download per page: the brewing page's intro and table both ask for it
const loads = new Map();
export function loadPour(base = 'assets/pour/') {
  if (!loads.has(base)) {
    loads.set(base, Promise.all([
      fetch(`${base}pour.json`).then((r) => { if (!r.ok) throw new Error(`pour.json ${r.status}`); return r.json(); }),
      fetch(`${base}pour.bin`).then((r) => { if (!r.ok) throw new Error(`pour.bin ${r.status}`); return r.arrayBuffer(); }),
    ]).then(([meta, bin]) => decodePour(bin, meta)));
  }
  return loads.get(base);
}

export function decodePour(buffer, meta) {
  const q = new Int16Array(buffer);
  const { fps, frames, slots, bounds } = meta;
  const duration = (frames - 1) / fps;
  const scale = bounds.max.map((v, k) => (v - bounds.min[k]) / 65534);
  const at = (t) => {
    const f = Math.min(frames - 1, Math.max(0, t * fps));
    const i0 = Math.floor(f);
    return [i0, Math.min(frames - 1, i0 + 1), f - i0];
  };
  const lerp = (arr, t) => { const [i0, i1, a] = at(t); return arr[i0] + (arr[i1] - arr[i0]) * a; };

  return {
    meta,
    duration,
    positionsAt(t, out) {
      const [i0, i1, a] = at(t);
      const o0 = i0 * slots * 3, o1 = i1 * slots * 3;
      let n = 0;
      for (let s = 0; s < slots; s++) {
        const j0 = o0 + s * 3, j1 = o1 + s * 3;
        const alive0 = q[j0] !== DEAD, alive1 = q[j1] !== DEAD;
        let w;
        if (alive0 && alive1) w = a;
        else if (alive0 && a < 0.5) w = 0;
        else if (alive1 && a >= 0.5) w = 1;
        else continue;
        for (let k = 0; k < 3; k++) {
          const v = q[j0 + k] + (q[j1 + k] - q[j0 + k]) * w;
          out[n * 3 + k] = bounds.min[k] + (v + 32767) * scale[k];
        }
        n++;
      }
      return n;
    },
    angleAt: (t) => lerp(meta.angle, t),
    levelAt: (t) => lerp(meta.level, t),
    pivotAt(t, out) {
      const [i0, i1, a] = at(t);
      for (let k = 0; k < 3; k++) out[k] = meta.pivot[i0][k] + (meta.pivot[i1][k] - meta.pivot[i0][k]) * a;
      return out;
    },
    impactAt(t) { return meta.impact[Math.round(Math.min(frames - 1, Math.max(0, t * fps)))]; },
  };
}
