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
  var ALL_FRAMES = ['stand', 'cheer'].concat(FRAMES);
  var BASE_SET = 'girl'; // the set the page starts with; its pictures keep their first ids (hero.stand ...)

  // The picture id of one frame of one set. The first set keeps its old ids; every other set is hero.<set>.<frame>.
  function frameId(set, name) { return set === BASE_SET ? 'hero.' + name : 'hero.' + set + '.' + name; }
  function setIds(set) { return ALL_FRAMES.map(function (f) { return frameId(set, f); }); }
  // A set can be used only when all six of its pictures are in the manifest (never a half set).
  function complete(files, set) {
    return !!files && typeof set === 'string' && /^[a-z][a-z0-9-]*$/.test(set) &&
      setIds(set).every(function (id) { return Object.prototype.hasOwnProperty.call(files, id); });
  }
  var FRAME_MS = 120, CHEER_MS = 600, SPEED = 260, MIN_MS = 350, MAX_MS = 900, STILL_MS = 120, SETTLE_MS = 80;

  var PATH_MIN_MS = 500, PATH_MAX_MS = 3000;
  // a whole walk along the roads: the speed of a single glide, but never shorter than half a second or longer than three
  function pathDuration(totalPx) { return Math.max(PATH_MIN_MS, Math.min(PATH_MAX_MS, Math.round(totalPx / SPEED * 1000))); }
  function duration(distPx) { return Math.max(MIN_MS, Math.min(MAX_MS, Math.round(distPx / SPEED * 1000))); }

  // deps: { curPos() -> {x, y} percent now (also mid-glide), size() -> {w, h} px of the map, motionOn(), setFrame(name), setFlip(bool),
  //         setPos(x, y, ms, linear), timers: { setTimeout, clearTimeout, setInterval, clearInterval } }
  function create(deps) {
    var T = deps.timers, tick = null, end = null, cheerEnd = null, flip = false, broken = false, n = 0, done = null, last = null, lastCheer = false;
    // a walk that is cut short (a new walk, a skip, cancel) never calls the old walk's onArrive
    function stopAll() {
      done = null; last = null;
      if (tick !== null) { T.clearInterval(tick); tick = null; }
      if (end !== null) { T.clearTimeout(end); end = null; }
      if (cheerEnd !== null) { T.clearTimeout(cheerEnd); cheerEnd = null; }
    }
    function arrive(cheer) {
      if (tick !== null) { T.clearInterval(tick); tick = null; }
      end = null; last = null;
      if (cheer) { deps.setFrame('cheer'); cheerEnd = T.setTimeout(function () { cheerEnd = null; deps.setFrame('stand'); }, CHEER_MS); }
      else deps.setFrame('stand');
      var f = done; done = null;
      if (f) f();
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
    // Walks along a list of points [{x, y}] (percent of the map) one after the other, at one speed for the whole way (the whole
    // walk takes PATH_MIN_MS..PATH_MAX_MS), and cheers at the last point when opts.cheer. opts.onArrive() is called once, after she
    // has arrived (and the cheer picture is up); it is not called if the walk is cut short. With motion off she is put at the last
    // point in STILL_MS; if the pictures are given up she glides there in 250 ms.
    function walkPath(points, opts) {
      opts = opts || {};
      var cheer = !!opts.cheer, pts = (points || []).filter(function (p) { return p && isFinite(p.x) && isFinite(p.y); });
      stopAll();
      if (!pts.length) { if (opts.onArrive) opts.onArrive(); return { ms: 0, mode: 'none' }; }
      var fin = pts[pts.length - 1];
      done = opts.onArrive || null; last = fin; lastCheer = cheer;
      if (broken) { deps.setPos(fin.x, fin.y, 250); end = T.setTimeout(function () { arrive(false); }, 250); return { ms: 250, mode: 'old' }; }
      var cur = deps.curPos(), sz = deps.size(), segs = [], from = cur, total = 0, k;
      for (k = 0; k < pts.length; k++) {
        var dx = (pts[k].x - from.x) / 100 * sz.w, dy = (pts[k].y - from.y) / 100 * sz.h, len = Math.sqrt(dx * dx + dy * dy);
        if (len >= 1) { segs.push({ x: pts[k].x, y: pts[k].y, dx: dx, len: len }); total += len; from = pts[k]; }
      }
      if (total < 4) { deps.setPos(fin.x, fin.y, 0); arrive(cheer); return { ms: 0, mode: 'there' }; }
      if (!deps.motionOn()) {
        deps.setFrame('stand'); deps.setPos(fin.x, fin.y, STILL_MS);
        end = T.setTimeout(function () { arrive(cheer); }, STILL_MS + SETTLE_MS);
        return { ms: STILL_MS, mode: 'still' };
      }
      var ms = pathDuration(total), i = 0;
      n = 0; deps.setFrame(FRAMES[0]);
      tick = T.setInterval(function () { n = (n + 1) % FRAMES.length; deps.setFrame(FRAMES[n]); }, FRAME_MS);
      (function step() {
        var sg = segs[i], d = Math.max(1, Math.round(ms * sg.len / total));
        if (Math.abs(sg.dx) > 2) { flip = sg.dx < 0; deps.setFlip(flip); }
        deps.setPos(sg.x, sg.y, d, true);
        i += 1;
        end = T.setTimeout(function () { if (i < segs.length) step(); else arrive(cheer); }, d + (i < segs.length ? 0 : SETTLE_MS));
      })();
      return { ms: ms, mode: 'walk', segments: segs.length };
    }
    // she stops where she is (a trip cancelled): no arrival, no cheer
    function halt() { stopAll(); if (!broken) deps.setFrame('stand'); if (deps.freeze) deps.freeze(); }
    // put her at the end of the walk now (a second tap while she walks): the same arrival as a finished walk
    function finish() {
      if (last === null) return false;
      var p = last, cheerNow = lastCheer, f = done;
      stopAll();
      deps.setPos(p.x, p.y, 0); deps.setFrame('stand');
      done = f; arrive(cheerNow);
      return true;
    }
    // a frame could not be loaded: stop everything and use the old drawing from now on
    function giveUp() { stopAll(); broken = true; deps.setFrame('old'); deps.setFlip(false); }
    return { walkTo: walkTo, walkPath: walkPath, finish: finish, halt: halt, pos: function () { return deps.curPos(); }, giveUp: giveUp, isBroken: function () { return broken; }, flipped: function () { return flip; }, busy: function () { return tick !== null || end !== null; } };
  }

  // ---- the page ----
  function mount(win) {
    var doc = win.document, hero = doc.getElementById('hero'), map = doc.getElementById('map');
    if (!hero || !map) return null;
    var img = hero.querySelector('img');
    if (!img) return null;
    var LE = win.LE || {}, art = LE.art && LE.art.files, oldSrc = img.getAttribute('src'), oldAlt = img.getAttribute('alt');
    var ids = setIds(BASE_SET);
    var ready = complete(art, BASE_SET);
    var current = BASE_SET, curFrame = 'stand', token = 0, failedSets = {};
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
        curFrame = name;
        if (img.dataset.frame !== name || img.dataset.set !== current) { img.dataset.frame = name; img.dataset.set = current; img.setAttribute('src', file(frameId(current, name))); }
      },
      setFlip: function (f) { img.classList.toggle('flip', !!f); },
      // stop a glide where it is (the position she has now becomes her place)
      freeze: function () {
        var r = map.getBoundingClientRect(), cs = win.getComputedStyle(hero);
        if (!r.width || !r.height) return;
        hero.style.transition = 'none';
        hero.style.left = (parseFloat(cs.left) / r.width * 100) + '%'; hero.style.top = (parseFloat(cs.top) / r.height * 100) + '%';
      },
      setPos: function (x, y, ms, linear) {
        var ease = linear ? 'linear' : 'ease-in-out';
        hero.style.transition = ms > 0 ? 'left ' + ms + 'ms ' + ease + ', top ' + ms + 'ms ' + ease : 'none';
        hero.style.left = x + '%'; hero.style.top = y + '%';
      },
      timers: { setTimeout: function (f, ms) { return win.setTimeout(f, ms); }, clearTimeout: function (t) { win.clearTimeout(t); }, setInterval: function (f, ms) { return win.setInterval(f, ms); }, clearInterval: function (t) { win.clearInterval(t); } }
    });

    // the first set failed: everything is given up, and the page is told so it can take back what depended on her pictures
    function fail() { if (!ctl.isBroken()) { ctl.giveUp(); hero.classList.add('hero-old'); if (typeof ctl.onSetLost === 'function') ctl.onSetLost(BASE_SET); } }
    if (ready) {
      var st = art['hero.stand'];
      img.classList.add('hero-img'); img.dataset.frame = 'stand'; img.dataset.set = current;
      img.setAttribute('src', st.file); img.setAttribute('width', st.w); img.setAttribute('height', st.h);
      // a picture of the worn set fails later: that set is given up and she goes back to the first set (ctl.onSetLost tells
      // the page, which picks the right set again); a failure of the first set itself gives up everything
      img.addEventListener('error', function () {
        if (current === BASE_SET) { fail(); return; }
        var lost = current;
        markFailed(lost); current = BASE_SET; ++token;
        img.dataset.set = current; img.dataset.frame = curFrame; img.setAttribute('src', file(frameId(current, curFrame)));
        if (typeof ctl.onSetLost === 'function') ctl.onSetLost(lost);
      });
      // every frame must load, or the whole set is given up (no half set that changes style while she walks)
      ids.forEach(function (id) { var im = new win.Image(); im.onerror = fail; im.src = art[id].file; (mount.held = mount.held || []).push(im); });
    } else hero.classList.add('hero-old');
    img.setAttribute('alt', oldAlt || '探險家');

    // ---- which set she wears ----
    // A set can be used when all six pictures are in the manifest, none of them failed to load and the whole
    // thing has not been given up (then she is the old drawing and no set is used).
    function available(set) { return ready && !ctl.isBroken() && complete(art, set) && !failedSets[set]; }
    function markFailed(set) { if (set !== BASE_SET) failedSets[set] = true; }
    // Switches to another set once all six of its pictures have loaded. done(ok, nowWearing) is called once; a newer
    // setSet call cancels the older one (its done is never called). A frame that cannot load marks the set as failed and
    // leaves her as she was, so she never changes style halfway.
    function setSet(set, done) {
      done = done || function () {};
      if (!available(set)) { done(false, current); return; }
      if (set === current) { done(true, current); return; }
      var mine = ++token, left = ALL_FRAMES.length, bad = false;
      setIds(set).forEach(function (id) {
        var im = new win.Image();
        im.onload = function () {
          if (bad || mine !== token) return;
          left -= 1;
          if (left > 0) return;
          current = set;
          var st = art[frameId(set, 'stand')];
          if (st) { img.setAttribute('width', st.w); img.setAttribute('height', st.h); }
          if (!ctl.isBroken()) { img.dataset.set = current; img.dataset.frame = curFrame; img.setAttribute('src', file(frameId(current, curFrame))); }
          done(true, current);
        };
        im.onerror = function () {
          if (bad || mine !== token) return;
          bad = true; markFailed(set); done(false, current);
        };
        im.src = art[id].file;
        (mount.held = mount.held || []).push(im);
      });
    }
    ctl.setSet = setSet; ctl.available = available; ctl.markFailed = markFailed; ctl.currentSet = function () { return current; };
    return ctl;
  }

  function autoMount(win) {
    try { win.LE.hero = mount(win); } catch (e) { win.LE.hero = null; }
  }

  return { create: create, duration: duration, pathDuration: pathDuration, PATH_MIN_MS: PATH_MIN_MS, PATH_MAX_MS: PATH_MAX_MS, mount: mount, autoMount: autoMount, frameId: frameId, setIds: setIds, complete: complete, BASE_SET: BASE_SET, FRAMES: FRAMES, FRAME_MS: FRAME_MS, CHEER_MS: CHEER_MS, MIN_MS: MIN_MS, MAX_MS: MAX_MS, SPEED: SPEED };
});
