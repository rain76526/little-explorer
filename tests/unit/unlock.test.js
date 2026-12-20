'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../../src/domain/unlock.js');
const T = require('../../src/domain/tasks.js');

const lv = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { bestStars: v, coinsEarned: 0 }]));
const F = 'math.count.fruit';

test('level 1 of every task is open on a fresh save; the others are closed', () => {
  T.DEFINITIONS.forEach((d) => {
    assert.deepEqual(T.levelIdsOf(d.id).map((id) => U.isUnlocked({}, id)), [true, false, false, false], d.id);
  });
});

test('winning a level (1 star is enough) opens the next one only', () => {
  const l = lv({ [F + '.L1']: 1 });
  assert.deepEqual([1, 2, 3, 4].map((n) => U.isUnlocked(l, F + '.L' + n)), [true, true, false, false]);
  const l2 = lv({ [F + '.L1']: 3, [F + '.L2']: 2 });
  assert.deepEqual([1, 2, 3, 4].map((n) => U.isUnlocked(l2, F + '.L' + n)), [true, true, true, false]);
});

test('tasks are independent: progress in one never opens another', () => {
  const l = lv({ [F + '.L1']: 3, [F + '.L2']: 3, [F + '.L3']: 3 });
  assert.equal(U.isUnlocked(l, 'logic.pattern.abab.L2'), false);
  assert.equal(U.isUnlocked(l, F + '.L4'), true);
});

test('a zero or damaged entry does not open anything; unknown ids are never open', () => {
  assert.equal(U.isUnlocked(lv({ [F + '.L1']: 0 }), F + '.L2'), false);
  assert.equal(U.isUnlocked({ [F + '.L1']: { bestStars: 'x' } }, F + '.L2'), false);
  assert.equal(U.isUnlocked({ [F + '.L1']: null }, F + '.L2'), false);
  assert.equal(U.isUnlocked({}, 'nope.L1'), false);
  assert.equal(U.isUnlocked({}, F + '.L5'), false);
  assert.equal(U.isUnlocked(undefined, F + '.L1'), true);
  assert.equal(U.isUnlocked(JSON.parse('{"__proto__":{"bestStars":3}}'), F + '.L2'), false);
});

test('a later win does not need the earlier ones in the save (a level won stays open on its own)', () => {
  assert.equal(U.isUnlocked(lv({ [F + '.L3']: 3 }), F + '.L3'), false, 'L3 itself still needs L2');
  assert.equal(U.isUnlocked(lv({ [F + '.L2']: 1 }), F + '.L3'), true);
});

test('taskProgress lists four levels with stars, coins and the unlock flag', () => {
  const l = { [F + '.L1']: { bestStars: 2, coinsEarned: 3 } };
  const p = U.taskProgress(l, F);
  assert.deepEqual(p.map((x) => [x.order, x.bestStars, x.coinsEarned, x.unlocked]), [[1, 2, 3, true], [2, 0, 0, true], [3, 0, 0, false], [4, 0, 0, false]]);
  assert.equal(p[0].levelId, F + '.L1');
  assert.deepEqual(U.taskProgress({}, 'nope'), []);
});
