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

  // ---- crumpled pose of every facet ----
  const R = 0.22 * Math.max(width, height);
  const order = seeds.map((s, i) => i).sort((a, b) => Math.hypot(...seeds[a]) - Math.hypot(...seeds[b]));
  const poses = new Array(cells);
  order.forEach((i, rank) => {
    const [cx, cy] = seeds[i];
    // the middle of the sheet faces the viewer, its edges gather behind the ball
    const theta = Math.acos(1 - (2 * (rank + 0.5)) / cells);
    const phi = Math.atan2(cy, cx) + (rand() - 0.5) * 0.4;
    const n = [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
    // flat frame (out from the middle, around, up) -> the ball's frame at that point
    const er = [Math.cos(phi), Math.sin(phi), 0], et = [-Math.sin(phi), Math.cos(phi), 0];
    const eth = [Math.cos(theta) * Math.cos(phi), Math.cos(theta) * Math.sin(phi), -Math.sin(theta)];
    const base = quatFromFrames([er, et, [0, 0, 1]], [eth, et, n]);
    // and a random crumple tilt about a line in the ball's surface
    const a = rand() * Math.PI * 2;
    const axis = norm(add(scale(eth, Math.cos(a)), scale(et, Math.sin(a))));
    const tilt = quatAxisAngle(axis, (0.25 + 0.75 * rand()) * 1.22);
    poses[i] = {
      c: [cx, cy, 0],
      p: scale(n, R * (0.88 + 0.24 * rand())),
      q: quatMul(tilt, base),
      // pulled open by its edges: the rim opens first, the middle last; neighbours stay in step
      delay: 0.27 * (1 - Math.min(1, Math.hypot(cx / hw, cy / hh) / Math.SQRT2)) + 0.08 * rand(),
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
  const SIGMA = 0.012; // half-width of the bending strip along a crease
  const weight = Float32Array.from(borderDistance, (d) => 0.5 * Math.exp(-((d / SIGMA) ** 2)));
  const mats = new Float32Array(cells * 12);
  const ease = (t) => t * t * (3 - 2 * t);

  function positionsAt(amount, out) {
    const open = 1 - Math.min(1, Math.max(0, amount));
    for (let k = 0; k < cells; k++) {
      const pose = poses[k];
      const a = 1 - ease(Math.min(1, Math.max(0, (open - pose.delay) / 0.65)));
      const q = quatSlerp([0, 0, 0, 1], pose.q, a);
      const m = quatToMat(q);
      const t = [pose.c[0] + (pose.p[0] - pose.c[0]) * a, pose.c[1] + (pose.p[1] - pose.c[1]) * a, pose.p[2] * a];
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
