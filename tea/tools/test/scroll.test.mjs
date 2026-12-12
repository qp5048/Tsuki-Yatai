import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrollProgress } from '../../js/scroll.js';

test('progress is 0 before the section reaches the top', () => {
  assert.equal(scrollProgress(0, 2000, 1000), 0);
  assert.equal(scrollProgress(300, 2000, 1000), 0);
});

test('progress runs with the scroll through the section', () => {
  assert.equal(scrollProgress(-500, 2000, 1000), 0.5);
});

test('progress stays at 1 once the section has passed', () => {
  assert.equal(scrollProgress(-5000, 2000, 1000), 1);
});

test('a section no taller than the window counts as done', () => {
  assert.equal(scrollProgress(0, 800, 1000), 1);
});

test('most of the scroll is spent on the pour itself', async () => {
  const { pourTimeAt } = await import('../../js/scroll.js');
  assert.equal(pourTimeAt(0, 3.6), 0);
  assert.equal(pourTimeAt(1, 3.6), 3.6);
  assert.ok(Math.abs(pourTimeAt(0.15, 3.6) - 0.9) < 1e-9);
  assert.ok(Math.abs(pourTimeAt(0.85, 3.6) - 2.75) < 1e-9);
  assert.ok(pourTimeAt(0.5, 3.6) > 1.5 && pourTimeAt(0.5, 3.6) < 2.0);
});
