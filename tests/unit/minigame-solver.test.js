'use strict';
// The solver must use the game's rules, never overestimate, and agree with plain breadth-first search.
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../../src/minigame/watersort/engine.js');
const S = require('../../src/minigame/watersort/solver.js');
const P = require('../../src/minigame/watersort/prng.js');

function randomDeal(rng, colors, bottles, cap) {
  const layers = [];
  for (let c = 0; c < colors; c++) for (let k = 0; k < cap; k++) layers.push(c);
  const sh = P.shuffled(rng, layers);
  const b = [];
  for (let i = 0; i < bottles; i++) b.push([]);
  // fill the first (bottles - 2) bottles fully; the last two stay empty
  let at = 0;
  for (let i = 0; i < bottles - 2 && at < sh.length; i++) for (let k = 0; k < cap && at < sh.length; k++) b[i].push(sh[at++]);
  return b;
}
function replay(board, cap, moves) {
  let cur = E.copyBoard(board);
  for (const m of moves) {
    const legal = E.findMove(cur, cap, m.from, m.to);
    assert.ok(legal && legal.amount === m.amount, 'every step of the trace is a legal pour');
    cur = E.applyMove(cur, legal);
  }
  return E.isSolved(cur);
}

test('canonical key ignores bottle order; strings and boards convert both ways', () => {
  const a = [[0, 1], [1, 0], []], b = [[1, 0], [], [0, 1]];
  assert.equal(S.key(S.toStrings(a)), S.key(S.toStrings(b)));
  assert.deepEqual(S.fromStrings(S.toStrings(a)), a);
});

test('the search successors are the engine pours (minus the pour that only swaps two bottles)', () => {
  const rng = P.create(5);
  for (let t = 0; t < 200; t++) {
    const board = randomDeal(rng, 4, 6, 4);
    const eng = new Set(E.legalMoves(board, 4).filter((m) => !(board[m.to].length === 0 && m.amount === board[m.from].length)).map((m) => S.key(S.toStrings(E.applyMove(board, m)))));
    const sol = new Set(S.successors(S.toStrings(board), 4).map(S.key));
    assert.deepEqual([...sol].sort(), [...eng].sort());
  }
});

// the whole reachable space of a small game, to compare the heuristic with the true distance to the finished board
function wholeSpace(board, cap) {
  const start = S.canon(S.toStrings(board));
  const ids = new Map([[start.join('|'), 0]]), list = [start], edges = [];
  for (let i = 0; i < list.length; i++) {
    for (const n of S.successors(list[i], cap)) {
      const c = S.canon(n), k = c.join('|');
      if (!ids.has(k)) { ids.set(k, list.length); list.push(c); }
      edges.push([i, ids.get(k)]);
    }
  }
  return { list, edges };
}
function trueDistances(space, cap) {
  const n = space.list.length, rev = Array.from({ length: n }, () => []);
  space.edges.forEach(([a, b]) => rev[b].push(a));
  const dist = new Array(n).fill(-1), q = [];
  space.list.forEach((st, i) => { if (S.solvedStrings(st)) { dist[i] = 0; q.push(i); } });
  for (let h = 0; h < q.length; h++) for (const p of rev[q[h]]) if (dist[p] < 0) { dist[p] = dist[q[h]] + 1; q.push(p); }
  return dist;
}

test('heuristic never overestimates and is consistent: checked on every state of two whole small games', () => {
  for (const [colors, bottles, cap, seed] of [[3, 5, 4, 2], [4, 6, 3, 3], [4, 6, 4, 4]]) {
    const board = randomDeal(P.create(seed), colors, bottles, cap);
    const space = wholeSpace(board, cap);
    assert.ok(space.list.length > 30, 'a real space to check: ' + space.list.length);
    const dist = trueDistances(space, cap);
    const col = S.colourCount(space.list[0]);
    let checked = 0;
    space.list.forEach((st, i) => {
      if (dist[i] >= 0) { assert.ok(S.heuristic(st, col) <= dist[i], 'h <= true distance'); checked++; }
    });
    space.edges.forEach(([a, b]) => assert.ok(S.heuristic(space.list[a], col) <= 1 + S.heuristic(space.list[b], col), 'consistent'));
    assert.ok(checked > 25);
  }
});

test('A* and breadth first search find the same fewest pours, on solvable and unsolvable deals', () => {
  const rng = P.create(99);
  let solved = 0, stuck = 0;
  for (let t = 0; t < 250; t++) {
    const colors = 3 + (t % 3), board = randomDeal(rng, colors, colors + 2, 4);
    const b = S.bfs(board, 4, { maxStates: 400000 }), a = S.astar(board, 4, { maxStates: 400000 });
    assert.equal(a.status, b.status, 'same verdict');
    if (b.status === 'optimal') {
      solved++;
      assert.equal(a.moves, b.moves, 'same fewest pours');
      const moves = S.traceOnBoard(board, 4, a.keys, E);
      assert.equal(moves.length, a.moves);
      assert.equal(replay(board, 4, moves), true);
    } else if (b.status === 'unsolvable') stuck++;
  }
  assert.ok(solved > 100);
});

test('a board with no way out is reported unsolvable, not guessed', () => {
  const board = [[0, 1, 0, 1], [1, 0, 1, 0]];
  assert.equal(S.bfs(board, 4).status, 'unsolvable');
  assert.equal(S.astar(board, 4).status, 'unsolvable');
});

test('weighted A* gives a valid solution that is never shorter than the best and is not called optimal', () => {
  const rng = P.create(7);
  for (let t = 0; t < 40; t++) {
    const board = randomDeal(rng, 5, 7, 4);
    const best = S.astar(board, 4, { maxStates: 500000 });
    const w = S.astar(board, 4, { maxStates: 500000, weight: 3 });
    if (best.status !== 'optimal') continue;
    assert.equal(w.status, 'solved');
    assert.ok(w.moves >= best.moves);
    assert.equal(replay(board, 4, S.traceOnBoard(board, 4, w.keys, E)), true);
  }
});

test('limits are honoured and reported as cap or timeout, never as an answer', () => {
  const board = randomDeal(P.create(3), 8, 10, 4);
  const c = S.bfs(board, 4, { maxStates: 500 });
  assert.equal(c.status, 'cap');
  const c2 = S.astar(board, 4, { maxStates: 300, weight: 1 });
  assert.ok(['cap', 'optimal', 'unsolvable'].includes(c2.status));
  if (c2.status === 'cap') assert.equal(c2.moves, undefined);
  const t = S.bfs(randomDeal(P.create(4), 10, 12, 4), 4, { maxStates: 1e9, maxMs: 30 });
  assert.ok(['timeout', 'cap', 'optimal', 'unsolvable'].includes(t.status));
});

test('already solved: zero pours', () => {
  assert.equal(S.bfs([[0, 0, 0, 0], [1, 1, 1, 1], [], []], 4).moves, 0);
  assert.equal(S.astar([[0, 0, 0, 0], [1, 1, 1, 1], [], []], 4).moves, 0);
});

test('the search pours equal the engine pours on boards in the middle of a game too (one-layer pours, part-filled bottles)', () => {
  const rng = P.create(2024);
  let partial = 0;
  for (let t = 0; t < 300; t++) {
    let board = randomDeal(rng, 4, 6, 4);
    const walk = 1 + P.int(rng, 25);
    for (let s = 0; s < walk; s++) { const legal = E.legalMoves(board, 4); if (!legal.length) break; board = E.applyMove(board, legal[P.int(rng, legal.length)]); }
    E.legalMoves(board, 4).forEach((m) => { if (m.amount < E.topRun(board[m.from])) partial++; });
    const eng = new Set(E.legalMoves(board, 4).filter((m) => !(board[m.to].length === 0 && m.amount === board[m.from].length)).map((m) => S.key(S.toStrings(E.applyMove(board, m)))));
    const sol = new Set(S.successors(S.toStrings(board), 4).map(S.key));
    assert.deepEqual([...sol].sort(), [...eng].sort());
  }
  assert.ok(partial > 20, 'the test really met partial pours: ' + partial);
});

test('one layer per pour: moving a run of three layers takes three pours (the old rule needed one)', () => {
  const r = S.astar([[0, 1, 1, 1], [0, 0, 0], []], 4);
  assert.equal(r.status, 'optimal'); assert.equal(r.moves, 4);
  const b = S.bfs([[0, 1, 1, 1], [0, 0, 0], []], 4);
  assert.equal(b.status, 'optimal'); assert.equal(b.moves, 4);
  const moves = S.traceOnBoard([[0, 1, 1, 1], [0, 0, 0], []], 4, r.keys, E);
  assert.equal(moves.length, 4); moves.forEach((m) => assert.equal(m.amount, 1));
});
