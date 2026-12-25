/* Where everything stands in the ending of the game, for a screen of W x H px (pure; finale-ui.js only applies the numbers). The wisdom tree is
   shown whole (contain, never cropped, a blurred copy fills the rest) with the six recesses where the picture has them (ceremony-layout.js).
   Three friends stand in the meadow: 栗栗 (mayor) at the left edge, 奶油 (butter) next to him a little smaller, 霧絨 (mist) at the right edge; none
   covers a recess, the heart of the tree, the ring or the words. The words are on the picture's own wooden board.
   art: { tree: { land: {w,h}, port: {w,h} }, mayor: {w,h}, butter: {w,h}, mist: {w,h}, badge: {w,h} }
   plan(W, H, art) -> { kind, img, slots, board, gem(i), heart: {x,y,r}, mayor, butter, mist, seed: {size, from}, badge: {big, small}, ring, skip }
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
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function plan(W, H, art) {
    var b = cl.stageB(W, H, { tree: art.tree, mayor: art.mayor });
    var kind = b.kind, img = b.img, m = MEADOW[kind], mh = img.h * m.h, bottom = img.y + img.h * m.bottom;
    var fig = function (a, h) { return { w: h * a.w / a.h, h: h }; };
    var mm = fig(art.mayor, mh), sm = fig(art.mist, mh * 0.95);
    var pad = Math.max(4, img.w * 0.012);
    var mayor = { x: img.x + pad, y: bottom - mm.h, w: mm.w, h: mm.h };
    var mist = { x: img.x + img.w - pad - sm.w, y: bottom - sm.h, w: sm.w, h: sm.h };
    var hr = HEART[kind], heart = { x: img.x + img.w * hr.x / 100, y: img.y + img.h * hr.y / 100, r: img.w * hr.r / 100 };
    var rd = clamp(img.w * 0.12, 56, 104);
    var ring = { x: img.x + img.w * 0.5 - rd / 2, y: img.y + img.h * 0.745 - rd / 2, w: rd, h: rd };
    // 奶油 stands in front of 栗栗's side, smaller (his face stays free), as far right as the recesses, the ring and 霧絨 allow
    var avoid = b.slots.map(function (c) { return { x: c.x - c.r, y: c.y - c.r, w: 2 * c.r, h: 2 * c.r }; }).concat([{ x: heart.x - heart.r, y: heart.y - heart.r, w: 2 * heart.r, h: 2 * heart.r }, ring, b.board, mist]);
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
    var seed = clamp(img.w * 0.075, 30, 64);
    // the seed starts in the hands of 霧絨 (upper middle of her figure), clear of her face
    var from = { x: mist.x + mist.w * 0.35, y: mist.y + mist.h * 0.58 };
    var bigB = clamp(Math.min(img.w * 0.42, img.h * 0.4), 120, 260), smallB = clamp(img.w * 0.14, 56, 96);
    var badge = { big: { x: W / 2 - bigB / 2, y: img.y + img.h * 0.30 - bigB / 2 + bigB * 0.35, w: bigB, h: bigB }, small: { x: img.x + img.w - smallB - 8, y: img.y + 8 + 56, w: smallB, h: smallB } };
    var skip = { x: W - 12 - 56, y: H - 12 - 56, w: 56, h: 56 };
    return { W: W, H: H, kind: kind, img: img, slots: b.slots, board: b.board, gem: b.gem, heart: heart, mayor: mayor, butter: butter, mist: mist, seed: { size: seed, from: from }, badge: badge, ring: ring, skip: skip };
  }

  return { plan: plan, HEART: HEART };
});
