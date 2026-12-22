'use strict';
// The shipped colour water sort levels. The heavy proof (solving every level again with A* and breadth first search) lives in
// tools/verify-watersort.js; these tests check everything that is cheap and everything the screens will rely on.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../src/minigame/watersort/engine.js');
const S = require('../../src/minigame/watersort/solver.js');
const G = require('../../src/minigame/watersort/generator.js');
const M = require('../../src/minigame/watersort/metrics.js');
const C = require('../../src/minigame/watersort/catalog.js');
const P = require('../../src/minigame/watersort/prng.js');

const ALL = C.levels();

test('four tiers, planned counts, ids unique, order inside a tier follows the index', () => {
  assert.deepEqual(C.TIERS, ['beginner', 'easy', 'normal', 'challenge']);
  assert.equal(new Set(ALL.map((l) => l.id)).size, ALL.length);
  for (const t of C.TIERS) {
    const ls = C.levels(t);
    assert.ok(ls.length > 0);
    ls.forEach((l, i) => { assert.equal(l.tier, t); if (i) assert.ok(l.index > ls[i - 1].index); assert.ok(l.id.startsWith(t + '-')); });
  }
  assert.equal(ALL.length, 57);
});

test('limits: capacity 4, 2 empty bottles, at most 14 colours and 16 bottles; layer counts right; never starts solved', () => {
  for (const l of ALL) {
    assert.equal(l.capacity, 4); assert.equal(l.empty, 2);
    assert.ok(l.colors <= 14 && l.bottles <= 16, l.id);
    assert.equal(l.bottles, l.colors + 2);
    const b = G.parseBoard(l.board);
    assert.equal(b.length, l.bottles);
    const n = {}; b.forEach((x) => { assert.ok(x.length <= 4); x.forEach((c) => { n[c] = (n[c] || 0) + 1; }); });
    assert.equal(Object.keys(n).length, l.colors);
    Object.values(n).forEach((v) => assert.equal(v, 4));
    assert.equal(E.isSolved(b), false, l.id);
    assert.ok(Math.max.apply(null, Object.keys(n).map(Number)) < 14, 'colour numbers fit the palette');
  }
});

test('tier shape: colour and bottle ranges, and the 9-colour / 11-bottle level exists in the challenge tier', () => {
  const range = (t, key) => { const v = C.levels(t).map((l) => l[key]); return [Math.min.apply(null, v), Math.max.apply(null, v)]; };
  assert.deepEqual(range('beginner', 'colors'), [3, 4]);
  assert.deepEqual(range('easy', 'colors'), [4, 6]);
  assert.deepEqual(range('normal', 'colors'), [6, 8]);
  assert.ok(range('challenge', 'colors')[1] === 14);
  assert.ok(C.levels('challenge').some((l) => l.bottles === 11 && l.colors === 9 && l.empty === 2));
  assert.ok(C.levels('challenge').some((l) => l.bottles >= 12 && l.bottles <= 16));
  assert.ok(C.levels('challenge').filter((l) => l.bottles >= 12).length >= 5);
});

test('hash matches the board text; the same board is never in the catalog twice', () => {
  ALL.forEach((l) => { assert.equal(C.hashOk(l), true, l.id); assert.equal(P.fnv1a(l.board), l.hash); });
  assert.equal(new Set(ALL.map((l) => l.hash)).size, ALL.length);
});

test('every level is rebuilt exactly from its seed, method and generator version; scramble levels replay their trace', () => {
  for (const l of ALL) {
    assert.equal(l.generatorVersion, P.GENERATOR_VERSION);
    const p = { colorCount: l.colors, bottleCount: l.bottles, capacity: l.capacity };
    const g = l.method === 'scramble' ? G.generate(l.seed, Object.assign({ scrambleSteps: l.scrambleSteps, minGain: l.minGain }, p), 300) : G.randomDeal(l.seed, p, 300);
    assert.ok(g, l.id);
    assert.equal(g.text, l.board, l.id);
    if (l.method === 'scramble') assert.equal(G.replayTrace(g.board, l.capacity, g.trace), true, l.id + ' reverse trace');
  }
});

test('every stored solution replays pour by pour on the real engine, ends solved, and has the recorded length', () => {
  for (const l of ALL) {
    let cur = G.parseBoard(l.board);
    for (const [f, t, a] of l.solution) {
      const m = E.findMove(cur, l.capacity, f, t);
      assert.ok(m && m.amount === a, l.id + ' pour ' + f + '>' + t);
      cur = E.applyMove(cur, m);
    }
    assert.equal(E.isSolved(cur), true, l.id);
    if (l.optimalMoves !== null) assert.equal(l.solution.length, l.optimalMoves, l.id);
    else assert.equal(l.solution.length, l.referenceMoves, l.id);
  }
});

test('fewest pours: re-solved exactly with A* for every level and equal to the catalog (the offline tool also uses breadth first search)', () => {
  for (const l of ALL) {
    if (l.optimalMoves === null) continue;
    const r = S.astar(G.parseBoard(l.board), l.capacity, { maxStates: 5000000, maxMs: 120000 });
    assert.equal(r.status, 'optimal', l.id); assert.equal(r.moves, l.optimalMoves, l.id);
  }
});

test('breadth first search agrees with the catalog on every level it can finish quickly', () => {
  let agreed = 0;
  for (const l of ALL.filter((x) => x.colors <= 8)) {
    const r = S.bfs(G.parseBoard(l.board), l.capacity, { maxStates: 300000, maxMs: 8000 });
    if (r.status !== 'optimal') continue;
    assert.equal(r.moves, l.optimalMoves, l.id); agreed++;
  }
  assert.ok(agreed >= 10, 'agreed on ' + agreed);
});

test('best count is shown only for levels with an exact proof; a level marked without one has no optimalMoves number', () => {
  ALL.forEach((l) => {
    assert.equal(C.showsBest(l.id), l.optimalMoves !== null);
    if (l.optimalMoves === null) assert.equal(typeof l.referenceMoves, 'number');
    else assert.equal(l.referenceMoves, null);
  });
});

test('dead-end rates and difficulty score are recomputed from the board and the recorded fields', () => {
  for (const l of ALL) {
    const d = M.deadEndStats(G.parseBoard(l.board), l.capacity, l.seed);
    assert.equal(d.deadEndWalkRate, l.deadEndWalkRate, l.id); assert.equal(d.deadEndStateRate, l.deadEndStateRate, l.id);
    assert.equal(M.difficultyScore(l), l.difficultyScore, l.id);
  }
});

test('levels outside their tier target are exactly those marked belowTarget / aboveTarget (and the reason is in the report)', () => {
  for (const l of ALL) {
    const below = l.optimalMoves < l.targetRange[0], above = l.optimalMoves > l.targetRange[1];
    assert.equal(l.belowTarget === true, below, l.id);
    assert.equal(l.aboveTarget === true, above, l.id);
  }
});
test('catalog version 2 = one-layer pours: the five levels one pour above their range are listed, none is below, ranges are the version 1 ranges', () => {
  assert.equal(C.catalogVersion, 2);
  assert.deepEqual(ALL.filter((l) => l.aboveTarget).map((l) => l.id + '=' + l.optimalMoves), ['beginner-08=11', 'beginner-10=11', 'beginner-11=11', 'easy-14=21', 'easy-15=21']);
  assert.equal(ALL.filter((l) => l.belowTarget).length, 0);
  const ranges = { beginner: [4, 10], easy: [8, 20], normal: [18, 38], challenge: [35, 120] };
  ALL.forEach((l) => assert.deepEqual(l.targetRange, ranges[l.tier], l.id));
  ALL.forEach((l) => l.solution.forEach((m) => assert.equal(m[2], 1, l.id + ' every stored pour moves one layer')));
});

test('unlock: the first level of each tier is open; the others open only after the one before in the same tier', () => {
  const none = new Set();
  for (const t of C.TIERS) {
    const ls = C.levels(t);
    assert.equal(C.isUnlocked(ls[0].id, none), true);
    assert.equal(C.isUnlocked(ls[1].id, none), false);
    assert.equal(C.isUnlocked(ls[1].id, new Set([ls[0].id])), true);
    assert.equal(C.isUnlocked(ls[2].id, new Set([ls[0].id])), false, 'skipping one does not open the next');
    assert.equal(C.nextToPlay(t, none), ls[0].id);
    assert.equal(C.nextToPlay(t, new Set([ls[0].id, ls[1].id])), ls[2].id);
    assert.equal(C.nextToPlay(t, new Set(ls.map((x) => x.id))), null);
  }
});
test('unlock: a finished level of another tier never opens a level', () => {
  const beginner = new Set(C.levels('beginner').map((l) => l.id));
  const ch = C.levels('challenge');
  assert.equal(C.isUnlocked(ch[1].id, beginner), false);
  assert.equal(C.nextToPlay('challenge', beginner), ch[0].id);
  assert.equal(C.isUnlocked('nope', beginner), false);
});
test('unlock accepts a set, a plain object or a function', () => {
  const l = C.levels('easy');
  assert.equal(C.isUnlocked(l[1].id, { [l[0].id]: true }), true);
  assert.equal(C.isUnlocked(l[1].id, (id) => id === l[0].id), true);
  assert.equal(C.isUnlocked(l[1].id, {}), false);
});

test('toLevel gives the engine its input, and the engine starts on the same board every time', () => {
  const l = ALL[0];
  const a = E.start(C.toLevel(l.id)), b = E.start(C.toLevel(l.id));
  assert.deepEqual(a.bottles, b.bottles); assert.equal(a.moves, 0); assert.equal(a.levelId, l.id);
  a.bottles[0].push(99);
  assert.deepEqual(E.start(C.toLevel(l.id)).bottles, G.parseBoard(l.board), 'changing a started game never changes the catalog');
  assert.equal(C.toLevel('nope'), null);
});

test('knownLevel is what the progress store needs', () => {
  assert.equal(C.knownLevel('watersort', ALL[0].id), true);
  assert.equal(C.knownLevel('watersort', 'x'), false);
  assert.equal(C.knownLevel('other', ALL[0].id), false);
});

test('playing the stored solution through the engine, tap by tap, completes the level (the engine decides the win)', () => {
  for (const l of ALL.filter((x, i) => i % 5 === 0)) {
    let s = E.start(C.toLevel(l.id));
    // the source stays picked up after a pour: tap the source only when it is not the picked one, and put another picked one down first (a child's taps)
    for (const [f, t] of l.solution) { assert.equal(s.status, 'playing'); if (s.selected !== f) { if (s.selected !== null) s = E.tap(s, s.selected); s = E.tap(s, f); } s = E.tap(s, t); assert.equal(s.event.type, 'poured'); }
    assert.equal(s.status, 'complete'); assert.equal(s.moves, l.solution.length);
  }
});

test('a level without an exact proof shows no best count (made-up catalog data)', () => {
  const mk = (id, index, moves) => ({ id, tier: 'beginner', index, method: 'random-deal', seed: 1, capacity: 4, board: 'ab|ba||', hash: 'x', optimalMoves: moves, referenceMoves: moves === null ? 7 : null, solution: [] });
  const c = C.make({ catalogVersion: 1, generatorVersion: 1, levels: [mk('beginner-01', 1, 5), mk('beginner-02', 2, null)] });
  assert.equal(c.showsBest('beginner-01'), true);
  assert.equal(c.showsBest('beginner-02'), false);
  assert.equal(c.showsBest('nope'), false);
  assert.equal(c.isUnlocked('beginner-02', new Set(['beginner-01'])), true);
});
