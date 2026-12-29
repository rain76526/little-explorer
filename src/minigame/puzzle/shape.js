/* The look of a piece. One function decides it, so a piece with knobs (a jigsaw edge) can replace the cloth patch later without touching the
   rules, the layout or the screens: set LE.minigame.puzzleShape.use('<id>') or register a new shape with the same two functions.
   look(info) -> { radius (px), seam (a CSS box-shadow), clip (a CSS clip-path or ''), pad, path }; info = { w, h, col, row, cols, rows, placed, edges }.
   The default, 'jigsaw': the outline of a real jigsaw piece (tabs and blanks, see outline()). The first version, 'cloth': a rectangle with a small rounded corner and a white stitched seam, like patches of cloth.
   Classic script: window.LE.minigame.puzzleShape and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzleShape = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // ---- the jigsaw outline ----
  // A piece's box is its cell plus `pad` on every side (a tab can stand out on any side); the cell ("core") starts at (pad, pad). edges = {t,r,b,l}: 0 a flat side,
  // +1 a tab (a knob that stands out), -1 a blank (the same knob cut into the piece). The tab is a classic round knob in the middle of the side:
  // depth d = .20 of the smaller side, neck .16 and head .26 of it. A tab and the blank of its neighbour are one curve, so two neighbours tile with no gap.
  var DEPTH = 0.2, NECK = 0.08, HEAD = 0.13;
  function f2(v) { return String(Math.round(v * 100) / 100); }
  function outline(w, h, edges) {
    var e = edges || {}, m = Math.min(w, h), d = DEPTH * m, a = NECK * m, r = HEAD * m, pad = Math.ceil(d) + 1;
    // a side: origin o, direction t (a unit vector along it), outward normal n, length len, kind k (0 flat, 1 tab, -1 blank); `P(u, v)` = a point u along, v outward
    function side(o, t, n, len, k) {
      function P(u, v) { return f2(o[0] + t[0] * u + n[0] * v) + ' ' + f2(o[1] + t[1] * u + n[1] * v); }
      if (!k) return 'L' + P(len, 0);
      var c = len / 2, q = k * d;   // (a blank is a tab with the outward distance turned round)
      return 'L' + P(c - a, 0) +
        'C' + P(c - a, q * 0.4) + ' ' + P(c - r, q * 0.45) + ' ' + P(c - r, q * 0.7) +
        'C' + P(c - r, q) + ' ' + P(c - r * 0.5, q) + ' ' + P(c, q) +
        'C' + P(c + r * 0.5, q) + ' ' + P(c + r, q) + ' ' + P(c + r, q * 0.7) +
        'C' + P(c + r, q * 0.45) + ' ' + P(c + a, q * 0.4) + ' ' + P(c + a, 0) +
        'L' + P(len, 0);
    }
    var x0 = pad, y0 = pad, x1 = pad + w, y1 = pad + h;
    // the four sides one by one (each a path of its own, so a border shared by two places can be drawn once): `from` is where the side starts
    var sides = {
      t: { from: [x0, y0], seg: side([x0, y0], [1, 0], [0, -1], w, e.t || 0) },
      r: { from: [x1, y0], seg: side([x1, y0], [0, 1], [1, 0], h, e.r || 0) },
      b: { from: [x1, y1], seg: side([x1, y1], [-1, 0], [0, 1], w, e.b || 0) },
      l: { from: [x0, y1], seg: side([x0, y1], [0, -1], [-1, 0], h, e.l || 0) }
    };
    var dd = 'M' + f2(x0) + ' ' + f2(y0) + sides.t.seg + sides.r.seg + sides.b.seg + sides.l.seg + 'Z';
    ['t', 'r', 'b', 'l'].forEach(function (k) { sides[k] = 'M' + f2(sides[k].from[0]) + ' ' + f2(sides[k].from[1]) + sides[k].seg; });
    return { d: dd, pad: pad, w: w + 2 * pad, h: h + 2 * pad, sides: sides };
  }
  var shapes = {
    jigsaw: {
      look: function (i) {
        var o = outline(i.w, i.h, i.edges);
        return { radius: 0, seam: '', clip: 'path("' + o.d + '")', pad: o.pad, path: o.d, sides: o.sides };
      }
    },
    cloth: {
      look: function (i) {
        var r = Math.max(3, Math.round(Math.min(i.w, i.h) * 0.1));
        return { radius: r, seam: 'inset 0 0 0 2px #fff, inset 0 0 0 3px rgba(120,90,50,.35)', clip: '' };
      }
    }
  };
  var current = 'jigsaw';
  function register(id, shape) { if (shape && typeof shape.look === 'function') shapes[id] = shape; }
  function use(id) { if (shapes[id]) current = id; return current; }
  function look(info) { return shapes[current].look(info); }
  return { outline: outline, register: register, use: use, look: look, current: function () { return current; }, ids: function () { return Object.keys(shapes); } };
});
