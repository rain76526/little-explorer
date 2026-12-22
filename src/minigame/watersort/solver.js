/* Colour water sort solver: finds the fewest pours (breadth first or A*), or a reference solution, using exactly the
   pouring rule of engine.js. Used offline to prove a level can be solved and to find its best move count, and in tests.
   Bottles are handled as strings here (one letter per layer, bottom first) because that is much faster; a board is
   turned into letters by toStrings(). Two boards that differ only in the order of their bottles are the same state, so
   the key of a state sorts the bottles.
   One pour moves one layer (the rule of engine.js), so every move changes one layer only.
   Heuristic of A*: h = max(h1, h2). h1 = (number of colour runs on the board) - (number of colours): one pour removes at
   most one run, and a solved board has exactly one run per colour. h2 = the number of layers that have a different colour
   somewhere below them in their bottle: such a layer must be poured out at least once before its bottle can end up one
   colour, and one pour moves one layer, so at most one counted layer is settled per pour. Each of h1, h2 never overestimates
   and drops by at most 1 per pour, so their maximum is admissible and consistent: the first time A* takes a solved board
   off its list the path is shortest.
   Limits (states and milliseconds) always apply; a search that hits one reports 'cap' or 'timeout', never a guess.
   Classic script: window.LE.minigame.watersort.solver and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.watersort = root.LE.minigame.watersort || {};
    root.LE.minigame.watersort.solver = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var A = 97; // 'a'
  function toStrings(bottles) { return bottles.map(function (b) { return b.map(function (c) { return String.fromCharCode(A + c); }).join(''); }); }
  function fromStrings(bs) { return bs.map(function (s) { var o = []; for (var i = 0; i < s.length; i++) o.push(s.charCodeAt(i) - A); return o; }); }
  function key(bs) { return bs.slice().sort().join('|'); }
  function canon(bs) { return bs.slice().sort(); }
  function runOf(s) {
    var n = s.length;
    if (n === 0) return 0;
    var c = s.charCodeAt(n - 1), k = 1;
    while (k < n && s.charCodeAt(n - 1 - k) === c) k += 1;
    return k;
  }
  function runsIn(s) {
    var r = 0;
    for (var i = 0; i < s.length; i++) if (i === 0 || s.charCodeAt(i) !== s.charCodeAt(i - 1)) r += 1;
    return r;
  }
  function solvedStrings(bs) {
    var seen = {};
    for (var i = 0; i < bs.length; i++) {
      var s = bs[i];
      if (s.length === 0) continue;
      var c = s.charCodeAt(0);
      if (seen[c]) return false;
      seen[c] = true;
      for (var k = 1; k < s.length; k++) if (s.charCodeAt(k) !== c) return false;
    }
    return true;
  }
  function colourCount(bs) {
    var seen = {}, n = 0;
    for (var i = 0; i < bs.length; i++) for (var k = 0; k < bs[i].length; k++) { var c = bs[i].charCodeAt(k); if (!seen[c]) { seen[c] = true; n += 1; } }
    return n;
  }
  function heuristic(bs, colours) {
    var runs = 0, buried = 0;
    for (var i = 0; i < bs.length; i++) {
      var s = bs[i];
      runs += runsIn(s);
      var k = 1;
      while (k < s.length && s.charCodeAt(k) === s.charCodeAt(0)) k += 1;
      if (s.length > 0) buried += s.length - k;
    }
    var h1 = runs - colours;
    return h1 > buried ? h1 : buried;
  }
  // Pours of a board of strings: one layer per pour. Pouring the only layer of a bottle into an empty bottle only swaps two
  // bottles (the same state), so the search leaves it out; the game itself still allows it.
  function successors(bs, cap) {
    var out = [];
    for (var i = 0; i < bs.length; i++) {
      var src = bs[i];
      if (src.length === 0) continue;
      var top = src.charCodeAt(src.length - 1);
      for (var j = 0; j < bs.length; j++) {
        if (i === j) continue;
        var dst = bs[j];
        var room = cap - dst.length;
        if (room <= 0) continue;
        if (dst.length > 0 && dst.charCodeAt(dst.length - 1) !== top) continue;
        if (dst.length === 0 && src.length === 1) continue;
        var next = bs.slice();
        next[i] = src.slice(0, src.length - 1);
        next[j] = dst + src.charAt(src.length - 1);
        out.push(next);
      }
    }
    return out;
  }

  // Turn the chain of states found by a search into pours on the REAL board (with its own bottle order), by replaying.
  function traceOnBoard(bottles, capacity, stateKeys, engine) {
    var board = engine.copyBoard(bottles);
    var moves = [];
    for (var s = 1; s < stateKeys.length; s++) {
      var want = stateKeys[s], found = null;
      var legal = engine.legalMoves(board, capacity);
      for (var m = 0; m < legal.length && !found; m++) {
        var after = engine.applyMove(board, legal[m]);
        if (key(toStrings(after)) === want) found = { mv: legal[m], after: after };
      }
      if (!found) return null;
      moves.push(found.mv);
      board = found.after;
    }
    return moves;
  }

  var DEFAULTS = { maxStates: 3000000, maxMs: 60000 };
  function limits(o) { o = o || {}; return { maxStates: o.maxStates || DEFAULTS.maxStates, maxMs: o.maxMs || DEFAULTS.maxMs }; }

  // Breadth first search: the exact fewest pours. status: 'optimal' | 'unsolvable' | 'cap' | 'timeout'.
  function bfs(bottles, capacity, opts) {
    var lim = limits(opts), t0 = Date.now();
    var start = canon(toStrings(bottles));
    var k0 = start.join('|');
    if (solvedStrings(start)) return { status: 'optimal', moves: 0, keys: [k0], expanded: 0, ms: 0 };
    var parent = new Map();
    parent.set(k0, null);
    var frontier = [start], depth = 0, expanded = 0;
    while (frontier.length) {
      depth += 1;
      var nextFrontier = [];
      for (var f = 0; f < frontier.length; f++) {
        var succ = successors(frontier[f], capacity);
        var fk = frontier[f].join('|');
        expanded += 1;
        for (var s = 0; s < succ.length; s++) {
          var c = canon(succ[s]), ck = c.join('|');
          if (parent.has(ck)) continue;
          parent.set(ck, fk);
          if (solvedStrings(c)) return { status: 'optimal', moves: depth, keys: chain(parent, ck), expanded: expanded, ms: Date.now() - t0 };
          nextFrontier.push(c);
        }
        if (parent.size > lim.maxStates) return { status: 'cap', expanded: expanded, states: parent.size, ms: Date.now() - t0 };
        if ((expanded & 255) === 0 && Date.now() - t0 > lim.maxMs) return { status: 'timeout', expanded: expanded, states: parent.size, ms: Date.now() - t0 };
      }
      frontier = nextFrontier;
    }
    return { status: 'unsolvable', expanded: expanded, states: parent.size, ms: Date.now() - t0 };
  }
  function chain(parent, endKey) {
    var out = [], k = endKey;
    while (k !== null) { out.push(k); k = parent.get(k); }
    return out.reverse();
  }

  // A* with the heuristic above. weight 1 = exact (status 'optimal'); weight > 1 finds a solution faster but not
  // necessarily the shortest (status 'solved', never called optimal).
  function astar(bottles, capacity, opts) {
    var lim = limits(opts), t0 = Date.now();
    var weight = (opts && opts.weight) || 1;
    var start = canon(toStrings(bottles));
    var colours = colourCount(start);
    var k0 = start.join('|');
    if (solvedStrings(start)) return { status: weight === 1 ? 'optimal' : 'solved', moves: 0, keys: [k0], expanded: 0, ms: 0 };
    var best = new Map();   // key -> g
    var parent = new Map();
    best.set(k0, 0);
    parent.set(k0, null);
    var buckets = [];       // f -> stack of [state, g]
    function push(f, st, g) { (buckets[f] || (buckets[f] = [])).push([st, g]); }
    push(weight * heuristic(start, colours), start, 0);
    var cur = 0, expanded = 0;
    while (true) {
      while (cur < buckets.length && (!buckets[cur] || buckets[cur].length === 0)) cur += 1;
      if (cur >= buckets.length) return { status: 'unsolvable', expanded: expanded, states: best.size, ms: Date.now() - t0 };
      var node = buckets[cur].pop();
      var st = node[0], g = node[1], sk = st.join('|');
      if (best.get(sk) !== g) continue;   // a shorter way to this state was found later
      if (solvedStrings(st)) return { status: weight === 1 ? 'optimal' : 'solved', moves: g, keys: chain(parent, sk), expanded: expanded, ms: Date.now() - t0 };
      expanded += 1;
      if (best.size > lim.maxStates) return { status: 'cap', expanded: expanded, states: best.size, ms: Date.now() - t0 };
      if ((expanded & 255) === 0 && Date.now() - t0 > lim.maxMs) return { status: 'timeout', expanded: expanded, states: best.size, ms: Date.now() - t0 };
      var succ = successors(st, capacity);
      for (var s = 0; s < succ.length; s++) {
        var c = canon(succ[s]), ck = c.join('|');
        var ng = g + 1;
        var old = best.get(ck);
        if (old !== undefined && old <= ng) continue;
        best.set(ck, ng);
        parent.set(ck, sk);
        var f = ng + weight * heuristic(c, colours);
        if (f < cur) f = cur;   // with weight 1 f never drops (consistent); with weight > 1 keep the scan moving forward
        push(f, c, ng);
      }
    }
  }

  return {
    toStrings: toStrings, fromStrings: fromStrings, key: key, canon: canon, heuristic: heuristic, colourCount: colourCount,
    successors: successors, solvedStrings: solvedStrings, traceOnBoard: traceOnBoard, bfs: bfs, astar: astar, DEFAULTS: DEFAULTS
  };
});
