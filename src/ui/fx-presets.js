/* Ready-made animations for the shared effect layer (fx-layer.js): call one by its name and it plays. Each preset turns a name + an area (where it may
   happen, px of the container) into specs for the layer; the specs are pure data, so they are tested in node and shown on the demo page
   (tools/fx-demo.html). Pictures are named fx.<name>; a picture that is not in the manifest is simply skipped (nothing breaks, nothing downloads).
   Rules built in:
     - a quiet screen: while a child listens to a task or chooses an answer (opts.during === 'answer') only presets marked quiet may play (the clouds),
       and nothing is placed on an `avoid` rectangle (the cards, anything she may tap);
     - nothing is aimed at a child: effects ask for an `area`, and the caller keeps faces, gems, words and buttons out of it with `avoid`;
     - with motion off the drifting things are not shown at all; the things with a resting look (halo, sunbeam, the little rainbow, grown leaves) stay.
   play(layer, name, { area, point, count, duration, during, avoid, seed, have, tag }) -> { tag, stop(ms), skipped }
   Classic script: window.LE.fxPresets and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.fxPresets = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // picture ids (INDEX of the art pack); edit here when a name changes
  var ART = {
    wind: ['fx.wind-red', 'fx.wind-blue', 'fx.wind-yellow', 'fx.wind-pink', 'fx.wind-green', 'fx.wind-purple'], grays: ['fx.wind-gray-1', 'fx.wind-gray-2', 'fx.wind-gray-3'], curl: 'fx.wind-curl', rainbowWind: 'fx.rainbow-wind',
    star: ['fx.star-1', 'fx.star-2'], dot: 'fx.dot-glow', ring: 'fx.ring-glow', halo: 'fx.halo', leafBud: 'fx.leaf-star-bud', leafSide: 'fx.leaf-star-side',
    leaf: ['fx.leaf-green', 'fx.leaf-autumn'], petal: ['fx.petal-pink', 'fx.petal-white', 'fx.flower-small'],
    cloud: ['fx.cloud-1', 'fx.cloud-2', 'fx.cloud-3'], drop: 'fx.raindrop', beam: 'fx.sun-ray', miniRainbow: 'fx.rainbow-arc',
    wing: 'fx.butterfly-wing', body: 'fx.butterfly-body', firefly: 'fx.firefly',
    confetti: ['fx.confetti-1', 'fx.confetti-2', 'fx.confetti-3'], note: ['fx.note-1', 'fx.note-2'], heart: 'fx.heart-small', bubble: 'fx.bubble',
    dust: 'fx.dust-puff', splash: 'fx.splash'
  };
  // every picture is a square canvas with the drawing filling about 88% of it; sizes below are canvas sizes, chosen so that the drawing is at least
  // 24 px (leaves, petals, paper), 18 px high (a raindrop) or 44 px (butterflies, fireflies) on a 390 px wide phone
  var MIN = { piece: 28, drop: 26, creature: 52 };


  // a small seeded random: the same seed always gives the same scatter (tests, demo)
  function rng(seed) { var s = (seed || 1) >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(list, r, have) { var ok = list.filter(have); return ok.length ? ok[Math.floor(r() * ok.length)] : null; }
  function inside(pt, rs, pad) { return (rs || []).some(function (q) { return pt.x >= q.x - pad && pt.x <= q.x + q.w + pad && pt.y >= q.y - pad && pt.y <= q.y + q.h + pad; }); }
  function between(r, a, b) { return a + (b - a) * r(); }

  // the box a spec sweeps through: its rect plus the largest moves of its states (and its growth)
  function reach(sp) {
    var st = (Array.isArray(sp.path) && sp.path.length >= 2 ? sp.path : [sp.from || {}, sp.to || {}]), x0 = 0, x1 = 0, y0 = 0, y1 = 0, sc = 1;
    st.forEach(function (q) { x0 = Math.min(x0, q.dx || 0); x1 = Math.max(x1, q.dx || 0); y0 = Math.min(y0, q.dy || 0); y1 = Math.max(y1, q.dy || 0); sc = Math.max(sc, q.scale || 1); });
    var gx = sp.rect.w * (sc - 1) / 2, gy = sp.rect.h * (sc - 1) / 2;
    return { x: sp.rect.x + x0 - gx, y: sp.rect.y + y0 - gy, w: sp.rect.w + (x1 - x0) + 2 * gx, h: sp.rect.h + (y1 - y0) + 2 * gy };
  }
  var PRESETS = {};
  // define(name, { group, quiet, art: [ids it needs at least one of], build(ctx) -> specs })
  function define(name, o) { o.name = name; PRESETS[name] = o; }

  // ---- wind ----
  define('wind-gray', { group: 'wind', art: [ART.grays, [ART.rainbowWind]], build: function (c) {
    var own = ART.grays.filter(c.have); var ids = own.length === 3 ? own : [ART.rainbowWind], a = c.area, u = a.w * 0.04;
    return [0, 1, 2].map(function (i) { var w = a.w * [0.95, 0.75, 0.6][i], h = w / 2;
      return { id: ids[i % ids.length], layer: 'back', rect: { x: a.x + (a.w - w) / 2, y: a.y + a.h * (0.2 + 0.25 * i) - h / 2, w: w, h: h }, from: { dx: -u, opacity: 0.35 }, to: { dx: u, opacity: 0.55 }, loop: 'alternate', duration: [3200, 4300, 5200][i], delay: i * 400, ambient: true, filter: own.length === 3 ? undefined : 'grayscale(1)' }; }); } });
  define('wind-rainbow', { group: 'wind', art: [ART.wind, [ART.rainbowWind]], build: function (c) {
    var bands = ART.wind.filter(c.have), ids = bands.length >= 3 ? bands : [ART.rainbowWind], a = c.area, w = a.w, h = w * 0.375;   // the pictures are 1024 x 384; the ribbon itself is a quarter of that height
    var step = ids.length > 1 ? h * 0.25 * 0.8 : 0;   // each colour lies about 80% of a ribbon's thickness below the one before it
    return ids.map(function (id, i) { return { id: id, layer: 'front', rect: { x: a.x, y: a.y + a.h / 2 - h / 2 + (i - (ids.length - 1) / 2) * step, w: w, h: h }, from: { dx: -a.w * 0.1, opacity: 0 }, to: { dx: a.w * 0.02, opacity: 0.85 }, duration: 1600, delay: i * 320, ease: 'ease-out', still: { opacity: 0.85 } }; }); } });
  define('wind-swirl', { group: 'wind', art: [[ART.curl]], build: function (c) {
    var p = c.point, s = Math.max(40, c.size || 70); return [{ id: ART.curl, layer: 'front', rect: { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }, from: { rot: 0, scale: 0.6, opacity: 0 }, path: [{ rot: 0, scale: 0.6, opacity: 0 }, { rot: 200, scale: 1, opacity: 0.9 }, { rot: 420, scale: 1.2, opacity: 0 }], duration: 1800, vanish: true }]; } });

  // ---- light ----
  define('light-twinkle', { group: 'light', art: [ART.star], build: function (c) {
    var r = c.r, n = Math.min(c.count || 8, 16); var out = [];
    for (var i = 0; i < n; i++) { var id = pick(ART.star, r, c.have), s = between(r, 26, 42); out.push({ id: id, layer: 'front', rect: { x: c.area.x + r() * (c.area.w - s), y: c.area.y + r() * (c.area.h - s), w: s, h: s }, from: { scale: 0.4, opacity: 0.1, rot: -10 }, to: { scale: 1.1, opacity: 1, rot: 10 }, loop: 'alternate', duration: between(r, 700, 1500), delay: r() * 1200, ambient: true }); }
    return out; } });
  define('light-halo', { group: 'light', art: [[ART.halo]], build: function (c) {
    // the halo's drawing is 58% of its picture and soft: it reads on trees, grass and dark things, but looks grey alone on blue sky
    var p = c.point, s = c.size || 220; return [{ id: ART.halo, layer: 'back', rect: { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }, from: { scale: 0.88, opacity: 0.5 }, to: { scale: 1.12, opacity: 0.95 }, loop: 'alternate', duration: 1600, still: { scale: 1, opacity: 0.8 } }]; } });
  define('light-ring', { group: 'light', art: [[ART.ring]], build: function (c) {
    var p = c.point, s = c.size || 100; return [0, 1].map(function (i) { return { id: ART.ring, layer: 'front', rect: { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }, path: [{ scale: 0.4, opacity: 0.9 }, { scale: 1.35, opacity: 0.85 }, { scale: 1.6, opacity: 0 }], times: [0, 0.6, 1], duration: 1300, delay: i * 450, vanish: true, ease: 'ease-out' }; }); } });
  define('light-motes', { group: 'light', art: [[ART.dot]], build: function (c) {
    var r = c.r, n = Math.min(c.count || 8, 16), out = [];
    for (var i = 0; i < n; i++) { var s = between(r, 36, 58), x = c.area.x + r() * (c.area.w - s), y = c.area.y + r() * (c.area.h - s);
      out.push({ id: ART.dot, layer: 'front', rect: { x: x, y: y, w: s, h: s }, from: { dx: -8, dy: 6, opacity: 0.15 }, to: { dx: 10, dy: -8, opacity: 0.95 }, loop: 'alternate', duration: between(r, 1800, 3200), delay: r() * 2000, ambient: true }); }
    return out; } });

  // ---- leaves and flowers ----
  function falling(ids, c, size, secs, drift) {
    var r = c.r, n = Math.min(c.count || 8, 14), out = [], a = c.area;
    for (var i = 0; i < n; i++) { var id = pick(ids, r, c.have), s = between(r, size[0], size[1]), x = a.x + r() * (a.w - s);
      out.push({ id: id, layer: 'front', rect: { x: x, y: a.y - s, w: s, h: s }, path: [{ dx: 0, dy: 0, rot: -20, opacity: 0 }, { dx: drift, dy: a.h * 0.35, rot: 25, opacity: 1 }, { dx: -drift, dy: a.h * 0.7, rot: -25, opacity: 1 }, { dx: drift, dy: a.h - s, rot: 30, opacity: 0 }], duration: between(r, secs[0], secs[1]), delay: r() * secs[1], loop: 'repeat', ambient: true, ease: 'linear' }); }
    return out; }
  define('leaf-fall', { group: 'leaf', art: [ART.leaf], build: function (c) { return falling(ART.leaf, c, [MIN.piece, 40], [5000, 8000], 30); } });
  define('petal-fall', { group: 'leaf', art: [ART.petal], build: function (c) { return falling(ART.petal, c, [MIN.piece, 38], [4500, 7500], 40); } });
  // a bud with a star opens into the leaf: the bud grows, then gives way to the leaf at the same place (the leaf alone stays when motion is off)
  define('star-leaf-grow', { group: 'leaf', art: [[ART.leafBud], [ART.leafSide]], build: function (c) {
    var r = c.r, out = [], pts = c.points || [];
    pts.forEach(function (p, i) { var s = Math.max(c.size || between(r, 34, 50), MIN.piece), rot = between(r, -20, 20), d = i * 120;
      out.push({ id: ART.leafBud, layer: 'front', rect: { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }, origin: '50% 90%', path: [{ scale: 0.2, rot: 0, opacity: 0 }, { scale: 1, rot: 0, opacity: 1 }, { scale: 1.05, rot: 0, opacity: 0 }], duration: 900, delay: d, vanish: true, ease: 'cubic-bezier(.3,1.4,.5,1)' });
      out.push({ id: ART.leafSide, layer: 'front', cls: 'fx-glow', rect: { x: p.x - s * 0.6, y: p.y - s * 0.6, w: s * 1.2, h: s * 1.2 }, from: { scale: 0.5, rot: rot - 15, opacity: 0 }, to: { scale: 1, rot: rot, opacity: 1 }, delay: d + 600, duration: 500, ease: 'cubic-bezier(.3,1.5,.5,1)' }); });
    return out; } });

  // ---- sky ----
  define('cloud-drift', { group: 'sky', quiet: true, art: [ART.cloud], build: function (c) {
    var r = c.r, n = Math.min(c.count || 2, 3), a = c.area, out = [];
    for (var i = 0; i < n; i++) { var w = between(r, a.w * 0.22, a.w * 0.34), id = pick(ART.cloud, r, c.have);
      out.push({ id: id, layer: 'back', rect: { x: a.x + r() * (a.w - w), y: a.y + (a.h * 0.25) * (i + r() * 0.6), w: w, h: w }, from: { dx: -a.w * 0.08, opacity: 0.85 }, to: { dx: a.w * 0.08, opacity: 0.95 }, loop: 'alternate', duration: between(r, 22000, 32000), delay: 0, still: { opacity: 0.9 } }); }
    return out; } });
  define('rain', { group: 'sky', art: [[ART.drop]], build: function (c) {
    var r = c.r, n = Math.min(c.count || 14, 20), a = c.area, out = [];
    for (var i = 0; i < n; i++) { var s = between(r, MIN.drop, MIN.drop + 6); out.push({ id: ART.drop, layer: 'front', rect: { x: a.x + r() * (a.w - s), y: a.y, w: s, h: s }, path: [{ dy: 0, opacity: 0 }, { dy: a.h * 0.1, opacity: 0.8 }, { dy: a.h - s, opacity: 0.6 }], duration: between(r, 800, 1300), delay: r() * 1300, loop: 'repeat', ambient: true, ease: 'linear' }); }
    return out; } });
  define('sunbeam', { group: 'sky', art: [[ART.beam]], build: function (c) {
    // the beam is narrow at the top and wide at the bottom; its light source is the middle of the top edge, so it swings about that point
    var a = c.area, out = []; [0.2, 0.5, 0.8].forEach(function (u, i) { var w = a.w * 0.42;
      out.push({ id: ART.beam, layer: 'back', rect: { x: a.x + a.w * u - w / 2, y: a.y, w: w, h: w }, from: { opacity: 0.4, rot: -4 }, to: { opacity: 0.85, rot: 4 }, origin: '50% 0%', loop: 'alternate', duration: 3600 + i * 700, delay: i * 500, still: { opacity: 0.6 } }); });
    return out; } });
  define('rainbow-small', { group: 'sky', art: [[ART.miniRainbow]], build: function (c) {
    var p = c.point, w = c.size || 160; return [{ id: ART.miniRainbow, layer: 'front', rect: { x: p.x - w / 2, y: p.y - w / 2, w: w, h: w }, from: { scale: 0.6, opacity: 0 }, to: { scale: 1, opacity: 1 }, origin: '50% 75%', duration: 1400, ease: 'cubic-bezier(.3,1.4,.5,1)' }]; } });

  // ---- little creatures ----
  define('butterfly', { group: 'creature', art: [[ART.wing]], build: function (c) {
    var r = c.r, n = Math.min(c.count || 2, 3), a = c.area, out = [], S = MIN.creature;
    for (var i = 0; i < n; i++) {
      var s = between(r, S, S + 12), y0 = a.y + a.h * (0.2 + 0.5 * r()), dir = r() < 0.5 ? 1 : -1, m = s * 0.86, xc = dir > 0 ? a.x + m : a.x + a.w - m, run = Math.max(0, a.w - 2 * m);   // xc: the body's middle; the whole butterfly, picture boxes included (the mirrored wing's box reaches 0.82 s past the body), stays inside the area
      var path = [{ dx: 0, dy: 0, opacity: 0 }, { dx: dir * run * 0.08, dy: 0, opacity: 1 }, { dx: dir * run * 0.35, dy: -a.h * 0.08, opacity: 1 }, { dx: dir * run * 0.65, dy: a.h * 0.07, opacity: 1 }, { dx: dir * run * 0.92, dy: -a.h * 0.03, opacity: 1 }, { dx: dir * run, dy: 0, opacity: 0 }];
      var dur = between(r, 7000, 10000), delay = i * 1800, base = { layer: 'front', path: path, duration: dur, delay: delay, vanish: true, ambient: true, ease: 'linear' };
      // the wing is drawn once, hinged where its drawing ends (82% of the picture). The second wing is the same box flipped about that same hinge line,
      // so its drawing lands on the other side of the body (flipping about 18% would put it on the same side again)
      out.push(Object.assign({ id: ART.wing, rect: { x: xc - s * 0.82, y: y0 - s / 2, w: s, h: s }, origin: '82% 50%', flap: { from: 1, to: 0.25, duration: 170, origin: '82% 50%' } }, base));
      out.push(Object.assign({ id: ART.wing, rect: { x: xc - s * 0.82, y: y0 - s / 2, w: s, h: s }, origin: '82% 50%', mirror: true, flap: { from: 1, to: 0.25, duration: 170, origin: '82% 50%' } }, base));
      out.push(Object.assign({ id: ART.body, rect: { x: xc - s / 2, y: y0 - s / 2, w: s, h: s } }, base)); }
    return out; } });
  define('firefly', { group: 'creature', art: [[ART.firefly]], build: function (c) {
    var r = c.r, n = Math.min(c.count || 6, 8), a = c.area, out = [], S = MIN.creature;
    for (var i = 0; i < n; i++) { var s = between(r, S, S + 8), x = a.x + r() * (a.w - s), y = a.y + r() * (a.h - s), p1 = { dx: between(r, -30, 30), dy: between(r, -30, 10) }, p2 = { dx: between(r, -30, 30), dy: between(r, -40, 0) }, dur = between(r, 3500, 6000), delay = r() * 3000;
      var path = function (o0, o1, o2) { return [{ dx: 0, dy: 0, opacity: o0, scale: 0.95 }, { dx: p1.dx, dy: p1.dy, opacity: o1, scale: 1.05 }, { dx: p2.dx, dy: p2.dy, opacity: o2, scale: 1 }]; };
      out.push({ id: ART.dot, layer: 'back', rect: { x: x - s * 0.1, y: y + s * 0.2, w: s * 1.2, h: s * 1.2 }, path: path(0.1, 0.7, 0.15), duration: dur, delay: delay, loop: 'alternate', ambient: true });   // the glow of its lantern
      out.push({ id: ART.firefly, layer: 'front', rect: { x: x, y: y, w: s, h: s }, path: path(0.85, 1, 0.9), duration: dur, delay: delay, loop: 'alternate', ambient: true }); }
    return out; } });

  // ---- celebration ----
  define('confetti', { group: 'celebrate', art: [ART.confetti], build: function (c) {
    var r = c.r, n = Math.min(c.count || 20, 24), a = c.area, out = [];
    for (var i = 0; i < n; i++) { var id = pick(ART.confetti, r, c.have), s = between(r, MIN.piece, 40), x = a.x + r() * (a.w - s);
      out.push({ id: id, layer: 'front', rect: { x: x, y: a.y - s, w: s, h: s }, path: [{ dy: 0, dx: 0, rot: 0, opacity: 1 }, { dy: a.h * 0.5, dx: between(r, -30, 30), rot: between(r, 120, 260), opacity: 1 }, { dy: a.h - s, dx: between(r, -40, 40), rot: between(r, 300, 540), opacity: 0.2 }], duration: between(r, 2200, 3600), delay: r() * 900, vanish: true, ambient: true, ease: 'ease-in' }); }
    return out; } });
  function popUp(ids, c, size, o) {
    o = o || {};
    var r = c.r, n = Math.min(c.count || o.n || 6, 10), p = c.point, out = [];
    for (var i = 0; i < n; i++) { var id = typeof ids === 'string' ? ids : (o.alternate ? ids[i % ids.length] : pick(ids, r, c.have)), s = between(r, size[0], size[1]), ang = between(r, -0.9, 0.9);
      // o.apart: each one starts to the left or right of the last by more than a picture's width, and they come one after another
      var sx = o.apart ? (i % 2 ? 1 : -1) * (s * 1.3 + Math.floor(i / 2) * s * 0.6) : 0;
      out.push({ id: id, layer: 'front', rect: { x: p.x - s / 2 + sx, y: p.y - s / 2, w: s, h: s }, path: [{ dx: 0, dy: 0, scale: 0.3, opacity: 0, rot: 0 }, { dx: Math.sin(ang) * 50, dy: -(c.rise || 70) * 0.6, scale: 1, opacity: 1, rot: between(r, -20, 20) }, { dx: Math.sin(ang) * 80, dy: -(c.rise || 70), scale: 0.9, opacity: 0, rot: between(r, -30, 30) }], duration: between(r, 1300, 1900), delay: i * (o.apart ? 420 : 160), vanish: true, ambient: true, ease: 'ease-out' }); }
    return out; }
  define('notes', { group: 'celebrate', art: [ART.note], build: function (c) { return popUp(ART.note.filter(c.have), c, [34, 46], { apart: true, alternate: true, n: 4 }); } });
  define('hearts', { group: 'celebrate', art: [[ART.heart]], build: function (c) { return popUp(ART.heart, c, [30, 44]); } });
  define('bubbles', { group: 'celebrate', art: [[ART.bubble]], build: function (c) {
    var r = c.r, n = Math.min(c.count || 10, 14), a = c.area, out = [];
    for (var i = 0; i < n; i++) { var s = between(r, 26, 46); out.push({ id: ART.bubble, layer: 'front', rect: { x: a.x + r() * (a.w - s), y: a.y + a.h - s * 1.2, w: s, h: s }, path: [{ dy: 0, dx: 0, opacity: 0, scale: 0.6 }, { dy: -a.h * 0.4, dx: 14, opacity: 0.9, scale: 1 }, { dy: -a.h * 0.8, dx: -14, opacity: 0.9, scale: 1.05 }, { dy: -(a.h - s * 1.2), dx: 6, opacity: 0, scale: 1.1 }], duration: between(r, 3500, 6000), delay: r() * 3000, loop: 'repeat', ambient: true, ease: 'linear' }); }
    return out; } });

  // ---- movement ----
  define('dust', { group: 'move', art: [[ART.dust]], build: function (c) {
    var p = c.point, s = c.size || 64; return [0, 1, 2].map(function (i) { return { id: ART.dust, layer: 'front', rect: { x: p.x - s / 2 + (i - 1) * s * 0.5, y: p.y - s / 2, w: s, h: s }, from: { scale: 0.5, opacity: 0.9, dy: 0 }, to: { scale: 1.5, opacity: 0, dy: -s * 0.4 }, duration: 800, delay: i * 140, vanish: true, ambient: true, ease: 'ease-out' }; }); } });
  // one big splash that swells and settles, with a few drops thrown out to the sides
  define('splash', { group: 'move', art: [[ART.splash], [ART.drop]], build: function (c) {
    var p = c.point, s = Math.max(c.size || 88, 82), out = [], d = 28;
    out.push({ id: ART.splash, layer: 'front', rect: { x: p.x - s / 2, y: p.y - s / 2, w: s, h: s }, path: [{ scale: 0.4, opacity: 0, dy: 8 }, { scale: 1.05, opacity: 1, dy: 0 }, { scale: 1, opacity: 1, dy: 0 }, { scale: 1, opacity: 0, dy: 4 }], times: [0, 0.2, 0.7, 1], duration: 1300, vanish: true, ambient: true, ease: 'ease-out' });
    [[-1.1, 0.9], [1.1, 1.1], [0.6, 1.3]].forEach(function (k, i) { var dx = k[0] * s * 0.75, up = -s * 0.5 * k[1];
      out.push({ id: ART.drop, layer: 'front', rect: { x: p.x - d / 2, y: p.y - d / 2 - s * 0.1, w: d, h: d }, path: [{ dx: 0, dy: 0, scale: 0.6, opacity: 1 }, { dx: dx * 0.6, dy: up, scale: 1, opacity: 1 }, { dx: dx, dy: up * 0.2 + s * 0.2, scale: 0.9, opacity: 0 }], duration: 900, delay: 60 + i * 50, vanish: true, ambient: true, ease: 'ease-out' }); });
    return out; } });

  function names() { return Object.keys(PRESETS); }
  function meta(name) { var o = PRESETS[name]; return o ? { name: name, group: o.group, quiet: !!o.quiet, art: o.art } : null; }

  // the specs of a preset: [] when the preset is unknown, forbidden now, or has no picture at all
  function specs(name, o) {
    o = o || {}; var p = PRESETS[name]; if (!p) return [];
    if (o.during === 'answer' && !p.quiet) return [];
    var have = o.have || function () { return true; }, a = o.area || { x: 0, y: 0, w: 300, h: 300 };
    var ctx = { have: have, area: a, point: o.point || { x: a.x + a.w / 2, y: a.y + a.h / 2 }, points: o.points, size: o.size, count: o.count, rise: o.rise, r: rng(o.seed) };
    var list = p.build(ctx).filter(function (s) { return s && s.id && have(s.id); });
    var avoid = o.avoid || [];
    if (!avoid.length) return list;
    // a thing is kept only if everything it travels through misses the avoided rectangles (cards, buttons, faces: the caller names them)
    return list.filter(function (s) { var b = reach(s); return !avoid.some(function (q) { return b.x < q.x + q.w + 8 && q.x - 8 < b.x + b.w && b.y < q.y + q.h + 8 && q.y - 8 < b.y + b.h; }); });
  }
  // play on a layer; stop(ms) fades the group out (loops end that way; one-shots end by themselves)
  function play(layer, name, o) {
    o = o || {}; var tag = o.tag || ('fxp-' + name), list = specs(name, o);
    list.forEach(function (s) { s.tag = tag; layer.play(s); });
    var timer = null, stop = function (ms) { if (timer) clearTimeout(timer); layer.fade(tag, ms || 600); };
    if (o.duration && typeof setTimeout === 'function') timer = setTimeout(function () { layer.fade(tag, 600); }, o.duration);
    return { tag: tag, planned: list.length, stop: stop };
  }

  return { names: names, meta: meta, specs: specs, play: play, reach: reach, ART: ART, rng: rng };
});
