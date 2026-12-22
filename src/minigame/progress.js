/* Progress of the mini-games, kept apart from the main game save.
   One key of its own, `explorer-minigames-v1`. The main save (`explorer-v4` and its older keys) is never read, written,
   removed or backed up here, and nothing here can change coins, stars, certificates or furniture. It uses the same
   replaceable storage adapter shape as the main save: { get(key), set(key, value), remove(key), keys() }, and any
   method may throw.

   What is saved: for each finished level `completed: true` and, only for a level whose fewest-pours count was proved
   offline, `bestMoves` (a positive whole number, only ever lowered). Not saved: the board in play, undo history, the
   selection, the number of tries.

   Modes (progress.mode()):
     'rw'        normal.
     'readonly'  the key could not be read, or holds something that cannot be trusted (damaged or from a newer version):
                 the game stays playable, nothing is written, the stored text is left exactly as it was.
   A finished level is always remembered in memory for the rest of the session; record() says whether it was also
   saved. A failed save never changes the mode of anything else.
   Classic script: window.LE.minigame.progress and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.progress = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var KEY = 'explorer-minigames-v1';
  var SCHEMA_VERSION = 1;
  // bestMoves counts one-layer pours since catalog version 2. A save made under an older catalog counted whole-run pours, so
  // its bestMoves cannot be compared with the new counts: it is dropped when the save is read (completed levels stay).
  var BEST_MOVES_SINCE_CATALOG = 2;

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function isPosInt(n) { return typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1000000; }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // Strict check of a parsed value. knownLevel(gameId, levelId) -> boolean. Returns { ok:true, value } or { ok:false, kind, why }.
  // kind: 'future' (made by a newer version) | 'damaged'.
  function validate(value, ctx) {
    if (!isObj(value)) return { ok: false, kind: 'damaged', why: 'not an object' };
    if (typeof value.schemaVersion === 'number' && Number.isInteger(value.schemaVersion) && value.schemaVersion > SCHEMA_VERSION) return { ok: false, kind: 'future', why: 'newer schemaVersion' };
    if (value.schemaVersion !== SCHEMA_VERSION) return { ok: false, kind: 'damaged', why: 'schemaVersion' };
    if (!isPosInt(value.catalogVersion)) return { ok: false, kind: 'damaged', why: 'catalogVersion' };
    if (value.catalogVersion > ctx.catalogVersion) return { ok: false, kind: 'future', why: 'newer catalogVersion' };
    var tops = Object.keys(value);
    for (var t = 0; t < tops.length; t++) {
      if (tops[t] !== 'schemaVersion' && tops[t] !== 'catalogVersion' && ctx.games.indexOf(tops[t]) === -1) return { ok: false, kind: 'damaged', why: 'unknown field ' + tops[t] };
    }
    var keepBest = value.catalogVersion >= BEST_MOVES_SINCE_CATALOG;
    var out = { schemaVersion: SCHEMA_VERSION, catalogVersion: ctx.catalogVersion };
    for (var g = 0; g < ctx.games.length; g++) {
      var gid = ctx.games[g];
      if (!hasOwn(value, gid)) { out[gid] = { levels: {} }; continue; }
      var game = value[gid];
      if (!isObj(game) || Object.keys(game).length !== 1 || !isObj(game.levels)) return { ok: false, kind: 'damaged', why: gid + ' shape' };
      var lv = {}, ids = Object.keys(game.levels);
      for (var i = 0; i < ids.length; i++) {
        var e = game.levels[ids[i]];
        if (!ctx.knownLevel(gid, ids[i])) return { ok: false, kind: 'damaged', why: 'unknown level ' + ids[i] };
        if (!isObj(e) || e.completed !== true) return { ok: false, kind: 'damaged', why: 'level ' + ids[i] };
        var keys = Object.keys(e);
        for (var k = 0; k < keys.length; k++) if (keys[k] !== 'completed' && keys[k] !== 'bestMoves') return { ok: false, kind: 'damaged', why: 'level field ' + keys[k] };
        if (hasOwn(e, 'bestMoves') && !isPosInt(e.bestMoves)) return { ok: false, kind: 'damaged', why: 'bestMoves ' + ids[i] };
        lv[ids[i]] = hasOwn(e, 'bestMoves') && keepBest ? { completed: true, bestMoves: e.bestMoves } : { completed: true };
      }
      out[gid] = { levels: lv };
    }
    return { ok: true, value: out };
  }

  function emptyProgress(ctx) {
    var o = { schemaVersion: SCHEMA_VERSION, catalogVersion: ctx.catalogVersion };
    ctx.games.forEach(function (g) { o[g] = { levels: {} }; });
    return o;
  }
  function clone(p) { return JSON.parse(JSON.stringify(p)); }

  // ctx: { catalogVersion, games: ['watersort'], knownLevel(gameId, levelId) }
  function createProgressStore(adapter, ctx) {
    var mode = 'rw', reason = null, rawKept = null;
    var progress = emptyProgress(ctx);
    var lastSaveFail = null;

    function writeFailReason(e) { return e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) ? 'quota' : 'write-failed'; }

    function load() {
      mode = 'rw'; reason = null; rawKept = null; lastSaveFail = null;
      progress = emptyProgress(ctx);
      var raw;
      try { raw = adapter.get(KEY); } catch (e) { mode = 'readonly'; reason = 'read-failed'; return snapshot(); }
      if (raw === null || raw === undefined) return snapshot();
      var parsed;
      try { parsed = JSON.parse(raw); } catch (e) { mode = 'readonly'; reason = 'damaged'; rawKept = raw; return snapshot(); }
      var v = validate(parsed, ctx);
      if (!v.ok) { mode = 'readonly'; reason = v.kind; rawKept = raw; return snapshot(); }
      progress = v.value;
      return snapshot();
    }
    function snapshot() { return { mode: mode, reason: reason, progress: clone(progress) }; }

    // Remember a finished level. moves: the number of pours the child used. exact: true only when the level's fewest
    // pours was proved offline; then the best count is kept. Returns { saved, reason, firstTime, newBest }.
    function record(gameId, levelId, moves, exact) {
      if (ctx.games.indexOf(gameId) === -1 || !ctx.knownLevel(gameId, levelId)) return { saved: false, reason: 'unknown-level', firstTime: false, newBest: false };
      var game = progress[gameId];
      var before = game.levels[levelId];
      var firstTime = !before;
      var next = { completed: true };
      var newBest = false;
      var old = before && hasOwn(before, 'bestMoves') ? before.bestMoves : null;
      if (exact) {
        if (!isPosInt(moves)) return { saved: false, reason: 'bad-moves', firstTime: false, newBest: false };
        if (old === null || moves < old) { next.bestMoves = moves; newBest = old !== null; }   // "new record" means it got lower
        else next.bestMoves = old;
      } else if (old !== null) next.bestMoves = old;
      game.levels[levelId] = next;      // in memory first, whatever happens to the save
      if (mode !== 'rw') return { saved: false, reason: reason || 'readonly', firstTime: firstTime, newBest: newBest };
      var text = JSON.stringify(progress);
      var prev;
      try { prev = adapter.get(KEY); } catch (e) { prev = undefined; }
      var failure = null;
      try { adapter.set(KEY, text); } catch (e) { failure = writeFailReason(e); }
      if (!failure) {
        var back;
        try { back = adapter.get(KEY); } catch (e) { back = undefined; }
        if (back !== text) {
          failure = 'verify-failed';
          // put the old text back only when the key still holds exactly what we read back, and the old text is known
          if (typeof back === 'string' && prev !== undefined) {
            try { if (adapter.get(KEY) === back) { if (typeof prev === 'string') adapter.set(KEY, prev); } } catch (e) { /* leave it */ }
          }
        }
      }
      lastSaveFail = failure;
      return { saved: !failure, reason: failure, firstTime: firstTime, newBest: newBest };
    }

    return {
      load: load,
      record: record,
      mode: function () { return mode; },
      reason: function () { return reason; },
      snapshot: snapshot,
      lastSaveFail: function () { return lastSaveFail; },
      isCompleted: function (gameId, levelId) { return !!(progress[gameId] && progress[gameId].levels[levelId]); },
      bestMoves: function (gameId, levelId) { var e = progress[gameId] && progress[gameId].levels[levelId]; return e && hasOwn(e, 'bestMoves') ? e.bestMoves : null; },
      // the stored text of an untrusted key, kept for diagnosis only; never written back
      keptRaw: function () { return rawKept; }
    };
  }

  // The browser's storage behind the adapter shape. It is read lazily inside each call so a denied storage throws there, where
  // the store catches it. It only ever touches the key it is handed.
  function createLocalStorageAdapter(win) {
    var w = win || globalThis;
    return {
      get: function (k) { return w.localStorage.getItem(k); },
      set: function (k, v) { w.localStorage.setItem(k, v); },
      remove: function (k) { w.localStorage.removeItem(k); },
      keys: function () { return Object.keys(w.localStorage); }
    };
  }

  return { createLocalStorageAdapter: createLocalStorageAdapter, KEY: KEY, SCHEMA_VERSION: SCHEMA_VERSION, BEST_MOVES_SINCE_CATALOG: BEST_MOVES_SINCE_CATALOG, validate: validate, emptyProgress: emptyProgress, createProgressStore: createProgressStore };
});
