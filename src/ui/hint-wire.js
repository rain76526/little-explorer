/* Where the showing hand (hint-hand.js) and the lit buttons are used. Nothing here changes a round: it only draws and lights.
   - a level with two or more places to put things: the first such level of each task, once it has begun (the story has said what to do), the hand
     shows "touch a fruit, then touch its frame"; again after 10 s without a touch; a touch stops it. (Remembered for this visit only; nothing is saved.)
   - the green tick: lit and hopping while it can be pressed (cards-big.css); lit once as the sentence about it begins; after 6 s without a touch the hand taps it.
   - the two buttons after a win: the sentence that asks "again or go on" lights each button as it names it.
   Classic script: window.LE.hintWire. */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  const $ = (id) => document.getElementById(id);
  const DEMO_FIRST_MS = 500, DEMO_AGAIN_MS = 10000, DEMO_WAIT_MS = 400, DONE_MS = 6000, FWD_MS = 6000, MS_PER_CHAR = 230;
  const shown = new Set();   // tasks whose first showing was played in this visit
  let cur = null;            // { lvl, rnd } the round on the screen

  const taskOf = (id) => String(id).replace(/\.L\d+$/, '');
  // nothing of the child's is on the table: fixed items, and things the level itself starts in a place (level.startIn) that are still there
  const untouched = (rnd) => { const st = (cur && cur.rnd === rnd && cur.lvl.startIn) || {}; return rnd.view().slots.every((s) => s.items.every((i, k) => (s.fixed && s.fixed[k]) || st[i.id] === s.id)); };
  const textOf = (line) => [].concat(line && (line.ids || line.id) || []).map((i) => (LE.voiceLines && LE.voiceLines.has(i) ? LE.voiceLines.textOf(i) : '')).join('');

  // the card to lift and the frame it goes to, from the level's own answer: the first "this many of this kind in that place"
  // level.hintDemo === 'answer' (the fruit level 2: its own sentence names where each fruit goes): the hand shows the right card going into its frame.
  // Every other level: the hand only shows HOW and teaches nothing wrong: it takes a card, every free place lights and hops, the hand slides over
  // them one after the other, and the card goes nowhere (a child copying it can only touch a card and then a place of their own choosing).
  // a card the level has not shown yet (the story is still saying the task: visibility hidden) is not there for the hand to take
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  function demo(lvl, rnd) {
    const H = LE.hintHand;
    if (!H || !cur || cur.rnd !== rnd || !untouched(rnd)) return;
    if (lvl.wind && LE.songStage && LE.songStage.waiting && LE.songStage.waiting()) { H.idle('demo', DEMO_WAIT_MS * 2, () => demo(lvl, rnd)); return; }   // 6-4: the opening plays and 波波 asks first
    const v = rnd.view(), again = () => { if (cur && cur.rnd === rnd) H.idle('demo', DEMO_AGAIN_MS, () => demo(lvl, rnd)); };
    // the cards are still hidden: look again in a moment, the hand does not wander over an empty place
    if (!visible(document.querySelector('#choices [data-item]')) && !(lvl.startIn && document.querySelector('#visual [data-item]'))) { H.idle('demo', DEMO_WAIT_MS, () => demo(lvl, rnd)); return; }
    if (lvl.hintDemo === 'answer') {
      const rule = (lvl.answer || []).filter((a) => a.slot && a.kind)[0];
      const it = (rule && v.tray.filter((t) => t.kind === rule.kind)[0]) || v.tray[0];
      if (!it) return;
      const slotId = rule && v.slots.some((x) => x.id === rule.slot) ? rule.slot : (rnd.targetsFor(it.id) || [])[0];
      const from = document.querySelector('#choices [data-item="' + it.id + '"]'), to = document.querySelector('[data-slot="' + slotId + '"]');
      if (from && to) H.demoPlace(from, to, again);
      return;
    }
    // a level that starts with things in the way (level.startIn: chapter 6 level 4): the hand takes one of them (touch the furniture, then the floor)
    const inWay = lvl.startIn ? Object.keys(lvl.startIn).filter((id) => document.querySelector('#visual [data-slot="' + lvl.startIn[id] + '"] [data-item="' + id + '"]'))[0] : null;
    const it = inWay ? { id: inWay } : v.tray[0];
    if (!it) return;
    const slots = (inWay ? v.slots.filter((x) => x.items.length < x.capacity).map((x) => x.id) : (rnd.targetsFor(it.id) || [])).map((id) => document.querySelector('[data-slot="' + id + '"]')).filter(Boolean);
    const from = document.querySelector((inWay ? '#visual' : '#choices') + ' [data-item="' + it.id + '"]');
    if (from && slots.length) H.demoSweep(from, slots, again);
  }

  // a round has begun (round-ui play): the first time a task has two places, the hand shows what to do
  function begin(lvl, rnd) {
    const H = LE.hintHand;
    if (!H || !lvl || !rnd) return;
    H.clear();
    cur = { lvl, rnd };
    const v = rnd.view();
    if (v.slots.length < 2 || !v.tray.length) return;
    const t = taskOf(lvl.levelId);
    if (!shown.has(t)) { shown.add(t); H.idle('demo', DEMO_FIRST_MS, () => demo(lvl, rnd), DEMO_AGAIN_MS); }
    else H.idle('demo', DEMO_AGAIN_MS, () => demo(lvl, rnd));
  }

  // the round drew itself again. The green tick is normal while it can be pressed; only when every place is full does it light and hop (class
  // done-ready) and the hand taps it after 6 s without a touch. A level with no fixed number to fill (a place left over) never gets the hop.
  const allFull = (rnd) => { const v = rnd.view(); return v.slots.length > 0 && v.slots.every((x) => x.items.length >= x.capacity); };
  function sync(lvl, rnd) {
    const H = LE.hintHand;
    if (!H || !cur || cur.rnd !== rnd) return;
    const d = $('done'), ready = !!d && rnd.view().canComplete && allFull(rnd);
    if (d) d.classList.toggle('done-ready', ready);
    if (ready) H.idle('done', DONE_MS, () => { const e = $('done'); if (cur && cur.rnd === rnd && e && !e.disabled && allFull(rnd)) H.pointAt(e); });
    else H.idle('done');
  }

  function flash(el, ms) {
    if (!el) return;
    el.classList.add('call');
    setTimeout(() => el.classList.remove('call'), ms);
  }
  // a sentence begins (scene.js onLine): the words name a button, so the button lights as they are said (the voice has no word times: about 0.23 s a character)
  function line(l) {
    const t = textOf(l);
    if (!t) return;
    const at = (w) => t.indexOf(w);
    if (at('綠色勾勾') >= 0) setTimeout(() => flash($('done'), 1500), at('綠色勾勾') * MS_PER_CHAR);
    // (a level with an afterWin action shows its picture first and the buttons only after it: no early buttons there)
    if (at('圓箭頭') >= 0 && at('發光腳印') >= 0 && cur && !cur.lvl.afterWin) {
      const story = LE.storyUi && LE.storyUi.storyOf(cur.lvl.levelId);
      if (story) LE.storyUi.showChoices(story, true);   // the two buttons are there (not pressable yet) so the words can light them
      setTimeout(() => flash(document.querySelector('#choices .ib-again'), 1500), at('圓箭頭') * MS_PER_CHAR);
      setTimeout(() => flash(document.querySelector('#choices .ib-forward'), 2200), at('發光腳印') * MS_PER_CHAR);
    }
  }

  // the two buttons can be pressed: "go on" keeps hopping; after 6 s the hand taps it
  function choicesReady() {
    const H = LE.hintHand, f = document.querySelector('#choices .ib-forward');
    if (!H || !f) return;
    f.classList.add('hop');
    H.idle('forward', FWD_MS, () => { const g = document.querySelector('#choices .ib-forward'); if (g && !g.disabled) H.pointAt(g); });
  }

  LE.hintWire = { begin, sync, line, choicesReady, shown: (t) => shown.has(t) };
})();
