// Chapter 6, level 1 (the stage): the generator's questions and the judge. 300 questions per tier: each solvable, never the one asked just before, the share a
// child gets right by dropping things anywhere stays under the tier's limit, and the right-arrangement list agrees with the line of sight worked out again from the
// columns (sea-view.js), for every way of placing the things.
const test = require('node:test');
const assert = require('node:assert');
const V = require('../../src/content/sea-view.js');
const G = require('../../src/content/sea-gen.js');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');

function allPlacements(q) {   // every way to put the movable things into the free cells (a thing per cell)
  const free = V.CELLS.filter((c) => !q.fixed[c]), out = [];
  (function go(i, used, cur) {
    if (i === q.movable.length) { out.push(Object.assign({}, cur)); return; }
    free.forEach((c) => { if (used.has(c)) return; used.add(c); cur[c] = q.movable[i]; go(i + 1, used, cur); used.delete(c); delete cur[c]; });
  })(0, new Set(), {});
  return out;
}
function full(q, p) { const a = {}; V.CELLS.forEach((c) => { a[c] = p[c] || q.fixed[c] || null; }); return a; }

[1, 2, 3].forEach((tier) => {
  test('tier ' + tier + ': 300 questions are solvable, differ from the last, stay under the random-success limit', () => {
    let last = null;
    for (let i = 0; i < 300; i++) {
      const lv = G.make(tier, 1000 + i * 7919, last);
      assert.notStrictEqual(lv.key, last, 'repeated question');
      assert.ok(lv.proof.solutions > 0, 'no solution');
      assert.ok(lv.proof.randomRate <= G.LIMIT[tier] + 1e-9, 'too easy by luck: ' + lv.proof.randomRate + ' ' + lv.key);
      R.checkLevel(Object.assign({ levelId: 'sea.concert.L1' }, lv));
      const tall = lv.items.filter((x) => V.TALL.includes(x.kind)).length, short = lv.items.filter((x) => V.SHORT.includes(x.kind)).length;
      if (tier === 1) { assert.deepStrictEqual([tall, short, lv.stage.frogs.length], [2, 1, 1]); }
      if (tier === 2) { assert.deepStrictEqual([tall, short, lv.stage.frogs.length], [2, 2, 2]); }
      if (tier === 3) { assert.ok(lv.items.some((x) => x.fixedIn) && tall === 4 && short >= 1 && short <= 2 && lv.stage.frogs.length >= 2); }
      last = lv.key;
    }
  });
  test('tier ' + tier + ': the same seed gives the same question; questions vary', () => {
    assert.strictEqual(G.make(tier, 77, null).key, G.make(tier, 77, null).key);
    const keys = new Set(); for (let i = 0; i < 60; i++) keys.add(G.make(tier, i * 31 + 5, null).key);
    assert.ok(keys.size >= (tier === 1 ? 12 : tier === 2 ? 10 : 20), 'too few kinds: ' + keys.size);
  });
  test('tier ' + tier + ': the judge and the line of sight agree for every placement (20 questions)', () => {
    for (let i = 0; i < 20; i++) {
      const lv = G.make(tier, 500 + i * 13, null), q = lv.stage;
      const level = Object.assign({ levelId: 'sea.concert.L1' }, lv);
      let good = 0, all = 0;
      allPlacements(q).forEach((p) => {
        const arr = full(q, p);
        const placement = {}; V.CELLS.forEach((c) => { placement[c] = arr[c] ? [{ kind: arr[c], id: arr[c] }] : []; });
        const judged = R.judge(level, placement);
        const seen = V.verdict(arr, q.frogs, q.bobo).every((r) => r.seen);
        assert.strictEqual(judged, seen, lv.key + ' ' + JSON.stringify(p));
        assert.strictEqual(V.allSeen(arr, q.frogs, q.bobo), seen);
        all++; if (judged) good++;
      });
      assert.strictEqual(good, lv.proof.solutions, 'the list has every right arrangement and only those');
      assert.ok(good / all <= G.LIMIT[tier] + 1e-9);
    }
  });
});

test('the level in the level list is a valid 6-1 with a curtain gate', () => {
  const l = L.get('sea.concert.L1');
  assert.strictEqual(l.gate, 'curtain');
  assert.ok(l.stage && l.stage.frogs.length === 1);
  R.checkLevel(l);
});
test('the gate: the round cannot be completed until the page opens it, and any move closes it again', () => {
  const lv = Object.assign({ levelId: 'sea.concert.L1' }, G.make(1, 9, null));
  const r = R.createRound(lv, { seed: 1 });
  const sol = lv.answer[0].solutions[0];
  const items = r.view().tray.map((i) => i.id);
  V.CELLS.forEach((c, k) => { if (sol[k]) r.place(sol[k], c); });
  assert.strictEqual(r.view().need, 0);
  assert.strictEqual(r.view().canComplete, false);
  assert.strictEqual(r.complete().outcome, 'not-ready');
  r.openGate(true);
  assert.strictEqual(r.view().canComplete, true);
  r.tap(sol.find(Boolean));
  assert.strictEqual(r.view().canComplete, false, 'a move closes the gate');
  assert.ok(items.length >= 3);
});

// what a child can tell apart on the first screen of tier 2: where 波波 stands, which columns the frogs sit in, and the things in the row where they wait
// (which pictures, in which order from the left). A run of questions as the game plays them (each one made knowing the one before): 40 or more different
// screens, and never the same combination twice in a row.
test('tier 2: at least 40 different first screens, never the same combination twice in a row', () => {
  const screens = new Set(); let last = null, run = 0;
  for (let s = 1; s <= 600; s++) {
    const q = G.make(2, s * 7919, last);
    assert.notStrictEqual(q.key, last, 'the same combination twice in a row at ' + s);
    last = q.key; run += 1;
    screens.add([q.stage.bobo, q.stage.frogs.join(''), q.items.filter((i) => !i.fixedIn).map((i) => i.kind).join(',')].join('|'));
  }
  assert.ok(screens.size >= 40, 'only ' + screens.size + ' different screens in ' + run + ' questions');
});
