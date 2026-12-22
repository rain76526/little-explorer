/* A gentle reminder for a child who cannot read: when nothing has been touched for a while, say again what to do next.
   - 8 s of quiet, then once; 8 s more, a second time; then not again (at most 2) until the child touches something.
   - Any touch or key starts the quiet time and the count again. A new screen (arm) starts from nothing.
   - It never talks over speech (it waits), and does nothing while the page is hidden.
   - What it says is asked for at the moment of speaking (a function returning voice ids), so it can follow the screen.
   Pure: the page gives it timers, speak(ids), busy() and hidden(). Classic script: window.LE.coachFactory and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.coachFactory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var IDLE_MS = 8000, MAX_REPEATS = 2;

  // env: { setTimeout, clearTimeout, speak(ids), busy(), hidden(), idleMs, maxRepeats }
  function create(env) {
    var idleMs = env.idleMs > 0 ? env.idleMs : IDLE_MS;
    var maxRepeats = env.maxRepeats > 0 ? env.maxRepeats : MAX_REPEATS;
    var getIds = null, timer = null, repeats = 0, armed = false;

    function cancel() { if (timer !== null) { env.clearTimeout(timer); timer = null; } }
    function schedule() { cancel(); timer = env.setTimeout(fire, idleMs); }
    function fire() {
      timer = null;
      if (!armed) return;
      if ((env.hidden && env.hidden()) || (env.busy && env.busy())) { schedule(); return; }   // wait, and do not count
      var ids = getIds ? getIds() : [];
      if (!ids || !ids.length) return;                                                          // nothing to say on this screen
      env.speak(ids);
      repeats += 1;
      if (repeats < maxRepeats) schedule();
    }

    return {
      // a new screen: say getIds() after the quiet time
      arm: function (fn) { getIds = fn; armed = true; repeats = 0; schedule(); },
      // change what is said on the same screen, without touching the clock
      use: function (fn) { getIds = fn; },
      // the child did something
      touch: function () { if (armed) { repeats = 0; schedule(); } },
      // something that was being said has ended: the quiet time starts from now (the count is not given back)
      rest: function () { if (armed && repeats < maxRepeats) schedule(); },
      stop: function () { armed = false; cancel(); },
      setIdleMs: function (ms) { if (ms > 0) idleMs = ms; },
      state: function () { return { armed: armed, repeats: repeats, idleMs: idleMs }; }
    };
  }

  return { create: create, IDLE_MS: IDLE_MS, MAX_REPEATS: MAX_REPEATS };
});
