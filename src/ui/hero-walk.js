/* The explorer on the map. walkTo(x, y) sends her to a point (percent of the map): the four walking frames change every 120 ms,
   the position glides for a time that follows the distance (350..900 ms, ease in and out), the picture is mirrored when she
   walks to the left, and when she reaches a place she cheers for 600 ms and then stands again. A new walk while one is going
   starts from where she is now (nothing is queued). With motion off (reduced motion, weak device) she does not cycle frames
   or glide: she is put there in 120 ms, still cheers on arrival (one picture, no animation). If any frame cannot be loaded
   the whole set is given up and the old single drawing is used, with the old short glide.
   The rules live in create(); mount() connects them to the page (#hero, #map). Nothing here decides what the map taps do.
   Classic script: window.LE.hero (mount result) and window.LE.heroWalk (create) and require() in node. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {};
    root.LE.heroWalk = api;
    if (typeof document !== 'undefined') api.autoMount(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var FRAMES = ['walk-1', 'walk-2', 'walk-3', 'walk-4'];
  var FRAME_MS = 120, CHEER_MS = 600, SPEED = 260, MIN_MS = 350, MAX_MS = 900, STILL_MS = 120, SETTLE_MS = 80;

  function duration(distPx) { return Math.max(MIN_MS, Math.min(MAX_MS, Math.round(distPx / SPEED * 1000))); }

  // deps: { curPos() -> {x, y} percent now (also mid-glide), size() -> {w, h} px of the map, motionOn(), setFrame(name), setFlip(bool),
  //         setPos(x, y, ms), timers: { setTimeout, clearTimeout, setInterval, clearInterval } }
  function create(deps) {
    var T = deps.timers, tick = null, end = null, cheerEnd = null, flip = false, broken = false, n = 0;
    function stopAll() {
      if (tick !== null) { T.clearInterval(tick); tick = null; }
      if (end !== null) { T.clearTimeout(end); end = null; }
      if (cheerEnd !== null) { T.clearTimeout(cheerEnd); cheerEnd = null; }
    }
    function arrive(cheer) {
      if (tick !== null) { T.clearInterval(tick); tick = null; }
      end = null;
      if (cheer) { deps.setFrame('cheer'); cheerEnd = T.setTimeout(function () { cheerEnd = null; deps.setFrame('stand'); }, CHEER_MS); }
      else deps.setFrame('stand');
    }
    // opts.cheer: cheer on arrival (a place), not for bare ground
    function walkTo(x, y, opts) {
      var cheer = !!(opts && opts.cheer);
      stopAll();
      var cur = deps.curPos(), sz = deps.size();
      var dx = (x - cur.x) / 100 * sz.w, dy = (y - cur.y) / 100 * sz.h, dist = Math.sqrt(dx * dx + dy * dy);
      if (broken) { deps.setPos(x, y, 250); return { ms: 250, mode: 'old' }; }
      if (Math.abs(dx) > 2) { flip = dx < 0; deps.setFlip(flip); }
      if (dist < 4) { deps.setPos(x, y, 0); arrive(cheer); return { ms: 0, mode: 'there' }; }
      if (!deps.motionOn()) {
        deps.setFrame('stand');
        deps.setPos(x, y, STILL_MS);
        end = T.setTimeout(function () { arrive(cheer); }, STILL_MS + SETTLE_MS);
        return { ms: STILL_MS, mode: 'still' };
      }
      var ms = duration(dist);
      n = 0; deps.setFrame(FRAMES[0]);
      tick = T.setInterval(function () { n = (n + 1) % FRAMES.length; deps.setFrame(FRAMES[n]); }, FRAME_MS);
      deps.setPos(x, y, ms);
      end = T.setTimeout(function () { arrive(cheer); }, ms + SETTLE_MS);
      return { ms: ms, mode: 'walk' };
    }
    // a frame could not be loaded: stop everything and use the old drawing from now on
    function giveUp() { stopAll(); broken = true; deps.setFrame('old'); deps.setFlip(false); }
    return { walkTo: walkTo, giveUp: giveUp, isBroken: function () { return broken; }, flipped: function () { return flip; }, busy: function () { return tick !== null || end !== null; } };
  }

  // ---- the page ----
  function mount(win) {
    var doc = win.document, hero = doc.getElementById('hero'), map = doc.getElementById('map');
    if (!hero || !map) return null;
    var img = hero.querySelector('img');
    if (!img) return null;
    var LE = win.LE || {}, art = LE.art && LE.art.files, oldSrc = img.getAttribute('src'), oldAlt = img.getAttribute('alt');
    var ids = ['hero.stand', 'hero.cheer'].concat(FRAMES.map(function (f) { return 'hero.' + f; }));
    var ready = !!art && ids.every(function (id) { return Object.prototype.hasOwnProperty.call(art, id); });
    var oldWidth = img.getAttribute('width'), oldHeight = img.getAttribute('height');
    function file(id) { return art[id].file; }

    var ctl = create({
      curPos: function () {
        var r = map.getBoundingClientRect(), h = hero.getBoundingClientRect();
        if (!r.width || !r.height) return { x: parseFloat(hero.style.left) || 50, y: parseFloat(hero.style.top) || 80 };
        return { x: (h.left + h.width / 2 - r.left) / r.width * 100, y: (h.top + h.height / 2 - r.top) / r.height * 100 };
      },
      size: function () { var r = map.getBoundingClientRect(); return { w: r.width || 1, h: r.height || 1 }; },
      motionOn: function () { return typeof motion !== 'undefined' && motion.motionOn ? !!motion.motionOn() : true; },
      setFrame: function (name) {
        if (name === 'old') { img.classList.remove('hero-img', 'flip'); img.setAttribute('src', oldSrc); if (oldWidth) img.setAttribute('width', oldWidth); return; }
        if (!ready || ctl.isBroken()) return;
        var id = 'hero.' + name;
        if (img.dataset.frame !== name) { img.dataset.frame = name; img.setAttribute('src', file(id)); }
      },
      setFlip: function (f) { img.classList.toggle('flip', !!f); },
      setPos: function (x, y, ms) {
        hero.style.transition = ms > 0 ? 'left ' + ms + 'ms ease-in-out, top ' + ms + 'ms ease-in-out' : 'none';
        hero.style.left = x + '%'; hero.style.top = y + '%';
      },
      timers: { setTimeout: function (f, ms) { return win.setTimeout(f, ms); }, clearTimeout: function (t) { win.clearTimeout(t); }, setInterval: function (f, ms) { return win.setInterval(f, ms); }, clearInterval: function (t) { win.clearInterval(t); } }
    });

    function fail() { if (!ctl.isBroken()) { ctl.giveUp(); hero.classList.add('hero-old'); } }
    if (ready) {
      var st = art['hero.stand'];
      img.classList.add('hero-img'); img.dataset.frame = 'stand';
      img.setAttribute('src', st.file); img.setAttribute('width', st.w); img.setAttribute('height', st.h);
      img.addEventListener('error', fail);
      // every frame must load, or the whole set is given up (no half set that changes style while she walks)
      ids.forEach(function (id) { var im = new win.Image(); im.onerror = fail; im.src = art[id].file; (mount.held = mount.held || []).push(im); });
    } else hero.classList.add('hero-old');
    img.setAttribute('alt', oldAlt || '探險家');
    return ctl;
  }

  function autoMount(win) {
    try { win.LE.hero = mount(win); } catch (e) { win.LE.hero = null; }
  }

  return { create: create, duration: duration, mount: mount, autoMount: autoMount, FRAMES: FRAMES, FRAME_MS: FRAME_MS, CHEER_MS: CHEER_MS, MIN_MS: MIN_MS, MAX_MS: MAX_MS, SPEED: SPEED };
});
