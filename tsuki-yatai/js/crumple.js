// =========================================================
// A sheet of paper that crumples into a wad and opens flat again.
//
// The sheet is cut into flat facets (Voronoi cells: their borders are
// straight, like the creases of crumpled paper). Crumpled, every facet
// sits on a ball, turned to face out and tilted at random; opening,
// each facet slides and turns back into the plane, a little late or
// early. A facet is rigid; only a thin strip along each crease bends.
//
// Pure maths, no DOM: the same code runs in the browser and in tests.
// =========================================================

export function createCrumple({ seed = 7, cells = 150, width = 1, height = 1.4, segX = 72, segY = 100 } = {}) {
  const rand = mulberry32(seed);
  const hw = width / 2, hh = height / 2;

  // ---- facet centres, spread evenly (best of 12 candidates) ----
  const seeds = [];
  for (let k = 0; k < cells; k++) {
    let best = null, bestD = -1;
    for (let t = 0; t < 12; t++) {
      const x = (rand() - 0.5) * width, y = (rand() - 0.5) * height;
      let d = Infinity;
      for (const [sx, sy] of seeds) d = Math.min(d, (sx - x) ** 2 + (sy - y) ** 2);
      if (d > bestD) { bestD = d; best = [x, y]; }
    }
    seeds.push(best);
  }

  // ---- folds: a smooth field over the sheet, so neighbouring facets bend
  // together into ridges and valleys instead of bristling one by one ----
  const waves = Array.from({ length: 6 }, () => {
    const ang = rand() * Math.PI, f = 5 + rand() * 11;
    return { kx: Math.cos(ang) * f, ky: Math.sin(ang) * f, ph: rand() * Math.PI * 2, amp: 0.5 + rand() * 0.5 };
  });
  const ampSum = waves.reduce((a, w) => a + w.amp, 0);
  // smooth noise in -1..1 for anything that must vary without tearing the sheet
  const field = (count, fmin, fmax) => {
    const ws = Array.from({ length: count }, () => {
      const ang = rand() * Math.PI * 2, f = fmin + rand() * (fmax - fmin);
      return [Math.cos(ang) * f, Math.sin(ang) * f, rand() * Math.PI * 2];
    });
    return (x, y) => ws.reduce((a, [kx, ky, ph]) => a + Math.sin(kx * x + ky * y + ph), 0) / Math.sqrt(count * 0.5) / 2;
  };
  const lumpField = field(6, 6, 16), heightField = field(5, 8, 20), lateField = field(3, 2, 5);
  // the fine crumple: ridges a couple of facets apart, still continuous
  const fineWaves = Array.from({ length: 7 }, () => {
    const ang = rand() * Math.PI, f = 26 + rand() * 22;
    return { kx: Math.cos(ang) * f, ky: Math.sin(ang) * f, ph: rand() * Math.PI * 2 };
  });
  const fine = (x, y) => {
    let v = 0, gx = 0, gy = 0;
    for (const w of fineWaves) {
      const arg = w.kx * x + w.ky * y + w.ph;
      v += Math.sin(arg); gx += w.kx * Math.cos(arg); gy += w.ky * Math.cos(arg);
    }
    return { v: v / Math.sqrt(fineWaves.length * 0.5) / 2, gx, gy };
  };
  const fold = (x, y) => {
    let v = 0, gx = 0, gy = 0;
    for (const w of waves) {
      const arg = w.kx * x + w.ky * y + w.ph;
      v += w.amp * Math.sin(arg);
      gx += w.amp * w.kx * Math.cos(arg);
      gy += w.amp * w.ky * Math.cos(arg);
    }
    return { v: v / ampSum, gx, gy };
  };

  // ---- crumpled pose of every facet ----
  // Squeezed in a fist, the sheet is pulled in towards its middle and piled
  // up: every facet slides inwards onto a lumpy mound and leans along the
  // folds. Nothing flips over, so it opens without facets swinging upright.
  const R = 0.12 * Math.max(width, height); // a fist-sized wad: the sheet folds over itself many times
  const corner = Math.hypot(hw, hh);
  const poses = seeds.map(([cx, cy]) => {
    // neighbours stay neighbours: every offset here is a smooth field, never per-facet noise
    const r = Math.hypot(cx, cy) / corner, dir = Math.atan2(cy, cx);
    const rb = R * Math.pow(r, 0.65) * (1 + 0.28 * lumpField(cx, cy)); // a round, lumpy wad from a rectangle
    const z = R * 0.6 * Math.sqrt(Math.max(0, 1 - (rb / R) ** 2)) * (1 + 0.7 * heightField(cx, cy));
    // leans down the slope of its folds, the big ones and the fine crumple; packed tight, it leans hard
    const f = fold(cx, cy), g = fine(cx, cy);
    const bend = quatMul(
      quatAxisAngle(norm([-g.gy, g.gx, 0.0001]), g.v * 1.5),
      quatAxisAngle(norm([-f.gy, f.gx, 0.0001]), f.v * 0.9),
    );
    return {
      c: [cx, cy, 0],
      p: [Math.cos(dir) * rb * 1.1, Math.sin(dir) * rb * 0.95, z],
      bend,
      // a little early or late, in patches, so the spreading outline stays ragged
      delay: 0.08 + 0.08 * lateField(cx, cy),
    };
  });
  const facetShade = Float32Array.from(seeds, () => rand());

  // ---- the grid, and for every vertex its facet and the facet across the nearest crease ----
  const nx = segX + 1, ny = segY + 1, n = nx * ny;
  const flat = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const cellOf = new Uint16Array(n), otherOf = new Uint16Array(n), borderDistance = new Float32Array(n);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const v = j * nx + i;
      const x = -hw + (i / segX) * width, y = -hh + (j / segY) * height;
      flat[v * 3] = x; flat[v * 3 + 1] = y;
      uv[v * 2] = i / segX; uv[v * 2 + 1] = j / segY;
      let a = 0, b = 0, da = Infinity, db = Infinity;
      for (let k = 0; k < cells; k++) {
        const d = (seeds[k][0] - x) ** 2 + (seeds[k][1] - y) ** 2;
        if (d < da) { b = a; db = da; a = k; da = d; } else if (d < db) { b = k; db = d; }
      }
      cellOf[v] = a; otherOf[v] = b;
      // distance to the bisector between the two nearest centres
      borderDistance[v] = (db - da) / (2 * Math.hypot(seeds[b][0] - seeds[a][0], seeds[b][1] - seeds[a][1]));
    }
  }
  const index = new Uint32Array(segX * segY * 6);
  for (let j = 0, o = 0; j < segY; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      index.set([a, b, d, a, d, c], o);
      o += 6;
    }
  }

  // ---- crease lines: the Voronoi edges inside the sheet ----
  const polygons = seeds.map((s, i) => {
    let poly = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    seeds.forEach((o, k) => { if (k !== i) poly = clipHalfPlane(poly, s, o); });
    return poly;
  });
  const creases = [], seen = new Set();
  const onBorder = ([x0, y0], [x1, y1]) =>
    (Math.abs(x0 - x1) < 1e-9 && Math.abs(Math.abs(x0) - hw) < 1e-9) || (Math.abs(y0 - y1) < 1e-9 && Math.abs(Math.abs(y0) - hh) < 1e-9);
  for (const poly of polygons) {
    for (let k = 0; k < poly.length; k++) {
      const p0 = poly[k], p1 = poly[(k + 1) % poly.length];
      if (onBorder(p0, p1) || Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 1e-6) continue;
      const key = [p0, p1].map((p) => p.map((v) => v.toFixed(5)).join(',')).sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      creases.push([p0[0], p0[1], p1[0], p1[1]]);
    }
  }

  // ---- positions for a crumple amount: 0 = flat, 1 = wad ----
  const SIGMA = 0.008; // half-width of the bending strip along a crease
  const weight = Float32Array.from(borderDistance, (d) => 0.5 * Math.exp(-((d / SIGMA) ** 2)));
  const mats = new Float32Array(cells * 12);
  const ease = (t) => t * t * (3 - 2 * t);

  // Opening, as paper does: the wad first spreads out, still crumpled
  // (facets slide apart but keep their tilt), and only then the facets
  // lie down flat, so the middle stage is a wrinkled sheet with a ragged edge.
  function positionsAt(amount, out) {
    const open = 1 - Math.min(1, Math.max(0, amount));
    for (let k = 0; k < cells; k++) {
      const pose = poses[k];
      const spread = 1 - ease(Math.min(1, Math.max(0, (open - pose.delay) / 0.62)));
      const lie = 1 - ease(Math.min(1, Math.max(0, (open - 0.12 - pose.delay) / (0.88 - pose.delay))));
      const q = quatSlerp([0, 0, 0, 1], pose.bend, lie);
      const m = quatToMat(q);
      // while its facets still stand up, the wrinkled sheet covers less than the flat one
      const shrink = 1 - 0.16 * lie;
      const a = spread;
      const t = [pose.c[0] * shrink + (pose.p[0] - pose.c[0] * shrink) * a, pose.c[1] * shrink + (pose.p[1] - pose.c[1] * shrink) * a, pose.p[2] * a];
      mats.set(m, k * 12);
      mats[k * 12 + 9] = t[0]; mats[k * 12 + 10] = t[1]; mats[k * 12 + 11] = t[2];
    }
    for (let v = 0; v < n; v++) {
      const x = flat[v * 3], y = flat[v * 3 + 1];
      const w = weight[v];
      let ox = 0, oy = 0, oz = 0;
      for (const [k, f] of [[cellOf[v], 1 - w], [otherOf[v], w]]) {
        if (f === 0) continue;
        const o = k * 12, lx = x - poses[k].c[0], ly = y - poses[k].c[1];
        ox += f * (mats[o] * lx + mats[o + 1] * ly + mats[o + 9]);
        oy += f * (mats[o + 3] * lx + mats[o + 4] * ly + mats[o + 10]);
        oz += f * (mats[o + 6] * lx + mats[o + 7] * ly + mats[o + 11]);
      }
      out[v * 3] = ox; out[v * 3 + 1] = oy; out[v * 3 + 2] = oz;
    }
    return out;
  }

  return { flat, uv, index, cellOf, borderDistance, positionsAt, creases, polygons, facetShade, width, height };
}

// ---------- small 2D / 3D helpers ----------
function clipHalfPlane(poly, s, o) {
  // keep the side of the bisector of s-o that contains s
  const nx = o[0] - s[0], ny = o[1] - s[1];
  const c = (o[0] * o[0] + o[1] * o[1] - s[0] * s[0] - s[1] * s[1]) / 2;
  const side = (p) => p[0] * nx + p[1] * ny - c; // < 0 on s's side
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length];
    const sa = side(a), sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a) => scale(a, 1 / Math.hypot(...a));

function quatAxisAngle([x, y, z], angle) {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
}
function quatMul([ax, ay, az, aw], [bx, by, bz, bw]) {
  return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz];
}
function quatSlerp(a, b, t) {
  let [bx, by, bz, bw] = b;
  let cos = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
  if (cos < 0) { cos = -cos; bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let ka = 1 - t, kb = t;
  if (cos < 0.9995) {
    const th = Math.acos(cos), s = Math.sin(th);
    ka = Math.sin((1 - t) * th) / s;
    kb = Math.sin(t * th) / s;
  }
  const q = [a[0] * ka + bx * kb, a[1] * ka + by * kb, a[2] * ka + bz * kb, a[3] * ka + bw * kb];
  const l = Math.hypot(...q);
  return q.map((v) => v / l);
}
// row-major 3x3 in the first 9 of 12 slots
function quatToMat([x, y, z, w]) {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
    2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
    2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y),
  ];
}
// rotation taking frame A (three orthonormal columns) onto frame B
function quatFromFrames(A, B) {
  const m = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) m[r * 3 + c] += B[k][r] * A[k][c];
  const [m00, m01, m02, m10, m11, m12, m20, m21, m22] = m;
  const tr = m00 + m11 + m22;
  let q;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q = [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q = [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q = [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q = [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s]; }
  const l = Math.hypot(...q);
  return q.map((v) => v / l);
}

// Seeded random numbers: the same wad on every visit
export function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
