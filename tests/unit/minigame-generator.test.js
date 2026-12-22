'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../src/minigame/watersort/engine.js');
const S = require('../../src/minigame/watersort/solver.js');
const G = require('../../src/minigame/watersort/generator.js');

const GOLDEN_42 = 'dad|ccca|cdbe|e|be|aa|dbeb';
const P = { colorCount: 5, bottleCount: 7, capacity: 4, scrambleSteps: 12 };

test('same seed and parameters give the same board, hash and trace; another seed gives another board', () => {
  const a = G.generate(42, P), b = G.generate(42, P), c = G.generate(43, P);
  assert.ok(a && b && c);
  assert.equal(a.text, b.text); assert.equal(a.hash, b.hash);
  assert.deepEqual(a.trace, b.trace);
  assert.notEqual(a.text, c.text);
});

test('pinned: seed 42 with these parameters is this exact board (a change here means old levels would change)', () => {
  const a = G.generate(42, P);
  assert.equal(a.text.split('|').length, 7);
  assert.equal(a.hash, require('../../src/minigame/watersort/prng.js').fnv1a(a.text));
  // golden value, written down from the first accepted run
  assert.equal(a.text, GOLDEN_42);
});

test('every generated board: right layer counts, no bottle over capacity, not already solved, trace replays to solved on the real engine', () => {
  let n = 0;
  for (let seed = 1; seed <= 60; seed++) {
    for (const p of [P, { colorCount: 3, bottleCount: 5, capacity: 4, scrambleSteps: 8 }, { colorCount: 9, bottleCount: 11, capacity: 4, scrambleSteps: 18, minGain: 0 }]) {
      const g = G.generate(seed, p);
      if (!g) continue;
      n++;
      const count = {};
      g.board.forEach((b) => { assert.ok(b.length <= p.capacity); b.forEach((c) => { count[c] = (count[c] || 0) + 1; }); });
      assert.equal(Object.keys(count).length, p.colorCount);
      Object.keys(count).forEach((c) => assert.equal(count[c], p.capacity));
      assert.equal(g.board.length, p.bottleCount);
      assert.equal(E.isSolved(g.board), false);
      assert.equal(G.replayTrace(g.board, p.capacity, g.trace), true);
      assert.equal(g.trace.length, p.scrambleSteps);
    }
  }
  assert.ok(n > 150, 'generated ' + n);
});

test('the solver confirms every generated board is solvable and needs no more one-layer pours than the trace has layers', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = G.generate(seed * 31, P);
    const r = S.astar(g.board, 4, { maxStates: 500000 });
    assert.equal(r.status, 'optimal');
    const layers = g.trace.reduce((n, m) => n + m.amount, 0);
    assert.ok(r.moves <= layers, 'fewest ' + r.moves + ' <= trace layers ' + layers);
  }
});

test('replayTrace refuses a trace that is changed, cut short, or out of order', () => {
  const g = G.generate(7, P);
  assert.equal(G.replayTrace(g.board, 4, g.trace.slice(0, -1)), false, 'cut short');
  const bent = g.trace.map((m) => Object.assign({}, m)); bent[0].amount += 1;
  assert.equal(G.replayTrace(g.board, 4, bent), false, 'wrong amount');
  const swapped = g.trace.slice(); const t = swapped[0]; swapped[0] = swapped[1]; swapped[1] = t;
  assert.equal(G.replayTrace(g.board, 4, swapped), false, 'out of order');
});

test('no step undoes the one before, and no board repeats along the way', () => {
  const g = G.generate(11, P);
  let cur = E.copyBoard(g.board);
  const seen = new Set([S.key(S.toStrings(cur))]);
  g.trace.forEach((m) => {
    for (let k = 0; k < m.amount; k++) cur = E.applyMove(cur, E.findMove(cur, 4, m.from, m.to));   // an entry of n layers is n one-layer pours
    const key = S.key(S.toStrings(cur)); assert.equal(seen.has(key), false); seen.add(key);
  });
});

test('an impossible request gives null, not a broken board', () => {
  assert.equal(G.generate(1, { colorCount: 3, bottleCount: 5, capacity: 4, scrambleSteps: 200 }, 3), null);
});

test('random deal: same seed same board; right layer counts; no bottle already finished; has no trace', () => {
  const p = { colorCount: 8, bottleCount: 10, capacity: 4 };
  for (let seed = 1; seed <= 40; seed++) {
    const a = G.randomDeal(seed, p), b = G.randomDeal(seed, p);
    assert.equal(a.text, b.text); assert.equal(a.hash, b.hash); assert.equal(a.trace, null);
    const n = {}; a.board.forEach((x) => { assert.ok(x.length <= 4); x.forEach((c) => { n[c] = (n[c] || 0) + 1; }); });
    assert.equal(Object.keys(n).length, 8); Object.values(n).forEach((v) => assert.equal(v, 4));
    assert.equal(a.board.length, 10);
    assert.equal(a.board.some((x) => x.length === 4 && x.every((c) => c === x[0])), false);
    assert.equal(E.isSolved(a.board), false);
  }
  assert.notEqual(G.randomDeal(1, p).text, G.randomDeal(2, p).text);
});
test('random deal: golden board pinned', () => {
  assert.equal(G.randomDeal(5, { colorCount: 8, bottleCount: 10, capacity: 4 }).text, 'ehgh|hcad|gebf||chda|abga|fdeg|ebff||ccbd');
});
test('random deal skips a deal that starts with a finished bottle (small boards where it is common)', () => {
  let skipped = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const g = G.randomDeal(seed, { colorCount: 2, bottleCount: 4, capacity: 2 });
    assert.ok(g);
    assert.equal(g.board.some((x) => x.length === 2 && x[0] === x[1]), false);
    if (g.branch > 0) skipped++;
  }
  assert.ok(skipped > 20, 'skipped ' + skipped);
});
