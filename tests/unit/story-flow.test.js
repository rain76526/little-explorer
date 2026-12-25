'use strict';
// Which story comes next (src/domain/story-flow.js): derived from the save, nothing stored, never a locked story to show.
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../../src/domain/story-flow.js');
const S = require('../../src/content/stories.js');
require('../../src/content/story-ch01.js');

const IDS = ['math.market.order', 'math.market.sort', 'math.market.restock', 'math.market.picnic'];
const LV = (n) => 'math.count.fruit.L' + n;
const won = (...ns) => ({ levels: Object.fromEntries(ns.map((n) => [LV(n), { bestStars: 1, coinsEarned: 0 }])), gems: {} });
const fresh = () => ({ levels: {}, gems: {} });

test('a new player at the fruit shop: the first story, fresh', () => {
  assert.deepEqual(F.current(fresh(), 'math'), { mode: 'story', chapterId: 'ch01', storyId: IDS[0], fresh: true });
});

test('after each win the next story is the current one, in order, and only the first is "fresh"', () => {
  [[[1], 1], [[1, 2], 2], [[1, 2, 3], 3]].forEach(([ns, i]) => {
    const c = F.current(won(...ns), 'math');
    assert.deepEqual([c.mode, c.storyId, c.fresh], ['story', IDS[i], false], 'won ' + ns);
  });
});

test('everything done: free play (the picture book), no story to tell', () => {
  const c = F.current(won(1, 2, 3, 4), 'math');
  assert.deepEqual([c.mode, c.storyId], ['free', null]);
  assert.deepEqual(F.storybook(won(1, 2, 3, 4), 'ch01').map((s) => s.id), IDS);
});

test('a place with no chapter (yet): mode none, so the page keeps its old way', () => {
  assert.equal(F.current(fresh(), 'logic').mode, 'none');
  assert.equal(F.current(fresh(), 'nowhere').mode, 'none');
});

test('open = the first, or the one before is done; a story that is not open is never offered', () => {
  const st = won(1);
  assert.deepEqual(IDS.map((id) => F.isOpen(st, id)), [true, true, false, false]);
  assert.deepEqual(IDS.map((id) => F.isDone(st, id)), [true, false, false, false]);
  assert.equal(F.isOpen(fresh(), 'nope'), false);
});

test('a level won out of order (a damaged or edited save) does not skip the story that is waiting', () => {
  assert.equal(F.current(won(3), 'math').storyId, IDS[0]);
});

test('storyToTell: a level asked for by id gives the story to tell (the replay if done, the current if open, else the current one)', () => {
  assert.equal(F.storyToTell(won(1), LV(1)).id, IDS[0]);       // done: a replay
  assert.equal(F.storyToTell(won(1), LV(2)).id, IDS[1]);       // open: the current one
  assert.equal(F.storyToTell(won(1), LV(4)).id, IDS[1]);       // not open: the current one instead
  assert.equal(F.storyToTell(won(1), 'story.sequence.wash-hands.L1'), null);   // not part of a chapter
});

test('afterWin: first time, next story, and chapterDone only for the win that finished the chapter', () => {
  assert.deepEqual(F.afterWin(fresh(), won(1), IDS[0]), { firstTime: true, nextStoryId: IDS[1], chapterDone: false });
  assert.deepEqual(F.afterWin(won(1), won(1), IDS[0]), { firstTime: false, nextStoryId: IDS[1], chapterDone: false });   // a replay
  assert.deepEqual(F.afterWin(won(1, 2, 3), won(1, 2, 3, 4), IDS[3]), { firstTime: true, nextStoryId: null, chapterDone: true });
  assert.deepEqual(F.afterWin(won(1, 2, 3, 4), won(1, 2, 3, 4), IDS[3]), { firstTime: false, nextStoryId: null, chapterDone: false });   // replaying the last: no second ceremony
  assert.deepEqual(F.afterWin(fresh(), fresh(), 'nope'), { firstTime: false, nextStoryId: null, chapterDone: false });
});

test('pendingCeremony: asks gems.ceremonyPending - chapter 1 by its ceremonyDone, only when the gem is owned and the show is not marked', () => {
  const owned = { levels: {}, gems: { math: { date: 'x', source: 'task:math.count.fruit' } } };
  assert.equal(F.pendingCeremony(owned), 'ch01');   // no story field at all: nothing is marked, so the show is owed
  assert.equal(F.pendingCeremony(Object.assign({}, owned, { story: { prologueSeen: true, chapters: {} } })), 'ch01');
  assert.equal(F.pendingCeremony(Object.assign({}, owned, { story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: '2026-01-01' } } } })), null);
  assert.equal(F.pendingCeremony({ levels: {}, gems: {}, story: { prologueSeen: false, chapters: {} } }), null);   // no gem yet: nothing to show
  assert.equal(F.pendingCeremony(null), null);
});

test('the flow never writes: the states it was given are unchanged', () => {
  const a = JSON.stringify(won(1, 2)), s = won(1, 2);
  F.current(s, 'math'); F.afterWin(s, s, IDS[1]); F.storybook(s, 'ch01'); F.storyToTell(s, LV(3)); F.pendingCeremony(s);
  assert.equal(JSON.stringify(s), a);
  assert.equal(Object.isFrozen(S.chapter('ch01')), true);
});

test('a chapter whose later levels are not made yet: the made ones are told, then free play (no story that cannot be played)', () => {
  const L = require('../../src/content/levels.js'), real = L.has;
  L.has = (id) => real(id) && id !== LV(3) && id !== LV(4);
  try {
    assert.equal(F.current(won(1), 'math').storyId, IDS[1]);
    assert.deepEqual([F.current(won(1, 2), 'math').mode, F.current(won(1, 2), 'math').storyId], ['free', null]);
    assert.equal(F.isOpen(won(1, 2), IDS[2]), false);
    assert.equal(F.chapterDone(won(1, 2), 'ch01'), false);
    assert.equal(F.afterWin(won(1), won(1, 2), IDS[1]).nextStoryId, null);   // the next one is not made: none is offered
  } finally { L.has = real; }
});
