'use strict';
// The numbers a fruit story says come from the level data. A number that is typed into a sentence and not in the data is a bug this file catches.
const test = require('node:test');
const assert = require('node:assert/strict');
const SC = require('../../src/content/story-counts.js');
const F = require('../../src/content/levels-fruit.js');
const VL = require('../../src/content/voice-lines.js');

const P = 'math.count.fruit.';
const lvl = (n) => JSON.parse(JSON.stringify(F.LEVELS.filter((l) => l.levelId === P + 'L' + n)[0]));

test('numWord: 2 is 兩 before a measure word, 0..10 have a word, anything else is refused', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(SC.numWord), ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九', '十']);
  [-1, 11, 2.5, '3', undefined].forEach((x) => assert.throws(() => SC.numWord(x), /numWord/));
});

test('the numbers of the four levels, from their data: 3 apples; 2 baskets; shelf 6 with 2 fixed = 4 to put; picnic basket 5 = 3 apples + 2 bananas', () => {
  assert.deepEqual(SC.countsOf(P + 'L1'), { appleCount: 3 });
  assert.deepEqual(SC.countsOf(P + 'L2'), { basketCount: 2 });
  assert.deepEqual(SC.countsOf(P + 'L3'), { shelfTotal: 6, fixedCount: 2, needCount: 4 });
  assert.deepEqual(SC.countsOf(P + 'L4'), { basketTotal: 5, applesInBasket: 3, bananasInBasket: 2 });
  assert.equal(SC.countsOf('nope'), null);
});

test('varsOf says them as words (the voice says 三, not 3)', () => {
  assert.deepEqual(SC.varsOf(P + 'L1'), { appleCount: '三' });
  assert.deepEqual(SC.varsOf(P + 'L2'), { basketCount: '兩' });
  assert.deepEqual(SC.varsOf(P + 'L3'), { shelfTotal: '六', fixedCount: '兩', needCount: '四' });
  assert.deepEqual(SC.varsOf(P + 'L4'), { basketTotal: '五', applesInBasket: '三', bananasInBasket: '兩' });
});

test('currentCount on the shelf = the apples already fixed there + the ones put: 2 +1 = 3 ... 2 + 3 = 5', () => {
  assert.deepEqual([1, 2, 3].map((n) => SC.currentCount(P + 'L3', n)), [3, 4, 5]);
});

test('the answer of every level is what the numbers say: playing exactly those numbers wins (so the sentences cannot promise a wrong number)', () => {
  const R = require('../../src/game/round.js');
  const win = (level, taps) => { const r = R.createRound(level, { seed: 1 }); taps.forEach((t) => r.place(t[0], t[1])); return r.complete().outcome; };
  const c3 = SC.countsOf(P + 'L3'), c4 = SC.countsOf(P + 'L4');
  assert.equal(win(lvl(1), [['apple-1', 'basket'], ['apple-2', 'basket'], ['apple-3', 'basket']]), 'correct');
  assert.equal(win(lvl(3), Array.from({ length: c3.needCount }, (_, i) => ['apple-' + (i + 1), 'shelf'])), 'correct');
  const l4 = lvl(4), taps = [];
  for (let i = 1; i <= c4.applesInBasket; i++) taps.push(['apple-' + i, 'basket']);
  for (let i = 1; i <= c4.bananasInBasket; i++) taps.push(['banana-' + i, 'basket']);
  assert.equal(taps.length, c4.basketTotal);
  assert.equal(win(l4, taps), 'correct');
});

test('if the data changes the numbers change with it (the shelf holds 3 fixed apples: 3 are still to put; the order wants 4)', () => {
  const orig = F.LEVELS.slice();
  try {
    const l3 = F.LEVELS.filter((l) => l.levelId === P + 'L3')[0];
    const changed = JSON.parse(JSON.stringify(l3));
    changed.items.push({ id: 'shelf-apple-3', kind: 'apple', fixedIn: 'shelf' });
    F.LEVELS.splice(F.LEVELS.indexOf(l3), 1, changed);
    assert.equal(SC.countsOf(P + 'L3').needCount, 3);
    const l1 = F.LEVELS.filter((l) => l.levelId === P + 'L1')[0];
    const c1 = JSON.parse(JSON.stringify(l1)); c1.answer[0].equals = 4;
    F.LEVELS.splice(F.LEVELS.indexOf(l1), 1, c1);
    assert.equal(SC.varsOf(P + 'L1').appleCount, '四');
  } finally { F.LEVELS.splice(0, F.LEVELS.length, ...orig); }
});

// the numbers in the sentences a child hears for a fruit level (the level's own lines): each must be one of the numbers its data gives
const NUMS = { 一: 1, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const numbersIn = (t) => [...t.replace(/一樣/g, '同').matchAll(/([一兩二三四五六七八九十])(?=[顆根個樣位份籃隻張盤])/g)].map((m) => NUMS[m[1]]);   // 一樣 = "the same", not a count
const allowed = (n) => {
  const c = SC.countsOf(P + 'L' + n);
  return n === 2 ? new Set([c.basketCount, 4, 2]) : new Set(Object.values(c));   // level 2: two baskets; 4 apples and 2 bananas are its answer
};

test('every number a fruit level says (instruction, hints, correct, goal) is a number its data gives', () => {
  [1, 2, 3, 4].forEach((n) => {
    const l = F.LEVELS.filter((x) => x.levelId === P + 'L' + n)[0], ok = allowed(n);
    const ids = [l.voice.instruction, l.voice.complete, l.voice.correct].concat(l.voice.hints, Object.values(l.voice.hintsBy || {}));
    ids.forEach((id) => numbersIn(VL.textOf(id) || '').forEach((x) => assert.ok(ok.has(x), 'L' + n + ' ' + id + ' says ' + x + ' (data: ' + [...ok] + ')')));
  });
});
