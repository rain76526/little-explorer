'use strict';
// Migration v6 (and older) -> v7. The promise: every field a child earned comes over exactly as it was (stars, coins,
// records, levels, gems, tree, wardrobe, home); only `story` is new, and the ceremony of a chapter whose gem the child
// already holds counts as done (they saw the old flash, nobody replays it). The opening is shown once to everybody.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const M = require('../../src/domain/migrate.js');
const T = require('../../src/domain/tasks.js');
const G = require('../../src/domain/gems.js');
const H = require('../../src/domain/home.js');

const D = '2026-12-18T00:00:00.000Z', D2 = '2026-12-20T00:00:00.000Z', AT = '2026-12-24T00:00:00.000Z';
const FRUIT = 'math.count.fruit', WASH = 'story.sequence.wash-hands';
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const lv = (taskId, stars, n) => T.levelIdsOf(taskId).slice(0, n === undefined ? 4 : n).reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars, coinsEarned: S.COINS_BY_STARS[stars] } }), {});
const rec = (taskId, n, date) => { const levelId = taskId + '.L' + n; return { area: T.getLevel(levelId).area, taskId, levelId, instanceId: levelId + '@t-' + n + '-aaaaaa', attempts: 1, date }; };
const floor = () => { const furniture = [], placements = {}; G.FLOOR_SLOTS.forEach((slot) => { const p = H.CATALOG.find((c) => c.slot === slot); furniture.push(p.id); placements[slot] = p.id; }); return { furniture, placements }; };
// a real-shaped v6: fruit won (gem math), wash-hands half, a wardrobe, a half furnished home, one chapter-less gem too
const realV6 = () => {
  const s = Object.assign(S.freshSaveV6(), {
    coins: 31, stars: 44, furniture: ['rug.rainbow', 'lamp.sun'], placements: { rug: 'rug.rainbow', lamp: 'lamp.sun' },
    levels: Object.assign({}, lv(FRUIT, 2), lv(WASH, 3, 2)),
    records: [1, 2, 3, 4].map((n) => rec(FRUIT, n, D2)).concat([rec(WASH, 1, D)]),
    certificates: [],
    hero: { gender: 'boy', outfits: ['knight-a', 'knight-b'], worn: 'knight-b' },
    migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: 'abcdef12-77', v5Fingerprint: '12345678-90', at: D }
  });
  s.gems = { math: { date: D2, source: 'task:' + FRUIT } };
  return s;
};

test('v6 -> v7: every earned field comes over exactly (deepEqual), story is added, the input is untouched', () => {
  const v6 = deepFreeze(realV6()), raw = JSON.stringify(realV6());
  const r = M.migrateV6toV7(v6, raw, AT);
  assert.equal(r.ok, true); assert.equal(S.classify(r.state), 'v7');
  const s = r.state;
  ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'gems', 'tree'].forEach((k) => assert.deepEqual(s[k], v6[k], k));
  assert.equal(s.schemaVersion, 7);
  assert.deepEqual(s.migration, { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: 'abcdef12-77', v5Fingerprint: '12345678-90', v6Fingerprint: S.fingerprint(raw), at: AT });
  assert.deepEqual(Object.keys(s).sort(), S.freshSaveV7 ? Object.keys(S.freshSaveV7()).sort() : []);
  ['hero', 'records', 'levels', 'gems', 'tree', 'placements', 'furniture'].forEach((k) => assert.notEqual(s[k], v6[k], k + ' is a copy'));
  assert.notEqual(s.levels[FRUIT + '.L1'], v6.levels[FRUIT + '.L1']); assert.notEqual(s.gems.math, v6.gems.math);
});

test('v6 -> v7: the chapter of a gem the child holds is marked done (migration time); chapters without the gem get no entry; the opening is not seen', () => {
  const s = M.migrateV6toV7(realV6(), null, AT).state;
  assert.deepEqual(s.story, { prologueSeen: false, chapters: { ch01: { ceremonyDone: AT } } });
});

test('v6 -> v7: a fully finished v6 (all five task gems + creative + restored tree): five chapters done, nothing else changes', () => {
  const f = floor(), six = {};
  const v6 = Object.assign(S.freshSaveV6(), { levels: Object.assign({}, ...Object.keys(G.TASK_GEM).map((t) => lv(t, 3))), furniture: f.furniture, placements: f.placements });
  G.GEM_IDS.forEach((id) => { six[id] = { date: D, source: G.sourceOfGem(id) }; });
  v6.gems = six; v6.tree = { restoredOn: D2 };
  assert.equal(S.classify(v6), 'v6');
  const s = M.migrateV6toV7(deepFreeze(v6), null, AT).state;
  assert.deepEqual(Object.keys(s.story.chapters), ['ch01', 'ch02', 'ch03', 'ch04', 'ch05']);
  Object.values(s.story.chapters).forEach((c) => assert.deepEqual(c, { ceremonyDone: AT }));
  assert.deepEqual(s.gems, v6.gems); assert.deepEqual(s.tree, v6.tree); assert.deepEqual(s.levels, v6.levels);
  assert.equal(s.story.prologueSeen, false);
});

test('v6 -> v7: the creative gem alone makes no chapter entry (it belongs to no chapter)', () => {
  const v6 = Object.assign(S.freshSaveV6(), { gems: { creative: { date: D, source: 'home' } } });
  assert.deepEqual(M.migrateV6toV7(v6, null, AT).state.story.chapters, {});
});

test('v6 -> v7: the chapter table is data (a custom table decides which chapters get an entry)', () => {
  const lvl = lv(FRUIT, 1);
  const v6 = Object.assign(S.freshSaveV6(), { levels: lvl, gems: { math: { date: D, source: 'task:' + FRUIT } } });
  const s = M.migrateV6toV7(v6, null, AT, [{ id: 'ch07', gemId: 'math', levelIds: Object.keys(lvl) }]).state;
  assert.deepEqual(s.story.chapters, { ch07: { ceremonyDone: AT } });
  assert.equal(S.classify(s), 'v7');
});

test('v6 -> v7: same input same output; running it on its own output changes nothing (idempotent); the same object comes back', () => {
  const raw = JSON.stringify(realV6());
  const a = M.migrateV6toV7(realV6(), raw, AT), b = M.migrateV6toV7(realV6(), raw, AT);
  assert.deepEqual(a.state, b.state);
  const again = M.migrateV6toV7(a.state, JSON.stringify(a.state), '2027-01-01T00:00:00.000Z');
  assert.equal(again.ok, true); assert.equal(again.state, a.state);
});

test('v6 -> v7: an empty v6 gets an empty story and no migration note when nothing names a source; garbage and a missing clock fail', () => {
  const s = M.migrateV6toV7(S.freshSaveV6(), null, AT);
  assert.equal(s.ok, true); assert.deepEqual(s.state.story, { prologueSeen: false, chapters: {} }); assert.equal(s.state.migration, null);
  assert.equal(M.migrateV6toV7(Object.assign(S.freshSaveV6(), { gems: { ruby: {} } }), null, AT).ok, false);
  assert.equal(M.migrateV6toV7({ nope: 1 }, null, AT).ok, false);
  assert.equal(M.migrateV6toV7(null, null, AT).ok, false);
  assert.equal(M.migrateV6toV7(S.freshSaveV6(), null, undefined).ok, false);
  assert.equal(M.migrateV6toV7(Object.assign(S.freshSaveV6(), { schemaVersion: 7 }), null, AT).ok, false, 'a v6 shape claiming 7 is not a v7');
});

test('older chains reach v7 with the same promises: v5, v4, v3, v2, v1 -> v7', () => {
  const v5 = Object.assign(S.freshSaveV5(), { coins: 9, stars: 3, levels: lv(FRUIT, 1), records: [rec(FRUIT, 1, D)], hero: { gender: 'girl', outfits: [], worn: null } });
  const r = M.migrateV5toV7(v5, JSON.stringify(v5), AT);
  assert.equal(r.ok, true); assert.equal(S.classify(r.state), 'v7');
  assert.deepEqual(r.state.levels, v5.levels); assert.equal(r.state.coins, 9);
  assert.ok(r.state.gems.math, 'the v5->v6 step still gives the gem');
  assert.deepEqual(r.state.story.chapters, { ch01: { ceremonyDone: AT } });
  assert.equal(r.state.migration.v5Fingerprint, S.fingerprint(JSON.stringify(v5)));
  ['V4', 'V3', 'V2', 'V1'].forEach((k) => assert.equal(typeof M['migrate' + k + 'toV7'], 'function', k));
  const v1 = { coins: 4, stars: 2, records: [], furniture: [] };
  const r1 = M.migrateV1toV7(v1, JSON.stringify(v1), AT);
  assert.equal(r1.ok, true); assert.equal(S.classify(r1.state), 'v7'); assert.equal(r1.state.coins, 4);
});
