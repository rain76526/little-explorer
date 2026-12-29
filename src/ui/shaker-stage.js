/* Chapter 6, level 2 (修沙鈴): the shaker. A level with `shaker` draws one shaker (two on tier 3) with 波波 and the frogs under it. The four materials wait in the box on
   the side (the box of the sea levels); a touch on one drops it into the shaker (two shakers: pick it up, touch the shaker), a touch on the thing in the shaker pours it out.
   THE SHAKER IS THE BUTTON: touch a shaker that holds something and it shakes, makes the sound of what is in it, and then - only then - shows the picture of that sound
   next to it: a small wave (soft), a big wave (loud) or a flat line (nothing). Before the shake no sound picture is shown, and nothing on a card tells what it sounds like.
   What a shaker has to sound like is shown all the time: the little moon with a small wave (soft) or the big sun with a big wave (loud), the same two drawings as the
   waves, so the wanted wave and the shaken one can be put side by side. One that sounds as wanted gets a green frame; one that does not gets an orange frame and a little
   shake of the two frames (the wanted one and the shaken one). Everything stays where it is: the child pours it out and tries another. A material that has been shaken in this
   question keeps a little wave mark on its card (this question only). The green tick wakes when every shaker has been shaken with what it holds now and sounded as wanted
   (round.openGate); a try is never a wrong answer. Level 1 of the stage (sea-stage.js) is the same family; this file shares the box of things and its styles (sea-stage.css).
   Classic script after round-ui.js: shares its top-level names (round, lvl, held, $, slotElement, onSlot, say, renderRound). LE.shakerStage = { draw, afterChoices, shake, state }. */
(function () {
  'use strict';
  const G = LE.shakerGen;
  const ART = { shaker: 'card.ch06.shaker', open: 'card.ch06.shaker-open', soft: 'card.ch06.mark-soft', loud: 'card.ch06.mark-loud',
    frog: { look: 'card.ch06.frog-look', puzzled: 'card.ch06.frog-puzzled', cheer: 'card.ch06.frog-cheer' } };
  const BOBO = { talk: 'npc.otter.talk', happy: 'npc.otter.happy', puzzled: 'npc.otter.puzzled' };
  const SFX = { 'mat-rice': 'sfx.shaker.rice', 'mat-bean': 'sfx.shaker.bean', 'mat-stone': 'sfx.shaker.stone', 'mat-shell': 'sfx.shaker.shell' };   // feathers and cotton: no sound
  const LABEL_OF = { soft: '小小聲', loud: '大聲', none: '沒有聲音' };
  // what is known about the question on the screen: shook = what each shaker held when it was last shaken; tried = what each material sounded like (this question only)
  let S = { rnd: null, shook: {}, tried: {}, prev: null, anim: null };

  // the drawing of a sound: a stitched line (thick, dashed like a seam, round ends); small waves, big waves or flat. Never a thin black line.
  function wave(level) {
    const amp = level === 'loud' ? 17 : level === 'soft' ? 6 : 0, pts = [];
    for (let i = 0; i <= 48; i++) { const x = 6 + (108 * i) / 48; pts.push((i ? 'L' : 'M') + x.toFixed(1) + ' ' + (24 + amp * Math.sin((i / 48) * Math.PI * 6)).toFixed(1)); }
    return '<svg class="shk-w" viewBox="0 0 120 48" aria-hidden="true" focusable="false"><path d="' + pts.join('') + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  const art = (id, cls) => '<span class="' + cls + '">' + LE.glyphs.html('⭐', id) + '</span>';
  const wantOf = (slotId) => lvl.shaker.wants[+slotId.replace('shaker-', '') - 1];
  const heldBy = (v, id) => { const s = v.slots.find((x) => x.id === id); return s && s.items[0] ? s.items[0] : null; };
  // a shake that still counts: the shaker holds now what it held when it was shaken
  const shookNow = (v, id) => { const it = heldBy(v, id), k = S.shook[id]; return it && k && k.kind === it.kind ? k : null; };
  const fitNow = (v, id) => { const k = shookNow(v, id); return k ? G.fits(wantOf(id), k.kind) : null; };
  const allDone = (v) => v.slots.length > 0 && v.slots.every((s) => fitNow(v, s.id) === true);

  function draw(v, slotView, defOf) {
    if (LE.seaFit) LE.seaFit.watch();
    const q = lvl.shaker, n = q.wants.length;
    if (S.rnd !== round) {
      S = { rnd: round, shook: {}, tried: {}, prev: null, anim: null };
      const mine = round;
      setTimeout(() => { if (round === mine && LE.scene && LE.scene.active() && LE.scene.showAfter) LE.scene.showAfter(); }, 80);   // the box of words stops on the whole pointer
    }
    // a thing dropped in or poured out: a small sound
    const now = {}; v.slots.forEach((s) => { now[s.id] = s.items.length ? s.items[0].kind : null; });
    if (S.prev) v.slots.forEach((s) => { if (S.prev[s.id] !== now[s.id]) { delete S.shook[s.id]; if (LE.sfx && LE.sfx.play) LE.sfx.play(now[s.id] ? 'sfx.shaker.put' : 'sfx.shaker.pour'); } });   // a thing moved: what was shaken before no longer counts (put back, it is shaken again)
    S.prev = now;

    const st = document.createElement('div');
    st.className = 'shk-stage';
    st.dataset.n = String(n); st.dataset.tier = (lvl.instance && lvl.instance.tier) || '';
    const units = document.createElement('div');
    units.className = 'shk-units';
    const shaken = v.slots.filter((s) => shookNow(v, s.id));
    const anyOff = shaken.some((s) => fitNow(v, s.id) === false), ok = allDone(v);
    const ready = v.slots.every((s) => s.items.length) && !ok;
    v.slots.forEach((sv, i) => {
      const want = wantOf(sv.id), unit = document.createElement('div');
      unit.className = 'shk-unit'; unit.dataset.unit = sv.id; unit.dataset.want = want;
      if (want !== 'any') unit.insertAdjacentHTML('beforeend', '<span class="shk-want" role="img" aria-label="想要' + LABEL_OF[want] + '的聲音" data-want="' + want + '">' + art(ART[want], 'g') + wave(want) + '</span>');
      else unit.insertAdjacentHTML('beforeend', '<span class="shk-want shk-blank" aria-hidden="true"></span>');
      const d = slotElement(sv, { label: defOf(sv.id).label || '沙鈴' });
      d.classList.add('shk-shaker');
      d.insertAdjacentHTML('afterbegin', art(sv.items.length ? ART.shaker : ART.open, 'shk-pic'));
      const k = shookNow(v, sv.id);
      if (ready || (sv.items.length && !k)) d.classList.add('invite');   // something in it that has not been shaken: it rocks a little, asking to be touched
      if (S.anim === sv.id) { d.classList.add('shaking'); }
      d.setAttribute('role', 'button');
      d.setAttribute('aria-label', sv.items.length ? '沙鈴，碰一下搖一搖' : '空的沙鈴，先放一樣東西進去');
      d.onclick = (e) => {
        if (e.target.closest('.item')) return;   // the thing in it: that is the "pour out" (round-ui)
        if (held) return onSlot(sv.id);
        if (sv.items.length) shake(sv.id); else early();
      };
      unit.append(d);
      const res = document.createElement('span');
      res.className = 'shk-res'; res.setAttribute('aria-live', 'polite');
      if (k) {
        const fit = G.fits(want, k.kind);
        res.dataset.level = k.level; res.dataset.fit = fit ? 'yes' : 'no';
        res.innerHTML = wave(k.level);
        res.setAttribute('aria-label', '搖出來的聲音：' + LABEL_OF[k.level]);
        res.setAttribute('role', 'img');
        unit.dataset.fit = fit ? 'yes' : 'no';
        if (!fit) unit.classList.add('off');
      }
      unit.append(res);
      units.append(unit);
    });
    st.append(units);
    const folk = document.createElement('div');
    folk.className = 'shk-folk';
    const bm = ok ? 'happy' : anyOff ? 'puzzled' : 'talk';
    folk.innerHTML = '<span class="shk-bobo ' + bm + '" role="img" aria-label="海獺波波">' + LE.glyphs.html('⭐', BOBO[bm]) + '</span>';
    v.slots.forEach((sv) => {
      const mood = fitNow(v, sv.id) === true ? 'cheer' : fitNow(v, sv.id) === false ? 'puzzled' : 'look';
      folk.insertAdjacentHTML('beforeend', '<span class="shk-frog ' + mood + '" data-mood="' + mood + '" role="img" aria-label="小青蛙">' + LE.glyphs.html('⭐', ART.frog[mood]) + '</span>');
    });
    st.append(folk);
    $('visual').append(st);
    S.anim = null;
    // a shaker with something in it that nobody has shaken: after a while the hand shows where to touch
    const H = LE.hintHand;
    if (H) {
      if (ready) H.idle('shake', 5000, () => { const e = document.querySelector('.shk-shaker.invite'); if (e && S.rnd === round) H.pointAt(e); });
      else H.idle('shake');
    }
  }

  // the material of every card that has been shaken in this question wears the little wave of its sound
  function afterChoices(box) {
    box.querySelectorAll('.opt .item[data-item]').forEach((b) => {
      const lv = S.tried[b.dataset.item];
      if (!lv) return;
      b.insertAdjacentHTML('beforeend', '<span class="shk-mark" data-level="' + lv + '" aria-hidden="true">' + wave(lv) + '</span>');
    });
  }

  // the shaker has nothing in it (or nothing is picked): 波波 says again how to play (the level's own pointer sentences; nothing new is said)
  function early() {
    const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
    if (!sty || !LE.scene || !LE.scene.active()) return;
    LE.scene.say([{ ids: LE.storyUi.pointOf(sty), pose: 'talk' }], () => { if (LE.coach) LE.coach.rest(); }, true);
  }

  function shake(slotId) {
    if (!round || !lvl || !lvl.shaker) return;
    const v = round.view(), it = heldBy(v, slotId);
    if (!it) return early();
    const level = G.levelOf(it.kind), want = wantOf(slotId), fit = G.fits(want, it.kind);
    S.shook[slotId] = { kind: it.kind, level }; S.tried[it.kind] = level; S.anim = slotId;
    const done = v.slots.every((s) => { const h = heldBy(v, s.id); return h && S.shook[s.id] && S.shook[s.id].kind === h.kind && G.fits(wantOf(s.id), h.kind); });
    round.openGate(done);
    if (LE.sfx && LE.sfx.play && SFX[it.kind]) LE.sfx.play(SFX[it.kind]);
    const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
    renderRound();
    if (!sty || !LE.scene || !LE.scene.active()) return;
    const r = (k, pose) => ({ ids: ['sea.concert.L2.react.' + k], pose });
    const list = level === 'none' ? [r('none', 'wonder')] : fit ? [r('ok', 'happy')] : [r('off', 'wonder')];
    const tail = done ? (LE.storyUi.finishLines(sty) || []) : fit ? [] : LE.storyUi.hintLines(sty, lvl, null);
    LE.scene.say(list.concat(tail), () => { if (LE.coach) LE.coach.rest(); }, true);
  }

  LE.shakerStage = { draw, afterChoices, shake, state: () => S };
})();
