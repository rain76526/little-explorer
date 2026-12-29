'use strict';
// (the five old saves are built the way migrate-v9.test.js builds them)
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

const SG = require('../../src/domain/song.js');
const MS = require('../../src/storage/save-store.js');

const v9 = (k) => { const src = KINDS[k](); return M.migrateV8toV9(src, JSON.stringify(src), AT).state; };
const GOOD = ['bell', 'bell', 'drum', 'shaker', 'clap', 'drum'];
const spyStore = () => { const w = []; return { writes: w, save: (s) => { w.push(s); return S.validateV9(s) ? 'saved' : 'failed'; } }; };

test('saveSong: on every kind of old save only `song` changes; every other field is the very same value; the store is asked to write once', () => {
  Object.keys(KINDS).forEach((k) => {
    const before = deepFreeze(v9(k)), snap = JSON.stringify(before), st = spyStore();
    assert.equal(SG.read(before), null, k + ': an old save has no song');
    const r = SG.saveSong(st, before, GOOD);
    assert.equal(r.saved, 'saved'); assert.equal(st.writes.length, 1);
    assert.deepEqual(r.state.song, GOOD);
    Object.keys(before).filter((f) => f !== 'song').forEach((f) => { assert.equal(r.state[f], before[f], k + ' ' + f + ' is the same value'); assert.deepEqual(r.state[f], JSON.parse(snap)[f], k + ' ' + f); });
    assert.deepEqual(Object.keys(r.state).sort(), Object.keys(before).sort(), k + ' no field added or taken');
    assert.equal(JSON.stringify(before), snap, k + ' the input is untouched');
    assert.equal(S.classify(r.state), 'v9', k + ' still a valid v9 save');
    assert.deepEqual(SG.read(r.state), GOOD);
  });
});

test('saveSong: a second song replaces the first; the song is a copy (changing the list afterwards changes nothing)', () => {
  const st = spyStore(), a = SG.saveSong(st, v9('B'), GOOD).state;
  const mine = ['clap', 'clap', 'clap', 'clap', 'clap', 'clap'], b = SG.saveSong(st, a, mine);
  mine[0] = 'bell';
  assert.deepEqual(b.state.song, ['clap', 'clap', 'clap', 'clap', 'clap', 'clap']);
  const g = GOOD.slice(); const c = SG.saveSong(st, b.state, g); g[0] = 'drum'; assert.equal(c.state.song[0], 'bell');
});

test('a wrong or missing song never raises an error and never damages a save: read gives null, the default song is used, nothing is written', () => {
  const bad = [undefined, null, 'bell', 5, {}, [], ['bell'], GOOD.concat(['bell']), GOOD.slice(0, 5), ['bell', 'bell', 'bell', 'bell', 'bell', 'piano'], [1, 2, 3, 4, 5, 6], ['bell', 'bell', 'bell', 'bell', 'bell', null]];
  bad.forEach((b) => {
    const s = Object.assign({}, v9('A'), { song: b });
    assert.equal(S.classify(s), 'v9', 'a save with this song is not damaged: ' + JSON.stringify(b));
    assert.equal(SG.read(s), null); assert.deepEqual(SG.current(s), SG.defaultSong());
    const st = spyStore(), r = SG.saveSong(st, v9('A'), b);
    assert.equal(r.saved, null); assert.equal(st.writes.length, 0); assert.equal(r.state.song, null);
  });
  assert.doesNotThrow(() => { SG.read(undefined); SG.read(null); SG.read(5); SG.current(null); SG.kinds(undefined); SG.withSong(null, GOOD); });
  const noField = v9('A'); delete noField.song;
  assert.equal(SG.read(noField), null);
});

test('a store that cannot write: the state stays as it was and the answer says why (no error)', () => {
  const failing = { save: () => 'failed' }, blocked = { save: () => 'blocked' }, throwing = { save: () => { throw new Error('x'); } };
  [failing, blocked, throwing].forEach((s) => { const a = v9('C'), r = SG.saveSong(s, a, GOOD); assert.equal(r.state, a); assert.ok(r.saved === 'failed' || r.saved === 'blocked'); });
  assert.equal(SG.saveSong(null, v9('C'), GOOD).saved, null);
});

test('the default song is bell, shaker, drum, clap, drum, clap; kinds() lists the instruments a song uses', () => {
  assert.deepEqual(SG.defaultSong(), ['bell', 'shaker', 'drum', 'clap', 'drum', 'clap']);
  assert.deepEqual(SG.kinds(GOOD), ['bell', 'drum', 'shaker', 'clap']);
  assert.deepEqual(SG.kinds(['bell', 'bell', 'bell', 'bell', 'bell', 'bell']), ['bell']);
  assert.deepEqual(SG.kinds(['x']), []);
  const d = SG.defaultSong(); d[0] = 'clap'; assert.equal(SG.defaultSong()[0], 'bell', 'a copy every time');
});

test('through the real store: a fresh save, a win-free song save, a reload gives the song back and everything else as it was', () => {
  const { createSaveStore } = require('../../src/storage/save-store.js');
  const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
  Object.keys(KINDS).forEach((k) => {
    const a = createMemoryAdapter({ 'explorer-v8': JSON.stringify(KINDS[k]()) });
    let clock = 9000000; const mk = () => createSaveStore(a, { now: () => clock++ });
    const store = mk(), first = store.load();
    assert.ok(['ok', 'migrated-pending'].includes(first.status), k + ' ' + first.status); assert.equal(SG.read(first.state), null, k);
    const r = SG.saveSong(store, first.state, GOOD);
    assert.equal(r.saved, 'saved', k);
    const again = mk().load();
    assert.equal(again.status, 'ok', k);
    assert.deepEqual(SG.read(again.state), GOOD, k);
    Object.keys(first.state).filter((f) => f !== 'song').forEach((f) => assert.deepEqual(again.state[f], first.state[f], k + ' ' + f));
  });
});
