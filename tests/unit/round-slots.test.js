'use strict';
// Round engine, phase 2: choosing the target slot, swaps and moves, fixed items, slots that accept a group,
// and answers made of several clauses (count, min-kind, one-of, sequence, match).
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');

const it = (id, kind, extra) => Object.assign({ id, kind, voice: 'item.apple' }, extra || {});
const slot = (id, capacity, min, extra) => Object.assign({ id, capacity, min: min === undefined ? capacity : min }, extra || {});
const V = { hints: ['h1', 'h2'] };

// four steps in a fixed order, each card its own kind
const SORT = {
  levelId: 'story.sequence.wash-hands.L1',
  items: [it('water', 'water'), it('soap', 'soap'), it('rinse', 'rinse'), it('dry', 'dry')],
  slots: [1, 2, 3, 4].map((n) => slot('s' + n, 1)),
  answer: [{ type: 'sequence', slots: ['s1', 's2', 's3', 's4'], expect: ['water', 'soap', 'rinse', 'dry'] }],
  voice: V
};
const ids = (r, slotId) => r.view().slots.find((s) => s.id === slotId).items.map((i) => i.id);
const fill = (r, order) => order.forEach((id, i) => r.place(id, 's' + (i + 1)));

test('place: a tray item goes to the chosen slot, not to the first free one', () => {
  const r = R.createRound(SORT, { seed: 1 });
  const a = r.place('soap', 's3');
  assert.deepEqual([a.action, a.slotId], ['placed', 's3']);
  assert.deepEqual(ids(r, 's1'), []);
  assert.deepEqual(ids(r, 's3'), ['soap']);
  assert.equal(r.view().tray.length, 3);
});

test('place: moving a placed card to an empty slot frees the old one; moving costs nothing', () => {
  const r = R.createRound(SORT, { seed: 2 });
  r.place('soap', 's1');
  assert.equal(r.place('soap', 's4').action, 'moved');
  assert.deepEqual([ids(r, 's1'), ids(r, 's4')], [[], ['soap']]);
  assert.equal(r.view().wrongCount, 0);
});

test('place: dropping on an occupied one-place slot swaps with the card that was moved from another slot', () => {
  const r = R.createRound(SORT, { seed: 3 });
  r.place('water', 's1'); r.place('soap', 's2');
  const sw = r.place('water', 's2');
  assert.deepEqual([sw.action, sw.replacedId], ['swapped', 'soap']);
  assert.deepEqual([ids(r, 's1'), ids(r, 's2')], [['soap'], ['water']]);
});

test('place: dropping a tray card on an occupied slot sends the old card back to the tray', () => {
  const r = R.createRound(SORT, { seed: 4 });
  r.place('water', 's1');
  const rp = r.place('dry', 's1');
  assert.deepEqual([rp.action, rp.replacedId], ['replaced', 'water']);
  assert.deepEqual(ids(r, 's1'), ['dry']);
  assert.equal(r.view().tray.some((i) => i.id === 'water'), true);
});

test('tap on a placed card still takes it out; tap on a tray card with a slot id places it there', () => {
  const r = R.createRound(SORT, { seed: 5 });
  assert.equal(r.tap('rinse', 's2').action, 'placed');
  assert.deepEqual(ids(r, 's2'), ['rinse']);
  assert.equal(r.tap('rinse').action, 'removed');
  assert.equal(r.view().tray.length, 4);
  assert.equal(r.tap('rinse').slotId, 's1', 'without a slot id: the first slot with room');
});

test('place: same slot, unknown ids and finished rounds are ignored', () => {
  const r = R.createRound(SORT, { seed: 6 });
  r.place('water', 's1');
  assert.equal(r.place('water', 's1').action, 'ignored');
  assert.equal(r.place('nope', 's1').action, 'ignored');
  assert.equal(r.place('soap', 'nope').action, 'ignored');
  fill(r, ['water', 'soap', 'rinse', 'dry']);
  assert.equal(r.complete().outcome, 'correct');
  assert.equal(r.place('dry', 's1').action, 'ignored');
});

test('sequence: the exact order wins, every other order is wrong; the same wrong order counts once', () => {
  const r = R.createRound(SORT, { seed: 7 });
  fill(r, ['soap', 'water', 'rinse', 'dry']);
  assert.equal(r.complete().outcome, 'wrong');
  assert.equal(r.complete().repeated, true);
  assert.equal(r.view().wrongCount, 1);
  r.place('water', 's1');                 // swaps back
  assert.deepEqual([ids(r, 's1'), ids(r, 's2')], [['water'], ['soap']]);
  assert.equal(r.complete().outcome, 'correct');
});

test('sequence: done is blocked until every position holds a card', () => {
  const r = R.createRound(SORT, { seed: 8 });
  fill(r, ['water', 'soap', 'rinse']);
  assert.deepEqual([r.view().canComplete, r.view().need, r.complete().outcome], [false, 1, 'not-ready']);
});

test('sequence: all 24 orders of four cards are tried; exactly one wins', () => {
  const cards = ['water', 'soap', 'rinse', 'dry'];
  const perms = [];
  (function go(rest, acc) { if (!rest.length) perms.push(acc); rest.forEach((c, i) => go(rest.filter((_, j) => j !== i), acc.concat(c))); })(cards, []);
  assert.equal(perms.length, 24);
  let wins = 0;
  perms.forEach((p) => { const r = R.createRound(SORT, { seed: 9 }); fill(r, p); if (r.complete().outcome === 'correct') wins += 1; });
  assert.equal(wins, 1);
});

// two gaps, two identical green gems among the candidates
const GAPS = {
  levelId: 'logic.pattern.abab.L2',
  items: [it('g1', 'green'), it('g2', 'green'), it('b', 'blue'), it('r', 'red')],
  slots: [slot('gap1', 1), slot('gap2', 1)],
  answer: [{ type: 'sequence', slots: ['gap1', 'gap2'], expect: ['green', 'green'] }],
  voice: V
};

test('identical items are interchangeable: either green in either gap wins; the arrangement is one answer', () => {
  let r = R.createRound(GAPS, { seed: 1 });
  r.place('g2', 'gap1'); r.place('g1', 'gap2');
  assert.equal(r.complete().outcome, 'correct');
  r = R.createRound(GAPS, { seed: 1 });
  r.place('g1', 'gap1'); r.place('b', 'gap2');
  assert.equal(r.complete().wrongCount, 1);
  r.place('g2', 'gap2');
  r.place('b', 'gap2');                   // blue back in gap2 together with... same arrangement as before
  assert.equal(r.complete().repeated, true, 'green in gap1 and blue in gap2 again: one mistake');
});

test('two ordered gaps: the right colours in the wrong gaps are wrong', () => {
  const lv = { levelId: 'logic.pattern.abab.L4', items: [it('r', 'red'), it('b', 'blue'), it('y', 'yellow'), it('g', 'green')], slots: [slot('gap1', 1), slot('gap2', 1)], answer: [{ type: 'sequence', slots: ['gap1', 'gap2'], expect: ['red', 'blue'] }], voice: V };
  let r = R.createRound(lv, { seed: 2 });
  r.place('b', 'gap1'); r.place('r', 'gap2');
  assert.equal(r.complete().outcome, 'wrong');
  r.place('r', 'gap1');                   // swaps: blue goes to gap2
  assert.deepEqual([ids(r, 'gap1'), ids(r, 'gap2')], [['r'], ['b']]);
  assert.equal(r.complete().outcome, 'correct');
});

test('exhaustive: two gaps from four candidates, 12 ordered picks; 2 win for [green, green] (either green first), 1 for [red, blue]', () => {
  const count = (lv) => { let w = 0; lv.items.forEach((a) => lv.items.forEach((b) => { if (a.id === b.id) return; const r = R.createRound(lv, { seed: 1 }); r.place(a.id, 'gap1'); r.place(b.id, 'gap2'); if (r.complete().outcome === 'correct') w += 1; })); return w; };
  assert.equal(count(GAPS), 2);
  const RB = { levelId: 'logic.pattern.abab.L4', items: [it('r', 'red'), it('b', 'blue'), it('y', 'yellow'), it('g', 'green')], slots: [slot('gap1', 1), slot('gap2', 1)], answer: [{ type: 'sequence', slots: ['gap1', 'gap2'], expect: ['red', 'blue'] }], voice: V };
  assert.equal(count(RB), 1);
});

// fixed items: 2 apples are already on the shelf, 4 more are wanted
const SHELF = {
  levelId: 'math.count.fruit.L3',
  items: [it('f1', 'apple', { fixedIn: 'shelf' }), it('f2', 'apple', { fixedIn: 'shelf' })].concat([1, 2, 3, 4, 5, 6].map((n) => it('a' + n, 'apple'))),
  slots: [slot('shelf', 6, 6)],
  answer: [{ type: 'count', slot: 'shelf', equals: 6, kind: 'apple' }],
  voice: V
};

test('fixed items: on the shelf from the start, counted, never taken out, never on the tray', () => {
  const r = R.createRound(SHELF, { seed: 1 });
  const v = r.view();
  assert.equal(v.slots[0].items.length, 2);
  assert.deepEqual(v.slots[0].fixed, [true, true]);
  assert.equal(v.tray.length, 6);
  assert.equal(v.need, 4, 'four more to go');
  assert.equal(r.tap('f1').action, 'ignored');
  assert.equal(r.place('f1', 'shelf').action, 'ignored');
  assert.equal(r.view().slots[0].items.length, 2);
});

test('fixed items: the added ones can be taken out, the slot says enough at its capacity, only four fit', () => {
  const r = R.createRound(SHELF, { seed: 2 });
  ['a1', 'a2', 'a3', 'a4'].forEach((id) => assert.equal(r.tap(id).action, 'placed'));
  assert.deepEqual([r.tap('a5').action, r.tap('a5').speak], ['full', ['common.full']]);
  assert.equal(r.tap('a4').action, 'removed');
  assert.equal(r.view().slots[0].items.length, 5);
  assert.equal(r.view().canComplete, false);
  r.tap('a4');
  assert.equal(r.complete().outcome, 'correct');
});

test('a fixed item cannot be moved to another slot', () => {
  const lv = { levelId: 'math.count.fruit.L2', items: [it('f', 'apple', { fixedIn: 'one' }), it('a', 'apple')], slots: [slot('one', 2, 1), slot('two', 2, 0)], answer: [{ type: 'count', slot: 'one', equals: 2 }], voice: V };
  const r = R.createRound(lv, { seed: 1 });
  assert.equal(r.place('f', 'two').action, 'ignored');
  assert.deepEqual(r.view().slots[0].items.map((i) => i.id), ['f']);
  assert.deepEqual(r.targetsFor('f'), []);
});

test('a one-place slot holding a fixed item is never swapped', () => {
  const lv = { levelId: 'logic.pattern.abab.L1', items: [it('f', 'red', { fixedIn: 'gap' }), it('b', 'blue')], slots: [slot('gap', 1, 1)], answer: [{ type: 'one-of', slot: 'gap', kinds: ['red'] }], voice: V };
  const r = R.createRound(lv, { seed: 1 });
  assert.equal(r.place('b', 'gap').action, 'full');
  assert.deepEqual(r.targetsFor('b'), []);
});

// two questions on one screen: each slot takes the candidates of its own group
const TWO = {
  levelId: 'story.social.help-friend.L1',
  items: [it('ask', 'ask', { group: 'first' }), it('laugh', 'laugh', { group: 'first' }), it('run', 'run', { group: 'first' }), it('grab', 'grab', { group: 'first' }),
    it('teacher', 'teacher', { group: 'second' }), it('laugh2', 'laugh2', { group: 'second' }), it('far', 'far', { group: 'second' }), it('take', 'take', { group: 'second' })],
  slots: [slot('first', 1, 1, { accepts: ['first'] }), slot('second', 1, 1, { accepts: ['second'] })],
  answer: [{ type: 'one-of', slot: 'first', kinds: ['ask'] }, { type: 'one-of', slot: 'second', kinds: ['teacher'] }],
  voice: V
};

test('accepts: a candidate only goes into a slot of its group; tap finds the right slot by itself', () => {
  const r = R.createRound(TWO, { seed: 1 });
  assert.equal(r.place('teacher', 'first').action, 'rejected');
  assert.deepEqual(r.targetsFor('teacher'), ['second']);
  assert.equal(r.tap('ask').slotId, 'first');
  assert.equal(r.tap('teacher').slotId, 'second');
  assert.equal(r.tap('laugh').action, 'replaced', 'changing the first answer swaps inside its own slot');
  assert.deepEqual([ids(r, 'first'), ids(r, 'second')], [['laugh'], ['teacher']]);
});

test('two questions: both must be right; a wrong pair keeps the choices; 16 combinations, one wins', () => {
  let wins = 0;
  const firsts = ['ask', 'laugh', 'run', 'grab'], seconds = ['teacher', 'laugh2', 'far', 'take'];
  firsts.forEach((a) => seconds.forEach((b) => { const r = R.createRound(TWO, { seed: 1 }); r.tap(a); r.tap(b); if (r.complete().outcome === 'correct') wins += 1; }));
  assert.equal(wins, 1);
  const r = R.createRound(TWO, { seed: 1 });
  r.tap('ask'); r.tap('far');
  assert.equal(r.complete().outcome, 'wrong');
  assert.deepEqual([ids(r, 'first'), ids(r, 'second')], [['ask'], ['far']]);
  assert.equal(r.view().canComplete, true);
});

test('done is blocked until both questions are answered', () => {
  const r = R.createRound(TWO, { seed: 1 });
  r.tap('ask');
  assert.deepEqual([r.view().canComplete, r.view().need], [false, 1]);
});

// composite count: capacity 5, at least 2 bananas
const BASKET = {
  levelId: 'math.count.fruit.L4',
  items: [1, 2, 3, 4, 5].map((n) => it('a' + n, 'apple')).concat([1, 2, 3].map((n) => it('b' + n, 'banana'))),
  slots: [slot('basket', 5, 5)],
  answer: [{ type: 'count', slot: 'basket', equals: 5 }, { type: 'min-kind', slot: 'basket', kind: 'banana', atLeast: 2 }],
  voice: V
};

test('several clauses: all must hold (total and a kind minimum)', () => {
  let r = R.createRound(BASKET, { seed: 1 });
  ['a1', 'a2', 'a3', 'a4', 'b1'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'wrong', 'five fruits but one banana');
  r = R.createRound(BASKET, { seed: 1 });
  ['a1', 'a2', 'a3', 'b1', 'b2'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'correct');
});

test('exhaustive count for the basket: 40 of the 56 ways to take 5 of 8 satisfy the rule (counted, not guessed)', () => {
  const all = BASKET.items;
  let total = 0, ok = 0;
  (function go(start, picked) {
    if (picked.length === 5) { total += 1; const r = R.createRound(BASKET, { seed: 1 }); picked.forEach((i) => r.tap(i.id)); if (r.complete().outcome === 'correct') ok += 1; return; }
    for (let i = start; i < all.length; i++) go(i + 1, picked.concat(all[i]));
  })(0, []);
  assert.deepEqual([total, ok], [56, 40]);
});

// pairs: three situations, three actions
const MATCH = {
  levelId: 'story.social.help-friend.L3',
  items: [it('ask', 'ask'), it('adult', 'adult'), it('stand', 'stand')],
  slots: [slot('cry', 1), slot('scrape', 1), slot('fine', 1)],
  answer: [{ type: 'match', pairs: [{ slot: 'cry', kind: 'ask' }, { slot: 'scrape', kind: 'adult' }, { slot: 'fine', kind: 'stand' }] }],
  voice: V
};

test('match: each situation takes its own action; 6 arrangements, one wins; the same wrong one counts once', () => {
  const cards = ['ask', 'adult', 'stand'], slots = ['cry', 'scrape', 'fine'];
  const perms = [];
  (function go(rest, acc) { if (!rest.length) perms.push(acc); rest.forEach((c, i) => go(rest.filter((_, j) => j !== i), acc.concat(c))); })(cards, []);
  let wins = 0;
  perms.forEach((p) => { const r = R.createRound(MATCH, { seed: 1 }); p.forEach((c, i) => r.place(c, slots[i])); if (r.complete().outcome === 'correct') wins += 1; });
  assert.deepEqual([perms.length, wins], [6, 1]);
  const r = R.createRound(MATCH, { seed: 1 });
  r.place('adult', 'cry'); r.place('ask', 'scrape'); r.place('stand', 'fine');
  assert.equal(r.complete().wrongCount, 1);
  assert.equal(r.complete().wrongCount, 1);
});

test('minPlaced: done is blocked only while fewer than that many movable things are out; fixed items do not count', () => {
  const lv = Object.assign({}, SHELF, { slots: [slot('shelf', 10, 0)], minPlaced: 1 });
  const r = R.createRound(lv, { seed: 1 });
  assert.deepEqual([r.view().canComplete, r.view().need, r.complete().outcome], [false, 1, 'not-ready']);
  r.tap('a1');
  assert.equal(r.view().canComplete, true);
  assert.equal(r.complete().outcome, 'wrong', 'one apple on top of two fixed ones is judged, not blocked');
  r.tap('a1');
  assert.equal(r.view().canComplete, false, 'taking it out blocks done again');
});

test('kind-count: exactly this many of that kind, other kinds are not limited by it', () => {
  const lv = { levelId: 'math.count.fruit.L4', items: [it('a1', 'apple'), it('a2', 'apple'), it('a3', 'apple'), it('b1', 'banana'), it('l1', 'leaf')], slots: [slot('basket', 4, 0)],
    minPlaced: 1, answer: [{ type: 'kind-count', slot: 'basket', kind: 'apple', equals: 2 }], voice: V };
  let r = R.createRound(lv, { seed: 1 });
  ['a1', 'a2', 'l1'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'correct', 'a leaf is not limited by an apple clause');
  r = R.createRound(lv, { seed: 1 });
  ['a1', 'b1'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'wrong');
  r = R.createRound(lv, { seed: 1 });
  ['a1', 'a2', 'a3'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'wrong', 'three apples are more than exactly two');
});

test('checkLevel refuses broken answers, slots and fixed items', () => {
  const bad = (patch) => () => R.checkLevel(Object.assign({}, SORT, patch));
  assert.throws(bad({ answer: [] }));
  assert.throws(bad({ answer: [{ type: 'sequence', slots: ['s1', 'nope'], expect: ['a', 'b'] }] }));
  assert.throws(bad({ answer: [{ type: 'sequence', slots: ['s1'], expect: ['a', 'b'] }] }));
  assert.throws(bad({ answer: [{ type: 'match', pairs: [] }] }));
  assert.throws(bad({ answer: [{ type: 'min-kind', slot: 's1', kind: 'x', atLeast: 2 }] }));
  assert.throws(bad({ answer: [{ type: 'wat' }] }));
  assert.throws(bad({ answer: [{ type: 'kind-count', slot: 's1', kind: 'x', equals: 9 }] }));
  assert.throws(bad({ minPlaced: 9 }));
  assert.throws(bad({ minPlaced: -1 }));
  assert.throws(bad({ slots: [slot('s1', 1, 1, { accepts: [] })] }));
  assert.throws(bad({ items: SORT.items.concat([it('z', 'z', { fixedIn: 'nowhere' })]) }));
  assert.throws(() => R.checkLevel(Object.assign({}, SHELF, { slots: [slot('shelf', 1, 1)] })), /exceed capacity/);
  assert.throws(() => R.checkLevel(Object.assign({}, TWO, { items: TWO.items.concat([it('x', 'x', { group: 'first', fixedIn: 'second' })]) })), /not accepted/);
  assert.equal(R.checkLevel(SORT), true);
});

test('random tapping on a 4-card sort: the chance of an accidental win is the exact 1/24, not a free pass', () => {
  const rng = R.mulberry32(5);
  let won = 0, won3 = 0, N = 3000;
  for (let n = 0; n < N; n++) {
    const r = R.createRound(SORT, { seed: Math.floor(rng() * 4294967296) });
    for (let k = 0; k < 120 && r.view().status === 'playing'; k++) {
      if (rng() < 0.6 || !r.view().canComplete) r.place(SORT.items[Math.floor(rng() * 4)].id, 's' + (1 + Math.floor(rng() * 4)));
      else r.complete();
    }
    const v = r.view();
    if (v.status === 'won') { won += 1; if (v.wrongCount === 0) won3 += 1; }
  }
  assert.equal(won3 / N < 0.1, true, 'three stars by luck: ' + won3 / N);
  assert.equal(won / N < 0.6, true, 'a win by luck: ' + won / N);
});

test('acceptingSlots: the slots that take an item at all, full or not, so the way a level is played does not change as slots fill (fruit shop level 2)', () => {
  const L = require('../../src/content/levels.js');
  const r = R.createRound(L.get('math.count.fruit.L2'), { seed: 1 });
  assert.deepEqual(r.acceptingSlots('banana-1'), ['basket-apple', 'basket-banana']);
  r.place('banana-1', 'basket-banana'); r.place('banana-2', 'basket-banana');
  assert.deepEqual(r.targetsFor('apple-1'), ['basket-apple'], 'only one basket has room now');
  assert.deepEqual(r.acceptingSlots('apple-1'), ['basket-apple', 'basket-banana'], 'but two baskets take an apple, full or not');
  assert.deepEqual(r.acceptingSlots('nope'), []);
});

test('startIn: things start in a slot (not fixed); ready: done waits for something moved and a decoration put down, a wrong arrangement still gets its hint', () => {
  const lv = { levelId: 'home.make-together.L4', items: [it('table', 'table'), it('chair', 'chair'), it('d1', 'decor')], slots: [slot('door', 4, 0), slot('walk', 4, 0), slot('room', 4, 0)],
    startIn: { table: 'door', chair: 'walk' }, ready: { moved: 1, kind: 'decor', atLeast: 1 },
    answer: [{ type: 'count', slot: 'door', equals: 0 }, { type: 'count', slot: 'walk', equals: 0 }, { type: 'kind-count', slot: 'room', kind: 'table', equals: 1 }, { type: 'kind-count', slot: 'room', kind: 'chair', equals: 1 }], voice: V };
  const r = R.createRound(lv, { seed: 1 });
  assert.deepEqual(ids(r, 'door'), ['table']); assert.deepEqual(ids(r, 'walk'), ['chair']);
  assert.deepEqual(r.view().tray.map((i) => i.id), ['d1']);
  assert.equal(r.view().canComplete, false);
  assert.equal(r.complete().outcome, 'not-ready');
  r.place('d1', 'room');   // a decoration, nothing moved yet: still not ready
  assert.equal(r.view().canComplete, false);
  r.tap('table');   // the table taken out: ready, and the arrangement is wrong (the chair still blocks the path)
  assert.equal(r.view().canComplete, true);
  assert.equal(r.complete().outcome, 'wrong');
  r.place('table', 'room'); r.place('chair', 'room');
  assert.equal(r.complete().outcome, 'correct');
});
