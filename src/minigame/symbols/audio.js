/* The recordings of the symbol practice: which files exist (the list made by tools/build-audio-manifest.js), loading a group's files before a round,
   and playing them. Only Ryder's recordings play here: there is no machine voice behind this file. A file that is not on the list, or that cannot be
   loaded, simply means the group is not offered (the screen asks `ready` before it starts a round).
   LE.minigame.symbolAudio:
     list(name)                      the file names the list of `name` ('zhuyin' or 'english') holds
     has(name)(file)                 a function: is this file on the list
     ready(name, files, cb(ok))      loads every file; ok is false when any is missing or broken (or slow: 6 s)
     play(name, files, onEnd)        plays the files one after another (a new play stops the old one); onEnd is called when the last one ends (or at once when nothing can play)
     stop()
   Classic script. */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  LE.minigame = LE.minigame || {};
  const DIR = { zhuyin: 'assets/audio/zh-TW/zhuyin/', english: 'assets/audio/zh-TW/english/' };
  const LOAD_MS = 6000;
  let el = null, gen = 0;
  const list = (name) => { const m = LE.audioManifest && LE.audioManifest[name]; return m && Array.isArray(m.files) ? m.files : []; };
  const has = (name) => { const s = new Set(list(name)); return (f) => s.has(f); };
  function audio() { if (!el) { try { el = new Audio(); el.preload = 'auto'; } catch (e) { el = null; } } return el; }
  function stop() { gen++; if (el) { try { el.pause(); el.onended = null; el.onerror = null; el.onloadedmetadata = null; } catch (e) { /* nothing playing */ } } }
  function ready(name, files, cb) {
    const base = DIR[name] || '', pending = new Set(files); let finished = false;
    const fin = (ok) => { if (finished) return; finished = true; clearTimeout(timer); cb(ok); };
    const timer = setTimeout(() => fin(false), LOAD_MS);
    if (!files.length) { fin(true); return; }
    files.forEach((f) => {
      let a; try { a = new Audio(); } catch (e) { fin(false); return; }
      a.preload = 'auto';
      a.addEventListener('canplaythrough', () => { pending.delete(f); if (!pending.size) fin(true); }, { once: true });
      a.addEventListener('error', () => fin(false), { once: true });
      a.src = base + f; try { a.load(); } catch (e) { /* the error event tells */ }
    });
  }
  function play(name, files, onEnd) {
    stop(); const my = gen, base = DIR[name] || '', a = audio();
    try { if (LE.voice && LE.voice.stop) LE.voice.stop(); } catch (e) { /* a voice that cannot stop */ }
    const done = () => { if (my === gen && onEnd) { const f = onEnd; onEnd = null; f(); } };
    if (!a || !files.length) { setTimeout(done, 0); return; }
    let i = 0, cap = null;
    // a recording that stops half way (a device that drops the "ended" event) is counted as said after its length and 2 s (8 s when its length is not known): the next one goes on
    const arm = (ms) => { clearTimeout(cap); cap = setTimeout(() => { cap = null; if (my === gen && !document.hidden) next(); else if (my === gen) arm(1000); }, ms); };
    const next = () => {
      clearTimeout(cap); cap = null;
      if (my !== gen) return;
      if (i >= files.length) { done(); return; }
      a.onended = next; a.onerror = next;
      a.onloadedmetadata = () => { if (my === gen && a.duration > 0 && isFinite(a.duration)) arm(a.duration * 1000 + 2000); };
      a.src = base + files[i++];
      arm(8000);
      const p = a.play(); if (p && p.catch) p.catch(next);
    };
    next();
  }
  LE.minigame.symbolAudio = { list, has, ready, play, stop, _dir: DIR };
})();
