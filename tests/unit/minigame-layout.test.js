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

// ---------- the jar picture ----------
const JARSIZES = [[320, 480], [360, 640], [375, 667], [390, 844], [768, 1024]];
test('jar plan: every size, 5 to 16 bottles: touch >= 48, body >= 44, liquid >= 36, layer >= 18, and the picture is never stretched', () => {
  for (const [w, h] of JARSIZES) for (let n = 5; n <= 16; n++) {
    const p = LY.planJar({ count: n, capacity: 4, width: w, height: h - 220 });
    assert.equal(p.reasons.length, 0, w + ' n=' + n + ' ' + p.reasons);
    assert.ok(p.slotW >= 48 && p.bodyW >= 44 && p.liquidW >= 36 && p.layerH >= 18);
    assert.ok(Math.abs(p.cellW / p.cellH - LY.JAR.w / LY.JAR.h) < 0.02, 'same shape as the picture');
    assert.ok(p.cellW <= p.slotW, 'bottle inside its touch area');
    assert.equal(p.cells.length, n);
    p.cells.forEach((c) => { assert.ok(c.x >= 16 && c.x + c.w <= w - 16); assert.ok(c.w >= 48 && c.h >= 48); });
  }
});
test('jar plan: no overlap, 8 px apart, last row centred, rows filled in order', () => {
  for (const [w, h] of JARSIZES) for (let n = 5; n <= 16; n++) {
    const p = LY.planJar({ count: n, capacity: 4, width: w, height: h });
    for (let i = 0; i < p.cells.length; i++) for (let j = i + 1; j < p.cells.length; j++) {
      const a = p.cells[i], b = p.cells[j];
      const dx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w)), dy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
      assert.ok(dx >= 8 || dy >= 8, w + ' n=' + n);
    }
    const last = p.cells.filter((c) => c.row === p.rows - 1);
    assert.ok(Math.abs(last[0].x - (w - p.reserve - (last[last.length - 1].x + last[last.length - 1].w))) <= 1, 'centred in the width left after the strap room');
    p.cells.forEach((c, i) => { assert.equal(c.index, i); assert.equal(c.row, Math.floor(i / p.cols)); });
  }
});
test('jar plan: layers are at most 28 px; a preferred 24 gives fewer bottles per row than a preferred 18 when the width needs it', () => {
  const a = LY.planJar({ count: 11, width: 375, height: 467, preferLayer: 24 }), b = LY.planJar({ count: 11, width: 375, height: 467, preferLayer: 18 });
  assert.ok(a.layerH <= 28 && b.layerH <= 28);
  assert.ok(a.layerH >= 24); assert.ok(b.layerH >= 18);
  assert.ok(a.cols < b.cols); assert.ok(a.boardH > b.boardH);
  assert.equal(a.scrolls, true, 'taller than the board area: scrolls up and down, never sideways');
});
test('jar plan: 5 columns on a 375 px phone cannot reach 18 px layers, and the plan says so only when forced', () => {
  const forced = LY.planJar({ count: 11, width: 375, height: 467, cols: 5 });
  assert.ok(forced.layerH < 18); assert.ok(forced.reasons.indexOf('layer-height') >= 0);
  assert.equal(LY.planJar({ count: 11, width: 375, height: 467 }).reasons.length, 0, 'the default choice avoids it');
});
test('jar plan: roomy screens use the biggest layers (28) and keep the shape; out-of-range counts are refused', () => {
  const p = LY.planJar({ count: 6, width: 768, height: 900 });
  assert.equal(p.layerH, 28);
  assert.throws(() => LY.planJar({ count: 17, width: 375, height: 800 }), /out of range/);
});

test('jar plan: the strap of the last bottle in a row stays on screen, so the page never scrolls sideways', () => {
  for (const [w, h] of JARSIZES) for (let n = 5; n <= 16; n++) {
    const p = LY.planJar({ count: n, capacity: 4, width: w, height: h });
    p.cells.forEach((c) => { const end = c.x + Math.floor((c.w - p.cellW) / 2) + p.cellW + p.strapPx; assert.ok(end <= w, w + ' n=' + n + ' strap end ' + end); });
  }
});
test('jar plan: tap boxes tile the board, every point belongs to exactly one bottle, and the box is the bottle (not its neighbour)', () => {
  for (const [w, h] of JARSIZES) for (let n = 5; n <= 16; n++) {
    const p = LY.planJar({ count: n, capacity: 4, width: w, height: h });
    const owner = (x, y) => p.cells.filter((c) => x >= c.hit.x && x < c.hit.x + c.hit.w && y >= c.hit.y && y < c.hit.y + c.hit.h).map((c) => c.index);
    p.cells.forEach((c) => {
      assert.deepEqual(owner(c.x + c.w / 2, c.y + c.h / 2), [c.index], 'centre of the bottle is its own');
      assert.deepEqual(owner(c.x + 1, c.y + 1), [c.index]);
      assert.ok(c.hit.w >= c.w && c.hit.h >= c.h && c.hit.w >= 48 && c.hit.h >= 48);
      if (c.col < p.cols - 1 && p.cells[c.index + 1] && p.cells[c.index + 1].row === c.row) {
        // the gap to the right belongs to this bottle (its strap), and the very next pixel belongs to the next bottle
        assert.deepEqual(owner(c.x + c.w + 1, c.y + c.h / 2), [c.index]);
        assert.deepEqual(owner(p.cells[c.index + 1].x, c.y + c.h / 2), [c.index + 1]);
      }
    });
    for (let k = 0; k < 200; k++) {   // no point is claimed twice
      const x = (k * 37) % w, y = (k * 53) % p.boardH;
      assert.ok(owner(x, y).length <= 1);
    }
  }
});
test('jar plan: a tap on the strap tip where it crosses the next bottle goes to the next bottle (it is drawn behind it)', () => {
  const p = LY.planJar({ count: 8, capacity: 4, width: 375, height: 500 });
  const a = p.cells[0], b = p.cells[1];
  const tipX = a.x + Math.floor((a.w - p.cellW) / 2) + p.cellW + p.strapPx - 1;
  assert.ok(tipX >= b.x, 'the tip really reaches the next bottle');
  const hit = p.cells.filter((c) => tipX >= c.hit.x && tipX < c.hit.x + c.hit.w && a.y + a.h / 2 >= c.hit.y && a.y + a.h / 2 < c.hit.y + c.hit.h)[0];
  assert.equal(hit.index, 1);
});

test('planJar fitHeight: the board is at most the height given (bigger layers than the width-only choice would allow it), never below the minimum layer', () => {
  const free = LY.planJar({ count: 8, capacity: 4, width: 355, height: 380 });
  const fit = LY.planJar({ count: 8, capacity: 4, width: 355, height: 380, fitHeight: true });
  assert.ok(free.boardH > 380, 'without it the board is taller than that: ' + free.boardH);
  assert.ok(fit.boardH <= 380 && fit.layerH >= LY.LIMITS.LAYER_MIN, JSON.stringify([fit.boardH, fit.layerH]));
  assert.equal(fit.fits, true);
  fit.cells.forEach((c) => assert.ok(c.hit.w >= LY.LIMITS.HIT_MIN && c.hit.h >= LY.LIMITS.HIT_MIN));
});

test('planJar fitHeight: when nothing fits above the minimum layer the layer is the minimum (never under), the board is as short as it can be and the middle scrolls', () => {
  const o = { count: 16, capacity: 4, width: 375, height: 260 };
  const a = LY.planJar(o), b = LY.planJar(Object.assign({ fitHeight: true }, o));
  assert.ok(b.layerH >= LY.LIMITS.LAYER_MIN && b.layerH < 18.6, String(b.layerH));
  assert.ok(b.boardH <= a.boardH);
  assert.equal(b.scrolls, true);
  b.cells.forEach((c) => assert.ok(c.hit.w >= LY.LIMITS.HIT_MIN));
});

test('planJar without fitHeight is unchanged (the old page)', () => {
  [[5, 375], [11, 375], [16, 375], [11, 320]].forEach(([n, w]) => {
    const a = LY.planJar({ count: n, capacity: 4, width: w, height: 500 }), b = LY.planJar({ count: n, capacity: 4, width: w, height: 500, fitHeight: false });
    assert.deepEqual(a, b);
  });
});
