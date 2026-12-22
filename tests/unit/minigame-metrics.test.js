'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../src/minigame/watersort/metrics.js');

test('dead-end sampling: the rule is 200 walks of up to 40 pours', () => { assert.equal(M.WALKS, 200); assert.equal(M.STEPS, 40); });

test('a board where nothing can move is stuck in every walk; a board with an easy way out never is', () => {
  const stuck = M.deadEndStats([[0, 1, 0, 1], [1, 0, 1, 0]], 4, 1);
  assert.equal(stuck.deadEndWalkRate, 1);
  const free = M.deadEndStats([[0, 0, 0, 1], [1, 1, 1, 0], [], []], 4, 1);
  assert.equal(free.deadEndWalkRate, 0);
});
test('same seed, same numbers; counts only boards with no legal pour', () => {
  const b = [[0, 1, 2, 0], [1, 2, 0, 1], [2, 0, 1, 2], [], []];
  assert.deepEqual(M.deadEndStats(b, 4, 9), M.deadEndStats(b, 4, 9));
  const s = M.deadEndStats(b, 4, 9);
  assert.ok(s.deadEndWalkRate >= 0 && s.deadEndWalkRate <= 1 && s.deadEndStateRate <= s.deadEndWalkRate);
});
test('a solved board is never counted as stuck', () => {
  assert.equal(M.deadEndStats([[0, 0, 0, 0], [1, 1, 1, 1]], 4, 1).deadEndWalkRate, 0);
});
test('difficultyScore uses only recorded fields and grows with each', () => {
  const base = { optimalMoves: 10, referenceMoves: null, colors: 5, bottles: 7, deadEndWalkRate: 0.1, statesExpanded: 100 };
  const s = M.difficultyScore(base);
  assert.equal(s, M.difficultyScore(Object.assign({}, base)));
  assert.ok(M.difficultyScore(Object.assign({}, base, { optimalMoves: 20 })) > s);
  assert.ok(M.difficultyScore(Object.assign({}, base, { colors: 6 })) > s);
  assert.ok(M.difficultyScore(Object.assign({}, base, { bottles: 8 })) > s);
  assert.ok(M.difficultyScore(Object.assign({}, base, { deadEndWalkRate: 0.5 })) > s);
  assert.ok(M.difficultyScore(Object.assign({}, base, { statesExpanded: 10000 })) > s);
  assert.equal(M.difficultyScore({ optimalMoves: null, referenceMoves: 10, colors: 5, bottles: 7, deadEndWalkRate: 0.1, statesExpanded: 100 }), s);
});
