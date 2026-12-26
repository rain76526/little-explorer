/* The little address (the part after # in the page address) used only inside the mini-games, so the browser's back and
   forward buttons work there. The main game never uses the address; anything that does not start with #games is not ours and
   is ignored. parse() never throws and never trusts the text: an unknown game or level falls back to the zone.
   #games                      the zone
   #games/watersort            tier and level list
   #games/watersort/<levelId>  one level (only when <levelId> is a real level)
   #games/puzzle               the puzzle (its pictures, piece counts and the board are screens inside this one address)
   Classic script: window.LE.minigame.router and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.router = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // knownLevel(gameId, levelId) -> boolean. Returns null when the address is not ours.
  function parse(hash, knownLevel) {
    if (typeof hash !== 'string') return null;
    var m = /^#games(?:\/([^/]*))?(?:\/([^/]*))?$/.exec(hash);
    if (!m) return hash === '#games' ? { view: 'zone' } : (/^#games\//.test(hash) ? { view: 'zone' } : null);
    var game = m[1], level = m[2];
    if (game === undefined || game === '') return { view: 'zone' };
    if (game === 'puzzle') return { view: 'game', game: 'puzzle' };   // (the puzzle keeps its own screens inside the one address)
    if (game !== 'watersort') return { view: 'zone' };
    if (level === undefined || level === '') return { view: 'game', game: 'watersort' };
    var id;
    try { id = decodeURIComponent(level); } catch (e) { return { view: 'game', game: 'watersort' }; }
    return knownLevel && knownLevel('watersort', id) ? { view: 'level', game: 'watersort', levelId: id } : { view: 'game', game: 'watersort' };
  }
  function build(route) {
    if (!route || route.view === 'zone') return '#games';
    if (route.view === 'game') return '#games/' + route.game;
    return '#games/' + route.game + '/' + encodeURIComponent(route.levelId);
  }
  function isOurs(hash) { return typeof hash === 'string' && /^#games(\/|$)/.test(hash); }

  return { parse: parse, build: build, isOurs: isOurs };
});
