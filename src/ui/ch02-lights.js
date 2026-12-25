/* Chapter 2, level 4 (帶螢火蟲回家): the path of lights. A level with `memoryPreview: { steps: [{ slot, kind }, ...] }` shows its steps once, in
   turn, when the round begins: the firefly of each slot glows and the arrow of that step shows on it for a moment, then goes. While it plays the
   direction cards are hidden and nothing can be touched; when it has played the cards appear. The speaker button of the level (story-ui
   addReplay, replay key 'ch02.lights') says the instruction again and plays the lights again; that changes nothing of the round.
   Reduced motion: no glow animation (art.css), the steps still show one after another (they are the content, not decoration).
   Classic script: shares the page's top-level names (round, lvl, $) from round-ui.js. LE.ch02Lights = { sync, play, playing }. */
(function () {
  'use strict';
  const FIRST = 500, ON = 1300, GAP = 350;   // ms: before the first light, each light stays, between two lights
  let token = 0, running = false;
  const seen = new WeakSet();   // the rounds whose lights were shown already (a re-draw of the same round does not show them again)

  const cardOf = (level, kind) => level.items.filter((i) => i.kind === kind)[0] || null;
  const slotEl = (id) => document.querySelector('#visual [data-slot="' + id + '"]');
  const panel = () => document.body;   // (the choices sit in the scene's stage, not in #panel)

  function ghost(level, step, on) {
    const el = slotEl(step.slot);
    if (!el) return;
    el.classList.toggle('lights-on', on);
    const old = el.querySelector('.lights-ghost');
    if (old) old.remove();
    if (!on) return;
    const it = cardOf(level, step.kind), a = it && LE.artMap.artFor(level.levelId, 'item', it);
    const g = document.createElement('span');
    g.className = 'lights-ghost'; g.setAttribute('aria-hidden', 'true');
    g.innerHTML = LE.glyphs.html(it ? it.glyph : '', a);
    el.append(g);
  }
  function wipe(level) { (level.memoryPreview.steps || []).forEach((s) => ghost(level, s, false)); }

  // play the lights of `level` for the round that is on screen now; `done()` when they are over (or cut short: the child left)
  function play(level, done) {
    const mine = ++token, r = round;
    running = true;
    if (panel()) panel().classList.add('previewing');
    const alive = () => token === mine && round === r;
    const steps = level.memoryPreview.steps;
    const finish = () => { if (token === mine) { running = false; if (panel()) panel().classList.remove('previewing'); } wipe(level); if (done) done(); };
    const at = (i) => {
      if (!alive()) return finish();
      if (i >= steps.length) return finish();
      ghost(level, steps[i], true);
      setTimeout(() => { if (!alive()) return finish(); ghost(level, steps[i], false); setTimeout(() => at(i + 1), GAP); }, ON);
    };
    setTimeout(() => at(0), FIRST);
  }

  // called by renderRound after the screen is drawn: the first time for a round it plays the lights; later it only keeps the cards hidden while they play
  function sync(level, rnd) {
    if (!level || !level.memoryPreview) return;
    if (running) { if (panel()) panel().classList.add('previewing'); return; }
    if (seen.has(rnd)) return;
    seen.add(rnd);
    // a level that asks for replay.auto is played by story-ui (the same code as the button); the cards wait hidden until it has. Without a story
    // (the old way of opening a level) nobody would start it, so it plays here.
    const byStory = level.replay && level.replay.auto && LE.storyUi && LE.storyUi.storyOf(level.levelId);
    if (byStory) {
      if (panel()) panel().classList.add('previewing');
      setTimeout(() => { if (!running && round === rnd && panel()) panel().classList.remove('previewing'); }, 1500);   // the automatic run did not start (the child was quicker): never leave the cards hidden
      return;
    }
    play(level, null);
  }

  LE.ch02Lights = { sync, play, playing: () => running };
  if (LE.storyUi && LE.storyUi.registerReplay) LE.storyUi.registerReplay('ch02.lights', ({ level, done }) => play(level, done));
})();
