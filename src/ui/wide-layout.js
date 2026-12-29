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
  // A phone or a small window (not the big-window layout above): one thing the style sheets cannot do alone.
  //  1. tidy rows: five cards are 3 + 2, never 4 + 1 (the width lets four stand in a row, the last row must not be short): the tray is made as wide as the even rows need.
  // how many of the cards and speakers of the tray touch the box of words, its name tag or its buttons (the lowest row is the one that can)
  function coverCount(ch) {
    var boxes = [].slice.call(doc.querySelectorAll('.scene-dialog,.dlg-name,.dlg-ctl button')).map(function (e) {
      var r = e.getBoundingClientRect();
      return e.classList.contains('scene-dialog') ? { left: r.left, right: r.right, top: r.top - 34, bottom: r.bottom, width: r.width } : r;   // (the name tag stands on the box: 34 px above its top are the tag's too, drawn or not yet)
    }).filter(function (r) { return r.width > 1; }), n = 0;
    [].slice.call(ch.querySelectorAll('.opt,.replay')).forEach(function (e) {
      var q = e.getBoundingClientRect(); if (q.width < 1) return;
      if (boxes.some(function (r) { return Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2; })) n++;
    });
    return n;
  }
  var phoneKey = '';
  function phoneFit(st) {
    var ch = $('choices'), vis = $('visual');
    if (!st || !ch || !vis || !doc.body.classList.contains('in-scene') || !doc.body.classList.contains('card-big') || doc.body.classList.contains('story-won') || doc.body.classList.contains('fin-lv') || ch.classList.contains('ch06-tray')) return;   // (the old home chapter lays out its own tray)
    var opts = [].slice.call(ch.querySelectorAll('.opt')).filter(function (e) { return e.getBoundingClientRect().width > 1; });
    // 1. the rows (measured with no limit of ours)
    ch.style.removeProperty('max-width');
    if (opts.length >= 4 && opts.length <= 11) {
      var tops = {}, order = [];
      opts.forEach(function (e) { var k = Math.round(e.getBoundingClientRect().top / 8); if (!tops[k]) { tops[k] = 0; order.push(k); } tops[k]++; });
      var first = tops[order[0]], last = tops[order[order.length - 1]];
      if (order.length > 1 && last < first - 1) {
        var per = balanced(opts.length, first), r0 = opts[0].getBoundingClientRect(), r1 = opts[1].getBoundingClientRect();
        var step = r1.top < r0.top + 4 ? r1.left - r0.left : r0.width + 8;
        if (per < first && step > 0) {
          var over0 = st.scrollHeight - st.clientHeight, hit0 = coverCount(ch);
          ch.style.setProperty('max-width', Math.ceil(per * step + 2) + 'px', 'important');
          if (st.scrollHeight - st.clientHeight > Math.max(over0, 0) || coverCount(ch) > hit0) ch.style.removeProperty('max-width');   // tidy rows must not make the level taller than the screen, nor bring a card or a speaker under the name tag, the buttons or the box of words
        }
      }
    }
    if (st.scrollTop !== 0) st.scrollTop = 0;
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
      top = Math.min(top, q.top); bottom = Math.max(bottom, q.top + Math.max(q.height, box.scrollHeight));   // (what hangs out of the box at its foot - the speakers under the last row - counts)
    });
    return bottom > top ? bottom - top : 0;
  }
  // The size and the width of the tray are worked out for the cards the tray will have with the fruit that start in a basket back in it; what is drawn is the cards that are there now, in
  // rows as even as the cards allow (6 cards: one row of 6 or 3 + 3, never 5 + 1), as wide as those rows. Taking a fruit out puts a card in the tray: the rows are worked out again.
  function visPer(st, per) {
    var chn = $('choices'); if (!chn || !(hold.back > 0)) return;
    var vis = chn.querySelectorAll('.opt').length;
    if (vis < 1) return;
    var pe = balanced(vis, per);
    var full = Math.min(hold.n, per);   // the width stays that of the full tray (the tick and the group do not move when a fruit is taken out); the rows are of the cards that are there: the tray is padded on both sides to the width of those rows
    setVar(chn, '--per', String(pe)); setVar(chn, '--cols', String(full));
    // measured, not worked out: the width the full tray has, and the padding that puts the rows of the cards that are there in the middle of it
    chn.style.removeProperty('--padc'); chn.style.removeProperty('--padpx'); chn.style.removeProperty('--trayw');
    var o = chn.querySelector('.opt'); if (!o) return;
    var ow = o.getBoundingClientRect().width, ccs = win.getComputedStyle(chn), gC = parseFloat(ccs.columnGap) || 0;
    // a tray with more cards than a row holds wraps and then is as wide as its largest width; one that is one row is as wide as its cards
    var tw = hold.n > full ? full * (ow + 12) : full * ow + (full - 1) * gC;   // (12: the gap the wide tray is given in its largest width)
    setVar(chn, '--trayw', tw.toFixed(1) + 'px');
    if (full > pe) { setVar(chn, '--padc', String(full - pe)); setVar(chn, '--padpx', Math.max(0, (tw - (pe * ow + (pe - 1) * gC)) / 2 - 0.5).toFixed(1) + 'px'); }
  }
  // The tray keeps the widest width it has had at this size (the full row of cards): the group and the tick do not move when a card is lifted or put in.
  function trayWidth(ch, ow) {
    if (!ch || hold.back > 0) return;   // (a tray with fruit in the baskets: visPer sets its width)
    if (doc.body.classList.contains('fin-lv')) { ch.style.removeProperty('--trayw'); return; }
    if (!ch.querySelector('.opt')) return;
    var w = Math.ceil(ch.getBoundingClientRect().width);
    if (hold.trayOw !== ow || !hold.trayW) { hold.trayOw = ow; hold.trayW = w; } else if (w > hold.trayW) hold.trayW = w;
    setVar(ch, '--trayw', hold.trayW + 'px');
  }
  function apply(st, ow, per) {
    setVar(st, '--ow', ow.toFixed(1) + 'px');
    setVar(st, '--qp', (ow / ASPECT).toFixed(1) + 'px');
    setVar(st, '--per', String(per));
    var chn = $('choices'); if (chn && !(hold.back > 0)) { chn.style.removeProperty('--cols'); chn.style.removeProperty('--padc'); }
  }
  // The stage's own size changing (the box of words takes a second line, a bar appears) draws the group again. (The body's class used to do this by accident: fit() wrote
  // it at every call, which woke the observer below and made fit() run at every frame, for ever.)
  var ro = null, roEl = null, settleTm = 0;
  function watchStage(st) {
    if (!st || st === roEl || !win.ResizeObserver) return;
    if (!ro) ro = new win.ResizeObserver(function () { schedule(); });
    if (roEl) ro.unobserve(roEl);
    roEl = st; ro.observe(st);
    st.addEventListener('scroll', function () { if (doc.body.classList.contains('wide-on') && st.scrollTop !== 0) st.scrollTop = 0; });   // the group is made to fit; the stage never scrolls in a big window (a scroll would carry the question out of the window)
  }
  function fit() {
    raf = 0;
    var st = stage();
    watchStage(st);
    var was = doc.body.classList.contains('wide-ui');
    setCls(doc.body, 'wide-ui', !!st && doc.body.classList.contains('in-scene') && isWide(win.innerWidth, win.innerHeight));   // the box of words and the bars of every scene
    if (was !== doc.body.classList.contains('wide-ui')) win.dispatchEvent(new win.Event('resize'));   // what draws itself by the window's size (the bottles) draws again
    if (!st || !doc.body.classList.contains('in-scene') || !doc.body.classList.contains('card-big') || !isWide(win.innerWidth, win.innerHeight)) { clear(st); phoneFit(st); return; }
    var ch = $('choices');
    if (!ch) { clear(st); return; }
    if (doc.body.classList.contains('story-won')) { ch.style.removeProperty('--cols'); ch.style.removeProperty('--trayw'); return; }   // the level is won: the finished work keeps its size (story-ui.js endPanel moves and enlarges it)
    busy = true;
    setCls(doc.body, 'wide-on', true);
    var n = parseInt(ch.dataset.cards || '0', 10) || ch.querySelectorAll('.opt').length || 1;
    var lid = (typeof lvl !== 'undefined' && lvl && lvl.levelId) || hold.lid || '';   // (a moment with no level: the last one stays)
    var inst = (root.LE && root.LE.levelInstances && root.LE.levelInstances.current && lid && (root.LE.levelInstances.current(lid) || {}).instance) || null;   // a changing question (chapter 1): another question is another size
    var key = lid + '|' + (inst ? inst.key + '#' + inst.seed : '') + '|' + win.innerWidth + 'x' + win.innerHeight;
    if (hold.key !== key) hold = { key: key, lid: lid, n: 0, ow: 0, cnt: 0, ty: '', tyow: 0, locked: false, last: -1, rows: 0 };
    var cnt = ch.querySelectorAll('.opt').length;
    // what starts in a basket but may be taken out (level.startIn) comes back to the tray: the tray is sized for it from the opening, so taking it out changes nothing
    var back = 0, si = (typeof lvl !== 'undefined' && lvl && lvl.startIn) || null;
    if (si && !doc.body.classList.contains('fin-lv')) Object.keys(si).forEach(function (id) { if (doc.querySelector('#visual [data-item="' + id + '"]')) back++; });
    cnt += back; n += back; hold.back = back || hold.back || 0;
    var fewer = (hold.locked || (cnt === 0 && hold.cnt > 0)) && cnt <= hold.cnt && hold.ow > 0;   // (or every card is gone: the level is won, the size it had stays)   // the child has begun (a touch): the size stays as it was, whatever is lifted out, framed or put in
    if (n > hold.n) hold.n = n;
    if (cnt > hold.cnt) hold.cnt = cnt;
    n = hold.n;
    if (!fewer) setVar(st, '--wtop', '4px');
    if (!fewer) { ch.style.removeProperty('--per'); ch.style.removeProperty('--padc'); ch.style.removeProperty('--trayw'); }   // (the rows drawn for the cards that are there (visPer) must not take part in the search for the size)   // (every size is tried with the group at the top, whatever the last drawing put as its top: what fits then does not depend on where the group stood a moment ago)
    var cs = win.getComputedStyle(st), inner = st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var H = win.innerHeight, avail = st.clientHeight - 4 - parseFloat(cs.paddingBottom);   // (4 = the least padding at the top: the real one holds the group in the middle, see --wtop)
    var lo = H * MIN_FRAC, hi = H * (ch.querySelector('.opt') ? MAX_FRAC : 0.34);   // a question without cards (the lights) may grow bigger
    var rowsWanted = hold.rows || 0;   // 0: as many to a row as the width allows (always, except a changing question of chapter 1 that is better with more rows)
    function perOf(ow) { if (ch.classList.contains('ch06-tray')) return 3; var wFit = Math.floor(inner / (ow + 8 + GAP)); if (rowsWanted) { var pr = Math.min(wFit, Math.ceil(n / rowsWanted)), lastRow = n - (Math.ceil(n / pr) - 1) * pr; if (lastRow >= pr - 1) return pr; }   // (a number of rows that leaves the last row short, 4 + 4 + 2, is not a number of rows: the usual rows)
      return balanced(n, wFit); }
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
    var topFrac = TOP;   // (the group fills 84 % of the free height at most; a low window that cannot give even the smallest size that much takes all of it, below)
    function trial(ow) { apply(st, ow, perOf(ow)); return groupHeight() <= avail * topFrac && !overflowX(st) && tickClear(ow); }
    // the biggest card size (from 14 % of the height up) at which the group fits; null when even the smallest does not
    function search() {
      if (trial(hi)) return hi;
      if (!trial(lo)) return null;
      var a = lo, b = hi, best = lo;
      for (var i = 0; i < 9; i++) { var mid = (a + b) / 2; if (trial(mid)) { a = mid; best = mid; } else b = mid; }
      return best;
    }
    if (fewer) { apply(st, hold.ow, perOf(hold.ow)); visPer(st, perOf(hold.ow)); trayWidth(ch, hold.ow); if (hold.ty) setVar(ch, '--ty', hold.ty); busy = false; return; }   // (the tick stays where it was too)
    function solve() {
      setCls(st, 'wide-two', false);
      var best = search();
      if (best === null && st.querySelector('.seq[data-look="rows"]')) {   // the long row of frames (five, six) does not fit beside the card box: two rows of frames
        setCls(st, 'wide-two', true);
        best = search();
        if (best === null) setCls(st, 'wide-two', false);
      }
      if (best === null) {   // even 14 % of the height does not fit (a low window, four rows): smaller, never under 44 px, so that nothing is cut or scrolls
        var floor = Math.min(lo, Math.max(44, H * 0.08)), a2 = floor, b2 = lo;
        best = lo; topFrac = 1;
        if (trial(floor)) { best = floor; for (var j = 0; j < 9; j++) { var m2 = (a2 + b2) / 2; if (trial(m2)) { a2 = m2; best = m2; } else b2 = m2; } }
        topFrac = TOP;
      }
      return best;
    }
    var best;
    // a changing question of chapter 1 (not the fixed ones, not another chapter): the number of rows that gives the biggest cards is chosen once for the level
    var fresh = !hold.locked && hold.rows === 0 && !hold.rowsDone;
    if (n >= 4 && fresh && lid && root.LE && root.LE.levelInstances && root.LE.levelInstances.current && root.LE.levelInstances.current(lid)) {
      var cands = [];
      [0, 2, 3].forEach(function (r) { if (r !== 0 && r >= n) return; rowsWanted = r; var b = solve(); cands.push({ rows: r, ow: (r === 0 || trial(b)) ? b : null }); });   // (another number of rows counts only when its group really fits: no scroll, nothing cut)
      hold.rows = pickRows(cands); hold.rowsDone = true;
      rowsWanted = hold.rows;
    }
    best = solve();
    // the rows chosen for this level when the box of words was one line no longer fit (it took a second line, the group has less height): another number of rows that fits is taken
    // (always the even ones: 10 cards are 10, 5 + 5 or 4 + 3 + 3, never 9 + 1); the size is chosen again, the cards are never put under the box of words
    if (!hold.locked && n >= 4 && !trial(best)) {
      var keepRows = rowsWanted, found = false;
      [0, 2, 3, 4].forEach(function (r) { if (found || r === keepRows || (r !== 0 && r >= n)) return; rowsWanted = r; var b2 = solve(); if (trial(b2)) { best = b2; found = true; } });
      if (!found) { rowsWanted = keepRows; best = solve(); }
    }
    // what was worked out must be what is drawn: a group that is still taller than the free height (a size that fits by a hair in the search and not in the drawing: the rows of the
    // places change with the size) is made smaller, step by step, until it is inside (never under 44 px)
    apply(st, best, perOf(best)); visPer(st, perOf(best));
    for (var sh = 0; sh < 14 && !hold.locked && groupHeight() > avail && best > 44; sh++) { best = Math.max(44, best * 0.94); apply(st, best, perOf(best)); visPer(st, perOf(best)); }
    // a size that is not the one of the last time (something changed under the search: a picture, a flash, a line more): drawn once more a moment later, until it stays
    // Two sizes less than 2 px apart that take turns (a size that fits only by a hair, then the picture it makes is a hair too tall, so the other fits, ...) would be drawn for ever:
    // the second time the old size comes back the smaller of the two is kept for this window and this level, and a size that near it is that one.
    if (hold.pin && Math.abs(best - hold.pin) < 2) best = hold.pin;
    else if (!hold.locked && hold.prev !== undefined && Math.abs(best - hold.prev) < 0.01 && Math.abs(best - hold.last) < 2 && best !== hold.last) { hold.pin = best = Math.min(best, hold.last); }
    if (!hold.locked && best !== hold.last) { hold.prev = hold.last; hold.last = best; win.clearTimeout(settleTm); settleTm = win.setTimeout(schedule, 400); }
    hold.ow = best; hold.rows = rowsWanted;
    apply(st, best, perOf(best));
    visPer(st, perOf(best)); trayWidth(ch, best);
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
      doc.addEventListener('pointerdown', function (e) { if (e.target && e.target.closest && e.target.closest('#scene-stage') && !hold.locked) { if (!(hold.ow > 0 && hold.last === hold.ow)) fit(); hold.locked = true; } }, true);   // (a size that has settled is kept as it is: the held card and the places it leaves would only give another size)   // (drawn once more as it is now, then kept)
      // (a phone window: the rows of the tray are tidied at once, in the same turn as the cards change, not a frame later: the tick does not move under a finger that is already on it)
      obs = new w.MutationObserver(function () { if (!busy && !doc.body.classList.contains('wide-on') && doc.body.classList.contains('card-big')) { if (raf) { win.cancelAnimationFrame(raf); raf = 0; } fit(); } else schedule(); });
      [$('visual'), $('choices')].forEach(function (b) { if (b) obs.observe(b, { childList: true }); });
      obs.observe(doc.body, { attributes: true, attributeFilter: ['class'] });   // a scene opens / a level changes its look
      schedule();
    };
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
  }
  return { balanced: balanced, pickRows: pickRows, isWide: isWide, fit: fit, mount: mount, MIN_W: MIN_W, MIN_H: MIN_H, MIN_FRAC: MIN_FRAC };
});
