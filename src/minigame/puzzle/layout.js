/* Where the board and the tray go, and how big a piece is. Pure.
   plan({ w, h, cols, rows, aspect }) with (w, h) the room the two grids may use. The board is `aspect` wide per 1 high (4:3) and has cols x rows
   equal cells; the tray is the same grid again, so a piece in the tray is as big as its cell. Two arrangements: the board over the tray, or side by side;
   the one that gives the bigger piece wins. A piece's smaller side must be at least MIN (44 px, a finger): `ok` says so.
   Classic script: window.LE.minigame.puzzleLayout and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzleLayout = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var MIN = 44, GAP = 10, MAX_CELL = 160;   // a piece is never bigger than 160 px on a side
  function plan(o) {
    var w = Math.max(0, o.w), h = Math.max(0, o.h), a = o.aspect || 4 / 3, gap = o.gap === undefined ? GAP : o.gap;
    // stacked: board width bw, height bw / a; two of them plus a gap in the height
    var cap = o.cols * (o.maxCell || MAX_CELL);
    var stackedW = Math.min(w, (h - gap) / 2 * a, cap);
    // side by side: two boards plus a gap in the width, one in the height
    var sideW = Math.min((w - gap) / 2, h * a, cap);
    var mode = stackedW >= sideW ? 'stacked' : 'side', bw = Math.max(0, mode === 'stacked' ? stackedW : sideW);
    bw = Math.floor(bw / o.cols) * o.cols;   // whole pixels per cell
    var cw = bw / o.cols, bh = Math.round(bw / a), ch = Math.floor(bh / o.rows); bh = ch * o.rows;
    return { mode: mode, boardW: bw, boardH: bh, cellW: cw, cellH: ch, gap: gap, minEdge: Math.min(cw, ch), ok: Math.min(cw, ch) >= MIN,
             totalW: mode === 'side' ? 2 * bw + gap : bw, totalH: mode === 'side' ? bh : 2 * bh + gap };
  }
  // the picture cut for one cell: the picture (natural aspect nat) covers a board of bw x bh from the middle; returns the background of piece (col, row)
  function cut(o) {
    var bw = o.boardW, bh = o.boardH, nat = o.nat, iw, ih;
    if (nat >= bw / bh) { ih = bh; iw = bh * nat; } else { iw = bw; ih = bw / nat; }
    var ox = (iw - bw) / 2, oy = (ih - bh) / 2;
    return { size: iw + 'px ' + ih + 'px', pos: (-(ox + o.col * o.cellW)) + 'px ' + (-(oy + o.row * o.cellH)) + 'px' };
  }
  // the best grid of `count` equal tiles (aspect wide per 1 high) in a room w x h: { cols, rows, tileW, tileH } (tiles never bigger than maxW wide)
  function gridFit(count, w, h, aspect, gap, maxW) {
    var a = aspect || 4 / 3, g = gap === undefined ? 8 : gap, best = null;
    for (var cols = 1; cols <= count; cols++) {
      var rows = Math.ceil(count / cols);
      var tw = Math.min((w - (cols - 1) * g) / cols, ((h - (rows - 1) * g) / rows) * a, maxW || 1e9);
      tw = Math.floor(tw);
      if (!best || tw > best.tileW) best = { cols: cols, rows: rows, tileW: tw, tileH: Math.floor(tw / a) };
    }
    return best;
  }
  return { MIN: MIN, GAP: GAP, plan: plan, cut: cut, gridFit: gridFit };
});
