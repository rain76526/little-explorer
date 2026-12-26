'use strict';
// 兔子的水果商店: the four counting levels, checked by playing every state a child could submit and comparing
// the counts with the table in LEVEL-SPEC-20.md section 5.5.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const T = require('../../src/domain/tasks.js');

const IDS = T.levelIdsOf('math.count.fruit');
const lv = (n) => L.get('math.count.fruit.L' + n);
const chance = (correct, total) => Math.min(1, 3 * correct / total);   // the spec's formula for "within three different submits"

// every non-empty set of movable items that fits (single-slot levels), played and judged
function subsets(level) {
  const movable = level.items.filter((i) => i.fixedIn === undefined);
  const room = level.slots[0].capacity - level.items.filter((i) => i.fixedIn !== undefined).length;
  let total = 0, wins = 0;
  for (let m = 1; m < (1 << movable.length); m++) {
    const pick = movable.filter((_, i) => (m >> i) & 1);
    if (pick.length > room) continue;
    total += 1;
    const r = R.createRound(level, { seed: 1 });
    pick.forEach((i) => r.tap(i.id));
    if (r.complete().outcome === 'correct') wins += 1;
  }
  return [wins, total];
}

test('the four fruit levels exist and are playable descriptions with known voice lines', () => {
  assert.deepEqual(IDS, [1, 2, 3, 4].map((n) => 'math.count.fruit.L' + n));
  IDS.forEach((id) => {
    const l = L.get(id);
    assert.equal(R.checkLevel(l), true, id);
    [l.voice.instruction, l.voice.complete, l.voice.correct].concat(l.voice.hints, Object.values(l.voice.hintsBy), l.items.map((i) => i.voice)).forEach((v) => assert.equal(VL.has(v), true, id + ' ' + v));
  });
});

test('level 1 has 4 right states of 92 (exactly three apples; the basket has the three places the order needs, so 255 states of the spec shrink to the 92 that fit)', () => {
  assert.deepEqual(subsets(lv(1)), [4, 92]);
  assert.equal((100 * chance(4, 92)).toFixed(2), '13.04');
});

test('level 3 has 5 right states of 162 (four more red apples, no banana; the shelf shows six places, four free)', () => {
  assert.deepEqual(subsets(lv(3)), [5, 162]);
  assert.equal((100 * chance(5, 162)).toFixed(2), '9.26');
});

test('spec 5.5: level 4 has 10 right states of 637 (three apples and two bananas, no leaf)', () => {
  assert.deepEqual(subsets(lv(4)), [10, 637]);
  assert.equal((100 * chance(10, 637)).toFixed(2), '4.71');
});

test('level 2 (two baskets): only the exact split wins. Counted here with the basket caps of the spec text (4 and 2): 1 right of 482 submittable states, NOT the 1/64 of table 5.5 (which counts every object put in one of two baskets with no caps)', () => {
  const l = lv(2), N = l.items.length;
  let total = 0, wins = 0, allPlaced = 0, allPlacedWins = 0;
  for (let c = 0; c < Math.pow(3, N); c++) {
    let x = c;
    const as = [];
    for (let i = 0; i < N; i++) { as.push(x % 3); x = Math.floor(x / 3); }   // 0 = apple basket, 1 = banana basket, 2 = left on the table
    if (as.every((a) => a === 2)) continue;
    const r = R.createRound(l, { seed: 1 });
    let fits = true;
    as.forEach((a, i) => { if (a !== 2 && r.place(l.items[i].id, l.slots[a].id).action === 'full') fits = false; });
    if (!fits) continue;
    total += 1;
    const ok = r.complete().outcome === 'correct';
    if (ok) wins += 1;
    if (as.every((a) => a !== 2)) { allPlaced += 1; if (ok) allPlacedWins += 1; }
  }
  assert.deepEqual([wins, total], [1, 482]);
  assert.deepEqual([allPlacedWins, allPlaced], [1, 15]);
});

test('counting levels: done is blocked only when nothing has been put out; too few, wrong or too many can be judged (and are wrong)', () => {
  IDS.forEach((id) => {
    const l = L.get(id), r = R.createRound(l, { seed: 2 });
    assert.deepEqual([r.view().canComplete, r.complete().outcome], [false, 'not-ready'], id + ' empty');
    const first = r.view().tray[0];
    r.tap(first.id);
    assert.equal(r.view().canComplete, true, id + ' one thing is enough to press done');
    assert.equal(r.complete().outcome, 'wrong', id + ' one thing is never the answer');
  });
});

test('level 1: the table has 8 things, the basket has three places (the order), and the goal is shown as three apple pictures', () => {
  const l = lv(1);
  assert.equal(l.items.length, 8);
  assert.equal(l.slots[0].capacity, 3);
  assert.deepEqual(l.goal.glyphs, ['🍎', '🍎', '🍎']);
  const r = R.createRound(l, { seed: 3 });
  const acts = l.items.map((i) => r.tap(i.id).action);
  assert.deepEqual(acts, ['placed', 'placed', 'placed', 'full', 'full', 'full', 'full', 'full'], 'three go in, then the basket is full');
  assert.equal(r.complete().outcome, 'correct', 'the first three are apples (taking order apple-1 .. apple-3)');
});

test('level 1: three apples win; two apples plus a leaf do not; taking the leaf out and an apple in wins (taking out is free); a fourth thing does not fit', () => {
  const r = R.createRound(lv(1), { seed: 4 });
  ['apple-1', 'apple-2', 'leaf-1'].forEach((id) => r.tap(id));
  assert.equal(r.tap('apple-3').action, 'full');
  assert.equal(r.complete().outcome, 'wrong');
  r.tap('leaf-1'); r.tap('apple-3');
  const c = r.complete();
  assert.deepEqual([c.outcome, c.wrongCount, c.stars], ['correct', 1, 2]);
});

test('level 2: a banana in the apple basket is a mistake; apples (any four) and bananas (both) in their own baskets win', () => {
  const r = R.createRound(lv(2), { seed: 5 });
  ['apple-1', 'apple-2', 'apple-3'].forEach((id) => r.place(id, 'basket-apple'));
  r.place('banana-1', 'basket-apple');
  r.place('banana-2', 'basket-banana');
  assert.equal(r.complete().outcome, 'wrong');
  r.place('banana-1', 'basket-banana');          // the banana basket is full (2): banana-1 cannot come in
  assert.equal(r.view().slots[1].items.length, 2);
  const all = R.createRound(lv(2), { seed: 5 });
  ['apple-1', 'apple-2', 'apple-3', 'apple-4'].forEach((id) => all.place(id, 'basket-apple'));
  ['banana-1', 'banana-2'].forEach((id) => all.place(id, 'basket-banana'));
  assert.equal(all.complete().outcome, 'correct');
});

test('level 2: each basket says "enough" at its own size and the total is 6', () => {
  const l = lv(2), r = R.createRound(l, { seed: 6 });
  assert.deepEqual(l.slots.map((s) => s.capacity), [4, 2]);
  ['apple-1', 'apple-2', 'apple-3', 'apple-4'].forEach((id) => r.place(id, 'basket-apple'));
  const f = r.place('banana-1', 'basket-apple');
  assert.deepEqual([f.action, f.speak], ['full', ['common.full']]);
  assert.equal(r.view().slots[0].items.length + r.view().slots[1].items.length, 4);
});

test('level 3: two red apples stay on the shelf; the child adds four; bananas on the shelf are wrong; the shelf shows six places in all', () => {
  const l = lv(3), r = R.createRound(l, { seed: 7 });
  const v = r.view();
  assert.deepEqual(v.slots[0].fixed, [true, true]);
  assert.equal(v.tray.length, 8, 'five red apples and three bananas wait in the box');
  assert.equal(r.tap('shelf-apple-1').action, 'ignored');
  ['apple-1', 'apple-2', 'apple-3'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'wrong', 'only three added');
  r.tap('banana-1');
  assert.equal(r.complete().outcome, 'wrong', 'three apples and a banana');
  r.tap('banana-1'); r.tap('apple-4');
  assert.equal(r.complete().outcome, 'correct');
  const all = R.createRound(l, { seed: 8 });
  l.items.filter((i) => i.fixedIn === undefined).forEach((i) => all.tap(i.id));
  assert.equal(all.view().slots[0].items.length, 6, 'two fixed and four more: the shelf is full');
  assert.equal(all.complete().outcome, 'correct', 'the first four added are the red apples');
});

test('level 4: the basket takes five; a sixth says enough; 3 apples + 2 bananas win, 4 apples + 1 banana and 3 apples + 1 banana + 1 leaf do not', () => {
  const l = lv(4);
  let r = R.createRound(l, { seed: 9 });
  ['apple-1', 'apple-2', 'apple-3', 'banana-1', 'banana-2'].forEach((id) => r.tap(id));
  assert.equal(r.tap('leaf-1').action, 'full', 'full but may still press done');
  assert.equal(r.view().canComplete, true);
  assert.equal(r.complete().outcome, 'correct');
  r = R.createRound(l, { seed: 9 });
  ['apple-1', 'apple-2', 'apple-3', 'apple-4', 'banana-1'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'wrong');
  r = R.createRound(l, { seed: 9 });
  ['apple-1', 'apple-2', 'apple-3', 'banana-1', 'leaf-1'].forEach((id) => r.tap(id));
  assert.equal(r.complete().outcome, 'wrong');
});

test('the same wrong composition (by kind) counts once, whichever apple was taken', () => {
  const r = R.createRound(lv(4), { seed: 10 });
  ['apple-1', 'apple-2', 'banana-1'].forEach((id) => r.tap(id));
  assert.equal(r.complete().wrongCount, 1);
  r.tap('apple-2'); r.tap('apple-3');            // two apples and a banana again, other apple
  const c = r.complete();
  assert.deepEqual([c.wrongCount, c.repeated], [1, true]);
});

test('three different wrong submits end every level; the hints follow where the answer went wrong (voice.hintsBy)', () => {
  // submit 1 = {apple} (right kind, not enough), submit 2 = {apple, banana} (a banana is there)
  const hints = {
    1: ['籃子裡要剛好三顆蘋果，其他東西不要放進去。', '先找長得一樣的蘋果。'],
    2: ['蘋果放蘋果籃，香蕉放香蕉籃。蘋果四顆，香蕉兩根，放好了就按綠色的勾勾。', '蘋果進蘋果籃，香蕉進香蕉籃。'],
    3: ['還要四顆紅蘋果，香蕉不能放上架。', '還要四顆紅蘋果，香蕉不能放上架。'],
    4: ['五個裡面要剛好三顆蘋果和兩根香蕉。', '五個裡面要剛好三顆蘋果和兩根香蕉。']
  };
  IDS.forEach((id, i) => {
    const l = L.get(id), r = R.createRound(l, { seed: 11 });
    const slot = l.slots[0].id;
    const mv = (kind, n) => l.items.filter((x) => x.kind === kind && x.fixedIn === undefined)[n].id;
    const out = [];
    // three different compositions: {apple}, {apple, banana}, {apple, apple, banana}
    [mv('apple', 0), mv('banana', 0), mv('apple', 1)].forEach((id) => { r.place(id, slot); out.push(r.complete()); });
    assert.deepEqual(out.map((o) => o.outcome), ['wrong', 'wrong', 'failed'], id);
    assert.deepEqual(out.slice(0, 2).map((o) => VL.textOf(o.speak[0])), hints[i + 1], id);
  });
});

test('random tapping: three stars by luck stays small on every fruit level', () => {
  const rng = R.mulberry32(31);
  IDS.forEach((id) => {
    const l = L.get(id), N = 1500;
    let won3 = 0, won = 0;
    for (let n = 0; n < N; n++) {
      const r = R.createRound(l, { seed: Math.floor(rng() * 4294967296) });
      for (let k = 0; k < 80 && r.view().status === 'playing'; k++) {
        const v = r.view();
        if (v.canComplete && rng() < 0.3) r.complete();
        else r.place(l.items[Math.floor(rng() * l.items.length)].id, l.slots[Math.floor(rng() * l.slots.length)].id);
      }
      const v = r.view();
      if (v.status === 'won') { won += 1; if (v.wrongCount === 0) won3 += 1; }
    }
    assert.equal(won3 / N < 0.1, true, id + ' three stars ' + won3 / N);
    assert.equal(won / N < 0.4, true, id + ' any win ' + won / N);
  });
});
