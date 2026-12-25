'use strict';
// The mainline chapters and the gems: where a chapter's gem comes from, never a second one, the two ceremony flags (chapter 1 looks at
// ceremonyDone, later chapters at mainlineCeremonyDone only), and a win through rewards.settleLevelWin with the new tasks.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../helpers/new-tasks.js').install();
const G = require('../../src/domain/gems.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');
const R = require('../../src/domain/rewards.js');

const D = '2026-12-25T00:00:00.000Z', D2 = '2026-12-26T00:00:00.000Z';
const FRUIT = 'math.count.fruit', FOREST = 'story.forest.return-home', HOUSE = 'story.storyhouse.complete-stories', HOMEMAKE = 'home.make-together';
const TABLE = [
  { id: 'ch01', gemId: 'math', levelIds: T.levelIdsOf(FRUIT) },
  { id: 'ch02', gemId: 'cognition', levelIds: T.levelIdsOf(FOREST) },
  { id: 'ch03', gemId: 'language', levelIds: T.levelIdsOf(HOUSE) },
  { id: 'ch06', gemId: 'creative', levelIds: T.levelIdsOf(HOMEMAKE) }
];
const lvl = (ids, stars) => ids.reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars || 1, coinsEarned: 1 } }), {});
const st = (o) => Object.assign(S.freshSaveV8(), o);
let seq = 0;
const inst = (id) => { const l = T.getLevel(id); seq += 1; return { instanceId: id + '@t-' + seq + '-aaaaaa', taskId: l.taskId, levelId: id, area: l.area, params: {} }; };
const freeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) freeze(v); }); return o; };

test('chapterAward: not before the four levels; then the gem with the chapter source; once; the same object when nothing changes', () => {
  const half = st({ levels: lvl(T.levelIdsOf(FOREST).slice(0, 3)) });
  assert.deepEqual(G.chapterAward(half, 'ch02', D, TABLE), { state: half, gem: null, chapterDone: false });
  const full = freeze(st({ levels: lvl(T.levelIdsOf(FOREST)) }));
  const r = G.chapterAward(full, 'ch02', D, TABLE);
  assert.deepEqual(r.gem, { id: 'cognition', change: 'new' }); assert.equal(r.chapterDone, true);
  assert.deepEqual(r.state.gems.cognition, { date: D, source: 'chapter:' + FOREST });
  assert.equal(S.validateV8(r.state), true);
  const again = G.chapterAward(r.state, 'ch02', D2, TABLE);
  assert.equal(again.state, r.state); assert.equal(again.gem, null); assert.equal(again.chapterDone, true);
  assert.equal(G.chapterAward(full, 'ch99', D, TABLE).chapterDone, false);
  assert.equal(G.chapterAward(full, 'ch02', undefined, TABLE).gem, null);
});

test('chapterAward: chapter 1 keeps the old source; the home gem from the new chapter 6 says chapter:, from the home furniture says home', () => {
  const r1 = G.chapterAward(st({ levels: lvl(T.levelIdsOf(FRUIT)) }), 'ch01', D, TABLE);
  assert.equal(r1.state.gems.math.source, 'task:' + FRUIT);
  const r6 = G.chapterAward(st({ levels: lvl(T.levelIdsOf(HOMEMAKE)) }), 'ch06', D, TABLE);
  assert.equal(r6.state.gems.creative.source, 'chapter:' + HOMEMAKE); assert.equal(S.validateV8(r6.state), true);
});

test('a child who already holds the gem from the OLD task: the new chapter gives no second gem, keeps the old source, and still counts as finished', () => {
  const old = st({ levels: Object.assign(lvl(T.levelIdsOf('logic.pattern.abab'), 3), lvl(T.levelIdsOf(FOREST))), gems: { cognition: { date: D, source: 'task:logic.pattern.abab' } }, tree: { restoredOn: null } });
  const r = G.chapterAward(old, 'ch02', D2, TABLE);
  assert.equal(r.state, old); assert.equal(r.gem, null); assert.equal(r.chapterDone, true);
  assert.deepEqual(old.gems.cognition, { date: D, source: 'task:logic.pattern.abab' });
  assert.equal(G.count(r.state), 1, 'still one gem');
});

test('a child who has the creative gem from the furniture: finishing the new chapter 6 gives no second one', () => {
  const s = st({ levels: lvl(T.levelIdsOf(HOMEMAKE)), gems: { creative: { date: D, source: 'home' } } });
  const r = G.chapterAward(s, 'ch06', D2, TABLE);
  assert.equal(r.state, s); assert.equal(r.gem, null); assert.equal(r.chapterDone, true);
  // and the furniture rule still gives it first when the child has not played the chapter
  assert.equal(G.GEM_SOURCES.creative[0], 'home');
});

test('ceremony flags: chapter 1 looks at ceremonyDone only; later chapters at mainlineCeremonyDone only', () => {
  assert.equal(G.ceremonyFlagOf('ch01'), 'ceremonyDone');
  ['ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch07'].forEach((c) => assert.equal(G.ceremonyFlagOf(c), 'mainlineCeremonyDone', c));
  // chapter 1: the gem is held and the flag empty -> owed (also for a child who finished it before the ceremony existed)
  const c1 = st({ levels: lvl(T.levelIdsOf(FRUIT)), gems: { math: { date: D, source: 'task:' + FRUIT } } });
  assert.deepEqual(G.ceremonyPending(c1, TABLE), ['ch01']);
  const seen1 = G.markCeremonyDone(c1, 'ch01', D2, TABLE);
  assert.deepEqual(seen1.story.chapters.ch01, { ceremonyDone: D2, mainlineCeremonyDone: null }); assert.deepEqual(G.ceremonyPending(seen1, TABLE), []);
  // chapter 1 with only a mainline flag does not count as seen
  const odd = st({ levels: c1.levels, gems: c1.gems, story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: null, mainlineCeremonyDone: D } } } });
  assert.deepEqual(G.ceremonyPending(odd, TABLE), ['ch01']);
});

test('ceremony flags: a ceremonyDone an old migration wrote for ch02 never counts; the new chapter is owed its show once its four levels are won', () => {
  const migrated = st({
    levels: Object.assign(lvl(T.levelIdsOf('logic.pattern.abab'), 3)), gems: { cognition: { date: D, source: 'task:logic.pattern.abab' } },
    story: { prologueSeen: true, chapters: { ch02: { ceremonyDone: D, mainlineCeremonyDone: null } } }
  });
  assert.deepEqual(G.ceremonyPending(migrated, TABLE), [], 'gem held from the old task, new chapter not played: nothing owed');
  const played = Object.assign({}, migrated, { levels: Object.assign({}, migrated.levels, lvl(T.levelIdsOf(FOREST))) });
  assert.deepEqual(G.ceremonyPending(played, TABLE), ['ch02'], 'the new chapter is finished, mainline flag empty: owed, whatever ceremonyDone says');
  const done = G.markCeremonyDone(played, 'ch02', D2, TABLE);
  assert.deepEqual(done.story.chapters.ch02, { ceremonyDone: D, mainlineCeremonyDone: D2 }, 'the old flag is kept as it was');
  assert.deepEqual(G.ceremonyPending(done, TABLE), []);
  assert.equal(G.markCeremonyDone(done, 'ch02', '2030-01-01T00:00:00.000Z', TABLE), done, 'once done, never moved');
  assert.equal(S.validateV8(done), true);
});

test('markCeremonyDone: refused (same object) for a chapter that is not finished, one without the gem, an unknown one, no clock', () => {
  const s = st({ levels: lvl(T.levelIdsOf(FOREST).slice(0, 2)), gems: { cognition: { date: D, source: 'task:logic.pattern.abab' } } });
  assert.equal(G.markCeremonyDone(s, 'ch02', D, TABLE), s, 'not finished');
  const fin = st({ levels: lvl(T.levelIdsOf(FOREST)) });
  assert.equal(G.markCeremonyDone(fin, 'ch02', D, TABLE), fin, 'no gem held');
  assert.equal(G.markCeremonyDone(fin, 'ch99', D, TABLE), fin);
});

test('settleLevelWin with the new tasks: the 4th level gives the gem and chapterDone; stars and coins add up as before; a replay changes neither gem nor flags', () => {
  const saved = globalThis.LE; globalThis.LE = { stories: { chapters: () => TABLE } };
  try {
    let s = st({}), last = null;
    T.levelIdsOf(FOREST).forEach((id) => { last = R.settleLevelWin(s, inst(id), 0, D); assert.equal(last.settled, true, last.reason); s = last.state; });
    assert.deepEqual(last.gem, { id: 'cognition', change: 'new' });
    assert.deepEqual(last.chapterDone, { chapterId: 'ch02', gemId: 'cognition', gemNew: true });
    assert.equal(s.gems.cognition.source, 'chapter:' + FOREST); assert.equal(s.stars, 12); assert.equal(s.coins, 20);
    assert.equal(S.validateV8(s), true);
    const rep = R.settleLevelWin(s, inst(FOREST + '.L4'), 0, D2);
    assert.equal(rep.chapterDone, null); assert.equal(rep.gem, null); assert.equal(rep.state.gems.cognition.date, D);
    assert.equal(rep.state.stars, s.stars + 3, 'stars keep adding up');
    // a child with the old cognition gem: no new gem, but the chapter finished -> chapterDone with gemNew false
    let o = st({ levels: lvl(T.levelIdsOf('logic.pattern.abab'), 3), gems: { cognition: { date: D, source: 'task:logic.pattern.abab' } } });
    T.levelIdsOf(FOREST).forEach((id) => { last = R.settleLevelWin(o, inst(id), 0, D2); o = last.state; });
    assert.equal(last.gem, null); assert.deepEqual(last.chapterDone, { chapterId: 'ch02', gemId: 'cognition', gemNew: false });
    assert.deepEqual(o.gems.cognition, { date: D, source: 'task:logic.pattern.abab' });
  } finally { globalThis.LE = saved; }
});

test('an old task that is in no chapter keeps its old rule: the gem comes with the old source, chapterDone stays null', () => {
  const saved = globalThis.LE; globalThis.LE = { stories: { chapters: () => TABLE.slice(0, 1) } };
  try {
    let s = st({}), last = null;
    T.levelIdsOf('story.sequence.wash-hands').forEach((id) => { last = R.settleLevelWin(s, inst(id), 0, D); s = last.state; });
    assert.equal(s.gems.language.source, 'task:story.sequence.wash-hands'); assert.equal(last.chapterDone, null);
  } finally { globalThis.LE = saved; }
});

test('nothing earned ever gets smaller: replaying never lowers stars, coins, levels or gems (settle keeps the best)', () => {
  const saved = globalThis.LE; globalThis.LE = { stories: { chapters: () => TABLE } };
  try {
    let s = st({ levels: lvl(T.levelIdsOf(FOREST), 3), gems: { cognition: { date: D, source: 'chapter:' + FOREST } }, coins: 20, stars: 30 });
    const r = R.settleLevelWin(s, inst(FOREST + '.L1'), 1, D2);
    assert.ok(r.state.stars >= s.stars && r.state.coins >= s.coins); assert.equal(r.state.levels[FOREST + '.L1'].bestStars, 3);
    assert.deepEqual(r.state.gems, s.gems);
  } finally { globalThis.LE = saved; }
});
