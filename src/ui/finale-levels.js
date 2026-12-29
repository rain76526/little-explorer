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
    // a short window (a phone on its side): everything in one band between the top bar and the speech box, and clear of the three round buttons
    '@media (max-height:450px){body.fin-lv{--fcell:52px}' +
    'html body.fin-lv.card-big .scene-stage #choices[data-cards="6"]{max-width:none!important;flex-wrap:nowrap!important;gap:3px!important;--card:44px}' +
    'html body.fin-lv.card-big .scene-stage #choices[data-cards="3"]{--card:48px}' +
    'html body.fin-lv.card-big .scene-stage #choices .opt .item{width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}' +
    'html body.fin-lv.card-big .scene-stage #choices .opt .item img.art{width:100%!important;height:auto!important;aspect-ratio:1/1}' +
    'html body.fin-lv.card-big .scene-stage #choices .opt .item>.g svg.gsvg{width:var(--card)!important;height:var(--card)!important}' +
    'html body.fin-lv.card-big .scene-stage #choices .opt .replay{width:28px;height:28px}' +
    'html body.fin-lv.card-big .scene-stage #choices .opt .replay img.art,html body.fin-lv.card-big .scene-stage #choices .opt .replay svg{width:18px;height:18px}}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]{display:flex;flex-wrap:nowrap;justify-content:center;align-items:flex-start;gap:3px;max-width:none;padding:2px 4px;--card:var(--fcell);--cell:var(--fcell)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot{flex:0 0 auto;min-width:0!important;width:var(--fcell)!important;box-sizing:border-box!important;padding:0!important;gap:1px;position:relative;flex-direction:column;align-items:center}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot{min-height:calc(var(--fcell) + 6px)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot:has(>.stepdots){min-height:calc(var(--fcell) + 17px)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.empty{width:var(--fcell);height:var(--fcell);display:block}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.g{display:block;position:absolute;left:0;top:0;width:var(--fcell);height:var(--fcell);line-height:0}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.g svg,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.g img{width:100%;height:100%;padding:3px;box-sizing:border-box}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot:has(.item)>.g,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot:has(.stepdots)>.g{display:none}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item{position:absolute;left:-3px;top:-3px;box-sizing:border-box;width:var(--fcell);height:var(--fcell);min-width:0!important;min-height:0!important}' +
    // a card in its place is as big as the place (its own border inside it) and its blue frame is drawn inside the edge: six cards side by side never overlap and the last one stays inside the tray
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item.sel,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"] .feedback-correct,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item.sel.feedback-wrong{outline-offset:-4px}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"] .feedback-correct{box-shadow:inset 0 0 10px 2px #ffe066}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item img.art,html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot .item svg{width:var(--fcell);height:var(--fcell)}' +
    'html body.fin-lv.card-big .scene-stage .seq[data-cells="6"]>.slot>.stepdots{position:static;display:block;font-size:10px;line-height:1;letter-spacing:1px;margin-top:2px;flex:none;order:2;white-space:nowrap}' +
    // the done button stands over the round buttons of the dialogue box when a longer sentence lifts the box (a tap on the green tick is always the tick)
    'html body.fin-lv.card-big:not(.wide-on) .scene-stage #done{position:relative;z-index:5}' +
    'html body.fin-lv.card-big.wide-on .scene-stage #done{z-index:5}' +   // (a big window: wide-layout.css puts the tick beside the box, it stays there)
    // a card in the hand: the places that take it show a frame (a line and a glow, nothing filling it) and hop
    'body.fin-lv .slot.target::after{content:"";position:absolute;left:-2px;top:-2px;right:-2px;bottom:-2px;border:3px solid #ffc933;border-radius:12px;box-shadow:0 0 10px 3px rgba(255,201,51,.8);background:none;pointer-events:none}' +
    'html body.fin-lv .slot.target{position:relative;border:3px dashed #b9c8ae;background:#fffdf5;box-shadow:none;animation:none}' +   // (the page's own blue frame is 2 px thicker and would move the places)
    // level 2: the four cards keep their size when one has gone into its place (the page makes three cards bigger than four), so the buttons beside them stay
    'html body.fin-lv.card-big .scene-stage #choices{--card:var(--card-many)}' +
    'html body.fin-same .slot>.item{max-width:100%;box-sizing:border-box}' +
    '.fin-vcard{box-shadow:0 0 0 4px var(--fc) inset,0 2px 0 rgba(0,0,0,.08)!important;position:relative}' +
    // level 2: the two places start empty; a small hint sits in the corner of each (a face; two friends), gone when a card is in
    'html body.fin-same .slot[data-slot]{position:relative}' +
    'html body.fin-same .slot>.fin-hint{position:absolute;right:4px;top:4px;width:34%;max-width:44px;aspect-ratio:1/1;opacity:.9;pointer-events:none;line-height:0}' +
    'html body.fin-same .slot.filled>.fin-hint{display:none}' +
    'html body.fin-same .slot>.fin-hint svg{display:block;width:100%;height:100%}' +
    // the colour sign is a small badge at the lower right (about a third of the card); the villager (his picture) is the card
    'html body .fin-vcard>.fin-sign{position:absolute!important;right:3px!important;bottom:3px!important;left:auto!important;top:auto!important;width:32%!important;height:auto!important;aspect-ratio:1/1;display:block!important;pointer-events:none;line-height:0;z-index:2;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}' +
    'html body .fin-vcard>.fin-sign svg,html body .fin-vcard>.fin-sign img{display:block!important;width:100%!important;height:100%!important;max-width:none!important}' +
    'html body .slot .fin-vcard>.fin-sign{width:34%!important;right:1px!important;bottom:1px!important}';
  document.head.appendChild(css);

  function onLevel1() { return typeof lvl !== 'undefined' && lvl && lvl.levelId === 'cloudhouse.restore-star.L1'; }
  // the tray keeps the height it had when the level opened, and the done button stays where it stood (a card that leaves the tray lets the others
  // move up; the button beside them must not follow). Level 2 does this in CSS (fin-same); here the others pin the button to its first place.
  var trayFor = null;
  function holdTray() {
    var ch = document.getElementById('choices'), dn = document.getElementById('done'), id = typeof lvl !== 'undefined' && lvl ? lvl.levelId : null;
    if (!ch) return;
    if (!document.body.classList.contains('fin-lv')) { ch.style.minHeight = ''; ch.style.minWidth = ''; ch.style.position = ''; ch.style.removeProperty('--card'); ch.style.gap = ''; [].forEach.call(ch.querySelectorAll(':scope>.fin-ph'), function (e) { e.remove(); }); if (dn) { dn.style.position = ''; dn.style.left = ''; dn.style.top = ''; dn.style.margin = ''; } trayFor = null; return; }
    if (trayFor === id) return;
    trayFor = id; ch.style.minHeight = ''; ch.style.minWidth = ''; ch.style.position = ''; ch.style.removeProperty('--card'); ch.style.gap = ''; [].forEach.call(ch.querySelectorAll(':scope>.fin-ph'), function (e) { e.remove(); });
    if (dn) { dn.style.position = ''; dn.style.left = ''; dn.style.top = ''; dn.style.margin = ''; }
    pinned = false;
  }
  // pinned at the first touch (the screen has settled by then), before the first card leaves the tray
  var pinned = false, pinAt = null;
  function applyPin() {
    var ch = document.getElementById('choices'), dn = document.getElementById('done');
    if (!pinned || !pinAt || !ch) return;
    if (pinAt.cards && ch.dataset.cards !== pinAt.cards) ch.dataset.cards = pinAt.cards;   // (the page sizes the tray by how many cards it holds: with the empty places it still holds that many)
    if (pinAt.gap && ch.style.gap !== pinAt.gap) ch.style.gap = pinAt.gap;
    if (pinAt.card && ch.style.getPropertyValue('--card') !== pinAt.card.trim()) ch.style.setProperty('--card', pinAt.card.trim());
    if (ch.style.minHeight !== pinAt.h + 'px') ch.style.minHeight = pinAt.h + 'px';
    if (ch.style.minWidth !== pinAt.w + 'px') ch.style.minWidth = pinAt.w + 'px';   // (the page draws the tray again after every card: the pin is put back)
    if (pinAt.sw) { var sl = document.querySelectorAll('#visual [data-slot]'); for (var i = 0; i < sl.length && i < pinAt.sw.length; i++) if (sl[i].style.width !== pinAt.sw[i] + 'px') { sl[i].style.boxSizing = 'border-box'; sl[i].style.width = pinAt.sw[i] + 'px'; sl[i].style.height = pinAt.sh[i] + 'px'; } }   // (a card that goes into its place must not make the place wider)
    // a card that has gone into a place leaves an empty place in the tray (the same size, nothing in it), so the cards that stay do not move and the
    // done button, which follows the last of them, stays where it stood and never lies over a card or a speaker; a card that comes back takes its place again
    if (pinAt.order) {
      var opts = ch.querySelectorAll(':scope>.opt:not(.fin-ph)'), have = {}, k;
      for (k = 0; k < opts.length; k++) {
        var key = keyOf(opts[k]), at = key ? pinAt.order.indexOf(key) : -1;
        if (at >= 0) { have[key] = true; if (opts[k].style.order !== String(at)) opts[k].style.order = String(at); var bw = pinAt.box[at].w + 'px'; if (opts[k].style.width !== bw) { opts[k].style.width = bw; opts[k].style.flexBasis = bw; } }
      }
      var gone = ch.querySelectorAll(':scope>.fin-ph');
      for (k = 0; k < gone.length; k++) if (have[gone[k].dataset.for]) gone[k].remove();
      pinAt.order.forEach(function (id, n) {
        if (have[id] || ch.querySelector(':scope>.fin-ph[data-for="' + id + '"]')) return;
        var ph = document.createElement('div'), r = pinAt.box[n];
        ph.className = 'opt fin-ph'; ph.dataset.for = id; ph.setAttribute('aria-hidden', 'true');
        ph.style.cssText = 'order:' + n + ';visibility:hidden;pointer-events:none;flex:0 0 auto;width:' + r.w + 'px;height:' + r.h + 'px;min-width:0;max-width:none;margin:' + r.m;
        ch.appendChild(ph);
      });
    }
  }
  // what an empty place is called: the id of the card, or for a pile (level 4: three of one kind, the top one changes when it leaves) the kind of the pile
  function keyOf(opt) { var it = opt.querySelector('[data-item]'); return it ? (opt.classList.contains('stack') ? it.dataset.item.replace(/-\d+$/, '') : it.dataset.item) : null; }
  function pin() {
    var ch = document.getElementById('choices'), dn = document.getElementById('done');
    if (pinned || !ch || !document.body.classList.contains('fin-lv') || !ch.querySelector('[data-item]')) return;
    var c = ch.getBoundingClientRect(), d = dn ? dn.getBoundingClientRect() : null;
    pinAt = { h: Math.round(c.height), w: Math.round(c.width), card: getComputedStyle(ch).getPropertyValue('--card'), gap: getComputedStyle(ch).gap, cards: ch.dataset.cards };   // (the page makes the cards of a tray with fewer cards bigger: the size of the full tray is kept)
    var os = ch.querySelectorAll(':scope>.opt'), n;   // the cards of the tray, in the order they stand (an empty place keeps the number of the card that was there)
    pinAt.order = []; pinAt.box = [];
    for (n = 0; n < os.length; n++) {
      var iid = keyOf(os[n]); if (!iid) continue;
      var rr = os[n].getBoundingClientRect(), cs = getComputedStyle(os[n]);
      pinAt.order.push(iid); pinAt.box.push({ w: Math.round(rr.width * 100) / 100, h: Math.round(rr.height * 100) / 100, m: cs.margin });
    }
    if (document.body.classList.contains('fin-same')) { var sls = document.querySelectorAll('#visual [data-slot]'); pinAt.sw = Array.prototype.map.call(sls, function (e) { return Math.round(e.getBoundingClientRect().width); }); pinAt.sh = Array.prototype.map.call(sls, function (e) { return Math.round(e.getBoundingClientRect().height); }); }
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
    if (document.body.classList.contains('fin-same')) {
      var HINT = {
        feeling: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#fff6d8" stroke="#8a6a3a" stroke-width="2.5"/><circle cx="14" cy="17" r="2.4" fill="#5a4326"/><circle cx="26" cy="17" r="2.4" fill="#5a4326"/><path d="M12 25 Q20 31 28 25" fill="none" stroke="#5a4326" stroke-width="2.5" stroke-linecap="round"/></svg>',
        company: '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="13" cy="12" r="5" fill="#f4c7a0" stroke="#8a6a3a" stroke-width="2"/><path d="M4 32 C4 21 22 21 22 32 Z" fill="#8fc7e8" stroke="#8a6a3a" stroke-width="2"/><circle cx="28" cy="15" r="4" fill="#f4c7a0" stroke="#8a6a3a" stroke-width="2"/><path d="M20 34 C20 25 36 25 36 34 Z" fill="#f2a6b8" stroke="#8a6a3a" stroke-width="2"/></svg>'
      };
      var sl = document.querySelectorAll('#visual .slot[data-slot]');
      for (var k = 0; k < sl.length; k++) {
        var h = HINT[sl[k].dataset.slot];
        if (h && !sl[k].querySelector(':scope>.fin-hint')) { var d = document.createElement('span'); d.className = 'fin-hint'; d.innerHTML = h; sl[k].appendChild(d); }
      }
    }
    if (!onLevel1()) return;
    var cards = document.querySelectorAll('#choices [data-item], #visual [data-slot] [data-item]');
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i], c = colourOf[el.dataset.item];
      if (!c || el.dataset.fin) continue;
      el.dataset.fin = c; el.classList.add('fin-vcard'); el.style.setProperty('--fc', HEX[c]);
      var s = document.createElement('span'); s.className = 'fin-sign'; s.setAttribute('aria-hidden', 'true');
      s.innerHTML = LE.glyphs.html(['svg', 'light-' + c].join(':'), null);
      el.appendChild(s);
    }
  }
  var queued = false;
  new MutationObserver(function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; decorate(); }); })
    .observe(document.body, { childList: true, subtree: true });
  LE.finaleLevels = { decorate: decorate, HEX: HEX };
})();
