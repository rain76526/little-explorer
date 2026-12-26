'use strict';
// Where the explorer stands at a place (src/ui/map-stand.js): pure picking, in pixels.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/ui/map-stand.js');

const map = { w: 300, h: 200 }, hero = { w: 40, h: 56 };
const plate = (id, cx, cy) => ({ id, l: cx - 25, t: cy - 22, r: cx + 25, b: cy + 22 });
const rect = (r, x, y, s) => ({ l: x - r.w * s / 2, r: x + r.w * s / 2, t: y - r.h * s / 2, b: y + r.h * s / 2 });
const cover = (b, p) => Math.max(0, Math.min(b.r, p.r) - Math.max(b.l, p.l)) * Math.max(0, Math.min(b.b, p.b) - Math.max(b.t, p.t)) / ((p.r - p.l) * (p.b - p.t));

test('a stop that is already free keeps her there', () => {
  const r = S.pick({ map, plates: [plate('a', 150, 60)], hero, stop: { x: 150, y: 150 }, target: 'a' });
  assert.deepEqual([r.x, r.y, r.scale], [150, 150, 1]);
});
test('a stop under the plate: she moves to where she covers at most a tenth of it, nearest first, inside the map', () => {
  const plates = [plate('a', 150, 90)], r = S.pick({ map, plates, hero, stop: { x: 150, y: 100 }, target: 'a' });
  assert.ok(r.own <= S.OWN_MAX + 1e-9 && r.other <= S.OTHER_MAX);
  const b = rect(hero, r.x, r.y, r.scale);
  assert.ok(cover(b, plates[0]) <= 0.1 + 1e-9);
  assert.ok(b.l >= 0 && b.t >= 0 && b.r <= map.w && b.b <= map.h);
  assert.ok(Math.hypot(r.x - 150, r.y - 100) < 80, 'stays near the stop');
});
test('she never covers the plate of the next place either', () => {
  const plates = [plate('a', 150, 60), plate('b', 150, 130)], r = S.pick({ map, plates, hero, stop: { x: 150, y: 95 }, target: 'a' });
  const b = rect(hero, r.x, r.y, r.scale);
  assert.ok(cover(b, plates[0]) <= 0.1 + 1e-9 && cover(b, plates[1]) <= 0.1 + 1e-9, JSON.stringify(r));
});
test('when the room is too small for her full size she is drawn smaller (never under 70 %)', () => {
  const tight = { w: 120, h: 90 }, plates = [plate('a', 60, 30)], r = S.pick({ map: tight, plates, hero: { w: 50, h: 70 }, stop: { x: 60, y: 60 }, target: 'a' });
  assert.ok(r.scale < 1 && r.scale >= 0.7, JSON.stringify(r));
  const b = rect({ w: 50, h: 70 }, r.x, r.y, r.scale);
  assert.ok(b.l >= 0 && b.t >= 0 && b.r <= tight.w && b.b <= tight.h);
});
test('with no good place at all she still stands on the least bad one, inside the map', () => {
  const plates = [plate('a', 50, 50), plate('b', 50, 100), plate('c', 50, 150)], r = S.pick({ map: { w: 100, h: 200 }, plates, hero: { w: 60, h: 80 }, stop: { x: 50, y: 100 }, target: 'b' });
  const b = rect({ w: 60, h: 80 }, r.x, r.y, r.scale);
  assert.ok(b.l >= 0 && b.t >= 0 && b.r <= 100 && b.b <= 200);
});
