/* The sea levels (chapter 6) size their middle from the real box of words: the words lie 6 px or more inside the stitched seams, so the box is taller than the 111 px the sizes were first
   worked out for, a long sentence on a narrow window makes it taller still, and the round buttons (replay, back) stand over its top edge. This keeps two CSS variables right:
   --dlg-h  the box's height (sea-stage.css: --sea-mid, the height the middle's sizes are worked out from)
   --ctl-up how far the middle's bottom edge stays above the box's top edge, so the buttons over the box are 8 px or more clear of everything in the middle
   A stage's draw calls LE.seaFit.watch(); it is safe to call every time. */
(function () {
  'use strict';
  let ro = null, mo = null, el = null;
  // the box is as tall as the longest sentence of the level asks (measured by setting each in turn, nothing is painted in between): the middle's sizes follow that one height, so nothing in
  // the middle moves when a shorter or a longer sentence is said
  let worst = { key: '', h: 0 }, upKey = '', upMax = 0;
  function worstHeight() {
    const lv = typeof lvl !== 'undefined' && lvl ? lvl.levelId : '', key = lv + '|' + innerWidth + 'x' + innerHeight;
    if (worst.key === key) return worst.h;
    const tx = el.querySelector('.dlg-text'), VL = LE.voiceLines, sty = LE.storyUi && lvl && LE.storyUi.storyOf(lv);
    let h = el.getBoundingClientRect().height;
    if (tx && VL && sty) {
      // every sentence of the level's story (found by walking it for ids the sentence table knows), each alone and the two longest together, with the round buttons' float (the words
      // wrap around them when the buttons cannot stand over the box): the tallest box any of them makes
      const found = new Set(), walk = (o, d) => { if (!o || d > 6) return; if (typeof o === 'string') { if (VL.has(o) && VL.textOf(o)) found.add(VL.textOf(o)); return; } if (typeof o === 'object') Object.keys(o).forEach((k) => walk(o[k], d + 1)); };
      walk(sty, 0);
      const all = [...found].sort((x, y) => y.length - x.length);
      const keep = tx.innerHTML, st = tx.getAttribute('style');
      tx.style.setProperty('--gw', '110px'); tx.style.setProperty('--gh', '56px');
      all.concat(all.length > 1 ? [all[0] + all[1]] : []).forEach((t) => { tx.textContent = t; h = Math.max(h, el.getBoundingClientRect().height); });
      tx.innerHTML = keep; if (st === null) tx.removeAttribute('style'); else tx.setAttribute('style', st);
    }
    worst = { key, h };
    return h;
  }
  function set() {
    if (!el || !el.isConnected) return;
    const root = document.documentElement.style, db = el.getBoundingClientRect();
    root.setProperty('--dlg-h', Math.round(Math.max(db.height, worstHeight())) + 'px');
    const bs = [...el.querySelectorAll('.dlg-ctl button')].filter((x) => getComputedStyle(x).visibility !== 'hidden' && x.offsetWidth > 0);
    const up = bs.length ? Math.max(0, ...bs.map((x) => db.top - x.getBoundingClientRect().top)) : 0;
    if (upKey !== worst.key) { upKey = worst.key; upMax = 0; }   // (the largest seen for this level at this window size: the middle does not move when the buttons do)
    upMax = Math.max(upMax, up);
    root.setProperty('--ctl-up', Math.max(24, Math.ceil(upMax) + 8) + 'px');
  }
  function watch() {
    const d = document.querySelector('.scene-dialog');
    if (!d) return;
    if (d !== el) {
      if (ro) ro.disconnect();
      if (mo) mo.disconnect();
      el = d; set();
      if (window.ResizeObserver) { ro = new ResizeObserver(set); ro.observe(d); }
      if (window.MutationObserver) { mo = new MutationObserver(set); mo.observe(d, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] }); }
    } else set();
  }
  window.LE = window.LE || {};
  LE.seaFit = { watch };
})();
