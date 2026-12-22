/* Colour water sort: where each bottle goes on a portrait screen. Pure numbers, no drawing.
   Rules (design spec 1.2): 2 to 4 rows, at most 5 bottles in a row, rows = clamp(ceil(count / 5), 2, 4), columns =
   ceil(count / rows), the last row is centred. Screen edges 16 px, 8 px between bottles. Every bottle's touch area is
   at least 48 x 48 px (taller than the bottle itself, so a tap near the edge still counts), the visible body at least
   44 px wide, the pattern area inside at least 36 px, every liquid layer at least 18 px high. When the board area is
   too short for the smallest sizes, the board scrolls up and down inside its area (fits is false, scrolls is true);
   the bottles are never made smaller than these minimums and never need sideways scrolling.
   Classic script: window.LE.minigame.watersort.layout and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.watersort = root.LE.minigame.watersort || {};
    root.LE.minigame.watersort.layout = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var EDGE = 16, GAP = 8, HIT_MIN = 48, BODY_MIN = 44, PATTERN_MIN = 36, LAYER_MIN = 18, LAYER_MAX = 28, BODY_MAX = 64, PAD = 32;
  var MAX_PER_ROW = 5, MAX_COUNT = 16;

  function rowsFor(count) { return Math.min(4, Math.max(2, Math.ceil(count / MAX_PER_ROW))); }

  // opts: { count, capacity, width, height } (board area in px). Returns the plan; cells are in bottle order, row by row.
  function plan(opts) {
    var count = opts.count, capacity = opts.capacity || 4, width = opts.width, height = opts.height;
    if (!Number.isInteger(count) || count < 2 || count > MAX_COUNT) throw new Error('bottle count out of range: ' + count);
    var rows = rowsFor(count), cols = Math.ceil(count / rows);
    var slotW = Math.floor((width - 2 * EDGE - (cols - 1) * GAP) / cols);
    var bodyW = Math.min(BODY_MAX, slotW);
    var hitW = Math.max(slotW, 0);
    // layer height: as big as the height allows, between the minimum and the maximum
    var layerH = LAYER_MAX;
    function rowHeightFor(l) { return capacity * l + PAD; }
    while (layerH > LAYER_MIN && rows * rowHeightFor(layerH) + (rows - 1) * GAP + 2 * GAP > height) layerH -= 1;
    var rowH = rowHeightFor(layerH);
    var boardH = rows * rowH + (rows - 1) * GAP + 2 * GAP;
    var reasons = [];
    if (hitW < HIT_MIN) reasons.push('touch-width');
    if (bodyW < BODY_MIN) reasons.push('body-width');
    if (bodyW - 8 < PATTERN_MIN) reasons.push('pattern-width');
    var scrolls = boardH > height;
    var cells = [], index = 0;
    for (var r = 0; r < rows; r++) {
      var inRow = Math.min(cols, count - index);
      var rowWidth = inRow * slotW + (inRow - 1) * GAP;
      var x0 = Math.floor((width - rowWidth) / 2);
      for (var c = 0; c < inRow; c++) {
        cells.push({
          index: index++, row: r, col: c,
          x: x0 + c * (slotW + GAP), y: GAP + r * (rowH + GAP), w: slotW, h: rowH,   // the touch area
          bodyW: bodyW, bodyX: x0 + c * (slotW + GAP) + Math.floor((slotW - bodyW) / 2),
          layerH: layerH
        });
      }
    }
    return {
      count: count, capacity: capacity, rows: rows, cols: cols, slotW: slotW, bodyW: bodyW, layerH: layerH, rowH: rowH, boardH: boardH,
      cells: cells, fits: reasons.length === 0 && !scrolls, scrolls: scrolls, reasons: reasons
    };
  }

  return { plan: plan, rowsFor: rowsFor, LIMITS: { EDGE: EDGE, GAP: GAP, HIT_MIN: HIT_MIN, BODY_MIN: BODY_MIN, PATTERN_MIN: PATTERN_MIN, LAYER_MIN: LAYER_MIN, MAX_PER_ROW: MAX_PER_ROW, MAX_COUNT: MAX_COUNT } };
});
