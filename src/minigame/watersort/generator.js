/* Colour water sort level generator. A level is made from a seed.
   It starts from the finished board (each colour in its own bottle, the other bottles empty, bottle places mixed by the
   seed) and takes reverse steps: put the top layers of one bottle back onto another. A reverse step is accepted only when
   the ordinary pour (engine.js) from the second bottle to the first undoes it exactly, so every step is a real move of the
   game and the recorded trace played forward from the finished level's start reaches the finished board. Steps that undo
   the previous one, repeat a board, or do not mix colours more (no increase in colour runs) are refused. If the steps run
   out, the next reproducible branch of the seed is tried. The generator proves nothing about solving; solver.js and the
   replay of the trace do. Classic script: window.LE.minigame.watersort.generator and require() in node. */
(function (root, factory) {
  var api;
  if (typeof module === 'object' && module.exports) api = factory(require('./prng.js'), require('./engine.js'), require('./solver.js'));
  else api = factory(root.LE.minigame.prng, root.LE.minigame.watersort.engine, root.LE.minigame.watersort.solver);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE.minigame.watersort.generator = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (prng, engine, solver) {
  'use strict';

  function runsOfBoard(bottles) {
    var r = 0;
    bottles.forEach(function (b) { for (var i = 0; i < b.length; i++) if (i === 0 || b[i] !== b[i - 1]) r += 1; });
    return r;
  }
  function sameBoard(a, b) { return !!a && !!b && engine.boardKey(a) === engine.boardKey(b); }
  function boardText(bottles) { return solver.toStrings(bottles).join('|'); }
  function parseBoard(text) { return solver.fromStrings(text.split('|')); }

  // the finished board with the bottles in a seeded order
  function finishedBoard(rng, colorCount, bottleCount, capacity) {
    var bottles = [];
    for (var c = 0; c < colorCount; c++) { var b = []; for (var k = 0; k < capacity; k++) b.push(c); bottles.push(b); }
    for (var e = colorCount; e < bottleCount; e++) bottles.push([]);
    return prng.shuffled(rng, bottles);
  }

  // the board after `move.amount` one-layer pours from move.from to move.to on the real engine; null when one is not legal
  function pourBack(board, capacity, move) {
    var cur = board;
    for (var k = 0; k < move.amount; k++) {
      var mv = engine.findMove(cur, capacity, move.from, move.to);
      if (!mv) return null;
      cur = engine.applyMove(cur, mv);
    }
    return cur;
  }

  // one try with one seed. Returns { board, trace } or null when the steps ran out.
  // trace: the pours, in play order, that lead from `board` back to the finished board.
  function attempt(seed, p) {
    var rng = prng.create(seed);
    var state = finishedBoard(rng, p.colorCount, p.bottleCount, p.capacity);
    var seen = {};
    seen[solver.key(solver.toStrings(state))] = true;
    var undo = [];
    for (var step = 0; step < p.scrambleSteps; step++) {
      var cands = [];
      var runsNow = runsOfBoard(state);
      for (var b = 0; b < state.length; b++) {
        if (state[b].length === 0) continue;
        var run = engine.topRun(state[b]);
        for (var a = 0; a < state.length; a++) {
          if (a === b || state[a].length >= p.capacity) continue;
          for (var amt = 1; amt <= run && state[a].length + amt <= p.capacity; amt++) {
            if (state[a].length === 0 && amt === state[b].length) continue;   // a whole bottle onto an empty one only swaps places
            var s2 = engine.copyBoard(state);
            for (var k = 0; k < amt; k++) s2[a].push(s2[b].pop());
            // amt real one-layer pours from a to b must undo this exactly (the trace keeps them as one entry of `amt` layers)
            var back = { from: a, to: b, amount: amt };
            // Generator version 1 only kept scramble moves that the old whole-run pour undid in one go (its amount was the run on
            // top of a, or the room in b, whichever is smaller). The catalog boards come from that rule, so it stays here to
            // rebuild them exactly, even though the game now pours one layer at a time.
            if (Math.min(engine.topRun(s2[a]), p.capacity - s2[b].length) !== amt) continue;
            if (!sameBoard(pourBack(s2, p.capacity, back), state)) continue;
            if (runsOfBoard(s2) < runsNow + (p.minGain === undefined ? 1 : p.minGain)) continue;   // must mix at least this much more
            if (seen[solver.key(solver.toStrings(s2))]) continue;             // a board seen before (this also stops an undo)
            cands.push({ board: s2, back: back });
          }
        }
      }
      if (cands.length === 0) return null;
      var pick = cands[prng.int(rng, cands.length)];
      state = pick.board;
      seen[solver.key(solver.toStrings(state))] = true;
      undo.push(pick.back);
    }
    return { board: state, trace: undo.reverse() };
  }

  // p: { colorCount, bottleCount, capacity, scrambleSteps }. Tries seed, then the next reproducible branches.
  function generate(seed, p, maxBranches) {
    var limit = maxBranches || 40;
    for (var branch = 0; branch < limit; branch++) {
      var s = (seed + Math.imul(branch, 0x9E3779B1)) >>> 0;
      var r = attempt(s, p);
      if (r) return { board: r.board, trace: r.trace, seed: seed, branch: branch, text: boardText(r.board), hash: prng.fnv1a(boardText(r.board)) };
    }
    return null;
  }
  // A seeded random deal: all layers shuffled into the first colorCount bottles, the rest empty. It has no trace; whether it can
  // be solved, and in how many pours, is decided only by the solver. A deal where some bottle is already finished is skipped
  // (the next reproducible branch of the seed is used) so no level starts partly done.
  function randomDeal(seed, p, maxBranches) {
    var limit = maxBranches || 40;
    for (var branch = 0; branch < limit; branch++) {
      var s = (seed + Math.imul(branch, 0x9E3779B1)) >>> 0;
      var rng = prng.create(s), layers = [];
      for (var c = 0; c < p.colorCount; c++) for (var k = 0; k < p.capacity; k++) layers.push(c);
      layers = prng.shuffled(rng, layers);
      var board = [], at = 0, i;
      for (i = 0; i < p.bottleCount; i++) board.push([]);
      for (i = 0; i < p.colorCount; i++) for (k = 0; k < p.capacity; k++) board[i].push(layers[at++]);
      board = prng.shuffled(rng, board);
      var finished = board.some(function (b) { return b.length === p.capacity && b.every(function (x) { return x === b[0]; }); });
      if (finished) continue;
      return { board: board, trace: null, seed: seed, branch: branch, text: boardText(board), hash: prng.fnv1a(boardText(board)) };
    }
    return null;
  }
  // Play the trace forward on the board with the real engine; true when every pour is legal and the end is solved.
  // A trace entry {from, to, amount} stands for `amount` one-layer pours (the scramble moves runs of layers).
  function replayTrace(board, capacity, trace) {
    var cur = engine.copyBoard(board);
    for (var i = 0; i < trace.length; i++) {
      cur = pourBack(cur, capacity, trace[i]);    // an entry of n layers is n one-layer pours
      if (!cur) return false;
    }
    return engine.isSolved(cur);
  }

  return { generate: generate, randomDeal: randomDeal, attempt: attempt, replayTrace: replayTrace, boardText: boardText, parseBoard: parseBoard, runsOfBoard: runsOfBoard };
});
