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
  // chapter 1's changing questions: of the candidate numbers of rows (0 = as many to a row as the width allows, the usual) the one that gives the biggest cards; the usual rows
  // stay unless another number is clearly bigger (3 %) or the usual one does not fit at all (ow null)
  function pickRows(cands) {
    var base = null, best = null;
    cands.forEach(function (c) { if (c.rows === 0) base = c; });
    cands.forEach(function (c) { if (c.ow !== null && c.rows !== 0 && (best === null || c.ow > best.ow)) best = c; });
    if (!best) return 0;
    if (base && base.ow !== null && best.ow < base.ow * 1.03) return 0;
    return best.rows;
  }
  function isWide(w, h) { return w >= MIN_W && h >= MIN_H; }

  var doc = null, win = null, raf = 0, busy = false, obs = null, hold = { key: '', n: 0, ow: 0, cnt: 0, ty: '', tyow: 0, locked: false };   // hold: the biggest set of cards seen in this level and the size found for it (a card that is lifted out must not make the others jump)
  function $(id) { return doc.getElementById(id); }
  // Nothing is written when nothing changes (a class or a style written again, even with the same words, is a change to whoever watches the body: bgm-wire.js
  // puts the music back to the place's music at every write to its class).
  function setCls(el, c, on) { if (el && el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); }
  function setVar(el, k, v) { if (el && el.style.getPropertyValue(k) !== v) el.style.setProperty(k, v); }
  function delVar(el, k) { if (el && el.style.getPropertyValue(k) !== '') el.style.removeProperty(k); }
  function stage() { return $('scene-stage'); }

  function clear(st) {
    setCls(doc.body, 'wide-on', false);
    if (st) ['--ow', '--qp', '--per', '--wtop'].forEach(function (k) { delVar(st, k); setCls(st, 'wide-two', false); });
    delVar($('choices'), '--ty');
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
    setVar(st, '--ow', ow.toFixed(1) + 'px');
    setVar(st, '--qp', (ow / ASPECT).toFixed(1) + 'px');
    setVar(st, '--per', String(per));
  }
  // The stage's own size changing (the box of words takes a second line, a bar appears) draws the group again. (The body's class used to do this by accident: fit() wrote
  // it at every call, which woke the observer below and made fit() run at every frame, for ever.)
  var ro = null, roEl = null, settleTm = 0;
  function watchStage(st) {
    if (!st || st === roEl || !win.ResizeObserver) return;
    if (!ro) ro = new win.ResizeObserver(function () { schedule(); });
    if (roEl) ro.unobserve(roEl);
    roEl = st; ro.observe(st);
  }
  function fit() {
    raf = 0;
    var st = stage();
    watchStage(st);
    var was = doc.body.classList.contains('wide-ui');
    setCls(doc.body, 'wide-ui', !!st && doc.body.classList.contains('in-scene') && isWide(win.innerWidth, win.innerHeight));   // the box of words and the bars of every scene
    if (was !== doc.body.classList.contains('wide-ui')) win.dispatchEvent(new win.Event('resize'));   // what draws itself by the window's size (the bottles) draws again
    if (!st || !doc.body.classList.contains('in-scene') || !doc.body.classList.contains('card-big') || !isWide(win.innerWidth, win.innerHeight)) { clear(st); return; }
    var ch = $('choices');
    if (!ch) { clear(st); return; }
    if (doc.body.classList.contains('story-won')) return;   // the level is won: the finished work keeps its size (story-ui.js endPanel moves and enlarges it)
    busy = true;
    setCls(doc.body, 'wide-on', true);
    var n = parseInt(ch.dataset.cards || '0', 10) || ch.querySelectorAll('.opt').length || 1;
    var lid = (typeof lvl !== 'undefined' && lvl && lvl.levelId) || hold.lid || '';   // (a moment with no level: the last one stays)
    var key = lid + '|' + win.innerWidth + 'x' + win.innerHeight;
    if (hold.key !== key) hold = { key: key, lid: lid, n: 0, ow: 0, cnt: 0, ty: '', tyow: 0, locked: false, last: -1, rows: 0 };
    var cnt = ch.querySelectorAll('.opt').length;
    var fewer = (hold.locked || (cnt === 0 && hold.cnt > 0)) && cnt <= hold.cnt && hold.ow > 0;   // (or every card is gone: the level is won, the size it had stays)   // the child has begun (a touch): the size stays as it was, whatever is lifted out, framed or put in
    if (n > hold.n) hold.n = n;
    if (cnt > hold.cnt) hold.cnt = cnt;
    n = hold.n;
    var cs = win.getComputedStyle(st), inner = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = win.innerHeight, avail = st.clientHeight - 4 - parseFloat(cs.paddingBottom);   // (4 = the least padding at the top: the real one holds the group in the middle, see --wtop)
    var lo = H * MIN_FRAC, hi = H * (ch.querySelector('.opt') ? MAX_FRAC : 0.34);   // a question without cards (the lights) may grow bigger
    var rowsWanted = hold.rows || 0;   // 0: as many to a row as the width allows (always, except a changing question of chapter 1 that is better with more rows)
    function perOf(ow) { if (ch.classList.contains('ch06-tray')) return 3; var wFit = Math.floor(inner / (ow + 8 + GAP)); return balanced(n, rowsWanted ? Math.min(wFit, Math.ceil(n / rowsWanted)) : wFit); }
    // the green tick stands beside the cards: at least 8 px from the character
    function tickClear(ow) {
      var dn = $('done'), npc = doc.querySelector('.scene-npc .npcpic');
      if (!dn || !npc) return true;
      var d0 = dn.getBoundingClientRect(), b = npc.getBoundingClientRect(), cr = ch.getBoundingClientRect();
      if (d0.width < 1 || b.width < 1) return true;
      // where the tick will stand at this size: 12 px right of the cards (a tick that finale-levels.js has pinned would show an old place)
      var tw = ow * 0.72, a = { left: cr.right + 12, right: cr.right + 12 + tw };   // (its width is .72 of a card, wide-layout.css: not the one it has now, which may be an old size)
      return a.right + 8 <= b.left || b.right + 8 <= a.left;   // (sideways only: the character's height moves with the box of words, a size that depended on it would change at the first touch)
    }
    function trial(ow) { apply(st, ow, perOf(ow)); return groupHeight() <= avail * TOP && !overflowX(st) && tickClear(ow); }
    // the biggest card size (from 14 % of the height up) at which the group fits; null when even the smallest does not
    function search() {
      if (trial(hi)) return hi;
      if (!trial(lo)) return null;
      var a = lo, b = hi, best = lo;
      for (var i = 0; i < 9; i++) { var mid = (a + b) / 2; if (trial(mid)) { a = mid; best = mid; } else b = mid; }
      return best;
    }
    if (fewer) { apply(st, hold.ow, perOf(hold.ow)); if (hold.ty) setVar(ch, '--ty', hold.ty); busy = false; return; }   // (the tick stays where it was too)
    function solve() {
      setCls(st, 'wide-two', false);
      var best = search();
      if (best === null && st.querySelector('.seq[data-look="rows"]')) {   // the long row of frames (five, six) does not fit beside the card box: two rows of frames
        setCls(st, 'wide-two', true);
        best = search();
        if (best === null) setCls(st, 'wide-two', false);
      }
      if (best === null) {   // even 14 % of the height does not fit (a low window, four rows): smaller, never under 56 px, so that nothing is cut or scrolls
        var floor = Math.min(lo, Math.max(56, H * 0.08)), a2 = floor, b2 = lo;
        best = lo;
        if (trial(floor)) { best = floor; for (var j = 0; j < 8; j++) { var m2 = (a2 + b2) / 2; if (trial(m2)) { a2 = m2; best = m2; } else b2 = m2; } }
      }
      return best;
    }
    var best;
    // a changing question of chapter 1 (not the fixed ones, not another chapter): the number of rows that gives the biggest cards is chosen once for the level
    var fresh = !hold.locked && hold.rows === 0 && !hold.rowsDone;
    if (n >= 4 && fresh && lid && /^math\.count\.fruit\./.test(lid) && root.LE && root.LE.levelInstances && root.LE.levelInstances.current && root.LE.levelInstances.current(lid)) {
      var cands = [];
      [0, 2, 3].forEach(function (r) { if (r !== 0 && r >= n) return; rowsWanted = r; var b = solve(); cands.push({ rows: r, ow: (r === 0 || trial(b)) ? b : null }); });   // (another number of rows counts only when its group really fits: no scroll, nothing cut)
      hold.rows = pickRows(cands); hold.rowsDone = true;
      rowsWanted = hold.rows;
    }
    best = solve();
    // a size that is not the one of the last time (something changed under the search: a picture, a flash, a line more): drawn once more a moment later, until it stays
    if (!hold.locked && best !== hold.last) { hold.last = best; win.clearTimeout(settleTm); settleTm = win.setTimeout(schedule, 400); }
    hold.ow = best; if (rowsWanted) hold.rows = rowsWanted;
    apply(st, best, perOf(best));
    var gh = groupHeight(), wt = Math.max(4, Math.round(4 + (avail - gh) / 2));   // the group is in the middle of the free height; its top is kept as a number (the box of words may change its height later)
    setVar(st, '--wtop', wt + 'px');
    if (hold.ty && hold.tyow === best) setVar(ch, '--ty', hold.ty);   // the same size as before: the tick stays (a card that is held is out of its place)
    else { tickY(ch); hold.ty = ch.style.getPropertyValue('--ty'); hold.tyow = best; }
    busy = false;
  }
  // the tick stands beside the box in the middle of the height of the cards (not of the speakers under them): the same rule on every level
  function tickY(ch) {
    var tops = [], bots = [], c = ch.getBoundingClientRect();
    [].slice.call(ch.querySelectorAll('.opt .item')).forEach(function (e) { var r = e.getBoundingClientRect(); if (r.width > 1) { tops.push(r.top); bots.push(r.bottom); } });
    if (!tops.length) { delVar(ch, '--ty'); return; }
    setVar(ch, '--ty', Math.round((Math.min.apply(null, tops) + Math.max.apply(null, bots)) / 2 - c.top) + 'px');
  }
  function schedule() { if (!raf && !busy) raf = win.requestAnimationFrame(fit); }

  function mount(w) {
    win = w; doc = w.document;
    if (!doc || !doc.addEventListener) return;
    var start = function () {
      w.addEventListener('resize', schedule);
      doc.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG' && !hold.locked) schedule(); }, true);   // a picture that arrives late may change a height: drawn again (until the child begins)
      doc.addEventListener('pointerdown', function (e) { if (e.target && e.target.closest && e.target.closest('#scene-stage') && !hold.locked) { fit(); hold.locked = true; } }, true);   // (drawn once more as it is now, then kept)
      obs = new w.MutationObserver(function () { schedule(); });
      [$('visual'), $('choices')].forEach(function (b) { if (b) obs.observe(b, { childList: true }); });
      obs.observe(doc.body, { attributes: true, attributeFilter: ['class'] });   // a scene opens / a level changes its look
      schedule();
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
  }
  return { balanced: balanced, pickRows: pickRows, isWide: isWide, fit: fit, mount: mount, MIN_W: MIN_W, MIN_H: MIN_H, MIN_FRAC: MIN_FRAC };
});
