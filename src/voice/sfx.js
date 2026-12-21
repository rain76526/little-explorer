/* Short sound effects, made on the spot with Web Audio (placeholders: real sound files replace them later; the ids
   stay). Quiet and soft on purpose: a two-note wooden "hm?" for a wrong answer, a small rising chime for a right one.
   Never throws, never writes to storage. If audio is not available it does nothing; the screen and the voice carry
   the message. LE.sfx.log keeps the ids played, for tests. Classic script: window.LE.sfx and require() in node. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.sfx = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var ctx = null;
  var log = [];
  var SOUNDS = {
    'sfx.feedback.try-again': [{ f: 392, t: 0, d: 0.16 }, { f: 330, t: 0.14, d: 0.22 }],
    'sfx.feedback.success': [{ f: 523, t: 0, d: 0.14 }, { f: 659, t: 0.12, d: 0.14 }, { f: 784, t: 0.24, d: 0.26 }]
  };

  function context() {
    if (ctx) return ctx;
    var C = root.AudioContext || root.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    return ctx;
  }

  function play(id) {
    log.push(id);
    try {
      var notes = SOUNDS[id];
      var c = notes && context();
      if (!c) return false;
      if (c.state === 'suspended' && c.resume) c.resume();
      var now = c.currentTime;
      notes.forEach(function (n) {
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = 'sine';
        o.frequency.value = n.f;
        g.gain.setValueAtTime(0.0001, now + n.t);
        g.gain.exponentialRampToValueAtTime(0.06, now + n.t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
        o.connect(g);
        g.connect(c.destination);
        o.start(now + n.t);
        o.stop(now + n.t + n.d + 0.05);
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  return { play: play, log: log, ids: function () { return Object.keys(SOUNDS); } };
});
