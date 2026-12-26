/* The guide on the map: when a child taps a place whose chapter has not had its turn, the guide (Butter) does not say no: he says
   "我們先跟著發光腳印，去{place}。", glowing footprints appear on the road from where the explorer stands to the place that is next, and
   that place glows. The footprints stay until the child taps anywhere else (a tap on the glowing place goes there as usual).
   Also keeps the map honest: a place that is not there yet (the garden, the farm, the cloud house before their chapter) is hidden.
   The rules are src/domain/story-flow.js placeGate(); the roads are src/content/map-paths.js. Footprints are drawn with CSS (art.css),
   in reduced motion they are simply lit. Classic script: window.LE.mapLead. */
(function () {
  'use strict';
  const STEP = 13;   // distance between two footprint pictures, in the units of map-paths.dist (percent, x stretched by the picture's 3:2)
  const ICON = 'icon.story-forward';   // the same glowing footprints the child sees on the result page (three prints going up and to the right)
  const ICON_HEADING = -45;   // the way that picture points, in degrees (0 = right, clockwise, y down)
  let trail = null, target = null;

  // ?story=off and ?scene=off are the old page: the places are not led and none is hidden
  const old = () => /[?&](story|scene)=off(&|$)/.test(location.search);
  const mapEl = () => document.getElementById('map');
  const buttonOf = (id) => document.querySelector('[data-place="' + id + '"]');

  function clear() {
    if (trail) { trail.remove(); trail = null; }
    if (target) { target.classList.remove('place-lead'); target = null; }
  }

  // footprints along the polyline from -> route, one every STEP; each turned the way the road goes
  function steps(from, route) {
    const pts = [[from.x, from.y]].concat(route.map((p) => [p.x, p.y])), out = [];
    let acc = STEP * 0.5;   // distance of the next footprint from the start of the current piece
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = LE.mapPaths.dist(a, b);
      if (len === 0) continue;
      const ang = Math.atan2(b[1] - a[1], (b[0] - a[0]) * LE.mapPaths.ASPECT) * 180 / Math.PI;
      for (; acc < len; acc += STEP) out.push({ x: a[0] + (b[0] - a[0]) * acc / len, y: a[1] + (b[1] - a[1]) * acc / len, ang: ang, left: out.length % 2 === 0 });
      acc -= len;
    }
    return out;
  }

  // show the way to the place `id` (the one that is next). Returns the number of footprints (0: no road data, the glow still shows).
  function lead(id) {
    clear();
    const map = mapEl(), btn = buttonOf(id);
    if (!map || !btn) return 0;
    target = btn; btn.classList.add('place-lead');
    const here = LE.hero && LE.hero.pos ? LE.hero.pos() : { x: 50, y: 80 };
    const route = LE.mapPaths && LE.mapPaths.route(here, id);
    if (!route) return 0;
    trail = document.createElement('div');
    trail.className = 'lead-trail'; trail.setAttribute('aria-hidden', 'true');
    const list = steps(here, route);
    list.forEach((s, i) => {
      const e = document.createElement('span');
      e.className = 'lead-step';
      e.innerHTML = LE.glyphs.html('👣', ICON);   // the picture; the plain emoji only if the file is missing
      e.style.left = s.x + '%'; e.style.top = s.y + '%';
      e.style.setProperty('--ang', (s.ang - ICON_HEADING) + 'deg'); e.style.setProperty('--i', i);
      trail.append(e);
    });
    map.append(trail);
    return list.length;
  }

  // what a tap on a place does first: true when the guide took it (the place is not its turn), false when the place may be entered
  function tap(id) {
    if (old() || !(LE.storyFlow && LE.storyFlow.placeGate)) return false;
    const g = LE.storyFlow.placeGate(state, id);
    if (g.allowed || !g.redirectPlaceId) return false;
    lead(g.redirectPlaceId);
    const line = 'guide.follow.' + g.redirectPlaceId;
    if (LE.voiceLines.has(line)) say([line], false);
    return true;
  }

  // hide the places that are not there yet; show the ones that are
  function sync() {
    if (!(LE.storyFlow && LE.storyFlow.placeGate)) return;
    if (LE.mapPaths && LE.mapPaths.setActive) LE.mapPaths.setActive(old() ? [] : LE.storyFlow.mapPieces(state));
    // the old page shows its own places only; a place that exists for the main story alone (the garden) is not there
    if (old()) { document.querySelectorAll('[data-place]').forEach((b) => { b.hidden = b.hasAttribute('data-new-place'); }); return; }
    document.querySelectorAll('[data-place]').forEach((b) => {
      b.hidden = !LE.storyFlow.placeGate(state, b.dataset.place).visible;
      if (b.dataset.movedAt) { const at = b.dataset.movedAt.split(','), moved = LE.storyFlow.mapPieces(state).indexOf('storyMoved') !== -1; if (!b.dataset.homeAt) b.dataset.homeAt = b.style.left + ',' + b.style.top; const to = moved ? at : b.dataset.homeAt.split(','); b.style.left = to[0]; b.style.top = to[1]; }   // a place that stands somewhere else once the map has the moved story house
      if (!b.hidden && typeof placeArt === 'function') placeArt(b, b.dataset.place);   // a place's picture is fetched when it first shows
    });
    appeared();
  }

  // The cloud house has just come: Butter leads the way there, once in this visit, while its first story is still to be told.
  let ledCloud = false;
  function appeared() {
    if (ledCloud || !LE.storyFlow.currentMainline) return;
    const b = buttonOf('cloudhouse');
    if (!b || b.hidden) return;
    const cur = LE.storyFlow.currentMainline(state);
    if (cur.mode !== 'story' || cur.placeId !== 'cloudhouse' || !cur.fresh) return;
    ledCloud = true;
    lead('cloudhouse');
    if (LE.voiceLines.has('guide.follow.cloudhouse')) say(['guide.follow.cloudhouse'], false);
  }

  // a tap that is not on the glowing place lets the footprints go
  document.addEventListener('click', (e) => { if (trail && !(e.target.closest && e.target.closest('.place-lead'))) clear(); }, true);

  LE.mapLead = { lead, tap, clear, sync, steps, active: () => !!trail };
  // the map is on the screen from the start: show or hide its places once everything is loaded (a place that came with a chapter, the garden)
  window.addEventListener('load', () => { try { sync(); } catch (e) { /* the map stays as the page wrote it */ } });
})();
