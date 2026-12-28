/* What the mini-game zone and the colour water sort level list show, as plain data (no DOM, no storage).
   progress: the snapshot from the progress store ({ mode, progress }), catalog: catalog.js, registry: a registry.
   A locked level shows only that the one before it comes first; nothing here counts tries or mistakes. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.zoneModel = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TIER_NAMES = { beginner: '入門', easy: '簡單', normal: '普通', challenge: '挑戰' };
  var TIER_GLYPH = { beginner: 'svg:tier-1', easy: 'svg:tier-2', normal: 'svg:tier-3', challenge: 'svg:tier-4' };

  function doneSet(snapshot) {
    var lv = snapshot && snapshot.progress && snapshot.progress.watersort ? snapshot.progress.watersort.levels : {};
    return lv;
  }

  // the cards of the zone, in registry order
  function gameCards(registry) {
    return registry.list().map(function (g) {
      return { id: g.id, title: g.title, glyph: g.listIcon, status: g.status, playable: g.status === 'playable', voiceTitle: g.voiceTitle || null };
    });
  }

  // what the zone shows: only the games that can be played. A game that is not ready yet is kept in the registry (its data and its picture stay) but
  // has no card and no "coming soon" place; the day its status is 'playable' it appears by itself.
  function zoneCards(registry) { return gameCards(registry).filter(function (c) { return c.playable; }); }

  function tierButtons(catalog, snapshot) {
    var done = doneSet(snapshot);
    return catalog.TIERS.map(function (t) {
      var ls = catalog.levels(t);
      return { tier: t, name: TIER_NAMES[t], glyph: TIER_GLYPH[t], total: ls.length, done: ls.filter(function (l) { return !!done[l.id]; }).length, next: catalog.nextToPlay(t, done) };
    });
  }

  function levelCards(catalog, snapshot, tier) {
    var done = doneSet(snapshot);
    return catalog.levels(tier).map(function (l, i) {
      var isDone = !!done[l.id], unlocked = catalog.isUnlocked(l.id, done);
      var best = isDone && catalog.showsBest(l.id) && done[l.id].bestMoves !== undefined ? done[l.id].bestMoves : null;
      return { id: l.id, number: i + 1, state: isDone ? 'done' : (unlocked ? 'open' : 'locked'), best: best, bottles: l.bottles };
    });
  }

  // a level may be opened from an address only when it is open or finished
  function canOpen(catalog, snapshot, levelId) {
    return catalog.get(levelId) !== null && catalog.isUnlocked(levelId, doneSet(snapshot));
  }
  function tierOf(catalog, levelId) { var l = catalog.get(levelId); return l ? l.tier : null; }

  return { TIER_NAMES: TIER_NAMES, TIER_GLYPH: TIER_GLYPH, gameCards: gameCards, zoneCards: zoneCards, tierButtons: tierButtons, levelCards: levelCards, canOpen: canOpen, tierOf: tierOf };
});
