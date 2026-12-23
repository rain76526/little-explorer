'use strict';
// The village roads (src/content/map-paths.js): every place can be reached from every other, roads join the places they should,
// and no road walked to a place passes through the building of another place.
const test = require('node:test');
const assert = require('node:assert/strict');
const MP = require('../../src/content/map-paths.js');

const names = Object.keys(MP.NODES);
const inside = (p, b) => Math.abs(p.x - b.x) < b.hw && Math.abs(p.y - b.y) < b.hh;
// does the segment a-b enter the rectangle (sampled finely; segments are short)
function crosses(a, b, bd) {
  for (let i = 0; i <= 200; i++) { const t = i / 200; if (inside({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, bd)) return true; }
  return false;
}

test('every node is on the map (4..96 percent) and every edge names two known nodes', () => {
  names.forEach((k) => { const [x, y] = MP.NODES[k]; assert.ok(x >= 4 && x <= 96 && y >= 4 && y <= 96, k); });
  MP.EDGES.forEach(([a, b]) => { assert.ok(MP.NODES[a] && MP.NODES[b], a + '-' + b); assert.notEqual(a, b); });
});
test('every place has a stop, and each stop is a node that has a road to it', () => {
  MP.PLACES.forEach((id) => {
    assert.ok(MP.stop(id), id);
    assert.ok(MP.EDGES.some((e) => e.includes('stop_' + id)), id);
    assert.ok(MP.BUILDINGS[id], id);
  });
  assert.equal(MP.stop('nope'), null);
  assert.equal(MP.route({ x: 50, y: 80 }, 'nope'), null);
});
test('the stop is beside the building, not inside it', () => {
  MP.PLACES.forEach((id) => assert.ok(!inside(MP.stop(id), MP.BUILDINGS[id]), id));
});
test('all roads are one network: from every place to every other place there is a route ending at the stop', () => {
  MP.PLACES.forEach((a) => MP.PLACES.forEach((b) => {
    const r = MP.route(MP.stop(a), b);
    assert.ok(r && r.length >= 1, a + '->' + b);
    assert.deepEqual(r[r.length - 1], MP.stop(b));
  }));
});
test('from the village start (50,80) every place is reachable', () => {
  MP.PLACES.forEach((b) => assert.deepEqual(MP.route({ x: 50, y: 80 }, b).pop(), MP.stop(b)));
});
test('no route between any two places passes through the building of a third place (all 5x4 pairs, every segment)', () => {
  MP.PLACES.forEach((a) => MP.PLACES.filter((b) => b !== a).forEach((b) => {
    const pts = [MP.stop(a)].concat(MP.route(MP.stop(a), b));
    MP.PLACES.filter((o) => o !== a && o !== b).forEach((o) => {
      for (let i = 1; i < pts.length; i++) assert.ok(!crosses(pts[i - 1], pts[i], MP.BUILDINGS[o]), a + '->' + b + ' enters ' + o + ' at segment ' + i);
    });
  }));
});
test('from the village start no route to a place passes through another place', () => {
  MP.PLACES.forEach((b) => {
    const pts = [{ x: 50, y: 80 }].concat(MP.route({ x: 50, y: 80 }, b));
    MP.PLACES.filter((o) => o !== b).forEach((o) => { for (let i = 1; i < pts.length; i++) assert.ok(!crosses(pts[i - 1], pts[i], MP.BUILDINGS[o]), 'start->' + b + ' enters ' + o); });
  });
});
test('the shortest road is chosen (never longer than going through the hub), and a point already on a node starts there', () => {
  const len = (pts) => pts.reduce((s, p, i) => i ? s + MP.dist([pts[i - 1].x, pts[i - 1].y], [p.x, p.y]) : 0, 0);
  const r = MP.route(MP.stop('math'), 'home');
  assert.ok(len([MP.stop('math')].concat(r)) < 80);
  assert.equal(MP.route(MP.stop('logic'), 'logic').length, 1); // already there: only the stop itself
});
test('the first point of a route is the nearest road point to where she stands', () => {
  const r = MP.route({ x: 47, y: 84 }, 'logic');
  assert.deepEqual(r[0], { x: MP.NODES.bridge[0], y: MP.NODES.bridge[1] });
});
