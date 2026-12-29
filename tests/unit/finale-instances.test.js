'use strict';
// Finale level 1 ("whose gem is this?"): a new order of the six gems and the six villager cards every time, never the same twice in a row,
// never all six cards under their own gems; the answer is read from the chapters' own gems.
const test = require('node:test');
const assert = require('node:assert/strict');
['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'].forEach((c) => require('../../src/content/story-' + c + '.js'));
const S = require('../../src/content/stories.js');
const L = require('../../src/content/levels.js');
require('../../src/content/story-finale.js');
const F = require('../../src/content/finale-instances.js');
const I = require('../../src/content/level-instances.js');
const LEVEL = 'cloudhouse.restore-star.L1';
const GEM_OF = { fruit: 'ch01', forest: 'ch02', story: 'ch03', garden: 'ch04', farm: 'ch05', home: 'ch06' };

test('300 questions: six gems and six cards, each card has exactly one right gem (the gem the chapter gives), the order is a new one, at most two cards stand under their own gem', () => {
  let last = null; const seen = new Set(); let aligned2 = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const q = F.gen(seed, last);
    assert.equal(q.slots.length, 6); assert.equal(q.items.length, 6);
    assert.equal(new Set(q.slots.map((s) => s.id)).size, 6); assert.equal(new Set(q.items.map((s) => s.id)).size, 6);
    assert.notEqual(q.key, last, 'same order twice in a row, seed ' + seed);
    q.answer[0].pairs.forEach((p) => assert.equal(p.slot, S.chapter(GEM_OF[p.kind]).gemId, p.kind));
    let same = 0; q.slots.forEach((s, i) => { if (S.chapter(GEM_OF[q.items[i].id]).gemId === s.id) same += 1; });
    assert.ok(same <= 2, 'seed ' + seed + ': ' + same + ' cards under their gems'); if (same === 2) aligned2 += 1;
    seen.add(q.key); last = q.key;
  }
  assert.ok(seen.size > 250, 'many different orders: ' + seen.size);
});

test('the shared entry gives the level its question; the static test setting keeps the fixed order; the retry keeps the question', () => {
  I.forget();
  const a = I.begin(LEVEL, {}, { seed: 7 });
  assert.ok(a && a.instance.key); assert.equal(a.levelId, LEVEL); assert.equal(a.items.length, 6);
  assert.equal(I.current(LEVEL), a);
  const b = I.begin(LEVEL, {}, { keep: true }); assert.equal(b, a, 'three wrong answers: the same question again');
  const c = I.begin(LEVEL, {}, { seed: 7 }); assert.notEqual(c.instance.key, a.instance.key, 'again: another order');
  I.forget();
  globalThis.__LE_QUESTION = 'static';
  try { assert.equal(I.begin(LEVEL, {}, { seed: 7 }), null); } finally { delete globalThis.__LE_QUESTION; }
  assert.deepEqual(L.get(LEVEL).slots.map((s) => s.id), ['math', 'cognition', 'language', 'social', 'nature', 'creative']);
});

test('the picture of a card is the head of the one who gives that chapter\'s gem (read from the chapter)', () => {
  const M = require('../../src/content/art-map.js');
  const q = F.gen(3, null);
  q.items.forEach((it) => assert.equal(M.artFor(LEVEL, 'item', it), 'npc.' + S.chapter(GEM_OF[it.id]).npcId + '.head.talk'));
});

test('each villager card is named after its giver (not one word for all six)', () => {
  require('../../src/content/scenes.js');
  const g = F.gen(7, null);
  const names = g.items.map((i) => i.label);
  assert.equal(new Set(names).size, 6, JSON.stringify(names));
  assert.ok(names.includes('兔子跳跳') && names.includes('狐狸橘尾') && names.includes('熊熊棕棕') && names.includes('小鳥小羽') && names.includes('山羊阿禾') && names.includes('奶油'), JSON.stringify(names));
});
