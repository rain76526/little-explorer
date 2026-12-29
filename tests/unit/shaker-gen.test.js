// Chapter 6, level 2 (the shaker): the generator's questions. 300 questions per tier: each solvable, never the one asked just before, the share a child gets right by
// putting anything anywhere (worked out over EVERY way to fill the shakers, not estimated) stays under the tier's limit, the round's own judge agrees with the list of right
// answers for every filling, and the question's make-up is the tier's. Also: how many different questions there are, and the how-to-play sentence of each kind.
const test = require('node:test');
const assert = require('node:assert');
const G = require('../../src/content/shaker-gen.js');
const R = require('../../src/game/round.js');
const I = require('../../src/content/shaker-instances.js');
const U = require('../../src/content/voice-lines-ch06sea.js');
const L = require('../../src/content/levels-ch06sea.js');

const SOFT = ['mat-rice', 'mat-bean'], LOUD = ['mat-stone', 'mat-shell'], NONE = ['mat-feather', 'mat-cotton'];
const count = (mats, set) => mats.filter((m) => set.includes(m)).length;

[1, 2, 3].forEach((tier) => {
  test('tier ' + tier + ': 300 questions are solvable, differ from the last, stay under the random-success limit, have the tier\'s make-up', () => {
    let last = null;
    for (let i = 0; i < 300; i++) {
      const lv = G.make(tier, 1000 + i * 7919, last);
      assert.notStrictEqual(lv.key, last, 'repeated question');
      assert.ok(lv.proof.solutions > 0, 'no solution');
      assert.ok(lv.proof.randomRate <= G.LIMIT[tier] + 1e-9, 'too easy by luck: ' + lv.proof.randomRate + ' ' + lv.key);
      R.checkLevel(Object.assign({ levelId: 'sea.concert.L2' }, lv));
      const m = lv.shaker.mats, w = lv.shaker.wants;
      assert.strictEqual(new Set(m).size, 4, 'four different materials');
      if (tier === 1) { assert.deepStrictEqual(w, ['any']); assert.strictEqual(count(m, NONE), 2, 'feather and cotton are always there'); assert.strictEqual(lv.slots.length, 1); }
      if (tier === 2) { assert.strictEqual(lv.slots.length, 1); const good = count(m, w[0] === 'soft' ? SOFT : LOUD); assert.ok(good >= 1 && good <= 2, 'one or two of what is wanted: ' + good); }
      if (tier === 3) { assert.strictEqual(lv.slots.length, 2); assert.deepStrictEqual(w.slice().sort(), ['loud', 'soft']); assert.ok(count(m, SOFT) >= 1 && count(m, LOUD) >= 1); }
      last = lv.key;
    }
  });
  test('tier ' + tier + ': the same seed gives the same question; questions vary (at least 40 different first screens in 300)', () => {
    assert.strictEqual(G.make(tier, 77, null).key, G.make(tier, 77, null).key);
    const keys = new Set(); for (let i = 0; i < 300; i++) keys.add(G.make(tier, i * 31 + 5, null).key);
    assert.ok(keys.size >= 40, 'too few different screens: ' + keys.size);
  });
  test('tier ' + tier + ': the round\'s judge and the list of right answers agree for every filling (30 questions)', () => {
    for (let i = 0; i < 30; i++) {
      const lv = G.make(tier, 500 + i * 13, null), level = Object.assign({ levelId: 'sea.concert.L2' }, lv);
      let good = 0, all = 0;
      G.fillings(lv.shaker.mats, lv.slots.length).forEach((f) => {
        const placement = {}; lv.slots.forEach((s, k) => { placement[s.id] = [{ kind: f[k], id: f[k] }]; });
        const judged = R.judge(level, placement), want = f.every((k, j) => G.fits(lv.shaker.wants[j], k));
        assert.strictEqual(judged, want, lv.key + ' ' + f.join());
        all++; if (judged) good++;
      });
      assert.strictEqual(good, lv.proof.solutions, 'the list has every right answer and only those');
      assert.ok(good / all <= G.LIMIT[tier] + 1e-9);
      assert.ok(Math.abs(good / all - lv.proof.randomRate) < 1e-12, 'the rate is the counted one');
    }
  });
});

test('how many different questions there are (content, before the order of the cards): tier 1 six, tier 2 twenty-eight, tier 3 twenty-six', () => {
  assert.strictEqual(G.contents(1).length, 6);
  assert.strictEqual(G.contents(2).length, 28);
  assert.strictEqual(G.contents(3).length, 26);
});
test('the worst luck of each tier, counted over every filling of every possible question', () => {
  const worst = {};
  [1, 2, 3].forEach((t) => { worst[t] = 0; for (let i = 0; i < 400; i++) worst[t] = Math.max(worst[t], G.make(t, i * 101 + 3, null).proof.randomRate); });
  assert.deepStrictEqual([worst[1], worst[2], worst[3]].map((x) => +x.toFixed(4)), [0.5, 0.5, 0.3333]);
});
test('what each material is: rice and beans soft, pebbles and shells loud, feathers and cotton silent', () => {
  SOFT.forEach((k) => assert.strictEqual(G.levelOf(k), 'soft')); LOUD.forEach((k) => assert.strictEqual(G.levelOf(k), 'loud')); NONE.forEach((k) => assert.strictEqual(G.levelOf(k), 'none'));
  assert.ok(G.fits('any', 'mat-rice') && !G.fits('any', 'mat-feather') && G.fits('soft', 'mat-bean') && !G.fits('soft', 'mat-shell') && G.fits('loud', 'mat-stone') && !G.fits('loud', 'mat-cotton'));
});
test('level 2 of the chapter is the shaker; the how-to-play sentence follows the question (any sound, soft, loud, two shakers), only the script\'s sentences', () => {
  const lv = L.LEVELS.find((l) => l.levelId === 'sea.concert.L2');
  assert.ok(lv.shaker && lv.gate === 'shake' && !lv.placeholder);
  R.checkLevel(lv);
  const W = U.WORDS.s2.pointBy;
  assert.strictEqual(I.pointKey({ wants: ['any'] }), 'any'); assert.strictEqual(I.pointKey({ wants: ['soft'] }), 'soft');
  assert.strictEqual(I.pointKey({ wants: ['loud'] }), 'loud'); assert.strictEqual(I.pointKey({ wants: ['loud', 'soft'] }), 'two');
  const st = { entry: [{ ids: ['a'], role: 'problem' }, { ids: ['p'], role: 'point' }, { ids: ['f'], role: 'finish' }] };
  assert.strictEqual(I.story(st, { shaker: { wants: ['any'] } }), st);
  assert.deepStrictEqual(I.story(st, { shaker: { wants: ['soft'] } }).entry.map((b) => b.ids[0]), ['a', 'sea.concert.L2.point.soft', 'f']);
  assert.deepStrictEqual(I.story(st, { shaker: { wants: ['soft', 'loud'] } }).entry.map((b) => b.ids[0]), ['a', 'sea.concert.L2.point.two', 'f']);
  ['soft', 'loud', 'two'].forEach((k) => assert.strictEqual(U.LINES['sea.concert.L2.point.' + k], W[k]));
});
