'use strict';
// Migration v8 (and older) -> v9. The hard promise: nothing a child earned gets smaller or disappears (coins, stars, records, levels,
// certificates, gems, tree, furniture, placements, wardrobe, chapter flags). New: `song` = null. And the old home gem ends: a child whose v8
// save shows a furnished home and no creative gem gets it now, once; from v9 on furnishing gives nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const M = require('../../src/domain/migrate.js');
const T = require('../../src/domain/tasks.js');
const G = require('../../src/domain/gems.js');
const H = require('../../src/domain/home.js');

const D = '2026-12-18T00:00:00.000Z', D2 = '2026-12-20T00:00:00.000Z', AT = '2026-12-29T00:00:00.000Z';
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const lv = (taskId, stars) => T.levelIdsOf(taskId).reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars, coinsEarned: S.COINS_BY_STARS[stars] } }), {});
const floor = () => { const furniture = [], placements = {}; G.FLOOR_SLOTS.forEach((slot) => { const p = H.CATALOG.find((c) => c.slot === slot); furniture.push(p.id); placements[slot] = p.id; }); return { furniture, placements }; };
const KEEP = ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'tree'];
const CH = (a, b) => ({ ceremonyDone: a, mainlineCeremonyDone: b });

// The five kinds of v8 save of the work order: A new, B before chapter 6 (chapters 1 to 5 done), C old chapter 6 half played, D old chapter 6 done (with its gem and ceremony),
// E home furnished before the update but no gem in the save.
const v8 = (o) => Object.assign(S.freshSaveV8(), o);
const upTo5 = () => ['math.count.fruit', 'story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life'];
const chapters1to5 = () => Object.assign({}, ...upTo5().map((t) => lv(t, 2)));
const gems1to5 = () => ({ math: { date: D, source: 'task:math.count.fruit' }, cognition: { date: D, source: 'chapter:story.forest.return-home' }, language: { date: D, source: 'chapter:story.storyhouse.complete-stories' },
  social: { date: D, source: 'chapter:story.garden.help-friends' }, nature: { date: D, source: 'chapter:story.farm.care-life' } });
const KINDS = {
  A: () => v8({}),
  B: () => v8({ coins: 80, stars: 90, levels: chapters1to5(), gems: gems1to5(), story: { prologueSeen: true, chapters: { ch01: CH(D, null), ch02: CH(D, D), ch05: CH(null, D2) } } }),
  C: () => v8({ coins: 95, stars: 100, levels: Object.assign(chapters1to5(), { 'home.make-together.L1': { bestStars: 3, coinsEarned: 5 }, 'home.make-together.L2': { bestStars: 1, coinsEarned: 1 }, 'home.make-together.L3': { bestStars: 2, coinsEarned: 3 } }), gems: gems1to5() }),
  D: () => { const f = floor(); return v8({ coins: 140, stars: 150, furniture: f.furniture, placements: f.placements,
    levels: Object.assign(chapters1to5(), lv('home.make-together', 3), lv('cloudhouse.restore-star', 1)),
    gems: Object.assign(gems1to5(), { creative: { date: D2, source: 'chapter:home.make-together' } }), tree: { restoredOn: D2 },
    certificates: [{ taskId: 'home.make-together', date: D2 }],
    story: { prologueSeen: true, chapters: { ch06: CH(null, D2), ch07: CH(null, D2) } } }); },
  E: () => { const f = floor(); return v8({ coins: 60, stars: 70, furniture: f.furniture, placements: f.placements, levels: chapters1to5(), gems: gems1to5() }); }
};

test('v8 -> v9: every earned field of the five kinds of save is copied exactly (deepEqual), nothing shared, the input untouched; song = null; the same text gives the same save twice', () => {
  Object.keys(KINDS).forEach((k) => {
    const src = KINDS[k](), raw = JSON.stringify(src);
    assert.equal(S.classify(src), 'v8', k);
    const r = M.migrateV8toV9(deepFreeze(KINDS[k]()), raw, AT);
    assert.equal(r.ok, true, k);
    const s = r.state;
    assert.equal(S.classify(s), 'v9', k); assert.equal(s.song, null);
    KEEP.forEach((f) => assert.deepEqual(s[f], src[f], k + ' ' + f));
    assert.deepEqual(s.story, src.story, k + ' story (every chapter flag as it was)');
    Object.keys(src.gems).forEach((g) => assert.deepEqual(s.gems[g], src.gems[g], k + ' gem ' + g));
    assert.equal(s.migration.v8Fingerprint, S.fingerprint(raw), k + ' the v8 text is fingerprinted');
    assert.deepEqual(M.migrateV8toV9(KINDS[k](), raw, AT).state, s, k + ' again');
    assert.notEqual(s.levels, src.levels); assert.notEqual(s.gems, src.gems);
  });
});

test('v8 -> v9: E - a home furnished before the update and no gem in the save gets the purple gem once (source home); nothing else changes', () => {
  const src = KINDS.E(), r = M.migrateV8toV9(src, JSON.stringify(src), AT);
  assert.deepEqual(r.state.gems.creative, { date: AT, source: 'home' });
  assert.equal(Object.keys(r.state.gems).length, Object.keys(src.gems).length + 1);
  // loading it again (the v9 text) does not give it a second time or change its date
  const again = M.migrateV8toV9(r.state, JSON.stringify(r.state), '2027-02-02T00:00:00.000Z');
  assert.equal(again.state, r.state, 'a valid v9 comes back as the very same object');
  assert.deepEqual(again.state.gems.creative, { date: AT, source: 'home' });
});

test('v8 -> v9: a gem already there is never replaced or given twice (D has the chapter gem and a furnished home; A, B, C have none and no furnished home)', () => {
  const d = M.migrateV8toV9(KINDS.D(), null, AT).state;
  assert.deepEqual(d.gems.creative, { date: D2, source: 'chapter:home.make-together' });
  ['A', 'B', 'C'].forEach((k) => assert.equal(Object.prototype.hasOwnProperty.call(M.migrateV8toV9(KINDS[k](), null, AT).state.gems, 'creative'), false, k));
  const homeGem = KINDS.E(); homeGem.gems.creative = { date: D, source: 'home' };
  assert.deepEqual(M.migrateV8toV9(homeGem, null, AT).state.gems.creative, { date: D, source: 'home' });
});

test('v8 -> v9: a home with four of the five floor places furnished gets no gem', () => {
  const f = floor(), p = Object.assign({}, f.placements); delete p.lamp;
  const s = v8({ furniture: f.furniture, placements: p });
  assert.equal(Object.prototype.hasOwnProperty.call(M.migrateV8toV9(s, null, AT).state.gems, 'creative'), false);
});

test('v8 -> v9: refuses what is not a v8 (not an object, a damaged v8, no clock) and passes a valid v9 through', () => {
  assert.equal(M.migrateV8toV9(null, null, AT).ok, false);
  assert.equal(M.migrateV8toV9({ nope: 1 }, null, AT).ok, false);
  assert.equal(M.migrateV8toV9(S.freshSaveV8(), null, undefined).ok, false);
  assert.equal(M.migrateV8toV9(Object.assign(S.freshSaveV8(), { coins: -1 }), null, AT).ok, false);
  assert.equal(M.migrateV8toV9(S.freshSaveV7(), null, AT).ok, false, 'a v7 is not a v8');
  const v9 = S.freshSaveV9(); assert.equal(M.migrateV8toV9(v9, null, AT).state, v9);
  assert.equal(M.migrateV8toV9(Object.assign(S.freshSaveV9(), { coins: -1 }), null, AT).ok, false);
});

test('older saves migrate to v9 in one go (v7 .. v1 -> v9): valid v9, the furnished-home gem of an old save is still given', () => {
  const f = floor();
  const v7 = Object.assign(S.freshSaveV7(), { coins: 9, furniture: f.furniture, placements: f.placements, gems: { creative: { date: D, source: 'home' } } });
  ['migrateV7toV9', 'migrateV6toV9', 'migrateV5toV9', 'migrateV4toV9', 'migrateV3toV9', 'migrateV2toV9', 'migrateV1toV9'].forEach((n) => assert.equal(typeof M[n], 'function', n));
  const r = M.migrateV7toV9(v7, JSON.stringify(v7), AT);
  assert.equal(r.ok, true); assert.equal(S.classify(r.state), 'v9'); assert.equal(r.state.coins, 9);
  assert.deepEqual(r.state.gems.creative, { date: D, source: 'home' });
  assert.equal(r.state.migration.v7Fingerprint, S.fingerprint(JSON.stringify(v7)));
  const fresh6 = M.migrateV6toV9(S.freshSaveV6(), JSON.stringify(S.freshSaveV6()), AT, undefined);
  assert.equal(fresh6.ok, true); assert.equal(S.classify(fresh6.state), 'v9');
});

test('v8 -> v9 never makes a save smaller: for random v8 saves every number and list is at least what it was', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 200; i++) {
    const tasksDone = upTo5().filter(() => rnd() < 0.6), levels = Object.assign({}, ...tasksDone.map((t) => lv(t, 1 + Math.floor(rnd() * 3))));
    const home = rnd() < 0.5 ? floor() : { furniture: [], placements: {} };
    const gems = {}; tasksDone.forEach((t) => { const g = Object.keys(gems1to5()).find((id) => gems1to5()[id].source.endsWith(t)); if (g) gems[g] = gems1to5()[g]; });
    const src = v8({ coins: Math.floor(rnd() * 500), stars: Math.floor(rnd() * 500), levels, gems, furniture: home.furniture, placements: home.placements });
    if (S.classify(src) !== 'v8') continue;
    const out = M.migrateV8toV9(src, JSON.stringify(src), AT).state;
    assert.ok(out.coins >= src.coins && out.stars >= src.stars);
    assert.ok(Object.keys(src.levels).every((k) => out.levels[k].bestStars >= src.levels[k].bestStars));
    assert.ok(Object.keys(src.gems).every((k) => out.gems[k]));
    assert.ok(out.furniture.length >= src.furniture.length && out.records.length >= src.records.length);
  }
});
