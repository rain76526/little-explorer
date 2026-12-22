/* The map places work in two taps: the first tap on a place picks it (the explorer walks there and the place's name is said),
   the second tap on the same place goes in. Tapping another place picks that one instead; tapping bare ground walks there and
   picks nothing. A click that comes from the keyboard or a screen reader (event.detail === 0) goes straight in: the focus
   already said the name. The second tap within GUARD_MS of the first is ignored (a child's double tap must not skip the pick).
   This file holds only the rules; round-ui.js and zone-ui.js give it the things to do (walk, say, mark, enter).
   Classic script: window.LE.placeSelect (factory) and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.placeSelectFactory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GUARD_MS = 250;

  // deps: { now(): ms, speak(id), walk(id), walkTo(x, y), mark(id, on) }
  function create(deps) {
    var sel = null, at = 0;
    function clear() { if (sel !== null) { var old = sel; sel = null; deps.mark(old, false); } }
    // id: the place; enter(): what going in does; keyboard: true when the click came from the keyboard / a screen reader.
    // Returns what happened: 'select' | 'enter' | 'guard'.
    function tap(id, enter, keyboard) {
      if (keyboard) { clear(); deps.walk(id); enter(); return 'enter'; }
      if (sel === id) {
        if (deps.now() - at < GUARD_MS) return 'guard';
        clear(); enter(); return 'enter';
      }
      clear();
      sel = id; at = deps.now();
      deps.mark(id, true);
      deps.walk(id);
      deps.speak(id);
      return 'select';
    }
    // bare ground: walk there, nothing stays picked
    function ground(x, y) { clear(); deps.walkTo(x, y); }
    return { tap: tap, ground: ground, clear: clear, selected: function () { return sel; } };
  }

  return { create: create, GUARD_MS: GUARD_MS };
});
