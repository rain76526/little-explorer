/* Colour water sort: the list of levels and the rules for reaching them. The level data itself is in catalog-data.js (made
   by tools/gen-watersort-catalog.js); this file only reads it. Four tiers, each its own straight chain: the first level of
   a tier is open, every other level opens when the one before it in the same tier is finished. A finished level of another
   tier never opens a level.
   Only a level whose fewest pours was proved exactly shows a best count (showsBest).
   Classic script: window.LE.minigame.watersort.catalog and require() in node. */
(function (root, factory) {
  var api;
  if (typeof module === 'object' && module.exports) api = factory(require('./catalog-data.js'), require('./prng.js'), require('./generator.js'));
  else api = factory(root.LE.minigame.watersort.catalogData, root.LE.minigame.prng, root.LE.minigame.watersort.generator);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE.minigame.watersort.catalog = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (data, prng, generator) {
  'use strict';

  var TIERS = ['beginner', 'easy', 'normal', 'challenge'];

  // make(data) builds the catalog API over a data object shaped like catalog-data.js (tests use it with made-up data)
  function make(data) {
  var byId = {}, byTier = {};
  TIERS.forEach(function (t) { byTier[t] = []; });
  data.levels.forEach(function (l) { byId[l.id] = l; byTier[l.tier].push(l); });
  TIERS.forEach(function (t) { byTier[t].sort(function (a, b) { return a.index - b.index; }); });

  function get(id) { return Object.prototype.hasOwnProperty.call(byId, id) ? byId[id] : null; }
  function levels(tier) { return tier === undefined ? data.levels.slice() : (byTier[tier] || []).slice(); }
  // the engine's input: { levelId, seed, capacity, bottles }
  function toLevel(id) {
    var l = get(id);
    if (!l) return null;
    return { levelId: l.id, seed: l.seed, capacity: l.capacity, bottles: generator.parseBoard(l.board) };
  }
  function hashOk(l) { return prng.fnv1a(l.board) === l.hash; }
  function indexInTier(id) { var l = get(id); return l ? byTier[l.tier].indexOf(l) : -1; }
  // completed: a function (levelId) -> boolean, or an object / Set of finished level ids
  function isDone(completed, id) {
    if (typeof completed === 'function') return !!completed(id);
    if (completed && typeof completed.has === 'function') return completed.has(id);
    return !!(completed && Object.prototype.hasOwnProperty.call(completed, id) && completed[id]);
  }
  function isUnlocked(id, completed) {
    var l = get(id);
    if (!l) return false;
    var i = indexInTier(id);
    return i === 0 || isDone(completed, byTier[l.tier][i - 1].id);
  }
  // the first level of the tier that is open and not finished (or null when the whole tier is finished)
  function nextToPlay(tier, completed) {
    var list = byTier[tier] || [];
    for (var i = 0; i < list.length; i++) if (isUnlocked(list[i].id, completed) && !isDone(completed, list[i].id)) return list[i].id;
    return null;
  }
  function showsBest(id) { var l = get(id); return !!l && l.optimalMoves !== null && l.optimalMoves !== undefined; }

  var api = {
    TIERS: TIERS, catalogVersion: data.catalogVersion, generatorVersion: data.generatorVersion,
    get: get, levels: levels, toLevel: toLevel, hashOk: hashOk, isUnlocked: isUnlocked, nextToPlay: nextToPlay, showsBest: showsBest,
    knownLevel: function (gameId, levelId) { return gameId === 'watersort' && get(levelId) !== null; }
  };
  return api;
  }

  var main = make(data);
  main.make = make;
  return main;
});
