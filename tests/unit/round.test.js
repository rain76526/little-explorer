'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const Rw = require('../../src/domain/rewards.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const T = require('../../src/domain/tasks.js');

// A synthetic level where wrong answers are possible: 5 apples fit, 3 are wanted.
const COUNT = {
  levelId: 'math.count.fruit.L1',
  items: [1, 2, 3, 4, 5, 6].map((n) => ({ id: 'a' + n, kind: 'apple', voice: 'item.apple' })),
  slots: [{ id: 'basket', capacity: 5, min: 1 }],
  answer: { type: 'count', slot: 'basket', equals: 3, kind: 'apple' },
  voice: { instruction: 'x', complete: 'math.count.fruit.L1.complete', correct: 'math.count.fruit.L1.correct', hints: ['h1', 'h2'] }
};
const PICK = L.get('logic.pattern.abab.L1');
const tapKinds = (r, ids) => ids.map((id) => r.tap(id));

test('every phase-1 level is a playable description and a known level id with known voice ids', () => {
  assert.equal(L.ids().length, 5);
  for (const id of L.ids()) {
    const lv = L.get(id);
    assert.equal(R.checkLevel(lv), true, id);
    assert.equal(T.isKnownLevelId(id), true, id);
    assert.equal(lv.levelId, id);
    const used = [lv.voice.instruction, lv.voice.complete, lv.voice.correct].concat(lv.voice.hints, lv.items.map((i) => i.voice));
    for (const v of used) assert.equal(VL.has(v), true, id + ' -> ' + v);
    assert.equal(Object.isFrozen(lv), true);
  }
  for (const id of ['common.full', 'common.fail']) assert.equal(VL.has(id), true);
  assert.equal(L.get('nope'), null);
  assert.equal(L.get('__proto__'), null);
  assert.equal(L.get('math.count.fruit.L2'), null, 'levels without content yet are not invented');
});

test('level start: math and logic have their first level, story picks one of three, home has none', () => {
  assert.equal(L.startLevelFor('math'), 'math.count.fruit.L1');
  assert.equal(L.startLevelFor('logic'), 'logic.pattern.abab.L1');
  assert.deepEqual([0, 0.34, 0.67, 0.999].map((x) => L.startLevelFor('story', () => x)), [L.STORY_LEVELS[0], L.STORY_LEVELS[1], L.STORY_LEVELS[2], L.STORY_LEVELS[2]]);
  assert.equal(L.startLevelFor('home'), null);
  assert.equal(L.get('story.social.help-friend.L1').provisional, true);
  assert.equal(L.get('math.count.fruit.L1').provisional, undefined);
});

test('tap on a tray item selects it into the slot and says its name; tap again takes it out and says it again', () => {
  const r = R.createRound(COUNT, { seed: 1 });
  const a = r.tap('a1');
  assert.deepEqual([a.action, a.slotId, a.speak], ['placed', 'basket', ['item.apple']]);
  assert.equal(r.view().slots[0].items.length, 1);
  assert.equal(r.view().tray.length, 5);
  const b = r.tap('a1');
  assert.deepEqual([b.action, b.slotId, b.speak], ['removed', 'basket', ['item.apple']]);
  assert.equal(r.view().slots[0].items.length, 0);
  assert.equal(r.view().tray.length, 6);
});

test('adding, taking out and adding again is free: no wrong, no star lost', () => {
  const r = R.createRound(COUNT, { seed: 2 });
  for (let k = 0; k < 20; k++) { r.tap('a1'); r.tap('a2'); r.tap('a1'); r.tap('a2'); }
  const v = r.view();
  assert.equal(v.wrongCount, 0);
  assert.equal(v.stars, 3);
  assert.equal(v.status, 'playing');
});

test('a slot with room stops at its capacity: "full", the item stays on the tray, nothing is added', () => {
  const r = R.createRound(COUNT, { seed: 3 });
  ['a1', 'a2', 'a3', 'a4', 'a5'].forEach((id) => assert.equal(r.tap(id).action, 'placed'));
  const f = r.tap('a6');
  assert.deepEqual([f.action, f.speak], ['full', ['common.full']]);
  assert.equal(r.view().slots[0].items.length, 5);
  assert.equal(r.view().tray.length, 1);
  assert.equal(r.tap('a5').action, 'removed');
  assert.equal(r.tap('a6').action, 'placed', 'after taking one out there is room again');
});

test('a full big slot says "enough" also when the slot is named, and never swaps', () => {
  const r = R.createRound(COUNT, { seed: 3 });
  ['a1', 'a2', 'a3', 'a4', 'a5'].forEach((id) => r.tap(id, 'basket'));
  const f = r.tap('a6', 'basket');
  assert.deepEqual([f.action, f.slotId], ['full', 'basket']);
  assert.deepEqual(r.view().slots[0].items.map((i) => i.id), ['a1', 'a2', 'a3', 'a4', 'a5']);
});

test('a one-place slot swaps: tapping another candidate changes the choice, the first goes back to the tray, no cost', () => {
  const r = R.createRound(PICK, { seed: 4 });
  assert.equal(r.tap('gem-blue').action, 'placed');
  const s = r.tap('gem-yellow');
  assert.deepEqual([s.action, s.replacedId, s.speak], ['replaced', 'gem-blue', ['item.gem.yellow']]);
  const v = r.view();
  assert.deepEqual(v.slots[0].items.map((i) => i.id), ['gem-yellow']);
  assert.equal(v.tray.some((i) => i.id === 'gem-blue'), true);
  assert.equal(v.wrongCount, 0);
});

test('complete is blocked until every slot has its minimum; blocked is not a mistake', () => {
  const r = R.createRound(PICK, { seed: 5 });
  assert.equal(r.view().canComplete, false);
  assert.equal(r.view().need, 1);
  const c = r.complete();
  assert.deepEqual([c.outcome, c.need], ['not-ready', 1]);
  assert.equal(r.view().wrongCount, 0);
  r.tap('gem-red');
  assert.equal(r.view().canComplete, true);
  assert.equal(r.view().need, 0);
});

test('right answer: outcome correct, stars 3 - wrong, the round is won and then ignores taps', () => {
  const r = R.createRound(PICK, { seed: 6 });
  r.tap('gem-red');
  const c = r.complete();
  assert.deepEqual([c.outcome, c.wrongCount, c.stars, c.speak], ['correct', 0, 3, ['logic.pattern.abab.L1.correct']]);
  assert.equal(r.view().status, 'won');
  assert.equal(r.tap('gem-blue').action, 'ignored');
  assert.equal(r.complete().outcome, 'ignored');
});

test('wrong answers: first and second give the two hints, the third fails the round with the gentle line', () => {
  const r = R.createRound(PICK, { seed: 7 });
  r.tap('gem-blue');
  let c = r.complete();
  assert.deepEqual([c.outcome, c.wrongCount, c.hint, c.speak], ['wrong', 1, 0, ['logic.pattern.abab.L1.hint.1']]);
  assert.equal(r.view().slots[0].items[0].id, 'gem-blue', 'the child\'s choice is kept');
  r.tap('gem-yellow');
  c = r.complete();
  assert.deepEqual([c.outcome, c.wrongCount, c.hint, c.speak], ['wrong', 2, 1, ['logic.pattern.abab.L1.hint.2']]);
  r.tap('gem-green');
  c = r.complete();
  assert.deepEqual([c.outcome, c.wrongCount, c.speak], ['failed', 3, ['common.fail']]);
  assert.equal(r.view().status, 'failed');
  assert.equal(r.tap('gem-red').action, 'ignored');
  assert.equal(r.complete().outcome, 'ignored');
});

test('two wrong answers then right: 1 star; one wrong then right: 2 stars', () => {
  let r = R.createRound(PICK, { seed: 8 });
  r.tap('gem-blue'); r.complete(); r.tap('gem-green'); r.complete(); r.tap('gem-red');
  assert.equal(r.complete().stars, 1);
  r = R.createRound(PICK, { seed: 8 });
  r.tap('gem-blue'); r.complete(); r.tap('gem-red');
  assert.equal(r.complete().stars, 2);
});

test('the same wrong arrangement counts once: pressing done again without changing anything costs nothing', () => {
  const r = R.createRound(PICK, { seed: 9 });
  r.tap('gem-blue');
  const a = r.complete(), b = r.complete(), c = r.complete();
  assert.deepEqual([a.wrongCount, b.wrongCount, c.wrongCount], [1, 1, 1]);
  assert.equal(b.repeated, true);
  assert.deepEqual(b.speak, a.speak, 'the same hint again');
  assert.equal(r.view().status, 'playing');
  // going away and coming back to the same wrong answer is the same arrangement too
  r.tap('gem-yellow'); r.complete(); r.tap('gem-blue');
  assert.equal(r.complete().wrongCount, 2, 'blue was already counted, yellow is the second');
});

test('choice level (story): three different wrong options fail the round; wrong options have kinds of their own', () => {
  const lv = L.get('story.sequence.wash-hands.L1');
  const wrongIds = lv.items.filter((i) => i.kind !== 'right').map((i) => i.id);
  assert.equal(wrongIds.length, 2, 'the placeholder has two wrong options; a third wrong arrangement needs a 4th option');
  const four = Object.assign({}, lv, { items: lv.items.concat([{ id: 'o3', kind: 'wrong-3', glyph: '', label: '另一個', voice: lv.items[0].voice }]) });
  const r = R.createRound(four, { seed: 21 });
  const out = ['o0', 'o2', 'o3'].filter((id) => four.items.find((i) => i.id === id).kind !== 'right').map((id) => { r.tap(id); return r.complete(); });
  assert.deepEqual(out.map((c) => c.outcome), ['wrong', 'wrong', 'failed']);
  assert.deepEqual(out.map((c) => c.wrongCount), [1, 2, 3]);
});

test('choice level: the same wrong option again and again counts once; another wrong option counts separately', () => {
  const lv = L.get('story.sequence.wash-hands.L1');
  const wrongIds = lv.items.filter((i) => i.kind !== 'right').map((i) => i.id);
  const r = R.createRound(lv, { seed: 22 });
  r.tap(wrongIds[0]);
  assert.equal(r.complete().wrongCount, 1);
  assert.equal(r.complete().wrongCount, 1);
  r.tap(wrongIds[1]);
  assert.equal(r.complete().wrongCount, 2, 'a different wrong option is a new mistake');
  r.tap(wrongIds[0]);
  const back = r.complete();
  assert.deepEqual([back.wrongCount, back.repeated], [2, true], 'going back to the first wrong option is not a new mistake');
  assert.equal(r.view().status, 'playing');
});

test('choice level with three or more wrong options: picking o0, o1, o0, o2 in turn reaches the failure', () => {
  const four = { levelId: 'story.sequence.wash-hands.L1', items: ['o0', 'o1', 'o2', 'o3'].map((id, i) => ({ id, kind: i === 3 ? 'right' : 'wrong-' + i, voice: 'item.apple' })),
    slots: [{ id: 'answer', capacity: 1, min: 1 }], answer: { type: 'one-of', slot: 'answer', kinds: ['right'] }, voice: { hints: [] } };
  const r = R.createRound(four, { seed: 23 });
  const seq = ['o0', 'o1', 'o0', 'o2'].map((id) => { r.tap(id); return r.complete().outcome; });
  assert.deepEqual(seq, ['wrong', 'wrong', 'wrong', 'failed']);
  assert.equal(r.view().wrongCount, 3);
});

test('for counts, wrong arrangements are told apart by what is in the slot, not by which apple', () => {
  const r = R.createRound(COUNT, { seed: 10 });
  r.tap('a1'); r.tap('a2');
  assert.equal(r.complete().wrongCount, 1);
  r.tap('a1'); r.tap('a3'); // still two apples, other apples
  const c = r.complete();
  assert.deepEqual([c.outcome, c.wrongCount, c.repeated], ['wrong', 1, true]);
  r.tap('a4');
  assert.equal(r.complete().outcome, 'correct', 'three apples');
});

test('the exact answer rule: count equals, kind must match; one-of needs exactly one of the right kind', () => {
  assert.equal(R.judge(COUNT, { basket: [{ kind: 'apple' }, { kind: 'apple' }, { kind: 'apple' }] }), true);
  assert.equal(R.judge(COUNT, { basket: [{ kind: 'apple' }, { kind: 'apple' }] }), false);
  assert.equal(R.judge(COUNT, { basket: [{ kind: 'apple' }, { kind: 'apple' }, { kind: 'apple' }, { kind: 'apple' }] }), false);
  assert.equal(R.judge(COUNT, { basket: [{ kind: 'apple' }, { kind: 'apple' }, { kind: 'banana' }] }), false);
  assert.equal(R.judge(PICK, { gap: [{ kind: 'red' }] }), true);
  assert.equal(R.judge(PICK, { gap: [{ kind: 'blue' }] }), false);
  assert.equal(R.judge(PICK, { gap: [] }), false);
  assert.equal(R.judge(PICK, { gap: [{ kind: 'red' }, { kind: 'red' }] }), false);
});

test('the real fruit level: the basket holds three, "enough" at the fourth, done is blocked below three, and three is right', () => {
  const r = R.createRound(L.get('math.count.fruit.L1'), { seed: 11 });
  const ids = r.view().tray.map((i) => i.id);
  assert.equal(ids.length, 6);
  r.tap(ids[0]); r.tap(ids[1]);
  assert.equal(r.view().canComplete, false);
  assert.equal(r.complete().outcome, 'not-ready');
  r.tap(ids[2]);
  assert.equal(r.view().canComplete, true);
  assert.equal(r.tap(ids[3]).action, 'full');
  const c = r.complete();
  assert.deepEqual([c.outcome, c.stars], ['correct', 3]);
});

test('the same seed gives the same tray order; retry with the seed is the same level; another seed may differ', () => {
  const lv = L.get('logic.pattern.abab.L1');
  const orders = new Set();
  for (let s = 1; s <= 30; s++) {
    const a = R.createRound(lv, { seed: s }).view().tray.map((i) => i.id).join();
    const b = R.createRound(lv, { seed: s }).view().tray.map((i) => i.id).join();
    assert.equal(a, b);
    orders.add(a);
  }
  assert.equal(orders.size > 1, true, 'seeds change the order');
  const r = R.createRound(lv, { seed: 12345 });
  assert.equal(r.seed, 12345);
  r.tap('gem-blue'); r.complete();
  const again = R.createRound(lv, { seed: r.seed });
  assert.equal(again.view().wrongCount, 0);
  assert.deepEqual(again.view().tray.map((i) => i.id), R.createRound(lv, { seed: 12345 }).view().tray.map((i) => i.id));
  assert.equal(R.judge(lv, { gap: [{ kind: 'red' }] }), true, 'the answer does not depend on the seed');
});

test('without a seed one is made and exposed so that a retry can reuse it', () => {
  const r = R.createRound(PICK);
  assert.equal(Number.isInteger(r.seed), true);
  assert.equal(r.view().seed, r.seed);
});

test('tap on an unknown item or an unknown slot is ignored and changes nothing', () => {
  const r = R.createRound(PICK, { seed: 13 });
  assert.equal(r.tap('nope').action, 'ignored');
  assert.equal(r.tap('gem-red', 'nope').action, 'ignored');
  assert.equal(r.view().slots[0].items.length, 0);
});

test('a broken level description is refused when the round is made', () => {
  const bad = (patch) => () => R.createRound(Object.assign({}, COUNT, patch), { seed: 1 });
  assert.throws(bad({ items: [] }));
  assert.throws(bad({ items: [{ id: 'a', kind: 'x' }, { id: 'a', kind: 'x' }] }));
  assert.throws(bad({ slots: [{ id: 'basket', capacity: 0, min: 0 }] }));
  assert.throws(bad({ slots: [{ id: 'basket', capacity: 2, min: 3 }] }));
  assert.throws(bad({ answer: { type: 'count', slot: 'nowhere', equals: 1 } }));
  assert.throws(bad({ answer: { type: 'count', slot: 'basket', equals: 9 } }));
  assert.throws(bad({ answer: { type: 'magic', slot: 'basket' } }));
  assert.throws(() => R.createRound(null));
});

// ---- guessing: a child tapping at random must not be able to walk through ----
function randomPlayer(level, rng, maxSteps) {
  const r = R.createRound(level, { seed: Math.floor(rng() * 4294967296) });
  for (let s = 0; s < maxSteps; s++) {
    const v = r.view();
    if (v.status !== 'playing') break;
    if (rng() < 0.5 || !v.canComplete) {
      const ids = level.items.map((i) => i.id);
      r.tap(ids[Math.floor(rng() * ids.length)]);
    } else {
      r.complete();
    }
  }
  const v = r.view();
  return { status: v.status, wrong: v.wrongCount };
}

test('random tapping: a 4-candidate level is never walked through at 3 stars more than a quarter of the time, and sometimes fails', () => {
  const rng = R.mulberry32(20261220);
  const out = { won3: 0, won: 0, failed: 0, playing: 0 };
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const res = randomPlayer(PICK, rng, 60);
    if (res.status === 'won') { out.won += 1; if (res.wrong === 0) out.won3 += 1; }
    else if (res.status === 'failed') out.failed += 1;
    else out.playing += 1;
  }
  // exact for "pick one of 4, press done": 3 stars 1/4. Allow noise.
  assert.equal(out.won3 / N < 0.35, true, JSON.stringify(out));
  assert.equal(out.failed > 0, true, 'wrong guesses can fail the round');
});

test('random tapping on a count level with spare room: 3 stars by luck is rare (about 10%), failing is possible', () => {
  const rng = R.mulberry32(7);
  const N = 3000;
  let won3 = 0, failed = 0;
  for (let i = 0; i < N; i++) {
    const res = randomPlayer(COUNT, rng, 80);
    if (res.status === 'won' && res.wrong === 0) won3 += 1;
    if (res.status === 'failed') failed += 1;
  }
  assert.equal(won3 / N < 0.25, true, 'three stars by luck: ' + won3 / N);
  assert.equal(failed > 0, true);
});

test('the real fruit level is easy by design (cap = target): complete is only possible with exactly three, so any complete is right', () => {
  const lv = L.get('math.count.fruit.L1');
  const rng = R.mulberry32(99);
  for (let i = 0; i < 300; i++) {
    const res = randomPlayer(lv, rng, 80);
    assert.equal(res.status === 'failed', false);
    assert.equal(res.wrong, 0);
  }
});

test('stars used by the engine are the reward rule stars', () => {
  for (const w of [0, 1, 2]) assert.equal(Rw.roundStars(w), 3 - w);
  assert.equal(Rw.MAX_WRONG, 3);
});
