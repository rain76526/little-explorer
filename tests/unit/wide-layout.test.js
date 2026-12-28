'use strict';
// The rows of cards in a big window (src/ui/wide-layout.js): even rows, never one card alone on the last row; the window that gets the big layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../../src/ui/wide-layout.js');

const rowsOf = (n, per) => { const out = []; for (let left = n; left > 0; left -= per) out.push(Math.min(per, left)); return out; };

test('eleven cards are six and five, eight are four and four, three stay one row', () => {
  assert.deepEqual(rowsOf(11, W.balanced(11, 6)), [6, 5]);
  assert.deepEqual(rowsOf(8, W.balanced(8, 6)), [4, 4]);
  assert.deepEqual(rowsOf(3, W.balanced(3, 6)), [3]);
  assert.deepEqual(rowsOf(10, W.balanced(10, 5)), [5, 5]);
});
test('no row has one card alone, for any count and any room (a row has room for four cards or more)', () => {
  for (let n = 2; n <= 12; n++) for (let max = 4; max <= 8; max++) {
    const rows = rowsOf(n, W.balanced(n, max));
    assert.ok(rows[rows.length - 1] >= 2, n + ' cards, ' + max + ' fit: ' + rows);
    assert.ok(Math.max.apply(null, rows) <= max, n + ' cards, ' + max + ' fit: ' + rows);
  }
});
test('a room for one card or none still gives one card to a row', () => {
  assert.equal(W.balanced(5, 0), 1);
  assert.equal(W.balanced(1, 3), 1);
});
test('the big layout is for 1200 x 520 and up', () => {
  assert.equal(W.isWide(1200, 520), true);
  assert.equal(W.isWide(1199, 800), false);
  assert.equal(W.isWide(1024, 768), false);
  assert.equal(W.isWide(1366, 519), false);
  assert.equal(W.isWide(390, 844), false);
});
