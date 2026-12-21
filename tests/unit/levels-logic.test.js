'use strict';
// 狐狸的智慧森林: the four logic levels, checked as data and by playing every possible arrangement.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const T = require('../../src/domain/tasks.js');

const IDS = T.levelIdsOf('logic.pattern.abab');
const PERIOD = { 1: 2, 2: 4, 3: 3, 4: 2 };       // ABAB, AABB, ABC, ABAB
const GLYPH = { 'svg:dot-red': 'red', 'svg:dot-blue': 'blue', 'svg:dot-yellow': 'yellow', 'svg:dot-green': 'green' };
const glyphKind = () => GLYPH;

// all ordered ways to fill the slots with distinct candidates
function arrangements(lv) {
  const out = [], n = lv.slots.length;
  (function go(acc) {
    if (acc.length === n) { out.push(acc); return; }
    lv.items.forEach((i) => { if (!acc.includes(i.id)) go(acc.concat(i.id)); });
  })([]);
  return out;
}
function play(lv, picks, seed) {
  const r = R.createRound(lv, { seed: seed || 1 });
  picks.forEach((id, i) => r.place(id, lv.slots[i].id));
  return r;
}

test('the four forest levels exist, in order, with fixed ids', () => {
  assert.deepEqual(IDS, [1, 2, 3, 4].map((n) => 'logic.pattern.abab.L' + n));
  IDS.forEach((id) => assert.equal(L.has(id), true, id));
});

test('the row the child sees plus the answer is a repeating pattern of the declared period (checked from the data, not from the answer rule)', () => {
  IDS.forEach((id, i) => {
    const lv = L.get(id), gk = glyphKind(lv), p = PERIOD[i + 1];
    const clause = lv.answer[0];
    const gaps = clause.type === 'one-of' ? { [clause.slot]: clause.kinds[0] } : Object.fromEntries(clause.slots.map((s, k) => [s, clause.expect[k]]));
    const full = lv.sequence.map((c) => (c.slot ? gaps[c.slot] : gk[c.glyph]));
    assert.equal(full.every((k) => typeof k === 'string'), true, id + ' every cell known');
    for (let k = p; k < full.length; k++) assert.equal(full[k], full[k - p], id + ' cell ' + k + ' repeats cell ' + (k - p));
    assert.equal(new Set(full.slice(0, p)).size, p === 4 ? 2 : p, id + ' the pattern really uses its colours');
  });
});

test('every gap of the row is a slot of the level and every slot is shown in the row', () => {
  IDS.forEach((id) => {
    const lv = L.get(id);
    const shown = lv.sequence.filter((c) => c.slot).map((c) => c.slot);
    assert.deepEqual(shown, lv.slots.map((s) => s.id), id);
    lv.sequence.filter((c) => !c.slot).forEach((c) => { assert.equal(typeof c.glyph, 'string'); assert.equal(typeof c.label, 'string'); });
  });
});

test('every candidate has a colour name as well as a colour (not colour alone)', () => {
  IDS.forEach((id) => L.get(id).items.forEach((i) => assert.equal(/色/.test(i.label), true, id + ' ' + i.id)));
});

test('playing the right arrangement wins with 3 stars on every level, for any seed', () => {
  IDS.forEach((id) => {
    const lv = L.get(id), c = lv.answer[0];
    const want = c.type === 'one-of' ? [c.kinds[0]] : c.expect;
    for (let seed = 1; seed <= 10; seed++) {
      const used = new Set();
      const picks = want.map((k) => { const it = lv.items.find((i) => i.kind === k && !used.has(i.id)); used.add(it.id); return it.id; });
      const res = play(lv, picks, seed).complete();
      assert.deepEqual([id, res.outcome, res.stars], [id, 'correct', 3]);
    }
  });
});

test('exhaustive: how many of all possible fills win (counted by playing them)', () => {
  const expected = { 1: [4, 1], 2: [12, 2], 3: [4, 1], 4: [12, 1] };
  IDS.forEach((id, i) => {
    const lv = L.get(id);
    const all = arrangements(lv);
    const wins = all.filter((p) => play(lv, p).complete().outcome === 'correct').length;
    assert.deepEqual([all.length, wins], expected[i + 1], id);
  });
});

test('level 2: the two green stones are one answer, whichever is put first', () => {
  const lv = L.get('logic.pattern.abab.L2');
  assert.equal(play(lv, ['gem-green-1', 'gem-green-2']).complete().outcome, 'correct');
  assert.equal(play(lv, ['gem-green-2', 'gem-green-1']).complete().outcome, 'correct');
  const r = play(lv, ['gem-green-1', 'gem-blue']);
  assert.equal(r.complete().wrongCount, 1);
  r.place('gem-green-2', 'gap2'); r.place('gem-blue', 'gap2');
  assert.equal(r.complete().repeated, true, 'green + blue again is the same mistake');
});

test('level 4: the two gaps are different colours; red,red and blue,red are both wrong', () => {
  const lv = L.get('logic.pattern.abab.L4');
  assert.equal(play(lv, ['gem-blue', 'gem-red']).complete().outcome, 'wrong');
  assert.equal(play(lv, ['gem-yellow', 'gem-blue']).complete().outcome, 'wrong');
  assert.equal(play(lv, ['gem-red', 'gem-blue']).complete().outcome, 'correct');
});

test('three different wrong fills fail every level, with the two hints in between and no hint 3', () => {
  IDS.forEach((id) => {
    const lv = L.get(id);
    const wrong = arrangements(lv).filter((p) => play(lv, p).complete().outcome !== 'correct');
    // pick three arrangements that differ as kind-arrangements
    const seen = new Set(), picks = [];
    wrong.forEach((p) => { const sig = p.map((x) => lv.items.find((i) => i.id === x).kind).join(); if (!seen.has(sig) && picks.length < 3) { seen.add(sig); picks.push(p); } });
    assert.equal(picks.length, 3, id);
    const r = R.createRound(lv, { seed: 3 });
    const out = picks.map((p) => { p.forEach((x, i) => r.place(x, lv.slots[i].id)); return r.complete(); });
    assert.deepEqual(out.map((o) => o.outcome), ['wrong', 'wrong', 'failed'], id);
    assert.deepEqual(out.slice(0, 2).map((o) => o.speak[0]), lv.voice.hints, id);
    assert.deepEqual(out[2].speak, ['common.fail']);
  });
});

test('the hints are the two layers of the spec table, in order, and the voice lines exist', () => {
  const expect = {
    1: ['看前面兩顆怎麼輪流。', '紅、藍、紅、藍，下一個是誰？'],
    2: ['每種顏色出現兩次才換顏色。', '最後兩格要和中間的兩顆一樣。'],
    3: ['從紅色重新開始數三種顏色。', '紅、黃、藍，接下來還是藍。'],
    4: ['先找紅、藍的循環，再看第一個洞和第二個洞。', '第三、四格要接成紅、藍，兩個洞不是同一種顏色。']
  };
  IDS.forEach((id, i) => assert.deepEqual(L.get(id).voice.hints.map((h) => VL.textOf(h)), expect[i + 1], id));
  assert.equal(VL.textOf('logic.pattern.abab.L2.instruction'), '兩個黃色，兩個綠色，兩個黃色，接下來要放兩個什麼？');
  assert.equal(VL.textOf('logic.pattern.abab.L4.correct'), '兩個洞都補對，橋修好了！');
});

test('random tapping never walks through: three stars by luck is at most the single-guess chance (plus noise)', () => {
  const rng = R.mulberry32(77);
  IDS.forEach((id) => {
    const lv = L.get(id), N = 2000;
    let won3 = 0;
    for (let n = 0; n < N; n++) {
      const r = R.createRound(lv, { seed: Math.floor(rng() * 4294967296) });
      for (let k = 0; k < 80 && r.view().status === 'playing'; k++) {
        const v = r.view();
        if (v.canComplete && rng() < 0.4) r.complete();
        else r.place(lv.items[Math.floor(rng() * lv.items.length)].id, lv.slots[Math.floor(rng() * lv.slots.length)].id);
      }
      const v = r.view();
      if (v.status === 'won' && v.wrongCount === 0) won3 += 1;
    }
    assert.equal(won3 / N < 0.35, true, id + ' ' + won3 / N);
  });
});
