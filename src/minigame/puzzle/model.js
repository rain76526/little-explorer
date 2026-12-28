/* The puzzle's rules. Pure: no page, no save, no clock. A game has cols x rows cells and the same number of pieces; piece k belongs in cell k.
   The tray holds the pieces in a shuffled order (tray[slot] = piece id or null once it is placed). A piece put in its own cell stays there;
   a piece put in another cell goes back to its tray slot and nothing else changes (no score, no penalty); only a per-piece count of misses is
   kept, so the page can show where the piece belongs after two misses.
   Classic script: window.LE.minigame.puzzle and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzle = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // a shuffle of 0..n-1 that is never the solved order (n >= 2); rng() is in [0,1)
  function shuffle(n, rng) {
    var a = [], i, j, t, same;
    for (i = 0; i < n; i++) a.push(i);
    if (n < 2) return a;
    for (var tries = 0; tries < 20; tries++) {
      for (i = n - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      same = a.every(function (v, k) { return v === k; });
      if (!same) return a;
    }
    t = a[0]; a[0] = a[1]; a[1] = t;   // (an unlucky generator: swap two)
    return a;
  }
  // (the page gives a seeded generator, LE.minigame.prng; without one the shuffle is the same every time)
  function fixedRng() { var a = 12345; return function () { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
  // The tabs and blanks of a jigsaw: one number for every inner border between two neighbours, +1 (the left or upper piece has the tab, its neighbour the blank)
  // or -1 (the other way round). h[row][col] is the border between (col,row) and (col+1,row), v[row][col] the one between (col,row) and (col,row+1).
  // The two neighbours of a border read the same number with opposite signs, so they always fit; the outer border has none (flat).
  function makeEdges(cols, rows, rng) {
    var h = [], v = [], r, c;
    for (r = 0; r < rows; r++) { h.push([]); for (c = 0; c < cols - 1; c++) h[r].push(rng() < 0.5 ? 1 : -1); }
    for (r = 0; r < rows - 1; r++) { v.push([]); for (c = 0; c < cols; c++) v[r].push(rng() < 0.5 ? 1 : -1); }
    return { h: h, v: v };
  }
  // what piece (col,row) has on its four sides: 0 flat, +1 tab, -1 blank
  function edgesOf(s, col, row) {
    var e = s.edges;
    return {
      t: row > 0 ? -e.v[row - 1][col] : 0, b: row < s.rows - 1 ? e.v[row][col] : 0,
      l: col > 0 ? -e.h[row][col - 1] : 0, r: col < s.cols - 1 ? e.h[row][col] : 0
    };
  }
  function start(cols, rows, rng) {
    var n = cols * rows, g = rng || fixedRng(), tray = shuffle(n, g);   // (the shuffle first: a game's order is what it was before the tabs)
    return { cols: cols, rows: rows, n: n, tray: tray, edges: makeEdges(cols, rows, g), board: new Array(n).fill(null), misses: {}, placed: 0 };
  }
  function slotOf(s, piece) { return s.tray.indexOf(piece); }
  function isDone(s) { return s.placed === s.n; }
  // put `piece` in `cell`: { ok, done }. A wrong cell, a filled cell, a placed piece or a bad index changes nothing but the miss count (for a wrong cell).
  function place(s, piece, cell) {
    if (!(piece >= 0 && piece < s.n) || !(cell >= 0 && cell < s.n)) return { ok: false, done: false, reason: 'range' };
    var slot = slotOf(s, piece);
    if (slot < 0) return { ok: false, done: isDone(s), reason: 'placed' };
    if (s.board[cell] !== null) return { ok: false, done: false, reason: 'filled' };
    if (piece !== cell) { s.misses[piece] = (s.misses[piece] || 0) + 1; return { ok: false, done: false, reason: 'wrong', misses: s.misses[piece] }; }
    s.board[cell] = piece; s.tray[slot] = null; s.placed++; s.misses[piece] = 0;
    return { ok: true, done: isDone(s), slot: slot };
  }
  function cellsFree(s) { var out = []; for (var i = 0; i < s.n; i++) if (s.board[i] === null) out.push(i); return out; }
  function piecesLeft(s) { return s.tray.filter(function (p) { return p !== null; }); }
  // the piece whose cell should light after two misses in a row on it (or null)
  function missedTwice(s, piece) { return (s.misses[piece] || 0) >= 2; }
  return { shuffle: shuffle, start: start, edgesOf: edgesOf, place: place, cellsFree: cellsFree, piecesLeft: piecesLeft, isDone: isDone, missedTwice: missedTwice, slotOf: slotOf };
});
