'use strict';
// Schema v6 (the wisdom gems and the tree): shape and sense, classify, migration v5 (and older) -> v6, and the gems given
// by a win through settleLevelWin. G07: six gems, each once, never again.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const M = require('../../src/domain/migrate.js');
const R = require('../../src/domain/rewards.js');
const T = require('../../src/domain/tasks.js');
const G = require('../../src/domain/gems.js');
const H = require('../../src/domain/home.js');

const D = '2026-12-18T00:00:00.000Z';
const D2 = '2026-12-20T00:00:00.000Z';
const AT = '2026-12-23T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const clone = (o) => JSON.parse(JSON.stringify(o));
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const lv = (taskId, stars, n) => T.levelIdsOf(taskId).slice(0, n === undefined ? 4 : n).reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars, coinsEarned: S.COINS_BY_STARS[stars] } }), {});
const rec = (taskId, n, date) => { const levelId = taskId + '.L' + n; return { area: T.getLevel(levelId).area, taskId, levelId, instanceId: levelId + '@t-' + n + '-aaaaaa', attempts: 1, date }; };
const v6 = (o) => Object.assign(S.freshSaveV6(), o);
const v7 = (o) => Object.assign(S.freshSaveV9(), o);
const floor = () => { const furniture = [], placements = {}; G.FLOOR_SLOTS.forEach((slot) => { const p = H.CATALOG.find((c) => c.slot === slot); furniture.push(p.id); placements[slot] = p.id; }); return { furniture, placements }; };
// a real-shaped v5 save: fruit won at 2 stars (all four levels), wash-hands only two levels, home half furnished
const realV5 = () => Object.assign(S.freshSaveV5(), {
  coins: 12, stars: 20, furniture: ['rug.rainbow', 'lamp.sun'], placements: { rug: 'rug.rainbow', lamp: 'lamp.sun' },
  levels: Object.assign({}, lv(FRUIT, 2), lv('story.sequence.wash-hands', 3, 2)),
  records: [1, 2, 3, 4].map((n) => rec(FRUIT, n, n < 4 ? D : D2)).concat([rec('story.sequence.wash-hands', 1, D)]),
  hero: { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' },
  migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: 'abcdef12-77', at: D }
});

// ---- shape and sense ----
test('v6: a fresh save is a valid v6 with no gems and the tree not restored; nothing is shared between fresh saves', () => {
  const f = S.freshSaveV6();
  assert.equal(f.schemaVersion, 6); assert.deepEqual(f.gems, {}); assert.deepEqual(f.tree, { restoredOn: null });
  assert.equal(S.validateV6(f), true); assert.equal(S.classify(f), 'v6');
  f.gems.math = {}; f.tree.restoredOn = 'x';
  assert.deepEqual(S.freshSaveV6().gems, {}); assert.deepEqual(S.freshSaveV6().tree, { restoredOn: null });
  assert.equal(S.SAVE_KEY_V6, 'explorer-v6'); assert.equal(S.SAVE_KEY, 'explorer-v9');
});
test('v6: a gem needs a known id, a date, its own source, and (task gems) all four levels won; the home gem needs nothing else', () => {
  const ok = v6({ levels: lv(FRUIT, 1), gems: { math: { date: D, source: 'task:' + FRUIT } } });
  assert.equal(S.validateV6(ok), true);
  const bad = (o) => S.validateV6(v6(o));
  assert.equal(bad({ levels: lv(FRUIT, 1), gems: { math: { date: D, source: 'home' } } }), false, 'wrong source');
  assert.equal(bad({ levels: lv(FRUIT, 1), gems: { math: { date: D, source: 'task:logic.pattern.abab' } } }), false, 'other task');
  assert.equal(bad({ levels: lv(FRUIT, 1, 3), gems: { math: { date: D, source: 'task:' + FRUIT } } }), false, 'only three levels won');
  assert.equal(bad({ gems: { math: { date: D, source: 'task:' + FRUIT } } }), false, 'no levels at all');
  assert.equal(bad({ gems: { ruby: { date: D, source: 'home' } } }), false, 'unknown gem id');
  assert.equal(bad({ gems: { creative: { date: '', source: 'home' } } }), false, 'empty date');
  assert.equal(bad({ gems: { creative: { date: 5, source: 'home' } } }), false, 'date not a string');
  assert.equal(bad({ gems: { creative: 'home' } }), false, 'entry not an object');
  assert.equal(bad({ gems: [] }), false); assert.equal(bad({ gems: null }), false);
  assert.equal(bad({ gems: { creative: { date: D, source: 'home' } } }), true, 'the home gem stands without any piece placed (it is never taken back)');
});
test('v6: the tree: restoredOn is null or a date; a restored tree needs all six gems', () => {
  const six = {}; G.GEM_IDS.forEach((id) => { six[id] = { date: D, source: G.sourceOfGem(id) }; });
  const levels = Object.assign({}, ...Object.keys(G.TASK_GEM).map((t) => lv(t, 1)));
  assert.equal(S.validateV6(v6({ levels, gems: six, tree: { restoredOn: D } })), true);
  assert.equal(S.validateV6(v6({ levels, gems: six, tree: { restoredOn: null } })), true);
  const five = Object.assign({}, six); delete five.creative;
  assert.equal(S.validateV6(v6({ levels, gems: five, tree: { restoredOn: D } })), false);
  assert.equal(S.validateV6(v6({ tree: { restoredOn: '' } })), false);
  assert.equal(S.validateV6(v6({ tree: { restoredOn: 3 } })), false);
  assert.equal(S.validateV6(v6({ tree: null })), false);
  assert.equal(S.validateV6(v6({ tree: undefined })), false);
});
test('v6: classify: v6 / unknown field anywhere (top, gem entry, tree, hero) is unsupported / unknown + broken is damaged / 9 is future / v5 shape claiming 6 is damaged', () => {
  const g = v6({ gems: { creative: { date: D, source: 'home' } } });
  assert.equal(S.classify(g), 'v6');
  assert.equal(S.classify(Object.assign(clone(g), { extra: 1 })), 'unsupported');
  assert.equal(S.classify(Object.assign(clone(g), { gems: { creative: { date: D, source: 'home', note: 'x' } } })), 'unsupported');
  assert.equal(S.classify(Object.assign(clone(g), { tree: { restoredOn: null, glow: 1 } })), 'unsupported');
  assert.equal(S.classify(Object.assign(clone(g), { hero: { gender: null, outfits: [], worn: null, hat: 1 } })), 'unsupported');
  assert.equal(S.classify(Object.assign(clone(g), { extra: 1, gems: { ruby: { date: D, source: 'home' } } })), 'damaged');
  assert.equal(S.classify({ schemaVersion: 10, whatever: 1 }), 'future');
  assert.equal(S.classify(Object.assign(S.freshSaveV5(), { schemaVersion: 6 })), 'damaged');
  assert.equal(S.classify(S.freshSaveV5()), 'v5', 'a v5 stays a v5 (it is read, never written)');
  assert.equal(S.validateV6(S.freshSaveV5()), false); assert.equal(S.validateV5(S.freshSaveV6()), false);
  assert.equal(S.validateV6(v6({ migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, at: D } })), false, 'a note with no source');
  assert.equal(S.validateV6(v6({ migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: 'abcdef12-9', at: D } })), true);
});

// ---- migration ----
test('migrate v5 -> v6: everything is carried over, gems for what is already finished are given (dated by the last record), the tree is not restored', () => {
  const v5 = deepFreeze(realV5()), raw = JSON.stringify(realV5());
  const r = M.migrateV5toV6(v5, raw, AT);
  assert.equal(r.ok, true); assert.equal(S.classify(r.state), 'v6');
  const s = r.state;
  ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero'].forEach((k) => assert.deepEqual(s[k], v5[k], k));
  assert.deepEqual(Object.keys(s.gems), ['math']);
  assert.deepEqual(s.gems.math, { date: D2, source: 'task:' + FRUIT }, 'dated with the last record of the task');
  assert.deepEqual(s.tree, { restoredOn: null });
  assert.deepEqual(s.migration, { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: 'abcdef12-77', v5Fingerprint: S.fingerprint(raw), at: AT });
  assert.notEqual(s.hero, v5.hero); assert.notEqual(s.records, v5.records); assert.notEqual(s.levels[`${FRUIT}.L1`], v5.levels[`${FRUIT}.L1`]);
});
test('migrate v5 -> v6: the original is never changed (deep-frozen input, same text afterwards), same input same output', () => {
  const v5 = realV5(), before = JSON.stringify(v5);
  const a = M.migrateV5toV6(deepFreeze(v5), before, AT), b = M.migrateV5toV6(realV5(), before, AT);
  assert.equal(JSON.stringify(v5), before);
  assert.deepEqual(a.state, b.state);
});
test('migrate v5 -> v6: a fully finished v5 gets every gem it has earned (five tasks and a furnished home); the tree still waits for the finale', () => {
  const f = floor();
  const v5 = Object.assign(S.freshSaveV5(), { levels: Object.assign({}, ...Object.keys(G.TASK_GEM).map((t) => lv(t, 3))), furniture: f.furniture, placements: f.placements });
  const s = M.migrateV5toV6(v5, null, AT).state;
  assert.deepEqual(Object.keys(s.gems).sort(), G.GEM_IDS.slice().sort());
  assert.deepEqual(s.gems.creative, { date: AT, source: 'home' });
  assert.deepEqual(s.gems.language, { date: AT, source: 'task:story.sequence.wash-hands' }, 'no record of the task: the migration time');
  assert.deepEqual(s.tree, { restoredOn: null }); assert.equal(G.complete(s), true);
  assert.equal(S.validateV6(s), true);
});
test('migrate v5 -> v6: an empty v5 gets no gems; a null raw text leaves the note empty only when there were no sources; a valid v6 passes through; garbage fails', () => {
  const s = M.migrateV5toV6(S.freshSaveV5(), null, AT);
  assert.equal(s.ok, true); assert.deepEqual(s.state.gems, {}); assert.equal(s.state.migration, null);
  const v = v6({ coins: 3 }); assert.equal(M.migrateV5toV6(v, null, AT).state, v);
  assert.equal(M.migrateV5toV6(Object.assign(S.freshSaveV5(), { schemaVersion: 6 }), null, AT).ok, false);
  assert.equal(M.migrateV5toV6({ nope: 1 }, null, AT).ok, false);
  assert.equal(M.migrateV5toV6(null, null, AT).ok, false);
  assert.equal(M.migrateV5toV6(S.freshSaveV5(), null, undefined).ok, false);
  assert.equal(M.migrateV5toV6(S.freshSaveV4(), null, AT).ok, false, 'a v4 is not a v5');
});
test('migrate v4, v3, v2, v1 -> v6 in one go: valid v6, the fingerprint of the stored text they start from is kept', () => {
  const v4 = { schemaVersion: 4, coins: 12, stars: 9, furniture: ['rug.rainbow'], records: [rec(FRUIT, 1, D)], levels: lv(FRUIT, 2), certificates: [], placements: { rug: 'rug.rainbow' }, migration: null };
  const r4 = M.migrateV4toV6(v4, JSON.stringify(v4), AT);
  assert.equal(S.classify(r4.state), 'v6'); assert.equal(r4.state.migration.v4Fingerprint, S.fingerprint(JSON.stringify(v4))); assert.equal(r4.state.migration.v5Fingerprint, null);
  assert.deepEqual(Object.keys(r4.state.gems), ['math']);
  const v1 = { coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }], furniture: [] };
  const r1 = M.migrateV1toV6(v1, JSON.stringify(v1), AT);
  assert.equal(S.classify(r1.state), 'v6'); assert.equal(r1.state.migration.v1Fingerprint, S.fingerprint(JSON.stringify(v1))); assert.deepEqual(r1.state.gems, {});
  const v3 = { schemaVersion: 3, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], certificates: [], migration: null };
  assert.equal(S.classify(M.migrateV3toV6(v3, null, AT).state), 'v6');
  const v2 = { schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null };
  assert.equal(S.classify(M.migrateV2toV6(v2, null, AT).state), 'v6');
  assert.equal(M.migrateV4toV6({ bad: 1 }, null, AT).ok, false);
});

// ---- gems through a win (settleLevelWin) ----
const inst = (levelId, n) => ({ instanceId: levelId + '@t-' + (n || 1) + '-bbbbbb', levelId, taskId: T.getLevel(levelId).taskId, area: T.getLevel(levelId).area, params: {} });
test('a win of the last unfinished level gives the gem in the same state change (with coins, stars, record); earlier wins give none', () => {
  let s = v7({}), n = 0;
  const ids = T.levelIdsOf(FRUIT);
  ids.forEach((id, i) => {
    const r = R.settleLevelWin(deepFreeze(clone(s)), inst(id, ++n), 2, D);   // 2 wrong = 1 star: finishing is enough
    assert.equal(r.settled, true, r.reason);
    s = r.state;
    if (i < 3) { assert.equal(r.gem, null); assert.deepEqual(s.gems, {}); }
    else {
      assert.deepEqual(r.gem, { id: 'math', change: 'new' });
      assert.deepEqual(s.gems.math, { date: D, source: 'task:' + FRUIT });
      assert.deepEqual(s.certificates, [], 'one star each: a gem but no certificate (the two rewards are separate)');
      assert.equal(s.records.length, 4);
    }
  });
  assert.equal(S.validateV9(s), true);
});
test('G07: replaying never gives the gem again, never changes its date; 3 stars on top gives the certificate but still no second gem', () => {
  let s = v7({}), n = 0;
  T.levelIdsOf('logic.pattern.abab').forEach((id) => { s = R.settleLevelWin(s, inst(id, ++n), 2, D).state; });
  assert.equal(s.gems.cognition.date, D);
  let gems = 0;
  T.levelIdsOf('logic.pattern.abab').forEach((id) => { const r = R.settleLevelWin(s, inst(id, ++n), 0, D2); if (r.gem) gems++; s = r.state; });
  assert.equal(gems, 0); assert.equal(s.gems.cognition.date, D); assert.equal(Object.keys(s.gems).length, 1);
  assert.equal(s.certificates.length, 1, 'the certificate came with the 3-star replays');
  assert.equal(R.settleLevelWin(s, { instanceId: s.records[0].instanceId, levelId: s.records[0].levelId, taskId: s.records[0].taskId, area: s.records[0].area, params: {} }, 0, D2).reason, 'duplicate');
});
test('a win never changes the other gems, the tree, or other fields; a failed round or a duplicate leaves the gems alone', () => {
  const start = v7({ gems: { creative: { date: D, source: 'home' } }, tree: { restoredOn: null } });
  const r = R.settleLevelWin(deepFreeze(clone(start)), inst('math.count.fruit.L1', 1), 0, D2);
  assert.deepEqual(r.state.gems, start.gems); assert.deepEqual(r.state.tree, start.tree); assert.notEqual(r.state.gems, start.gems);
  const f = R.settleLevelWin(start, inst('math.count.fruit.L1', 2), 3, D2);
  assert.equal(f.settled, false); assert.equal(f.gem, null); assert.equal(f.state, start);
});
test('a v5 state is no longer settled (bad-state); a v6 state with a broken gem is not settled either', () => {
  assert.equal(R.settleLevelWin(S.freshSaveV5(), inst('math.count.fruit.L1', 1), 0, D).reason, 'bad-state');
  assert.equal(R.settleLevelWin(v7({ gems: { math: { date: D, source: 'home' } } }), inst('math.count.fruit.L1', 1), 0, D).reason, 'bad-state');
});
