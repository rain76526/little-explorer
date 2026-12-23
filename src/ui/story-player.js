/* The story player: a list of scenes (beats), one picture and one or two spoken sentences each, played one after another by
   themselves. A child who cannot read cannot press "next": every sentence is said aloud and the next one follows when it has been
   said; the controls (back, say again, forward, skip) are only ways to change that. Used by the opening and, later, by the
   chapter ceremonies, so it knows nothing of saves or screens other than its own overlay.

   play(opts) -> Promise<{ reason: 'end' | 'skip' | 'abort', index }>
     opts.beats   [{ id, image: { landscape, portrait } | artId, speaker?, pose?, lines: [{ id | ids, text? }], holdMs? }]
     opts.startAt scene to begin with (default 0)
     opts.canSkip show the skip control (default true)
     opts.holdAfterVoice  holdMs counts from the end of the voice instead of from the start of the scene (default: from the start)
     opts.waitAtEnd       after the last scene is over wait for the forward control (back / again stay usable) instead of ending
     opts.onAct(i, beat)  a scene begins
   stop() ends the one that is running with reason 'abort'. At most one story plays at a time: play() while one runs stops it first.
   Time: a scene ends at max(the last sentence said + 0.35 s, its start + holdMs) (holdAfterVoice: the last sentence said + holdMs).
   A sentence without a voice stays as long as its words need to be read aloud (dialogue.js). A voice that never says "ended" (some
   iOS versions) is cut after the same time + 4 s. Nothing late ever fires after a scene was left, the story ended or stop() was called.

   The core (createCore) is pure: the page gives it play/stop/textOf/setTimeout/clearTimeout/now/hidden. The part that draws is below it.
   Classic script: window.LE.storyPlayer and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { dialogueFactory: require('./dialogue.js') } : root.LE;
  var api = factory(deps.dialogueFactory, root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyPlayer = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (dialogueFactory, root) {
  'use strict';

  var VOICE_GRACE_MS = 4000, END_GAP_MS = 0, BASE_MS = 600, PER_CHAR_MS = 150;   // the estimate is dialogue.js's (600 ms + 150 ms a character, 1.2 s .. 6 s)

  // env: { play(ids, { onDone, onUnavailable }) -> { via }, stop(), textOf(id), setTimeout, clearTimeout, now(), hidden() }
  function createCore(env) {
    var beats = [], idx = -1, opts = {}, hooks = {}, gen = 0, actTimer = null, capTimer = null, actStart = 0;
    var running = false, finished = false, result = null;

    function clearAct() { if (actTimer !== null) { env.clearTimeout(actTimer); actTimer = null; } }
    function clearCap() { if (capTimer !== null) { env.clearTimeout(capTimer); capTimer = null; } }

    // The voice, with a limit: a voice that never ends is cut a little after the time its words need.
    function limitedPlay(ids, o) {
      clearCap();
      var settled = false;
      var words = ids.map(function (id) { return env.textOf(id) || ''; }).join('').length;
      var cap = Math.max(dialogueFactory.MIN_MS, Math.min(dialogueFactory.MAX_MS, BASE_MS + PER_CHAR_MS * words)) + VOICE_GRACE_MS;
      capTimer = env.setTimeout(function () {
        capTimer = null;
        if (settled) return;
        settled = true; env.stop(); o.onDone();
      }, cap);
      var r = env.play(ids, {
        onDone: function () { if (settled) return; settled = true; clearCap(); o.onDone(); },
        onUnavailable: function () { if (settled) return; settled = true; clearCap(); o.onUnavailable(); }
      });
      if (r && r.via === 'none') { settled = true; clearCap(); }
      return r;
    }

    var dlg = dialogueFactory.create({
      play: limitedPlay,
      stop: function () { clearCap(); env.stop(); },
      textOf: env.textOf, setTimeout: env.setTimeout, clearTimeout: env.clearTimeout,
      hidden: env.hidden || function () { return false; }
    });

    function end(reason) {
      if (!running) return;
      running = false; gen += 1; clearAct(); dlg.stop();
      result = { reason: reason, index: idx };
      if (hooks.onEnd) hooks.onEnd(result);
    }

    function actOver(g) {
      if (g !== gen || !running) return;
      if (idx >= beats.length - 1) {
        if (opts.waitAtEnd) { finished = true; if (hooks.onFinished) hooks.onFinished(idx); return; }
        end('end'); return;
      }
      showAct(idx + 1);
    }
    function voiceEnded(g) {
      if (g !== gen || !running) return;
      var hold = typeof beats[idx].holdMs === 'number' && beats[idx].holdMs > 0 ? beats[idx].holdMs : 0;
      var wait = opts.holdAfterVoice ? hold : Math.max(0, actStart + hold - env.now());
      clearAct();
      actTimer = env.setTimeout(function () { actTimer = null; actOver(g); }, wait + END_GAP_MS);
    }
    function showAct(i) {
      gen += 1; var g = gen;
      clearAct(); finished = false; idx = i; actStart = env.now();
      var b = beats[i];
      if (hooks.onAct) hooks.onAct(i, b);
      if (g !== gen || !running) return;   // a hook that stopped us
      var lines = (b.lines || []).map(function (l) { return { id: l.id, ids: l.ids, pose: b.pose }; });
      dlg.start(lines, {
        onLine: function (li) { if (g === gen && hooks.onLine) hooks.onLine(i, li, b.lines[li]); },
        onEnd: function () { voiceEnded(g); }
      });
    }

    return {
      start: function (list, o, h) {
        if (running) end('abort');
        beats = (list || []).slice(); opts = o || {}; hooks = h || {}; result = null; finished = false; idx = -1;
        if (!beats.length) { running = true; end('end'); return; }
        running = true;
        showAct(Math.min(beats.length - 1, Math.max(0, opts.startAt | 0)));
      },
      next: function () { if (!running) return; if (idx >= beats.length - 1) end('end'); else showAct(idx + 1); },
      prev: function () { if (!running) return; showAct(Math.max(0, idx - 1)); },
      replay: function () { if (!running) return; showAct(idx); },
      skip: function () { end('skip'); },
      stop: function () { end('abort'); },
      state: function () { return { index: idx, total: beats.length, running: running, finished: finished, result: result }; }
    };
  }

  return { createCore: createCore };
});
