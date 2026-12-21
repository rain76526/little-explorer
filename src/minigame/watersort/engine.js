/* Colour water sort: the rules of the game as plain functions, no screen, no storage, no sound.
   A board is an array of bottles; a bottle is an array of colour numbers, bottom first, so the last item is the top.
   legalMoves() is the single source of the pouring rule: the game, the dead-end check, the solver and the level
   generator all use it, so a move the solver counts is a move a child can make.
   Pouring: from a bottle that has water, onto a different bottle that is empty or has the same colour on top and has
   room; the amount is the run of same-colour layers on top of the source, or the room in the target, whichever is
   smaller (a partial pour is allowed). A level is solved when every colour sits together in one bottle.
   Classic script: window.LE.minigame.watersort.engine and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.watersort = root.LE.minigame.watersort || {};
    root.LE.minigame.watersort.engine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function copyBoard(bottles) { return bottles.map(function (b) { return b.slice(); }); }
  function topRun(bottle) {
    var n = bottle.length;
    if (n === 0) return 0;
    var c = bottle[n - 1], k = 1;
    while (k < n && bottle[n - 1 - k] === c) k += 1;
    return k;
  }

  // every legal move of a board: [{from, to, amount}]
  function legalMoves(bottles, capacity) {
    var out = [];
    for (var i = 0; i < bottles.length; i++) {
      var src = bottles[i];
      if (src.length === 0) continue;
      var c = src[src.length - 1], run = topRun(src);
      for (var j = 0; j < bottles.length; j++) {
        if (i === j) continue;
        var dst = bottles[j];
        var room = capacity - dst.length;
        if (room <= 0) continue;
        if (dst.length > 0 && dst[dst.length - 1] !== c) continue;
        out.push({ from: i, to: j, amount: Math.min(run, room) });
      }
    }
    return out;
  }
  function findMove(bottles, capacity, from, to) {
    var all = legalMoves(bottles, capacity);
    for (var i = 0; i < all.length; i++) if (all[i].from === from && all[i].to === to) return all[i];
    return null;
  }
  // a new board with the move done (the move must be legal; this does not check)
  function applyMove(bottles, move) {
    var next = copyBoard(bottles);
    var src = next[move.from], dst = next[move.to];
    var c = src[src.length - 1];
    for (var k = 0; k < move.amount; k++) { src.pop(); dst.push(c); }
    return next;
  }
  // Solved: every non-empty bottle holds one colour, and no colour is in two bottles.
  function isSolved(bottles) {
    var seen = {};
    for (var i = 0; i < bottles.length; i++) {
      var b = bottles[i];
      if (b.length === 0) continue;
      for (var k = 1; k < b.length; k++) if (b[k] !== b[0]) return false;
      if (seen[b[0]]) return false;
      seen[b[0]] = true;
    }
    return true;
  }
  function boardKey(bottles) { return bottles.map(function (b) { return b.join(','); }).join('|'); }

  // ---------- the state of one play, as an immutable value ----------
  // level: { levelId, seed, capacity, bottles }
  function start(level) {
    return finish({
      gameId: 'watersort', levelId: level.levelId, seed: level.seed, capacity: level.capacity,
      initial: copyBoard(level.bottles), bottles: copyBoard(level.bottles),
      selected: null, moves: 0, history: [], status: 'playing', event: null
    });
  }
  function finish(state) {
    state.status = isSolved(state.bottles) ? 'complete' : (legalMoves(state.bottles, state.capacity).length === 0 ? 'dead-end' : 'playing');
    return state;
  }
  function withEvent(state, event, patch) {
    var s = Object.assign({}, state, patch || {});
    s.event = event;
    return s;
  }

  // action: {type:'select-source'|'select-target', bottle} | {type:'undo'} | {type:'restart'}
  function dispatch(state, action) {
    var a = action || {};
    if (a.type === 'restart') {
      return finish({
        gameId: state.gameId, levelId: state.levelId, seed: state.seed, capacity: state.capacity, initial: copyBoard(state.initial),
        bottles: copyBoard(state.initial), selected: null, moves: 0, history: [], status: 'playing', event: { type: 'restarted' }
      });
    }
    if (state.status === 'complete') return withEvent(state, { type: 'ignored' });
    if (a.type === 'undo') {
      if (state.history.length === 0) return withEvent(state, { type: 'nothing-to-undo' }, { selected: null });
      var hist = state.history.slice();
      var back = hist.pop();
      return finish(withEvent(state, { type: 'undone' }, { bottles: copyBoard(back), history: hist, moves: state.moves - 1, selected: null }));
    }
    var n = state.bottles.length;
    var i = a.bottle;
    if ((a.type !== 'select-source' && a.type !== 'select-target') || !Number.isInteger(i) || i < 0 || i >= n) return withEvent(state, { type: 'ignored' });
    if (a.type === 'select-source') {
      if (state.bottles[i].length === 0) return withEvent(state, { type: 'empty-source', bottle: i }, { selected: null });
      if (state.selected === i) return withEvent(state, { type: 'deselected', bottle: i }, { selected: null });
      return withEvent(state, { type: 'selected', bottle: i }, { selected: i });
    }
    // select-target
    if (state.selected === null) return withEvent(state, { type: 'need-source' });
    if (state.selected === i) return withEvent(state, { type: 'deselected', bottle: i }, { selected: null });
    var mv = findMove(state.bottles, state.capacity, state.selected, i);
    if (!mv) return withEvent(state, { type: 'invalid-target', from: state.selected, to: i });
    var hist2 = state.history.concat([copyBoard(state.bottles)]);
    return finish(withEvent(state, { type: 'poured', from: mv.from, to: mv.to, amount: mv.amount }, { bottles: applyMove(state.bottles, mv), history: hist2, moves: state.moves + 1, selected: null }));
  }
  // one tap on a bottle: the source when nothing is picked up, otherwise the target
  function tap(state, bottle) {
    return dispatch(state, { type: state.selected === null ? 'select-source' : 'select-target', bottle: bottle });
  }

  return {
    copyBoard: copyBoard, topRun: topRun, legalMoves: legalMoves, findMove: findMove, applyMove: applyMove,
    isSolved: isSolved, boardKey: boardKey, start: start, dispatch: dispatch, tap: tap
  };
});
