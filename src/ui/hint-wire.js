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
  const DEMO_FIRST_MS = 500, DEMO_AGAIN_MS = 10000, DONE_MS = 6000, FWD_MS = 6000, MS_PER_CHAR = 230;
  const shown = new Set();   // tasks whose first showing was played in this visit
  let cur = null;            // { lvl, rnd } the round on the screen

  const taskOf = (id) => String(id).replace(/\.L\d+$/, '');
  const untouched = (rnd) => rnd.view().slots.every((s) => s.items.every((i, k) => s.fixed && s.fixed[k]));
  const textOf = (line) => [].concat(line && (line.ids || line.id) || []).map((i) => (LE.voiceLines && LE.voiceLines.has(i) ? LE.voiceLines.textOf(i) : '')).join('');

  // the card to lift and the frame it goes to, from the level's own answer: the first "this many of this kind in that place"
  // level.hintDemo === 'answer': the sentence of the level already says where it goes (the fruit), so the hand may show the right one.
  // Anything else ('neutral', the default): the hand only shows HOW (touch a card, touch a frame) and never a right answer: it takes a card and a
  // frame that do NOT belong together (none such: no showing). The card is not put down; it flies there and comes back.
  function rightPairs(lvl) {
    const out = [];
    (lvl.answer || []).forEach((a) => {
      if (a.type === 'sequence' && a.slots && a.expect) a.slots.forEach((s, i) => out.push([s, a.expect[i]]));
      else if (a.type === 'match' && a.pairs) a.pairs.forEach((p) => out.push([p.slot, p.kind]));
      else if (a.slot && a.kind) out.push([a.slot, a.kind]);
      else if (a.slot && a.kinds) a.kinds.forEach((k) => out.push([a.slot, k]));
    });
    return out;
  }
  function pair(lvl, rnd) {
    const v = rnd.view();
    let it, slotId;
    if (lvl.hintDemo === 'answer') {
      const rule = (lvl.answer || []).filter((a) => a.slot && a.kind)[0];
      it = (rule && v.tray.filter((t) => t.kind === rule.kind)[0]) || v.tray[0];
      if (!it) return null;
      slotId = rule && v.slots.some((s) => s.id === rule.slot) ? rule.slot : (rnd.targetsFor(it.id) || [])[0];
    } else {
      const right = rightPairs(lvl), isRight = (t, s) => right.some((r) => r[0] === s && r[1] === t.kind);
      for (let i = 0; i < v.tray.length && !it; i++) {
        const open = (rnd.targetsFor(v.tray[i].id) || []).filter((s) => !isRight(v.tray[i], s));
        if (open.length) { it = v.tray[i]; slotId = open[0]; }
      }
      if (!it) return null;
    }
    const from = document.querySelector('#choices [data-item="' + it.id + '"]'), to = document.querySelector('[data-slot="' + slotId + '"]');
    return from && to ? { from, to } : null;
  }
  function demo(lvl, rnd) {
    const H = LE.hintHand;
    if (!H || !cur || cur.rnd !== rnd || !untouched(rnd)) return;
    const p = pair(lvl, rnd);
    if (!p) return;
    H.demoPlace(p.from, p.to, () => { if (cur && cur.rnd === rnd) H.idle('demo', DEMO_AGAIN_MS, () => demo(lvl, rnd)); });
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

  // the round drew itself again: the green tick waits for a touch; the hand taps it when nothing happens for a while
  function sync(lvl, rnd) {
    const H = LE.hintHand;
    if (!H || !cur || cur.rnd !== rnd) return;
    if (rnd.view().canComplete) H.idle('done', DONE_MS, () => { const d = $('done'); if (cur && cur.rnd === rnd && d && !d.disabled) H.pointAt(d); });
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
