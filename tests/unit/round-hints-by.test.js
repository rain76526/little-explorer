'use strict';
// The hint of a wrong answer depends on WHERE it went wrong (voice.hintsBy = { kind, short, extra }), not on how many wrong answers came before.
// A level without hintsBy keeps the old rule (the 1st new wrong answer says hints[0], the 2nd hints[1]).
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');

const P = 'math.count.fruit.';
const lv = (n) => L.get(P + 'L' + n);
// the fruit levels show only as many places as they need (3, 6, 5); these tests are about which hint a kind of mistake gets, so the single slot is made roomy
const wide = (l) => { const c = JSON.parse(JSON.stringify(l)); c.slots[0].capacity = 10; return c; };
// play: [[itemId, slotId?], ...] then press done once
const play = (level, taps) => { const r = R.createRound(level, { seed: 3 }); taps.forEach((t) => r.place(t[0], t[1] || level.slots[0].id)); return r.complete(); };

test('REPRO: level 1 with one apple only (right kind, not enough) no longer says "find apples that look the same" (hint.1)', () => {
  const c = play(wide(lv(1)), [['apple-1']]);
  assert.equal(c.outcome, 'wrong');
  assert.notEqual(c.hintId, P + 'L1.hint.1');
  assert.equal(c.hintId, P + 'L1.hint.2');
});

test('the table: every fruit level maps the three kinds of mistake to an existing line (the existing lines only)', () => {
  const want = {
    1: { kind: 'hint.1', short: 'hint.2', extra: 'hint.2' },
    2: { kind: 'hint.2', short: 'instruction', extra: 'instruction' },
    3: { kind: 'hint.2', short: 'hint.2', extra: 'instruction' },
    4: { kind: 'hint.2', short: 'hint.2', extra: 'hint.2' }
  };
  [1, 2, 3, 4].forEach((n) => ['kind', 'short', 'extra'].forEach((k) => {
    const id = lv(n).voice.hintsBy[k];
    assert.equal(id, P + 'L' + n + '.' + want[n][k], 'L' + n + ' ' + k);
    assert.equal(VL.has(id), true, id);
  }));
});

test('level 1: kind (a banana) -> hint.1; short (one apple) -> hint.2; extra (four apples) -> hint.2', () => {
  assert.equal(play(wide(lv(1)), [['banana-1']]).hintId, P + 'L1.hint.1');
  assert.equal(play(wide(lv(1)), [['apple-1']]).hintId, P + 'L1.hint.2');
  assert.equal(play(wide(lv(1)), [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4']]).hintId, P + 'L1.hint.2');
});

test('level 2: kind (an apple in the banana basket) -> hint.2; short (three apples) and extra -> the instruction again', () => {
  const l = lv(2), A = 'basket-apple', B = 'basket-banana';
  const rest = [['banana-1', B], ['banana-2', B]];
  assert.equal(play(l, [['apple-1', B]].concat([['apple-2', A], ['apple-3', A], ['apple-4', A]], [['banana-1', B]])).hintId, P + 'L2.hint.2');
  assert.equal(play(l, [['apple-1', A], ['apple-2', A], ['apple-3', A]].concat(rest)).hintId, P + 'L2.instruction');
  assert.equal(play(l, [['apple-1', A], ['apple-2', A], ['apple-3', A], ['apple-4', A], ['banana-1', B]]).hintId, P + 'L2.instruction');
});

test('level 3: kind (a banana on the shelf) -> hint.2; short (one apple) -> hint.2; extra (five apples) -> the instruction again', () => {
  const l = wide(lv(3));
  assert.equal(play(l, [['banana-1']]).hintId, P + 'L3.hint.2');
  assert.equal(play(l, [['apple-1']]).hintId, P + 'L3.hint.2');
  assert.equal(play(l, [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4'], ['apple-5']]).hintId, P + 'L3.instruction');
});

test('level 4: kind / short / extra all say hint.2', () => {
  const l = lv(4);
  assert.equal(play(l, [['apple-1'], ['apple-2']]).hintId, P + 'L4.hint.2');                                          // short
  assert.equal(play(l, [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4'], ['banana-1']]).hintId, P + 'L4.hint.2');   // extra
  assert.equal(play(l, [['apple-1'], ['apple-2'], ['apple-3'], ['banana-1'], ['leaf-1']]).hintId, P + 'L4.hint.2');    // a leaf
});

test('several mistakes at once: kind first, then extra, then short', () => {
  const level = wide(lv(1));
  // a banana AND four apples (kind + extra) -> kind
  assert.equal(play(level, [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4'], ['banana-1']]).hintId, P + 'L1.hint.1');
  level.voice.hintsBy = { kind: 'K', short: 'S', extra: 'E' };
  assert.equal(play(level, [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4'], ['banana-1']]).hintId, 'K');
  assert.equal(play(level, [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4']]).hintId, 'E');
  assert.equal(play(level, [['apple-1']]).hintId, 'S');
});

test('a kind of mistake the level gives no line for: only common.wrong is said (no hint, no wrong hint); the marks on the screen stay', () => {
  const level = JSON.parse(JSON.stringify(lv(1)));
  level.voice.hintsBy = { kind: P + 'L1.hint.1' };
  const c = play(level, [['apple-1']]);
  assert.equal(c.outcome, 'wrong'); assert.equal(c.hintId, null); assert.deepEqual(c.speak, []);
  assert.ok(c.feedbackTargets.length > 0 && c.feedbackTargets.every((t) => t.hintId === null));
});

test('the same mistake again says the same line and is not counted again; a different mistake says its own line', () => {
  const r = R.createRound(lv(1), { seed: 3 });
  r.place('apple-1', 'basket');
  const a = r.complete(), b = r.complete();
  assert.deepEqual([a.hintId, b.hintId, b.repeated, b.wrongCount], [P + 'L1.hint.2', P + 'L1.hint.2', true, 1]);
  r.place('banana-1', 'basket');
  const c = r.complete();
  assert.deepEqual([c.hintId, c.newWrong, c.wrongCount], [P + 'L1.hint.1', true, 2]);
  assert.ok(c.feedbackTargets.every((t) => t.hintId === P + 'L1.hint.1'));
});

test('a level WITHOUT hintsBy is exactly as before: the 1st new wrong answer says hint 1, the 2nd hint 2, whatever the mistake was', () => {
  const level = JSON.parse(JSON.stringify(lv(1))); delete level.voice.hintsBy;
  const r = R.createRound(level, { seed: 3 });
  r.place('apple-1', 'basket');
  assert.equal(r.complete().hintId, P + 'L1.hint.1');
  r.place('apple-2', 'basket');
  assert.equal(r.complete().hintId, P + 'L1.hint.2');
  ['logic.pattern.abab.L1', 'story.sequence.wash-hands.L1'].forEach((id) => assert.equal(L.get(id).voice.hintsBy, undefined, id + ' has no hintsBy'));
});

test('level 3: apples already fixed on the shelf count towards the six - five more apples is "too many" (marked extra), not "not enough"', () => {
  const c = play(wide(lv(3)), [['apple-1'], ['apple-2'], ['apple-3'], ['apple-4'], ['apple-5']]);
  const types = c.feedbackTargets.map((t) => t.type);
  assert.ok(types.includes('extra') && !types.includes('short'), types.join());
  const d = play(lv(3), [['apple-1'], ['apple-2'], ['apple-3']]);   // 2 + 3 = 5: one short
  assert.deepEqual(d.feedbackTargets.map((t) => t.type), ['short']);
});
