/* The list of mini-games the little house knows about. A definition says what a game is called, whether it can be
   played yet, and which picture and voice line go with it. Games register themselves; nothing here knows the rules of
   any game, and nothing here touches storage. Classic script: window.LE.minigame.registry and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.registry = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STATUSES = ['playable', 'coming-soon'];

  function createRegistry() {
    var games = [];
    function find(id) { for (var i = 0; i < games.length; i++) if (games[i].id === id) return games[i]; return undefined; }
    return {
      // definition: { id, title, status, listIcon, voiceTitle, ... } ; an id may be registered once
      register: function (def) {
        if (!def || typeof def.id !== 'string' || !def.id) throw new Error('mini-game needs an id');
        if (typeof def.title !== 'string' || !def.title) throw new Error('mini-game needs a title: ' + def.id);
        if (STATUSES.indexOf(def.status) === -1) throw new Error('mini-game status must be playable or coming-soon: ' + def.id);
        if (typeof def.listIcon !== 'string' || !def.listIcon) throw new Error('mini-game needs a list icon id: ' + def.id);
        if (find(def.id)) throw new Error('mini-game already registered: ' + def.id);
        games.push(Object.freeze(Object.assign({}, def)));
      },
      list: function () { return games.slice(); },
      get: function (id) { return find(id); }
    };
  }

  return { createRegistry: createRegistry, STATUSES: STATUSES };
});
