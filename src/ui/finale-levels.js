/* UI of the finale's levels (levels-finale.js): what the shared round screen does not know.
   Level 1: each villager's card carries the colour and the sign of its chapter's light (a coloured frame and the little light of glyphs.js,
   the same two the empty places show), so a child who cannot read can match a card to a place by looking: the sign is never the only way
   (the frame is the colour), and the colour is never the only way (the sign). The card keeps its place in the tray and in the slot.
   Level 4: the six places light with the beats (finale-ui.js flash). Nothing here changes a rule.
   Classic script: needs window.LE.levelsFinale and the page's `lvl` (round-ui.js). */
(function () {
  'use strict';
  if (!(window.LE && LE.levelsFinale && LE.glyphs)) return;
  var F = LE.levelsFinale, HEX = { red: '#d9342b', blue: '#2f6fd6', yellow: '#e0a800', pink: '#e0508c', green: '#3c9a3c', purple: '#8148c8' };
  var colourOf = {};
  F.CHAPTERS.forEach(function (c, i) { colourOf[c] = F.COLORS[i]; });
  var css = document.createElement('style');
  // body.fin-lv: a level of the finale. Six places in ONE row on every screen (a place is 44 px or more: (width - 24) / 6 - 3, 72 at most), each place
  // draws its colour and its sign (levels 1 and 3) or its dots (level 4); a card put in it shrinks to the place and keeps its picture.
  css.textContent =
    'body.fin-lv{--fcell:clamp(44px,calc((100vw - 24px) / 6 - 3px),72px)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]{display:flex;flex-wrap:nowrap;justify-content:center;align-items:flex-start;gap:3px;max-width:none;padding:2px 4px;--card:var(--fcell);--cell:var(--fcell)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot{flex:0 0 auto;min-width:0!important;width:var(--fcell)!important;box-sizing:border-box!important;padding:0!important;gap:1px;position:relative;flex-direction:column;align-items:center}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot{min-height:calc(var(--fcell) + 6px)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot:has(>.stepdots){min-height:calc(var(--fcell) + 17px)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.empty{width:var(--fcell);height:var(--fcell);display:block}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.g{display:block;position:absolute;left:0;top:0;width:var(--fcell);height:var(--fcell);line-height:0}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.g svg,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.g img{width:100%;height:100%;padding:3px;box-sizing:border-box}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot:has(.item)>.g,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot:has(.stepdots)>.g{display:none}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item{position:absolute;left:0;top:0;width:var(--fcell);height:var(--fcell)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item img.art,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item svg{width:var(--fcell);height:var(--fcell)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.stepdots{position:static;display:block;font-size:10px;line-height:1;letter-spacing:1px;margin-top:2px;flex:none;order:2;white-space:nowrap}' +
    // a card in the hand: the places that take it show a frame (a line and a glow, nothing filling it) and hop
    'body.fin-lv .slot.target::after{content:"";position:absolute;left:-2px;top:-2px;right:-2px;bottom:-2px;border:3px solid #ffc933;border-radius:12px;box-shadow:0 0 10px 3px rgba(255,201,51,.8);background:none;pointer-events:none}' +
    'html body.fin-lv .slot.target{position:relative;border:3px dashed #b9c8ae;background:#fffdf5;box-shadow:none;animation:none}' +   // (the page's own blue frame is 2 px thicker and would move the places)
    // level 2: the four cards keep their size when one has gone into its place (the page makes three cards bigger than four), so the buttons beside them stay
    'html body.fin-same.card-big .scene-stage #choices{--card:var(--card-many)}' +
    'html body.fin-same .slot>.item{max-width:100%;box-sizing:border-box}' +
    'html body.fin-same.card-big .scene-stage #choices{position:relative;padding-bottom:72px}' +
    'html body.fin-same.card-big .scene-stage #choices>#done{position:absolute;left:2px;bottom:0;margin:0}' +
    '.fin-vcard{box-shadow:0 0 0 4px var(--fc) inset,0 2px 0 rgba(0,0,0,.08)!important;position:relative}' +
    '.fin-vcard>.fin-sign{position:absolute;left:3px;top:3px;width:26px;height:26px;display:block;pointer-events:none;line-height:0}' +
    '.fin-vcard>.fin-sign svg,.fin-vcard>.fin-sign img{display:block;width:100%;height:100%}' +
    '.slot .fin-vcard>.fin-sign{width:16px;height:16px;left:1px;top:1px}';
  document.head.appendChild(css);

  function onLevel1() { return typeof lvl !== 'undefined' && lvl && lvl.levelId === 'cloudhouse.restore-star.L1'; }
  // the tray keeps the height it had when the level opened, and the done button stays where it stood (a card that leaves the tray lets the others
  // move up; the button beside them must not follow). Level 2 does this in CSS (fin-same); here the others pin the button to its first place.
  var trayFor = null;
  function holdTray() {
    var ch = document.getElementById('choices'), dn = document.getElementById('done'), id = typeof lvl !== 'undefined' && lvl ? lvl.levelId : null;
    if (!ch) return;
    if (!document.body.classList.contains('fin-lv')) { ch.style.minHeight = ''; ch.style.minWidth = ''; ch.style.position = ''; if (dn) { dn.style.position = ''; dn.style.left = ''; dn.style.top = ''; dn.style.margin = ''; } trayFor = null; return; }
    if (trayFor === id) return;
    trayFor = id; ch.style.minHeight = ''; ch.style.minWidth = ''; ch.style.position = '';
    if (dn) { dn.style.position = ''; dn.style.left = ''; dn.style.top = ''; dn.style.margin = ''; }
    pinned = false;
  }
  // pinned at the first touch (the screen has settled by then), before the first card leaves the tray
  var pinned = false, pinAt = null;
  function applyPin() {
    var ch = document.getElementById('choices'), dn = document.getElementById('done');
    if (!pinned || !pinAt || !ch) return;
    if (ch.style.minHeight !== pinAt.h + 'px') ch.style.minHeight = pinAt.h + 'px';
    if (ch.style.minWidth !== pinAt.w + 'px') ch.style.minWidth = pinAt.w + 'px';   // (the page draws the tray again after every card: the pin is put back)
    if (pinAt.sw) { var sl = document.querySelectorAll('#visual [data-slot]'); for (var i = 0; i < sl.length && i < pinAt.sw.length; i++) if (sl[i].style.width !== pinAt.sw[i] + 'px') { sl[i].style.boxSizing = 'border-box'; sl[i].style.width = pinAt.sw[i] + 'px'; } }   // (a card that goes into its place must not make the place wider)
    if (dn && pinAt.x !== null && dn.style.position !== 'absolute') {
      ch.style.position = 'relative';
      dn.style.position = 'absolute'; dn.style.margin = '0'; dn.style.left = pinAt.x + 'px'; dn.style.top = pinAt.y + 'px';
    }
  }
  function pin() {
    var ch = document.getElementById('choices'), dn = document.getElementById('done');
    if (pinned || !ch || !document.body.classList.contains('fin-lv') || !ch.querySelector('[data-item]')) return;
    var c = ch.getBoundingClientRect(), d = dn ? dn.getBoundingClientRect() : null;
    pinAt = { h: Math.round(c.height), w: Math.round(c.width), x: null, y: null };
    if (d && !document.body.classList.contains('fin-same')) { pinAt.x = Math.round(d.left - c.left); pinAt.y = Math.round(d.top - c.top); }
    if (document.body.classList.contains('fin-same')) pinAt.sw = Array.prototype.map.call(document.querySelectorAll('#visual [data-slot]'), function (e) { return Math.round(e.getBoundingClientRect().width); });
    pinned = true;
    applyPin();
  }
  // nothing in these levels scrolls: if the page scrolls its stage on its own (scroll-into-view), it goes straight back, the places stay where they were
  document.addEventListener('scroll', function (e) {
    var t = e.target;
    if (t && t.id === 'scene-stage' && document.body.classList.contains('fin-lv') && t.scrollTop) t.scrollTop = 0;
  }, true);
  document.addEventListener('pointerdown', pin, true);
  document.addEventListener('click', pin, true);
  window.addEventListener('resize', function () { trayFor = null; });
  function decorate() {
    document.body.classList.toggle('fin-lv', typeof lvl !== 'undefined' && !!lvl && /^cloudhouse\.restore-star\./.test(lvl.levelId));
    document.body.classList.toggle('fin-same', typeof lvl !== 'undefined' && !!lvl && lvl.levelId === 'cloudhouse.restore-star.L2');
    holdTray();
    applyPin();
    if (!onLevel1()) return;
    var cards = document.querySelectorAll('#choices [data-item], #visual [data-slot] [data-item]');
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i], c = colourOf[el.dataset.item];
      if (!c || el.dataset.fin) continue;
      el.dataset.fin = c; el.classList.add('fin-vcard'); el.style.setProperty('--fc', HEX[c]);
      var s = document.createElement('span'); s.className = 'fin-sign'; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = LE.glyphs.html('svg:light-' + c, null);
      el.appendChild(s);
    }
  }
  var queued = false;
  new MutationObserver(function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; decorate(); }); })
    .observe(document.body, { childList: true, subtree: true });
  LE.finaleLevels = { decorate: decorate, HEX: HEX };
})();
