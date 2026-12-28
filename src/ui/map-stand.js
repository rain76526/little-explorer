/* Where the explorer stands when she has walked to a place on the village map: beside or below its plate, never over it.
   The roads end at a stop point (map-paths.js) that is a fixed spot in percent of the map, but her picture is a fixed number of pixels, so on a small map
   she is large next to a plate and covered its picture and its name. This file picks, from the real sizes on the screen, the nearest point to the stop where
   she covers no more than a tenth of the place she came to and none of the other plates, inside the map; when nothing near is free she is drawn smaller (a
   little at a time, down to 70 %). The roads, the stops and the places themselves are not changed.
   pick(opt) is pure (pixels, nothing else): LE.mapStand.pick / require() in node.
     opt = { map: { w, h }, plates: [{ id, l, t, r, b }], hero: { w, h }, stop: { x, y } (her centre, px), target: placeId, scales: [1, .85, .7] }
     -> { x, y, scale, own, other }   centre in px, the scale she is drawn at, the share of the target plate she covers, the largest share of another one
   LE.mapStand.stand(placeId) -> { x, y } in percent of the map (what the walk ends at) and sets her size; LE.mapStand.refresh() after a resize.
   Classic script. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.mapStand = api; api.mount(root); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var OWN_MAX = 0.1, OTHER_MAX = 0.1, STEP = 3;

  function share(hero, p) {
    var w = Math.max(0, Math.min(hero.r, p.r) - Math.max(hero.l, p.l)), h = Math.max(0, Math.min(hero.b, p.b) - Math.max(hero.t, p.t));
    return (w * h) / Math.max(1, (p.r - p.l) * (p.b - p.t));
  }
  function measure(opt, x, y, s) {
    var w = opt.hero.w * s, h = opt.hero.h * s, box = { l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 };
    var own = 0, other = 0;
    opt.plates.forEach(function (p) { var v = share(box, p); if (p.id === opt.target) own = v; else other = Math.max(other, v); });
    return { own: own, other: other, inside: box.l >= 0 && box.t >= 0 && box.r <= opt.map.w && box.b <= opt.map.h };
  }
  function pick(opt) {
    var scales = opt.scales || [1, 0.85, 0.7], best = null;
    for (var si = 0; si < scales.length; si++) {
      var s = scales[si], reach = Math.max(opt.hero.w, opt.hero.h) * s * 1.4, found = null;
      var n = Math.ceil(reach / STEP);
      for (var iy = -n; iy <= n; iy++) for (var ix = -n; ix <= n; ix++) {
        var dx = ix * STEP, dy = iy * STEP, x = opt.stop.x + dx, y = opt.stop.y + dy, m = measure(opt, x, y, s);
        if (!m.inside) continue;
        var d = Math.hypot(dx, dy * 1.4);   // (a step up or down costs a little more than one sideways: the roads run along the map)
        if (m.own <= OWN_MAX && m.other <= OTHER_MAX && (!found || d < found.d)) found = { d: d, x: x, y: y, scale: s, own: m.own, other: m.other };
      }
      if (found) return found;
      // nothing free at this size: remember the least bad one and try a smaller her
      for (var jy = -n; jy <= n; jy += 2) for (var jx = -n; jx <= n; jx += 2) {
        var ex = jx * STEP, ey = jy * STEP, q = measure(opt, opt.stop.x + ex, opt.stop.y + ey, s); if (!q.inside) continue;
        var cost = q.own * 3 + q.other * 2 + Math.hypot(ex, ey) / 400;
        if (!best || cost < best.cost) best = { cost: cost, x: opt.stop.x + ex, y: opt.stop.y + ey, scale: s, own: q.own, other: q.other };
      }
    }
    return best || { x: opt.stop.x, y: opt.stop.y, scale: scales[scales.length - 1], own: 1, other: 1 };
  }

  // The way in: the road without its last point (the stop) and then the spot, but when the last bend would turn her round (100 degrees or more:
  // the spot lies behind the road she is on), the road points before it are left out one by one until the bend is gentle. from, road, spot in percent of the map,
  // size = { w, h } of the map in px; returns the points to walk (the last one is the spot).
  var MAX_TURN = 100;
  function turn(a, b, c) {
    var x1 = b.x - a.x, y1 = b.y - a.y, x2 = c.x - b.x, y2 = c.y - b.y, l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2);
    if (l1 < 3 || l2 < 3) return 0;
    return Math.acos(Math.max(-1, Math.min(1, (x1 * x2 + y1 * y2) / (l1 * l2)))) * 180 / Math.PI;
  }
  function approach(from, road, spot, size) {
    var px = function (q) { return { x: q.x / 100 * size.w, y: q.y / 100 * size.h }; };
    var pts = (road || []).slice(0, -1).concat([spot]);
    while (pts.length > 1) {
      var chain = [from].concat(pts), n = chain.length;
      if (n < 3 || turn(px(chain[n - 3]), px(chain[n - 2]), px(chain[n - 1])) < MAX_TURN) break;
      pts.splice(pts.length - 2, 1);   // leave out the point before the spot
    }
    return pts;
  }

  // ---- the page ----
  var win = null, lastPlace = null, cache = {};   // cache: the spot of a place at one map size (picked once, so a second visit finds her where she stood)
  function mount(w) { win = w; if (w.addEventListener) w.addEventListener('resize', function () { refresh(); }); }
  function placeEl(id) { var d = win.document; return id === 'games' ? d.querySelector('[data-games-place]') : d.querySelector('[data-place="' + id + '"]'); }
  function stand(placeId) {
    var LE = win && win.LE; if (!LE || !LE.mapPaths) return null;
    var stop = LE.mapPaths.stop(placeId); if (!stop) return null;
    var d = win.document, map = d.getElementById('map'), hero = d.getElementById('hero'), img = hero && hero.querySelector('img');
    if (!map || !img) return stop;
    var mr = map.getBoundingClientRect(); if (!mr.width || !mr.height) return stop;
    // her picture at full size: clear any earlier shrink first, then measure
    hero.style.removeProperty('--hs');
    var hr = img.getBoundingClientRect(); if (!hr.width) return stop;
    var key = placeId + '|' + Math.round(mr.width) + 'x' + Math.round(mr.height) + '|' + Math.round(hr.height);
    if (cache[key]) { lastPlace = placeId; if (cache[key].scale < 1) hero.style.setProperty('--hs', String(cache[key].scale)); return { x: cache[key].x, y: cache[key].y }; }
    var plates = [];
    d.querySelectorAll('#map .place').forEach(function (e) {
      if (e.hidden) return; var r = e.getBoundingClientRect(); if (r.width < 1) return;
      plates.push({ id: e === placeEl(placeId) ? placeId : (e.dataset.place || 'games'), l: r.left - mr.left, t: r.top - mr.top, r: r.right - mr.left, b: r.bottom - mr.top });
    });
    var res = pick({ map: { w: mr.width, h: mr.height }, plates: plates, hero: { w: hr.width, h: hr.height }, stop: { x: stop.x / 100 * mr.width, y: stop.y / 100 * mr.height }, target: placeId });
    lastPlace = placeId;
    if (res.scale < 1) hero.style.setProperty('--hs', String(res.scale));
    var out = { x: res.x / mr.width * 100, y: res.y / mr.height * 100, scale: res.scale };
    cache[key] = out;
    return { x: out.x, y: out.y };
  }
  // the window changed size: she stands at her place again (nothing moves while she is walking)
  function refresh() {
    if (!win || !lastPlace) return;
    var LE = win.LE; if (!LE || !LE.hero || !LE.hero.pos) return;
    var stop = LE.mapPaths && LE.mapPaths.stop(lastPlace), here = LE.hero.pos(); if (!stop || !here) return;
    var s = stand(lastPlace), hero = win.document.getElementById('hero');
    // only when she is standing near that place's stop
    if (s && Math.hypot(here.x - stop.x, here.y - stop.y) < 14 && hero) { hero.style.transition = 'none'; hero.style.left = s.x + '%'; hero.style.top = s.y + '%'; }
  }
  function forget() { lastPlace = null; if (win) { var h = win.document.getElementById('hero'); if (h) h.style.removeProperty('--hs'); } }
  return { pick: pick, approach: approach, MAX_TURN: MAX_TURN, mount: mount, stand: stand, refresh: refresh, forget: forget, OWN_MAX: OWN_MAX, OTHER_MAX: OTHER_MAX };
});
