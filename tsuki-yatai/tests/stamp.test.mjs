import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateStamp } from '../js/stamp.js';

const STAMP = /^'(9[6-9]|0[0-3]) (0[1-9]|1[0-2]) (0[1-9]|[12]\d|3[01])$/;

test('a photo keeps the same date on every visit', () => {
  assert.equal(dateStamp('pho'), dateStamp('pho'));
});

test('dates look like an old camera imprint', () => {
  for (let i = 0; i < 200; i++) assert.match(dateStamp(`dish-${i}`), STAMP);
});

test('different photos get different dates', () => {
  const seen = new Set();
  for (let i = 0; i < 200; i++) seen.add(dateStamp(`dish-${i}`));
  assert.ok(seen.size >= 20, `only ${seen.size} different dates`);
});

test('no impossible days such as 31 November', () => {
  for (let i = 0; i < 2000; i++) {
    const [, yy, mm, dd] = dateStamp(`x${i}`).match(/^'(\d\d) (\d\d) (\d\d)$/);
    const year = Number(yy) > 50 ? 1900 + Number(yy) : 2000 + Number(yy);
    const days = new Date(year, Number(mm), 0).getDate();
    assert.ok(Number(dd) <= days, `'${yy} ${mm} ${dd}`);
  }
});
