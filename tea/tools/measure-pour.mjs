// Measures the cup and teapot for the pour simulation, in the same root
// space the page uses (loadModel in js/stage.js).
//   npm i three@0.170.0 --prefix <tmp>
//   node tea/tools/measure-pour.mjs <tmp>/node_modules/three
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openThree, readModel } from './glb-read.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const models = join(here, '../assets/models');
const T = await openThree(process.argv[2] || join(here, 'node_modules/three'));
const round = (v) => Math.round(v * 1e4) / 1e4;

// rings of the lathed cup: [y, r, vertexCount] for every height/radius pair shared by >= 20 vertices
function rings(points) {
  const m = new Map();
  for (let i = 0; i < points.length; i += 3) {
    const key = `${points[i + 1].toFixed(3)}:${Math.hypot(points[i], points[i + 2]).toFixed(3)}`;
    m.set(key, (m.get(key) || 0) + 1);
  }
  return [...m].filter(([, c]) => c >= 20).map(([k]) => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

// ---- cup ----
const cup = readModel(T, join(models, 'cup.glb'), 0.74, (n) => /Line00[78]/.test(n));
const body = cup.meshes.find((m) => m.name === 'Line004_Cup_0').points;
const teaPts = cup.meshes.find((m) => /Tea/.test(m.name)).points;
const saucerPts = cup.meshes.find((m) => /Line003_Saucer/.test(m.name)).points;

let ax = 0, az = 0;
for (let i = 0; i < body.length; i += 3) { ax += body[i]; az += body[i + 2]; }
ax /= body.length / 3; az /= body.length / 3;

// below the model's own tea surface the tea mesh is the cavity; one row per height, widest ring
let floorY = Infinity, teaTop = -Infinity;
for (let i = 1; i < teaPts.length; i += 3) { floorY = Math.min(floorY, teaPts[i]); teaTop = Math.max(teaTop, teaPts[i]); }
const byY = new Map();
for (const [y, r] of rings(teaPts)) byY.set(y, Math.max(byY.get(y) || 0, r));
const profile = [[floorY, 0], ...[...byY].sort((a, b) => a[0] - b[0])];

// above it, follow the inner wall: each ring joins whichever wall (inner or outer) it is nearer to
const last = profile[profile.length - 1];
let inner = last[1];
let outer = Math.min(...rings(body).filter(([y, r]) => Math.abs(y - last[0]) < 0.006 && r > inner + 0.004).map(([, r]) => r));
for (const [y, r] of rings(body)) {
  if (y <= last[0]) continue;
  if (Math.abs(r - inner) <= Math.abs(r - outer)) {
    inner = r;
    if (y > profile[profile.length - 1][0]) profile.push([y, r]);
    else profile[profile.length - 1][1] = Math.max(profile[profile.length - 1][1], r);
  } else outer = r;
}
const rimY = profile[profile.length - 1][0];

// saucer: top surface height by distance from the axis
const SAUCER_BINS = 30;
let saucerR = 0;
for (let i = 0; i < saucerPts.length; i += 3) saucerR = Math.max(saucerR, Math.hypot(saucerPts[i] - ax, saucerPts[i + 2] - az));
const top = new Array(SAUCER_BINS).fill(-Infinity);
for (let i = 0; i < saucerPts.length; i += 3) {
  const b = Math.min(SAUCER_BINS - 1, Math.floor((Math.hypot(saucerPts[i] - ax, saucerPts[i + 2] - az) / saucerR) * SAUCER_BINS));
  top[b] = Math.max(top[b], saucerPts[i + 1]);
}
const saucer = { r: round(saucerR), top: top.map((y, b) => [round(((b + 0.5) / SAUCER_BINS) * saucerR), round(y)]).filter(([, y]) => y > -Infinity) };

// ---- teapot (root space before the page turns it by pi about y) ----
const pot = readModel(T, join(models, 'teapot.glb'), 0.95);
const potPts = pot.meshes[0].points;
const spout = pot.toRoot(-52.5, 44, 2.9);
const mean = (test) => {
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < potPts.length; i += 3) if (test(potPts[i], potPts[i + 1])) { s[0] += potPts[i]; s[1] += potPts[i + 1]; s[2] += potPts[i + 2]; n++; }
  return s.map((v) => v / n);
};
const tip = mean((x) => x < spout[0] + 0.02);
const base = mean((x, y) => x > spout[0] + 0.05 && x < spout[0] + 0.08 && y > spout[1] - 0.08);
const d = tip.map((v, k) => v - base[k]);
const len = Math.hypot(...d);
let lo = Infinity, hi = -Infinity;
for (let i = 0; i < potPts.length; i += 3) if (potPts[i] < spout[0] + 0.02) { lo = Math.min(lo, potPts[i + 1]); hi = Math.max(hi, potPts[i + 1]); }

const out = {
  cup: { size: 0.74, axis: [round(ax), round(az)], floorY: round(floorY), teaTop: round(teaTop), rimY: round(rimY), profile: profile.map(([y, r]) => [round(y), round(r)]), saucer },
  teapot: { spout: spout.map(round), spoutDir: d.map((v) => round(v / len)), spoutRadius: round((hi - lo) / 2), size: 0.95 },
};
writeFileSync(join(here, 'pour-geometry.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`cup: floor ${out.cup.floorY}, rim ${out.cup.rimY}, ${out.cup.profile.length} rows, saucer r ${saucer.r}; spout ${out.teapot.spout} dir ${out.teapot.spoutDir} r ${out.teapot.spoutRadius}`);
