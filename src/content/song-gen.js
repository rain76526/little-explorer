/* Chapter 6, level 3 (自己編一首歌): the four instruments, what each one sounds like, and the questions. make(tier, seed, lastKey) -> a question (six cells of a
   song, what some of the cells ask for, the order of the four instruments in the box), never the one asked last; the same seed always gives the same question.
   Every question is proved here: it has right answers, and a child who fills the six cells with anything gets it right at most 50 % of the time (counted over all
   4096 ways to fill the six cells, not estimated).
   The four instruments: the little bell and the sand-shaker sound soft, the little drum and the hands (clap) sound loud. A cell may ask for 'soft' (the little moon),
   'loud' (the big sun) or nothing (null: any instrument, the child's own choice). A song is a list of six instrument names, e.g. ["bell","bell","drum","shaker","clap","drum"].
     tier 1: two cells next to each other ask for soft (five places for the pair), the other four are free.
     tier 2: two cells next to each other ask for soft and two other cells next to each other ask for loud (the two pairs do not touch the same cell: twelve ways);
             the other two cells are free.
     tier 3: four cells ask (any four of the six, fifteen ways; each is soft or loud, at least one of each: fourteen ways), the other two are free.
   Classic script: window.LE.songGen and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.songGen = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KINDS = ['bell', 'shaker', 'drum', 'clap'];
  var LEVEL = { bell: 'soft', shaker: 'soft', drum: 'loud', clap: 'loud' };
  var LABEL = { bell: '小鈴', shaker: '沙鈴', drum: '小鼓', clap: '拍手' };
  var CELLS = 6;
  var LIMIT = 0.5;   // the most a child who fills the cells with anything may get right
  var COPIES = CELLS;   // an instrument can be used in every cell: the round holds six of each (the box shows one card per instrument)

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(rng, list) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

  function levelOf(kind) { return LEVEL[kind] || 'none'; }
  // does an instrument do what a cell asks (null: anything)
  function fits(want, kind) { return !want || levelOf(kind) === want; }
  // the right cells of a song (true / false per cell; a cell with nothing in it is false when it asks, true when it is free)
  function cellsOk(wants, song) { return wants.map(function (w, i) { return !w ? true : !!song[i] && fits(w, song[i]); }); }
  function judge(wants, song) { return song.length === wants.length && song.every(function (k) { return !!k; }) && cellsOk(wants, song).every(Boolean); }

  // all songs (lists of six kinds)
  function allSongs() {
    var out = [];
    (function go(cur) {
      if (cur.length === CELLS) { out.push(cur.slice()); return; }
      KINDS.forEach(function (k) { cur.push(k); go(cur); cur.pop(); });
    })([]);
    return out;
  }
  var ALL = null;
  function every() { return ALL || (ALL = allSongs()); }
  function solutions(wants) { return every().filter(function (s) { return judge(wants, s); }); }
  function randomSuccess(wants) {
    var all = every(), ok = all.filter(function (s) { return judge(wants, s); }).length;
    return { ok: ok, total: all.length, rate: ok / all.length };
  }

  // every set of "what the cells ask" of a tier (lists of six: 'soft' | 'loud' | null)
  function patterns(tier) {
    var out = [], i, j;
    function blank() { var a = []; for (var k = 0; k < CELLS; k++) a.push(null); return a; }
    if (tier === 1) {
      for (i = 0; i + 1 < CELLS; i++) { var a = blank(); a[i] = 'soft'; a[i + 1] = 'soft'; out.push(a); }
    } else if (tier === 2) {
      for (i = 0; i + 1 < CELLS; i++) for (j = 0; j + 1 < CELLS; j++) {
        if (Math.abs(i - j) < 2) continue;
        var b = blank(); b[i] = 'soft'; b[i + 1] = 'soft'; b[j] = 'loud'; b[j + 1] = 'loud'; out.push(b);
      }
    } else {
      (function go(start, cells) {
        if (cells.length === 4) {
          for (var m = 1; m < 15; m++) {   // each of the four is soft or loud; not all the same
            var c = blank();
            cells.forEach(function (pos, n) { c[pos] = (m >> n) & 1 ? 'loud' : 'soft'; });
            out.push(c);
          }
          return;
        }
        for (var p = start; p < CELLS; p++) { cells.push(p); go(p + 1, cells); cells.pop(); }
      })(0, []);
    }
    return out;
  }
  var PAT = {};
  function patternsOf(tier) { return PAT[tier] || (PAT[tier] = patterns(tier)); }

  function keyOf(tier, wants, order) { return 't' + tier + ':' + wants.map(function (w) { return w ? w[0] : '-'; }).join('') + ':' + order.join(','); }   // the order of the box counts: it is what the child sees

  function make(tier, seed, lastKey) {
    tier = tier === 2 || tier === 3 ? tier : 1;
    var rng = mulberry32(seed), list = patternsOf(tier), wants = null, order = null, key = null, sol = null, rate = null;
    for (var n = 0; n < 500; n++) {
      wants = pick(rng, list); order = shuffle(rng, KINDS); key = keyOf(tier, wants, order);
      if (key === lastKey) continue;
      rate = randomSuccess(wants);
      if (rate.rate > LIMIT + 1e-9 || !rate.ok) continue;
      sol = solutions(wants);
      break;
    }
    if (!sol) throw new Error('no sound song question for tier ' + tier);
    // the box shows one card per instrument (in `order`); the round holds six of each, the first copy of every instrument first
    var items = [];
    for (var c = 1; c <= COPIES; c++) order.forEach(function (k) { items.push({ id: k + '-' + c, kind: k, glyph: '⭐', label: LABEL[k] }); });
    var slots = []; for (var i = 1; i <= CELLS; i++) slots.push({ id: 'song-' + i, capacity: 1, min: 0, label: '第' + i + '格' });
    return {
      key: key, tier: tier, seed: seed >>> 0,
      items: items, slots: slots,
      answer: [{ type: 'any-of', slots: slots.map(function (s) { return s.id; }), solutions: sol }],
      minPlaced: CELLS, gate: 'play',
      song: { wants: wants.slice(), order: order.slice() },
      proof: { solutions: sol.length, randomRate: rate.rate }
    };
  }

  return { KINDS: KINDS, LEVEL: LEVEL, LABEL: LABEL, CELLS: CELLS, LIMIT: LIMIT, COPIES: COPIES, levelOf: levelOf, fits: fits, cellsOk: cellsOk, judge: judge, solutions: solutions,
    randomSuccess: randomSuccess, patterns: patternsOf, make: make, keyOf: keyOf };
});
