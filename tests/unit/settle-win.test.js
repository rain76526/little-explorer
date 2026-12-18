'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { settleWin, roundStars, MAX_WRONG } = require('../../src/domain/rewards.js');
const T = require('../../src/domain/tasks.js');
const S = require('../../src/domain/save.js');
const M = require('../../src/domain/migrate.js');

const D = '2026-12-19T00:00:00.000Z';
const D2 = '2026-12-20T00:00:00.000Z';
const FRUIT = 'math.count.fruit', LOGIC = 'logic.pattern.abab';
const v3 = (o) => Object.assign(S.freshSaveV3(), o);
const inst = (taskId, n) => {
  const d = T.getDefinition(taskId);
  return { instanceId: taskId + '@t-' + (n || 1) + '-aaaaaa', taskId: taskId, area: d.area, params: {} };
};
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const cert = (taskId, stars, date) => ({ taskId, stars, date: date || D });
const certOf = (st, id) => st.certificates.find((c) => c.taskId === id);

// ---------- roundStars ----------
test('roundStars: 0 wrong = 3, 1 = 2, 2 = 1, 3 or more = 0 (failed), junk = null', () => {
  assert.equal(MAX_WRONG, 3);
  assert.deepEqual([0, 1, 2, 3, 4, 100].map(roundStars), [3, 2, 1, 0, 0, 0]);
  for (const w of [-1, 1.5, NaN, '1', null, undefined, Infinity]) assert.equal(roundStars(w), null, String(w));
});

// ---------- first completion ----------
test('first win, no wrong answer: +5 coins, 3 stars, certificate 3, one record, task in firstRewards', () => {
  const r = settleWin(v3(), inst(FRUIT), 0, D);
  assert.equal(r.settled, true);
  assert.equal(r.reason, null);
  assert.equal(r.firstReward, true);
  assert.equal(r.coinsGiven, 5);
  assert.equal(r.starsGained, 3);
  assert.deepEqual(r.certificate, { taskId: FRUIT, stars: 3, change: 'new' });
  assert.equal(r.state.coins, 5);
  assert.equal(r.state.stars, 3);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 3)]);
  assert.deepEqual(r.state.firstRewards, [FRUIT]);
  assert.deepEqual(r.state.records, [{ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D }]);
});

test('first win with 1 wrong answer: 5 coins, 2 stars, certificate 2', () => {
  const r = settleWin(v3(), inst(FRUIT), 1, D);
  assert.equal(r.state.coins, 5);
  assert.equal(r.state.stars, 2);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 2)]);
  assert.equal(r.state.records[0].attempts, 2);
  assert.equal(r.certificate.change, 'new');
});

test('first win with 2 wrong answers: 5 coins, 1 star, certificate 1 (coins do not follow the stars)', () => {
  const r = settleWin(v3(), inst(FRUIT), 2, D);
  assert.equal(r.state.coins, 5);
  assert.equal(r.state.stars, 1);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 1)]);
  assert.equal(r.state.records[0].attempts, 3);
});

test('3 wrong answers (and more) fail the round: 0 coins, no certificate, no record, the very same state object', () => {
  for (const w of [3, 4, 50]) {
    const s = deepFreeze(v3({ coins: 7, stars: 2 }));
    const r = settleWin(s, inst(FRUIT), w, D);
    assert.equal(r.settled, false, String(w));
    assert.equal(r.reason, 'failed');
    assert.equal(r.state, s);
    assert.equal(r.coinsGiven, 0);
    assert.equal(r.starsGained, 0);
    assert.equal(r.certificate, null);
    assert.equal(r.firstReward, false);
  }
});

test('a failed round does not use up the instance: the same instance can still be won later (not a duplicate)', () => {
  const i = inst(FRUIT);
  assert.equal(settleWin(v3(), i, 3, D).reason, 'failed');
  assert.equal(settleWin(v3(), i, 0, D).settled, true);
});

// ---------- replay ----------
test('replay (new instance): 0 coins, stars still go into the history total, record added, certificate untouched', () => {
  const a = settleWin(v3(), inst(FRUIT, 1), 1, D).state; // 5 coins, 2 stars, cert 2
  const r = settleWin(a, inst(FRUIT, 2), 1, D2);
  assert.equal(r.firstReward, false);
  assert.equal(r.coinsGiven, 0);
  assert.equal(r.starsGained, 2);
  assert.equal(r.state.coins, 5);
  assert.equal(r.state.stars, 4);
  assert.equal(r.state.records.length, 2);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 2)]);
  assert.deepEqual(r.certificate, { taskId: FRUIT, stars: 2, change: null });
  assert.deepEqual(r.state.firstRewards, [FRUIT]);
});

test('replay with a perfect round raises the certificate to 3, keeps its first date, still no coins', () => {
  const a = settleWin(v3(), inst(FRUIT, 1), 2, D).state; // cert 1
  const r = settleWin(a, inst(FRUIT, 2), 0, D2);
  assert.equal(r.coinsGiven, 0);
  assert.equal(r.state.coins, 5);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 3, D)]);
  assert.deepEqual(r.certificate, { taskId: FRUIT, stars: 3, change: 'upgraded' });
});

test('certificate never goes down: 3 stars then a 1-star replay stays 3', () => {
  const a = settleWin(v3(), inst(FRUIT, 1), 0, D).state;
  const r = settleWin(a, inst(FRUIT, 2), 2, D2);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 3)]);
  assert.equal(r.certificate.change, null);
  assert.equal(r.state.stars, 4, 'but the 1 star of this round is still history');
});

test('only a perfect round upgrades: 1-star certificate + 2-star replay stays 1; 3-star replay on 3 changes nothing', () => {
  const a = settleWin(v3(), inst(FRUIT, 1), 2, D).state;
  const r = settleWin(a, inst(FRUIT, 2), 1, D2);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 1)]);
  assert.equal(r.certificate.change, null);
  const b = settleWin(v3(), inst(FRUIT, 1), 0, D).state;
  const q = settleWin(b, inst(FRUIT, 2), 0, D2);
  assert.equal(q.certificate.change, null);
  assert.deepEqual(q.state.certificates, [cert(FRUIT, 3)]);
});

test('the failed replay changes nothing even with a certificate in place', () => {
  const a = settleWin(v3(), inst(FRUIT, 1), 1, D).state;
  const r = settleWin(a, inst(FRUIT, 2), 3, D2);
  assert.equal(r.state, a);
});

// ---------- idempotency ----------
test('same instanceId settled twice: the second is a duplicate and nothing at all changes (coins, stars, certificate)', () => {
  const i = inst(LOGIC);
  const a = settleWin(v3(), i, 2, D).state;
  const r = settleWin(a, i, 0, D2); // would have upgraded the certificate if it counted
  assert.equal(r.settled, false);
  assert.equal(r.reason, 'duplicate');
  assert.equal(r.state, a);
  assert.deepEqual(certOf(r.state, LOGIC), cert(LOGIC, 1));
  assert.equal(r.coinsGiven, 0);
  assert.equal(r.certificate, null);
});

// ---------- tasks are independent ----------
test('each task has its own first reward and certificate (story tasks too)', () => {
  let r = settleWin(v3(), inst('story.sequence.wash-hands'), 0, D);
  assert.equal(r.coinsGiven, 5);
  r = settleWin(r.state, inst('story.social.help-friend'), 1, D);
  assert.equal(r.coinsGiven, 5);
  r = settleWin(r.state, inst('story.sequence.wash-hands', 2), 0, D);
  assert.equal(r.coinsGiven, 0);
  assert.equal(r.state.coins, 10);
  assert.deepEqual(r.state.certificates.map((c) => [c.taskId, c.stars]), [['story.sequence.wash-hands', 3], ['story.social.help-friend', 2]]);
  assert.deepEqual(r.state.firstRewards, ['story.sequence.wash-hands', 'story.social.help-friend']);
});

// ---------- older saves ----------
test('older save (M3: math marked claimed, no certificate): next win = 0 coins, certificate made from that round', () => {
  const v1 = { coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }, { area: 'story', attempts: 1, date: D }], furniture: [] };
  const m = M.migrateV1toV3(v1, JSON.stringify(v1), D).state;
  assert.deepEqual(m.firstRewards, [FRUIT]);
  assert.deepEqual(m.certificates, []);
  const r = settleWin(m, inst(FRUIT), 1, D2);
  assert.equal(r.firstReward, false);
  assert.equal(r.coinsGiven, 0);
  assert.equal(r.state.coins, 5);
  assert.deepEqual(r.state.certificates, [cert(FRUIT, 2, D2)]);
  assert.deepEqual(r.certificate, { taskId: FRUIT, stars: 2, change: 'new' });
  assert.deepEqual(r.state.firstRewards, [FRUIT], 'not added twice');
  assert.equal(S.validateV3(r.state), true);
});

test('older save (M3), story area: nothing was guessed, so the first story win gives 5 coins and a certificate', () => {
  const v1 = { coins: 5, stars: 1, records: [{ area: 'story', attempts: 1, date: D }], furniture: [] };
  const m = M.migrateV1toV3(v1, JSON.stringify(v1), D).state;
  assert.deepEqual(m.firstRewards, []);
  const r = settleWin(m, inst('story.sequence.wash-hands'), 0, D2);
  assert.equal(r.coinsGiven, 5);
  assert.equal(r.state.coins, 10);
  assert.deepEqual(r.state.certificates, [cert('story.sequence.wash-hands', 3, D2)]);
});

test('older save made from v2 (firstRewards, no certificates): same rule as M3', () => {
  const v2 = { schemaVersion: 2, coins: 10, stars: 2, records: [], furniture: [], firstRewards: [LOGIC], migration: null };
  const m = M.migrateV2toV3(v2, JSON.stringify(v2), D).state;
  const r = settleWin(m, inst(LOGIC), 0, D2);
  assert.equal(r.coinsGiven, 0);
  assert.deepEqual(r.state.certificates, [cert(LOGIC, 3, D2)]);
});

// ---------- guards ----------
test('bad-state: a state that breaks the v3 rules is refused untouched (certificate without first reward, v2 shape, junk)', () => {
  const bad = [
    v3({ certificates: [cert(FRUIT, 3)] }),
    Object.assign(S.freshSaveV2(), { coins: 1 }),
    null, undefined, {}, v3({ coins: -1 }), v3({ certificates: undefined })
  ];
  for (const s of bad) {
    const r = settleWin(s, inst(FRUIT), 0, D);
    assert.equal(r.settled, false);
    assert.equal(r.reason, 'bad-state');
    assert.equal(r.state, s);
  }
});

test('bad-input: wrongCount must be a non-negative integer, nowIso a string', () => {
  for (const w of [-1, 1.5, NaN, '1', null, undefined]) {
    const r = settleWin(v3(), inst(FRUIT), w, D);
    assert.equal(r.settled, false, String(w));
    assert.equal(r.reason, 'bad-input');
  }
  for (const d of [null, undefined, 5, {}]) assert.equal(settleWin(v3(), inst(FRUIT), 0, d).reason, 'bad-input');
});

test('unknown-task: unknown / missing / mismatched taskId or instanceId -> no reward', () => {
  const s = v3();
  const bad = [
    null, undefined, {}, { instanceId: 'x@1-1-aaaaaa' }, { taskId: FRUIT },
    { taskId: 'nope.nope', instanceId: 'nope.nope@t-1-aaaaaa', area: 'math' },
    { taskId: FRUIT, instanceId: LOGIC + '@t-1-aaaaaa', area: 'math' },
    { taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', area: 'logic' },
    { taskId: FRUIT, instanceId: 5, area: 'math' }
  ];
  for (const b of bad) {
    const r = settleWin(s, b, 0, D);
    assert.equal(r.settled, false, JSON.stringify(b));
    assert.equal(r.reason, 'unknown-task');
    assert.equal(r.state, s);
  }
});

test('zero side effects: frozen input state, instance and certificate list are never mutated', () => {
  const s = deepFreeze(v3({ coins: 5, stars: 1, firstRewards: [FRUIT], certificates: [cert(FRUIT, 1)], records: [{ area: 'math', attempts: 3, date: D }] }));
  const i = deepFreeze(inst(FRUIT, 2));
  const r = settleWin(s, i, 0, D2);
  assert.equal(r.settled, true);
  assert.notEqual(r.state, s);
  assert.notEqual(r.state.certificates, s.certificates);
  assert.equal(s.certificates[0].stars, 1);
  assert.equal(r.state.certificates[0].stars, 3);
  assert.equal(s.records.length, 1);
});

test('result state is always a valid v3 (invariant holds after every kind of settlement)', () => {
  let s = v3();
  const plan = [[FRUIT, 2], [FRUIT, 0], [FRUIT, 1], [LOGIC, 1], [LOGIC, 3], [LOGIC, 0], ['story.sequence.wash-hands', 2]];
  plan.forEach(([id, w], n) => {
    const r = settleWin(s, inst(id, n + 1), w, D);
    if (r.settled) s = r.state;
    assert.equal(S.validateV3(s), true, id + ' ' + w);
  });
  assert.equal(s.coins, 15);
  assert.equal(s.stars, 1 + 3 + 2 + 2 + 3 + 1);
});

test('shop uses coins only: lots of stars do not buy anything', () => {
  const { buyFurniture } = require('../../src/domain/shop.js');
  const r = buyFurniture(v3({ stars: 99, coins: 4 }), require('../../src/domain/shop.js').FURNITURE[0]);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'insufficient');
});
