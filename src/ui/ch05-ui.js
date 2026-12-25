/* The footprints home of chapter 5, level 4 (the safe farm day): after the right piece of clothes the small animals walk home along the safe
   footprints. It is an animation only (the footprints are not a place to fill and nothing is judged). The level asks for it with
   `afterWin: 'ch05-footprints'`; whoever shows the win calls LE.ch05Ui.footprints(container, done) (round-ui, explorer's) - done() is called when it
   is over, at once when the child asked for reduced motion or the page has no animation support.
   steps(n): where the n footprints are, in percent of the width, alternating left and right foot (pure, tested).
   Classic script: window.LE.ch05Ui and require() in node. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.ch05Ui = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var COUNT = 6, STEP_MS = 420;
  function steps(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push({ x: Math.round(8 + (84 * i) / Math.max(1, n - 1)), y: i % 2 ? 58 : 42, foot: i % 2 ? 'right' : 'left' });
    return out;
  }
  function reduced() { try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }

  function footprints(container, done) {
    var doc = root.document, finish = function () { if (done) done(); };
    if (!doc || !container || reduced()) { finish(); return null; }
    var wrap = doc.createElement('div');
    wrap.className = 'ch05-footprints'; wrap.setAttribute('aria-hidden', 'true'); wrap.dataset.count = String(COUNT);
    wrap.style.cssText = 'position:absolute;left:0;right:0;bottom:22%;height:30%;pointer-events:none;z-index:5';
    var list = steps(COUNT), last = null;
    list.forEach(function (s, i) {
      var f = doc.createElement('span');
      f.className = 'ch05-foot ' + s.foot; f.textContent = '👣';
      f.style.cssText = 'position:absolute;left:' + s.x + '%;top:' + s.y + '%;font-size:34px;opacity:0;filter:drop-shadow(0 0 6px #fff7b0) drop-shadow(0 0 2px #7a4a00)';
      wrap.appendChild(f);
      if (f.animate) last = f.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }, { opacity: 0.85, transform: 'scale(1)' }], { duration: STEP_MS * 2, delay: i * STEP_MS, fill: 'forwards' });
      else f.style.opacity = '1';
    });
    container.appendChild(wrap);
    var total = (COUNT + 1) * STEP_MS + 500, ended = false;
    var end = function () { if (ended) return; ended = true; if (wrap.parentNode) wrap.parentNode.removeChild(wrap); finish(); };
    root.setTimeout(end, total);
    return { stop: end, total: total };
  }
  return { steps: steps, footprints: footprints, COUNT: COUNT, STEP_MS: STEP_MS };
});
