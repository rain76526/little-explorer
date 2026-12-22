/* Colour water sort: numbers that describe a level, worked out offline from the board and recorded in the catalog.
   Dead-end sampling rule (fixed, so the number can be reproduced): from the start board take 200 random walks of up to
   40 pours each, choosing every pour uniformly among the legal pours with a seeded generator (seed = the level seed
   mixed with the walk number). A walk stops when the board is solved or has no legal pour left. deadEndWalkRate = share
   of walks that ended with no legal pour and not solved ("a child who pours at random for 40 pours gets stuck").
   deadEndStateRate = share of all boards seen in the walks (start excluded) that are such stuck boards. A child who taps a
   wrong bottle is not counted: only boards with an empty legal-pour list are.
   difficultyScore uses only recorded fields, so it can be recomputed by anyone; it is not edited by hand.
   Classic script: window.LE.minigame.watersort.metrics and require() in node. */
(function (root, factory) {
  var api;
  if (typeof module === 'object' && module.exports) api = factory(require('./prng.js'), require('./engine.js'));
  else api = factory(root.LE.minigame.prng, root.LE.minigame.watersort.engine);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE.minigame.watersort.metrics = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (prng, engine) {
  'use strict';

  var WALKS = 200, STEPS = 40;

  function deadEndStats(board, capacity, seed) {
    var stuckWalks = 0, states = 0, stuckStates = 0;
    for (var w = 0; w < WALKS; w++) {
      var rng = prng.create((seed + Math.imul(w + 1, 0x9E3779B1)) >>> 0);
      var cur = engine.copyBoard(board);
      for (var s = 0; s < STEPS; s++) {
        if (engine.isSolved(cur)) break;
        var legal = engine.legalMoves(cur, capacity);
        if (legal.length === 0) { stuckWalks++; stuckStates++; states++; break; }
        cur = engine.applyMove(cur, legal[prng.int(rng, legal.length)]);
        states++;
        if (!engine.isSolved(cur) && engine.legalMoves(cur, capacity).length === 0) { stuckStates++; stuckWalks++; break; }
      }
    }
    return { walks: WALKS, steps: STEPS, deadEndWalkRate: round(stuckWalks / WALKS), deadEndStateRate: states ? round(stuckStates / states) : 0 };
  }
  function round(x) { return Math.round(x * 1000) / 1000; }

  // from recorded fields only
  function difficultyScore(f) {
    var moves = f.optimalMoves !== null && f.optimalMoves !== undefined ? f.optimalMoves : f.referenceMoves;
    var score = 10 * Math.log2(1 + moves) + 2 * f.colors + 1.5 * f.bottles + 20 * f.deadEndWalkRate + 4 * Math.log10(1 + f.statesExpanded);
    return Math.round(score * 10) / 10;
  }

  return { WALKS: WALKS, STEPS: STEPS, deadEndStats: deadEndStats, difficultyScore: difficultyScore };
});
