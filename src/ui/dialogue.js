/* The lines a character says, one after another, in a dialogue box. Each line is said aloud and, when it has been said, the
   next one follows by itself (a child who cannot read cannot wait for a mark to press). The mark is only a way to skip.
   - start(lines, hooks): lines = [{ ids: [voice ids] | id, pose? }]; hooks.onLine(i, line) when a line begins (draw it, set the
     pose), hooks.onEnd() once after the last one. An empty list ends at once.
   - A line without a voice (nothing recorded and no speech in the browser) stays as long as its words need to be read aloud
     (600 ms + 150 ms a character, between 1.2 s and 6 s), then the next follows.
   - skip(): the next line now (the last line: the end). replay(): say the current line again. stop(): nothing more happens.
   - Between two lines there is a short pause (350 ms). While the page is hidden it waits.
   - A call that was cancelled (stop, a new start, skip) never fires a late callback.
   Pure: the page gives it play(ids, { onDone, onUnavailable }) -> { via }, stop(), textOf(id), setTimeout/clearTimeout, hidden().
   Classic script: window.LE.dialogueFactory and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.dialogueFactory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GAP_MS = 350, MIN_MS = 1200, MAX_MS = 6000, BASE_MS = 600, PER_CHAR_MS = 150, HIDDEN_RETRY_MS = 500;

  function create(env) {
    var lines = [], index = -1, hooks = {}, gen = 0, timer = null, running = false, speaking = false;

    function cancelTimer() { if (timer !== null) { env.clearTimeout(timer); timer = null; } }
    function idsOf(line) { return [].concat(line.ids || line.id || []); }
    function textOf(line) { return idsOf(line).map(function (id) { return env.textOf(id) || ''; }).join(''); }

    function finish() {
      var h = hooks; running = false; speaking = false; index = lines.length; cancelTimer();
      if (h.onEnd) h.onEnd();
    }
    function later(ms, fn, myGen) {
      cancelTimer();
      timer = env.setTimeout(function () { timer = null; if (myGen === gen) fn(); }, ms);
    }
    function afterLine(myGen) {
      speaking = false;
      later(GAP_MS, function advance() {
        if (env.hidden && env.hidden()) { later(HIDDEN_RETRY_MS, advance, myGen); return; }   // wait, the child is not looking
        show(index + 1);
      }, myGen);
    }
    function say(myGen) {
      var line = lines[index], settled = false;
      var done = function () { if (settled || myGen !== gen) return; settled = true; afterLine(myGen); };
      var noVoice = function () {
        if (settled || myGen !== gen) return;
        var n = textOf(line).length;
        settled = true; speaking = false;
        later(Math.max(MIN_MS, Math.min(MAX_MS, BASE_MS + PER_CHAR_MS * n)), function () { afterLine(myGen); }, myGen);
      };
      speaking = true;
      var r = env.play(idsOf(line), { onDone: done, onUnavailable: noVoice });
      if (r && r.via === 'none') noVoice();
    }
    function show(i) {
      if (!running) return;
      if (i >= lines.length) { finish(); return; }
      index = i; gen += 1;
      var myGen = gen;
      if (hooks.onLine) hooks.onLine(i, lines[i]);
      if (myGen !== gen || !running) return;   // a hook that stopped or restarted us
      say(myGen);
    }

    return {
      start: function (list, h) {
        env.stop(); cancelTimer(); gen += 1;
        lines = (list || []).filter(function (l) { return l && idsOf(l).length; });
        hooks = h || {}; running = true; index = -1;
        show(0);
      },
      skip: function () { if (!running) return; env.stop(); cancelTimer(); show(index + 1); },
      replay: function () { if (!running || index < 0 || index >= lines.length) return; env.stop(); cancelTimer(); gen += 1; say(gen); },
      stop: function () { gen += 1; running = false; speaking = false; cancelTimer(); env.stop(); },
      state: function () { return { index: index, total: lines.length, running: running, speaking: speaking }; }
    };
  }

  return { create: create, GAP_MS: GAP_MS, MIN_MS: MIN_MS, MAX_MS: MAX_MS };
});
