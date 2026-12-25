'use strict';
// Reward settlement for levels (REW-01, V0.2 phase 1).
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/domain/rewards.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-20T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const lv = (levelId) => T.getLevel(levelId);
let n = 0;
const inst = (levelId) => { n += 1; const l = lv(levelId); return { instanceId: levelId + '@t-' + n + '-cccccc', levelId, taskId: l.taskId, area: l.area, params: {} }; };
const fresh = () => S.freshSaveV7();
const win = (state, levelId, wrong) => R.settleLevelWin(state, inst(levelId), wrong, D);
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };

test('constants: three wrong answers fail; stars are 3 minus wrong', () => {
  assert.equal(R.MAX_WRONG, 3);
  assert.deepEqual([0, 1, 2, 3, 9].map(R.roundStars), [3, 2, 1, 0, 0]);
  for (const bad of [-1, 1.5, '1', null, undefined, NaN]) assert.equal(R.roundStars(bad), null, String(bad));
});

test('first win with 0/1/2 wrong pays 5/3/1 coins and sets the level best', () => {
  for (const [wrong, stars, coins] of [[0, 3, 5], [1, 2, 3], [2, 1, 1]]) {
    const r = win(fresh(), FRUIT + '.L1', wrong);
    assert.equal(r.settled, true);
    assert.equal(r.coinsGiven, coins, 'wrong ' + wrong);
    assert.equal(r.starsGained, stars);
    assert.equal(r.state.coins, coins);
    assert.equal(r.state.stars, stars);
    assert.deepEqual(r.state.levels[FRUIT + '.L1'], { bestStars: stars, coinsEarned: coins });
    assert.equal(S.validateV7(r.state), true);
    assert.deepEqual(r.level, { levelId: FRUIT + '.L1', bestStars: stars, previousBest: 0, improved: true, coinsEarned: coins });
  }
});

test('a win records level, task, area and attempts = wrong + 1', () => {
  const i = inst(FRUIT + '.L1');
  const r = R.settleLevelWin(fresh(), i, 2, D);
  assert.deepEqual(r.state.records, [{ area: 'math', taskId: FRUIT, levelId: FRUIT + '.L1', instanceId: i.instanceId, attempts: 3, date: D }]);
});

test('replay pays only the difference: 1 star then 3 stars pays 1 then 4; never more than 5 in total', () => {
  let s = win(fresh(), FRUIT + '.L1', 2).state;
  assert.deepEqual([s.coins, s.levels[FRUIT + '.L1'].coinsEarned], [1, 1]);
  let r = win(s, FRUIT + '.L1', 0);
  assert.equal(r.coinsGiven, 4);
  s = r.state;
  assert.deepEqual([s.coins, s.levels[FRUIT + '.L1']], [5, { bestStars: 3, coinsEarned: 5 }]);
  for (let k = 0; k < 5; k++) { r = win(s, FRUIT + '.L1', 0); assert.equal(r.coinsGiven, 0); s = r.state; }
  assert.equal(s.coins, 5);
  assert.equal(s.levels[FRUIT + '.L1'].coinsEarned, 5);
});

test('1 star then 2 stars pays 1 then 2 (3 in total); 2 stars then 3 stars pays 3 then 2', () => {
  let s = win(fresh(), FRUIT + '.L1', 2).state;
  let r = win(s, FRUIT + '.L1', 1); assert.equal(r.coinsGiven, 2); s = r.state;
  assert.equal(s.coins, 3);
  r = win(s, FRUIT + '.L1', 0); assert.equal(r.coinsGiven, 2); s = r.state;
  assert.equal(s.coins, 5);
});

test('a worse or equal replay changes neither the best nor the coins, but still adds stars and a record', () => {
  let s = win(fresh(), FRUIT + '.L1', 0).state;
  const r = win(s, FRUIT + '.L1', 2);
  assert.equal(r.coinsGiven, 0);
  assert.equal(r.level.improved, false);
  assert.deepEqual(r.state.levels[FRUIT + '.L1'], { bestStars: 3, coinsEarned: 5 }, 'best is not lowered');
  assert.equal(r.state.stars, 3 + 1);
  assert.equal(r.state.records.length, 2);
});

test('failed round (3 or more wrong): nothing changes, same state object returned', () => {
  const s = fresh();
  for (const w of [3, 4, 100]) {
    const r = win(s, FRUIT + '.L1', w);
    assert.equal(r.settled, false);
    assert.equal(r.reason, 'failed');
    assert.equal(r.state, s);
    assert.equal(r.coinsGiven, 0);
    assert.equal(r.level, null);
  }
});

test('the same instanceId never settles twice', () => {
  const i = inst(FRUIT + '.L1');
  const a = R.settleLevelWin(fresh(), i, 0, D);
  const b = R.settleLevelWin(a.state, i, 0, D);
  assert.equal(b.settled, false);
  assert.equal(b.reason, 'duplicate');
  assert.equal(b.state, a.state);
});

test('bad input, bad state, unknown or mismatched level: rejected with a reason, state untouched', () => {
  const s = fresh();
  const i = inst(FRUIT + '.L1');
  for (const w of [-1, 1.5, '0', null, undefined, NaN]) assert.equal(R.settleLevelWin(s, i, w, D).reason, 'bad-input', String(w));
  assert.equal(R.settleLevelWin(s, i, 0, 5).reason, 'bad-input');
  assert.equal(R.settleLevelWin(s, i, 0, undefined).reason, 'bad-input');
  assert.equal(R.settleLevelWin(Object.assign(fresh(), { coins: -1 }), i, 0, D).reason, 'bad-state');
  assert.equal(R.settleLevelWin(S.freshSaveV3(), i, 0, D).reason, 'bad-state', 'a v3 state is not settled');
  assert.equal(R.settleLevelWin(S.freshSaveV4(), i, 0, D).reason, 'bad-state', 'a v4 state is not settled');
  assert.equal(R.settleLevelWin(S.freshSaveV5(), i, 0, D).reason, 'bad-state', 'a v5 state is not settled');
  assert.equal(R.settleLevelWin(null, i, 0, D).reason, 'bad-state');
  for (const bad of [null, undefined, {}, 'x', Object.assign({}, i, { levelId: 'math.count.fruit.L9' }),
    Object.assign({}, i, { taskId: 'logic.pattern.abab' }), Object.assign({}, i, { area: 'logic' }),
    Object.assign({}, i, { instanceId: 'math.count.fruit.L2@t-1-aaaaaa' }), Object.assign({}, i, { instanceId: undefined }),
    { instanceId: FRUIT + '@t-1-aaaaaa', taskId: FRUIT, area: 'math' }]) {
    const r = R.settleLevelWin(s, bad, 0, D);
    assert.equal(r.settled, false, JSON.stringify(bad));
    assert.equal(r.reason, 'unknown-level');
    assert.equal(r.state, s);
  }
});

test('a certificate appears with the fourth 3-star level of a task, once, and not before', () => {
  let s = fresh();
  const ids = T.levelIdsOf(FRUIT);
  for (let k = 0; k < 3; k++) {
    const r = win(s, ids[k], 0); s = r.state;
    assert.equal(r.certificate, null, 'level ' + (k + 1));
    assert.deepEqual(s.certificates, []);
  }
  const r4 = win(s, ids[3], 0); s = r4.state;
  assert.deepEqual(r4.certificate, { taskId: FRUIT, change: 'new' });
  assert.deepEqual(s.certificates, [{ taskId: FRUIT, date: D }]);
  assert.equal(S.validateV7(s), true);
  assert.equal(s.coins, 20, '4 levels x 5 coins; the certificate pays nothing');
  const again = win(s, ids[3], 0);
  assert.equal(again.certificate, null, 'never a second certificate');
  assert.equal(again.state.certificates.length, 1);
});

test('three 3-star levels and one 2-star level: no certificate; a later perfect replay of that level makes it', () => {
  let s = fresh();
  const ids = T.levelIdsOf(FRUIT);
  s = win(s, ids[0], 0).state; s = win(s, ids[1], 0).state; s = win(s, ids[2], 0).state;
  let r = win(s, ids[3], 1); s = r.state;
  assert.equal(r.certificate, null);
  assert.deepEqual(s.certificates, []);
  r = win(s, ids[3], 0); s = r.state;
  assert.deepEqual(r.certificate, { taskId: FRUIT, change: 'new' });
  assert.equal(r.coinsGiven, 2, '3 coins paid at 2 stars, 5 at 3 stars');
});

test('a certificate belongs to its task only: other tasks are not affected', () => {
  let s = fresh();
  for (const id of T.levelIdsOf(FRUIT)) s = win(s, id, 0).state;
  assert.equal(s.certificates.length, 1);
  const r = win(s, 'logic.pattern.abab.L1', 0);
  assert.equal(r.certificate, null);
  assert.deepEqual(r.state.certificates.map((c) => c.taskId), [FRUIT]);
  assert.equal(S.validateV7(r.state), true);
});

test('coins can never exceed 5 per level: 20 levels pay 100 in total at most', () => {
  let s = fresh();
  for (const d of T.LEGACY_DEFINITIONS) for (const id of T.levelIdsOf(d.id)) { s = win(s, id, 2).state; s = win(s, id, 1).state; s = win(s, id, 0).state; s = win(s, id, 0).state; }
  assert.equal(s.coins, 100);
  assert.equal(s.certificates.length, 5);
  assert.equal(S.validateV7(s), true);
  assert.equal(Object.keys(s.levels).length, 20);
});

test('old coins, star history, furniture, placements and old-style records are carried through', () => {
  const base = Object.assign(fresh(), {
    coins: 7, stars: 4, furniture: ['🪴'], placements: { plant: '🪴' },
    records: [{ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D }, { area: 'story', attempts: 1, date: D }]
  });
  const r = win(base, FRUIT + '.L1', 0);
  assert.equal(r.state.coins, 12);
  assert.equal(r.state.stars, 7);
  assert.deepEqual(r.state.furniture, ['🪴']);
  assert.deepEqual(r.state.placements, { plant: '🪴' });
  assert.equal(r.state.records.length, 3);
  assert.deepEqual(r.state.records.slice(0, 2), base.records);
});

test('settling does not mutate its input or share arrays/objects with the result', () => {
  const base = deepFreeze(Object.assign(fresh(), { furniture: ['🪴'], placements: { plant: '🪴' } }));
  const r = win(base, FRUIT + '.L1', 0);
  assert.equal(r.settled, true);
  assert.notEqual(r.state.furniture, base.furniture);
  assert.notEqual(r.state.placements, base.placements);
  assert.notEqual(r.state.levels, base.levels);
  r.state.furniture.push('x'); r.state.placements.k = 'v';
  assert.deepEqual(base.furniture, ['🪴']);
  assert.deepEqual(base.placements, { plant: '🪴' });
});

test('replaying a level does not change other levels', () => {
  let s = win(fresh(), 'logic.pattern.abab.L1', 1).state;
  const before = JSON.stringify(s.levels['logic.pattern.abab.L1']);
  s = win(s, FRUIT + '.L1', 0).state;
  assert.equal(JSON.stringify(s.levels['logic.pattern.abab.L1']), before);
});
