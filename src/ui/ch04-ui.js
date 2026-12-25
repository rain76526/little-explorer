/* Chapter 4, the garden: the small picture cue of level 3. When a child puts the face of the bird alone and the helper has said her hint,
   the empty seat beside the bird glows softly for a moment: someone could sit there (a hint for "with company"). A glowing spot on the
   grass, no words, no new sentence. Registered as the level's wrongCue ('ch04.company', see levels-ch04.js and story-ui.js).
   In reduced motion the spot is lit for the same time without the fade. Classic script: window.LE.ch04Ui. */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  const SHOW_MS = 2600;
  let timer = null;

  function clear() {
    if (timer) { clearTimeout(timer); timer = null; }
    document.querySelectorAll('.company-spot').forEach((e) => e.remove());
  }

  // the spot sits on the ground next to the character, on the side towards the middle of the screen, as wide as a third of her
  function companySpot() {
    const sc = document.getElementById('scene'), npc = sc && sc.querySelector('.scene-npc');
    if (!sc || !npc) return null;
    clear();
    const s = sc.getBoundingClientRect(), n = npc.getBoundingClientRect();
    if (!n.width) return null;
    const w = Math.max(56, Math.round(n.width * 0.55)), h = Math.round(w * 0.55);
    const towardsLeft = n.left + n.width / 2 > s.left + s.width / 2;   // she stands at the right: the seat is on her left
    const x = (towardsLeft ? n.left - w * 0.7 : n.right - w * 0.3) - s.left, y = n.bottom - h * 1.25 - s.top;
    const e = document.createElement('div');
    e.className = 'company-spot'; e.setAttribute('aria-hidden', 'true');
    e.style.cssText = 'left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;width:' + w + 'px;height:' + h + 'px';
    sc.append(e);
    timer = setTimeout(clear, SHOW_MS);
    return e;
  }

  if (LE.storyUi && LE.storyUi.registerWrongCue) LE.storyUi.registerWrongCue('ch04.company', companySpot);
  LE.ch04Ui = { companySpot, clear };
})();
