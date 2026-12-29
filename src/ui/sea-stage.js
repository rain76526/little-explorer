/* Chapter 6, level 1 (佈置舞台): the stage of the concert. A level with `stage` draws, in place of a row of places, six places in two rows (back and front), 波波 between
   the rows in one of three columns and the frogs below the front row, each in a column. The curtain button (in the box with the cards) is a TRY: it is there once
   everything is on the stage, it draws a line from each frog to 波波 and says who can see him; a try is never a wrong answer. All seen: the frogs cheer and the green
   tick lights (round.openGate); some not: the frog tilts its head with a question mark, 波波 looks puzzled, the line stops at the thing in the way, 波波 says so and 奶油
   gives the hint. After two tries in a row where someone still cannot see, the thing in the way glows softly. Moving anything puts the curtain back (the round closes its gate).
   The lines are drawn from where the pictures really are (the middle of each frog, 波波 and the front cells), and sea-view.js says the same from the columns: the check
   page compares them. Classic script after round-ui.js: shares its top-level names (round, lvl, $, slotElement, say, renderRound). LE.seaStage = { draw, curtainButton, measure, state }. */
(function () {
  'use strict';
  const V = LE.seaView;
  const ART = { frog: { look: 'card.ch06.frog-look', puzzled: 'card.ch06.frog-puzzled', cheer: 'card.ch06.frog-cheer' }, curtain: { closed: 'card.ch06.curtain-closed', open: 'card.ch06.curtain-open' } };
  const BOBO = { talk: 'npc.otter.talk', happy: 'npc.otter.happy', puzzled: 'npc.otter.puzzled' };   // the whole 波波, standing (the head pictures are for the box of words)
  let S = { rnd: null, sig: '', res: null, fails: 0, said: false };   // res: what the last try showed for the arrangement on the stage now

  const arrangementOf = (v) => { const a = {}; V.CELLS.forEach((c) => { a[c] = null; }); v.slots.forEach((s) => { if (s.items[0]) a[s.id] = s.items[0].kind; }); return a; };
  const sigOf = (a) => V.CELLS.map((c) => a[c] || '-').join('|');
  const allPlaced = (v) => lvl.minPlaced === undefined || v.slots.reduce((n, s) => n + s.items.filter((i) => !i.fixedIn).length, 0) >= lvl.minPlaced;
  const img = (g, id, cls) => '<span class="' + cls + '">' + LE.glyphs.html(g, id) + '</span>';

  // which front cell does the line from this frog to 波波 pass through? Worked out from where the pictures are on the screen (not from the columns).
  function measure(root) {
    const st = root || document.querySelector('.sea-stage');
    if (!st) return null;
    const boxOf = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom }; };
    const bobo = boxOf(st.querySelector('.sea-bobo')), cells = [...st.querySelectorAll('.sea-front .slot')].map(boxOf);
    return [...st.querySelectorAll('.sea-frog')].map((f) => {
      const fr = boxOf(f), row = cells[0], t = (row.y - fr.y) / (bobo.y - fr.y), x = fr.x + (bobo.x - fr.x) * t;
      let best = 0, bd = Infinity;
      cells.forEach((c, i) => { const d = Math.abs(c.x - x); if (d < bd - 1) { bd = d; best = i; } else if (Math.abs(d - bd) <= 1 && Math.abs(c.x - bobo.x) < Math.abs(cells[best].x - bobo.x)) best = i; });   // between two cells: the one nearer 波波
      return { column: best, x, frog: +f.dataset.col };
    });
  }

  function draw(v, slotView, defOf) {
    if (LE.seaFit) LE.seaFit.watch();
    const q = lvl.stage, arr = arrangementOf(v), sig = sigOf(arr);
    if (S.rnd !== round) {
      S = { rnd: round, sig, res: null, fails: 0, said: false };
      // the story has told the task and the level has begun: the box stops on the whole pointer (as it does after the first thing is placed), not on its last sentence
      const mine = round;
      setTimeout(() => { if (round === mine && LE.scene && LE.scene.active() && LE.scene.showAfter) LE.scene.showAfter(); }, 80);
    }
    if (S.sig !== sig) { S.sig = sig; S.res = null; }   // something moved: the curtain is closed again
    const st = document.createElement('div');
    st.className = 'sea-stage';
    st.dataset.tier = (lvl.instance && lvl.instance.tier) || '';
    const res = S.res, ok = !!res && res.every((r) => r.seen);
    const row = (cls, cells) => { const r = document.createElement('div'); r.className = 'sea-row ' + cls; cells.forEach((id) => r.append(slotElement(slotView[id], defOf(id)))); return r; };
    st.append(row('sea-back', V.BACK));
    const bobo = document.createElement('div');
    bobo.className = 'sea-bobo-row';
    bobo.innerHTML = '<span class="sea-bobo ' + (res ? (ok ? 'happy' : 'puzzled') : 'talk') + '" style="grid-column:' + (q.bobo + 1) + '" role="img" aria-label="海獺波波">' + LE.glyphs.html('⭐', BOBO[res ? (ok ? 'happy' : 'puzzled') : 'talk']) + '</span>';
    st.append(bobo);
    st.append(row('sea-front', V.FRONT));
    const frogs = document.createElement('div');
    frogs.className = 'sea-frog-row';
    q.frogs.forEach((col, i) => {
      const r = res && res[i], mood = !res ? 'look' : r.seen ? 'cheer' : 'puzzled';
      const f = document.createElement('span');
      f.className = 'sea-frog ' + mood; f.dataset.col = String(col); f.dataset.mood = mood; f.style.gridColumn = String(col + 1);
      f.setAttribute('role', 'img'); f.setAttribute('aria-label', '小青蛙');
      f.innerHTML = LE.glyphs.html('⭐', ART.frog[mood]) + (mood === 'puzzled' ? '<b class="qm" aria-hidden="true">?</b>' : '');
      frogs.append(f);
    });
    st.append(frogs);
    st.append(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    st.lastChild.setAttribute('class', 'sea-lines'); st.lastChild.setAttribute('aria-hidden', 'true');
    $('visual').append(st);
    lines(st, res);
    if (res && !ok) res.forEach((r) => { if (!r.seen) { const it = st.querySelector('[data-slot="' + r.cell + '"] .item'); if (it) it.classList.add('sea-block'); } });   // what stops the line shakes a little and has an orange frame
    if (res && S.fails >= 2) res.forEach((r) => { if (!r.seen) { const it = st.querySelector('[data-slot="' + r.cell + '"] .item'); if (it) it.classList.add('sea-glow'); } });   // two tries in a row: the thing in the way glows
  }

  // one line from each frog to 波波; a line that is stopped ends at the bottom of the thing that stops it
  function lines(st, res) {
    const svg = st.querySelector('.sea-lines');
    if (!svg || !res) return;
    const host = st.getBoundingClientRect(), at = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2 - host.left, y: r.top + r.height / 2 - host.top, b: r.bottom - host.top }; };
    svg.setAttribute('viewBox', '0 0 ' + host.width + ' ' + host.height); svg.setAttribute('width', host.width); svg.setAttribute('height', host.height);
    const bobo = at(st.querySelector('.sea-bobo')), frogs = [...st.querySelectorAll('.sea-frog')];
    frogs.forEach((f, i) => {
      const a = at(f), r = res[i];
      let ex = bobo.x, ey = bobo.y;
      if (!r.seen) { const cell = at(st.querySelector('.sea-front [data-slot="' + r.cell + '"]')); const t = (a.y - cell.y) / (a.y - bobo.y); ex = a.x + (bobo.x - a.x) * t; ey = cell.y; }   // the line ends in the middle of the thing that stops it
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', a.x); l.setAttribute('y1', a.y - 10); l.setAttribute('x2', ex); l.setAttribute('y2', ey);
      l.setAttribute('class', 'sea-line ' + (r.seen ? 'seen' : 'blocked'));
      svg.append(l);
    });
  }

  // the curtain: the handle sits in the box with the cards, before the green tick
  function curtainButton(box) {
    const v = round.view(), ready = allPlaced(v), ok = !!S.res && S.res.every((r) => r.seen);
    const b = document.createElement('button');
    b.id = 'curtain'; b.className = 'iconbtn ib-curtain' + (ready ? ' ready' : '') + (S.res ? (ok ? ' open' : ' tried') : '');
    b.setAttribute('aria-label', '拉開布幕，試試看');
    b.innerHTML = '<span class="ib">' + LE.glyphs.html('⭐', ART.curtain[S.res ? 'open' : 'closed']) + '</span>';
    b.append(document.createTextNode('拉開布幕'));
    if (!ready) b.setAttribute('aria-disabled', 'true');   // not disabled: a touch before there is anything on the stage says what to do (there is no written reason)
    b.onclick = ready ? pull : early;
    box.append(b);
  }

  // the curtain touched too early: 波波 says again how to play (the sentences of the level's own pointer; nothing new is said)
  function early() {
    const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
    if (!sty || !LE.scene || !LE.scene.active()) return;
    LE.scene.say([{ ids: LE.storyUi.pointOf(sty), pose: 'talk' }], () => { if (LE.coach) LE.coach.rest(); }, true);
  }

  function pull() {
    if (!round || !lvl || !lvl.stage) return;
    const v = round.view();
    if (!allPlaced(v)) return;
    const arr = arrangementOf(v), q = lvl.stage;
    S.sig = sigOf(arr); S.res = V.verdict(arr, q.frogs, q.bobo);
    const ok = S.res.every((r) => r.seen);
    S.fails = ok ? 0 : S.fails + 1;
    round.openGate(ok);
    const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
    renderRound();
    const r = (k) => ({ ids: ['sea.concert.L1.react.' + k], pose: ok ? 'happy' : 'wonder' });
    if (LE.sfx && LE.sfx.play) LE.sfx.play(ok ? 'sfx.feedback.correct' : 'sfx.feedback.try-again');
    if (!sty || !LE.scene || !LE.scene.active()) return;
    const finish = ok ? LE.storyUi.finishLines(sty) : null;
    const list = [r(ok ? 'seen' : 'blocked')].concat(ok ? (finish || []) : LE.storyUi.hintLines(sty, lvl, null));
    LE.scene.say(list, () => { if (LE.coach) LE.coach.rest(); }, true);
  }

  LE.seaStage = { draw, curtainButton, measure, pull, state: () => S };
})();
