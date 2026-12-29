/* Chapter 6, level 1 (佈置舞台): who can see 波波. The one place that judges the stage, from the positions on it; the list of right arrangements the round
   accepts (answer type any-of) is made here, and the page draws the same positions (sea-stage.js), so the list and the picture cannot disagree.
   The stage, in rows from the top: the back row (three cells), 波波 (one of three columns), the front row (three cells), the frogs (one of three columns each).
   A frog looks along a straight line to 波波. At the height of the front row that line is half way between the frog and 波波; the front cell it passes through
   is the one in that column (half way between two columns: the one nearer 波波). A tall thing in that cell hides 波波 from that frog. The back row never hides him.
   Classic script: window.LE.seaView and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.seaView = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var COLS = 3;
  var BACK = ['b1', 'b2', 'b3'], FRONT = ['f1', 'f2', 'f3'], CELLS = BACK.concat(FRONT);
  var TALL = ['tree', 'flag', 'lamp', 'speaker'], SHORT = ['flower', 'shell'];
  // heights of the rows on the stage (the picture draws them at these heights; the line is computed from them, never from the answer)
  var Y = { back: 0, bobo: 1, front: 2, frog: 3 };

  function isTall(kind) { return TALL.indexOf(kind) !== -1; }
  // the column of the front row that the line from a frog (column cf) to 波波 (column cb) passes through
  function crossingColumn(cf, cb) {
    var t = (Y.frog - Y.front) / (Y.frog - Y.bobo);   // how far along from the frog to 波波 the line is at the front row
    var x = cf + (cb - cf) * t;
    var f = Math.floor(x), frac = x - f;
    if (Math.abs(frac - 0.5) < 1e-9) return cb > x ? f + 1 : f;   // between two cells: the one nearer 波波
    return Math.round(x);
  }
  function blockedColumns(frogs, cb) { return frogs.map(function (cf) { return crossingColumn(cf, cb); }); }

  // arr: { b1: kind|null, ..., f3: kind|null } (the speaker is a kind like the others). verdict: per frog, can it see, and which front cell stops the line
  function verdict(arr, frogs, cb) {
    return frogs.map(function (cf) {
      var col = crossingColumn(cf, cb), cell = FRONT[col], kind = arr[cell] || null;
      return { frog: cf, cell: cell, column: col, seen: !(kind && isTall(kind)), blockedBy: kind && isTall(kind) ? cell : null };
    });
  }
  function allSeen(arr, frogs, cb) { return verdict(arr, frogs, cb).every(function (v) { return v.seen; }); }

  // q: { frogs:[col...], bobo: col, movable:[kind...], fixed:{ cellId: kind } }
  function freeCells(q) { return CELLS.filter(function (c) { return !(q.fixed && Object.prototype.hasOwnProperty.call(q.fixed, c)); }); }
  function* placements(q) {   // every way to put each movable thing in its own free cell (empty cells stay empty)
    var cells = freeCells(q), n = q.movable.length, used = {}, cur = [];
    function* go(i) {
      if (i === n) { yield cur.slice(); return; }
      for (var k = 0; k < cells.length; k++) {
        if (used[cells[k]]) continue;
        used[cells[k]] = true; cur.push(cells[k]);
        yield* go(i + 1);
        cur.pop(); used[cells[k]] = false;
      }
    }
    yield* go(0);
  }
  function arrangement(q, cellsOfMovable) {
    var arr = {}; CELLS.forEach(function (c) { arr[c] = null; });
    Object.keys(q.fixed || {}).forEach(function (c) { arr[c] = q.fixed[c]; });
    q.movable.forEach(function (kind, i) { arr[cellsOfMovable[i]] = kind; });
    return arr;
  }
  // every right arrangement, as the kind in each of the six cells (null = empty), no two the same
  function solutions(q) {
    var out = [], seen = {};
    for (var p of placements(q)) {
      var arr = arrangement(q, p);
      if (!allSeen(arr, q.frogs, q.bobo)) continue;
      var row = CELLS.map(function (c) { return arr[c]; }), key = row.join('|');
      if (!seen[key]) { seen[key] = true; out.push(row); }
    }
    return out;
  }
  // how likely a child who drops everything anywhere is right: right placements over all placements
  function randomSuccess(q) {
    var ok = 0, total = 0;
    for (var p of placements(q)) { total += 1; if (allSeen(arrangement(q, p), q.frogs, q.bobo)) ok += 1; }
    return { ok: ok, total: total, rate: total ? ok / total : 0 };
  }

  return { COLS: COLS, BACK: BACK, FRONT: FRONT, CELLS: CELLS, TALL: TALL, SHORT: SHORT, Y: Y, isTall: isTall, crossingColumn: crossingColumn, blockedColumns: blockedColumns,
    verdict: verdict, allSeen: allSeen, solutions: solutions, randomSuccess: randomSuccess, arrangement: arrangement, placements: placements };
});
