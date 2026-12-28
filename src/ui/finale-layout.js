/* Where everything stands in the ending of the game, for a screen of W x H px (pure; finale-ui.js only applies the numbers). The wisdom tree is
   shown whole (contain, never cropped, a blurred copy fills the rest) with the six recesses where the picture has them (ceremony-layout.js).
   Three friends stand in the meadow: 栗栗 (mayor) at the left edge, 奶油 (butter) next to him a little smaller, 霧絨 (mist) at the right edge; none
   covers a recess, the heart of the tree, the ring or the words. The words are on the picture's own wooden board.
   art: { crowd: { hero, rabbit, fox, bear, bird, goat: {w,h} } (optional), tree: { land: {w,h}, port: {w,h} }, mayor: {w,h}, butter: {w,h}, mist: {w,h}, badge: {w,h} }
   plan(W, H, art) -> { crowd: { hero|rabbit|fox|bear|bird|goat: {x,y,w,h,back} }, leaves: [{x,y,w,h,rot}] (the star leaves), kind, img, slots, board, gem(i), heart: {x,y,r}, mayor, butter, mist, seed: {size, from}, badge: {big, small}, ring, skip }
   Classic script: window.LE.finaleLayout and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { layout: require('./ceremony-layout.js') } : root.LE;
  var api = factory(deps.layout || deps.ceremonyLayout);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.finaleLayout = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (cl) {
  'use strict';

  // the dark heart of the tree: percent of the picture (x, y) and of its width (r); measured on the pictures (check-finale.js looks at it on the screen)
  var HEART = { land: { x: 49.8, y: 50.2, r: 2.6 }, port: { x: 48.7, y: 56.2, r: 4.2 } };
  var MEADOW = { land: { h: 0.32, bottom: 0.815 }, port: { h: 0.25, bottom: 0.835 } };
  var LEAF_SPOTS = {
    land: [[9, 13], [14, 6], [20, 14], [25, 3], [36, 3], [41, 6], [47, 8], [53, 12], [58, 5], [64, 3], [80, 6], [85, 11], [90, 17], [92, 25], [76, 3], [37, 23], [62, 23], [45, 33], [55, 33], [31, 41], [69, 41], [42, 52], [58, 52], [47, 20], [52, 22]],
    port: [[47, 5], [53, 5], [30, 3], [65, 4], [40, 9], [58, 9], [8, 10], [14, 5], [92, 12], [86, 6], [8, 24], [92, 27], [35, 20], [42, 24], [50, 16], [50, 30], [56, 34], [44, 34], [28, 12], [70, 14], [24, 30], [76, 32], [50, 44], [50, 52]]
  };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function plan(W, H, art) {
    var b = cl.stageB(W, H, { tree: art.tree, mayor: art.mayor });
    var kind = b.kind, img = b.img, m = MEADOW[kind], mh = img.h * m.h, bottom = img.y + img.h * m.bottom;
    // portrait: the words move down into the blurred space under the picture (its own drawn board is given to the friends: they stand there, larger)
    var board = b.board;
    if (kind === 'port') {
      var blank = H - (img.y + img.h), bh = clamp(blank + 24, 112, 132);   // (at least as tall as the way-back button and its margins: the button then stands inside the board, not over the friends)
      board = { x: 8, y: H - 4 - bh, w: W - 16, h: bh };
      var low = Math.max.apply(null, b.slots.map(function (c) { return c.y + c.r; }));
      bottom = board.y - 4; mh = Math.min(img.h * 0.34, bottom - low - 8);
    }
    var fig = function (a, h) { return { w: h * a.w / a.h, h: h }; };
    var mm = fig(art.mayor, mh), sm = fig(art.mist, mh * 0.95);
    var pad = Math.max(4, img.w * 0.012);
    var mayor = { x: img.x + pad, y: bottom - mm.h, w: mm.w, h: mm.h };
    var mist = { x: img.x + img.w - pad - sm.w, y: bottom - sm.h, w: sm.w, h: sm.h };
    var hr = HEART[kind], heart = { x: img.x + img.w * hr.x / 100, y: img.y + img.h * hr.y / 100, r: img.w * hr.r / 100 };
    var rd = clamp(img.w * 0.12, 56, 104);
    var ring = { x: img.x + img.w * 0.5 - rd / 2, y: img.y + img.h * 0.745 - rd / 2, w: rd, h: rd };
    // 奶油 stands in front of 栗栗's side, smaller (his face stays free), as far right as the recesses, the ring and 霧絨 allow
    var avoid = b.slots.map(function (c) { return { x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r }; }).concat([{ x: heart.x - heart.r, y: heart.y - heart.r, w: 2 * heart.r, h: 2 * heart.r }, ring, board, mist]);
    var hit = function (p, q) { return p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h; };
    var butter = null;
    [0.6, 0.5, 0.42, 0.34].some(function (scale) {
      var bm = fig(art.butter, mh * scale);
      for (var ov = 0.5; ov <= 0.9; ov += 0.1) {
        var r = { x: mayor.x + mayor.w - ov * bm.w, y: bottom - bm.h, w: bm.w, h: bm.h };
        if (!avoid.some(function (q) { return hit(r, q); })) { butter = r; return true; }
      }
      return false;
    });
    if (!butter) { var bs = fig(art.butter, mh * 0.34); butter = { x: mayor.x + mayor.w * 0.3, y: bottom - bs.h, w: bs.w, h: bs.h }; }
    // the villagers and the child stand under the tree for the goodbyes: the greedy search below puts each one on the meadow (a front row at the
    // feet line, a smaller back row a little higher) where it covers no recess, no heart, no ring, no words, and no one's face (the top 36% of
    // a figure is its face: it is never covered by another figure's body, and never covers another's face)
    var faceOf = function (r) { return { x: r.x + r.w * 0.2, y: r.y, w: r.w * 0.6, h: r.h * 0.36 }; };
    var coreOf = function (r) { return { x: r.x + r.w * 0.2, y: r.y, w: r.w * 0.6, h: r.h }; };   // the middle of a figure: arms may overlap a neighbour, faces and bodies' middles may not
    var placed = [], crowd = {};
    var obstacles = avoid.filter(function (q) { return q !== mist; });
    // the way back to the village stands over the lower right corner (finale-ui, .fin-leave): nobody stands under it
    var LEAVE = { w: 104, h: 84, gap: 12 }, leave = { x: W - LEAVE.gap - LEAVE.w - 6, y: H - LEAVE.gap - LEAVE.h - 6, w: LEAVE.w + 12, h: LEAVE.h + 12 };
    if (kind !== 'port') obstacles.push(leave);   // (on a tall window the button stands inside the board under the friends)
    var ORDER = ['mayor', 'mist', 'hero', 'butter', 'rabbit', 'fox', 'bear', 'bird', 'goat'];
    var okAt = function (r, back) {
      if (r.x < img.x || r.x + r.w > img.x + img.w) return false;
      if (obstacles.some(function (q) { return hit(r, q); })) return false;
      // a figure in the front row hides the lower part of one behind it: only the faces matter; the back row is drawn first
      return placed.every(function (o) {
        var sameRow = !!o.back === back;
        if (sameRow) return !hit(coreOf(r), coreOf(o));
        return back ? !hit(faceOf(r), coreOf(o)) : !hit(faceOf(o), coreOf(r));
      });
    };
    var cx = img.x + img.w / 2;
    [0.9, 0.78, 0.68, 0.6, 0.52, 0.45, 0.4, 0.35].some(function (scale) {
      placed = []; crowd = {};
      var all = ORDER.every(function (k) {
        var a = art.crowd && art.crowd[k]; if (!a) return true;
        var f = fig(a, mh * scale * (k === 'hero' ? 1.05 : k === 'mayor' || k === 'mist' ? 1.1 : 0.95));
        var rows = [0, f.h * 0.42];   // feet line of the front row; the back row stands higher
        for (var ri = 0; ri < rows.length; ri++) {
          var xs = []; for (var x = img.x; x + f.w <= img.x + img.w; x += 4) xs.push(x);
          xs.sort(function (p, q) { return k === 'mayor' ? p - q : k === 'mist' ? q - p : Math.abs(p + f.w / 2 - cx) - Math.abs(q + f.w / 2 - cx); });
          for (var xi = 0; xi < xs.length; xi++) {
            var r = { x: xs[xi], y: bottom - rows[ri] - f.h, w: f.w, h: f.h };
            if (okAt(r, ri === 1)) { r.back = ri === 1; crowd[k] = { x: r.x, y: r.y, w: r.w, h: r.h, back: r.back }; placed.push(r); return true; }
          }
        }
        return false;
      });
      return all;
    });
    // the star leaves: on the branches between the recesses (the middle of two recesses, of a recess and the heart), clear of every recess, the
    // heart, the ring, the words and the figures; twelve of them, as far from one another as the places allow
    // places on the crown and the branches (percent of the picture, found on each of the two tree pictures); those that fall on a recess, the heart,
    // the ring, the words or a figure are dropped
    var cand = (LEAF_SPOTS[kind] || []).map(function (u) { return { x: img.x + img.w * u[0] / 100, y: img.y + img.h * u[1] / 100 }; });
    var ls = clamp(img.w * 0.06, 22, 56), leaves = [];
    var free = function (c) {
      var r = { x: c.x - ls / 2, y: c.y - ls / 2, w: ls, h: ls };
      var m = ls * 0.14;   // (a leaf grows up to 1.25 times this size, centred: it still stays inside the picture, which can touch the screen's edge)
      if (r.x < img.x + m || r.y < img.y + m || r.x + r.w > img.x + img.w - m || r.y + r.h > img.y + img.h - m) return false;
      if (b.slots.some(function (s) { return hit(r, { x: s.x - s.r, y: s.y - s.r, w: 2 * s.r, h: 2 * s.r }); })) return false;
      if (hit(r, { x: heart.x - heart.r, y: heart.y - heart.r, w: 2 * heart.r, h: 2 * heart.r })) return false;
      return !hit(r, ring) && !hit(r, board) && !placed.some(function (o) { return hit(r, o); });
    };
    cand = cand.filter(free);
    while (leaves.length < 12 && cand.length) {
      var best = 0, bd = -1;
      cand.forEach(function (c, k) { var d = leaves.length ? Math.min.apply(null, leaves.map(function (l) { return Math.hypot(l.x - c.x, l.y - c.y); })) : 1e9; if (d > bd) { bd = d; best = k; } });
      var c0 = cand.splice(best, 1)[0];
      if (leaves.length && bd < ls * 0.8) break;
      var k = 0.8 + 0.45 * ((leaves.length * 37) % 10) / 9, lz = ls * k;
      leaves.push({ x: c0.x - lz / 2, y: c0.y - lz / 2, w: lz, h: lz, rot: (leaves.length * 47) % 60 - 30 });
    }
    // the rainbow wind: one ribbon across the trunk from one side of the crown to the other (the picture's ribbon is its middle band), behind the gems
    var ww = img.w * 0.98, wh = ww / 2, wy = heart.y - img.h * 0.06 - wh * 0.51;
    var wind = { x: img.x + (img.w - ww) / 2, y: wy, w: ww, h: wh };
    var seed = clamp(img.w * 0.075, 30, 64);
    // the seed starts in the hands of 霧絨 (upper middle of her figure), clear of her face
    var from = { x: mist.x + mist.w * 0.35, y: mist.y + mist.h * 0.58 };
    var bs = W >= 1200 ? 72 : 56, bigB = clamp(Math.min(img.w * 0.42, img.h * 0.4), 120, 260), smallB = clamp(img.w * 0.14, 56, 96);
    var badge = { big: { x: W / 2 - bigB / 2, y: img.y + img.h * 0.30 - bigB / 2 + bigB * 0.35, w: bigB, h: bigB }, small: { x: img.x + img.w - smallB - 8, y: img.y + 8 + bs + 8, w: smallB, h: smallB } };
    // the two buttons (say the ending again from its start, skip the whole ending) at the top right corner of the screen, 56 px (72 px on a window 1200 wide or more)
    var skip = { x: W - 12 - bs, y: 8, w: bs, h: bs }, replay = { x: skip.x - 10 - bs, y: 8, w: bs, h: bs };
    return { W: W, H: H, kind: kind, img: img, slots: b.slots, board: board, boardBelow: kind === 'port', gem: b.gem, heart: heart, mayor: mayor, butter: butter, mist: mist, crowd: crowd, wind: wind, leaves: leaves, leaf: ls, seed: { size: seed, from: from }, badge: badge, ring: ring, skip: skip, replay: replay };
  }

  return { plan: plan, HEART: HEART };
});
