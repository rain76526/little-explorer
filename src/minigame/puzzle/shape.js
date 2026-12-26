/* The look of a piece. One function decides it, so a piece with knobs (a jigsaw edge) can replace the cloth patch later without touching the
   rules, the layout or the screens: set LE.minigame.puzzleShape.use('<id>') or register a new shape with the same two functions.
   look(info) -> { radius (px), seam (a CSS box-shadow), clip (a CSS clip-path or '') }; info = { w, h, col, row, cols, rows, placed }.
   The first version, 'cloth': a rectangle with a small rounded corner and a white stitched seam, like patches of cloth.
   Classic script: window.LE.minigame.puzzleShape and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzleShape = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var shapes = {
    cloth: {
      look: function (i) {
        var r = Math.max(3, Math.round(Math.min(i.w, i.h) * 0.1));
        return { radius: r, seam: 'inset 0 0 0 2px #fff, inset 0 0 0 3px rgba(120,90,50,.35)', clip: '' };
      }
    }
  };
  var current = 'cloth';
  function register(id, shape) { if (shape && typeof shape.look === 'function') shapes[id] = shape; }
  function use(id) { if (shapes[id]) current = id; return current; }
  function look(info) { return shapes[current].look(info); }
  return { register: register, use: use, look: look, current: function () { return current; }, ids: function () { return Object.keys(shapes); } };
});
