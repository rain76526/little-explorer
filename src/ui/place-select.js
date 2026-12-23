/* The map places work with one tap: tapping a place sends the explorer there along the roads (the place's name is said:
   "我們去…"), and when she has arrived and cheered, the place opens by itself. While she walks:
   - tapping the same place again skips the walk (she is put at the door and it opens), unless it is the second half of a
     double tap (within GUARD_MS the second tap is ignored);
   - tapping another place turns her towards that one from where she is;
   - tapping bare ground (or anything that is not a place) cancels the trip: nothing opens;
   - nothing opens twice: one trip, one opening, however often it is tapped.
   A click from the keyboard or a screen reader (event.detail === 0; the focus already said the name) opens the place at once, as
   before: she is only sent to its door (deps.jump), no waiting.
   This file holds only the rules; round-ui.js gives it the things to do (walk, say, mark, stop, wait, open).
   Classic script: window.LE.placeSelectFactory (factory) and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.placeSelectFactory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GUARD_MS = 250;   // a second tap this soon after the first is a double tap, not a skip
  var ENTER_MS = 400;   // after she has arrived (the cheer picture is up) the place opens this much later

  // deps: { now(): ms, speak(id), walk(id, onArrive), jump(id), stop(), skip(): bool, walkTo(x, y), mark(id, on), later(fn, ms): handle, unlater(handle),
  //         whenQuiet(fn): { cancel(), now() } (optional: runs fn when nothing is being said any more, at the latest after a limit; voice-gate.js) }
  // Once she has arrived, the place waits for the name that is still being said ("我們去…"), so a scene never cuts a sentence off; tapping
  // the same place again then opens it at once.
  function create(deps) {
    var sel = null, phase = null, at = 0, token = 0, timer = null, gate = null, waitAt = 0;
    function drop() { if (timer !== null) { deps.unlater(timer); timer = null; } if (gate) { gate.cancel(); gate = null; } token += 1; }
    // let go of the picked place and cancel whatever is going on (a walk, a wait to open)
    function clear() {
      var walking = phase === 'walk';
      drop();
      if (sel !== null) { var old = sel; sel = null; phase = null; deps.mark(old, false); }
      if (walking) deps.stop();
    }
    function begin(id, enter) {
      var mine = ++token;
      sel = id; phase = 'walk'; at = deps.now();
      deps.mark(id, true);
      deps.speak(id);
      deps.walk(id, function () {
        if (mine !== token || sel !== id || phase !== 'walk') return;
        phase = 'wait';
        timer = deps.later(function () {
          timer = null;
          if (mine !== token || sel !== id) return;
          var open = function () { gate = null; if (mine !== token || sel !== id) return; clear(); enter(); };
          if (!deps.whenQuiet) { open(); return; }
          phase = 'speech'; waitAt = deps.now();
          var g = deps.whenQuiet(open);
          if (phase === 'speech' && sel === id && mine === token) gate = g;   // it may have opened at once (nothing was being said)
        }, ENTER_MS);
      });
    }
    // id: the place; enter(): what opening it does; keyboard: true when the click came from the keyboard / a screen reader.
    // Returns what happened: 'go' (a new trip), 'skip' (the walk was cut short), 'guard' (ignored), 'enter' (keyboard: opened at once).
    function tap(id, enter, keyboard) {
      if (keyboard) { clear(); deps.jump(id); enter(); return 'enter'; }
      if (sel === id) {
        if (phase === 'wait') return 'guard';
        if (phase === 'speech') { if (deps.now() - waitAt < GUARD_MS || !gate) return 'guard'; gate.now(); return 'skip'; }
        if (deps.now() - at < GUARD_MS) return 'guard';
        deps.skip();
        return 'skip';
      }
      clear();
      begin(id, enter);
      return 'go';
    }
    // bare ground: the trip is cancelled, she walks there, nothing stays picked
    function ground(x, y) { clear(); deps.walkTo(x, y); }
    return { tap: tap, ground: ground, clear: clear, selected: function () { return sel; }, phase: function () { return phase; } };
  }

  return { create: create, GUARD_MS: GUARD_MS, ENTER_MS: ENTER_MS };
});
