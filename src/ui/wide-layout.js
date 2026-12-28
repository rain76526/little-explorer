/* A big window (1200 px wide and up, not a short one): the question and the cards are one group in the middle of the free ground, as big as the window allows.
   wide-layout.css draws it from three numbers that this file puts on the stage:
     --ow   the picture of a card in the box (never under 14 % of the window's height; as big as keeps the whole group under 85 % of the middle),
     --qp   the pictures of the question (the places, what is in them, the list): the card's picture / 1.1, so a card is 1.1 times a place,
     --per  how many cards stand in one row of the box: the rows are even (11 cards: 6 + 5), never one card alone on the last row.
   balanced(n, maxPer) is pure (node: require). The rest needs a page. Classic script. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.wideLayout = api; api.mount(root); }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var MIN_W = 1200, MIN_H = 520, MIN_FRAC = 0.14, MAX_FRAC = 0.25, ASPECT = 1.1, TOP = 0.84, GAP = 12;

  // the number of cards in a row so that n cards make even rows that are no longer than maxPer: 11 -> 6 (6 + 5), 8 -> 4 (4 + 4), 3 -> 3
  function balanced(n, maxPer) {
    var m = Math.max(1, Math.floor(maxPer)), rows = Math.max(1, Math.ceil(n / m));
    return Math.max(1, Math.ceil(n / rows));
  }
  function isWide(w, h) { return w >= MIN_W && h >= MIN_H; }

  var doc = null, win = null, raf = 0, busy = false, obs = null;
  function $(id) { return doc.getElementById(id); }
  function stage() { return $('scene-stage'); }

  function clear(st) {
    doc.body.classList.remove('wide-on');
    if (st) ['--ow', '--qp', '--per'].forEach(function (k) { st.style.removeProperty(k); st.classList.remove('wide-two'); });
    var c2 = $('choices'); if (c2) c2.style.removeProperty('--ty');
  }
  function overflowX(st) {
    var cs = win.getComputedStyle(st), r = st.getBoundingClientRect();
    var l = r.left + parseFloat(cs.paddingLeft) - 1, rr = r.right - parseFloat(cs.paddingRight) + 1, bad = false;
    [$('visual'), $('choices')].forEach(function (box) {
      if (!box) return;
      [].slice.call(box.querySelectorAll('.opt,.slot,.cell,.goal,.empty')).forEach(function (e) {
        var q = e.getBoundingClientRect();
        if (q.width < 1) return;
        if (q.left < l || q.right > rr) bad = true;
      });
    });
    return bad;
  }
  function groupHeight() {
    var top = 1e9, bottom = -1e9;
    [$('visual'), $('choices')].forEach(function (box) {
      if (!box || box.hidden) return;
      var q = box.getBoundingClientRect();
      if (q.height < 1) return;
      top = Math.min(top, q.top); bottom = Math.max(bottom, q.bottom);
    });
    return bottom > top ? bottom - top : 0;
  }
  function apply(st, ow, per) {
    st.style.setProperty('--ow', ow.toFixed(1) + 'px');
    st.style.setProperty('--qp', (ow / ASPECT).toFixed(1) + 'px');
    st.style.setProperty('--per', String(per));
  }
  function fit() {
    raf = 0;
    var st = stage();
    doc.body.classList.toggle('wide-ui', !!st && doc.body.classList.contains('in-scene') && isWide(win.innerWidth, win.innerHeight));   // the box of words and the bars of every scene
    if (!st || !doc.body.classList.contains('in-scene') || !doc.body.classList.contains('card-big') || !isWide(win.innerWidth, win.innerHeight)) { clear(st); return; }
    var ch = $('choices');
    if (!ch) { clear(st); return; }
    if (doc.body.classList.contains('story-won')) return;   // the level is won: the finished work keeps its size (story-ui.js endPanel moves and enlarges it)
    busy = true;
    doc.body.classList.add('wide-on');
    var n = parseInt(ch.dataset.cards || '0', 10) || ch.querySelectorAll('.opt').length || 1;
    var cs = win.getComputedStyle(st), inner = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = win.innerHeight, avail = st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var lo = H * MIN_FRAC, hi = H * (ch.querySelector('.opt') ? MAX_FRAC : 0.34);   // a question without cards (the lights) may grow bigger
    function perOf(ow) { if (ch.classList.contains('ch06-tray')) return 3; return balanced(n, Math.floor(inner / (ow + 8 + GAP))); }
    function trial(ow) { apply(st, ow, perOf(ow)); return groupHeight() <= avail * TOP && !overflowX(st); }
    // the biggest card size (from 14 % of the height up) at which the group fits; null when even the smallest does not
    function search() {
      if (trial(hi)) return hi;
      if (!trial(lo)) return null;
      var a = lo, b = hi, best = lo;
      for (var i = 0; i < 9; i++) { var mid = (a + b) / 2; if (trial(mid)) { a = mid; best = mid; } else b = mid; }
      return best;
    }
    st.classList.remove('wide-two');
    var best = search();
    if (best === null && st.querySelector('.seq[data-look="rows"]')) {   // the long row of frames (five, six) does not fit beside the card box: two rows of frames
      st.classList.add('wide-two');
      best = search();
      if (best === null) st.classList.remove('wide-two');
    }
    if (best === null) best = lo;
    apply(st, best, perOf(best));
    tickY(ch);
    busy = false;
  }
  // the tick stands beside the box in the middle of the height of the cards (not of the speakers under them): the same rule on every level
  function tickY(ch) {
    var tops = [], bots = [], c = ch.getBoundingClientRect();
    [].slice.call(ch.querySelectorAll('.opt .item')).forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width > 1) { tops.push(r.top); bots.push(r.bottom); } });
    if (!tops.length) { ch.style.removeProperty('--ty'); return; }
    ch.style.setProperty('--ty', Math.round((Math.min.apply(null, tops) + Math.max.apply(null, bots)) / 2 - c.top) + 'px');
  }
  function schedule() { if (!raf && !busy) raf = win.requestAnimationFrame(fit); }

  function mount(w) {
    win = w; doc = w.document;
    if (!doc || !doc.addEventListener) return;
    var start = function () {
      w.addEventListener('resize', schedule);
      obs = new w.MutationObserver(function () { schedule(); });
      [$('visual'), $('choices')].forEach(function (b) { if (b) obs.observe(b, { childList: true }); });
      obs.observe(doc.body, { attributes: true, attributeFilter: ['class'] });   // a scene opens / a level changes its look
      schedule();
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
  }
  return { balanced: balanced, isWide: isWide, fit: fit, mount: mount, MIN_W: MIN_W, MIN_H: MIN_H, MIN_FRAC: MIN_FRAC };
});
