/* A shared effect layer: plays pictures (transparent webp) as small animations on top of a scene. Nothing here knows about a page; the caller
   says which pictures, where, how big, when, in what order. The ending of the game is the first user (finale-fx.js builds its specs); the gem
   ceremonies and the chapters can use it later.

   A spec (all positions in px of the container):
     { id: 'fx.star-leaf'          the picture (the manifest id); a missing picture skips this part and nothing else
       tag: 'leaf'                 a name to find / fade / pulse a group by
       layer: 'back' | 'front'     two stacked layers (the caller decides what lies between them)
       rect: { x, y, w, h }        where the picture sits when it is not moved (its top-left and size)
       from / to / path            a state {dx, dy, scale, rot, opacity} (dx, dy = move from rect), or path: [state, state, ...] for more than two
       delay, duration, ease       ms; ease is a CSS easing
       loop: 'alternate'           go to and fro for ever (until fade() / clear())
       vanish: true                it ends invisible (it is not shown at all when motion is off)
       filter: 'grayscale(1)'      a STATIC filter (never animated)
       cls: 'fx-glow'              extra class (static style)
       origin: '50% 100%'          the turning point of the picture (transform-origin)
       mirror: true                the picture flipped left-right (a static flip: one wing drawn, two shown)
       flap: { from, to, duration, origin }   the picture inside swells in x between two scales to and fro (a wing)
       sx, sy in a state           a stretch on one axis (scale stays the overall size)
       ambient: true               a drifting thing: not shown at all when motion is off
       still: {dx,dy,scale,rot,opacity}   the one calm picture shown when motion is off (a looping thing that has a resting look)
     }
   Only transform and opacity are animated (the Web Animations API), so a phone does not stutter. At most `max` (30) pictures live at once; the ones
   past that are skipped, not queued. With motion off every part is simply shown in its final state (vanishing ones are not shown). clear() stops
   everything and removes it: the page calls it when the scene ends. Pure functions (frames, final, plan) are tested in node.
   Classic script: window.LE.fxLayer and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.fxLayer = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MAX = 30;
  var BASE = { dx: 0, dy: 0, scale: 1, sx: 1, sy: 1, rot: 0, opacity: 1 };
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function state(o, d) { o = o || {}; d = d || BASE; return { dx: num(o.dx, d.dx), dy: num(o.dy, d.dy), scale: num(o.scale, d.scale), sx: num(o.sx, d.sx), sy: num(o.sy, d.sy), rot: num(o.rot, d.rot), opacity: Math.max(0, Math.min(1, num(o.opacity, d.opacity))) }; }
  function transformOf(rect, st) { return 'translate(' + Math.round((rect.x + st.dx) * 100) / 100 + 'px,' + Math.round((rect.y + st.dy) * 100) / 100 + 'px) rotate(' + st.rot + 'deg) scale(' + Math.round(st.scale * st.sx * 1000) / 1000 + ',' + Math.round(st.scale * st.sy * 1000) / 1000 + ')'; }

  // the states of a spec in order (from/to or path), each complete
  function states(spec) {
    var list = Array.isArray(spec.path) && spec.path.length >= 2 ? spec.path : [spec.from, spec.to === undefined && !spec.from ? BASE : spec.to];
    return list.map(function (o) { return state(o, BASE); });   // a field left out is the neutral one (no move, scale 1, no turn, fully visible)
  }
  // keyframes for element.animate: only transform and opacity
  function frames(spec) {
    var st = states(spec), n = st.length;
    return st.map(function (s, i) { return { offset: n === 1 ? 1 : (spec.times && spec.times.length === n ? spec.times[i] : i / (n - 1)), transform: transformOf(spec.rect, s), opacity: s.opacity }; });
  }
  // the picture when motion is off: its last state; null when it should not be shown at all
  function final(spec) {
    if (spec.vanish || spec.ambient) return null;
    var st = states(spec), s = st[st.length - 1];
    if (spec.still) s = state(spec.still, BASE);
    else if (spec.loop) s = st[0];
    return s.opacity <= 0 ? null : { transform: transformOf(spec.rect, s), opacity: s.opacity };
  }
  // which specs will play: a picture that is not in the manifest is skipped; past `max` the rest are skipped
  function plan(specs, have, max) {
    var run = [], skipped = [];
    (specs || []).forEach(function (sp) {
      if (!sp || !sp.rect || !sp.id) { skipped.push({ id: sp && sp.id, reason: 'bad' }); return; }
      if (!have(sp.id)) { skipped.push({ id: sp.id, reason: 'missing' }); return; }
      if (run.length >= (max || MAX)) { skipped.push({ id: sp.id, reason: 'limit' }); return; }
      run.push(sp);
    });
    return { run: run, skipped: skipped };
  }

  // ---- the DOM part ----
  function create(opts) {
    var doc = opts.doc || (typeof document !== 'undefined' ? document : null);
    var art = opts.art, calm = opts.calm || function () { return false; }, max = opts.max || MAX;
    var live = [], dropped = 0, gone = false;
    function container(layer) { return layer === 'back' ? opts.back : opts.front; }
    function mount(spec) {
      var f = art(spec.id), host = container(spec.layer || 'front');
      if (!f || !host || !doc) return null;
      var w = doc.createElement('div'), im = doc.createElement('img');
      w.className = 'fx' + (spec.cls ? ' ' + spec.cls : ''); w.dataset.fx = spec.id; if (spec.tag) w.dataset.tag = spec.tag;
      w.style.cssText = 'position:absolute;left:0;top:0;width:' + spec.rect.w + 'px;height:' + spec.rect.h + 'px;pointer-events:none;will-change:transform,opacity;transform-origin:' + (spec.origin || '50% 50%');
      im.src = f.file; im.alt = ''; im.draggable = false; im.setAttribute('aria-hidden', 'true'); im.style.cssText = 'width:100%;height:100%;display:block' + (spec.filter ? ';filter:' + spec.filter : '') + (spec.mirror ? ';transform:scaleX(-1);transform-origin:' + (spec.flap && spec.flap.origin || spec.origin || '50% 50%') : '');
      w.append(im); host.append(w);
      return { el: w, img: im, spec: spec, anim: null };
    }
    function play(spec) {
      if (gone) return null;
      var p = plan([spec], function (id) { return !!art(id); }, 1);
      if (!p.run.length) return null;
      if (live.length >= max) { dropped++; return null; }
      var fin = calm() ? final(spec) : null;
      if (calm() && !fin) return null;                  // motion off and it only exists in motion: not shown (a still picture of it stays when the spec has one)
      var m = mount(spec); if (!m) return null;
      live.push(m);
      if (calm() || typeof m.el.animate !== 'function') {
        var s = fin || final(spec) || { transform: transformOf(spec.rect, states(spec)[0]), opacity: 1 };
        m.el.style.transform = s.transform; m.el.style.opacity = String(s.opacity);
        return m;
      }
      var f = frames(spec);
      m.el.style.transform = f[0].transform; m.el.style.opacity = String(f[0].opacity);
      m.anim = m.el.animate(f, { duration: Math.max(1, num(spec.duration, 600)), delay: Math.max(0, num(spec.delay, 0)), easing: spec.ease || 'ease-in-out', fill: 'both', iterations: spec.loop ? Infinity : 1, direction: spec.loop === 'alternate' ? 'alternate' : 'normal' });
      if (spec.vanish) m.anim.onfinish = function () { remove(m); };
      if (spec.flap && typeof m.img.animate === 'function') {
        var fl = spec.flap, mir = spec.mirror ? 'scaleX(-1) ' : '';
        m.img.style.transformOrigin = fl.origin || '50% 50%';
        m.flapAnim = m.img.animate([{ transform: mir + 'scaleX(' + num(fl.from, 1) + ')' }, { transform: mir + 'scaleX(' + num(fl.to, 0.3) + ')' }], { duration: num(fl.duration, 200), iterations: Infinity, direction: 'alternate', easing: 'ease-in-out', delay: Math.max(0, num(spec.delay, 0)) % 200 });
      }
      return m;
    }
    function remove(m) { var i = live.indexOf(m); if (i !== -1) live.splice(i, 1); try { if (m.anim) m.anim.cancel(); if (m.flapAnim) m.flapAnim.cancel(); } catch (e) { /* gone */ } if (m.el.parentNode) m.el.parentNode.removeChild(m.el); }
    return {
      play: play,
      run: function (specs) { return plan(specs, function (id) { return !!art(id); }, max).skipped.concat(specs.map(function (s) { play(s); return null; }).filter(Boolean)); },
      // fade a group out (or at once when motion is off), then remove it
      fade: function (tag, ms) {
        live.filter(function (m) { return m.spec.tag === tag; }).forEach(function (m) {
          if (calm() || typeof m.el.animate !== 'function') { remove(m); return; }
          var cur = Number(getComputedStyle(m.el).opacity); if (!isFinite(cur)) cur = 1;
          var tr = getComputedStyle(m.el).transform;
          try { if (m.anim) m.anim.cancel(); } catch (e) { /* gone */ }
          m.el.style.opacity = String(cur);
          m.anim = m.el.animate([{ opacity: cur }, { opacity: 0 }], { duration: ms || 700, fill: 'forwards' });
          m.anim.onfinish = function () { remove(m); };
        });
      },
      // a short swell of a group (the picture inside, so the move of the wrapper is not disturbed)
      pulse: function (tag, o) {
        o = o || {};
        if (calm() || gone) return;
        live.filter(function (m) { return m.spec.tag === tag && typeof m.img.animate === 'function'; }).forEach(function (m, i) {
          m.img.animate([{ transform: 'scale(1)' }, { transform: 'scale(' + (o.scale || 1.35) + ')' }, { transform: 'scale(1)' }], { duration: o.duration || 700, delay: i * (o.stagger || 50), easing: 'ease-in-out' });
        });
      },
      count: function (tag) { return live.filter(function (m) { return !tag || m.spec.tag === tag; }).length; },
      dropped: function () { return dropped; },
      clear: function () { live.slice().forEach(remove); },
      dispose: function () { gone = true; live.slice().forEach(remove); }
    };
  }

  return { create: create, frames: frames, final: final, plan: plan, states: states, MAX: MAX };
});
