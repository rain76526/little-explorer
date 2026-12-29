'use strict';
// Schema v5 (the hero: gender, outfits bought, outfit worn) and the migration chain v1..v4 -> v5.
// The old saves here have the shapes real players have: v1 from the first release, v2 with first rewards,
// v3 with star certificates, v4 with levels, certificates and placements.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const M = require('../../src/domain/migrate.js');
const R = require('../../src/domain/rewards.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-18T00:00:00.000Z';
const AT = '2026-12-22T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const L1 = 'math.count.fruit.L1';
const fp = (o) => S.fingerprint(JSON.stringify(o));
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---- real-shaped old saves ----
const realV1 = () => ({
  coins: 7, stars: 4, furniture: ['🪑', '🌱'],
  records: [{ area: 'math', attempts: 1, date: D }, { area: 'story', attempts: 2, date: D }, { area: 'logic', attempts: 1, date: D }]
});
const realV2 = () => ({
  schemaVersion: 2, coins: 7, stars: 4, furniture: ['🪑'], firstRewards: ['math.count.fruit'],
  records: [{ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D }, { area: 'story', attempts: 2, date: D }],
  migration: { v1Fingerprint: 'abcdef12-33', at: D }
});
const realV3 = () => ({
  schemaVersion: 3, coins: 9, stars: 6, furniture: ['rug.rainbow'], firstRewards: [FRUIT],
  records: [{ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D }],
  certificates: [{ taskId: FRUIT, stars: 3, date: D }],
  migration: { v1Fingerprint: null, v2Fingerprint: 'abcdef12-44', at: D }
});
const realV4 = () => ({
  schemaVersion: 4, coins: 12, stars: 9, furniture: ['rug.rainbow', 'lamp.sun', 'future.thing'],
  records: [
    { area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D },
    { area: 'math', taskId: FRUIT, levelId: L1, instanceId: L1 + '@t-2-bbbbbb', attempts: 2, date: D }
  ],
  levels: { [L1]: { bestStars: 2, coinsEarned: 3 } },
  certificates: [],
  placements: { rug: 'rug.rainbow', lamp: 'lamp.sun', odd: 'future.thing' },
  migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: 'abcdef12-55', at: D }
});

// ---- shape ----
test('v5: a fresh save is a valid v5 with an empty hero; the hero is not shared between fresh saves', () => {
  const f = S.freshSaveV5();
  assert.equal(f.schemaVersion, 5);
  assert.deepEqual(f.hero, { gender: null, outfits: [], worn: null });
  assert.equal(S.validateV5(f), true);
  assert.equal(S.classify(f), 'v5');
  f.hero.outfits.push('x');
  assert.deepEqual(S.freshSaveV5().hero.outfits, []);
  assert.deepEqual(S.freshSave(), S.freshSaveV9(), 'freshSave is the current version (v9)');
});

test('v5: the hero is judged by shape: gender, bought list, worn', () => {
  const ok = (h) => S.validateV5(Object.assign(S.freshSaveV5(), { hero: h }));
  assert.equal(ok({ gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }), true);
  assert.equal(ok({ gender: 'boy', outfits: [], worn: null }), true);
  assert.equal(ok({ gender: 'boy', outfits: ['prince-a', 'prince-b'], worn: 'prince-b' }), true);
  assert.equal(ok({ gender: 'girl', outfits: ['a-newer-build-outfit'], worn: 'a-newer-build-outfit' }), true, 'ids this version does not know are kept');
  for (const bad of [
    undefined, null, [], 'girl',
    { gender: 'robot', outfits: [], worn: null },
    { gender: undefined, outfits: [], worn: null },
    { gender: 'girl', outfits: 'princess-a', worn: null },
    { gender: 'girl', outfits: [1], worn: null },
    { gender: 'girl', outfits: [''], worn: null },
    { gender: 'girl', outfits: ['princess-a', 'princess-a'], worn: null },
    { gender: 'girl', outfits: [], worn: '' },
    { gender: 'girl', outfits: [], worn: 7 },
    { gender: 'girl', outfits: [] }
  ]) assert.equal(ok(bad), false, JSON.stringify(bad));
  const noHero = S.freshSaveV5(); delete noHero.hero;
  assert.equal(S.validateV5(noHero), false);
});

test('v5: classify: v5 / unknown field (hero or top level) is unsupported / newer is future / v4 shape claiming 5 is damaged', () => {
  assert.equal(S.classify(S.freshSaveV5()), 'v5');
  assert.equal(S.classify(Object.assign(S.freshSaveV5(), { extra: 1 })), 'unsupported');
  assert.equal(S.classify(Object.assign(S.freshSaveV5(), { hero: { gender: null, outfits: [], worn: null, hat: 'x' } })), 'unsupported');
  assert.equal(S.classify(Object.assign(S.freshSaveV5(), { hero: { gender: 'x', outfits: [], worn: null, hat: 'x' } })), 'damaged', 'unknown + broken is damaged');
  assert.equal(S.classify(Object.assign(S.freshSaveV5(), { schemaVersion: 6 })), 'damaged', 'a v5 shape claiming v6 has no gems: damaged');
  assert.equal(S.classify(Object.assign(S.freshSaveV5(), { schemaVersion: 10 })), 'future');
  assert.equal(S.classify({ schemaVersion: 10, coins: 'x' }), 'future');
  assert.equal(S.classify(Object.assign(S.freshSaveV4(), { schemaVersion: 5 })), 'damaged');
  assert.equal(S.classify(S.freshSaveV4()), 'v4', 'a v4 stays a v4 (it is read, never written)');
  assert.equal(S.validateV5(S.freshSaveV4()), false);
  assert.equal(S.validateV4(S.freshSaveV5()), false);
});

test('v5: the v4 rules still hold inside it (levels, certificates, placements, records)', () => {
  const v5 = (o) => Object.assign(S.freshSaveV5(), o);
  assert.equal(S.validateV5(v5({ coins: -1 })), false);
  assert.equal(S.validateV5(v5({ levels: { [L1]: { bestStars: 4, coinsEarned: 1 } } })), false);
  assert.equal(S.validateV5(v5({ certificates: [{ taskId: FRUIT, date: D }] })), false, 'a certificate needs four 3-star levels');
  assert.equal(S.validateV5(v5({ placements: { rug: 'rug.rainbow' } })), false, 'a known piece that is not owned');
  assert.equal(S.validateV5(v5({ furniture: ['rug.rainbow'], placements: { rug: 'rug.rainbow' } })), true);
});

test('v5: migration note: four fingerprints, each null or text, not all null', () => {
  const v5 = (m) => Object.assign(S.freshSaveV5(), { migration: m });
  assert.equal(S.validateV5(v5({ v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: 'aa-1', at: AT })), true);
  assert.equal(S.validateV5(v5({ v1Fingerprint: 'aa-1', v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, at: AT })), true);
  assert.equal(S.validateV5(v5({ v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, at: AT })), false);
  assert.equal(S.validateV5(v5({ v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, at: AT })), false, 'v4Fingerprint must be present');
  assert.equal(S.validateV5(v5({ v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: '', at: AT })), false);
});

// ---- migration v4 -> v5 ----
test('migrate v4 -> v5: everything is carried over, the hero starts empty, the note keeps the older fingerprints and adds v4', () => {
  const v4 = realV4(); const raw = JSON.stringify(v4);
  const r = M.migrateV4toV5(deepFreeze(v4), raw, AT);
  assert.equal(r.ok, true);
  assert.equal(S.classify(r.state), 'v5');
  const { schemaVersion, hero, migration, ...rest } = r.state;
  const { schemaVersion: s4, migration: m4, ...rest4 } = realV4();
  assert.deepEqual(rest, rest4, 'coins, stars, furniture (incl. unknown ids), records, levels, certificates, placements unchanged');
  assert.deepEqual(hero, { gender: null, outfits: [], worn: null });
  assert.deepEqual(migration, { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: 'abcdef12-55', v4Fingerprint: S.fingerprint(raw), at: AT });
});

test('migrate v4 -> v5: a v4 with all four levels of a task at 3 stars and its certificate keeps both', () => {
  const lv = ['L1', 'L2', 'L3', 'L4'].reduce((o, l) => Object.assign(o, { [FRUIT + '.' + l]: { bestStars: 3, coinsEarned: 5 } }), {});
  const v4 = Object.assign(realV4(), { levels: lv, certificates: [{ taskId: FRUIT, date: D }] });
  assert.equal(S.classify(v4), 'v4');
  const r = M.migrateV4toV5(v4, JSON.stringify(v4), AT);
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.certificates, [{ taskId: FRUIT, date: D }]);
  assert.deepEqual(r.state.levels, lv);
  assert.notEqual(r.state.certificates[0], v4.certificates[0], 'copied, not shared');
});

test('migrate v4 -> v5: pure: same input same output, no shared objects with the input', () => {
  const v4 = realV4(), raw = JSON.stringify(v4);
  const a = M.migrateV4toV5(v4, raw, AT), b = M.migrateV4toV5(v4, raw, AT);
  assert.deepEqual(a, b);
  assert.deepEqual(v4, realV4(), 'input untouched');
  a.state.furniture.push('z'); a.state.records[0].attempts = 99; a.state.levels[L1].bestStars = 3; a.state.placements.x = 'y';
  assert.deepEqual(v4, realV4());
});

test('migrate v4 -> v5: an in-memory step (no raw) and an empty v4 keep the note null; a valid v5 passes through; others fail', () => {
  const e = M.migrateV4toV5(S.freshSaveV4(), null, AT);
  assert.equal(e.ok, true); assert.equal(e.state.migration, null);
  const withNote = M.migrateV4toV5(realV4(), null, AT);
  assert.equal(withNote.state.migration.v4Fingerprint, null);
  assert.equal(withNote.state.migration.v3Fingerprint, 'abcdef12-55');
  const v5 = S.freshSaveV5();
  assert.equal(M.migrateV4toV5(v5, null, AT).state, v5);
  assert.equal(M.migrateV4toV5(Object.assign(S.freshSaveV5(), { hero: 1 }), null, AT).ok, false);
  assert.equal(M.migrateV4toV5(S.freshSaveV3(), null, AT).ok, false);
  assert.equal(M.migrateV4toV5(Object.assign(realV4(), { extra: 1 }), null, AT).ok, false, 'unsupported v4 is not migrated');
  assert.equal(M.migrateV4toV5(Object.assign(realV4(), { coins: -3 }), null, AT).ok, false, 'damaged v4');
  assert.equal(M.migrateV4toV5(null, null, AT).ok, false);
  assert.equal(M.migrateV4toV5('x', null, AT).ok, false);
});

// ---- migration chains from every older real shape ----
test('chain: empty saves of every older version reach a valid v5 with a fresh hero', () => {
  const empties = [
    M.migrateV1toV5({ coins: 0, stars: 0, records: [], furniture: [] }, '{"coins":0}', AT),
    M.migrateV2toV5(S.freshSaveV2(), '{"v2":1}', AT),
    M.migrateV3toV5(S.freshSaveV3(), '{"v3":1}', AT),
    M.migrateV4toV5(S.freshSaveV4(), '{"v4":1}', AT)
  ];
  empties.forEach((r, i) => {
    assert.equal(r.ok, true, 'chain ' + i);
    assert.equal(S.classify(r.state), 'v5');
    assert.deepEqual(r.state.hero, { gender: null, outfits: [], worn: null });
    assert.equal(r.state.coins, 0);
  });
});

test('chain: a real v1 (first release) -> v5: coins, stars and furniture kept, v1 fingerprint kept, hero fresh', () => {
  const v1 = realV1(), raw = JSON.stringify(v1);
  const r = M.migrateV1toV5(deepFreeze(clone(v1)), raw, AT);
  assert.equal(r.ok, true);
  const s = r.state;
  assert.equal(S.classify(s), 'v5');
  assert.deepEqual([s.coins, s.stars, s.furniture], [7, 4, ['🪑', '🌱']]);
  assert.deepEqual(s.levels, {});
  assert.deepEqual(s.placements, {});
  assert.equal(s.records.length, 3);
  assert.equal(s.migration.v1Fingerprint, S.fingerprint(raw));
  assert.equal(s.migration.v4Fingerprint, null);
  assert.deepEqual(s.hero, { gender: null, outfits: [], worn: null });
});

test('chain: a real v2 -> v5 and a real v3 -> v5 keep their money and furniture and name their source', () => {
  const r2 = M.migrateV2toV5(deepFreeze(realV2()), JSON.stringify(realV2()), AT);
  assert.equal(r2.ok, true);
  assert.deepEqual([r2.state.coins, r2.state.stars, r2.state.furniture], [7, 4, ['🪑']]);
  assert.equal(r2.state.migration.v1Fingerprint, 'abcdef12-33');
  assert.equal(r2.state.migration.v2Fingerprint, S.fingerprint(JSON.stringify(realV2())));
  const r3 = M.migrateV3toV5(deepFreeze(realV3()), JSON.stringify(realV3()), AT);
  assert.equal(r3.ok, true);
  assert.deepEqual([r3.state.coins, r3.state.stars, r3.state.furniture], [9, 6, ['rug.rainbow']]);
  assert.equal(r3.state.migration.v2Fingerprint, 'abcdef12-44');
  assert.equal(r3.state.migration.v3Fingerprint, S.fingerprint(JSON.stringify(realV3())));
  assert.deepEqual(r3.state.certificates, [], 'old star certificates do not carry over (v4 rule, unchanged)');
});

test('chain: unmigratable or damaged old saves fail; nothing is made up', () => {
  assert.equal(M.migrateV1toV5({ coins: -1, stars: 0, records: [], furniture: [] }, 'x', AT).ok, false);
  assert.equal(M.migrateV1toV5('garbage', 'x', AT).ok, false);
  assert.equal(M.migrateV1toV5(null, null, AT).ok, false);
  assert.equal(M.migrateV2toV5(Object.assign(realV2(), { coins: 'x' }), 'x', AT).ok, false);
  assert.equal(M.migrateV3toV5(Object.assign(realV3(), { certificates: 5 }), 'x', AT).ok, false);
  assert.equal(M.migrateV3toV5(realV2(), 'x', AT).ok, false, 'a v2 is not a v3');
});

test('chain: a v1 with unknown extras (V0.1 allowed them) still migrates', () => {
  const v1 = Object.assign(realV1(), { someFlag: true, nickname: 'x' });
  const r = M.migrateV1toV5(v1, JSON.stringify(v1), AT);
  assert.equal(r.ok, true);
  assert.equal(S.classify(r.state), 'v5');
});

// ---- the game still works on a migrated save ----
test('a migrated v4 can be played: a win pays coins, keeps the hero and the furniture, and stays a valid v9', () => {
  const m = M.migrateV4toV9(realV4(), null, AT).state;
  const inst = { instanceId: 'math.count.fruit.L2@t-9-cccccc', levelId: 'math.count.fruit.L2', taskId: FRUIT, area: 'math', params: {} };
  const hero = { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' };
  const before = deepFreeze(Object.assign(clone(m), { hero }));
  const r = R.settleLevelWin(before, inst, 0, AT);
  assert.equal(r.settled, true, r.reason);
  assert.deepEqual(r.state.hero, hero);
  assert.notEqual(r.state.hero, hero, 'copied, not shared');
  assert.notEqual(r.state.hero.outfits, before.hero.outfits);
  assert.equal(r.state.coins, before.coins + 5);
  assert.deepEqual(r.state.furniture, before.furniture);
  assert.equal(S.validateV9(r.state), true);
  assert.equal(R.settleLevelWin(realV4(), inst, 0, AT).reason, 'bad-state', 'a v4 state is not settled any more');
  assert.equal(T.getLevel(inst.levelId).taskId, FRUIT);
});
