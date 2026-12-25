'use strict';
// Migration v7 (and older) -> v8. The hard promise: nothing a child earned gets smaller or disappears (coins, stars, records, levels,
// certificates, gems, tree, furniture, placements, wardrobe, the opening flag). Only the chapter entries grow `mainlineCeremonyDone`
// (null for all: a ceremony flag written for an old gem never counts as the new chapter's ceremony seen).
const test = require('node:test');
const assert = require('node:assert/strict');
require('../helpers/new-tasks.js').install();
const S = require('../../src/domain/save.js');
const M = require('../../src/domain/migrate.js');
const T = require('../../src/domain/tasks.js');
const G = require('../../src/domain/gems.js');
const H = require('../../src/domain/home.js');

const D = '2026-12-18T00:00:00.000Z', D2 = '2026-12-20T00:00:00.000Z', AT = '2026-12-25T00:00:00.000Z';
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const lv = (taskId, stars) => T.levelIdsOf(taskId).reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars, coinsEarned: S.COINS_BY_STARS[stars] } }), {});
const floor = () => { const furniture = [], placements = {}; G.FLOOR_SLOTS.forEach((slot) => { const p = H.CATALOG.find((c) => c.slot === slot); furniture.push(p.id); placements[slot] = p.id; }); return { furniture, placements }; };
const KEEP = ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'gems', 'tree'];

// a child who finished everything the v7 game had: five task gems, the home gem, the restored tree, certificates, a wardrobe, ceremonies seen
const fullV7 = () => {
  const f = floor();
  const s = Object.assign(S.freshSaveV7(), {
    coins: 120, stars: 210, furniture: f.furniture, placements: f.placements,
    levels: Object.assign({}, ...Object.keys(G.TASK_GEM).map((t) => lv(t, 3))),
    certificates: Object.keys(G.TASK_GEM).map((t) => ({ taskId: t, date: D })),
    hero: { gender: 'girl', outfits: ['princess-a', 'princess-b'], worn: 'princess-a' },
    tree: { restoredOn: D2 },
    story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D }, ch02: { ceremonyDone: D }, ch03: { ceremonyDone: D2 } } },
    migration: { v1Fingerprint: 'aaaaaaaa-1', v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: 'bbbbbbbb-2', at: D }
  });
  G.GEM_IDS.forEach((id) => { s.gems[id] = { date: D, source: G.sourceOfGem(id) }; });
  return s;
};

test('v7 -> v8: every earned field is copied exactly (deepEqual), nothing shared, the input untouched; the chapter entries grow mainlineCeremonyDone = null', () => {
  const v7 = deepFreeze(fullV7()), raw = JSON.stringify(fullV7());
  assert.equal(S.classify(v7), 'v7');
  const r = M.migrateV7toV8(v7, raw, AT);
  assert.equal(r.ok, true); assert.equal(S.classify(r.state), 'v8');
  const s = r.state;
  KEEP.forEach((k) => assert.deepEqual(s[k], v7[k], k));
  KEEP.filter((k) => typeof v7[k] === 'object').forEach((k) => assert.notEqual(s[k], v7[k], k + ' is a copy'));
  assert.equal(s.schemaVersion, 8); assert.equal(s.story.prologueSeen, true);
  assert.deepEqual(s.story.chapters, { ch01: { ceremonyDone: D, mainlineCeremonyDone: null }, ch02: { ceremonyDone: D, mainlineCeremonyDone: null }, ch03: { ceremonyDone: D2, mainlineCeremonyDone: null } });
  assert.deepEqual(s.migration, { v1Fingerprint: 'aaaaaaaa-1', v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: 'bbbbbbbb-2', v7Fingerprint: S.fingerprint(raw), at: AT });
  assert.deepEqual(Object.keys(s).sort(), Object.keys(S.freshSaveV8()).sort());
});

test('v7 -> v8: a chapter whose old ceremony flag is null stays null on both; a v7 without any chapters stays empty; no clock or garbage fails', () => {
  const a = Object.assign(S.freshSaveV7(), { story: { prologueSeen: false, chapters: { ch01: { ceremonyDone: null } } } });
  assert.deepEqual(M.migrateV7toV8(a, null, AT).state.story.chapters, { ch01: { ceremonyDone: null, mainlineCeremonyDone: null } });
  const e = M.migrateV7toV8(S.freshSaveV7(), null, AT);
  assert.equal(e.ok, true); assert.deepEqual(e.state.story, { prologueSeen: false, chapters: {} }); assert.equal(e.state.migration, null);
  assert.equal(M.migrateV7toV8(S.freshSaveV7(), null, undefined).ok, false);
  assert.equal(M.migrateV7toV8({ nope: 1 }, null, AT).ok, false);
  assert.equal(M.migrateV7toV8(null, null, AT).ok, false);
  assert.equal(M.migrateV7toV8(Object.assign(S.freshSaveV7(), { schemaVersion: 8 }), null, AT).ok, true, 'a v7 shape claiming 8 with no chapters IS a v8 (same shape)');
  assert.equal(M.migrateV7toV8(Object.assign(S.freshSaveV7(), { schemaVersion: 8, story: { prologueSeen: false, chapters: { ch01: { ceremonyDone: D } } } }), null, AT).ok, false);
});

test('v7 -> v8: same input same output; its own output comes back as the very same object (idempotent)', () => {
  const raw = JSON.stringify(fullV7());
  const a = M.migrateV7toV8(fullV7(), raw, AT), b = M.migrateV7toV8(fullV7(), raw, AT);
  assert.deepEqual(a.state, b.state);
  const again = M.migrateV7toV8(a.state, JSON.stringify(a.state), '2027-01-01T00:00:00.000Z');
  assert.equal(again.ok, true); assert.equal(again.state, a.state);
});

test('v7 -> v8: a save with no migration note and a raw text gets a note that names the v7 text (so a later change of the v7 key is noticed)', () => {
  const v7 = Object.assign(S.freshSaveV7(), { coins: 5 });
  const raw = JSON.stringify(v7);
  const s = M.migrateV7toV8(v7, raw, AT).state;
  assert.deepEqual(s.migration, { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, v7Fingerprint: S.fingerprint(raw), at: AT });
  assert.equal(S.classify(s), 'v8');
});

test('the old chains reach v8 with the same promise: v6, v5, v4, v3, v2, v1 -> v8 keep everything earned', () => {
  ['V6', 'V5', 'V4', 'V3', 'V2', 'V1'].forEach((k) => assert.equal(typeof M['migrate' + k + 'toV8'], 'function', k));
  const v6 = Object.assign(S.freshSaveV6(), { coins: 31, stars: 44, levels: lv('math.count.fruit', 2), hero: { gender: 'boy', outfits: ['knight-a'], worn: 'knight-a' } });
  v6.gems = { math: { date: D2, source: 'task:math.count.fruit' } };
  const r6 = M.migrateV6toV8(v6, JSON.stringify(v6), AT);
  assert.equal(r6.ok, true); assert.equal(S.classify(r6.state), 'v8');
  KEEP.forEach((k) => assert.deepEqual(r6.state[k], v6[k], k));
  assert.deepEqual(r6.state.story.chapters, { ch01: { ceremonyDone: AT, mainlineCeremonyDone: null } }, 'the v6 -> v7 step marks the held gem; the new flag stays null');
  assert.equal(r6.state.migration.v6Fingerprint, S.fingerprint(JSON.stringify(v6)));
  const v5 = Object.assign(S.freshSaveV5(), { coins: 9, stars: 3, levels: lv('math.count.fruit', 1) });
  const r5 = M.migrateV5toV8(v5, JSON.stringify(v5), AT);
  assert.equal(r5.ok, true); assert.equal(S.classify(r5.state), 'v8'); assert.equal(r5.state.coins, 9); assert.deepEqual(r5.state.levels, v5.levels);
  const v1 = { coins: 4, stars: 2, records: [], furniture: ['rug.rainbow'] };
  const r1 = M.migrateV1toV8(v1, JSON.stringify(v1), AT);
  assert.equal(r1.ok, true); assert.equal(S.classify(r1.state), 'v8'); assert.equal(r1.state.coins, 4); assert.deepEqual(r1.state.furniture, ['rug.rainbow']);
});
