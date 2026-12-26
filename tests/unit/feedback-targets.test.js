'use strict';
// Where a wrong answer is marked: the marks must point at what the child placed, never at the answer.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');

const it = (id, kind, extra) => Object.assign({ id, kind }, extra || {});
const lv = (slots, answer, items) => ({ levelId: 'x', items: items || [], slots, answer, voice: { instruction: 'a', hints: ['h1', 'h2'] } });
const sl = (id, cap) => ({ id, capacity: cap || 1, min: 0 });

test('count: wrong kinds and the surplus are marked one by one, too few gives one "short" without a number', () => {
  const level = lv([sl('b', 6)], { type: 'count', slot: 'b', equals: 3, kind: 'apple' });
  const t1 = R.feedbackTargets(level, { b: [it('a1', 'apple'), it('a2', 'apple'), it('a3', 'apple'), it('a4', 'apple'), it('n1', 'banana')] }, 'h1');
  assert.deepEqual(t1.map((t) => [t.type, t.itemId]), [['wrong-item', 'n1'], ['extra', 'a4']]);
  assert.equal(t1[0].wrongKind, 'banana');
  const t2 = R.feedbackTargets(level, { b: [it('a1', 'apple'), it('a2', 'apple')] }, 'h1');
  assert.deepEqual(t2, [{ type: 'short', slotId: 'b', hintId: 'h1' }]);
  assert.equal('missing' in t2[0], false, 'no number');
});

test('kind-count and min-kind', () => {
  const kc = lv([sl('b', 6)], { type: 'kind-count', slot: 'b', kind: 'apple', equals: 2 });
  assert.deepEqual(R.feedbackTargets(kc, { b: [it('a1', 'apple'), it('a2', 'apple'), it('a3', 'apple'), it('x', 'banana')] }).map((t) => [t.type, t.itemId]), [['extra', 'a3']]);
  assert.deepEqual(R.feedbackTargets(kc, { b: [it('a1', 'apple'), it('x', 'banana')] }).map((t) => t.type), ['short']);
  const mk = lv([sl('b', 6)], { type: 'min-kind', slot: 'b', kind: 'apple', atLeast: 2 });
  assert.deepEqual(R.feedbackTargets(mk, { b: [it('a1', 'apple')] }).map((t) => t.type), ['short']);
  assert.deepEqual(R.feedbackTargets(mk, { b: [it('a1', 'apple'), it('a2', 'apple')] }), []);
});

test('one-of, two slots: only the wrong slot is marked, the right one stays neutral', () => {
  const level = lv([sl('first'), sl('second')], [{ type: 'one-of', slot: 'first', kinds: ['a'] }, { type: 'one-of', slot: 'second', kinds: ['b'] }]);
  const t = R.feedbackTargets(level, { first: [it('i1', 'a')], second: [it('i2', 'z')] }, 'h2');
  assert.deepEqual(t, [{ type: 'wrong-item', slotId: 'second', hintId: 'h2', itemId: 'i2', wrongKind: 'z' }]);
});

test('sequence: only the positions that differ; a swap of neighbours marks exactly those two', () => {
  const level = lv([sl('s1'), sl('s2'), sl('s3'), sl('s4')], { type: 'sequence', slots: ['s1', 's2', 's3', 's4'], expect: ['a', 'b', 'c', 'd'] });
  const t = R.feedbackTargets(level, { s1: [it('1', 'a')], s2: [it('3', 'c')], s3: [it('2', 'b')], s4: [it('4', 'd')] });
  assert.deepEqual(t.map((x) => x.slotId), ['s2', 's3']);
});

test('match: wrong situation/action pairs only', () => {
  const level = lv([sl('m1'), sl('m2')], { type: 'match', pairs: [{ slot: 'm1', kind: 'x' }, { slot: 'm2', kind: 'y' }] });
  assert.deepEqual(R.feedbackTargets(level, { m1: [it('p', 'x')], m2: [it('q', 'x')] }).map((x) => [x.slotId, x.itemId]), [['m2', 'q']]);
});

test('a fixed item is never marked', () => {
  const level = lv([sl('b', 6)], { type: 'count', slot: 'b', equals: 1, kind: 'apple' });
  const t = R.feedbackTargets(level, { b: [it('f', 'banana', { fixedIn: 'b' }), it('a1', 'apple')] });
  assert.deepEqual(t, []);
});

// Property test over all 20 levels: random fills, seeded.
test('every wrong submission of every level: targets exist, point at what the child placed, never at a slot that is right, carry only whitelisted fields', () => {
  const KEYS = ['type', 'slotId', 'itemId', 'wrongKind', 'hintId'];
  let wrongSeen = 0;
  for (const id of L.ids()) {
    const level = L.get(id);
    const rnd = R.mulberry32(7);
    let wrongHere = 0;
    for (let k = 0; k < 400 && wrongHere < 25; k++) {
      const r = R.createRound(level, { seed: k });
      if (level.startIn && rnd() < 0.7) { const ids = Object.keys(level.startIn); r.tap(ids[Math.floor(rnd() * ids.length)]); }   // a level that starts with things in the way: the child takes one out
      for (let step = 0; step < 40 && !r.view().canComplete; step++) {
        const tray = r.view().tray;
        if (!tray.length) break;
        const item = tray[Math.floor(rnd() * tray.length)];
        const ts = r.targetsFor(item.id);
        if (!ts.length) continue;
        r.place(item.id, ts[Math.floor(rnd() * ts.length)]);
      }
      if (!r.view().canComplete) continue;
      const slotsNow = {};
      r.view().slots.forEach((s) => { slotsNow[s.id] = s.items.map((i) => i.id); });
      const c = r.complete();
      if (c.outcome !== 'wrong' && c.outcome !== 'failed') continue;
      if (c.outcome === 'failed') continue;
      wrongHere++; wrongSeen++;
      assert.ok(c.feedbackTargets.length >= 1, id + ' has a target');
      const placement = {};
      r.view().slots.forEach((s) => { placement[s.id] = s.items; });
      const holds = (slotId) => R.clausesOf(level).filter((cl) => (cl.slot === slotId) || (cl.slots && cl.slots.includes(slotId)) || (cl.pairs && cl.pairs.some((p) => p.slot === slotId)));
      c.feedbackTargets.forEach((t) => {
        Object.keys(t).forEach((key) => assert.ok(KEYS.includes(key), id + ' field ' + key));
        assert.ok(level.slots.some((s) => s.id === t.slotId), id + ' slot exists');
        if (t.itemId !== undefined) assert.ok(slotsNow[t.slotId].includes(t.itemId), id + ' item is in that slot');
        assert.ok(holds(t.slotId).some((cl) => !R.judge({ answer: cl }, placement)), id + ' slot ' + t.slotId + ' belongs to a clause that does not hold');
        assert.equal(t.hintId, c.hintId);
      });
      // the same wrong answer again: same marks, same hint, no new wrong
      const again = r.complete();
      if (again.outcome === 'wrong') {
        assert.deepEqual(again.feedbackTargets, c.feedbackTargets, id);
        assert.equal(again.hintId, c.hintId);
        assert.equal(again.wrongCount, c.wrongCount);
        assert.equal(again.newWrong, false);
      }
    }
    assert.ok(wrongHere > 0 || level.noWrong, id + ' produced no wrong answer to check');   // noWrong: no wrong answer exists (chapter 6 level 1)
  }
  assert.ok(wrongSeen > 100);
});

test('correct answers: common.correct only when the level has no line of its own', () => {
  const level = lv([sl('b', 4)], { type: 'count', slot: 'b', equals: 1, kind: 'apple' }, [it('a1', 'apple')]);
  const r = R.createRound(level, { seed: 1 });
  r.place('a1', 'b');
  assert.deepEqual(r.complete().speak, ['common.correct']);
  const own = Object.assign({}, level, { voice: { instruction: 'a', correct: 'own.correct', hints: [] } });
  const r2 = R.createRound(own, { seed: 1 });
  r2.place('a1', 'b');
  assert.deepEqual(r2.complete().speak, ['own.correct']);
});
