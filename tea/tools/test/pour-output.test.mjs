import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { radiusAt } from '../../js/cup-profile.js';
import { decodePour } from '../../js/pour-data.js';

const dir = fileURLToPath(new URL('../../assets/pour/', import.meta.url));
const meta = JSON.parse(readFileSync(dir + 'pour.json', 'utf8'));
const bin = readFileSync(dir + 'pour.bin');
const pour = decodePour(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), meta);
const { cup } = meta;
const [ax, az] = cup.axis;

// every recorded frame, alive particles only
const frames = [];
for (let f = 0; f < meta.frames; f++) {
  const out = new Float32Array(meta.slots * 3);
  const n = pour.positionsAt(f / meta.fps, out);
  frames.push(out.subarray(0, n * 3));
}

test('the particle file fits the 2 MB budget', () => {
  assert.ok(statSync(dir + 'pour.bin').size <= 2_000_000);
});

test('the tea only rises and ends 80-92% of the way up the cup', () => {
  for (let i = 1; i < meta.level.length; i++) assert.ok(meta.level[i] >= meta.level[i - 1], `level drops at frame ${i}`);
  const fill = (meta.level.at(-1) - cup.floorY) / (cup.rimY - cup.floorY);
  assert.ok(fill >= 0.8 && fill <= 0.92, `fill ${fill}`);
});

test('the teapot starts and ends upright', () => {
  assert.ok(Math.abs(meta.angle[0]) <= 0.01);
  assert.ok(Math.abs(meta.angle.at(-1)) <= 0.01);
});

test('no particle sits inside the porcelain', () => {
  frames.forEach((p, f) => {
    for (let i = 0; i < p.length; i += 3) {
      const y = p[i + 1], r = Math.hypot(p[i] - ax, p[i + 2] - az), ri = radiusAt(cup.profile, y);
      if (y > cup.floorY && y < cup.rimY - 0.005) assert.ok(!(r > ri + 0.002 && r < ri + 0.008), `frame ${f}: particle in the wall at y ${y}, r ${r}`);
      if (y > 0.02 && y < cup.floorY - 0.003) assert.ok(r > 0.115, `frame ${f}: particle under the floor at y ${y}, r ${r}`);
    }
  });
});

test('splashes fly up out of the tea', () => {
  // the same slot in neighbouring frames is the same particle, so read the raw slots
  const raw = new Int16Array(bin.buffer, bin.byteOffset, bin.byteLength / 2);
  let splashy = 0;
  for (let f = 1; f < meta.frames; f++) {
    let up = 0;
    for (let s = 0; s < meta.slots; s++) {
      const o0 = ((f - 1) * meta.slots + s) * 3, o1 = (f * meta.slots + s) * 3;
      if (raw[o0] === -32768 || raw[o1] === -32768) continue;
      const k = (meta.bounds.max[1] - meta.bounds.min[1]) / 65534;
      const y0 = meta.bounds.min[1] + (raw[o0 + 1] + 32767) * k, y1 = meta.bounds.min[1] + (raw[o1 + 1] + 32767) * k;
      const kx = (meta.bounds.max[0] - meta.bounds.min[0]) / 65534, kz = (meta.bounds.max[2] - meta.bounds.min[2]) / 65534;
      const x = meta.bounds.min[0] + (raw[o1] + 32767) * kx, z = meta.bounds.min[2] + (raw[o1 + 2] + 32767) * kz;
      if (y1 - y0 > 0.02 && Math.hypot(x - ax, z - az) < radiusAt(cup.profile, cup.rimY) && y1 > meta.level[f] + 0.01) up++;
    }
    if (up >= 5) splashy++;
  }
  assert.ok(splashy >= 15, `only ${splashy} frames with splashes`);
});

test('splashes land back in the cup, not past its far side', () => {
  const rim = radiusAt(cup.profile, cup.rimY);
  frames.forEach((p, f) => {
    for (let i = 0; i < p.length; i += 3) {
      const r = Math.hypot(p[i] - ax, p[i + 2] - az);
      assert.ok(!(p[i] - ax > -0.1 && r > rim + 0.02), `frame ${f}: a drop at x ${p[i].toFixed(3)}, r ${r.toFixed(3)} left the cup`);
    }
  });
});
