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

  var AUDIO_BASE = 'assets/audio/zh-TW/';   // the same folder voice-player.js plays from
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

  // ---- the part that draws: a full-screen overlay (class sp-*, story-player.css) ----
  var SKIP_HOLD_MS = 700;
  var current = null;   // { core, el, finish }

  function artFiles(o) { return (o && o.art) || (root.LE && root.LE.art && root.LE.art.files) || {}; }
  function direction() { return root.innerHeight >= root.innerWidth ? 'portrait' : 'landscape'; }
  // the picture of a scene for the way the screen is held now (the other way when only that one exists)
  function pictureOf(beat, files) {
    var im = beat && beat.image, id = null;
    if (typeof im === 'string') id = im;
    else if (im) { var d = direction(), other = d === 'portrait' ? 'landscape' : 'portrait'; id = im[d] && files[im[d]] ? im[d] : (im[other] && files[im[other]] ? im[other] : null); }
    return id && files[id] ? { id: id, file: files[id].file, w: files[id].w, h: files[id].h } : null;
  }
  function textOf(id) { return (root.LE && root.LE.voiceLines && root.LE.voiceLines.textOf(id)) || ''; }
  var ICON_SKIP = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 10 L22 24 L8 38 Z M22 10 L36 24 L22 38 Z" fill="currentColor"/><path d="M40 8 L40 40" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>';
  var ICON_RING = '<svg class="sp-ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="25" fill="none" stroke="currentColor" stroke-width="5" pathLength="100"/></svg>';

  function stop() { if (current) current.core.stop(); }

  function play(o) {
    o = o || {};
    if (!root.document) return Promise.resolve({ reason: 'abort', index: -1 });
    stop();
    var doc = root.document, files = artFiles(o), beats = (o.beats || []).slice();
    var el = doc.createElement('div');
    el.className = 'sp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '故事');
    var speakerIcon = root.LE && root.LE.glyphs && root.LE.artMap ? root.LE.glyphs.html('🔈', root.LE.artMap.icon('speaker')) : '🔈';
    el.innerHTML =
      '<div class="sp-stage"><img class="sp-img" alt="" draggable="false" decoding="async"></div>' +
      '<p class="sp-cap" aria-live="polite"></p>' +
      '<div class="sp-bar">' +
        '<button type="button" class="sp-btn sp-prev" aria-label="上一幕"><span class="sp-tri" aria-hidden="true"></span></button>' +
        '<button type="button" class="sp-btn sp-say" aria-label="再聽一次">' + speakerIcon + '</button>' +
        '<button type="button" class="sp-btn sp-next" aria-label="下一幕"><span class="sp-tri" aria-hidden="true"></span></button>' +
      '</div>' +
      (o.canSkip === false ? '' : '<button type="button" class="sp-skip" aria-label="略過，按住不放">' + ICON_RING + ICON_SKIP + '</button>');
    doc.body.appendChild(el);
    doc.documentElement.classList.add('sp-open');
    var img = el.querySelector('.sp-img'), cap = el.querySelector('.sp-cap'), skip = el.querySelector('.sp-skip');
    var shownBeat = null;

    function show(beat) {
      shownBeat = beat;
      el.dataset.speaker = beat.speaker || ''; el.dataset.pose = beat.pose || '';
      cap.textContent = '';
      var pic = pictureOf(beat, files);
      img.classList.remove('in'); el.classList.remove('broken');
      if (!pic) { el.classList.add('broken'); img.removeAttribute('src'); return; }
      if (img.getAttribute('data-art') === pic.id && img.complete && img.naturalWidth) { img.classList.add('in'); return; }
      img.setAttribute('data-art', pic.id);
      img.onload = function () { img.classList.add('in'); };
      img.onerror = function () { el.classList.add('broken'); };
      img.src = pic.file;
    }
    var warmed = {};
    // the recorded sentences of a scene a little ahead are fetched now, so a slow network does not cost the voice its 3 s start limit (the browser keeps them in its cache);
    // the page never loads all of them at once, and a failed fetch is ignored (the player then falls back to the device voice by itself)
    function preloadVoice(i) {
      var b = beats[i], vl = root.LE && root.LE.voiceLines;
      if (!b || !vl || typeof root.fetch !== 'function') return;
      (b.lines || []).forEach(function (l) {
        [].concat(l.ids || l.id || []).forEach(function (id) {
          var f = vl.audioFile(id);
          if (!f || warmed[id]) return;
          warmed[id] = true;
          try { var r = root.fetch(AUDIO_BASE + f); if (r && r.catch) r.catch(function () { warmed[id] = false; }); } catch (e) { warmed[id] = false; }
        });
      });
    }
    function preloadNext(i) {   // the next scene's picture, for the way the screen is held now; never blocks anything
      var b = beats[i + 1]; if (!b) return;
      var pic = pictureOf(b, files);
      if (pic) { var im = new root.Image(); im.src = pic.file; }
      preloadVoice(i + 1); preloadVoice(i + 2);
    }

    var finishFn;
    var done = new Promise(function (resolve) { finishFn = resolve; });
    var core = createCore({
      // `voice` is the page's own (a top-level const of app.js, not a property of window)
      play: function (ids, cb) { return (typeof voice !== 'undefined' && voice && voice.play) ? voice.play(ids, cb) : { via: 'none' }; },
      stop: function () { if (typeof voice !== 'undefined' && voice && voice.stop) voice.stop(); },
      textOf: textOf,
      setTimeout: function (fn, ms) { return root.setTimeout(fn, ms); }, clearTimeout: function (t) { root.clearTimeout(t); },
      now: function () { return Date.now(); }, hidden: function () { return doc.hidden; }
    });

    var holdTimer = null;
    function cancelHold() { if (holdTimer !== null) { root.clearTimeout(holdTimer); holdTimer = null; } if (skip) skip.classList.remove('holding'); }
    function onResize() { if (shownBeat) { var d = pictureOf(shownBeat, files); if (d && img.getAttribute('data-art') !== d.id) show(shownBeat); } }
    root.addEventListener('resize', onResize);

    function cleanup(res) {
      cancelHold(); root.removeEventListener('resize', onResize);
      img.onload = img.onerror = null;
      if (el.parentNode) el.parentNode.removeChild(el);
      doc.documentElement.classList.remove('sp-open');
      if (current && current.el === el) current = null;
      finishFn(res);
    }

    el.querySelector('.sp-prev').onclick = function () { core.prev(); };
    el.querySelector('.sp-say').onclick = function () { core.replay(); };
    el.querySelector('.sp-next').onclick = function () { core.next(); };
    if (skip) {
      // the skip control must be HELD (a tap by a small finger must not end the story); a click with no pointer (keyboard, screen reader) skips at once
      skip.addEventListener('pointerdown', function (e) {
        cancelHold(); skip.classList.add('holding');
        holdTimer = root.setTimeout(function () { holdTimer = null; skip.classList.remove('holding'); core.skip(); }, SKIP_HOLD_MS);
        if (e.preventDefault) e.preventDefault();
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { skip.addEventListener(n, cancelHold); });
      skip.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      skip.addEventListener('click', function (e) { if (e.detail === 0) core.skip(); });
    }

    current = { core: core, el: el };
    core.start(beats, { startAt: o.startAt, holdAfterVoice: o.holdAfterVoice, waitAtEnd: o.waitAtEnd }, {
      onAct: function (i, b) { show(b); preloadNext(i); if (o.onAct) o.onAct(i, b); },
      onLine: function (i, li, line) { cap.textContent = (line && (line.text || textOf(line.id))) || ''; },
      onEnd: function (res) { cleanup(res); }
    });
    return done;
  }

  return { createCore: createCore, play: play, stop: stop, SKIP_HOLD_MS: SKIP_HOLD_MS };
});
