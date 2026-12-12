import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPour } from '../../js/pour-data.js';

test('the intro and the brewing table share one download of the pour', async () => {
  const meta = { version: 1, fps: 30, frames: 1, slots: 1, radius: 0.01, bounds: { min: [0, 0, 0], max: [1, 1, 1] }, angle: [0], pivot: [[0, 0, 0]], level: [0], impact: [[0, 0, 0]] };
  let calls = 0;
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls++;
    return { ok: true, json: async () => meta, arrayBuffer: async () => new Int16Array(3).buffer };
  };
  try {
    const [a, b] = await Promise.all([loadPour('x/'), loadPour('x/')]);
    assert.equal(a, b);
    assert.equal(calls, 2); // pour.json + pour.bin, once
  } finally {
    globalThis.fetch = real;
  }
});
