'use strict';
// Chapters -> gems (data driven): the table, chapterCleared, chapterDone (first completion only), chapterCompleted (+ the gem is new).
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../../src/domain/gems.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-24T00:00:00.000Z';
const lvl = (ids, stars) => ids.reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars, coinsEarned: 1 } }), {});
const st = (levels) => ({ coins: 0, stars: 0, records: [], furniture: [], levels: levels || {}, certificates: [], placements: {}, gems: {}, tree: { restoredOn: null } });
const FAKE = [
  { id: 'ch01', gemId: 'math', levelIds: ['a.1', 'a.2', 'a.3'] },
  { id: 'ch02', gemId: 'language', levelIds: ['b.1', 'b.2', 'b.3', 'b.4', 'b.5', 'b.6'] }
];

test('chapters(): derived from the five task gems when nothing is given: ch01..ch05, same gem and same level ids as the task', () => {
  const list = G.chapters();
  assert.deepEqual(list.map((c) => c.id), ['ch01', 'ch02', 'ch03', 'ch04', 'ch05']);
  list.forEach((c) => {
    const t = G.taskOfGem(c.gemId);
    assert.ok(t, c.id); assert.deepEqual(c.levelIds, T.levelIdsOf(t));
  });
  assert.deepEqual(list.map((c) => c.gemId), Object.values(G.TASK_GEM));
});

test('chapters(list): a given table is used as it is (data driven: 3 or 6 levels, any count of chapters); bad entries are dropped', () => {
  assert.deepEqual(G.chapters(FAKE).map((c) => c.id), ['ch01', 'ch02']);
  assert.equal(G.chapters(FAKE)[1].levelIds.length, 6);
  const mixed = FAKE.concat([{ id: 'x', gemId: 'math', levelIds: ['q'] }, { id: 'ch03', gemId: 'nope', levelIds: ['q'] }, { id: 'ch04', gemId: 'math', levelIds: [] }, null, 'x']);
  assert.deepEqual(G.chapters(mixed).map((c) => c.id), ['ch01', 'ch02']);
  assert.deepEqual(G.chapters([]).map((c) => c.id), ['ch01', 'ch02', 'ch03', 'ch04', 'ch05'], 'nothing usable -> derived');
  assert.deepEqual(G.chapters('x').length, 5);
});

test('chapterOfGem / chapterById', () => {
  assert.equal(G.chapterOfGem('language', FAKE).id, 'ch02');
  assert.equal(G.chapterOfGem('creative', FAKE), null);
  assert.equal(G.chapterById('ch01', FAKE).gemId, 'math'); assert.equal(G.chapterById('ch09', FAKE), null);
  assert.equal(G.chapterOfGem('creative'), null, 'the home gem belongs to no chapter');
});

test('chapterCleared: every level id of the chapter at >= 1 star', () => {
  const ch = FAKE[0];
  assert.equal(G.chapterCleared(st(), ch), false);
  assert.equal(G.chapterCleared(st(lvl(['a.1', 'a.2'], 1)), ch), false);
  assert.equal(G.chapterCleared(st(lvl(['a.1', 'a.2', 'a.3'], 1)), ch), true);
  assert.equal(G.chapterCleared(st(Object.assign(lvl(['a.1', 'a.2'], 3), { 'a.3': { bestStars: 0, coinsEarned: 0 } })), ch), false);
  assert.equal(G.chapterCleared(st(lvl(['a.1', 'a.2', 'a.3'], 1)), { id: 'ch01', gemId: 'math', levelIds: [] }), false, 'an empty chapter is never cleared');
});

test('chapterDone(before, after): true only when this change finished the chapter; replays and middle levels are false', () => {
  const ch = FAKE[0];
  const mid = st(lvl(['a.1', 'a.2'], 1)), done = st(lvl(['a.1', 'a.2', 'a.3'], 1));
  assert.equal(G.chapterDone(mid, done, ch), true);
  assert.equal(G.chapterDone(st(), mid, ch), false);
  assert.equal(G.chapterDone(done, done, ch), false, 'replay');
  assert.equal(G.chapterDone(done, st(lvl(['a.1', 'a.2', 'a.3'], 3)), ch), false, 'replay with more stars');
  assert.equal(G.chapterDone(st(), done, ch), true, 'all at once (a migrated or seeded state)');
});

test('chapterCompleted(before, after, newGem, list): { chapterId, gemId } only for the first completion AND a gem that is new in this change', () => {
  const mid = st(lvl(['a.1', 'a.2'], 1)), done = st(lvl(['a.1', 'a.2', 'a.3'], 1));
  assert.deepEqual(G.chapterCompleted(mid, done, { id: 'math', change: 'new' }, FAKE), { chapterId: 'ch01', gemId: 'math' });
  assert.equal(G.chapterCompleted(mid, done, null, FAKE), null, 'gem already owned');
  assert.equal(G.chapterCompleted(done, done, { id: 'math', change: 'new' }, FAKE), null, 'replay');
  assert.equal(G.chapterCompleted(st(), mid, { id: 'math', change: 'new' }, FAKE), null, 'middle level');
  assert.equal(G.chapterCompleted(mid, done, { id: 'creative', change: 'new' }, FAKE), null, 'a gem with no chapter');
  assert.equal(G.chapterCompleted(mid, done, { id: 'language', change: 'new' }, FAKE), null, 'another chapter was not finished');
});

test('chapter table and the task gem table agree (a drift between them would never send a ceremony)', () => {
  G.chapters().forEach((c) => { assert.equal(G.taskOfGem(c.gemId) !== null, true); });
  Object.keys(G.TASK_GEM).forEach((t) => { const c = G.chapterOfGem(G.TASK_GEM[t]); assert.deepEqual(c.levelIds, T.levelIdsOf(t)); });
});

test('chapter functions never mutate their input', () => {
  const a = Object.freeze(st(lvl(['a.1'], 1))), b = Object.freeze(st(lvl(['a.1', 'a.2', 'a.3'], 1)));
  G.chapterDone(a, b, FAKE[0]); G.chapterCleared(b, FAKE[0]); G.chapterCompleted(a, b, { id: 'math' }, FAKE);
});
