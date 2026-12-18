'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { settleWin } = require('../../src/domain/rewards.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-18T00:00:00.000Z';
const v2 = (o) => Object.assign({ schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null }, o);
const inst = (taskId, n) => {
  const d = T.getDefinition(taskId);
  return { instanceId: taskId + '@t-' + (n || 1) + '-aaaaaa', taskId: taskId, area: d.area, params: {} };
};
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };

test('first win: +5 coins, +1 star, record with ids, firstRewards gets the task', () => {
  const r = settleWin(v2(), inst('math.count.fruit'), 0, D);
  assert.equal(r.settled, true);
  assert.equal(r.firstReward, true);
  assert.equal(r.reason, null);
  assert.equal(r.state.coins, 5);
  assert.equal(r.state.stars, 1);
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit']);
  assert.deepEqual(r.state.records, [{ area: 'math', taskId: 'math.count.fruit', instanceId: 'math.count.fruit@t-1-aaaaaa', attempts: 1, date: D }]);
});

test('replay of the same task (new instance): still +5/+1 this step, firstRewards unchanged, 2 records', () => {
  let s = settleWin(v2(), inst('math.count.fruit', 1), 0, D).state;
  const r = settleWin(s, inst('math.count.fruit', 2), 3, D);
  assert.equal(r.settled, true);
  assert.equal(r.firstReward, false);
  assert.equal(r.state.coins, 10);
  assert.equal(r.state.stars, 2);
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit']);
  assert.equal(r.state.records.length, 2);
  assert.equal(r.state.records[1].attempts, 4);
});

test('d: same instanceId settled twice -> second is duplicate, nothing changes', () => {
  const i = inst('logic.pattern.abab');
  const a = settleWin(v2(), i, 0, D).state;
  const r = settleWin(a, i, 0, D);
  assert.equal(r.settled, false);
  assert.equal(r.reason, 'duplicate');
  assert.deepEqual(r.state, a);
  assert.equal(r.firstReward, false);
});

test('e: unknown / missing / mismatched taskId or instanceId -> unknown-task, no reward', () => {
  const s = v2();
  const bad = [
    null, undefined, {}, { instanceId: 'x@1-1-aaaaaa' },
    { taskId: 'math.count.fruit' },
    { taskId: 'nope.nope', instanceId: 'nope.nope@t-1-aaaaaa', area: 'math' },
    { taskId: 'math.count.fruit', instanceId: 'logic.pattern.abab@t-1-aaaaaa', area: 'math' },
    { taskId: 'math.count.fruit', instanceId: 'math.count.fruit@t-1-aaaaaa', area: 'logic' },
    { taskId: 'math.count.fruit', instanceId: 5, area: 'math' }
  ];
  for (const b of bad) {
    const r = settleWin(s, b, 0, D);
    assert.equal(r.settled, false, JSON.stringify(b));
    assert.equal(r.reason, 'unknown-task');
    assert.deepEqual(r.state, s);
  }
});

test('c: story first win does not need guessing; each story task has its own first reward', () => {
  let s = v2({ coins: 5, stars: 1, records: [{ area: 'story', attempts: 1, date: D }] }); // migrated old save
  let r = settleWin(s, inst('story.sequence.wash-hands'), 0, D);
  assert.equal(r.firstReward, true);
  assert.equal(r.state.coins, 10);
  r = settleWin(r.state, inst('story.sequence.wash-hands', 2), 0, D);
  assert.equal(r.firstReward, false);
  assert.equal(r.state.coins, 15);
  assert.equal(r.state.stars, 3);
  r = settleWin(r.state, inst('story.social.help-friend'), 0, D);
  assert.equal(r.firstReward, true);
  assert.deepEqual(r.state.firstRewards, ['story.sequence.wash-hands', 'story.social.help-friend']);
});

test('zero side effects: input state, instance and nowIso are never mutated (frozen input works)', () => {
  const s = deepFreeze(v2({ records: [{ area: 'math', attempts: 1, date: D }] }));
  const i = deepFreeze(inst('math.count.fruit'));
  const r = settleWin(s, i, 1, D);
  assert.equal(r.settled, true);
  assert.notEqual(r.state, s);
  assert.equal(s.records.length, 1);
  assert.equal(s.coins, 0);
});

test('zero side effects when not settled: returns the same state object', () => {
  const s = deepFreeze(v2());
  assert.equal(settleWin(s, null, 0, D).state, s);
});

test('legacy state without firstRewards is tolerated; migration/furniture/extra fields are kept', () => {
  const s = { coins: 1, stars: 0, records: [], furniture: ['x'], migration: { v1Fingerprint: 'f', at: D } };
  const r = settleWin(s, inst('math.count.fruit'), 0, D);
  assert.equal(r.settled, true);
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit']);
  assert.deepEqual(r.state.furniture, ['x']);
  assert.deepEqual(r.state.migration, s.migration);
});

test('wrongCount must be a non-negative integer, else unknown-task-style rejection (bad-input)', () => {
  for (const w of [-1, 1.5, NaN, '1', null, undefined]) {
    const r = settleWin(v2(), inst('math.count.fruit'), w, D);
    assert.equal(r.settled, false, String(w));
    assert.equal(r.reason, 'bad-input');
  }
});

test('legacy recordSuccess export is unchanged', () => {
  const { recordSuccess } = require('../../src/domain/rewards.js');
  assert.equal(recordSuccess({ coins: 0, stars: 0, records: [], furniture: [] }, 'math', 0, D).coins, 5);
});
