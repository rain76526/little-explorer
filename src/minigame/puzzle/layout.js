/* Where the board and the tray go, and how big a piece is. Pure.
   plan({ w, h, cols, rows, aspect }) with (w, h) the room the two grids may use. The board is `aspect` wide per 1 high (4:3) and has cols x rows
   equal cells; the tray is the same grid again, so a piece in the tray is as big as its cell. Two arrangements: the board over the tray, or side by side;
   the one that gives the bigger piece wins. A piece's smaller side (its core, without the tabs) must be at least MIN (52 px: a finger, with the tray piece drawn at .8): `ok` says so.
   Classic script: window.LE.minigame.puzzleLayout and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzleLayout = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var MIN = 52, GAP = 10, SMALL_W = 340;   // (no top size: on a big window the board and the tray grow with the mat)
  function plan(o) {
    var w = Math.max(0, o.w), h = Math.max(0, o.h), a = o.aspect || 4 / 3, gap = o.gap === undefined ? GAP : o.gap;
    // stacked: board width bw, height bw / a; two of them plus a gap in the height
    var cap = o.maxCell ? o.cols * o.maxCell : Infinity;
    var stackedW = Math.min(w, (h - gap) / 2 * a, cap);
    // side by side: two boards plus a gap in the width, one in the height
    var sideW = Math.min((w - gap) / 2, h * a, cap);
    var mode = stackedW >= sideW ? 'stacked' : 'side', bw = Math.max(0, mode === 'stacked' ? stackedW : sideW);
    bw = Math.floor(bw / o.cols) * o.cols;   // whole pixels per cell
    var cw = bw / o.cols, bh = Math.round(bw / a), ch = Math.floor(bh / o.rows); bh = ch * o.rows;
    return { mode: mode, boardW: bw, boardH: bh, cellW: cw, cellH: ch, gap: gap, minEdge: Math.min(cw, ch), ok: Math.min(cw, ch) >= MIN,
             totalW: mode === 'side' ? 2 * bw + gap : bw, totalH: mode === 'side' ? bh : 2 * bh + gap };
  }
  // The leather mat of the games house: where its stitched inside lies in each picture (fractions of the picture); the pictures cover the window from the middle,
  // so the mat moves with the window. matBox(W, H) = the mat in window pixels.
  var MAT = { land: { l: .225, t: .14, r: .915, b: .74, aw: 1536, ah: 1024 }, port: { l: .035, t: .135, r: .97, b: .795, aw: 1024, ah: 1536 } };
  function matBox(W, H) {
    var m = H >= W ? MAT.port : MAT.land, k = Math.max(W / m.aw, H / m.ah), ox = (W - m.aw * k) / 2, oy = (H - m.ah * k) / 2;
    return { l: ox + m.l * m.aw * k, t: oy + m.t * m.ah * k, r: ox + m.r * m.aw * k, b: oy + m.b * m.ah * k };
  }
  // where a count of pieces goes: o = { cols, rows, aspect, mat: {w,h}, stage: {w,h}, winW } (the rooms are what the grids may use on the mat and on the whole stage).
  // The mat if the core is at least MIN there, else the whole stage if it is, else the count is not offered (where: null). A window narrower than 340 px
  // offers only the counts of 6 pieces or fewer (a 3 x 3 or 4 x 3 board of 52 px pieces does not fit there in a way that is safe to touch).
  function choose(o) {
    var n = o.cols * o.rows;
    if (o.winW < SMALL_W && n > 6) return { where: null, plan: null };
    var a = plan({ w: o.mat.w, h: o.mat.h, cols: o.cols, rows: o.rows, aspect: o.aspect });
    if (a.ok) return { where: 'mat', plan: a };
    var b = plan({ w: o.stage.w, h: o.stage.h, cols: o.cols, rows: o.rows, aspect: o.aspect });
    return b.ok ? { where: 'stage', plan: b } : { where: null, plan: null };
  }
  // How big a tray piece is drawn (a fraction of its core). A tab is .20 of the smaller side m deep, so at scale s a tab reaches .2 s m beyond the body. Two
  // facing tabs of neighbours need room together with a gap of 4 px, and the outer tabs must stay inside the tray's frame: s = (m - 4) / (1.4 m), at most .8.
  function trayScale(m) { return Math.min(0.8, Math.max(0.4, (m - 4) / (1.4 * m))); }
  function countsFor(winW, counts) { return counts.filter(function (c) { return winW >= SMALL_W || c.n <= 6; }); }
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
  return { MIN: MIN, GAP: GAP, SMALL_W: SMALL_W, matBox: matBox, choose: choose, countsFor: countsFor, trayScale: trayScale, plan: plan, cut: cut, gridFit: gridFit };
});
