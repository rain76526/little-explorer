/* The voice gate: a change of screen waits until what is being said has been said.
   whenQuiet(fn, maxMs) runs fn once, as soon as nothing is being said (busy() is false), or after maxMs at the latest, so a device
   that never sends the "ended" event (some iOS versions) cannot keep the child on the same screen. It looks every POLL_MS.
   It returns { cancel(), now(), pending() }: cancel() = never run fn; now() = run fn at once (a child who taps again does not wait).
   fn runs at most once. If nothing is being said, fn runs at once (before whenQuiet returns).
   Pure: the page gives it busy(), setTimeout/clearTimeout and now(). Classic script: window.LE.voiceGateFactory and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceGateFactory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var POLL_MS = 100, MAX_MS = 6000;

  // env: { busy(): bool, setTimeout, clearTimeout, now(): ms }
  function create(env) {
    function whenQuiet(fn, maxMs) {
      var limit = typeof maxMs === 'number' && maxMs >= 0 ? maxMs : MAX_MS;
      var t0 = env.now(), timer = null, done = false;
      function run() {
        if (done) return;
        done = true;
        if (timer !== null) { env.clearTimeout(timer); timer = null; }
        fn();
      }
      function look() {
        timer = null;
        if (done) return;
        var waited = env.now() - t0;
        if (waited >= limit || !env.busy()) { run(); return; }
        timer = env.setTimeout(look, Math.min(POLL_MS, limit - waited));
      }
      var handle = {
        cancel: function () { done = true; if (timer !== null) { env.clearTimeout(timer); timer = null; } },
        now: run,
        pending: function () { return !done; }
      };
      if (!env.busy() || limit === 0) { run(); return handle; }
      timer = env.setTimeout(look, Math.min(POLL_MS, limit));
      return handle;
    }
    return { whenQuiet: whenQuiet };
  }

  return { create: create, POLL_MS: POLL_MS, MAX_MS: MAX_MS };
});
