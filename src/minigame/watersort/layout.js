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

  // ---------- the jar picture ----------
  // The bottle art is a wide jar (assets/minigame/watersort-bottle.png, 256 x 256). Measured on the picture, in picture units:
  // the glass body is 106 wide (x 75-181); the liquid can fill x 77-180 (103 wide) and y 96-222 (126 high) = 4 layers of 31.5;
  // the cell shown is 116 wide (body plus 5 each side) and 224 high (y 15-239, lid to base). The strap hangs 34 units outside the
  // cell on the right and is allowed to overlap the gap. One scale s (px per picture unit) sizes everything, so the picture is
  // never stretched.
  var JAR = { w: 116, h: 224, cellX: 70, cellY: 15, liquidX: 77, liquidY: 96, liquidW: 103, liquidH: 126, bodyW: 106, strapOut: 34 };
  var LAYER_PREFERRED = 20;   // 4 columns on a 375 px phone give about 20.9 px; the product owner chose this over 24 (3 columns, long scroll)

  // opts: { count, capacity (4), width, height, cols? (override), maxPerRow? (default 5), minLayer? (default 18) }
  // Chooses the most columns (so the fewest rows) that still give a layer of at least preferLayer (default 24), never more than
  // maxPerRow; if none does, the most columns that reach minLayer; if none, 2 columns and the reason 'layer-height' is reported.
  function planJar(opts) {
    var count = opts.count, capacity = opts.capacity || 4, width = opts.width, height = opts.height;
    if (!Number.isInteger(count) || count < 2 || count > MAX_COUNT) throw new Error('bottle count out of range: ' + count);
    var maxPer = opts.maxPerRow || MAX_PER_ROW, prefer = opts.preferLayer === undefined ? LAYER_PREFERRED : opts.preferLayer;
    var layerUnits = JAR.liquidH / capacity, fit = !!opts.fitHeight;
    // The strap hangs out to the right of every bottle; on the last bottle of a row it must still be on screen, so that much
    // room is kept at the right edge (more than the 16 px margin needs). It is worked out from the size it would have.
    function geom(cols) {
      var s0 = (width - 2 * EDGE - (cols - 1) * GAP) / cols / JAR.w;
      var reserve = Math.max(0, Math.ceil(JAR.strapOut * s0) - EDGE + 2);
      var slotW = Math.floor((width - 2 * EDGE - reserve - (cols - 1) * GAP) / cols);
      var s = Math.min(slotW / JAR.w, (opts.maxLayer || LAYER_MAX) / layerUnits);   // maxLayer: a big window lets the layers grow
      // fitHeight: the board must also be at most `height` tall (the middle of a scene, where the page cannot scroll the board)
      if (fit) {   // as tall as the height allows, but never under the minimum layer (then the board is taller than the height and the middle scrolls)
        var rws = Math.ceil(count / cols), sH = Math.max(0, (height - (rws + 1) * GAP) / rws) / JAR.h, sMin = (opts.minLayer || LAYER_MIN) / layerUnits;
        s = Math.min(s, Math.max(sH, sMin));
      }
      return { cols: cols, slotW: slotW, s: s, layerH: layerUnits * s, reserve: reserve };
    }
    var g = null;
    if (opts.cols) g = geom(opts.cols);
    if (!g && fit) {
      // fitHeight: the layout with the biggest layers that is at most 4 rows (ties: fewer rows); never below a 48 px touch width
      // or the minimum layer (the design minimums stay: when nothing fits, the usual choice below is made and the middle scrolls)
      var best = null;
      for (var cc = 2; cc <= maxPer; cc++) {
        if (Math.ceil(count / cc) > 4) continue;
        var cand = geom(cc);
        if (cand.slotW < HIT_MIN || cand.layerH < (opts.minLayer || LAYER_MIN) - 0.01) continue;
        var rc = Math.ceil(count / cc);
        cand.bh = rc * Math.ceil(JAR.h * cand.s) + (rc + 1) * GAP; cand.ok = cand.bh <= height + 0.5;
        var better = !best || (cand.ok && !best.ok) ||
          (cand.ok === best.ok && (cand.ok ? cand.layerH > best.layerH + 0.01 : cand.bh < best.bh - 0.5)) ||
          (cand.ok === best.ok && (cand.ok ? Math.abs(cand.layerH - best.layerH) <= 0.01 : Math.abs(cand.bh - best.bh) <= 0.5) && cc > best.cols);
        if (better) best = cand;
      }
      g = best; if (!g) fit = false;
    }
    if (!g) {
      // most columns (fewest rows) whose layer is still at least preferLayer; else most columns reaching the minimum layer; else 2
      var top = Math.min(maxPer, Math.max(2, Math.ceil(count / 2))), floor = opts.minLayer || LAYER_MIN, pick = null, c;
      for (c = top; c >= 2 && !pick; c--) { var t1 = geom(c); if (t1.layerH >= prefer) pick = t1; }
      for (c = top; c >= 2 && !pick; c--) { var t2 = geom(c); if (t2.layerH >= floor) pick = t2; }
      g = pick || geom(2);
    }
    var cols = g.cols, rows = Math.ceil(count / cols), s = g.s;
    var cellW = Math.floor(JAR.w * s), cellH = Math.ceil(JAR.h * s);
    var layerH = Math.round(layerUnits * s * 10) / 10;
    var reasons = [];
    if (g.slotW < HIT_MIN) reasons.push('touch-width');
    if (JAR.bodyW * s < BODY_MIN) reasons.push('body-width');
    if (JAR.liquidW * s < PATTERN_MIN) reasons.push('pattern-width');
    if (layerH < (opts.minLayer || LAYER_MIN)) reasons.push('layer-height');
    var boardH = rows * cellH + (rows - 1) * GAP + 2 * GAP;
    var cells = [], index = 0;
    for (var r = 0; r < rows; r++) {
      var inRow = Math.min(cols, count - index);
      var rowWidth = inRow * g.slotW + (inRow - 1) * GAP;
      var x0 = Math.floor((width - g.reserve - rowWidth) / 2);
      for (var k = 0; k < inRow; k++) {
        var cx = x0 + k * (g.slotW + GAP), cy = GAP + r * (cellH + GAP);
        // hit: the area a tap belongs to. It runs from this bottle to the start of the next one (the gap on its right is its
        // strap's), and down to the next row, so the boxes tile the board with no gap and no overlap; the strap's tip over the
        // next bottle's left margin belongs to the next bottle, because that is what is drawn on top there.
        cells.push({ index: index++, row: r, col: k, x: cx, y: cy, w: g.slotW, h: cellH,
          hit: { x: cx, y: cy, w: g.slotW + (k < inRow - 1 ? GAP : 0), h: cellH + (r < rows - 1 ? GAP : 0) } });
      }
    }
    return {
      count: count, capacity: capacity, rows: rows, cols: cols, slotW: g.slotW, scale: s, cellW: cellW, cellH: cellH, layerH: layerH,
      liquidW: Math.round(JAR.liquidW * s), bodyW: Math.round(JAR.bodyW * s), strapPx: Math.ceil(JAR.strapOut * s), reserve: g.reserve, boardH: boardH, cells: cells,
      scrolls: boardH > height, reasons: reasons, fits: reasons.length === 0 && boardH <= height
    };
  }

  return { plan: plan, planJar: planJar, JAR: JAR, rowsFor: rowsFor, LIMITS: { EDGE: EDGE, GAP: GAP, HIT_MIN: HIT_MIN, BODY_MIN: BODY_MIN, PATTERN_MIN: PATTERN_MIN, LAYER_MIN: LAYER_MIN, MAX_PER_ROW: MAX_PER_ROW, MAX_COUNT: MAX_COUNT } };
});
