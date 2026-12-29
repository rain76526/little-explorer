'use strict';
// The main story across places (src/domain/story-flow.js currentMainline / placeGate, order in src/content/stories.js MAINLINE):
// a chapter takes part only when it is released (registered with all four levels made), so today - only chapter 1 - nothing changes.
// The level registry is replaced by a stub that "makes" the levels of the chapters under test; this file is its own process.
const test = require('node:test');
const assert = require('node:assert/strict');
const levelsPath = require.resolve('../../src/content/levels.js');
const real = require('../../src/content/levels.js');
const MAIN = /^(story\.(forest|storyhouse|garden|farm)|home|cloudhouse)\./;
let made = new Set();
require.cache[levelsPath] = { id: levelsPath, filename: levelsPath, loaded: true, exports: { get: real.get, ids: real.ids, has: (id) => (real.has(id) && !MAIN.test(id)) || made.has(id) } };   // a chapter file in src/content does not count here: the test makes the levels it needs
const F = require('../../src/domain/story-flow.js');
const S = require('../../src/content/stories.js');
const T = require('../../src/domain/tasks.js');
require('../../src/content/story-ch01.js');

const E = S.mainline();
const lv = (taskId, ...ns) => ns.map((n) => taskId + '.L' + n);
const won = (ids, gems) => ({ levels: Object.fromEntries(ids.map((id) => [id, { bestStars: 1, coinsEarned: 0 }])), gems: gems || {} });
const all4 = (taskId) => lv(taskId, 1, 2, 3, 4);
function release(chapterId) {   // a chapter with one story per level, the levels of its task made
  const e = S.mainlineEntry(chapterId);
  all4(e.taskId).forEach((id) => made.add(id));
  const raw = { id: chapterId, area: e.area, npcId: 'x', gemId: e.gemId || 'math', stories: all4(e.taskId).map((id, i) => ({ id: chapterId + '.s' + (i + 1), levelId: id, entry: [], replay: [], complete: [] })), transitions: {} };
  return S.register(S.build(raw).chapter);
}

test('the order: chapter 1..6 then the finale, one place each, tasks that exist, gems in tree order', () => {
  assert.deepEqual(E.map((e) => e.chapterId), ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'final']);
  assert.deepEqual(E.map((e) => e.placeId), ['math', 'logic', 'story', 'garden', 'farm', 'home', 'cloudhouse']);
  E.forEach((e) => { assert.ok(T.isKnownTaskId(e.taskId), e.taskId); assert.equal(T.getDefinition(e.taskId).area, e.area); assert.equal(typeof e.placeName, 'string'); });
  assert.deepEqual(E.filter((e) => e.gemId).map((e) => e.gemId), ['math', 'cognition', 'language', 'social', 'nature', 'creative']);
  assert.equal(S.mainlineEntry('ch04').placeId, 'garden'); assert.equal(S.mainlineEntry('nope'), null);
  assert.deepEqual(S.mainlineAt('home').map((e) => e.chapterId), ['ch06']);
  assert.throws(() => { 'use strict'; E[0].placeId = 'x'; }); assert.throws(() => { 'use strict'; S.MAINLINE.push({}); });
});

test('today (only chapter 1 is released): the current chapter is 1 until it is done, then free; no place is held back; new places are not there', () => {
  const none = won([]);
  assert.deepEqual(F.currentMainline(none), { mode: 'story', chapterId: 'ch01', placeId: 'math', storyId: 'math.market.order', levelId: 'math.count.fruit.L1', fresh: true });
  assert.deepEqual(F.currentMainline(won(lv('math.count.fruit', 1, 2, 3, 4))), { mode: 'free', chapterId: null, placeId: null, storyId: null, levelId: null, fresh: false });
  for (const st of [none, won(lv('math.count.fruit', 1)), won(all4('math.count.fruit'))]) {
    ['math', 'logic', 'story', 'games', 'home'].forEach((p) => assert.deepEqual(F.placeGate(st, p), { allowed: true, redirectPlaceId: null, spokenPlaceName: null, visible: true }, p));
    ['garden', 'farm', 'cloudhouse'].forEach((p) => assert.deepEqual(F.placeGate(st, p), { allowed: false, redirectPlaceId: null, spokenPlaceName: null, visible: false }, p));
  }
  assert.equal(F.released(E[0]), true); E.slice(1).forEach((e) => assert.equal(F.released(e), false, e.chapterId));
});

test('chapter 2 released: the forest waits for its turn (the guide leads to the fruit shop), then opens; the others are not touched', () => {
  release('ch02');
  const none = won([]);
  assert.equal(F.currentMainline(none).chapterId, 'ch01');
  assert.deepEqual(F.placeGate(none, 'logic'), { allowed: false, redirectPlaceId: 'math', spokenPlaceName: '水果店', visible: true });
  assert.equal(F.placeGate(none, 'math').allowed, true);
  ['story', 'games', 'home'].forEach((p) => assert.equal(F.placeGate(none, p).allowed, true, p));
  const done1 = won(all4('math.count.fruit'));
  assert.deepEqual(F.currentMainline(done1), { mode: 'story', chapterId: 'ch02', placeId: 'logic', storyId: 'ch02.s1', levelId: 'story.forest.return-home.L1', fresh: true });
  assert.equal(F.placeGate(done1, 'logic').allowed, true);
  assert.equal(F.placeGate(done1, 'math').allowed, true, 'a place that is done stays open');
  const mid = won(all4('math.count.fruit').concat(lv('story.forest.return-home', 1, 2)));
  assert.deepEqual([F.currentMainline(mid).storyId, F.currentMainline(mid).fresh], ['ch02.s3', false]);
  const done2 = won(all4('math.count.fruit').concat(all4('story.forest.return-home')));
  assert.equal(F.currentMainline(done2).mode, 'free');
  assert.equal(F.placeGate(done2, 'logic').allowed, true);
  assert.equal(F.placeGate(none, 'garden').visible, false, 'chapter 4 is not released: no garden');
});

test('a chapter whose levels are not all made is not released, however it is registered', () => {
  const e = S.mainlineEntry('ch03');
  const part = all4(e.taskId); part.slice(0, 3).forEach((id) => made.add(id));
  const raw = { id: 'ch03', area: e.area, npcId: 'x', gemId: 'language', stories: part.map((id, i) => ({ id: 'ch03.s' + (i + 1), levelId: id, entry: [], replay: [], complete: [] })), transitions: {} };
  S.register(S.build(raw).chapter);
  assert.equal(F.released(e), false);
  assert.equal(F.placeGate(won([]), 'math').allowed, true);
  made.add(part[3]);
  assert.equal(F.released(e), true);
});

test('chapters 3-6 released: the places wait in order; the new places appear when their chapter is released; the finale needs all six and the six gems', () => {
  ['ch04', 'ch05', 'ch06'].forEach(release);
  const GEMS = { math: 1, cognition: 1, language: 1, social: 1, nature: 1 };
  const upTo = (n) => E.slice(0, n).flatMap((e) => all4(e.taskId));
  const st = (n, gems) => won(upTo(n), gems);
  assert.deepEqual(F.placeGate(st(0), 'garden'), { allowed: false, redirectPlaceId: 'math', spokenPlaceName: '水果店', visible: true });
  assert.deepEqual(F.placeGate(st(1), 'farm'), { allowed: false, redirectPlaceId: 'logic', spokenPlaceName: '森林', visible: true });
  assert.equal(F.placeGate(st(3), 'garden').allowed, true);
  assert.equal(F.placeGate(st(3), 'farm').allowed, false);
  assert.equal(F.placeGate(st(3), 'home').allowed, true, 'my home is always open');
  assert.equal(F.placeGate(st(3), 'games').allowed, true);
  assert.equal(F.currentMainline(st(5)).chapterId, 'ch06');
  // the finale: not released yet, then released but the six chapters/gems are not all there, then ready
  assert.equal(F.placeGate(st(6), 'cloudhouse').visible, false);
  release('final');
  const six = Object.assign({ creative: 1 }, GEMS);
  assert.equal(F.finaleReady(st(6, GEMS)), false, 'the sixth gem is missing');
  assert.equal(F.placeGate(st(6, GEMS), 'cloudhouse').visible, false);
  assert.equal(F.currentMainline(st(6, GEMS)).mode, 'free');
  assert.equal(F.finaleReady(st(5, six)), false, 'chapter 6 not done');
  assert.equal(F.finaleReady(st(6, six)), true);
  assert.equal(F.placeGate(st(6, six), 'cloudhouse').allowed, true);
  assert.deepEqual(F.currentMainline(st(6, six)), { mode: 'story', chapterId: 'final', placeId: 'cloudhouse', storyId: 'final.s1', levelId: 'cloudhouse.restore-star.L1', fresh: true });
  assert.equal(F.currentMainline(won(upTo(7), six)).mode, 'free');
});

test('pendingCeremony is whatever gems.ceremonyPending says, first one; the finale is done when its four levels are won and its ending was seen (it has no gem)', () => {
  const G = require('../../src/domain/gems.js');
  const owed = { levels: Object.fromEntries(all4('math.count.fruit').map((id) => [id, { bestStars: 1, coinsEarned: 0 }])), gems: { math: { date: 'x', source: 'task:math.count.fruit' } }, story: { prologueSeen: true, chapters: {} } };
  assert.deepEqual(G.ceremonyPending(owed), ['ch01']);
  assert.equal(F.pendingCeremony(owed), 'ch01');
  assert.equal(F.pendingCeremony({ levels: {}, gems: {} }), null);
  assert.equal(F.pendingCeremony(null), null);
  // the finale: everything done, six gems, the tree not restored = the finale is current; restored = free
  const GEMS = Object.fromEntries(['math', 'cognition', 'language', 'social', 'nature', 'creative'].map((g) => [g, { date: 'x', source: 'x' }]));
  const lvls = Object.fromEntries(E.flatMap((e) => all4(e.taskId)).map((id) => [id, { bestStars: 1, coinsEarned: 0 }]));
  const nofin = Object.fromEntries(Object.entries(lvls).filter(([id]) => !id.startsWith('cloudhouse')));
  assert.equal(F.currentMainline({ levels: nofin, gems: GEMS, tree: { restoredOn: null } }).chapterId, 'final');
  const LIT = { restoredOn: '2026-12-25T00:00:00.000Z' };
  // the four levels all done: nothing to play (the ending is the village's, not the guide's)
  assert.equal(F.currentMainline({ levels: lvls, gems: GEMS, tree: { restoredOn: null } }).mode, 'free');
  // a tree lit by the old button (before the finale existed) with the four levels never played: the child is still led to the cloud house
  const old = F.currentMainline({ levels: nofin, gems: GEMS, tree: LIT });
  assert.equal(old.mode, 'story'); assert.equal(old.chapterId, 'final'); assert.equal(old.placeId, 'cloudhouse'); assert.equal(old.fresh, true);
  assert.equal(F.finaleDone({ levels: nofin, gems: GEMS, tree: LIT }), false);
  assert.equal(F.endingSeen({ levels: nofin, gems: GEMS, tree: LIT }), false, 'a lit tree says nothing about the ending');
  // four levels done, ending not seen: the finale is not done (the ending is owed); seen: done
  assert.equal(F.finaleDone({ levels: lvls, gems: GEMS, tree: LIT }), false);
  const seen = F.markEndingSeen({ levels: lvls, gems: GEMS, tree: LIT, story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: 'd', mainlineCeremonyDone: null } } } }, '2026-12-26T00:00:00.000Z');
  assert.equal(F.endingSeen(seen), true); assert.equal(F.finaleDone(seen), true);
  assert.deepEqual(seen.tree, LIT, 'the tree is not touched');
  assert.deepEqual(seen.story.chapters.ch01, { ceremonyDone: 'd', mainlineCeremonyDone: null }, 'the other chapters are not touched');
  assert.equal(F.markEndingSeen(seen, '2027-01-01T00:00:00.000Z'), seen, 'once only');
  const bare = { levels: {} }; assert.equal(F.markEndingSeen(bare, ''), bare, 'no clock, no change');
  // the bookmark is no chapter: no ceremony owed, not in the chapter table
  const G2 = require('../../src/domain/gems.js');
  assert.deepEqual(G2.ceremonyPending(seen), []);
  assert.equal(G2.chapterById('ch07'), null);
});

test('two chapters owed their show: the earlier one first', () => {
  globalThis.LE = { stories: S };   // gems.chapters() reads the registered chapters from here, as in the page
  try {
    const G = require('../../src/domain/gems.js');
    const lv2 = all4('math.count.fruit').concat(all4('story.forest.return-home'));
    const st = { levels: Object.fromEntries(lv2.map((id) => [id, { bestStars: 1, coinsEarned: 0 }])), gems: { math: { date: 'x', source: 'task:math.count.fruit' }, cognition: { date: 'x', source: 'chapter:story.forest.return-home' } }, story: { prologueSeen: true, chapters: {} } };
    assert.deepEqual(G.ceremonyPending(st), ['ch01', 'ch02']);
    assert.equal(F.pendingCeremony(st), 'ch01');
    st.story.chapters.ch01 = { ceremonyDone: '2026-01-01T00:00:00.000Z', mainlineCeremonyDone: null };
    assert.equal(F.pendingCeremony(st), 'ch02');
  } finally { delete globalThis.LE; }
});

test('mapPieces: the pieces of the map that the released chapters add, in chapter order; a chapter not released adds nothing', () => {
  const st = { levels: {}, gems: {} };
  const PIECES = { ch03: 'storyMoved', ch04: 'garden', ch05: 'farm', ch06: 'sea', final: 'cloudhouse' };
  const want = () => E.filter((e) => PIECES[e.chapterId] && F.released(e) && (!e.needsAll || F.finaleReady(st))).map((e) => PIECES[e.chapterId]);
  assert.deepEqual(F.mapPieces(st), want());
  if (!F.released(S.mainlineEntry('ch04'))) release('ch04');
  assert.ok(F.mapPieces(st).includes('garden'), 'ch04 released: the road to the garden');
  assert.deepEqual(F.mapPieces(st), want());
  assert.ok(!F.mapPieces(st).includes('cloudhouse'), 'the cloud house waits for the six gems');
});

test('legacyHidden: each old task leaves its list once the chapter that replaces it is released (pattern: ch2, washing hands: ch3, social: ch4, plant: ch5); the fruit shop is chapter 1 itself and never', () => {
  assert.equal(F.legacyHidden('math.count.fruit'), false);
  ['logic.pattern.abab:ch02', 'story.sequence.wash-hands:ch03'].forEach((x) => { const [t, c] = x.split(':'); assert.equal(F.legacyHidden(t), !!F.released(S.mainlineEntry(c)), t); });
  const before4 = F.released(S.mainlineEntry('ch04'));
  if (!before4) { assert.equal(F.legacyHidden('story.social.help-friend'), false); release('ch04'); }
  assert.equal(F.legacyHidden('story.social.help-friend'), true);
  const before5 = F.released(S.mainlineEntry('ch05'));
  if (!before5) { assert.equal(F.legacyHidden('story.cause-effect.grow-plant'), false); release('ch05'); }
  assert.equal(F.legacyHidden('story.cause-effect.grow-plant'), true);
});
