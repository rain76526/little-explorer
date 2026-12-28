'use strict';
// Chapter 1's questions that change every time: for each level and each tier 300 questions from fixed seeds. Every one must be solvable, its
// answer must say what the words say, it must not repeat the last one, it fits on the table (11 cards at most), and every sentence is in the catalog.
const test = require('node:test');
const assert = require('node:assert/strict');
const gen = require('../../src/content/ch1-gen.js');
const round = require('../../src/game/round.js');
const fruit = require('../../src/content/levels-fruit.js');

const base = (n) => fruit.LEVELS[n - 1];
const full = (q) => Object.assign({}, base(+q.levelId.slice(-1)), q);

// the right placement, built from the answer: every movable (or started) card of the asked kind goes where the answer wants it
function solution(q) {
  const place = {}; q.slots.forEach((s) => { place[s.id] = []; });
  q.items.forEach((it) => { if (it.fixedIn) place[it.fixedIn].push(it); });
  const used = new Set(q.items.filter((i) => i.fixedIn).map((i) => i.id));
  q.answer.forEach((c) => {
    if (c.type === 'kind-count') { let need = c.equals; q.items.forEach((it) => { if (need > 0 && it.kind === c.kind && !used.has(it.id)) { place[c.slot].push(it); used.add(it.id); need--; } }); }
  });
  q.answer.forEach((c) => {
    if (c.type === 'count' && c.kind !== undefined) {
      let have = place[c.slot].filter((it) => it.kind === c.kind).length;
      q.items.forEach((it) => { if (have < c.equals && it.kind === c.kind && !used.has(it.id)) { place[c.slot].push(it); used.add(it.id); have++; } });
    }
  });
  return place;
}

for (const n of [1, 2, 3, 4]) {
  for (const tier of [1, 2, 3]) {
    test('level ' + n + ' tier ' + tier + ': 300 questions are solvable, say the truth, differ from the last', () => {
      const cat = gen.catalog();
      let last = null; const keys = new Set();
      for (let seed = 1; seed <= 300; seed++) {
        const q = gen.gen(n, tier, seed * 7919, last);
        const T = 'L' + n + ' t' + tier + ' seed ' + seed + ' ' + q.key;
        assert.notEqual(q.key, last, T + ' repeats the last question');
        assert.ok(q.items.length <= gen.MAX_CARDS, T + ' has ' + q.items.length + ' cards');
        const L = full(q);
        assert.doesNotThrow(() => round.createRound(L, { seed: 1 }), T + ' round cannot be made');
        const sol = solution(q);
        assert.equal(round.judge(L, sol), true, T + ' the answer is not solvable');
        // one wrong move breaks it: take a counted card out, or put a leaf in
        const bad = {}; Object.keys(sol).forEach((k) => { bad[k] = sol[k].slice(); });
        const mv = bad[q.answer[0].slot].filter((it) => it.fixedIn === undefined && !(q.startIn && q.startIn[it.id]));
        if (mv.length) { bad[q.answer[0].slot].splice(bad[q.answer[0].slot].indexOf(mv[0]), 1); assert.equal(round.judge(L, bad), false, T + ' one card less still passes'); }
        // the capacity leaves no way to pass by filling: tier 3 of levels 1 and 3 has more places than the number asked for
        if (tier === 3 && (n === 1 || n === 3)) assert.ok(q.slots[0].capacity > q.answer[0].equals, T + ' can be passed by filling');
        // every sentence has a fixed id, listed in the catalog with the same text
        const all = [].concat(q.say.problem || [], q.say.request, q.say.point, q.say.finish, q.say.hints || [], q.say.complete || []);
        all.forEach((l) => { assert.equal(cat[l.id], l.text, T + ' sentence ' + l.id + ' is not in the catalog'); });
        // the numbers said are the numbers of the answer
        const words = all.map((l) => l.text).join('');
        if (n === 1) assert.ok(words.includes(gen.numWord(q.counts.total)), T + ' says another total');
        if (n === 4) { assert.ok(words.includes(gen.numWord(q.counts.apples) + '顆蘋果') && words.includes(gen.numWord(q.counts.bananas) + '根香蕉'), T + ' says other numbers'); assert.ok(!/二/.test(words), T + ' says 二'); }
        if (n === 3) assert.ok(words.includes(gen.numWord(tier === 1 ? q.counts.need : q.counts.total)), T + ' says another number');
        if (tier === 3 && n !== 2) assert.deepEqual(q.say.finish.map((l) => l.text), ['覺得剛剛好了，就碰一碰綠色勾勾吧。'], T + ' the last sentence of tier 3 must not say it is done');
        if (tier < 3 && n !== 2) assert.ok(!/覺得剛剛好/.test(q.say.finish[0].text));
        assert.ok(!/[兩三四五六七八九十]樣/.test(words), T + ' says 樣 (it is 個)');
        if (n === 1 && tier < 3) assert.equal((words.match(new RegExp(gen.numWord(q.counts.total) + '[顆根]', 'g')) || []).length, 1, T + ' says the number more than once: ' + words);
        if (n === 2 && tier > 1) assert.ok(!/水果/.test(words), T + ' cards, but the words say fruit: ' + words);
        if (n === 3) { assert.ok(q.counts.need >= 2, T + ' needs fewer than 2'); if (tier > 1) assert.ok(!new RegExp('放回空的位置').test(words), T + ' says how many to put'); }
        if (n === 4 && tier === 3) {
          const sa = q.counts.startApples, sb = q.counts.startBananas, a = q.counts.apples, b = q.counts.bananas;
          assert.ok(sa + sb >= 2 && sa + sb <= 4, T + ' starts with ' + (sa + sb));
          assert.ok(Math.max(0, a - sa) + Math.max(0, b - sb) + Math.max(0, sa - a) + Math.max(0, sb - b) >= 2, T + ' needs fewer than 2 moves');
          if (sa > a || sb > b) assert.ok(/多的可以拿出來唷。/.test(words), T + ' too many, but no hint to take out');
          assert.equal(Object.keys(q.startIn).length, sa + sb);
        }
        assert.ok(!/[二]顆|[二]根|[二]樣/.test(words), T + ' says 二 before a measure word');
        keys.add(q.key); last = q.key;
      }
      assert.ok(keys.size >= (n === 2 && tier === 3 ? 2 : 3), 'level ' + n + ' tier ' + tier + ' makes only ' + keys.size + ' different questions');
      // the same seed is the same question
      assert.equal(gen.gen(n, tier, 4242, null).key, gen.gen(n, tier, 4242, null).key);
    });
  }
}

test('the tier follows how many times the level was passed: 0 -> 1, 1 -> 2, more -> 2 or 3', () => {
  const r = gen.rng(5);
  assert.equal(gen.tierFor(0, r), 1); assert.equal(gen.tierFor(1, r), 2);
  const seen = new Set(); for (let i = 0; i < 40; i++) seen.add(gen.tierFor(2 + i, r));
  assert.deepEqual([...seen].sort(), [2, 3]);
});

test('the catalog: every sentence is short, ends in 。！？ and says no 二 before a measure word; ids are unique', () => {
  const cat = gen.catalog(), ids = Object.keys(cat);
  assert.ok(ids.length > 100);
  ids.forEach((id) => { assert.match(cat[id], /[。！？]$/, id); assert.ok(cat[id].length <= 40, id + ' is long: ' + cat[id].length); assert.ok(!/二[顆根樣片]/.test(cat[id]), id); assert.match(id, /^npc\.rabbit\.m0[1-4]\./); });
});

// level 4 tier 3: some cards are in the basket from the start; they can be taken out, a replay starts again with them, a retry is the same question
test('level 4 tier 3: started cards can be taken out; a new round and a retry start the same way', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const q = gen.gen(4, 3, seed * 31, null), L = full(q);
    const r1 = round.createRound(L, { seed: 5 }), v1 = r1.view();
    const inB = v1.slots[0].items.map((i) => i.id).sort();
    assert.deepEqual(inB, Object.keys(q.startIn).sort(), 'the basket starts with the started cards');
    assert.equal(r1.view().tray.length + inB.length, q.items.length);
    // take every started card out: they are movable, the basket is empty and they are on the tray
    inB.forEach((id) => assert.equal(r1.take ? r1.take(id).action : r1.tap(id).action, 'removed'));
    assert.equal(r1.view().slots[0].items.length, 0);
    assert.equal(r1.view().tray.length, q.items.length);
    // a replay (a new round of the same question) starts again with the started cards in; the same seed gives the same tray order
    const r2 = round.createRound(L, { seed: 5 }), r3 = round.createRound(L, { seed: 5 });
    assert.deepEqual(r2.view().slots[0].items.map((i) => i.id).sort(), inB);
    assert.deepEqual(r2.view().tray.map((i) => i.id), r3.view().tray.map((i) => i.id));
    // not solved from the start: pressing done at once is wrong
    assert.equal(round.judge(L, { basket: r2.view().slots[0].items }), false);
  }
});
