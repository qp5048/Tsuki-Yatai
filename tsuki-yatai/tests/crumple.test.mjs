import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCrumple } from '../js/crumple.js';

const opts = { seed: 7, cells: 400, width: 1, height: 1.4, segX: 96, segY: 134 };
const c = createCrumple(opts);
const n = c.flat.length / 3;
const at = (amount) => c.positionsAt(amount, new Float32Array(c.flat.length));
const dist = (p, i, j) => Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]);

test('unfolded, the sheet is exactly flat', () => {
  const p = at(0);
  let worst = 0;
  for (let i = 0; i < p.length; i++) worst = Math.max(worst, Math.abs(p[i] - c.flat[i]));
  assert.ok(worst < 1e-6, `off by ${worst}`);
});

test('crumpled, the sheet is a compact wad', () => {
  const p = at(1);
  const m = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) m[k] += p[i * 3 + k] / n;
  let r = 0;
  for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(p[i * 3] - m[0], p[i * 3 + 1] - m[1], p[i * 3 + 2] - m[2]));
  assert.ok(r <= 0.35 * 1.4, `wad radius ${r}`);
});

test('facets do not stretch: the paper only bends at creases', () => {
  // pairs of vertices deep inside the same cell
  const inner = [];
  for (let i = 0; i < n; i++) if (c.borderDistance[i] >= 0.02) inner.push(i);
  let rnd = 1;
  const next = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  const pairs = [];
  while (pairs.length < 20) {
    const i = inner[Math.floor(next() * inner.length)];
    const j = inner[Math.floor(next() * inner.length)];
    if (i !== j && c.cellOf[i] === c.cellOf[j]) pairs.push([i, j]);
  }
  for (const amount of [0.5, 1]) {
    const p = at(amount);
    for (const [i, j] of pairs) {
      const d0 = dist(c.flat, i, j), d1 = dist(p, i, j);
      assert.ok(Math.abs(d1 - d0) / d0 < 0.02, `amount ${amount}: ${d0} became ${d1}`);
    }
  }
});

test('the paper never swells past the flat sheet, and the wad is small', () => {
  const diag = (p) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[i * 3 + k]); hi[k] = Math.max(hi[k], p[i * 3 + k]); }
    return Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  };
  const flatDiag = diag(at(0));
  for (let a = 0; a <= 1.0001; a += 0.05) {
    const d = diag(at(Math.min(1, a)));
    // wrinkles stand up a little before the sheet lies flat; nothing more
    assert.ok(d <= flatDiag * 1.04, `at ${a.toFixed(2)} the paper is ${d}, the flat sheet ${flatDiag}`);
  }
  assert.ok(diag(at(1)) <= flatDiag * 0.5, 'the wad should be less than half the sheet');
  // and it opens steadily in its first half: each step at least as big as the last
  let prev = 0;
  for (let a = 1; a >= 0.5; a -= 0.1) {
    const d = diag(at(a));
    assert.ok(d >= prev * 0.99, `at ${a.toFixed(1)} the wad shrank to ${d} from ${prev}`);
    prev = d;
  }
});

test('creases are straight segments inside the sheet', () => {
  assert.ok(c.creases.length > 150);
  for (const [x0, y0, x1, y1] of c.creases) {
    for (const [x, y] of [[x0, y0], [x1, y1]]) {
      assert.ok(Math.abs(x) <= 0.5 + 1e-6 && Math.abs(y) <= 0.7 + 1e-6, `crease end ${x}, ${y} is off the sheet`);
    }
  }
});

test('the same seed gives the same sheet', () => {
  const again = createCrumple(opts).positionsAt(0.6, new Float32Array(c.flat.length));
  assert.deepEqual(again, at(0.6));
});
