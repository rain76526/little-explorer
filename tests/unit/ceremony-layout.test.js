'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../../src/ui/ceremony-layout.js');

const ART = { villager: { w: 600, h: 800 }, hero: { w: 168, h: 256 }, mayor: { w: 600, h: 800 }, tree: { land: { w: 1536, h: 1024 }, port: { w: 1024, h: 1536 } } };
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768], [768, 1024], [667, 375], [1280, 800], [2000, 1022]];
const inside = (r, W, H, m) => r.x >= (m || 0) - 0.5 && r.y >= (m || 0) - 0.5 && r.x + r.w <= W - (m || 0) + 0.5 && r.y + r.h <= H - (m || 0) + 0.5;
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

for (const [W, H] of SIZES) {
  test(W + 'x' + H + ' stage A: both figures, the gem path and the words are inside the screen and apart', () => {
    const a = L.plan(W, H, ART).a;
    assert.ok(inside(a.villager, W, H) && inside(a.hero, W, H) && inside(a.box, W, H), 'figures and box inside');
    assert.ok(!hit(a.villager, a.box) && !hit(a.hero, a.box), 'figures clear of the words');
    assert.ok(a.villager.x + a.villager.w < a.hero.x, 'room between them');
    [a.from, a.to, a.up].forEach((p) => assert.ok(p.x - a.gem / 2 >= 0 && p.x + a.gem / 2 <= W && p.y - a.gem / 2 >= 0 && p.y + a.gem / 2 <= H, 'gem on screen'));
    assert.ok(a.from.x < a.to.x);
    const sq = (p) => ({ x: p.x - a.gem / 2, y: p.y - a.gem / 2, w: a.gem, h: a.gem });
    [a.skip, a.replay].forEach((k) => assert.ok(inside(k, W, H) && !hit(k, a.villager) && !hit(k, a.hero) && !hit(k, a.box) && !hit(k, sq(a.from)) && !hit(k, sq(a.to)) && !hit(k, sq(a.up)), 'the skip and the replay button cover no figure, no words and no gem position'));
    assert.ok(!hit(a.skip, a.replay), 'the two buttons are apart');
    assert.ok(a.skip.w >= (W >= 1200 ? 64 : 48) && a.replay.w >= (W >= 1200 ? 64 : 48), 'big enough: ' + a.skip.w);
    assert.ok(a.villager.h >= 90, 'figures are not tiny: ' + a.villager.h);
  });
  test(W + 'x' + H + ' stage B: the picture is whole, gems sit in their recesses, the mayor and the board clear of them', () => {
    const b = L.plan(W, H, ART).b;
    assert.ok(inside(b.img, W, H), 'the tree picture is not cropped');
    assert.equal(b.slots.length, 6);
    b.slots.forEach((s, i) => {
      const g = b.gem(i);
      assert.ok(s.x - g / 2 >= b.img.x && s.x + g / 2 <= b.img.x + b.img.w && s.y - g / 2 >= 0 && s.y + g / 2 <= H, 'recess ' + i + ' on screen');
      const body = L.BODY[L.ORDER[i]], w = g * body[0], h = g * body[1];
      assert.ok(h <= 2 * s.r * 0.99 && w >= 2 * s.r * 0.69 && w <= 2 * s.r * 0.82, 'the gem you see: width ' + (w / (2 * s.r)).toFixed(2) + ' height ' + (h / (2 * s.r)).toFixed(2) + ' of the recess');
      assert.ok(!hit({ x: s.x - s.r, y: s.y - s.r, w: 2 * s.r, h: 2 * s.r }, b.mayor), 'mayor does not cover recess ' + i);
      assert.ok(!hit({ x: s.x - s.r, y: s.y - s.r, w: 2 * s.r, h: 2 * s.r }, b.board), 'board clear of recess ' + i);
    });
    assert.ok(inside(b.mayor, W, H) && inside(b.board, W, H));
    [b.skip, b.replay].forEach((sk) => assert.ok(inside(sk, W, H) && !hit(sk, b.mayor) && !hit(sk, b.board) && b.slots.every((s, i) => !hit(sk, { x: s.x - b.gem(i) / 2, y: s.y - b.gem(i) / 2, w: b.gem(i), h: b.gem(i) })), 'the skip and the replay button cover no recess, not the mayor and not the words'));
    assert.ok(b.skip.w >= (W >= 1200 ? 64 : 48), 'big enough: ' + b.skip.w);
    assert.ok(!hit(b.mayor, b.board), 'mayor does not stand on the words');
    assert.ok(b.mayor.h >= 80, 'mayor not tiny: ' + b.mayor.h);
  });
}

test('the picture follows the screen: the recess centres move with the picture, in percent', () => {
  const a = L.plan(390, 844, ART).b, c = L.plan(780, 1688, ART).b;
  a.slots.forEach((s, i) => { assert.ok(Math.abs((c.slots[i].x - c.img.x) / c.img.w - (s.x - a.img.x) / a.img.w) < 1e-9); });
  assert.equal(L.kindOf(390, 844), 'port'); assert.equal(L.kindOf(568, 320), 'land');
});
test('no child picture (hero art missing): the villager and the gem still fit', () => {
  const art = Object.assign({}, ART, { hero: null }), a = L.plan(320, 568, art).a;
  assert.equal(a.hero, null); assert.ok(inside(a.villager, 320, 568));
});

test('a big window (1200 x 520 and up): the villager is 50 to 60 percent of the height and the two stand together in the middle with the gem between them', () => {
  [[2000, 1022], [1366, 768], [1536, 864], [2560, 1300]].forEach(([W, H]) => {
    const a = L.plan(W, H, ART).a, mid = (a.villager.x + a.hero.x + a.hero.w) / 2;
    assert.ok(a.villager.h >= 0.5 * H - 2 && a.villager.h <= 0.6 * H + 2, W + 'x' + H + ' villager ' + a.villager.h);
    assert.ok(Math.abs(mid - W / 2) <= 0.03 * W, W + 'x' + H + ' pair centre ' + mid);
    assert.ok(a.hero.x >= a.villager.x + a.villager.w + a.gem, W + 'x' + H + ' the gem fits between them');
    assert.ok(a.villager.y + a.villager.h <= a.box.y && inside(a.villager, W, H) && inside(a.hero, W, H));
  });
});
