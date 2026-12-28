'use strict';
// The shared entry for levels whose question changes every time, and chapter 1's use of it.
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const stories = require('../../src/content/stories.js');
require('../../src/content/story-ch01.js');
const li = require('../../src/content/level-instances.js');
require('../../src/content/ch1-instances.js');
const artMap = require('../../src/content/art-map.js');

const P = 'math.count.fruit.';
const state = (records, levels) => ({ records: records || [], levels: levels || {} });

test('passes: records of the level; a level won in an old save without a record counts once', () => {
  assert.equal(li.passesOf(state(), P + 'L1'), 0);
  assert.equal(li.passesOf(state([{ levelId: P + 'L1' }, { levelId: P + 'L2' }, { levelId: P + 'L1' }]), P + 'L1'), 2);
  assert.equal(li.passesOf(state([], { [P + 'L3']: { bestStars: 2, coinsEarned: 1 } }), P + 'L3'), 1);
  assert.equal(li.passesOf(state([], { [P + 'L3']: { bestStars: 0, coinsEarned: 0 } }), P + 'L3'), 0);
});

test('the tier: 0 passes -> 1, 1 -> 2, more -> 2 or 3', () => {
  assert.equal(li.tierOf(0, 5), 1); assert.equal(li.tierOf(1, 5), 2);
  const t = new Set(); for (let s = 0; s < 20; s++) t.add(li.tierOf(3, s));
  assert.deepEqual([...t].sort(), [2, 3]);
});

test('a new question every time: never the last one of the level; a retry (keep) is the same question; take uses what the story has begun, once', () => {
  li.forget();
  for (const n of [1, 2, 3, 4]) {
    const id = P + 'L' + n;
    let lastKey = null;
    for (let i = 0; i < 80; i++) {
      const L = li.begin(id, state(), { seed: i * 13 + 1 });
      assert.notEqual(L.instance.key, lastKey, id + ' repeated');
      assert.equal(li.current(id), L, 'current is the level begun');
      assert.equal(li.take(id, state()), L, 'take gives the question the story began');
      const again = li.take(id, state());   // the second take (not begun by a story) is a new question
      assert.notEqual(again, L);
      lastKey = again.instance.key; li.begin(id, state(), { keep: true });   // a retry keeps it
      assert.equal(li.current(id).instance.key, lastKey);
      assert.equal(li.begin(id, state(), { keep: true }), li.current(id));
    }
  }
});

test('the level of a question is the static level with the question on it, and its voice ids stay', () => {
  li.forget();
  const L = li.begin(P + 'L1', state(), { seed: 7, tier: 1 });
  assert.equal(L.levelId, P + 'L1'); assert.ok(L.voice && L.voice.instruction); assert.ok(L.items.length > 0 && L.instance.tier === 1);
  assert.equal(li.begin('story.sequence.wash-hands.L1', state()), null, 'a level without a question maker has none');
});

test('the story of a question says the question: ids exist, numbers match, the rest of the story stays; the same story object all through the level', () => {
  li.forget();
  for (const n of [1, 2, 3, 4]) for (const tier of [1, 2, 3]) for (let seed = 1; seed <= 40; seed++) {
    const id = P + 'L' + n, st0 = stories.storyOfLevel(id);
    const L = li.begin(id, state(), { seed: seed * 17, tier });
    const st = li.storyOf(st0);
    assert.equal(li.storyOf(st0), st, 'the same story object for the same question');
    [].concat(st.entry, st.replay, st.complete, st.place.map((r) => r.beats).flat(), [st.hints.idle, st.hints.kind].filter(Boolean)).forEach((b) => b.ids.forEach((x) => assert.ok(VL.has(x) && VL.textOf(x), 'no text for ' + x)));
    const roles = st.entry.map((b) => b.role);
    assert.ok(['request', 'point', 'finish'].every((r) => n === 4 && r === 'point' && tier < 3 ? true : roles.includes(r)), 'roles ' + roles);
    assert.equal(roles[roles.length - 1], 'finish');
    const said = st.entry.map((b) => VL.textOf(b.ids[0])).join('');
    assert.ok(!/\{|\}/.test(said), 'an unfilled name: ' + said);
    if (n === 3) st.place.forEach((r) => assert.ok(r.when[0].n >= L.counts.fixed + 1 && r.when[0].n < L.counts.total));
    li.begin(id, state(), { seed: 1 });   // another question: another story object
    assert.notEqual(li.storyOf(st0), st);
  }
});

test('level 2 tiers 2-3: the cards and baskets of chapter 2 have their pictures', () => {
  li.forget();
  for (const tier of [2, 3]) {
    const L = li.begin(P + 'L2', state(), { seed: 3, tier });
    L.items.forEach((it) => assert.match(artMap.artFor(L.levelId, 'item', it) || '', /^card\./, it.id));
    L.slots.forEach((sl) => assert.match(artMap.artFor(L.levelId, 'slot', sl) || '', /^card\./, sl.id));
  }
});
