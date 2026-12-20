'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../src/domain/migrate.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');
const { settleWin } = require('../../src/domain/rewards.js');

const D = '2026-12-18T00:00:00.000Z';
const AT = '2026-12-19T00:00:00.000Z';
const v1 = (o) => Object.assign({ coins: 0, stars: 0, records: [], furniture: [] }, o);
const row = (area, attempts) => ({ area, attempts: attempts || 1, date: D });
const mig = (obj) => M.migrateV1toV2(obj, JSON.stringify(obj), AT);
const inst = (taskId, n) => ({ instanceId: taskId + '@t-' + (n || 1) + '-aaaaaa', taskId, area: T.getDefinition(taskId).area, params: {} });
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };

test('M3: empty records -> no first rewards, schemaVersion 2, valid v2', () => {
  const r = mig(v1());
  assert.equal(r.ok, true);
  assert.equal(S.classify(r.state), 'v2');
  assert.deepEqual(r.state.firstRewards, []);
});

test('M3: only math played -> math marked, logic and story not', () => {
  assert.deepEqual(mig(v1({ coins: 5, stars: 1, records: [row('math')] })).state.firstRewards, ['math.count.fruit']);
});

test('M3: only logic played -> logic marked', () => {
  assert.deepEqual(mig(v1({ coins: 5, stars: 1, records: [row('logic')] })).state.firstRewards, ['logic.pattern.abab']);
});

test('M3: only story played (1 or many times) -> nothing guessed', () => {
  assert.deepEqual(mig(v1({ coins: 5, stars: 1, records: [row('story')] })).state.firstRewards, []);
  assert.deepEqual(mig(v1({ coins: 15, stars: 3, records: [row('story'), row('story'), row('story')] })).state.firstRewards, []);
});

test('M3: math + logic + story -> math and logic only', () => {
  const r = mig(v1({ records: [row('story'), row('math'), row('logic'), row('math')] }));
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit', 'logic.pattern.abab']);
});

test('coins, stars, furniture are copied unchanged; records keep area/attempts/date, no ids invented', () => {
  const src = v1({ coins: 12, stars: 3, furniture: ['a', 'b'], records: [row('math', 2), row('story')] });
  const r = mig(src);
  assert.equal(r.state.coins, 12);
  assert.equal(r.state.stars, 3);
  assert.deepEqual(r.state.furniture, ['a', 'b']);
  assert.deepEqual(r.state.records, src.records);
  assert.equal(r.state.records[0].taskId, undefined);
});

test('migration field records the v1 fingerprint and time', () => {
  const src = v1({ coins: 5, stars: 1, records: [row('math')] });
  const r = M.migrateV1toV2(src, 'RAWTEXT', AT);
  assert.deepEqual(r.state.migration, { v1Fingerprint: S.fingerprint('RAWTEXT'), at: AT });
});

test('input is never mutated (deep-frozen input works) and output shares no arrays with it', () => {
  const src = deepFreeze(v1({ records: [row('math')], furniture: ['a'] }));
  const r = mig(src);
  assert.equal(r.ok, true);
  r.state.records.push({}); r.state.furniture.push('z');
  assert.equal(src.records.length, 1);
  assert.equal(src.furniture.length, 1);
});

test('unknown extra fields in v1 are dropped, not carried into v2 (strict v2)', () => {
  const r = mig(v1({ avatarVariant: 'girl', records: [{ area: 'math', attempts: 1, date: D, hint: 2 }] }));
  assert.equal(r.ok, true);
  assert.equal(S.classify(r.state), 'v2');
  assert.deepEqual(r.state.records, [row('math')]);
});

test('idempotent: migrating the v2 result again returns it unchanged', () => {
  const first = mig(v1({ records: [row('math')] }));
  const again = M.migrateV1toV2(first.state, '{}', AT);
  assert.equal(again.ok, true);
  assert.deepEqual(again.state, first.state);
});

test('unmigratable input is reported, not thrown: not a v1 save at all', () => {
  for (const bad of [null, 'x', v1({ coins: -1 }), v1({ records: [{ area: 'math', attempts: 0, date: D }] })]) {
    const r = M.migrateV1toV2(bad, 'raw', AT);
    assert.equal(r.ok, false);
    assert.equal(r.state, null);
    assert.equal(r.reason, 'unmigratable');
  }
});

test('review 3: whatever validateV1 accepts migrates: missing/odd date becomes "", unknown area rows are left out, coins/stars kept', () => {
  const src = v1({ coins: 10, stars: 3, records: [{ area: 'math', attempts: 1 }, { area: 'home', attempts: 1, date: D }, { area: 'story', attempts: 2, date: 7 }] });
  assert.equal(S.validateV1(src), true);
  const r = mig(src);
  assert.equal(r.ok, true);
  assert.equal(S.classify(r.state), 'v2');
  assert.deepEqual(r.state.records, [{ area: 'math', attempts: 1, date: '' }, { area: 'story', attempts: 2, date: '' }]);
  assert.equal(r.state.coins, 10);
  assert.equal(r.state.stars, 3);
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit']);
});

test('migration is deterministic', () => {
  const src = v1({ records: [row('math'), row('logic')] });
  assert.deepEqual(M.migrateV1toV2(src, 'r', AT), M.migrateV1toV2(src, 'r', AT));
});

// ---- exact numbers across migration + play (decision point 5 transition) ----
test('a: v1 with math played once migrates to 5/1, firstRewards [math]; b: replay -> still 5 coins, stars 4, no duplicate mark', () => {
  const m = migrateV1toV3(v1({ coins: 5, stars: 1, records: [row('math')] }), 'r', AT).state;
  assert.equal(m.coins, 5); assert.equal(m.stars, 1);
  const s = settleWin(m, inst('math.count.fruit'), 0, D).state;
  assert.equal(s.coins, 5, 'replay of a task whose first reward is claimed: no coins');
  assert.equal(s.stars, 4, '3 stars of the round go into the history total');
  assert.deepEqual(s.firstRewards, ['math.count.fruit']);
  assert.equal(s.records.length, 2);
});

test('c: v1 with one story played -> 5/1 and nothing marked; wash-hands 10/4 mark; again 10/7 no coins; help-friend 15/10 mark', () => {
  let s = migrateV1toV3(v1({ coins: 5, stars: 1, records: [row('story')] }), 'r', AT).state;
  assert.deepEqual([s.coins, s.stars, s.firstRewards.length], [5, 1, 0]);
  let r = settleWin(s, inst('story.sequence.wash-hands', 1), 0, D); s = r.state;
  assert.deepEqual([s.coins, s.stars, r.firstReward], [10, 4, true]);
  r = settleWin(s, inst('story.sequence.wash-hands', 2), 0, D); s = r.state;
  assert.deepEqual([s.coins, s.stars, r.firstReward], [10, 7, false]);
  r = settleWin(s, inst('story.social.help-friend', 3), 0, D); s = r.state;
  assert.deepEqual([s.coins, s.stars, r.firstReward], [15, 10, true]);
  assert.deepEqual(s.firstRewards, ['story.sequence.wash-hands', 'story.social.help-friend']);
});

// ---------- v2 -> v3 (step 2-4) ----------
const { migrateV2toV3, migrateV1toV3 } = require('../../src/domain/migrate.js');
const S3 = require('../../src/domain/save.js');
const D3 = '2026-12-19T00:00:00.000Z';
const v2o = (o) => Object.assign({ schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null }, o);
const rec2 = { area: 'math', taskId: 'math.count.fruit', instanceId: 'math.count.fruit@t-1-aaaaaa', attempts: 2, date: D3 };

test('v2->v3: copies coins, stars, furniture, records, firstRewards; certificates start empty; result is valid v3', () => {
  const v2 = v2o({ coins: 15, stars: 4, furniture: ['a', 'b'], records: [rec2], firstRewards: ['math.count.fruit'] });
  const raw = JSON.stringify(v2);
  const r = migrateV2toV3(v2, raw, D3);
  assert.equal(r.ok, true);
  assert.equal(r.state.schemaVersion, 3);
  assert.equal(r.state.coins, 15);
  assert.equal(r.state.stars, 4);
  assert.deepEqual(r.state.furniture, ['a', 'b']);
  assert.deepEqual(r.state.records, [rec2]);
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit']);
  assert.deepEqual(r.state.certificates, []);
  assert.equal(S3.validateV3(r.state), true);
});

test('v2->v3: does not touch its input and shares nothing with it', () => {
  const v2 = deepFreeze(v2o({ furniture: ['a'], records: [rec2], firstRewards: ['math.count.fruit'], migration: { v1Fingerprint: 'f-1', at: D3 } }));
  const r = migrateV2toV3(v2, '{}', D3);
  assert.equal(r.ok, true);
  assert.notEqual(r.state.records, v2.records);
  assert.notEqual(r.state.records[0], v2.records[0]);
  assert.notEqual(r.state.furniture, v2.furniture);
  assert.notEqual(r.state.firstRewards, v2.firstRewards);
  r.state.records.push({ x: 1 }); r.state.furniture.push('z');
  assert.equal(v2.records.length, 1);
  assert.equal(v2.furniture.length, 1);
});

test('v2->v3: same input gives equal output (pure), and migrating the result again changes nothing (idempotent)', () => {
  const v2 = v2o({ coins: 5, records: [rec2], firstRewards: ['math.count.fruit'] });
  const raw = JSON.stringify(v2);
  const a = migrateV2toV3(v2, raw, D3), b = migrateV2toV3(v2, raw, D3);
  assert.deepEqual(a, b);
  const c = migrateV2toV3(a.state, raw, '2030-01-01T00:00:00.000Z');
  assert.equal(c.ok, true);
  assert.deepEqual(c.state, a.state);
});

test('v2->v3: migration note keeps the v1 fingerprint and adds the v2 text fingerprint', () => {
  const v2 = v2o({ migration: { v1Fingerprint: 'abc-3', at: D3 } });
  const raw = JSON.stringify(v2);
  const r = migrateV2toV3(v2, raw, D3);
  assert.deepEqual(r.state.migration, { v1Fingerprint: 'abc-3', v2Fingerprint: S3.fingerprint(raw), at: D3 });
});

test('v2->v3: a fresh v2 (no note) still records which v2 text it came from', () => {
  const raw = JSON.stringify(v2o());
  const r = migrateV2toV3(v2o(), raw, D3);
  assert.deepEqual(r.state.migration, { v1Fingerprint: null, v2Fingerprint: S3.fingerprint(raw), at: D3 });
});

test('v2->v3: in-memory step of the v1 chain (no raw) has no v2 fingerprint; with no note at all the note stays null', () => {
  assert.deepEqual(migrateV2toV3(v2o({ migration: { v1Fingerprint: 'abc-3', at: D3 } }), null, D3).state.migration, { v1Fingerprint: 'abc-3', v2Fingerprint: null, at: D3 });
  assert.equal(migrateV2toV3(v2o(), null, D3).state.migration, null);
});

test('v2->v3: invalid or unsupported v2, v1 shape and junk are refused', () => {
  for (const bad of [null, undefined, 'x', 5, [], {}, v2o({ coins: -1 }), v2o({ avatar: 'x' }), { coins: 0, stars: 0, records: [], furniture: [] }, v2o({ schemaVersion: 4 })]) {
    const r = migrateV2toV3(bad, 'x', D3);
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.equal(r.reason, 'unmigratable');
  }
});

test('v2->v3: a valid v3 passes through unchanged, an invalid v3 is refused', () => {
  const v3 = S3.freshSaveV3();
  const r = migrateV2toV3(v3, 'x', D3);
  assert.equal(r.ok, true);
  assert.equal(r.state, v3);
  assert.equal(migrateV2toV3(Object.assign({}, v3, { certificates: 'x' }), 'x', D3).ok, false);
});

test('v1->v3: chain keeps the M3 first-reward marks and the v1 fingerprint, no v2 fingerprint', () => {
  const v1 = { coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D3 }, { area: 'story', attempts: 1, date: D3 }], furniture: ['a'] };
  const raw = JSON.stringify(v1);
  const r = migrateV1toV3(v1, raw, D3);
  assert.equal(r.ok, true);
  assert.equal(r.state.schemaVersion, 3);
  assert.deepEqual(r.state.firstRewards, ['math.count.fruit']);
  assert.deepEqual(r.state.certificates, []);
  assert.deepEqual(r.state.migration, { v1Fingerprint: S3.fingerprint(raw), v2Fingerprint: null, at: D3 });
  assert.equal(migrateV1toV3({ coins: -1 }, 'x', D3).ok, false);
});

// ---- v3 -> v4 (V0.2 phase 1) ----
const { migrateV3toV4, migrateV2toV4, migrateV1toV4 } = M;
const D4 = '2026-12-21T00:00:00.000Z';
const v3full = (o) => Object.assign(S.freshSaveV3(), {
  coins: 12, stars: 7, furniture: ['🪴', '🧸'],
  records: [{ area: 'math', taskId: 'math.count.fruit', instanceId: 'math.count.fruit@t-1-aaaaaa', attempts: 1, date: D },
    { area: 'story', attempts: 2, date: D }],
  firstRewards: ['math.count.fruit'],
  certificates: [{ taskId: 'math.count.fruit', stars: 3, date: D }],
  migration: { v1Fingerprint: 'aaaa0000-5', v2Fingerprint: 'bbbb1111-6', at: D }
}, o);

test('v3->v4: coins, star history, furniture and records are carried over; levels, certificates, placements start empty', () => {
  const v3 = v3full();
  const raw = JSON.stringify(v3);
  const r = migrateV3toV4(v3, raw, D4);
  assert.equal(r.ok, true);
  assert.equal(S.classify(r.state), 'v4');
  assert.equal(r.state.coins, 12);
  assert.equal(r.state.stars, 7);
  assert.deepEqual(r.state.furniture, ['🪴', '🧸']);
  assert.deepEqual(r.state.records, v3.records);
  assert.deepEqual(r.state.levels, {});
  assert.deepEqual(r.state.certificates, [], 'no certificate is made backwards from old play');
  assert.deepEqual(r.state.placements, {});
  assert.equal('firstRewards' in r.state, false);
});

test('v3->v4: older fingerprints are kept and the v3 text is fingerprinted', () => {
  const v3 = v3full();
  const raw = JSON.stringify(v3);
  assert.deepEqual(migrateV3toV4(v3, raw, D4).state.migration,
    { v1Fingerprint: 'aaaa0000-5', v2Fingerprint: 'bbbb1111-6', v3Fingerprint: S.fingerprint(raw), at: D4 });
});

test('v3->v4: an in-memory chain step (no raw text) keeps what is known; none at all gives no note', () => {
  assert.deepEqual(migrateV3toV4(v3full(), null, D4).state.migration,
    { v1Fingerprint: 'aaaa0000-5', v2Fingerprint: 'bbbb1111-6', v3Fingerprint: null, at: D4 });
  assert.equal(migrateV3toV4(v3full({ migration: null }), null, D4).state.migration, null);
});

test('v3->v4: pure - same input same output, input untouched and not shared', () => {
  const v3 = deepFreeze(v3full());
  const raw = JSON.stringify(v3);
  const a = migrateV3toV4(v3, raw, D4), b = migrateV3toV4(v3, raw, D4);
  assert.deepEqual(a, b);
  assert.notEqual(a.state.records, v3.records);
  assert.notEqual(a.state.records[0], v3.records[0]);
  assert.notEqual(a.state.furniture, v3.furniture);
  a.state.records.push({});
  a.state.furniture.push('x');
  assert.equal(v3.records.length, 2);
  assert.equal(v3.furniture.length, 2);
});

test('v3->v4: a valid v4 passes through, invalid or unsupported input is refused', () => {
  const v4 = S.freshSaveV4();
  const r = migrateV3toV4(v4, 'x', D4);
  assert.equal(r.ok, true);
  assert.equal(r.state, v4);
  assert.equal(migrateV3toV4(Object.assign({}, v4, { levels: 'x' }), 'x', D4).ok, false);
  for (const bad of [null, undefined, 'x', 5, [], {}, v3full({ coins: -1 }), v3full({ avatar: 1 }), S.freshSaveV2(), { coins: 0, stars: 0, records: [], furniture: [] }, Object.assign(v3full(), { schemaVersion: 5 })]) {
    const x = migrateV3toV4(bad, 'x', D4);
    assert.equal(x.ok, false, JSON.stringify(bad));
    assert.equal(x.reason, 'unmigratable');
  }
});

test('v2->v4: goes through v3; the v2 fingerprint is kept, there is no v3 fingerprint', () => {
  const v2 = Object.assign(S.freshSaveV2(), { coins: 3, stars: 2, furniture: ['🧸'], firstRewards: ['math.count.fruit'] });
  const raw = JSON.stringify(v2);
  const r = migrateV2toV4(v2, raw, D4);
  assert.equal(r.ok, true);
  assert.equal(r.state.coins, 3);
  assert.deepEqual(r.state.migration, { v1Fingerprint: null, v2Fingerprint: S.fingerprint(raw), v3Fingerprint: null, at: D4 });
  assert.equal(migrateV2toV4({ coins: -1 }, 'x', D4).ok, false);
});

test('v1->v4: goes through v2 and v3; the v1 fingerprint is kept', () => {
  const v1 = { coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }], furniture: ['a'] };
  const raw = JSON.stringify(v1);
  const r = migrateV1toV4(v1, raw, D4);
  assert.equal(r.ok, true);
  assert.equal(r.state.schemaVersion, 4);
  assert.deepEqual(r.state.records, [{ area: 'math', attempts: 1, date: D }]);
  assert.deepEqual(r.state.migration, { v1Fingerprint: S.fingerprint(raw), v2Fingerprint: null, v3Fingerprint: null, at: D4 });
  assert.equal(migrateV1toV4({ coins: -1 }, 'x', D4).ok, false);
});
