/* The pictures that play over the wisdom tree in the ending (specs for fx-layer.js; pure, so they are tested in node): the grey wind that circles the
   tree at the start, the seed's flight into the heart, the rainbow wind that takes its place, the star leaves that grow, and the little stars and
   the glow that shimmer afterwards. `P` is the finale-layout plan; `have(id)` says whether a picture is in the manifest (a part whose picture is
   missing is skipped by fx-layer, nothing else changes). Everything stays under the gems, the faces, the words and the ring: the layers are
   below them (see gems.css). Picture ids are fx.<name>; the six colour bands of the rainbow wind will be fx.wind-<colour> when the artists have drawn them.
   Classic script: window.LE.finaleFx and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.finaleFx = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var BANDS = ['fx.wind-red', 'fx.wind-blue', 'fx.wind-yellow', 'fx.wind-pink', 'fx.wind-green', 'fx.wind-purple'];   // the six gem colours
  var GRAYS = ['fx.wind-gray-1', 'fx.wind-gray-2', 'fx.wind-gray-3'];
  var WIND = 'fx.rainbow-wind', LEAF = 'fx.star-leaf', SEED = 'fx.star-seed', SPARKLE = 'fx.star-1', HALO = 'fx.halo';

  function scaled(r, k, dy) { var w = r.w * k, h = r.h * k; return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2 + (dy || 0), w: w, h: h }; }

  // three grey strands, each its own size and speed, drifting to and fro behind the tree
  function grayWind(P, have) {
    have = have || function () { return false; };
    var own = GRAYS.filter(have);
    var u = P.img.w * 0.03, v = P.img.h;
    return [[1, -0.14, 3200, 0], [0.8, 0.0, 4300, 400], [0.62, 0.13, 5200, 900]].map(function (a, i) {
      var mine = own.length === 3;   // the three grey pictures when they are drawn, else the rainbow picture made grey
      return { id: mine ? own[i] : WIND, tag: 'gray', layer: 'back', rect: scaled(P.wind, a[0], v * a[1] * 0.5), from: { dx: -u, opacity: 0.38 }, to: { dx: u, opacity: 0.55 }, loop: 'alternate', duration: a[2], delay: a[3], filter: mine ? undefined : 'grayscale(1) brightness(1.1)', ease: 'ease-in-out' };
    });
  }
  // the seed from 霧絨's hands to the heart of the tree (over everything: it is small and quick)
  function seedFlight(P) {
    var s = P.seed.size, f = P.seed.from, h = P.heart;
    return [{ id: SEED, tag: 'seed', layer: 'top', rect: { x: f.x - s / 2, y: f.y - s / 2, w: s, h: s },
      path: [{ opacity: 1 }, { dx: (h.x - f.x) * 0.5, dy: (h.y - f.y) * 0.5 - s * 1.4, scale: 0.85, opacity: 1 }, { dx: h.x - f.x, dy: h.y - f.y, scale: 0.45, opacity: 1 }], duration: 1700, delay: 150, vanish: true }];
  }
  // the rainbow wind: each band (or, until they are drawn, the one wind picture) first passes behind the tree, then comes round in front of it and stays
  function rainbow(P, have) {
    var ids = [WIND], out = [], u = P.img.w;   // the ending keeps its one reviewed rainbow picture; the six colour ribbons are for other places (fx-presets wind-rainbow)
    ids.forEach(function (id, i) {
      var d = i * 380, dy = 0;
      out.push({ id: id, tag: 'rb-back', layer: 'back', rect: scaled(P.wind, 1, dy), path: [{ dx: -u * 0.14, opacity: 0 }, { dx: -u * 0.03, opacity: 0.6 }, { dx: u * 0.02, opacity: 0 }], duration: 2200, delay: d, vanish: true, ease: 'ease-in-out' });
      out.push({ id: id, tag: 'rb-front', layer: 'front', rect: scaled(P.wind, 1, dy), from: { dx: -u * 0.04, opacity: 0 }, to: { dx: 0, opacity: 0.85 }, duration: 1400, delay: d + 1000, ease: 'ease-out' });
    });
    return out;
  }
  // the star leaves, one after another, each a little different (the layout gave them their sizes and turns)
  function leaves(P, delay) {
    return P.leaves.map(function (l, i) {
      return { id: LEAF, tag: 'leaf', layer: 'front', cls: 'fx-glow', rect: { x: l.x, y: l.y, w: l.w, h: l.h }, from: { scale: 0.2, rot: l.rot, opacity: 0 }, to: { scale: 1, rot: l.rot, opacity: 1 }, delay: (delay || 0) + i * 110, duration: 520, ease: 'cubic-bezier(.3,1.6,.5,1)' };
    });
  }
  // little stars on some leaves and a glow at the heart (pictures that may not exist yet)
  function shimmer(P, delay) {
    var out = P.leaves.slice(0, 6).map(function (l, i) {
      var s = l.w * 0.7;
      return { id: SPARKLE, tag: 'sparkle', layer: 'front', rect: { x: l.x + l.w * 0.65, y: l.y - s * 0.2, w: s, h: s }, from: { scale: 0.5, opacity: 0.1 }, to: { scale: 1.1, opacity: 1 }, loop: 'alternate', delay: (delay || 0) + i * 230, duration: 900 + (i % 3) * 250 };
    });
    var g = Math.max(P.heart.r * 6, 80);
    out.push({ id: HALO, tag: 'halo', layer: 'back', rect: { x: P.heart.x - g / 2, y: P.heart.y - g / 2, w: g, h: g }, from: { scale: 0.92, opacity: 0.22 }, to: { scale: 1.08, opacity: 0.45 }, loop: 'alternate', duration: 1600, delay: delay || 0 });
    return out;
  }

  return { grayWind: grayWind, seedFlight: seedFlight, rainbow: rainbow, leaves: leaves, shimmer: shimmer, BANDS: BANDS, IDS: { WIND: WIND, LEAF: LEAF, SEED: SEED, SPARKLE: SPARKLE, HALO: HALO } };
});
