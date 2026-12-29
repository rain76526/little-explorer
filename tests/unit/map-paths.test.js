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

// ---- the places of the main story (not on the map yet): every combination of what may be added, the map of today unchanged ----
const COMBOS = [[], ['garden'], ['storyMoved'], ['storyMoved', 'farm'], ['storyMoved', 'farm', 'cloudhouse'], ['garden', 'storyMoved', 'farm', 'cloudhouse'], ['sea'], ['garden', 'sea'], ['storyMoved', 'farm', 'sea', 'cloudhouse'], ['garden', 'storyMoved', 'farm', 'sea', 'cloudhouse']];
const START = { x: 50, y: 80 };

test('map of today: nothing active (or unknown names) gives exactly the old nodes, edges, places, stops and routes', () => {
  assert.deepEqual(MP.layout([]).PLACES, ['logic', 'games', 'story', 'math', 'home']);
  assert.equal(MP.layout(), MP.layout([]));
  assert.equal(MP.layout(['nope']), MP.layout([]));
  assert.equal(MP.stop('sea'), null); assert.equal(MP.stop('garden'), null); assert.equal(MP.stop('farm'), null); assert.equal(MP.stop('cloudhouse'), null);
  assert.equal(MP.route(START, 'garden'), null);
  assert.deepEqual(MP.stop('story'), { x: 80, y: 27 });
  assert.deepEqual(MP.BUILDINGS.story, { x: 73, y: 22, hw: 6, hh: 9 });
  // pinned (taken from the version before the main story was added): the way to the story house and to the forest from the village start
  assert.deepEqual(MP.route(START, 'story').map((p) => [p.x, p.y]), [[46.5, 85], [45.5, 77], [47, 71], [57, 62], [58, 53], [60.5, 49.5], [69, 45.5], [77, 38], [79, 32], [80, 27]]);
  assert.deepEqual(MP.route(START, 'logic').pop(), { x: 22, y: 32.5 });
  // a nearest road point can never be a node of a place that is not there
  for (let x = 4; x <= 96; x += 4) for (let y = 4; y <= 96; y += 4) assert.ok(!/^(m1|m1b|m2|m3|c1|c2|c3)$/.test(MP.nearest({ x, y })), x + ',' + y);
});

for (const active of COMBOS) {
  const L = MP.layout(active), tag = '[' + active.join('+') + '] ';
  test(tag + 'nodes on the map, edges join known nodes, every place has a stop outside its building and a road to it', () => {
    Object.keys(L.NODES).forEach((k) => { const [x, y] = L.NODES[k]; assert.ok(x >= 4 && x <= 96 && y >= 4 && y <= 96, k); });
    L.EDGES.forEach(([a, b]) => assert.ok(L.NODES[a] && L.NODES[b], a + '-' + b));
    L.PLACES.forEach((id) => {
      const s = MP.stop(id, active);
      assert.ok(s, id); assert.ok(L.BUILDINGS[id], id);
      assert.ok(L.EDGES.some((e) => e.includes('stop_' + id)), id);
      assert.ok(!inside(s, L.BUILDINGS[id]), id + ' stop inside its building');
    });
  });
  test(tag + 'every place reaches every other and the village start reaches each, ending at the stop', () => {
    L.PLACES.forEach((a) => L.PLACES.forEach((b) => {
      const r = MP.route(MP.stop(a, active), b, active);
      assert.ok(r && r.length >= 1, a + '->' + b);
      assert.deepEqual(r[r.length - 1], MP.stop(b, active));
    }));
    L.PLACES.forEach((b) => assert.deepEqual(MP.route(START, b, active).pop(), MP.stop(b, active)));
  });
  test(tag + 'no road walked to a place passes through the building of another place, and no two buildings overlap', () => {
    const lap = (p, q) => Math.abs(p.x - q.x) < p.hw + q.hw && Math.abs(p.y - q.y) < p.hh + q.hh;
    L.PLACES.forEach((a) => L.PLACES.filter((o) => o > a).forEach((o) => assert.ok(!lap(L.BUILDINGS[a], L.BUILDINGS[o]), a + ' overlaps ' + o)));
    const starts = L.PLACES.map((a) => MP.stop(a, active)).concat([START]);
    starts.forEach((from, fi) => L.PLACES.forEach((b) => {
      const pts = [from].concat(MP.route(from, b, active));
      L.PLACES.filter((o) => o !== b && !(fi < L.PLACES.length && L.PLACES[fi] === o)).forEach((o) => {
        for (let i = 1; i < pts.length; i++) assert.ok(!crosses(pts[i - 1], pts[i], L.BUILDINGS[o]), fi + '->' + b + ' enters ' + o + ' at segment ' + i);
      });
    }));
  });
}
test('pieces that need another bring it: farm brings the moved story house, the cloud house brings the farm', () => {
  assert.equal(MP.layout(['farm']), MP.layout(['storyMoved', 'farm']));
  assert.equal(MP.layout(['cloudhouse']), MP.layout(['storyMoved', 'farm', 'cloudhouse']));
  assert.deepEqual(MP.stop('story', ['storyMoved']), { x: 71.5, y: 48.8 });
  assert.deepEqual(MP.layout(['cloudhouse']).BUILDINGS.story, { x: 72, y: 41, hw: 5.5, hh: 6.5 });
});

test('setActive: the pieces used when a caller names none; with none (or after clearing) the map of today', () => {
  MP.setActive(['garden']);
  try {
    assert.ok(MP.stop('garden'), 'the garden stop exists once it is active');
    assert.ok(MP.route(MP.stop('math'), 'garden'));
    assert.equal(MP.stop('garden', []), null, 'a caller that names the pieces (none) overrides it');
  } finally { MP.setActive([]); }
  assert.equal(MP.stop('garden'), null);
  MP.setActive('nonsense'); assert.equal(MP.stop('garden'), null);
});
