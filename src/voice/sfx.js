/* Short sound effects, made on the spot with Web Audio (placeholders: real sound files replace them later; the ids
   stay). Quiet and soft on purpose: a two-note wooden "hm?" for a wrong answer, a small rising chime for a right one.
   Never throws, never writes to storage. If audio is not available it does nothing; the screen and the voice carry
   the message. LE.sfx.log keeps the ids played, for tests.

   Also here, for the rhythm levels and the gem ceremony (no voice, no words, nothing a child has to read):
   - the three beats of a rhythm: sfx.beat.drum (a low round thump), sfx.beat.bell (two bright high partials that ring),
     sfx.beat.clap (two quick bursts of noise);
   - the three calls of an animal: sfx.call.owl (two slow low hoots), sfx.call.frog (three quick croaks, rough),
     sfx.call.dog (two sharp barks). A call is only a sound: it never says the animal's name (nothing here speaks), and
     the three differ in wave, pitch, count and rhythm (see SIGNATURES), so a child can tell them apart blindfold;
   - sfx.train.chug (playTrain): four soft chugs and a little whistle, the little train of the story house;
   - playPattern(pattern, onBeat, opts): a row of beats ('drum' | 'bell' | 'clap', 4 or 6 of them), one every STEP_MS.
     onBeat(i, kind) fires as each beat sounds, in order, so the picture can light up with the sound. opts.busy() -> true
     holds the next beat while something (the voice) is still speaking; opts.stepMs changes the step. It returns
     { stop(), done: Promise<{ played, stopped }> }; the done promise settles exactly once. Without audio the beats still
     come (silent) so the pictures light up, and play() reports false.
   Classic script: window.LE.sfx and require() in node. */
(function (root, factory) {
  var api = factory(root);
  api.create = factory;   // a fresh instance on another root (tests)
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.sfx = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var STEP_MS = 650;
  var BUSY_RETRY_MS = 120, BUSY_MAX_MS = 8000;

  // a note: { f, f2?, t, d, type?, g? }  f -> f2 glides; t = start (s), d = length (s), g = loudness (default 0.06)
  // a noise burst: { noise: true, f (centre of the band, Hz), q?, t, d, g? }
  var SOUNDS = {
    'sfx.feedback.try-again': [{ f: 392, t: 0, d: 0.16 }, { f: 330, t: 0.14, d: 0.22 }],
    'sfx.feedback.success': [{ f: 523, t: 0, d: 0.14 }, { f: 659, t: 0.12, d: 0.14 }, { f: 784, t: 0.24, d: 0.26 }],
    // the rhythm
    'sfx.beat.drum': [{ f: 170, f2: 62, t: 0, d: 0.26, g: 0.2 }, { f: 85, f2: 50, t: 0, d: 0.22, g: 0.1 }],
    'sfx.beat.bell': [{ f: 988, t: 0, d: 0.7, g: 0.07 }, { f: 1480, t: 0, d: 0.55, g: 0.05 }, { f: 2490, t: 0, d: 0.25, g: 0.02 }],
    'sfx.beat.clap': [{ noise: true, f: 1700, q: 0.8, t: 0, d: 0.05, g: 0.22 }, { noise: true, f: 1300, q: 0.8, t: 0.07, d: 0.09, g: 0.18 }],
    // the animals
    'sfx.call.owl': [{ f: 430, f2: 360, t: 0, d: 0.34, g: 0.09 }, { f: 430, f2: 340, t: 0.5, d: 0.42, g: 0.09 }],
    'sfx.call.frog': [{ f: 150, f2: 210, t: 0, d: 0.1, type: 'sawtooth', g: 0.05 }, { f: 150, f2: 210, t: 0.15, d: 0.1, type: 'sawtooth', g: 0.05 },
      { f: 140, f2: 190, t: 0.3, d: 0.14, type: 'sawtooth', g: 0.05 }],
    'sfx.call.dog': [{ f: 340, f2: 230, t: 0, d: 0.15, type: 'sawtooth', g: 0.06 }, { noise: true, f: 900, q: 1, t: 0, d: 0.08, g: 0.08 },
      { f: 340, f2: 220, t: 0.28, d: 0.17, type: 'sawtooth', g: 0.06 }, { noise: true, f: 900, q: 1, t: 0.28, d: 0.08, g: 0.08 }]
  };
  // the little train: four chugs (noise bursts) and a short whistle (two high notes)
  SOUNDS['sfx.train.chug'] = [{ noise: true, f: 320, q: 0.7, t: 0, d: 0.13, g: 0.2 }, { noise: true, f: 320, q: 0.7, t: 0.3, d: 0.13, g: 0.2 }, { noise: true, f: 320, q: 0.7, t: 0.6, d: 0.13, g: 0.2 },
    { noise: true, f: 320, q: 0.7, t: 0.9, d: 0.13, g: 0.2 }, { f: 880, f2: 940, t: 1.3, d: 0.18, g: 0.06 }, { f: 1175, f2: 1175, t: 1.55, d: 0.3, g: 0.06 }];
  // the shaker of chapter 6 (level 2): a shake is a row of short noise bursts, a little uneven (the same row every time). Rice: many very small, high and soft; beans: fewer,
  // lower and a little louder; pebbles: few hard knocks, low and loud; shells: a bright clatter, loud. The two soft ones sit well under the two loud ones (tests/browser/check-shaker-sound.js).
  // Feathers and cotton make no sound at all: there is no id for them.
  function shakeRow(n, span, o) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var jitter = ((i * 7919) % 13) / 13 - 0.5;   // 0.5 .. -0.5, fixed
      var t = Math.max(0, (i / n) * span + jitter * (span / n) * 0.9);
      var g = o.g * (0.75 + 0.25 * (((i * 31) % 7) / 6));
      out.push({ noise: true, f: o.f * (0.9 + 0.2 * (((i * 17) % 5) / 4)), q: o.q, t: t, d: o.d, g: g });
      if (o.low) out.push({ f: o.low, f2: o.low * 0.6, t: t, d: o.d * 1.4, g: o.g * 0.55 });
    }
    return out;
  }
  SOUNDS['sfx.shaker.rice'] = shakeRow(18, 0.75, { f: 5200, q: 1.1, d: 0.035, g: 0.05 });
  SOUNDS['sfx.shaker.bean'] = shakeRow(10, 0.75, { f: 2300, q: 1.2, d: 0.05, g: 0.075 });
  SOUNDS['sfx.shaker.stone'] = shakeRow(7, 0.75, { f: 900, q: 1.3, d: 0.07, g: 0.3, low: 180 });
  SOUNDS['sfx.shaker.shell'] = shakeRow(24, 0.75, { f: 3300, q: 0.9, d: 0.045, g: 0.12 });
  // the four instruments of the song (chapter 6, level 3): bell and shaker are soft, drum and clap are loud. Told apart by pitch (bell high with a ring, drum low),
  // texture (the two noises: a rustle that goes on, two quick slaps) and length (the bell rings longest, the clap is shortest).
  SOUNDS['sfx.song.bell'] = [{ f: 1318, t: 0, d: 0.7, g: 0.07 }, { f: 1976, t: 0, d: 0.55, g: 0.05 }, { f: 3322, t: 0, d: 0.25, g: 0.02 }];
  SOUNDS['sfx.song.shaker'] = shakeRow(14, 0.42, { f: 5200, q: 1.1, d: 0.04, g: 0.05 });
  SOUNDS['sfx.song.drum'] = [{ f: 150, f2: 55, t: 0, d: 0.26, g: 0.2 }, { f: 80, f2: 48, t: 0, d: 0.22, g: 0.1 }];
  SOUNDS['sfx.song.clap'] = [{ noise: true, f: 1900, q: 0.8, t: 0, d: 0.04, g: 0.22 }, { noise: true, f: 1500, q: 0.8, t: 0.06, d: 0.07, g: 0.18 }];
  SOUNDS['sfx.shaker.put'] = [{ f: 330, f2: 220, t: 0, d: 0.09, g: 0.1 }];   // a thing drops into the shaker
  SOUNDS['sfx.shaker.pour'] = [{ noise: true, f: 1400, q: 0.5, t: 0, d: 0.28, g: 0.08 }];   // it is poured out again
  var BEATS = { drum: 'sfx.beat.drum', bell: 'sfx.beat.bell', clap: 'sfx.beat.clap' };
  var CALLS = { owl: 'sfx.call.owl', frog: 'sfx.call.frog', dog: 'sfx.call.dog' };

  var ctx = null;
  var log = [];

  function context() {
    if (ctx) return ctx;
    var C = root.AudioContext || root.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    return ctx;
  }

  function noiseBuffer(c, seconds) {
    var n = Math.max(1, Math.floor(c.sampleRate * seconds || 8000)), b = c.createBuffer(1, n, c.sampleRate || 8000), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  // the music (LE.bgm) is held down while a sound of the game plays, so a call, a train or a beat is heard alone; every hold has its own tag and ends by itself
  var holdN = 0;
  function holdBgm(ms) {
    var B = root.LE && root.LE.bgm;
    if (!B || !B.hold || !root.setTimeout) return function () {};
    var tag = 'sfx' + (++holdN), done = false;
    function release() { if (done) return; done = true; try { B.release(tag); } catch (e) { /* none */ } }
    try { B.hold(tag); } catch (e) { return function () {}; }
    if (ms > 0) root.setTimeout(release, ms);
    return release;
  }

  // The clues a child has to hear (the call at the door, the little train) are made louder than the small jingles: measured against the recorded voice (mean about
  // -18 dB, peak about -2.5 dB) the calls were 14 dB under it (mean -32 dB, peak -21 dB) and hard to hear next to it; the beats of the rhythm levels likewise. Peaks stay under -5 dB.
  var BOOST = { 'sfx.call.owl': 4, 'sfx.call.frog': 6, 'sfx.call.dog': 6, 'sfx.train.chug': 5, 'sfx.beat.drum': 1.5, 'sfx.beat.bell': 4, 'sfx.beat.clap': 5,
    'sfx.song.bell': 0.95, 'sfx.song.shaker': 5.25, 'sfx.song.drum': 1.3, 'sfx.song.clap': 5.8, 'sfx.shaker.rice': 7.2, 'sfx.shaker.bean': 7.2, 'sfx.shaker.stone': 2.16, 'sfx.shaker.shell': 8.8 };   // (the shaker: the soft pair 8 dB or more under the loud pair, the loud pair under the loudest sound above; measured, tests/browser/check-shaker-sound.js)
  function boost(id) { return BOOST[id] || 1; }

  function play(id, delay, keep) {
    log.push(id);
    try {
      var notes = SOUNDS[id];
      var c = notes && context();
      if (!c) return false;
      if (c.state === 'suspended' && c.resume) c.resume();
      var now = c.currentTime + (delay > 0 ? delay : 0);   // delay: seconds on the audio clock (a song is scheduled on it, never with timers)
      holdBgm(Math.ceil(notes.reduce(function (m, n) { return Math.max(m, n.t + n.d); }, 0) * 1000) + 250);
      notes.forEach(function (n) {
        var g = c.createGain(), peak = (n.g || 0.06) * boost(id), src;
        g.gain.setValueAtTime(0.0001, now + n.t);
        g.gain.exponentialRampToValueAtTime(peak, now + n.t + Math.min(0.02, n.d / 3));
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
        if (n.noise) {
          src = c.createBufferSource();
          src.buffer = noiseBuffer(c, n.d + 0.05);
          var f = c.createBiquadFilter();
          f.type = 'bandpass'; f.frequency.value = n.f; if (n.q) f.Q.value = n.q;
          src.connect(f); f.connect(g);
        } else {
          src = c.createOscillator();
          src.type = n.type || 'sine';
          src.frequency.setValueAtTime(n.f, now + n.t);
          if (n.f2) src.frequency.exponentialRampToValueAtTime(n.f2, now + n.t + n.d);
          src.connect(g);
        }
        g.connect(c.destination);
        src.start(now + n.t);
        src.stop(now + n.t + n.d + 0.05);
        if (keep) keep.push(src);
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  // One animal call by its short name; a name that is not one of the three plays nothing. Nothing is spoken.
  function playCall(name) {
    var id = Object.prototype.hasOwnProperty.call(CALLS, name) ? CALLS[name] : null;
    if (!id) { log.push('sfx.call.' + name); return false; }
    return play(id);
  }
  function playTrain() { return play('sfx.train.chug'); }
  function playBeat(kind) {
    var id = Object.prototype.hasOwnProperty.call(BEATS, kind) ? BEATS[kind] : null;
    if (!id) { log.push('sfx.beat.' + kind); return false; }
    return play(id);
  }

  // What tells the three calls apart: wave, pitch band (Hz), how many sounds and when the second one comes. For tests and for the artist.
  function signature(id) {
    var notes = SOUNDS[id] || [], tones = notes.filter(function (n) { return !n.noise; });
    var fs = tones.map(function (n) { return n.f; });
    return {
      wave: tones.length ? (tones[0].type || 'sine') : 'noise',
      low: fs.length ? Math.min.apply(null, fs) : 0, high: fs.length ? Math.max.apply(null, fs) : 0,
      count: tones.length, noise: notes.length - tones.length,
      gap: tones.length > 1 ? Math.round((tones[1].t - tones[0].t) * 100) / 100 : 0,
      length: Math.round(notes.reduce(function (m, n) { return Math.max(m, n.t + n.d); }, 0) * 100) / 100
    };
  }

  // A row of beats. pattern: array of 'drum' | 'bell' | 'clap'. See the comment at the top.
  function playPattern(pattern, onBeat, opts) {
    opts = opts || {};
    var list = Array.isArray(pattern) ? pattern.slice() : [];
    var step = typeof opts.stepMs === 'number' && opts.stepMs > 0 ? opts.stepMs : STEP_MS;
    var setT = root.setTimeout ? root.setTimeout.bind(root) : setTimeout, clearT = root.clearTimeout ? root.clearTimeout.bind(root) : clearTimeout;
    var i = 0, timer = null, over = false, played = 0, finish, waited = 0;
    var done = new Promise(function (res) { finish = res; });
    var releaseBgm = holdBgm(0);   // the whole row is one hold (between two beats the music does not come back)
    function end(stopped) { if (over) return; over = true; root.setTimeout(releaseBgm, 300); if (timer !== null) { clearT(timer); timer = null; } finish({ played: played, stopped: !!stopped }); }
    function tick() {
      timer = null;
      if (over) return;
      if (i >= list.length) { end(false); return; }
      if (typeof opts.busy === 'function' && waited < BUSY_MAX_MS) {   // the voice is still speaking: the next beat waits (a voice that never ends is not waited for forever)
        var b = false;
        try { b = !!opts.busy(); } catch (e) { b = false; }
        if (b) { waited += BUSY_RETRY_MS; timer = setT(tick, BUSY_RETRY_MS); return; }
      }
      waited = 0;
      var kind = list[i], at = i; i += 1;
      playBeat(kind);   // false without audio: the beat still comes, silent
      played += 1;
      try { if (typeof onBeat === 'function') onBeat(at, kind); } catch (e) { /* a picture that cannot light up must not stop the rhythm */ }
      if (over) return;
      timer = setT(tick, i >= list.length ? Math.min(step, 400) : step);
    }
    tick();   // the first beat sounds in this very call (a phone lets a sound out only inside the press that asked for it)
    return { stop: function () { end(true); }, done: done };
  }

  // A song: a list of sound ids (null = a cell with nothing in it, silent), one every `step` seconds, all scheduled at once on the audio clock (the beat is as steady as the
  // clock, whatever the page is busy with). onCell(i) is called when the cell i's turn comes (found out by watching the same clock, one frame at a time), onEnd() after the last.
  // Without sound (no audio, or a context the browser has not let start) the same turns come from the page's own clock, silent. Returns { stop() }.
  function playSong(list, opts) {
    opts = opts || {};
    var step = opts.step > 0 ? opts.step : 0.55, n = list.length, over = false, kept = [], raf = null;
    var perf = root.performance && root.performance.now ? function () { return root.performance.now() / 1000; } : function () { return Date.now() / 1000; };
    var c = null;
    try { c = context(); if (c && c.state === 'suspended' && c.resume) c.resume(); } catch (e) { c = null; }
    var useAudio = !!(c && c.state === 'running');
    var lead = 0.06;   // the first cell starts a moment after the press, so the lights and the sound begin together
    var t0 = useAudio ? c.currentTime + lead : perf() + lead;
    var clock = useAudio ? function () { return c.currentTime; } : perf;
    var releaseBgm = holdBgm(0);
    if (useAudio) list.forEach(function (id, i) { if (id) play(id, lead + i * step, kept); });
    else list.forEach(function (id) { if (id) log.push(id); });
    var lit = -1;
    var raf_ = root.requestAnimationFrame ? root.requestAnimationFrame.bind(root) : function (f) { return root.setTimeout(f, 16); };
    var caf_ = root.cancelAnimationFrame ? root.cancelAnimationFrame.bind(root) : root.clearTimeout;
    function end(stopped) {
      if (over) return;
      over = true;
      if (raf !== null) { caf_(raf); raf = null; }
      if (stopped) kept.forEach(function (s) { try { s.stop(0); } catch (e) { /* already over */ } });
      root.setTimeout(releaseBgm, stopped ? 0 : 500);
      if (!stopped && typeof opts.onEnd === 'function') { try { opts.onEnd(); } catch (e) { /* none */ } }
    }
    function frame() {
      raf = null;
      if (over) return;
      var t = clock() - t0, i = Math.min(n - 1, Math.floor(t / step));
      if (t >= 0 && i !== lit) { lit = i; try { if (typeof opts.onCell === 'function') opts.onCell(i); } catch (e) { /* a picture that cannot light up must not stop the song */ } }
      if (t >= n * step) { end(false); return; }
      raf = raf_(frame);
    }
    raf = raf_(frame);
    return { stop: function () { end(true); }, steps: n, step: step };
  }

  return {
    play: play, playSong: playSong, playCall: playCall, playTrain: playTrain, playBeat: playBeat, playPattern: playPattern, signature: signature,
    log: log, ids: function () { return Object.keys(SOUNDS); }, CALLS: CALLS, BEATS: BEATS, STEP_MS: STEP_MS
  };
});
