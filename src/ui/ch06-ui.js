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
    door: 'width:min(50vw,22vh,230px);aspect-ratio:1',
    chime: 'width:100%;height:min(61vw,34vh,270px)',
    room: 'width:min(100%,400px,46vh);aspect-ratio:1'
  };
  // where each place lies on the stage, in percent of the stage box (the chime's are worked out from its picture, see chimeRects)
  var RECTS = {
    door: { color: [5, 3, 90, 94], pattern: [27, 22, 46, 46] },
    // room: the picture is the empty living room, cut from its left side and from y 28 % down (the door at the left; the floor is the lower half, the wall and the window show above); the three places lie on the FLOOR:
    // the mat below the door, the footprints of the path in front of it, and a big floor area at the right for the furniture and the decoration
    room: { doorway: [1, 55, 24, 43], walkway: [26, 66, 28, 32], room: [56, 47, 43, 51] }
  };
  function build(doc, level) {
    var w = doc.createElement('div');
    w.className = 'ch06-stage ch06-' + level.stage; w.dataset.stage = level.stage; w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;margin:0;pointer-events:none;z-index:0' + (level.stage === 'chime' ? ';overflow:hidden' : '');   // lies in the container (behind its places)
    return w;
  }
  var CSS = 'body.card-big .scene-stage.ch06-s{overflow-x:clip!important}' +
    'body.card-big .scene-stage #choices.ch06-tray[data-ch06=door],body.card-big .scene-stage #choices.ch06-tray[data-ch06=chime]{display:grid!important;grid-template-columns:repeat(3,calc(var(--card) + 8px));justify-content:center;justify-items:center;max-width:none!important;width:auto!important;gap:2px 8px}' +
    'body.card-big .scene-stage #choices.ch06-tray[data-ch06=door] .opt:has([data-item^=door-]){order:1}body.card-big .scene-stage #choices.ch06-tray[data-ch06=door] .opt:has([data-item^=pattern-]){order:2}body.card-big .scene-stage #choices.ch06-tray #done{order:3}' +   // colours in the first row, patterns in the second
    'body.card-big .scene-stage #choices.ch06-tray #done{grid-column:1/-1;justify-self:center;position:static!important}' +
    'body.card-big .scene-stage #choices.ch06-tray[data-ch06=chime] #done{grid-column:auto}' +   // five cards and the done button are two rows of three
    // a short wide screen: the picture is beside the cards, the cards in three columns and the done button in a column of its own
    '@media (max-height:450px){body.card-big .scene-stage.ch06-s{flex-direction:row!important;flex-wrap:nowrap;align-items:center!important;justify-content:flex-start;padding-left:16px!important;gap:10px}' +
    'body.card-big .scene-stage #choices.ch06-tray[data-ch06=door],body.card-big .scene-stage #choices.ch06-tray[data-ch06=chime]{grid-template-columns:repeat(3,calc(var(--card) + 8px)) auto;gap:2px 6px;width:auto!important;flex:none}' +
    'body.card-big .scene-stage #choices.ch06-tray #done{grid-column:4;grid-row:1/3;align-self:center}' +
    '#visual.ch06-onstage[data-stage=chime]{width:min(46vw,262px)!important;height:min(60vh,194px)!important}' +
    '#visual.ch06-onstage{margin-left:12px!important}#visual.ch06-onstage[data-stage=door]{width:min(34vw,56vh)!important}' +
    'body.card-big .scene-stage #choices.ch06-tray[data-ch06=chime] #done{grid-column:4;grid-row:1/3}' +
    '#visual.ch06-onstage[data-stage=room]{width:min(46vw,calc(62vh*1.26))!important;aspect-ratio:1.26!important}' +
    '#visual.ch06-onstage[data-stage=room] .slot[data-slot=doorway],#visual.ch06-onstage[data-stage=room] .slot[data-slot=walkway]{align-content:center;align-items:center}}' +   // (the name tag of 奶油 lies over the lowest part of the picture: what stands in the doorway or the path stands higher)
    '#visual.ch06-onstage{position:relative!important;display:block!important;padding:0!important;margin-left:auto!important;margin-right:auto!important;background:none!important;box-shadow:none!important;border:0!important;overflow:visible!important}' +
    '#visual.ch06-onstage .seq{position:absolute!important;inset:0!important;margin:0!important;padding:0!important;display:block!important;background:none!important;box-shadow:none!important;border:0!important;gap:0!important}' +
    '#visual.ch06-onstage .slot{position:absolute!important;margin:0!important;padding:0!important;min-width:0!important;min-height:0!important;max-width:none!important;border:0!important;background:transparent!important;box-shadow:none!important;border-radius:14px;display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:2px;overflow:visible}' +
    '#visual.ch06-onstage .slot>.cap,#visual.ch06-onstage .slot>.empty,#visual.ch06-onstage .slot>.stepdots{display:none!important}' +
    '#visual.ch06-onstage .slot>.g{position:absolute!important;opacity:0!important;pointer-events:none!important}' +   // the place's own picture is not shown (the stage draws it), it only keeps its size
    '#visual.ch06-onstage[data-stage=door] .slot .item,#visual.ch06-onstage[data-stage=chime] .slot .item{opacity:0;position:absolute!important;inset:0;width:100%!important;height:100%!important;min-height:0!important;margin:0!important}' +   // the card fills its place (a tap anywhere on the place takes it out)
    '#visual.ch06-onstage[data-stage=room] .slot .item{width:46%!important;min-width:0!important;min-height:48px!important;aspect-ratio:1;margin:0!important;padding:2px!important}' +
    // a place that can take the card in hand: a bright frame that hops a little (a drawn layer of its own, the place's own box stays as it is)
    '#visual.ch06-onstage .slot.target{z-index:3}' +
    '#visual.ch06-onstage .slot.target::after{content:"";position:absolute;inset:0;border:3px solid #ffc933;border-radius:14px;background:none;box-shadow:0 0 0 2px #fff6dc,0 0 12px 4px rgba(255,201,51,.75);pointer-events:none;animation:ch06hop 1s ease-in-out infinite}' +
    '@keyframes ch06hop{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-5px) scale(1.03)}}' +
    '@media (prefers-reduced-motion:reduce){#visual.ch06-onstage .slot.target::after{animation:none}}' +
    // the room: the places are drawn as dashed floor areas; what stands in them is the furniture itself (no card behind), on the floor, never above it
    '#visual.ch06-onstage[data-stage=room] .slot{container-type:size;align-content:flex-end;justify-content:center;align-items:flex-end;gap:0}' +
    '#visual.ch06-onstage[data-stage=room] .slot .item{width:min(70cqw,90cqh)!important;height:min(70cqw,90cqh)!important;min-width:0!important;min-height:0!important;aspect-ratio:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;outline:0!important;box-shadow:none!important}' +
    '#visual.ch06-onstage[data-stage=room] .slot:has(.item ~ .item) .item{width:min(49cqw,49cqh)!important;height:min(49cqw,49cqh)!important}' +
    '#visual.ch06-onstage[data-stage=room] .slot .item>.g{display:block!important;width:100%;height:100%;line-height:0}' +
    '#visual.ch06-onstage[data-stage=room] .slot .item img.art,#visual.ch06-onstage[data-stage=room] .slot .item svg{width:100%!important;height:100%!important;object-fit:contain;filter:drop-shadow(0 3px 2px rgba(70,40,10,.4))}' +
    '#visual.ch06-onstage[data-stage=room] .ch06-zone-frame{position:absolute;border:3px dashed rgba(255,246,220,.85);border-radius:16px;background:rgba(255,246,220,.12);pointer-events:none}' +
    // the chime: a cream board with stitches behind the whole chime (the bar never lies on the house)
    '#visual.ch06-onstage[data-stage=chime] .ch06-plate{position:absolute;inset:2px 4px;border-radius:22px;background:#fff6dc;border:3px dashed #d4a35a;box-shadow:0 0 0 4px #fff6dc,0 6px 12px rgba(60,40,10,.28)}' +
    // level 3: the speaker above is the start of the level: big, and it hops until the child has pressed it once
    '.scene-stage #visual>.story-replay[data-replay="ch06-rhythm"]{width:64px;height:64px;min-width:64px;min-height:64px}' +
    '.scene-stage #visual>.story-replay[data-replay="ch06-rhythm"] .ib img.art,.scene-stage #visual>.story-replay[data-replay="ch06-rhythm"] .ib svg{width:40px;height:40px}' +
    '#visual[data-heard="0"]>.story-replay[data-replay="ch06-rhythm"]:not(.on){animation:ch06hop 1s ease-in-out infinite}' +
    '@media (prefers-reduced-motion:reduce){#visual[data-heard="0"]>.story-replay[data-replay="ch06-rhythm"]{animation:none}}' +
    // a short wide screen: the four places of the rhythm are a little lower in height (44 px pictures) so the small speakers under the cards stay clear of 奶油's name tag
    '@media (max-height:450px){body.card-big .scene-stage #visual:has(>.story-replay[data-replay="ch06-rhythm"]) .slot .empty,body.card-big .scene-stage #visual:has(>.story-replay[data-replay="ch06-rhythm"]) .slot .item,body.card-big .scene-stage #visual:has(>.story-replay[data-replay="ch06-rhythm"]) .slot .item img.art,body.card-big .scene-stage #visual:has(>.story-replay[data-replay="ch06-rhythm"]) .slot .item svg{width:44px!important;height:44px!important}body.card-big .scene-stage #visual:has(>.story-replay[data-replay="ch06-rhythm"]) .slot{min-width:56px!important;padding-top:0!important;padding-bottom:0!important}' +
    '@media (max-height:450px){body:has(#visual[data-heard]) .scene-dialog.framed{padding-bottom:12px}}' +   // the long sentence of level 3 is two lines: its second line ends 12 px above the box's edge (not on the stitched seam)
    '#visual:has(>.story-replay[data-replay="ch06-rhythm"]){position:relative}#visual>.story-replay[data-replay="ch06-rhythm"]{position:absolute;left:4px;top:-3px}}';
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
  function chimeWidth(stageW, stageH) { return Math.max(200, Math.min(540, stageH / 0.52, Math.max(stageW * 1.18, 362))); }   // 362: the five hooks are 45 px apart at least (a place of 44 px each, side by side)
  function paintChime(doc, w, level, m) {
    w.replaceChildren();
    var sw = w.clientWidth || 320, sh = w.clientHeight || 180, W = chimeWidth(sw, sh);
    var plate = doc.createElement('div'); plate.className = 'ch06-plate'; w.appendChild(plate);   // the board the chime hangs on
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
      var im = pic(doc, SHAPE_OF[s.id], 'position:absolute;left:' + (HOOK_X[i] / 100 * W - pw / 2).toFixed(1) + 'px;top:' + (hookY + STAGGER * W + low).toFixed(1) + 'px;width:' + pw.toFixed(1) + 'px;height:auto;' + (on ? '' : 'filter:brightness(0);opacity:.78'), on ? 'ch06-hung' : 'ch06-shadow');
      if (im) { im.dataset.part = s.id; im.className = on ? 'ch06-hung' : 'ch06-shadow'; inner.appendChild(im); im.addEventListener('load', function () { if (w.parentNode) placeSlots(doc, level, w.parentNode, w); }); if (on && im.animate && !reduced()) im.animate([{ transform: 'translateY(-16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280 }); }
    });
  }
  var ZONE_ART = { doorway: 'card.ch06.zone-door', walkway: 'card.ch06.zone-walk', room: 'furn.rug.cloud' };
  function paintRoom(doc, w, level) {
    w.replaceChildren();
    // the picture (3:2) shows from 28 % of its height down (the floor is half of what is seen: wall and window above), from its left edge; the width shown follows the box
    var src = imgOf('home-living-room-empty'), A = (w.clientWidth || 300) / (w.clientHeight || 300), frac = Math.min(1, A * 0.72 * 1024 / 1536);
    if (src) {
      var bg = doc.createElement('div'); bg.className = 'ch06-room-bg';
      bg.style.cssText = 'position:absolute;inset:0;border-radius:18px;background:url("' + src + '") 0 100% / ' + (100 / frac).toFixed(1) + '% auto no-repeat';
      w.appendChild(bg);
    } else w.style.background = '#e9c48a';
    Object.keys(RECTS.room).forEach(function (id) {   // the three places are drawn: the door mat, the footprints, the big rug (the pictures of the slots), each in a dashed floor frame
      var r = RECTS.room[id], fr = doc.createElement('div'); fr.className = 'ch06-zone-frame ch06-frame-' + id;
      fr.style.cssText = 'left:' + r[0] + '%;top:' + r[1] + '%;width:' + r[2] + '%;height:' + r[3] + '%'; w.appendChild(fr);
      var z = pic(doc, ZONE_ART[id], 'position:absolute;left:' + r[0] + '%;top:' + r[1] + '%;width:' + r[2] + '%;height:' + r[3] + '%;object-fit:contain;opacity:' + (id === 'room' ? '.85' : '.9'), 'ch06-zone ch06-zone-' + id);
      if (z) w.appendChild(z);
    });
  }
  // the rectangles of the places on the stage: { slotId: [left, top, width, height] } in px of the stage box (sw x sh)
  // each place lies on its own shadow: as wide as the space between two hooks (so neighbours never overlap; 44 px at least by chimeWidth), as high as the shadow
  function chimeRects(level, sw, sh, w) {
    var W = chimeWidth(sw, sh), left0 = (sw - W) / 2, hookY = HOOK_Y / 100 * FRAME_RATIO * W, pw = PIECE_W * W, out = {}, gap = (HOOK_X[1] - HOOK_X[0]) / 100 * W - 1;
    var wr = w && w.getBoundingClientRect ? w.getBoundingClientRect() : null;
    level.slots.forEach(function (s, i) {
      var low = i % 2 === 0 ? 0 : -STAGGER * W, cx = left0 + HOOK_X[i] / 100 * W, top = hookY + STAGGER * W + low, ht = pw * 1.25;
      var im = w && w.querySelector ? w.querySelector('[data-part="' + s.id + '"]') : null;
      if (im && wr) { var r = im.getBoundingClientRect(); if (r.height > 4) { ht = r.height; top = r.top - wr.top; } }
      out[s.id] = [cx - gap / 2, top, gap, ht];
    });
    return out;
  }
  function placeSlots(doc, level, container, w) {
    var sw = w.clientWidth, sh = w.clientHeight; if (!sw || !sh) return;
    var px = level.stage === 'chime' ? chimeRects(level, sw, sh, w) : null, pc = level.stage === 'chime' ? null : RECTS[level.stage];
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
  var currentStage = null;
  function stage(level, container, opts) {
    opts = opts || {};
    if (currentStage) { currentStage.stop(); currentStage = null; }
    var doc = opts.doc || root.document;
    if (!doc || !container || !level) return null;
    ensureCss(doc);
    if (!BOX[level.stage]) {   // no picture to draw: level 3 only marks its speaker (it hops until the child has pressed it)
      if (!(level.replay && level.replay.key === 'ch06-rhythm')) return null;
      container.dataset.heard = '0';
      var heard = function (e) { if (e.target.closest && e.target.closest('.story-replay')) { container.dataset.heard = '1'; container.removeEventListener('click', heard, true); } };
      container.addEventListener('click', heard, true);
      var away = root.setInterval ? root.setInterval(function () { var L = root.LE; if (!doc.contains(container) || !(L && L.scene && L.scene.active() && STORY_SCENES.indexOf(L.scene.area()) !== -1)) currentStage && currentStage.stop(); }, 500) : null;
      currentStage = { el: null, refresh: function () {}, stop: function () { if (away) root.clearInterval(away); container.removeEventListener('click', heard, true); delete container.dataset.heard; currentStage = null; } };
      return currentStage;
    }
    var w = build(doc, level), seen = '';
    // the container has the stage's box and the stage fills it (the places are the places on the picture). The round's screen rewrites the inside of
    // the container at every move: the watcher puts the stage back as the first thing in it (before the browser paints)
    container.insertBefore(w, container.firstChild);
    container.classList.add('ch06-onstage'); container.dataset.stage = level.stage;
    var oldStyle = container.getAttribute('style');
    container.style.cssText += ';flex:none;' + BOX[level.stage];
    var choices = doc.getElementById('choices'), st = doc.getElementById('scene-stage');
    if (choices) { choices.classList.add('ch06-tray'); choices.dataset.ch06 = level.stage; }
    if (st) st.classList.add('ch06-s'), st.dataset.ch06 = level.stage;
    redirect(doc, level, container);
    function refresh(force) {
      if (stopped) return;
      if (w.parentNode !== container) container.insertBefore(w, container.firstChild);
      var m = stageModel(level, readPlacement(doc, level)), key = JSON.stringify(m) + '|' + w.clientWidth;
      if (force === true || key !== seen) {
        seen = key;
        if (level.stage === 'door') paintDoor(doc, w, level, m); else if (level.stage === 'chime') paintChime(doc, w, level, m); else paintRoom(doc, w, level);
        w.dataset.done = m && m.done ? '1' : '0'; w.dataset.state = key;
      }
      placeSlots(doc, level, container, w);
    }
    var mo = null, gone = null, stopped = false, onResize = function () { refresh(true); };
    refresh(true);
    mo = root.MutationObserver ? new root.MutationObserver(function () { refresh(); }) : null;
    if (mo) mo.observe(container, { childList: true, subtree: true });
    if (root.addEventListener) root.addEventListener('resize', onResize);
    function stop() {
      stopped = true;
      if (mo) mo.disconnect(); if (gone) root.clearInterval(gone); if (root.removeEventListener) root.removeEventListener('resize', onResize);
      if (w.parentNode) w.parentNode.removeChild(w);
      container.classList.remove('ch06-onstage'); delete container.dataset.stage;
      if (oldStyle === null) container.removeAttribute('style'); else container.setAttribute('style', oldStyle);
      var c2 = doc.getElementById('choices'), s2 = doc.getElementById('scene-stage');
      if (c2) { c2.classList.remove('ch06-tray'); delete c2.dataset.ch06; }
      if (s2) { s2.classList.remove('ch06-s'); delete s2.dataset.ch06; }
    }
    gone = root.setInterval ? root.setInterval(function () { var L = root.LE; if (!doc.contains(container) || !(L && L.scene && L.scene.active() && STORY_SCENES.indexOf(L.scene.area()) !== -1)) stop(); }, 500) : null;
    currentStage = { el: w, refresh: refresh, stop: stop };
    return currentStage;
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

  // ---- the way into my home and back into the story ----
  // In the scenes of the chapter the top bar has a button "my home" (the room is one tap away, and the story goes on from the same level when the
  // child comes back through the home place). In the room, once the chapter is done, a button plays the chapter again.
  var STORY_SCENES = ['homedoor', 'homeroom'];
  function iconButton(doc, id, label, picId, onclick) {
    var b = doc.createElement('button'); b.type = 'button'; b.id = id; b.className = 'iconbtn ch06-topbtn'; b.setAttribute('aria-label', label);
    b.style.cssText = 'min-width:48px;min-height:48px;padding:4px;border-radius:24px;background:#fff8e8;border:2px solid #e8c98a;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none';
    var src = imgOf(picId);
    if (src) { var i = doc.createElement('img'); i.src = src; i.alt = ''; i.setAttribute('aria-hidden', 'true'); i.draggable = false; i.style.cssText = 'width:36px;height:36px;display:block;object-fit:contain'; b.appendChild(i); }
    else b.textContent = label;
    b.onclick = onclick;
    return b;
  }
  function chapterDoneNow() { var L = root.LE; try { return !!(L && L.storyFlow && L.stories.chapter('ch06') && L.storyFlow.chapterDone(typeof state !== 'undefined' ? state : null, 'ch06')); } catch (e) { return false; } }
  function replayChapter() {
    var L = root.LE, ch = L && L.stories && L.stories.chapter('ch06'); if (!ch) return;
    L.storyUi.forget();
    var first = ch.stories[0];
    if (L.scene.active()) L.scene.leave();
    if (L.scene.ensure(first.sceneArea || ch.area, null)) L.storyUi.tell(first.id);
  }
  function syncTopButtons(doc) {
    var L = root.LE, top = doc.getElementById('scene-top'); if (!L || !L.scene || !top || !L.scene.active()) return;
    var area = L.scene.area(), home = doc.getElementById('ch06-home-btn'), again = doc.getElementById('ch06-replay-btn');
    if (STORY_SCENES.indexOf(area) !== -1) {
      if (!home) { var b = iconButton(doc, 'ch06-home-btn', '我的家，去布置房間', 'icon.area-home', function () { if (root.showHome) root.showHome(); }); var map = top.querySelector('.ib-map'); top.insertBefore(b, map ? map.nextSibling : top.firstChild); }
    } else if (home) home.remove();
    if (area === 'home' && chapterDoneNow()) {
      if (!again) { var r = iconButton(doc, 'ch06-replay-btn', '再玩一次第六章', 'icon.story-again', replayChapter); var m2 = top.querySelector('.ib-map'); top.insertBefore(r, m2 ? m2.nextSibling : top.firstChild); }
    } else if (again) again.remove();
  }

  function install(storyUi, sfx, later) {
    storyUi.registerReplay('ch06-rhythm', function (o) { playRhythm(o.level, { sfx: sfx, done: o.done }); });
    storyUi.registerAfterWin('ch06-hold', function (container, done) { hold(container, done); });
    storyUi.registerAfterWin('ch06-chime', function (container, done) { chime(container, done); });
    var doc = root.document;
    if (doc && doc.body && root.MutationObserver) {
      var queued = false, run = function () { queued = false; syncTopButtons(doc); };
      new root.MutationObserver(function () { if (!queued) { queued = true; root.setTimeout(run, 0); } }).observe(doc.body, { childList: true, attributes: true, attributeFilter: ['class'] });
    }
  }
  return { install: install, replayChapter: replayChapter, syncTopButtons: syncTopButtons, stage: stage, stageModel: stageModel, chimeWidth: chimeWidth, HOOK_X: HOOK_X, playRhythm: playRhythm, hold: hold, chime: chime, HOLD_MS: HOLD_MS, SWAY_MS: SWAY_MS };
});
