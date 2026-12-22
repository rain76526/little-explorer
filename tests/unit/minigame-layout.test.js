'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LY = require('../../src/minigame/watersort/layout.js');

const SIZES = [[320, 480], [360, 640], [375, 667], [390, 844], [768, 1024], [820, 1180]];

test('rows follow the rule: 5-10 bottles 2 rows, 11-15 three, 16 four; at most 5 per row', () => {
  for (let n = 5; n <= 16; n++) {
    const p = LY.plan({ count: n, capacity: 4, width: 375, height: 1000 });
    assert.equal(p.rows, n <= 10 ? 2 : n <= 15 ? 3 : 4, 'n=' + n);
    assert.ok(p.cols <= 5);
    assert.equal(p.cells.length, n);
  }
});
test('no sideways scrolling and no smaller than the minimums: every size, 5 to 16 bottles', () => {
  for (const [w, h] of SIZES) for (let n = 5; n <= 16; n++) {
    const p = LY.plan({ count: n, capacity: 4, width: w, height: h - 220 });
    assert.ok(p.slotW >= 48, w + 'x' + h + ' n=' + n + ' touch width ' + p.slotW);
    assert.ok(p.bodyW >= 44, 'body');
    assert.ok(p.bodyW - 8 >= 36, 'pattern');
    assert.ok(p.layerH >= 18, 'layer');
    assert.equal(p.reasons.length, 0, w + 'x' + h + ' n=' + n + ' ' + p.reasons);
    p.cells.forEach((c) => {
      assert.ok(c.x >= 16 && c.x + c.w <= w - 16, 'inside the side margins');
      assert.ok(c.w >= 48 && c.h >= 48);
      assert.ok(c.bodyX >= c.x && c.bodyX + c.bodyW <= c.x + c.w);
    });
  }
});
test('touch areas never overlap and keep at least 8 px between neighbours', () => {
  for (const [w, h] of SIZES) for (let n = 5; n <= 16; n++) {
    const p = LY.plan({ count: n, capacity: 4, width: w, height: h });
    for (let i = 0; i < p.cells.length; i++) for (let j = i + 1; j < p.cells.length; j++) {
      const a = p.cells[i], b = p.cells[j];
      const dx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w)), dy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
      assert.ok(dx >= 8 || dy >= 8, w + ' n=' + n + ' cells ' + i + ',' + j);
    }
  }
});
test('the last row is centred; rows are filled in order from the top left', () => {
  const p = LY.plan({ count: 13, capacity: 4, width: 375, height: 800 });
  assert.equal(p.cols, 5); assert.equal(p.rows, 3);
  const last = p.cells.filter((c) => c.row === 2);
  assert.equal(last.length, 3);
  const left = last[0].x, right = 375 - (last[2].x + last[2].w);
  assert.ok(Math.abs(left - right) <= 1, left + ' vs ' + right);
  p.cells.forEach((c, i) => { assert.equal(c.index, i); assert.equal(c.row, Math.floor(i / 5)); assert.equal(c.col, i % 5); });
});
test('a short board area keeps the minimum layer height and scrolls up and down instead', () => {
  const p = LY.plan({ count: 16, capacity: 4, width: 375, height: 300 });
  assert.equal(p.layerH, 18); assert.equal(p.scrolls, true); assert.equal(p.fits, false);
  assert.equal(p.reasons.length, 0, 'still no sideways problem');
});
test('a roomy screen gets bigger layers, never beyond the maximum', () => {
  const small = LY.plan({ count: 6, capacity: 4, width: 375, height: 300 }), big = LY.plan({ count: 6, capacity: 4, width: 768, height: 900 });
  assert.ok(big.layerH > small.layerH); assert.ok(big.layerH <= 28); assert.equal(big.fits, true);
});
test('a screen too narrow is reported, not hidden', () => {
  const p = LY.plan({ count: 10, capacity: 4, width: 260, height: 800 });
  assert.ok(p.reasons.indexOf('touch-width') >= 0); assert.equal(p.fits, false);
});
test('16 bottles at 375x667 fit the touch minimum; more than 16 or fewer than 2 are refused', () => {
  const p = LY.plan({ count: 16, capacity: 4, width: 375, height: 667 - 200 });
  assert.equal(p.cols, 4); assert.ok(p.slotW >= 48);
  assert.throws(() => LY.plan({ count: 17, capacity: 4, width: 375, height: 800 }), /out of range/);
  assert.throws(() => LY.plan({ count: 1, capacity: 4, width: 375, height: 800 }), /out of range/);
});
