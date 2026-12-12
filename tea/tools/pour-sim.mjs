// Simulates the teapot pouring into the cup once, with Position Based Fluids
// (Macklin & Müller 2013), and writes ../assets/pour/pour.bin + pour.json.
//   node tea/tools/pour-sim.mjs
// Space: the cup's root space from loadModel('cup', 0.74) — the page places
// teapot, cup and liquid together as one group, so the numbers line up.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { radiusAt, levelForVolume } from '../js/cup-profile.js';
import { encodePour } from './pour-format.mjs';

const geo = JSON.parse(readFileSync(new URL('./pour-geometry.json', import.meta.url), 'utf8'));
const { cup, teapot } = geo;
const [AX, AZ] = cup.axis;

// ---------------------------------------------------------------
// Scale, timing, particles
// ---------------------------------------------------------------
const UNITS_PER_M = (2 * radiusAt(cup.profile, cup.rimY)) / 0.085; // a 8.5 cm teacup
const G = 9.81 * UNITS_PER_M;
const FPS = 30;
const STEPS = 360; // per second
const DT = 1 / STEPS;
const DURATION = 3.6;
const D = 0.006; // particle spacing: 3+ across the stream where it is thinnest
const RP = D / 2; // collision radius
const H = 2.2 * D; // kernel support
const ITER = 3;
const COHESION = 0.12; // share of the negative density error kept: holds the stream together
const XSPH = 0.04;
const MAXP = 12000;
const FILL = 0.86; // final level, share of floor → rim
const WALL = 0.01; // porcelain thickness near the rim

// stream at the spout
const U = 2.8; // exit speed
const RS = 0.02; // stream radius at the lip
const RATE = (U * Math.PI * RS * RS) / (D * D * D); // particles per second at full flow

// ---------------------------------------------------------------
// Teapot choreography: tilt (rad, positive = spout down) and pivot
// ---------------------------------------------------------------
const S = [-teapot.spout[0], teapot.spout[1], -teapot.spout[2]]; // spout tip after the page's y = pi turn
const SD = [-teapot.spoutDir[0], teapot.spoutDir[1], -teapot.spoutDir[2]];
const REST = [-0.85, 0, 0];
const TIP = [-0.14, cup.rimY + 0.2, 0]; // where the spout lip hangs while pouring

const rotZ = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]];
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const mix = (a, b, p) => a + (b - a) * p;
const mix3 = (a, b, p) => a.map((v, k) => mix(v, b[k], p));
const pivotFor = (tilt) => { const s = rotZ(S, -tilt); return [TIP[0] - s[0], TIP[1] - s[1], TIP[2] - s[2]]; };

function tiltAt(t) {
  if (t < 0.8) return mix(0, 0.45, ease(t / 0.8));
  if (t < 1.15) return mix(0.45, 0.95, ease((t - 0.8) / 0.35));
  if (t < 2.35) return mix(0.95, 1.08, (t - 1.15) / 1.2);
  if (t < 2.75) return mix(1.08, 0.4, ease((t - 2.35) / 0.4));
  return mix(0.4, 0, ease(Math.min(1, (t - 2.75) / 0.85)));
}
function pivotAt(t) {
  if (t < 0.8) return mix3(REST, pivotFor(0.45), ease(t / 0.8));
  if (t < 2.75) return pivotFor(tiltAt(t));
  return mix3(pivotFor(0.4), REST, ease(Math.min(1, (t - 2.75) / 0.85)));
}
const flowAt = (t) => Math.pow(Math.min(1, Math.max(0, (tiltAt(t) - 0.5) / 0.4)), 0.8);

// ---------------------------------------------------------------
// Cup and saucer as collision shapes (r, y around the cup's axis)
// ---------------------------------------------------------------
const PROFILE = cup.profile;
const RIM_R = radiusAt(PROFILE, cup.rimY);
const saucerY = (r) => {
  const t = cup.saucer.top;
  if (r <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (r <= t[i][0]) return mix(t[i - 1][1], t[i][1], (r - t[i - 1][0]) / (t[i][0] - t[i - 1][0]));
  return t[t.length - 1][1];
};
const inCavity = (r, y) => y >= cup.floorY && y <= cup.rimY && r <= radiusAt(PROFILE, y);

// closest point on the inner wall polyline, and the inward normal there
function nearestWall(r, y) {
  let best = Infinity, qr = 0, qy = 0, nr = 0, ny = 1;
  for (let i = 1; i < PROFILE.length; i++) {
    const [y0, r0] = PROFILE[i - 1], [y1, r1] = PROFILE[i];
    const dr = r1 - r0, dy = y1 - y0, len2 = dr * dr + dy * dy || 1e-12;
    const u = Math.min(1, Math.max(0, ((r - r0) * dr + (y - y0) * dy) / len2));
    const cr = r0 + dr * u, cy = y0 + dy * u;
    const d = (r - cr) ** 2 + (y - cy) ** 2;
    if (d < best) { best = d; qr = cr; qy = cy; const l = Math.sqrt(len2); nr = -dy / l; ny = dr / l; }
  }
  return { d: Math.sqrt(best), qr, qy, nr, ny };
}

// volume of tea that fills the cup to FILL
const LEVEL_TARGET = cup.floorY + FILL * (cup.rimY - cup.floorY);
let V_TARGET = 0;
for (let y = cup.floorY, dy = 1e-4; y < LEVEL_TARGET; y += dy) V_TARGET += Math.PI * radiusAt(PROFILE, y + dy / 2) ** 2 * dy;

// ---------------------------------------------------------------
// Kernels
// ---------------------------------------------------------------
const POLY6 = 315 / (64 * Math.PI * H ** 9);
const SPIKY = -45 / (Math.PI * H ** 6);
const W = (r2) => (r2 >= H * H ? 0 : POLY6 * (H * H - r2) ** 3);
let RHO0 = 0, GRAD2 = 0;
{
  const n = Math.ceil(H / D);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) {
    const r2 = (i * i + j * j + k * k) * D * D;
    RHO0 += W(r2);
    const r = Math.sqrt(r2);
    if (r > 0 && r < H) GRAD2 += (SPIKY * (H - r) ** 2) ** 2;
  }
}
const L0 = RHO0 * RHO0 / GRAD2; // lambda for a unit density error in a full neighbourhood
const EPS = 0.1 / L0;
const WDQ = W((0.2 * H) ** 2);

// ---------------------------------------------------------------
// One run of the simulation
// ---------------------------------------------------------------
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const BOUNDS = { min: [-1.0, -0.1, -0.6], max: [0.6, 1.0, 0.6] };
const CELL = H;
const GX = Math.ceil((BOUNDS.max[0] - BOUNDS.min[0]) / CELL), GY = Math.ceil((BOUNDS.max[1] - BOUNDS.min[1]) / CELL), GZ = Math.ceil((BOUNDS.max[2] - BOUNDS.min[2]) / CELL);
const MAXN = 64;

function run(vScale, record) {
  const rand = mulberry32(41);
  const x = new Float32Array(MAXP * 3), p = new Float32Array(MAXP * 3), v = new Float32Array(MAXP * 3);
  const alive = new Uint8Array(MAXP), splashed = new Uint8Array(MAXP), frozen = new Uint8Array(MAXP);
  const still = new Float32Array(MAXP), inCup = new Float32Array(MAXP);
  const spray = new Float32Array(MAXP); // seconds left flying free of the fluid after a splash
  const lambda = new Float32Array(MAXP), dp = new Float32Array(MAXP * 3);
  const nbr = new Int32Array(MAXP * MAXN), nCount = new Int32Array(MAXP);
  const cellOf = new Int32Array(MAXP), cellStart = new Int32Array(GX * GY * GZ + 1), sorted = new Int32Array(MAXP);
  // free slots, lowest first; a freed slot waits in `pending` until the next recorded frame
  let free = Array.from({ length: MAXP }, (_, i) => i), head = 0, pending = [];
  let list = [];
  let absorbed = 0, frozenCount = 0, emitAcc = 0, recent = [], maxSlot = 0;
  let level = cup.floorY;
  const frames = [], meta = { angle: [], pivot: [], absorbed: [], impact: [] };
  let impact = [0, 0, 0];

  const kill = (i) => { alive[i] = 0; pending.push(i); };
  const absorb = (i, speed) => {
    if (speed > 1 && Math.min(1, speed / 6) > impact[2]) impact = [x[i * 3], x[i * 3 + 2], Math.min(1, speed / 6)];
    absorbed++;
    level = levelForVolume(PROFILE, cup.floorY, absorbed * vScale);
    kill(i);
  };

  function emit(t) {
    emitAcc += RATE * flowAt(t) * DT;
    if (emitAcc < 1) return;
    const tilt = tiltAt(t), piv = pivotAt(t);
    const s = rotZ(S, -tilt);
    const e = [piv[0] + s[0], piv[1] + s[1], piv[2] + s[2]];
    let dir = rotZ(SD, -tilt - 0.035 * Math.sin(2 * Math.PI * 1.7 * t));
    const wob = 0.025 * Math.sin(2 * Math.PI * 2.3 * t + 1);
    dir = [dir[0] * Math.cos(wob) - dir[2] * Math.sin(wob), dir[1], dir[0] * Math.sin(wob) + dir[2] * Math.cos(wob)];
    const l = Math.hypot(...dir); dir = dir.map((c) => c / l);
    const a = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let e1 = [dir[1] * a[2] - dir[2] * a[1], dir[2] * a[0] - dir[0] * a[2], dir[0] * a[1] - dir[1] * a[0]];
    const l1 = Math.hypot(...e1); e1 = e1.map((c) => c / l1);
    const e2 = [dir[1] * e1[2] - dir[2] * e1[1], dir[2] * e1[0] - dir[0] * e1[2], dir[0] * e1[1] - dir[1] * e1[0]];
    const speed = U * (0.75 + 0.25 * flowAt(t));
    const made = [];
    while (emitAcc >= 1 && head < free.length) {
      emitAcc -= 1;
      let pos = null;
      for (let tries = 0; tries < 8 && !pos; tries++) {
        const rr = RS * Math.sqrt(rand()), th = rand() * 2 * Math.PI, back = rand() * speed * DT;
        const c = [0, 1, 2].map((k) => e[k] + e1[k] * rr * Math.cos(th) + e2[k] * rr * Math.sin(th) - dir[k] * back);
        if (![...recent, ...made].some((q) => (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2 < (0.75 * D) ** 2)) pos = c;
      }
      if (!pos) continue;
      const i = free[head++];
      maxSlot = Math.max(maxSlot, i);
      alive[i] = 1; splashed[i] = 0; frozen[i] = 0; still[i] = 0; inCup[i] = 0; spray[i] = 0;
      for (let k = 0; k < 3; k++) { x[i * 3 + k] = pos[k]; v[i * 3 + k] = dir[k] * speed * (1 + (rand() - 0.5) * 0.04); }
      made.push(pos);
    }
    recent = made;
  }

  // keeps one particle out of the porcelain; prev = where it was before this step
  function collide(i) {
    const o = i * 3;
    let px = p[o] - AX, pz = p[o + 2] - AZ, py = p[o + 1];
    const qx = x[o] - AX, qz = x[o + 2] - AZ, qy = x[o + 1];
    let r = Math.hypot(px, pz);
    const rPrev = Math.hypot(qx, qz);
    const ux = r > 1e-6 ? px / r : (rPrev > 1e-6 ? qx / rPrev : 1), uz = r > 1e-6 ? pz / r : (rPrev > 1e-6 ? qz / rPrev : 0);
    const wasIn = inCavity(rPrev, qy) || (qy > cup.rimY && rPrev < RIM_R);
    if (wasIn) {
      // inside the cup (or dropping into it): keep RP away from the inner wall and floor
      if (py <= cup.rimY) {
        const w = nearestWall(r, py);
        if (!inCavity(r, py) || w.d < RP) { r = w.qr + w.nr * RP; py = w.qy + w.ny * RP; }
      }
    } else if (py < cup.rimY + RP && py > 0.014) {
      // outside the cup: the outer wall, the rim top and the foot
      const ri = radiusAt(PROFILE, Math.max(py, cup.floorY));
      const ro = (py < 0.08 ? Math.max(0.115, ri + 0.03) : ri + WALL) + RP;
      if (r < ro) {
        if (qy >= cup.rimY && r > RIM_R - RP) py = cup.rimY + RP; // landed on the rim
        else r = ro;
      }
    }
    // saucer and table
    if (r > 0.105 && r <= cup.saucer.r) { const sy = saucerY(r) + RP; if (py < sy) py = sy; }
    else if (r > cup.saucer.r && py < RP) py = RP;
    p[o] = AX + ux * r; p[o + 2] = AZ + uz * r; p[o + 1] = py;
  }

  function buildGrid() {
    cellStart.fill(0);
    for (const i of list) {
      const cx = Math.min(GX - 1, Math.max(0, Math.floor((p[i * 3] - BOUNDS.min[0]) / CELL)));
      const cy = Math.min(GY - 1, Math.max(0, Math.floor((p[i * 3 + 1] - BOUNDS.min[1]) / CELL)));
      const cz = Math.min(GZ - 1, Math.max(0, Math.floor((p[i * 3 + 2] - BOUNDS.min[2]) / CELL)));
      cellOf[i] = (cx * GY + cy) * GZ + cz;
      cellStart[cellOf[i] + 1]++;
    }
    for (let c = 0; c < GX * GY * GZ; c++) cellStart[c + 1] += cellStart[c];
    const fill = cellStart.slice();
    for (const i of list) sorted[fill[cellOf[i]]++] = i;
    for (const i of list) {
      let n = 0;
      const c = cellOf[i], cz = c % GZ, cy = Math.floor(c / GZ) % GY, cx = Math.floor(c / (GY * GZ));
      for (let a = Math.max(0, cx - 1); a <= Math.min(GX - 1, cx + 1); a++)
        for (let b = Math.max(0, cy - 1); b <= Math.min(GY - 1, cy + 1); b++)
          for (let e = Math.max(0, cz - 1); e <= Math.min(GZ - 1, cz + 1); e++) {
            const cc = (a * GY + b) * GZ + e;
            for (let s = cellStart[cc]; s < cellStart[cc + 1] && n < MAXN; s++) {
              const j = sorted[s];
              if (j === i) continue;
              const dx = p[i * 3] - p[j * 3], dy = p[i * 3 + 1] - p[j * 3 + 1], dz = p[i * 3 + 2] - p[j * 3 + 2];
              if (dx * dx + dy * dy + dz * dz < H * H) nbr[i * MAXN + n++] = j;
            }
          }
      nCount[i] = n;
    }
  }

  function step(t) {
    emit(t);
    list = [];
    const drops = [];
    for (let i = 0; i <= maxSlot; i++) if (alive[i] && !frozen[i]) (spray[i] > 0 ? drops : list).push(i);
    // splash drops fly on their own: gravity and porcelain only
    for (const i of drops) {
      v[i * 3 + 1] -= G * DT;
      for (let k = 0; k < 3; k++) p[i * 3 + k] = x[i * 3 + k] + v[i * 3 + k] * DT;
      collide(i);
      for (let k = 0; k < 3; k++) { v[i * 3 + k] = (p[i * 3 + k] - x[i * 3 + k]) / DT; dp[i * 3 + k] = 0; }
      spray[i] -= DT;
    }
    for (const i of list) {
      v[i * 3 + 1] -= G * DT;
      for (let k = 0; k < 3; k++) p[i * 3 + k] = x[i * 3 + k] + v[i * 3 + k] * DT;
    }
    buildGrid();
    for (let it = 0; it < ITER; it++) {
      for (const i of list) {
        let rho = W(0), gx = 0, gy = 0, gz = 0, sum2 = 0;
        for (let m = 0; m < nCount[i]; m++) {
          const j = nbr[i * MAXN + m];
          const dx = p[i * 3] - p[j * 3], dy = p[i * 3 + 1] - p[j * 3 + 1], dz = p[i * 3 + 2] - p[j * 3 + 2];
          const r2 = dx * dx + dy * dy + dz * dz;
          rho += W(r2);
          const r = Math.sqrt(r2);
          if (r > 1e-9 && r < H) {
            const g = (SPIKY * (H - r) ** 2) / r / RHO0;
            gx += g * dx; gy += g * dy; gz += g * dz;
            sum2 += g * g * r2;
          }
        }
        let C = rho / RHO0 - 1;
        if (C < 0) C *= COHESION;
        lambda[i] = -C / (sum2 + gx * gx + gy * gy + gz * gz + EPS);
      }
      for (const i of list) {
        let ax = 0, ay = 0, az = 0;
        for (let m = 0; m < nCount[i]; m++) {
          const j = nbr[i * MAXN + m];
          const dx = p[i * 3] - p[j * 3], dy = p[i * 3 + 1] - p[j * 3 + 1], dz = p[i * 3 + 2] - p[j * 3 + 2];
          const r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2);
          if (r < 1e-9 || r >= H) continue;
          const corr = -0.02 * L0 * (W(r2) / WDQ) ** 4;
          const g = ((lambda[i] + lambda[j] + corr) * SPIKY * (H - r) ** 2) / r / RHO0;
          ax += g * dx; ay += g * dy; az += g * dz;
        }
        dp[i * 3] = ax; dp[i * 3 + 1] = ay; dp[i * 3 + 2] = az;
      }
      for (const i of list) {
        for (let k = 0; k < 3; k++) p[i * 3 + k] += dp[i * 3 + k];
        collide(i);
      }
    }
    for (const i of list) for (let k = 0; k < 3; k++) v[i * 3 + k] = (p[i * 3 + k] - x[i * 3 + k]) / DT;
    // XSPH: neighbours drag each other's velocity a little
    for (const i of list) {
      let sx = 0, sy = 0, sz = 0, sw = 0;
      for (let m = 0; m < nCount[i]; m++) {
        const j = nbr[i * MAXN + m];
        const dx = p[i * 3] - p[j * 3], dy = p[i * 3 + 1] - p[j * 3 + 1], dz = p[i * 3 + 2] - p[j * 3 + 2];
        const w = W(dx * dx + dy * dy + dz * dz);
        sx += (v[j * 3] - v[i * 3]) * w; sy += (v[j * 3 + 1] - v[i * 3 + 1]) * w; sz += (v[j * 3 + 2] - v[i * 3 + 2]) * w; sw += w;
      }
      if (sw > 0) { dp[i * 3] = (XSPH * sx) / sw; dp[i * 3 + 1] = (XSPH * sy) / sw; dp[i * 3 + 2] = (XSPH * sz) / sw; } else dp[i * 3] = dp[i * 3 + 1] = dp[i * 3 + 2] = 0;
    }
    for (const i of list.concat(drops)) {
      const o = i * 3;
      for (let k = 0; k < 3; k++) { v[o + k] += dp[o + k]; x[o + k] = p[o + k]; }
      const r = Math.hypot(x[o] - AX, x[o + 2] - AZ), y = x[o + 1];
      const speed = Math.hypot(v[o], v[o + 1], v[o + 2]);
      if (y < -0.05 || r > 1.2) { kill(i); continue; }
      if (inCavity(r, y)) {
        inCup[i] += DT;
        // the tea's surface; before there is any, the bottom of the dish acts as one
        const pool = Math.max(level, cup.floorY + 0.015);
        // touching it: the tea merges with the tea; a hard hit from above throws some back up as drops
        if (y < pool + RP * 0.5) {
          if (v[o + 1] < -1 && !splashed[i] && rand() < 0.22) {
            const vin = speed, th = rand() * 2 * Math.PI;
            v[o + 1] = -v[o + 1] * (0.22 + 0.28 * rand());
            // a drop lands back in the cup: no further sideways than the wall in its flight time
            const toWall = Math.max(0, radiusAt(PROFILE, pool) - r - 0.015);
            const side = Math.min(vin * (0.06 + 0.14 * rand()), toWall / ((2 * v[o + 1]) / G));
            // the impact soaks up the stream's own sideways speed; what is left is the splash
            v[o] = Math.cos(th) * side; v[o + 2] = Math.sin(th) * side;
            x[o + 1] = pool + RP;
            splashed[i] = 1;
            spray[i] = 0.2;
            if (DEBUG) DEBUG.splash++, DEBUG.up += v[o + 1];
            if (Math.min(1, vin / 6) > impact[2]) impact = [x[o], x[o + 2], Math.min(1, vin / 6)];
          } else { absorb(i, speed); continue; }
        }
        still[i] = y < pool + 3 * RP && speed < 1.2 ? still[i] + DT : 0;
        if (still[i] > 0.04 || inCup[i] > 0.5 || y < pool - RP) absorb(i, speed);
      } else if (r > cup.saucer.r && y < 2 * RP) {
        kill(i); // soaks into the tablecloth
      } else if (r > RIM_R && y < (r <= cup.saucer.r ? saucerY(r) : 0) + 2 * RP) {
        still[i] = speed < 0.3 ? still[i] + DT : 0;
        if (still[i] > 0.2) {
          if (frozenCount < 60) { frozen[i] = 1; frozenCount++; v[o] = v[o + 1] = v[o + 2] = 0; } else kill(i);
        }
      }
    }
  }

  let t = 0;
  const perFrame = STEPS / FPS;
  const totalFrames = Math.round(DURATION * FPS) + 1;
  for (let f = 0; f < totalFrames; f++) {
    if (f > 0) for (let s = 0; s < perFrame; s++) { step(t); t += DT; }
    if (record) {
      const fr = new Float32Array(MAXP * 3).fill(NaN);
      for (let i = 0; i <= maxSlot; i++) if (alive[i]) fr.set(x.subarray(i * 3, i * 3 + 3), i * 3);
      frames.push(fr);
      meta.angle.push(-tiltAt(t)); meta.pivot.push(pivotAt(t)); meta.absorbed.push(absorbed); meta.impact.push(impact);
    }
    if (DEBUG && record && f % 6 === 0) { console.log(`t ${t.toFixed(2)} splashes ${DEBUG.splash} mean up ${(DEBUG.up / (DEBUG.splash || 1)).toFixed(2)} level ${level.toFixed(3)}`); DEBUG.splash = 0; DEBUG.up = 0; }
    impact = [0, 0, 0];
    free = free.slice(head).concat(pending).sort((m, n) => m - n); head = 0; pending = [];
  }
  let aliveEnd = 0;
  for (let i = 0; i <= maxSlot; i++) aliveEnd += alive[i];
  return { absorbed, frames, meta, maxSlot, aliveEnd, frozenCount };
}

// ---------------------------------------------------------------
// Two passes: the first finds how much of the stream reaches the cup,
// the second gives each absorbed particle the volume that fills it to FILL.
// ---------------------------------------------------------------
const DEBUG = process.env.POUR_DEBUG ? { splash: 0, up: 0 } : null;
const t0 = performance.now();
let emitted = 0;
for (let t = 0; t < DURATION; t += DT) emitted += RATE * flowAt(t) * DT;
let vScale = V_TARGET / (0.9 * emitted);
const first = run(vScale, false);
vScale = V_TARGET / first.absorbed;
const res = run(vScale, true);
vScale = V_TARGET / res.absorbed;
res.meta.level = res.meta.absorbed.map((n) => levelForVolume(PROFILE, cup.floorY, n * vScale));

const slots = res.maxSlot + 1;
const frames = res.frames.map((f) => f.subarray(0, slots * 3));
const bin = encodePour(frames, BOUNDS);
const r4 = (n) => Math.round(n * 1e4) / 1e4;
const meta = {
  version: 1, fps: FPS, frames: frames.length, slots, radius: RP, bounds: BOUNDS,
  angle: res.meta.angle.map(r4), pivot: res.meta.pivot.map((v) => v.map(r4)), level: res.meta.level.map(r4), impact: res.meta.impact.map((v) => v.map(r4)),
  cup: { axis: cup.axis, floorY: cup.floorY, rimY: cup.rimY, profile: cup.profile, saucer: cup.saucer },
  teapot: { spout: S, rest: REST },
};
const out = new URL('../assets/pour/', import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL('pour.bin', out), bin);
writeFileSync(new URL('pour.json', out), JSON.stringify(meta));
console.log(`emitted ~${Math.round(emitted)}, absorbed ${res.absorbed}, alive at end ${res.aliveEnd}, saucer drops ${res.frozenCount}`);
console.log(`slots ${slots}, frames ${frames.length}, pour.bin ${(bin.byteLength / 1e6).toFixed(2)} MB, final level ${r4(meta.level.at(-1))} (target ${r4(LEVEL_TARGET)}), ${((performance.now() - t0) / 1000).toFixed(1)} s`);
