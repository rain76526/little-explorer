/* Where everything stands in the gem ceremony, for a screen of W x H px (pure; gems-ui.js only applies the numbers).
   Stage A (give, take): the chapter's own scene fills the screen; the villager stands on the left, the child on the right, the gem
   goes from his hands to hers; the words are in a box at the bottom. Stage B (take's second half, set): the wisdom-tree picture is
   shown whole (contain, never cropped, a blurred copy of it fills the rest), the six recesses are where the picture has them, and the
   mayor stands in the meadow beside the tree; the words are on the picture's own wooden board.
   Every figure is kept inside the screen and clear of the words, and a gem is always centred on its recess (the recess list is in
   percent of the picture, so it follows the picture when the screen changes shape).
   art: { villager: {w,h}, hero: {w,h}|null, mayor: {w,h}, tree: { land: {w,h}, port: {w,h} } }
   Classic script: window.LE.ceremonyLayout and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.ceremonyLayout = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // the dark inside of each recess, measured on the pictures: percent of the picture (x, y) and of its width (r); order = the six gems' order
  var SLOTS = {
    land: [{ x: 28.52, y: 60.89, r: 6.2 }, { x: 24.74, y: 38.13, r: 6.27 }, { x: 31.09, y: 15.72, r: 6.23 }, { x: 68.52, y: 15.72, r: 6.23 }, { x: 74.77, y: 38.18, r: 6.27 }, { x: 70.74, y: 61.04, r: 6.23 }],
    port: [{ x: 22.56, y: 50.52, r: 10.16 }, { x: 18.99, y: 33.14, r: 10.18 }, { x: 28.52, y: 15.85, r: 10.13 }, { x: 70.85, y: 15.82, r: 10.08 }, { x: 80.03, y: 33.14, r: 10.13 }, { x: 74.41, y: 50.52, r: 10.16 }]
  };
  // the wooden board painted at the bottom of each tree picture (words go inside it) and the meadow beside the tree where the mayor stands (fractions)
  var BOARD = { land: { x: 0.03, y: 0.845, w: 0.94, h: 0.125 }, port: { x: 0.04, y: 0.87, w: 0.92, h: 0.11 } };
  var MAYOR = { land: { h: 0.32, x: 0.012, bottom: 0.815 }, port: { h: 0.25, x: 0.02, bottom: 0.835 } };

  // The six gem pictures (icon.gem-*, 192 px squares) have a clear border and differ in shape. BODY = the opaque part's width and height as a
  // fraction of the square (alpha > 230, measured on the files; tests/browser/check-ceremony.js measures it again on the screen). The square is
  // chosen so that the gem you SEE is 80% of the recess's inner width, but never taller than the recess (98%): a tall gem is a little
  // narrower, every gem stays inside, and they look alike in size.
  var ORDER = ['math', 'cognition', 'language', 'social', 'nature', 'creative'];
  var BODY = { math: [0.682, 0.698], cognition: [0.672, 0.677], language: [0.589, 0.786], social: [0.714, 0.651], nature: [0.578, 0.812], creative: [0.75, 0.734] };
  function gemSquare(i, r) { var b = BODY[ORDER[i]]; return Math.min(1.6 * r / b[0], 1.96 * r / b[1]); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fit(W, H, iw, ih, mode) {
    var s = mode === 'cover' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
    var w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: (H - h) / 2, w: w, h: h };
  }
  // the size of the two buttons: 56 px on a phone, 72 px on a window 1200 px wide or more
  function btnSize(W) { return W >= 1200 ? 72 : 56; }
  function kindOf(W, H) { return H >= W ? 'port' : 'land'; }

  function stageA(W, H, art) {
    // the two buttons (say it all again, skip it all) stand at the right end of the band of the words; the words have the rest
    var bs = btnSize(W), gap = 10, reserve = 2 * bs + gap + 24, boxH = clamp(H * 0.22, 84, 150), box = { x: 8, y: H - boxH - 8, w: W - 16 - reserve, h: boxH };
    var floor = box.y - 8, top = 12, avail = floor - top;
    var va = art.villager.w / art.villager.h, ha = art.hero ? art.hero.w / art.hero.h : 0;
    var wide = W >= 1200 && H >= 520;   // a big window: the villager is half the height of the screen or more, and the two stand together in the middle
    var gem = clamp(Math.min(W * 0.16, H * 0.15), 40, wide ? 150 : 96);
    var vh = Math.min(avail, wide ? Math.max(360, H * 0.56) : 360);
    // both figures and the gem between them fit the width, and the child is a little smaller than the villager
    var need = function (h) { return h * va + (art.hero ? h * 0.9 * ha : 0) + gem * 1.2 + 24; };
    while (vh > 40 && need(vh) > W) vh -= 4;
    var hh = art.hero ? vh * 0.9 : 0;
    var v = { x: 12, y: floor - vh, w: vh * va, h: vh };
    var c = art.hero ? { x: W - 12 - hh * ha, y: floor - hh, w: hh * ha, h: hh } : null;
    if (wide && c) {   // the gem goes between them: the pair is in the middle of the window, not at the two edges
      var between = gem * 1.2 + 24, total = v.w + between + c.w, x0 = Math.max(12, (W - total) / 2);
      v.x = x0; c.x = x0 + v.w + between;
    }
    var hand = function (r, side) { return { x: side === 'r' ? r.x + r.w * 0.85 : r.x + r.w * 0.15, y: r.y + r.h * 0.5 }; };
    var from = hand(v, 'r'), to = c ? hand(c, 'l') : { x: W - 12 - gem, y: v.y + v.h * 0.5 };
    var up = { x: c ? c.x + c.w / 2 : to.x, y: Math.max(gem / 2 + 6, (c ? c.y : v.y) - gem * 0.2) };
    var by = box.y + (boxH - bs) / 2, skip = { x: W - 12 - bs, y: by, w: bs, h: bs }, replay = { x: skip.x - gap - bs, y: by, w: bs, h: bs };   // the band of the words, at its right end: the figures stand above it
    return { box: box, villager: v, hero: c, gem: gem, from: from, to: to, up: up, skip: skip, replay: replay };
  }

  function stageB(W, H, art) {
    var kind = kindOf(W, H), t = art.tree[kind];
    var img = fit(W, H, t.w, t.h, 'contain');
    var slots = SLOTS[kind].map(function (s) { return { x: img.x + img.w * s.x / 100, y: img.y + img.h * s.y / 100, r: img.w * s.r / 100 }; });
    var b = BOARD[kind], board = { x: img.x + img.w * b.x, y: img.y + img.h * b.y, w: img.w * b.w, h: img.h * b.h };
    var m = MAYOR[kind], mh = img.h * m.h, mw = mh * art.mayor.w / art.mayor.h;
    var mayor = { x: img.x + img.w * m.x, y: img.y + img.h * m.bottom - mh, w: mw, h: mh };
    // the two buttons above the right end of the board (the board holds the words; the tree's meadow is under them)
    var bs = btnSize(W), by = Math.max(4, board.y - bs - 6), skip = { x: W - 12 - bs, y: by, w: bs, h: bs }, replay = { x: skip.x - 10 - bs, y: by, w: bs, h: bs };
    return { kind: kind, img: img, slots: slots, board: board, mayor: mayor, skip: skip, replay: replay, gem: function (i) { return gemSquare(i, slots[i].r); } };
  }

  function plan(W, H, art) { return { W: W, H: H, a: stageA(W, H, art), b: stageB(W, H, art) }; }

  return { btnSize: btnSize, gemSquare: gemSquare, BODY: BODY, ORDER: ORDER, plan: plan, stageA: stageA, stageB: stageB, fit: fit, kindOf: kindOf, SLOTS: SLOTS, BOARD: BOARD, MAYOR: MAYOR };
});
