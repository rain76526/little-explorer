/* Background music, the page part (rules are in bgm-core.js). Loaded on the first tap by bgm-boot.js, which also creates and unlocks the
   AudioContext inside that tap (a phone allows it only there) and hands it over: LE.bgmImpl.start(ctx, handlers).
   One song at a time in memory: the decoded song of the current place; during a change of place the old one is still there while it fades out.
   Never throws and never writes to the page: no file, a failed download, a failed decode or no Web Audio means no music and nothing else.
   env (all optional, for tests): { fetch, now, setInterval, clearInterval, voiceBusy(), doc }. Classic script: window.LE.bgmImpl. */
(function (root) {
  'use strict';
  var LE = root.LE = root.LE || {}, core = LE.bgmCore;
  if (!core) return;

  function create(ctx, model, env) {
    env = env || {};
    var C = core.CONF, fetchFn = env.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null);
    var nowFn = env.now || function () { return Date.now(); };
    var setI = env.setInterval || root.setInterval.bind(root), clearI = env.clearInterval || root.clearInterval.bind(root);
    var voiceBusy = env.voiceBusy || function () { return !!(LE.voice && LE.voice.busy && LE.voice.busy()); };
    var cur = null;          // { id, buffer, src, fade, lvl, level, gain } the song that is (or is getting) on
    var old = [];            // songs fading out
    var loading = null;      // { id } the one being fetched
    var timer = null, disposed = false, log = [];
    var base = env.base || '';

    function ramp(param, to, seconds) {
      var t = ctx.currentTime;
      try { param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(to, t + Math.max(0.02, seconds)); } catch (e) { /* ignore */ }
    }
    function drop(song, afterS) {
      if (!song) return;
      old.push(song);
      ramp(song.fade.gain, 0, afterS);
      var done = function () { try { song.src.stop(); } catch (e) { /* ignore */ } try { song.src.disconnect(); song.fade.disconnect(); song.lvl.disconnect(); } catch (e) { /* ignore */ } song.buffer = null; var i = old.indexOf(song); if (i !== -1) old.splice(i, 1); };
      var st = env.setTimeout || root.setTimeout.bind(root); st(done, afterS * 1000 + 100);
    }

    function startSong(track, buffer) {
      var pts = core.loopPoints(track);
      var src = ctx.createBufferSource(), fade = ctx.createGain(), lvl = ctx.createGain();
      src.buffer = buffer;
      if (pts.once) src.loop = false; else { src.loop = true; src.loopStart = pts.start; src.loopEnd = Math.min(pts.end, buffer.duration); }
      fade.gain.value = 0; lvl.gain.value = 0;
      src.connect(fade); fade.connect(lvl); lvl.connect(ctx.destination);
      src.start(0, pts.offset);
      cur = { id: track.id, buffer: buffer, src: src, fade: fade, lvl: lvl, level: null, gain: 0 };
      log.push('start ' + track.id);
    }

    function load(track) {
      if (loading && loading.id === track.id) return;
      if (!fetchFn || !model.canLoad(track.id, nowFn())) return;
      var mine = loading = { id: track.id };
      fetchFn(base + track.file).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (res, rej) { var p = ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); }); })
        .then(function (buffer) {
          if (loading === mine) loading = null;
          if (disposed || cur && cur.id === track.id) return;
          var d = model.decide(nowFn());
          if (d.track !== track.id) return;             // the child has moved on: the result is dropped
          startSong(track, buffer); apply(d, true);
        })
        .catch(function (e) { if (loading === mine) loading = null; model.failed(track.id, nowFn()); log.push('failed ' + track.id + ' ' + (e && e.message || e)); });
    }

    function apply(d, force) {
      if (disposed) return;
      if (cur && d.track !== cur.id) { drop(cur, (core.TRACKS[cur.id] && core.TRACKS[cur.id].fadeOutS) || C.FADE_OUT_S); cur = null; }
      if (d.track && !cur && d.play) { var tr = core.TRACKS[d.track]; if (tr) load(tr); }
      if (cur) {
        if (d.play) {
          if (force || cur.level !== d.level || cur.gain !== d.gain) {
            var first = cur.level === null;
            cur.level = d.level; cur.gain = d.gain;
            ramp(cur.lvl.gain, d.gain, first ? 0.05 : d.seconds);
            if (first) ramp(cur.fade.gain, 1, C.FADE_IN_S);
          }
        } else if (cur.level !== 'off') { cur.level = 'off'; cur.gain = 0; ramp(cur.lvl.gain, 0, d.seconds); }
      }
    }

    function tick() {
      model.voice(voiceBusy(), nowFn());
      apply(model.decide(nowFn()));
    }
    function startTimer() { if (timer === null) timer = setI(tick, C.POLL_MS); }
    function stopTimer() { if (timer !== null) { clearI(timer); timer = null; } }

    function refresh() {
      var d = model.decide(nowFn());
      // the page is hidden or the music is off: stop the clock and the polling; the context sleeps
      if (model.state.hidden || !model.state.on) { apply(d); stopTimer(); try { ctx.suspend(); } catch (e) { /* ignore */ } return; }
      try { ctx.resume(); } catch (e) { /* ignore */ }
      startTimer(); tick();
    }

    var api = {
      model: model,
      screen: function (info) { model.screen(info); refresh(); },
      setOn: function (v) { model.setOn(v); if (!v) { apply(model.decide(nowFn())); setTimeout(function () { if (!model.state.on) refresh(); }, C.MUTE_S * 1000 + 50); } else refresh(); },
      hold: function (t) { model.hold(t); tick(); }, release: function (t) { model.release(t); tick(); },
      setHidden: function (h) { model.setHidden(h); refresh(); },
      memory: function () { return { current: cur ? cur.id : null, fading: old.length, decodedSongs: (cur && cur.buffer ? 1 : 0) + old.filter(function (o) { return o.buffer; }).length }; },
      log: function () { return log.slice(); },
      // what is going on in the audio graph right now (tests, and the parent page may show it): the context, the song, the live gain values
      state: function () { return { ctx: ctx.state, looping: cur ? cur.src.loop : null, song: cur ? cur.id : null, level: cur ? cur.level : null, gain: cur ? cur.lvl.gain.value : null, fade: cur ? cur.fade.gain.value : null, loop: cur ? { start: cur.src.loopStart, end: cur.src.loopEnd, buffer: cur.buffer ? cur.buffer.duration : null } : null, timer: timer !== null }; },
      dispose: function () { disposed = true; stopTimer(); apply({ track: null, play: false, seconds: 0.05 }); }
    };
    model.start();
    return api;
  }

  LE.bgmImpl = { create: create };
})(typeof globalThis !== 'undefined' ? globalThis : this);
