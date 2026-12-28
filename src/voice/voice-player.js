/* Voice player: plays a voice id (or a list of ids, one after another).
   Order of attempts, for every call:
     1. a recorded file, only if EVERY id of the call has one (a call is never half recording, half machine voice);
     2. speech synthesis (zh-TW) of the line text;
     3. nothing: the caller is told through onUnavailable and keeps showing the text. The game never waits on sound.
   A new play() or stop() cancels whatever is still going: late callbacks of an old call are ignored.
   The first play() should happen inside a tap (browsers only unlock audio there); one Audio element is reused.
   Every call has a limit: a sentence whose end never comes (a device that drops the "ended" event, a recording that stops, an utterance the browser
   collected) is counted as said a little after the time its words need (never while the page is hidden), so whoever waits for it goes on.
   Nothing here touches storage. Dependencies are injected so it can be tested without a browser. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('../content/voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voice = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (defaultLines) {
  'use strict';

  // env: { lines, createAudio(), speech (speechSynthesis-like), Utterance, setTimeout, clearTimeout, base, startTimeoutMs, rate, lang }
  function createVoicePlayer(env) {
    env = env || {};
    var lines = env.lines || defaultLines;
    var base = env.base || 'assets/audio/zh-TW/';
    var startTimeoutMs = env.startTimeoutMs > 0 ? env.startTimeoutMs : 3000;
    var setT = env.setTimeout || (typeof setTimeout === 'function' ? setTimeout : null);
    var clearT = env.clearTimeout || (typeof clearTimeout === 'function' ? clearTimeout : null);
    var gen = 0;
    var audio = null;
    var last = { via: null, ok: null }; // how the last call went: 'audio' | 'speech' | 'none'
    var nowFn = env.now || function () { return Date.now(); };
    var playing = false, playingAt = 0;
    var hiddenFn = env.hidden || function () { return typeof document !== 'undefined' && !!document.hidden; };
    var capTimer = null, capCount = 0, keep = [];   // keep: the utterances of the call that is going on (a browser may collect one that nothing refers to, and its end never comes)
    // the time the words of a call need at 0.8 speed (about 3 characters a second) and a grace: a long sentence at slow speed is never cut
    function limitFor(chars) { return 3000 + 400 * chars; }
    function clearCap() { if (capTimer !== null && clearT) clearT(capTimer); capTimer = null; }
    function armCap(ms, onCap) {
      clearCap();
      if (!setT) return;
      var fire = function () { capTimer = null; if (hiddenFn()) { capTimer = setT(fire, 1000); return; } capCount += 1; onCap(); };
      capTimer = setT(fire, ms);
    }
    var BUSY_MAX_MS = 20000; // a device that never sends the "ended" event must not keep the page quiet for ever
    function begin() { playing = true; playingAt = nowFn(); }
    // busy(): something is being said right now (used so a reminder never talks over speech)
    function busy() { return playing && nowFn() - playingAt < BUSY_MAX_MS; }

    function speechOk() { return !!(env.speech && env.Utterance); }

    function getAudio() {
      if (!audio && typeof env.createAudio === 'function') { try { audio = env.createAudio(); } catch (e) { audio = null; } }
      return audio;
    }

    function stopAudio() {
      if (!audio) return;
      try { audio.pause(); } catch (e) { /* nothing to stop */ }
      audio.onended = null; audio.onerror = null; audio.onplaying = null;
    }

    function stopSpeech() {
      if (speechOk()) { try { env.speech.cancel(); } catch (e) { /* ignore */ } }
    }

    function stop() { gen += 1; playing = false; clearCap(); keep = []; stopAudio(); stopSpeech(); }

    // Speaks the texts in order; returns false when speech is not possible at all.
    function speakTexts(texts, myGen, done) {
      if (!speechOk()) return false;
      try {
        env.speech.cancel();
        keep = [];
        armCap(limitFor(texts.join('').length), function () { if (myGen !== gen) return; stopSpeech(); keep = []; if (done) done(); });
        texts.forEach(function (t, i) {
          var u = new env.Utterance(t); keep.push(u);
          u.lang = env.lang || 'zh-TW';
          u.rate = env.rate || 0.8;
          // an utterance that fails (no voice for the language, a device that refuses) counts as ended: nothing waits for an event that never comes
          if (i === texts.length - 1) u.onend = u.onerror = function () { if (myGen === gen) { clearCap(); if (done) done(); } };
          env.speech.speak(u);
        });
      } catch (e) { return false; }
      return true;
    }

    // ids: string | string[]. opts: { onDone(via), onUnavailable(reason) }. Returns { via } at once for the first
    // attempt ('audio' | 'speech' | 'none'); audio can still fall back to speech later, see last().
    function play(ids, opts) {
      opts = opts || {};
      var userDone = opts.onDone;
      opts = { onDone: function (via) { if (myGenOf === gen) playing = false; if (userDone) userDone(via); }, onUnavailable: opts.onUnavailable };
      var myGenOf = 0;
      var list = (Array.isArray(ids) ? ids : [ids]).filter(function (id) { return lines.has(id); });
      stop();
      var myGen = gen; myGenOf = gen; begin();
      if (!list.length) { playing = false; last = { via: 'none' }; if (opts.onUnavailable) opts.onUnavailable('no-line'); return { via: 'none' }; }
      var texts = list.map(function (id) { return lines.textOf(id); });
      var files = list.map(function (id) { return lines.audioFile(id); });

      function viaSpeech() {
        if (myGen !== gen) return;
        var ok = speakTexts(texts, myGen, function () { if (opts.onDone) opts.onDone('speech'); });
        last = { via: ok ? 'speech' : 'none' };
        if (!ok && opts.onUnavailable) opts.onUnavailable('no-voice');
      }

      if (files.every(function (f) { return typeof f === 'string' && f !== ''; }) && getAudio()) {
        var idx = 0, timer = null;
        var a = audio;
        var fell = false;   // a file that cannot be read says so twice (the element's error event and the rejected play()): only the first one turns to speech
        var fallback = function () {
          if (myGen !== gen || fell) return;
          fell = true;
          clearTimer();
          stopAudio();
          viaSpeech();
        };
        var clearTimer = function () { if (timer && clearT) clearT(timer); timer = null; };
        var next = function () {
          if (myGen !== gen) return;
          clearTimer();
          if (idx >= files.length) { last = { via: 'audio' }; if (opts.onDone) opts.onDone('audio'); return; }
          a.onended = function () { clearCap(); idx += 1; next(); };
          a.onerror = fallback;
          a.onplaying = function () {   // it started: from here it has the time it lasts (its length, else what its words need) and a grace
            clearTimer();
            var dur = a.duration > 0 && isFinite(a.duration) ? a.duration * 1000 / (a.playbackRate || 1) + 2000 : limitFor(String(texts[idx] || '').length);
            armCap(dur, function () { if (myGen !== gen) return; stopAudio(); idx += 1; next(); });
          };
          // every segment must start within the limit, not only the first one
          if (setT) timer = setT(function () { timer = null; fallback(); }, startTimeoutMs);
          try {
            a.src = base + files[idx];
            var p = a.play();
            if (p && typeof p.catch === 'function') p.catch(fallback);
          } catch (e) { fallback(); }
        };
        last = { via: 'audio' };
        next();
        return { via: 'audio' };
      }
      viaSpeech();
      if (last.via === 'none') playing = false;
      return { via: last.via };
    }

    // Speaks a free text with speech synthesis only (screens that have no voice id).
    function speakText(text, opts) {
      opts = opts || {};
      stop();
      var myGen = gen; begin();
      var userDone = opts.onDone;
      var ok = typeof text === 'string' && text !== '' && speakTexts([text], myGen, function (v) { playing = false; if (userDone) userDone(v); });
      if (!ok) playing = false;
      last = { via: ok ? 'speech' : 'none' };
      if (!ok && opts.onUnavailable) opts.onUnavailable(speechOk() ? 'no-line' : 'no-voice');
      return { via: last.via };
    }

    return { play: play, speakText: speakText, stop: stop, busy: busy, caps: function () { return capCount; }, last: function () { return last; } };
  }

  return { createVoicePlayer: createVoicePlayer };
});
