'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../../src/ui/finale-layout.js');

const c = () => ({ w: 600, h: 800 });
const art = { crowd: { mayor: c(), mist: c(), butter: c(), hero: c(), rabbit: c(), fox: c(), bear: c(), bird: c(), goat: c() }, tree: { land: { w: 1536, h: 1024 }, port: { w: 1024, h: 1536 } }, mayor: { w: 600, h: 800 }, butter: { w: 600, h: 800 }, mist: { w: 600, h: 800 }, badge: { w: 512, h: 512 } };
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768], [360, 640], [768, 1024], [1280, 720], [1280, 800], [2000, 1022]];
const inside = (r, W, H) => r.x >= -0.5 && r.y >= -0.5 && r.x + r.w <= W + 0.5 && r.y + r.h <= H + 0.5;
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

SIZES.forEach(([W, H]) => {
  test('the ending at ' + W + 'x' + H + ': friends, badge, ring and the skip button are inside the screen; the friends cover no recess, not the heart, not the ring, not the words, and do not overlap', () => {
    const p = F.plan(W, H, art);
    ['mayor', 'butter', 'mist'].forEach((k) => assert.ok(inside(p[k], W, H), k + ' ' + JSON.stringify(p[k])));
    [p.badge.big, p.badge.small, p.ring, p.skip, p.replay].forEach((r) => assert.ok(inside(r, W, H), JSON.stringify(r)));
    assert.ok(p.ring.w >= 48 && p.ring.h >= 48);
    assert.ok(p.skip.w >= (W >= 1200 ? 64 : 48) && p.replay.w >= (W >= 1200 ? 64 : 48), 'the two buttons are big enough: ' + p.skip.w);
    assert.ok(!hit(p.skip, p.replay), 'the two buttons are apart');
    [p.skip, p.replay].forEach((r) => {   // the replay and the skip button of the ending cover no recess, no heart, no ring, no words, no figure, not the badge when small
      p.slots.forEach((s, i) => assert.ok(!hit(r, { x: s.x - s.r, y: s.y - s.r, w: 2 * s.r, h: 2 * s.r }), 'a button covers recess ' + i));
      assert.ok(!hit(r, { x: p.heart.x - p.heart.r, y: p.heart.y - p.heart.r, w: 2 * p.heart.r, h: 2 * p.heart.r }) && !hit(r, p.ring) && !hit(r, p.board), 'a button covers the heart, the ring or the words');
      ['mayor', 'butter', 'mist'].forEach((k) => assert.ok(!hit(r, p[k]), 'a button covers ' + k));
      Object.keys(p.crowd).forEach((k) => assert.ok(!hit(r, p.crowd[k]), 'a button covers ' + k + ' of the crowd'));
      assert.ok(!hit(r, p.badge.small), 'a button covers the small badge');
    });
    const circle = (c) => ({ x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r });
    ['mayor', 'butter', 'mist'].forEach((k) => {
      p.slots.forEach((s, i) => assert.ok(!hit(p[k], circle(s)), k + ' covers recess ' + i));
      assert.ok(!hit(p[k], circle(p.heart)), k + ' covers the heart');
      assert.ok(!hit(p[k], p.ring), k + ' covers the ring');
      assert.ok(!hit(p[k], p.board), k + ' covers the words');
    });
    const face = { x: p.mayor.x, y: p.mayor.y, w: p.mayor.w, h: p.mayor.h * 0.35 };
    assert.ok(!hit(p.butter, face), 'butter covers the mayor\'s face');
    assert.ok(!hit(p.butter, p.mist) && !hit(p.mayor, p.mist));
    assert.ok(!hit(p.ring, p.board));
    // the goodbyes: all nine (栗栗, 霧絨, 奶油, the child, four villagers... and 小羽) stand under the tree, on the screen, clear of the recesses, the heart, the ring and the words, and nobody's face is covered by someone in front
    const K = ['mayor', 'mist', 'butter', 'hero', 'rabbit', 'fox', 'bear', 'bird', 'goat'];
    assert.deepEqual(Object.keys(p.crowd).sort(), K.slice().sort());
    const faceOf = (r) => ({ x: r.x + r.w * 0.2, y: r.y, w: r.w * 0.6, h: r.h * 0.36 });
    const coreOf = (r) => ({ x: r.x + r.w * 0.2, y: r.y, w: r.w * 0.6, h: r.h });
    K.forEach((k) => {
      const r = p.crowd[k]; assert.ok(inside(r, W, H), k);
      p.slots.forEach((s, i) => assert.ok(!hit(r, circle(s)), k + ' covers recess ' + i));
      assert.ok(!hit(r, circle(p.heart)) && !hit(r, p.ring) && !hit(r, p.board), k);
      assert.ok(r.w >= 26 && r.h >= 34, k + ' is too small to see ' + JSON.stringify(r));
      K.forEach((o) => { if (o === k) return; const q = p.crowd[o]; if (!!q.back === !!r.back) assert.ok(!hit(coreOf(r), coreOf(q)), k + ' on ' + o); else if (!q.back && r.back) assert.ok(!hit(faceOf(r), coreOf(q)), k + ' face covered by ' + o); });
    });
    // portrait: the words sit in the blurred space under the picture and the friends are large; landscape keeps the drawn board
    if (p.kind === 'port') {
      assert.equal(p.boardBelow, true); assert.ok(p.board.y + p.board.h <= H && p.board.h >= 66);
      const need = W >= 390 ? 72 : W >= 360 ? 69 : 66;
      K.forEach((k) => assert.ok(p.crowd[k].h >= need, k + ' is ' + Math.round(p.crowd[k].h) + ' px high, needs ' + need));
      assert.ok(p.wind.w >= p.img.w * 0.9);
    }
    // the star leaves: ten or more, on the screen, none on a recess, the heart, the ring, the words or a figure
    assert.ok(p.leaves.length >= 10, 'leaves ' + p.leaves.length);
    p.leaves.forEach((l) => {
      assert.ok(inside(l, W, H));
      p.slots.forEach((s) => assert.ok(!hit(l, circle(s))));
      assert.ok(!hit(l, circle(p.heart)) && !hit(l, p.ring) && !hit(l, p.board));
      K.forEach((k) => assert.ok(!hit(l, p.crowd[k]), 'leaf on ' + k));
    });
    p.slots.forEach((s, i) => assert.ok(!hit(circle(s), circle(p.heart)), 'recess ' + i + ' on the heart'));
    // the seed starts in the hands of 霧絨 (inside her figure) and the heart is inside the tree picture
    assert.ok(p.seed.from.x >= p.mist.x && p.seed.from.x <= p.mist.x + p.mist.w && p.seed.from.y >= p.mist.y && p.seed.from.y <= p.mist.y + p.mist.h);
    assert.ok(p.heart.x > p.img.x && p.heart.x < p.img.x + p.img.w && p.heart.y > p.img.y && p.heart.y < p.img.y + p.img.h);
    // the badge in the middle does not cover the words
    assert.ok(!hit(p.badge.big, p.board));
  });
});
