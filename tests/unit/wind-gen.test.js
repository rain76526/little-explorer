// Chapter 6, level 4 (the wind): the generator over EVERY song a child can make (4^6 = 4096), not a sample. Every question is solvable, never gets more than 50 % from a child who
// fills the empty cells with anything from the box, the blown instrument is never in the box (always three cards), tier 3 uses the neighbour rule only when it decides something,
// and a song with no such blow gets the tier 2 rule. Also the one-instrument songs, the all-loud and all-soft songs, the default song, determinism, never the question asked last.
const test = require('node:test');
const assert = require('node:assert');
const G = require('../../src/content/song-gen.js');
const W = require('../../src/content/wind-gen.js');
const S = require('../../src/domain/song.js');

const songs = [];
(function go(cur) { if (cur.length === 6) { songs.push(cur.slice()); return; } G.KINDS.forEach((k) => { cur.push(k); go(cur); cur.pop(); }); })([]);

test('tiers 1 and 2: every one of the 4096 songs has a blow; a question is solvable, at most 50 %, the lost instrument is not in the box', () => {
  [1, 2].forEach((tier) => songs.forEach((song, n) => {
    const q = W.make(tier, song, n + 1, null), w = q.wind;
    assert.equal(q.rule, tier);
    assert.ok(q.proof.solutions >= 1 && q.proof.randomRate <= 0.5 + 1e-9, song.join() + ' t' + tier);
    assert.equal(w.order.length, 3); assert.ok(!w.order.includes(w.gone));
    assert.ok(q.items.filter((i) => i.fixedIn === undefined).every((i) => i.kind !== w.gone), 'no card of the lost instrument');
    const range = W.RANGE[tier]; assert.ok(w.empty.length >= range[0] && w.empty.length <= range[1]);
    assert.ok(w.empty.every((c) => song[c] === w.gone), 'tiers 1 and 2 blow only cells of the lost instrument');
    assert.equal(w.empty.length + w.locked.length, 6);
    // the locked cells keep their instrument; the empty ones ask the loudness of what was there
    q.items.filter((i) => i.fixedIn !== undefined).forEach((i) => assert.equal(i.kind, song[+i.fixedIn.slice(5) - 1]));
    w.empty.forEach((c) => assert.equal(w.sign[c], G.levelOf(song[c])));
  }));
});

test('tier 3: the numbers the design promises (3784 songs have a real blow, 312 fall back to the tier 2 rule, none has no question)', () => {
  let real = 0, fallback = 0; const byKinds = {};
  songs.forEach((song, n) => {
    const q = W.make(3, song, n + 1, null), nk = new Set(song).size; byKinds[nk] = byKinds[nk] || { all: 0, fb: 0 }; byKinds[nk].all++;
    if (q.rule === 3) real++; else { fallback++; byKinds[nk].fb++; }
    assert.ok(q.proof.randomRate <= 0.5 + 1e-9 && q.proof.solutions >= 1);
    if (q.rule === 3) {
      const w = q.wind, E = w.empty;
      assert.ok(E.length >= 2 && E.length <= 3);
      assert.ok(E.some((c) => w.sign[c] === 'soft') && E.some((c) => w.sign[c] === 'loud'), 'a moon and a sun');
      assert.ok(E.some((c) => song[c] === w.gone), 'a cell of the lost instrument');
      assert.ok(!w.order.includes(w.gone));
    }
  });
  assert.equal(real, 3784); assert.equal(fallback, 312);
  const g34 = (byKinds[3].all + byKinds[4].all), f34 = byKinds[3].fb + byKinds[4].fb;
  assert.ok(f34 / g34 < 0.25, 'songs of 3-4 instruments that fall back: ' + f34 + '/' + g34);
});

test('tier 3: at least one empty cell has two fitting instruments where a locked neighbour rules exactly one out', () => {
  songs.forEach((song, n) => {
    const q = W.make(3, song, n + 1, null); if (q.rule !== 3) return;
    const w = q.wind, tray = w.order;
    const bites = w.empty.some((c) => {
      const cand = tray.filter((k) => G.levelOf(k) === w.sign[c]); if (cand.length < 2) return false;
      const nb = []; if (c > 0 && !w.empty.includes(c - 1)) nb.push(song[c - 1]); if (c < 5 && !w.empty.includes(c + 1)) nb.push(song[c + 1]);
      return cand.filter((k) => nb.includes(k)).length === 1;
    });
    assert.ok(bites, song.join());
  });
});

test('the question\'s own judge agrees with the round\'s answer: report().done is true exactly for the listed solutions (all fills of a sample of questions)', () => {
  [1, 2, 3].forEach((tier) => songs.filter((_, i) => i % 97 === 0).forEach((song, n) => {
    const q = W.make(tier, song, n + 3, null), w = q.wind;
    const tray = w.order, E = w.empty, ok = new Set(q.answer[0].solutions.map((s) => s.join()));
    (function rec(i, s) {
      if (i === E.length) { const done = W.report(w, s).done; assert.equal(done, ok.has(s.join()), s.join()); return; }
      tray.forEach((k) => { const t = s.slice(); t[E[i]] = k; rec(i + 1, t); });
    })(0, song.slice());
  }));
});

test('the round accepts the level built from a question: locked cells are fixed, the box fills the others, the listed solutions are accepted and a wrong fill is not', () => {
  const R = require('../../src/game/round.js');
  songs.filter((_, i) => i % 131 === 0).forEach((song, n) => {
    [1, 2, 3].forEach((tier) => {
      const q = W.make(tier, song, n + 5, null), lv = Object.assign({ levelId: 'sea.concert.L4' }, q);
      const fillWith = (kinds) => {
        const r = R.createRound(lv, 1), used = {};
        q.wind.locked.forEach((c) => assert.ok(r.view().slots[c].fixed[0], 'locked cell ' + c));
        q.wind.empty.forEach((c) => { used[kinds[c]] = (used[kinds[c]] || 0) + 1; r.place(kinds[c] + '-' + used[kinds[c]], 'song-' + (c + 1)); });
        r.openGate(true);
        return r.complete().outcome;
      };
      assert.equal(fillWith(q.answer[0].solutions[0]), 'correct', song.join() + ' t' + tier);
      const wrong = song.slice(); q.wind.empty.forEach((c) => { wrong[c] = q.wind.order.find((k) => G.levelOf(k) !== q.wind.sign[c]) || q.wind.order[0]; });
      if (!q.answer[0].solutions.some((s) => s.join() === wrong.join())) assert.notEqual(fillWith(wrong), 'correct');
    });
  });
});

test('one-instrument songs (each of the 4), the all-loud and all-soft songs, the default song, damaged saves', () => {
  G.KINDS.forEach((k) => [1, 2, 3].forEach((tier) => {
    const q = W.make(tier, Array(6).fill(k), 7, null);
    assert.equal(q.rule, tier === 3 ? 2 : tier, 'one instrument: tier 3 uses the tier 2 rule');
    assert.ok(q.wind.empty.length >= 1 && q.wind.empty.length <= 2 + (tier === 3 ? 0 : 0));
    assert.equal(q.wind.empty.length + q.wind.locked.length, 6);
    assert.ok(q.wind.locked.length >= 4, 'the others stay locked');
    assert.ok(!q.wind.order.includes(k), 'the blown instrument is not in the box even though it is still in the song');
  }));
  [['drum', 'clap', 'drum', 'drum', 'clap', 'clap'], ['bell', 'shaker', 'bell', 'bell', 'shaker', 'shaker']].forEach((song) => [1, 2, 3].forEach((tier) => {
    const q = W.make(tier, song, 3, null); assert.ok(q.proof.solutions >= 1 && q.proof.randomRate <= 0.5);
  }));
  const def = S.defaultSong();
  [1, 2, 3].forEach((tier) => { const q = W.make(tier, def, 4, null); assert.equal(q.rule, tier === 3 ? 2 : tier); });
  // a damaged save never reaches the generator: the song read gives the default
  [undefined, null, 'x', [], ['bell'], ['bell', 'bell', 'bell', 'bell', 'bell', 'flute'], { song: 1 }].forEach((bad) => {
    const st = bad && bad.song !== undefined ? bad : { song: bad };
    assert.deepEqual(S.current(st), def);
  });
  assert.throws(() => W.make(1, ['bell'], 1, null));
});

test('deterministic, and never the question asked last', () => {
  const song = ['bell', 'drum', 'clap', 'shaker', 'drum', 'bell'];
  [1, 2, 3].forEach((tier) => {
    assert.deepEqual(W.make(tier, song, 9, null), W.make(tier, song, 9, null));
    let last = null; for (let i = 0; i < 100; i++) { const q = W.make(tier, song, i + 1, last); assert.notEqual(q.key, last); last = q.key; }
  });
});
