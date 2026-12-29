/* Chapter 6, level 4 (音樂會開始): the sea wind blows an instrument out of the child's song (level 3's song, or the default one), cells go empty, the child fills them from the
   three instruments that are left. make(tier, song, seed, lastKey) -> a question; the same arguments always give the same question; never the one asked last.
   The song is a list of six instrument names (see domain/song.js). Instruments: bell, shaker = soft (the little moon), drum, clap = loud (the big sun).
   The wind: one instrument is GONE from the box (the box always holds the other three); the cells it empties wear the sign of what was there (moon / sun). Cells that still hold
   the lost instrument (not every cell is blown) keep it, locked.
     tier 1: one cell; tier 2: one or two cells; tier 3: two or three cells.
     tiers 1 and 2: the blown cells are cells of the lost instrument. If one of the song's instruments is used a number of times inside the tier's range, the wind takes all
             of its cells; if none is (one-instrument song, or each used too often) it takes the most used one and blows only that many cells of it (any, one choice each).
     tier 3: the lost instrument's cells are not all there is: the empty cells are 2-3 of the six, at least one a moon and one a sun, at least one of them a cell of the lost
             instrument. A cell of the lost instrument's loudness has only its partner to take; a cell of the other loudness has two instruments to choose from, and a filled
             cell may not hold the same instrument as the cell on its left or on its right. At least one empty cell must have two instruments that fit its sign where a LOCKED
             neighbour rules one of the two out (so the neighbours really decide). A song with no such blow gets the tier 2 rule (question.rule = 2).
   Every question is proved here: it can be solved, and a child who fills the empty cells with anything from the box gets it right at most 50 % of the time (counted over
   every way to fill them). Classic script: window.LE.windGen and require() in node. */
(function (root, factory) {
  var gen = (typeof module === 'object' && module.exports) ? require('./song-gen.js') : root.LE.songGen;
  var api = factory(gen);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.windGen = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
  'use strict';

  var KINDS = G.KINDS, CELLS = G.CELLS, LIMIT = G.LIMIT;
  var RANGE = { 1: [1, 1], 2: [1, 2], 3: [2, 3] };
  var COPIES = CELLS;

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(rng, list) { var a = list.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }
  function cellsOf(kind, song) { var out = []; song.forEach(function (k, i) { if (k === kind) out.push(i); }); return out; }
  function subsets(arr, n) { var out = []; (function rec(i, cur) { if (cur.length === n) { out.push(cur.slice()); return; } for (var j = i; j < arr.length; j++) { cur.push(arr[j]); rec(j + 1, cur); cur.pop(); } })(0, []); return out; }
  function distinct(song) { var out = []; song.forEach(function (k) { if (out.indexOf(k) === -1) out.push(k); }); return out; }

  // the blows of tiers 1 and 2 (and the tier 2 rule): [{gone, cells}]
  function plansLow(song, tier) {
    var lo = RANGE[tier][0], hi = RANGE[tier][1], cnt = {}, out = [];
    song.forEach(function (k) { cnt[k] = (cnt[k] || 0) + 1; });
    var kinds = distinct(song), full = kinds.filter(function (k) { return cnt[k] >= lo && cnt[k] <= hi; });
    if (full.length) full.forEach(function (k) { out.push({ gone: k, cells: cellsOf(k, song) }); });
    else {
      var top = kinds.slice().sort(function (a, b) { return cnt[b] - cnt[a]; })[0];
      for (var n = lo; n <= hi; n++) subsets(cellsOf(top, song), n).forEach(function (c) { out.push({ gone: top, cells: c }); });
    }
    return out;
  }
  // the blows of tier 3
  function plansHigh(song) {
    var out = [], all = [0, 1, 2, 3, 4, 5];
    distinct(song).forEach(function (k) {
      var own = cellsOf(k, song);
      for (var n = 2; n <= 3; n++) subsets(all, n).forEach(function (E) {
        if (!E.some(function (c) { return own.indexOf(c) !== -1; })) return;
        var soft = E.some(function (c) { return G.levelOf(song[c]) === 'soft'; }), loud = E.some(function (c) { return G.levelOf(song[c]) === 'loud'; });
        if (soft && loud) out.push({ gone: k, cells: E });
      });
    });
    return out;
  }

  // does an empty cell c of a song hold kind k legally (its sign; tier-3 neighbours)
  function cellOk(song, c, k, sign, neighbours) {
    if (G.levelOf(k) !== sign) return false;
    if (neighbours && ((c > 0 && song[c - 1] === k) || (c < CELLS - 1 && song[c + 1] === k))) return false;
    return true;
  }
  // every way to fill the empty cells from the box: how many are right, and the right ones
  function fills(song, plan, rule) {
    var tray = KINDS.filter(function (k) { return k !== plan.gone; }), E = plan.cells, good = [], total = 0, i;
    (function rec(n, fill) {
      if (n === E.length) {
        total++;
        var s = song.slice(); E.forEach(function (c, j) { s[c] = fill[j]; });
        var ok = E.every(function (c) { return cellOk(s, c, s[c], G.levelOf(song[c]), rule === 3); });
        if (ok) good.push(s);
        return;
      }
      tray.forEach(function (k) { fill.push(k); rec(n + 1, fill); fill.pop(); });
    })(0, []);
    // tier 3: some empty cell with two instruments that fit its sign, where a locked neighbour rules exactly one of them out
    var bites = false;
    if (rule === 3) E.forEach(function (c) {
      var cand = tray.filter(function (k) { return G.levelOf(k) === G.levelOf(song[c]); });
      if (cand.length < 2) return;
      var nb = [];
      if (c > 0 && E.indexOf(c - 1) === -1) nb.push(song[c - 1]);
      if (c < CELLS - 1 && E.indexOf(c + 1) === -1) nb.push(song[c + 1]);
      var out = cand.filter(function (k) { return nb.indexOf(k) !== -1; });
      if (out.length === 1) bites = true;
    });
    return { good: good, total: total, rate: total ? good.length / total : 0, bites: bites };
  }
  function validBlows(song, rule) {
    var plans = rule === 3 ? plansHigh(song) : plansLow(song, rule), out = [];
    plans.forEach(function (p) {
      var f = fills(song, p, rule);
      if (!f.good.length || f.rate > LIMIT + 1e-9) return;
      if (rule === 3 && !f.bites) return;
      out.push({ plan: p, fills: f });
    });
    return out;
  }

  var LABEL = G.LABEL;
  function make(tier, song, seed, lastKey) {
    tier = tier === 2 || tier === 3 ? tier : 1;
    if (!Array.isArray(song) || song.length !== CELLS || !song.every(function (k) { return KINDS.indexOf(k) !== -1; })) throw new Error('windGen: not a song');
    var rule = tier, blows = validBlows(song, tier);
    if (!blows.length && tier === 3) { rule = 2; blows = validBlows(song, 2); }
    if (!blows.length) throw new Error('windGen: no blow for this song');
    var rng = mulberry32(seed), chosen = null, order = null, key = null;
    for (var n = 0; n < 200; n++) {
      chosen = pick(rng, blows); order = shuffle(rng, KINDS.filter(function (k) { return k !== chosen.plan.gone; }));
      key = song.join('') + ':' + chosen.plan.gone + ':' + chosen.plan.cells.join('') + ':' + order.join(',');
      if (key !== lastKey) break;
    }
    var E = chosen.plan.cells, locked = [], sign = {};
    for (var c = 0; c < CELLS; c++) { if (E.indexOf(c) === -1) locked.push(c); else sign[c] = G.levelOf(song[c]); }
    var items = [];
    locked.forEach(function (i) { items.push({ id: song[i] + '-' + (CELLS + 1 + i), kind: song[i], glyph: '⭐', label: LABEL[song[i]], fixedIn: 'song-' + (i + 1) }); });
    for (var k = 1; k <= COPIES; k++) order.forEach(function (kind) { items.push({ id: kind + '-' + k, kind: kind, glyph: '⭐', label: LABEL[kind] }); });
    var slots = []; for (var i = 1; i <= CELLS; i++) slots.push({ id: 'song-' + i, capacity: 1, min: 0, label: '第' + i + '格' });
    var sol = chosen.fills.good;
    return {
      key: key, tier: tier, rule: rule, seed: seed >>> 0,
      items: items, slots: slots,
      answer: [{ type: 'any-of', slots: slots.map(function (s) { return s.id; }), solutions: sol }],
      minPlaced: E.length, gate: 'play',
      wind: { song: song.slice(), gone: chosen.plan.gone, empty: E.slice(), locked: locked, sign: sign, order: order.slice(), neighbours: rule === 3 },
      proof: { solutions: sol.length, randomRate: chosen.fills.rate, blows: blows.length }
    };
  }

  // what a play shows of a song now (the six kinds, '' / null for a cell with nothing): per cell true (right or locked), false (an empty cell that is wrong), null (empty);
  // clash[i] = the neighbour the wrong instrument of cell i is the same as (it shakes with it)
  function report(wind, song) {
    var cells = [], clash = {};
    for (var c = 0; c < CELLS; c++) {
      if (wind.locked.indexOf(c) !== -1) { cells.push(true); continue; }
      var k = song[c];
      if (!k) { cells.push(null); continue; }
      var okSign = G.levelOf(k) === wind.sign[c], nb = null;
      if (wind.neighbours) {
        if (c > 0 && song[c - 1] === k) nb = c - 1;
        else if (c < CELLS - 1 && song[c + 1] === k) nb = c + 1;
      }
      if (nb !== null) clash[c] = nb;
      cells.push(okSign && nb === null);
    }
    return { cells: cells, clash: clash, done: cells.every(function (x) { return x === true; }) };
  }

  return { RANGE: RANGE, plansLow: plansLow, plansHigh: plansHigh, validBlows: validBlows, make: make, report: report, fills: fills };
});
