'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../../src/ui/finale-layout.js');

const art = { tree: { land: { w: 1536, h: 1024 }, port: { w: 1024, h: 1536 } }, mayor: { w: 600, h: 800 }, butter: { w: 600, h: 800 }, mist: { w: 600, h: 800 }, badge: { w: 512, h: 512 } };
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768], [360, 640], [768, 1024], [1280, 720]];
const inside = (r, W, H) => r.x >= -0.5 && r.y >= -0.5 && r.x + r.w <= W + 0.5 && r.y + r.h <= H + 0.5;
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

SIZES.forEach(([W, H]) => {
  test('the ending at ' + W + 'x' + H + ': friends, badge, ring and the skip button are inside the screen; the friends cover no recess, not the heart, not the ring, not the words, and do not overlap', () => {
    const p = F.plan(W, H, art);
    ['mayor', 'butter', 'mist'].forEach((k) => assert.ok(inside(p[k], W, H), k + ' ' + JSON.stringify(p[k])));
    [p.badge.big, p.badge.small, p.ring, p.skip].forEach((r) => assert.ok(inside(r, W, H), JSON.stringify(r)));
    assert.ok(p.ring.w >= 48 && p.ring.h >= 48 && p.skip.w >= 48);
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
    p.slots.forEach((s, i) => assert.ok(!hit(circle(s), circle(p.heart)), 'recess ' + i + ' on the heart'));
    // the seed starts in the hands of 霧絨 (inside her figure) and the heart is inside the tree picture
    assert.ok(p.seed.from.x >= p.mist.x && p.seed.from.x <= p.mist.x + p.mist.w && p.seed.from.y >= p.mist.y && p.seed.from.y <= p.mist.y + p.mist.h);
    assert.ok(p.heart.x > p.img.x && p.heart.x < p.img.x + p.img.w && p.heart.y > p.img.y && p.heart.y < p.img.y + p.img.h);
    // the badge in the middle does not cover the words
    assert.ok(!hit(p.badge.big, p.board));
  });
});
