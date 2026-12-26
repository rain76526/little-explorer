/* Colour water sort, the "keep playing" road: level 1, 2, 3 ... with no end. The 57 catalog levels are not touched.
   What a level is: its number gives the number of colours (colorsFor), two empty bottles, four layers a bottle. The board is
   made from a fixed seed (seedFor) and is handed out only when the solver (solver.js, A*) has proved that it can be solved and how
   few pours it needs; a board that fails the proof or the time limit is dropped and the next fixed seed is tried. Levels 1..120
   are made offline (tools/gen-watersort-endless.js -> endless-data.js) so a phone does not make them; later levels are made
   here, within a time limit, and when that runs out an earlier finished-and-proved level with the same number of colours is
   used again (so the next level always comes).
   Colours: 1-5: 2, 6-15: 3, 16-30: 4, 31-50: 5, 51-80: 6, 81-120: 7, 121 on: 8. Every fifth level has one colour less (a rest).
   Easier road (never shown to the child): leaving a level without finishing it, or finishing it after two or more restarts,
   is a "stuck" event; two stuck events in a row make the next two levels one colour fewer (the level in hand, if it was not finished, is
   made again one colour fewer). A clean finish clears the count.
   The save is one key of its own, explorer-water-endless-v1 (the catalog progress key is never read or written here). A save
   that is damaged or from a newer version is left as it is: the road is then played from the memory of this visit only.
   Classic script: window.LE.minigame.watersort.endless and require() in node. */
(function (root, factory) {
  var api;
  if (typeof module === 'object' && module.exports) {
    var data; try { data = require('./endless-data.js'); } catch (e) { data = { levels: [] }; }
    api = factory(require('./prng.js'), require('./engine.js'), require('./solver.js'), require('./generator.js'), data);
  } else api = factory(root.LE.minigame.prng, root.LE.minigame.watersort.engine, root.LE.minigame.watersort.solver, root.LE.minigame.watersort.generator, root.LE.minigame.watersort.endlessData || { levels: [] });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE.minigame.watersort.endless = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (prng, engine, solver, generator, data) {
  'use strict';

  var KEY = 'explorer-water-endless-v1';
  var CAPACITY = 4, EMPTY = 2, MAX_COLORS = 8, MAX_LEVEL = 1000000;
  var BANDS = [[5, 2], [15, 3], [30, 4], [50, 5], [80, 6], [120, 7]];   // [last level of the band, colours]; after the last: MAX_COLORS
  var SCRAMBLE = { 2: 3, 3: 6, 4: 10 };                              // colours up to 4 are made by reverse scrambling, more by a seeded deal
  var PROOF = { maxStates: 150000, maxMs: 250 };

  function bandColors(n) {
    for (var i = 0; i < BANDS.length; i++) if (n <= BANDS[i][0]) return BANDS[i][1];
    return MAX_COLORS;
  }
  // the colours of level n; easier: 0 for the usual road, 1 on the easier road
  function colorsFor(n, easier) {
    var c = bandColors(n) - (n % 5 === 0 ? 1 : 0) - (easier ? 1 : 0);
    return Math.max(2, c);
  }
  function seedFor(n, attempt) { return prng.seedFrom('endless-1:' + n + ':' + (attempt || 0)); }
  function params(colors, n) { return { colorCount: colors, bottleCount: colors + EMPTY, capacity: CAPACITY, scrambleSteps: (SCRAMBLE[colors] || 0) + (n % 3), minGain: 0 }; }

  // Makes level n with `colors` colours within `budgetMs`. Returns { n, colors, text, moves } or null. Every board returned is proved.
  function make(n, colors, budgetMs) {
    var t0 = Date.now(), limit = budgetMs === undefined ? 300 : budgetMs;
    var p = params(colors, n);
    for (var attempt = 0; attempt < 24; attempt++) {
      if (Date.now() - t0 >= limit) return null;
      var seed = seedFor(n * 16 + colors, attempt), r = colors <= 4 ? generator.generate(seed, p, 3) : generator.randomDeal(seed, p, 3);
      if (!r) continue;
      var left = Math.max(30, limit - (Date.now() - t0));
      var s = solver.astar(r.board, CAPACITY, { maxStates: PROOF.maxStates, maxMs: Math.min(PROOF.maxMs, left) });
      if (s.status !== 'optimal' || s.moves < Math.max(2, colors)) continue;
      return { n: n, colors: colors, text: r.text, moves: s.moves };
    }
    return null;
  }

  // the offline-made level n (usual road), or null
  var byN = {}, byColors = {};
  (data.levels || []).forEach(function (l) { byN[l.n] = l; (byColors[l.colors] = byColors[l.colors] || []).push(l); });
  function offline(n) { return Object.prototype.hasOwnProperty.call(byN, n) ? byN[n] : null; }

  // the level for number n on the road (easier or not): the offline one, else made here, else an earlier proved one with the same colours
  function levelFor(n, easier, budgetMs) {
    var colors = colorsFor(n, easier), o = easier ? null : offline(n);
    if (o && o.colors === colors) return { n: n, colors: o.colors, text: o.text, moves: o.moves, how: 'offline' };
    var m = make(n, colors, budgetMs);
    if (m) { m.how = 'made'; return m; }
    var pool = byColors[colors] || byColors[Math.max(2, colors - 1)] || (data.levels || []);
    if (!pool.length) return null;
    var f = pool[n % pool.length];
    return { n: n, colors: f.colors, text: f.text, moves: f.moves, how: 'reused' };
  }
  function boardOf(level) { return solver.fromStrings(level.text.split('|')); }
  function toLevel(level) { return { levelId: 'endless-' + level.n, seed: seedFor(level.n, 0), capacity: CAPACITY, bottles: boardOf(level) }; }

  // ---- the save ----
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function isInt(x, lo, hi) { return typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi; }
  function validText(t, colors) {
    if (typeof t !== 'string' || t.length > 400 || !/^[a-h|]*$/.test(t)) return false;
    var b = t.split('|'); if (b.length !== colors + EMPTY) return false;
    var count = {}, ok = true;
    b.forEach(function (s) { if (s.length > CAPACITY) ok = false; for (var i = 0; i < s.length; i++) count[s[i]] = (count[s[i]] || 0) + 1; });
    var keys = Object.keys(count);
    return ok && keys.length === colors && keys.every(function (k) { return count[k] === CAPACITY; });
  }
  // value -> { ok:true, value } | { ok:false, kind:'future'|'damaged' }
  function validate(v) {
    if (!isObj(v)) return { ok: false, kind: 'damaged' };
    if (typeof v.v === 'number' && Number.isInteger(v.v) && v.v > 1) return { ok: false, kind: 'future' };
    var keys = Object.keys(v);
    if (v.v !== 1 || keys.some(function (k) { return ['v', 'level', 'stuck', 'easy', 'cur'].indexOf(k) < 0; })) return { ok: false, kind: 'damaged' };
    if (!isInt(v.level, 1, MAX_LEVEL) || !isInt(v.stuck, 0, 1) || !isInt(v.easy, 0, 2)) return { ok: false, kind: 'damaged' };
    var cur = null;
    if (v.cur !== null && v.cur !== undefined) {
      var c = v.cur;
      if (!isObj(c) || Object.keys(c).some(function (k) { return ['n', 'colors', 'text', 'moves', 'easier'].indexOf(k) < 0; })) return { ok: false, kind: 'damaged' };
      if (c.n !== v.level || !isInt(c.colors, 2, MAX_COLORS) || !isInt(c.moves, 1, 1000) || typeof c.easier !== 'boolean' || !validText(c.text, c.colors)) return { ok: false, kind: 'damaged' };
      cur = { n: c.n, colors: c.colors, text: c.text, moves: c.moves, easier: c.easier };
    }
    return { ok: true, value: { v: 1, level: v.level, stuck: v.stuck, easy: v.easy, cur: cur } };
  }
  function fresh() { return { v: 1, level: 1, stuck: 0, easy: 0, cur: null }; }

  // adapter: { get(key), set(key, value) } (it may throw). Everything here is the memory of one visit if the save cannot be trusted.
  function createStore(adapter) {
    var state = fresh(), mode = 'rw', failed = false, next = null;
    function load() {
      var raw;
      try { raw = adapter.get(KEY); } catch (e) { mode = 'readonly'; return; }
      if (raw === null || raw === undefined) return;
      var v; try { v = JSON.parse(raw); } catch (e) { mode = 'readonly'; return; }
      var r = validate(v);
      if (!r.ok) { mode = 'readonly'; return; }
      state = r.value;
    }
    function save() {
      if (mode !== 'rw') return false;
      try { adapter.set(KEY, JSON.stringify(state)); failed = false; return true; } catch (e) { failed = true; return false; }
    }
    function easierNow() { return state.easy > 0; }
    // the level in hand (made once and kept, so leaving and coming back is the same board)
    function current(budgetMs) {
      if (!state.cur || state.cur.n !== state.level) {
        var e = easierNow(), lv = null;
        if (next && next.n === state.level && next.easier === e) lv = next.level;
        if (!lv) lv = levelFor(state.level, e, budgetMs);
        next = null;
        state.cur = { n: lv.n === state.level ? lv.n : state.level, colors: lv.colors, text: lv.text, moves: lv.moves, easier: e };
        save();
      }
      return state.cur;
    }
    // make the level after this one ahead of time (once per call; a cheap call when it is already made)
    function prepare(budgetMs) {
      var n = state.level + 1, e = state.easy > 0;
      if (next && next.n === n && next.easier === e) return;
      next = { n: n, easier: e, level: levelFor(n, e, budgetMs) };
    }
    function stuckEvent() {
      state.stuck += 1;
      if (state.stuck >= 2) { state.stuck = 0; state.easy = 2; return true; }
      return false;
    }
    // the child went back without finishing the level in hand
    function leave() {
      if (!state.cur || state.cur.n !== state.level) return;
      if (stuckEvent()) state.cur = null;   // made again, one colour fewer
      save();
    }
    // the level in hand was finished after `restarts` restarts
    function complete(restarts) {
      var wasEasier = !!(state.cur && state.cur.easier);
      if (wasEasier && state.easy > 0) state.easy -= 1;
      if (restarts >= 2) stuckEvent(); else state.stuck = 0;
      state.level = Math.min(MAX_LEVEL, state.level + 1); state.cur = null;
      return save();
    }
    return {
      load: load, current: current, prepare: prepare, leave: leave, complete: complete,
      level: function () { return state.level; }, mode: function () { return mode; }, saveFailed: function () { return failed; },
      snapshot: function () { return JSON.parse(JSON.stringify(state)); }
    };
  }

  return {
    KEY: KEY, CAPACITY: CAPACITY, EMPTY: EMPTY, MAX_COLORS: MAX_COLORS, OFFLINE_LEVELS: (data.levels || []).length,
    colorsFor: colorsFor, seedFor: seedFor, make: make, levelFor: levelFor, offline: offline, boardOf: boardOf, toLevel: toLevel,
    validate: validate, fresh: fresh, createStore: createStore
  };
});
