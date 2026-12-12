import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodePour } from '../pour-format.mjs';
import { decodePour } from '../../js/pour-data.js';

const fps = 30;
const bounds = { min: [-1, 0, -1], max: [1, 2, 1] };
const tol = 2e-3; // quantisation of a 2-unit box into int16, with margin
const near = (a, b) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

// 3 frames x 4 slots; slot 3 is dead in frame 1
const f = (k) => Float32Array.from([0, 0.1 * k, 0, 0.5, 1, 0.5, -0.5, 1.5, k * 0.1, 0.9, 0.2, -0.9]);
const frames = [f(0), f(1), f(2)];
frames[1].fill(NaN, 9, 12);
const meta = {
  version: 1, fps, frames: 3, slots: 4, radius: 0.01, bounds,
  angle: [0, -0.5, -1], pivot: [[0, 0, 0], [0, 1, 0], [0, 2, 0]], level: [0.1, 0.2, 0.4], impact: [[0, 0, 0], [0.1, 0.1, 1], [0, 0, 0]],
};
const pour = decodePour(encodePour(frames, bounds).buffer, meta);
const out = new Float32Array(12);

test('slots alive in both frames are interpolated', () => {
  const n = pour.positionsAt(0.6 / fps, out);
  assert.equal(n, 3);
  near(out[1], 0.06);
  near(out[8], 0.06);
});

test('a slot dead in the nearer frame is left out', () => {
  const n = pour.positionsAt(0.6 / fps, out);
  for (let i = 0; i < n; i++) assert.ok(Math.abs(out[i * 3] - 0.9) > 0.05, 'dead slot was drawn');
});

test('a slot alive only in the nearer frame keeps that frame', () => {
  const n = pour.positionsAt(0.2 / fps, out);
  assert.equal(n, 4);
  near(out[9], 0.9);
  near(out[11], -0.9);
});

test('timeline values interpolate and clamp', () => {
  near(pour.levelAt(0.5 / fps), 0.15);
  near(pour.angleAt(1.5 / fps), -0.75);
  assert.equal(pour.levelAt(99), 0.4);
  assert.equal(pour.angleAt(-1), 0);
  const p = [0, 0, 0];
  pour.pivotAt(0.5 / fps, p);
  near(p[1], 0.5);
  assert.equal(pour.duration, 2 / fps);
});
