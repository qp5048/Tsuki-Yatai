import { test } from 'node:test';
import assert from 'node:assert/strict';
import { radiusAt, levelForVolume } from '../../js/cup-profile.js';

const p = [[0, 0.1], [0.2, 0.2]];
const near = (a, b, eps) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

test('radiusAt interpolates between rows', () => {
  near(radiusAt(p, 0.1), 0.15, 1e-9);
});

test('radiusAt clamps outside the profile', () => {
  assert.equal(radiusAt(p, -1), 0.1);
  assert.equal(radiusAt(p, 9), 0.2);
});

test('levelForVolume of nothing is the floor', () => {
  assert.equal(levelForVolume(p, 0, 0), 0);
});

test('levelForVolume of a full frustum is its top', () => {
  const V = (Math.PI * 0.2 * (0.1 ** 2 + 0.1 * 0.2 + 0.2 ** 2)) / 3;
  near(levelForVolume(p, 0, V), 0.2, 1e-3);
});
