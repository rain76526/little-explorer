/* Background music: the part in the first download. It answers the game's calls at once (LE.bgm.screen/set/hold/release...) and keeps the latest.
   The music code and files come only after the first tap (a phone allows sound to start only inside a tap, so the AudioContext is made here, in
   that tap). No Web Audio, no files, or music switched off: nothing is fetched. Classic script: window.LE.bgm. */
(function (root) {
  'use strict';
  var LE = root.LE = root.LE || {};
  var core = null, model = null, impl = null, ctx = null, booting = false, listeners = [], pendingScreen = null, holds = {}, on = true, KEY = 'explorer-bgm';
  var doc = root.document, store = null;
  try { store = root.localStorage; } catch (e) { store = null; }
  try { var v = store && JSON.parse(store.getItem(KEY)); on = !(v && v.on === false); } catch (e) { on = true; }

  function emit() { listeners.slice().forEach(function (f) { try { f(on); } catch (e) { /* ignore */ } }); }
  function scripts(list, done) {
    var i = 0;
    (function next() {
      if (i >= list.length) { done(true); return; }
      var s = doc.createElement('script'); s.src = list[i++]; s.async = false;
      s.onload = next; s.onerror = function () { done(false); };
      doc.head.appendChild(s);
    })();
  }
  function boot() {
    if (booting || impl || !on) return;
    if (root.location && root.location.protocol === 'file:') return;   // a page opened from a file cannot fetch the songs (the browser refuses): no music, no error
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC || !doc) return;
    booting = true;
    try { ctx = new AC(); if (ctx.resume) ctx.resume(); var b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { ctx = null; booting = false; return; }
    scripts(['src/audio/bgm-core.js', 'src/audio/bgm.js'], function (ok) {
      if (!ok || !LE.bgmCore || !LE.bgmImpl) { booting = false; return; }
      try {
        core = LE.bgmCore; model = core.create({ on: on });
        impl = LE.bgmImpl.create(ctx, model);
        Object.keys(holds).forEach(function (t) { impl.hold(t); });
        if (doc.hidden) impl.setHidden(true);
        if (pendingScreen) impl.screen(pendingScreen);
      } catch (e) { impl = null; }
      booting = false;
    });
  }
  function unlock() { doc.removeEventListener('pointerdown', unlock, true); doc.removeEventListener('touchend', unlock, true); doc.removeEventListener('keydown', unlock, true); boot(); }
  if (doc) {
    doc.addEventListener('pointerdown', unlock, true); doc.addEventListener('touchend', unlock, true); doc.addEventListener('keydown', unlock, true);
    doc.addEventListener('visibilitychange', function () { if (impl) impl.setHidden(doc.hidden); });
    root.addEventListener('pagehide', function () { if (impl) impl.setHidden(true); });
    root.addEventListener('pageshow', function () { if (impl) impl.setHidden(doc.hidden); });
  }

  LE.bgm = {
    screen: function (info) { pendingScreen = info || null; if (impl) impl.screen(info); },
    isOn: function () { return on; },
    set: function (v) {
      v = !!v; if (v === on) return; on = v;
      if (core) core.writeOn(store, on); else { try { store && store.setItem(KEY, JSON.stringify({ on: on })); } catch (e) { /* ignore */ } }
      if (impl) impl.setOn(on); else if (on && doc && !booting) { unlock(); }   // switched on by a tap: this tap may start it
      emit();
    },
    toggle: function () { LE.bgm.set(!on); },
    hold: function (t) { holds[t || 'x'] = true; if (impl) impl.hold(t); },
    release: function (t) { delete holds[t || 'x']; if (impl) impl.release(t); },
    onChange: function (f) { listeners.push(f); },
    // for tests
    impl: function () { return impl; }, booted: function () { return !!impl; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
