// Chapter 6, level 3 (the song): the generator's questions. 300 questions per tier: each solvable, never the one asked just before, the share a child gets right by filling
// the six cells with anything (worked out over EVERY one of the 4096 songs, not estimated) is exactly what the tier says and never over half, the round accepts every right
// song and refuses every wrong one (its own judge, all 4096), and the question's make-up is the tier's. Also how many different questions and screens there are.
const test = require('node:test');
const assert = require('node:assert');
const G = require('../../src/content/song-gen.js');
const R = require('../../src/game/round.js');

const RATE = { 1: 0.25, 2: 0.0625, 3: 0.0625 };
const asked = (w) => w.filter(Boolean).length;

[1, 2, 3].forEach((tier) => {
  test('tier ' + tier + ': 300 questions are solvable, differ from the last, stay at the tier\'s random-success rate, have the tier\'s make-up', () => {
    let last = null; const screens = new Set();
    for (let i = 0; i < 300; i++) {
      const lv = G.make(tier, 1000 + i * 7919, last);
      assert.notStrictEqual(lv.key, last, 'repeated question');
      assert.ok(lv.proof.solutions > 0);
      assert.ok(Math.abs(lv.proof.randomRate - RATE[tier]) < 1e-9, 'random-success rate ' + lv.proof.randomRate);
      assert.ok(lv.proof.randomRate <= G.LIMIT + 1e-9);
      R.checkLevel(Object.assign({ levelId: 'sea.song.L3' }, lv));
      const w = lv.song.wants;
      assert.strictEqual(w.length, 6);
      assert.deepStrictEqual(lv.song.order.slice().sort(), G.KINDS.slice().sort());
      assert.strictEqual(lv.slots.length, 6);
      assert.strictEqual(lv.items.length, 24, 'six copies of each of the four');
      if (tier === 1) { assert.strictEqual(asked(w), 2); const at = w.map((x, j) => (x ? j : -1)).filter((j) => j >= 0); assert.strictEqual(at[1] - at[0], 1, 'the two are next to each other'); assert.ok(w.filter(Boolean).every((x) => x === 'soft')); }
      if (tier === 2) {
        assert.strictEqual(asked(w), 4);
        assert.strictEqual(w.filter((x) => x === 'soft').length, 2); assert.strictEqual(w.filter((x) => x === 'loud').length, 2);
        const s = w.map((x, j) => (x === 'soft' ? j : -1)).filter((j) => j >= 0), l = w.map((x, j) => (x === 'loud' ? j : -1)).filter((j) => j >= 0);
        assert.strictEqual(s[1] - s[0], 1); assert.strictEqual(l[1] - l[0], 1);
      }
      if (tier === 3) { assert.strictEqual(asked(w), 4); assert.ok(w.includes('soft') && w.includes('loud')); }
      screens.add(lv.key); last = lv.key;
    }
    assert.ok(screens.size >= 40, 'different first screens: ' + screens.size);
  });
});

test('the round\'s judge accepts exactly the songs the generator says are right (all 4096, one question of each tier)', () => {
  [1, 2, 3].forEach((tier) => {
    const lv = G.make(tier, 4242 + tier, null), ids = lv.slots.map((s) => s.id);
    const pickItem = {}; // the first copy of a kind
    lv.items.forEach((it) => { (pickItem[it.kind] = pickItem[it.kind] || []).push(it.id); });
    let agree = 0, right = 0;
    for (const song of G.randomSuccess && (function* () { const k = G.KINDS; for (let n = 0; n < 4096; n++) { const s = []; let m = n; for (let c = 0; c < 6; c++) { s.push(k[m % 4]); m = Math.floor(m / 4); } yield s; } })()) {
      const used = {}; const round = R.createRound(Object.assign({ levelId: 'sea.song.L3' }, lv), 1);
      ids.forEach((id, i) => { used[song[i]] = (used[song[i]] || 0) + 1; round.place(pickItem[song[i]][used[song[i]] - 1], id); });
      round.openGate(true);
      const out = round.complete();
      const want = G.judge(lv.song.wants, song);
      assert.strictEqual(out.outcome === 'correct', want, tier + ' ' + song.join(','));
      agree++; if (want) right++;
    }
    assert.strictEqual(agree, 4096);
    assert.strictEqual(right, lv.proof.solutions);
  });
});

test('how many different questions there are: tier 1: 5, tier 2: 12, tier 3: 210 (each in 24 box orders)', () => {
  assert.strictEqual(G.patterns(1).length, 5);
  assert.strictEqual(G.patterns(2).length, 12);
  assert.strictEqual(G.patterns(3).length, 210);
  [1, 2, 3].forEach((t) => assert.strictEqual(new Set(G.patterns(t).map((p) => p.join(','))).size, G.patterns(t).length, 'no pattern twice'));
});

test('the soft and the loud instruments', () => {
  assert.deepStrictEqual(G.KINDS.filter((k) => G.levelOf(k) === 'soft'), ['bell', 'shaker']);
  assert.deepStrictEqual(G.KINDS.filter((k) => G.levelOf(k) === 'loud'), ['drum', 'clap']);
  assert.strictEqual(G.fits(null, 'drum'), true); assert.strictEqual(G.fits('soft', 'drum'), false); assert.strictEqual(G.fits('loud', 'clap'), true);
});

test('worst random-success rate of any question: 0.25 / 0.0625 / 0.0625, none over a half', () => {
  [1, 2, 3].forEach((t) => { const worst = Math.max(...G.patterns(t).map((p) => G.randomSuccess(p).rate)); assert.ok(Math.abs(worst - RATE[t]) < 1e-9, t + ' ' + worst); assert.ok(worst <= 0.5); });
});
