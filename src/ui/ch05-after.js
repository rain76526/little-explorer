/* Chapter 5, the farm: what the places show once the answer is right. The picture of the place is swapped for the one that says it is better now
   (wet soil for the thirsty seed, a healthy plant for each sick one, the animals on their way home under the sunny sky), with a short pop; level 4 then
   walks the glowing footprints (ch05-ui.js). Registered as the levels' afterWin ('ch05-after', 'ch05-footprints', see levels-ch05.js and story-ui.js).
   Reduced motion: the picture is swapped without the pop. Classic script: window.LE.ch05After. */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  const HOLD_MS = 1100;

  function swap(container) {
    const id = typeof lvl !== 'undefined' && lvl && lvl.levelId;
    if (!id || !container || !LE.artMap || !LE.art || !LE.art.files) return 0;
    let n = 0;
    container.querySelectorAll('.slot[data-slot]').forEach((slot) => {
      const next = LE.artMap.artFor(id, 'after', { id: slot.dataset.slot }), f = next && LE.art.files[next], im = slot.querySelector(':scope > .g img.art');
      if (!f || !im) return;
      im.src = f.file; im.dataset.art = next; im.width = f.w; im.height = f.h;
      im.classList.add('after-pop'); n++;
    });
    return n;
  }
  function after(container, done) { const n = swap(container); setTimeout(done, n ? HOLD_MS : 0); }
  function footprints(container, done) {
    swap(container);
    setTimeout(() => { if (LE.ch05Ui) LE.ch05Ui.footprints(container, done); else done(); }, 500);
  }
  LE.ch05After = { swap, after, footprints };
  if (LE.storyUi && LE.storyUi.registerAfterWin) { LE.storyUi.registerAfterWin('ch05-after', after); LE.storyUi.registerAfterWin('ch05-footprints', footprints); }
})();
