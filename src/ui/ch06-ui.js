/* The sounds and the pictures of chapter 6 (my home) that are not cards and places:
   - the rhythm of level 3 ('ch06-rhythm', the level's replay): it is heard when the level opens and after a wrong answer (the level's replay.auto /
     afterWrong), and the speaker plays it again. The three picture cards light up one by one with the beats (class "beat" on the card, the first
     card of that kind that is not lit yet). Web Audio drum / bell / clap of sfx.js; nothing says a name;
   - the stage of level 1 (the door) and level 2 (the chime): a picture above the cards that shows what the child has done. The door is faded until a colour card
     is put on it (it takes that colour), a pattern card hangs in its middle; the chime is a bar with five shadows, each shadow becomes its piece when it is put
     there. It reads the slots of the page (#visual [data-slot]) so the round's own screen is not touched; whoever shows the level calls
     LE.ch06Ui.stage(level, container) once (round-ui, explorer's) and the stage keeps itself up to date and removes itself with the screen;
   - after the win: 'ch06-hold' (level 1: the door stays 1.5 s for the child to look at it, then done) and 'ch06-chime' (level 2: the chime sways and rings, then done).
   Classic script: window.LE.ch06Ui and require() in node (the pure parts: stageModel, hung, HOLD_MS). */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {}; root.LE.ch06Ui = api;
    if (root.LE.storyUi && root.LE.sfx) api.install(root.LE.storyUi, root.LE.sfx, root.setTimeout.bind(root));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var HOLD_MS = 1500, SWAY_MS = 1500;
  var DOOR_PLAIN = 'card.ch06.door-plain', CHIME_FRAME = 'card.ch06.windchime-frame';

  function reduced() { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }

  // ---- the pure part: what the stage shows for what is in the slots ----
  // placement: { slotId: kind | null }
  function stageModel(level, placement) {
    placement = placement || {};
    if (level && level.stage === 'door') {
      var color = placement.color || null, pattern = placement.pattern || null;
      return { kind: 'door', color: color, pattern: pattern, done: !!(color && pattern) };
    }
    if (level && level.stage === 'room') return { kind: 'room', done: false };
    if (level && level.stage === 'chime') {
      var hung = level.slots.filter(function (s) { return !!placement[s.id]; }).map(function (s) { return s.id; });
      return { kind: 'chime', hung: hung, total: level.slots.length, done: hung.length === level.slots.length };
    }
    return null;
  }

  // ---- the rhythm ----
  function lightCard(doc, kind, lit) {
    var cards = Array.prototype.slice.call(doc.querySelectorAll('#choices [data-item^="' + kind + '-"], #choices [data-stack="' + kind + '"], #visual [data-item^="' + kind + '-"]'));
    var c = cards.filter(function (x) { return !lit.has(x); })[0] || cards[0];
    if (!c) return null;
    lit.add(c); c.classList.add('beat');
    return c;
  }
  function playRhythm(level, opts) {
    opts = opts || {};
    var sfx = opts.sfx || (root.LE && root.LE.sfx), doc = opts.doc || root.document, pattern = (level && level.replay && level.replay.pattern) || [];
    var lit = new Set(), timers = [];
    var onBeat = function (i, kind) {
      var c = doc ? lightCard(doc, kind, lit) : null;
      if (c) timers.push(root.setTimeout(function () { c.classList.remove('beat'); }, 450));
    };
    var h = sfx ? sfx.playPattern(pattern, onBeat, { busy: opts.busy || function () { return !!(root.LE && root.LE.voice && root.LE.voice.busy && root.LE.voice.busy()); } }) : null;
    var finish = function () { if (opts.done) opts.done(); };
    if (!h) { finish(); return { stop: function () {} }; }
    h.done.then(function () { root.setTimeout(finish, 300); });
    return { stop: function () { h.stop(); timers.forEach(function (t) { root.clearTimeout(t); }); } };
  }

  // ---- the stage ----
  function imgOf(id) { var f = root.LE && root.LE.art && root.LE.art.files && root.LE.art.files[id]; return f ? f.file : null; }
  function kindOfItem(level, itemId) { var it = level.items.filter(function (x) { return x.id === itemId; })[0]; return it ? it.kind : null; }
  function readPlacement(doc, level) {
    var p = {};
    level.slots.forEach(function (s) {
      var el = doc.querySelector('#visual [data-slot="' + s.id + '"] [data-item]');
      p[s.id] = el ? kindOfItem(level, el.dataset.item) : null;
    });
    return p;
  }
  function pic(doc, id, css, cls) {
    var src = imgOf(id); if (!src) return null;
    var i = doc.createElement('img'); i.src = src; i.alt = ''; i.draggable = false; i.setAttribute('aria-hidden', 'true'); i.className = cls || ''; i.style.cssText = css; return i;
  }
  function art(level, role, o) { return root.LE && root.LE.artMap ? root.LE.artMap.artFor(level.levelId, role, o) : null; }

  // the box of a stage: the stage picture and the #visual that holds the places of the round have the SAME box (the places lie on the picture)
  var BOX = {
    door: 'width:min(56vw,24vh,230px);aspect-ratio:1',
    chime: 'width:100%;height:min(61vw,36vh,270px)',
    room: 'width:min(100%,400px,50vh);aspect-ratio:10/9'
  };
  // where each place lies on the stage, in percent of the stage box (the chime's are worked out from its picture, see chimeRects)
  var RECTS = {
    door: { color: [5, 3, 90, 94], pattern: [27, 22, 46, 46] },
    // room: the picture is the empty living room (door at the left, the sofa at the right); the mat below the door, the path in front, the big rug at the right
    room: { doorway: [1, 62, 26, 35], walkway: [29, 66, 31, 31], room: [62, 40, 37, 57] }
  };
  function build(doc, level) {
    var w = doc.createElement('div');
    w.className = 'ch06-stage ch06-' + level.stage; w.dataset.stage = level.stage; w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:relative;margin:0 auto;pointer-events:none;' + BOX[level.stage] + (level.stage === 'chime' ? ';overflow:hidden' : '');
    return w;
  }
  var CSS = '#visual.ch06-onstage{position:relative!important;display:block!important;padding:0!important;margin-left:auto!important;margin-right:auto!important;background:none!important;box-shadow:none!important;border:0!important;overflow:visible!important}' +
    '#visual.ch06-onstage .seq{position:absolute!important;inset:0!important;margin:0!important;padding:0!important;display:block!important;background:none!important;box-shadow:none!important;border:0!important;gap:0!important}' +
    '#visual.ch06-onstage .slot{position:absolute!important;margin:0!important;padding:0!important;min-width:0!important;min-height:0!important;max-width:none!important;border:0!important;background:transparent!important;box-shadow:none!important;border-radius:14px;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:2px;overflow:visible}' +
    '#visual.ch06-onstage .slot>.g,#visual.ch06-onstage .slot>.cap,#visual.ch06-onstage .slot>.empty,#visual.ch06-onstage .slot>.stepdots{display:none!important}' +
    '#visual.ch06-onstage[data-stage=door] .slot .item,#visual.ch06-onstage[data-stage=chime] .slot .item{opacity:0}' +
    '#visual.ch06-onstage[data-stage=room] .slot .item{width:46%!important;min-width:0!important;min-height:48px!important;aspect-ratio:1;margin:0!important;padding:2px!important}' +
    '#visual.ch06-onstage .slot.target{animation:ch06glow 1.3s ease-in-out infinite;z-index:3}' +
    '@keyframes ch06glow{0%,100%{box-shadow:0 0 0 3px rgba(255,214,102,.8),0 0 10px 2px rgba(255,214,102,.45)!important}50%{box-shadow:0 0 0 5px rgba(255,214,102,1),0 0 24px 8px rgba(255,214,102,.7)!important}}' +
    '@media (prefers-reduced-motion:reduce){#visual.ch06-onstage .slot.target{animation:none;box-shadow:0 0 0 5px rgba(255,214,102,1),0 0 18px 6px rgba(255,214,102,.6)!important}}';
  function ensureCss(doc) { if (doc.getElementById('ch06-css')) return; var st = doc.createElement('style'); st.id = 'ch06-css'; st.textContent = CSS; doc.head.appendChild(st); }
  function paintDoor(doc, w, level, m) {
    w.replaceChildren();
    // the door as it is without colour: the artists' faded door; until it is drawn the yellow door, grey and pale
    var base = pic(doc, DOOR_PLAIN, 'position:absolute;inset:0;width:100%;height:100%') || pic(doc, 'card.ch06.door-yellow', 'position:absolute;inset:0;width:100%;height:100%;filter:grayscale(1);opacity:.35');
    if (base) { base.className = 'ch06-door-base'; w.appendChild(base); }
    if (m.color) {
      var c = pic(doc, art(level, 'item', { id: m.color }) || 'card.ch06.' + m.color, 'position:absolute;inset:0;width:100%;height:100%', 'ch06-door-color');
      if (c) { w.appendChild(c); if (c.animate && !reduced()) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); }
    }
    if (m.pattern) {
      var p = pic(doc, 'card.ch06.' + m.pattern, 'position:absolute;left:30%;top:26%;width:40%;height:40%', 'ch06-door-pattern');
      if (p) { w.appendChild(p); if (p.animate && !reduced()) p.animate([{ opacity: 0, transform: 'translateY(-10px) scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 320 }); }
    }
  }
  var SHAPE_OF = { 'circle-a': 'card.ch06.windchime-circle', 'circle-b': 'card.ch06.windchime-circle', 'triangle-a': 'card.ch06.windchime-triangle', 'triangle-b': 'card.ch06.windchime-triangle', 'line-a': 'card.ch06.windchime-line' };
  // the hooks of the artists' bar (windchime-frame): x in percent of the picture, y 75.3% of its height; the bar itself only fills 14% - 86% of the width,
  // so the picture is drawn wider than the screen (CHIME_W) and the stage clips its empty sides. Neighbour parts are wider than the hook gap, so they hang
  // at two heights (1st, 3rd, 5th low; 2nd, 4th high) and never overlap.
  var HOOK_X = [24.5, 37.0, 49.5, 62.0, 74.6], HOOK_Y = 75.3, FRAME_RATIO = 384 / 1024, PIECE_W = 0.14, STAGGER = 0.09;
  function chimeWidth(stageW, stageH) { return Math.max(200, Math.min(stageW * 1.18, 540, stageH / 0.52)); }
  function paintChime(doc, w, level, m) {
    w.replaceChildren();
    var sw = w.clientWidth || 320, sh = w.clientHeight || 180, W = chimeWidth(sw, sh);
    var inner = doc.createElement('div'); inner.className = 'ch06-chime-inner';
    inner.style.cssText = 'position:absolute;top:0;left:50%;width:' + Math.round(W) + 'px;height:' + Math.round(sh) + 'px;transform:translateX(-50%)';
    w.appendChild(inner);
    var bar = pic(doc, CHIME_FRAME, 'position:absolute;left:0;top:0;width:100%;height:auto');
    if (bar) inner.appendChild(bar);
    else { var b = doc.createElement('div'); b.className = 'ch06-bar'; b.style.cssText = 'position:absolute;left:14%;right:14%;top:4%;height:12px;border-radius:7px;background:#9a6a3a;box-shadow:0 2px 0 #6b4423'; inner.appendChild(b); }
    var hookY = HOOK_Y / 100 * FRAME_RATIO * W;
    level.slots.forEach(function (s, i) {
      var on = m.hung.indexOf(s.id) !== -1, pw = PIECE_W * W, low = i % 2 === 0 ? 0 : -STAGGER * W;
      if (low === 0) { var str = doc.createElement('div'); str.className = 'ch06-string'; str.style.cssText = 'position:absolute;width:2px;background:#7a5a3a;left:' + (HOOK_X[i] / 100 * W - 1).toFixed(1) + 'px;top:' + hookY.toFixed(1) + 'px;height:' + (STAGGER * W).toFixed(1) + 'px'; inner.appendChild(str); }
      var im = pic(doc, SHAPE_OF[s.id], 'position:absolute;left:' + (HOOK_X[i] / 100 * W - pw / 2).toFixed(1) + 'px;top:' + (hookY + STAGGER * W + low).toFixed(1) + 'px;width:' + pw.toFixed(1) + 'px;height:auto;' + (on ? '' : 'filter:brightness(0);opacity:.22'), on ? 'ch06-hung' : 'ch06-shadow');
      if (im) { im.dataset.part = s.id; im.className = on ? 'ch06-hung' : 'ch06-shadow'; inner.appendChild(im); if (on && im.animate && !reduced()) im.animate([{ transform: 'translateY(-16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280 }); }
    });
  }
  var ZONE_ART = { doorway: 'card.ch06.zone-door', walkway: 'card.ch06.zone-walk', room: 'furn.rug.cloud' };
  function paintRoom(doc, w, level) {
    w.replaceChildren();
    var bg = pic(doc, 'home-living-room-empty', 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:0% 100%;border-radius:18px', 'ch06-room-bg');
    if (bg) w.appendChild(bg); else w.style.background = '#e9c48a';
    Object.keys(RECTS.room).forEach(function (id) {   // the three places are drawn: the door mat, the footprints, the big rug (the pictures of the slots)
      var r = RECTS.room[id], z = pic(doc, ZONE_ART[id], 'position:absolute;left:' + r[0] + '%;top:' + r[1] + '%;width:' + r[2] + '%;height:' + r[3] + '%;object-fit:contain;opacity:' + (id === 'room' ? '.85' : '.9'), 'ch06-zone ch06-zone-' + id);
      if (z) w.appendChild(z);
    });
  }
  // the rectangles of the places on the stage: { slotId: [left, top, width, height] } in px of the stage box (sw x sh)
  function chimeRects(level, sw, sh) {
    var W = chimeWidth(sw, sh), left0 = (sw - W) / 2, hookY = HOOK_Y / 100 * FRAME_RATIO * W, pw = PIECE_W * W, out = {};
    level.slots.forEach(function (s, i) {
      var low = i % 2 === 0 ? 0 : -STAGGER * W, cx = left0 + HOOK_X[i] / 100 * W, top = hookY + STAGGER * W + low;
      var wd = Math.max(pw + 10, 52), ht = Math.max(pw * 1.25, 56);
      out[s.id] = [cx - wd / 2, top - 4, wd, ht];
    });
    return out;
  }
  function placeSlots(doc, level, container, w) {
    var sw = w.clientWidth, sh = w.clientHeight; if (!sw || !sh) return;
    container.style.marginTop = (-sh) + 'px';
    var px = level.stage === 'chime' ? chimeRects(level, sw, sh) : null, pc = level.stage === 'chime' ? null : RECTS[level.stage];
    Array.prototype.forEach.call(container.querySelectorAll('[data-slot]'), function (el) {
      var id = el.dataset.slot, r = px ? px[id] : pc && pc[id]; if (!r) return;
      if (px) { el.style.left = r[0].toFixed(1) + 'px'; el.style.top = r[1].toFixed(1) + 'px'; el.style.width = r[2].toFixed(1) + 'px'; el.style.height = r[3].toFixed(1) + 'px'; }
      else { el.style.left = r[0] + '%'; el.style.top = r[1] + '%'; el.style.width = r[2] + '%'; el.style.height = r[3] + '%'; }
      el.style.zIndex = id === 'pattern' ? '2' : '1';
    });
  }
  // the door takes any card on its whole face: a colour card tapped on the pattern's middle still goes in the colour place (and the other way round)
  function redirect(doc, level, container) {
    container.addEventListener('click', function (e) {
      if (level.stage !== 'door') return;
      var held = doc.querySelector('#choices .item.held'); if (!held) return;
      var it = level.items.filter(function (x) { return x.id === held.dataset.item; })[0]; if (!it) return;
      var want = level.slots.filter(function (sl) { return (sl.accepts || []).indexOf(it.group) !== -1; })[0];
      var hit = e.target.closest ? e.target.closest('[data-slot]') : null;
      if (!want || !hit || hit.dataset.slot === want.id || e.target.closest('.item')) return;
      var el = container.querySelector('[data-slot="' + want.id + '"]'); if (!el) return;
      e.stopPropagation(); el.click();
    }, true);
  }
  function stage(level, container, opts) {
    opts = opts || {};
    var doc = opts.doc || root.document;
    if (!doc || !container || !level || !BOX[level.stage]) return null;
    ensureCss(doc);
    var w = build(doc, level), seen = '';
    // the round's screen rewrites the inside of `container` at every move, so the stage sits just before it (in its parent) and only watches it;
    // the container has the stage's box and lies over it (its places are the places on the picture)
    var host = container.parentNode || container;
    host.insertBefore(w, host === container ? container.firstChild : container);
    container.classList.add('ch06-onstage'); container.dataset.stage = level.stage;
    container.style.cssText += ';' + BOX[level.stage];
    redirect(doc, level, container);
    function refresh(force) {
      if (!w.parentNode) { if (mo) mo.disconnect(); return; }   // the screen has changed: the stage is gone and so is its watcher
      var m = stageModel(level, readPlacement(doc, level)), key = JSON.stringify(m) + '|' + w.clientWidth;
      if (force === true || key !== seen) {
        seen = key;
        if (level.stage === 'door') paintDoor(doc, w, level, m); else if (level.stage === 'chime') paintChime(doc, w, level, m); else paintRoom(doc, w, level);
        w.dataset.done = m && m.done ? '1' : '0'; w.dataset.state = key;
      }
      placeSlots(doc, level, container, w);
    }
    var mo = null, gone = null, onResize = function () { refresh(true); };
    refresh(true);
    mo = root.MutationObserver ? new root.MutationObserver(function () { refresh(); }) : null;
    if (mo) mo.observe(container, { childList: true, subtree: true });
    if (root.addEventListener) root.addEventListener('resize', onResize);
    function stop() {
      if (mo) mo.disconnect(); if (gone) root.clearInterval(gone); if (root.removeEventListener) root.removeEventListener('resize', onResize);
      if (w.parentNode) w.parentNode.removeChild(w);
      container.classList.remove('ch06-onstage'); container.style.marginTop = '';
    }
    gone = root.setInterval ? root.setInterval(function () { if (!w.parentNode || !doc.contains(container)) stop(); else if (container.dataset.stage !== level.stage) stop(); }, 500) : null;
    return { el: w, refresh: refresh, stop: stop };
  }

  // ---- after the win ----
  function hold(container, done) { root.setTimeout(function () { if (done) done(); }, reduced() ? 600 : HOLD_MS); return { total: HOLD_MS }; }
  function chime(container, done, opts) {
    opts = opts || {};
    var doc = opts.doc || root.document, sfx = opts.sfx || (root.LE && root.LE.sfx);
    var el = doc && doc.querySelector ? doc.querySelector('.ch06-stage.ch06-chime') : null;
    if (sfx) [0, 380, 760].forEach(function (d) { root.setTimeout(function () { try { sfx.playBeat('bell'); } catch (e) { /* no sound */ } }, d); });
    if (el && el.animate && !reduced()) el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(2.5deg)' }, { transform: 'rotate(-2.5deg)' }, { transform: 'rotate(1.5deg)' }, { transform: 'rotate(0)' }], { duration: SWAY_MS, easing: 'ease-in-out', transformOrigin: '50% 0' });
    root.setTimeout(function () { if (done) done(); }, reduced() ? 900 : SWAY_MS + 200);
    return { total: SWAY_MS };
  }

  function install(storyUi, sfx, later) {
    storyUi.registerReplay('ch06-rhythm', function (o) { playRhythm(o.level, { sfx: sfx, done: o.done }); });
  }
  return { install: install, stage: stage, stageModel: stageModel, chimeWidth: chimeWidth, HOOK_X: HOOK_X, playRhythm: playRhythm, hold: hold, chime: chime, HOLD_MS: HOLD_MS, SWAY_MS: SWAY_MS };
});
