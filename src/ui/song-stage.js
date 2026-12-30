/* Chapter 6, level 3 (自己編一首歌): the six cells of a song. A level with `song` draws six cells in a row (two rows of three in a narrow window), 波波 and the frogs under
   them. The four instruments wait in the box on the side (the box of the sea levels): a touch on one picks it up and sounds it (the card then wears the little wave of its
   sound: small = soft, big = loud), a touch on a cell puts it there (what was in the cell goes back to the box); a touch on a full cell with nothing in hand picks its instrument up (it sounds and the cell is lit; it stays visible): then a touch on another cell moves it there (a full cell trades places), on the same cell puts it down unchanged, on the box gives it back.
   Some cells ask for a sound: the little moon (soft) or the big sun (loud), the same drawings as level 2; the others are free (the child's own song).
   THE PLAY BUTTON plays the six cells one after the other on the audio clock (the cell that sounds is lit; sound or no sound, the picture jumps). A cell that asks for what
   it did not get shakes and wears an orange frame when its turn comes; a cell that got what it asked for (or asks nothing) is lit green. Touching a cell or a card while it
   plays stops the song: the child is changing it. The green tick wakes when all six cells are full and a play of exactly this song has been right in every cell (round.openGate);
   any change shuts it again. A song that is not right is never a wrong answer. When the level is won the song is saved (src/domain/song.js: the `song` field of the save).
   Classic script after round-ui.js: shares its top-level names (round, lvl, held, $, slotElement, onSlot, say, renderRound). LE.songStage = { draw, afterChoices, play, stop, state }. */
(function () {
  'use strict';
  const G = LE.songGen;
  const ART = { soft: 'card.ch06.mark-soft', loud: 'card.ch06.mark-loud', frog: { look: 'card.ch06.frog-look', puzzled: 'card.ch06.frog-puzzled', cheer: 'card.ch06.frog-cheer' } };
  const BOBO = { talk: 'npc.otter.talk', happy: 'npc.otter.happy', puzzled: 'npc.otter.puzzled' };
  const SFX = { bell: 'sfx.song.bell', shaker: 'sfx.song.shaker', drum: 'sfx.song.drum', clap: 'sfx.song.clap' };
  const LABEL_OF = { soft: '小小聲', loud: '大聲' };
  const STEP = 0.55;   // seconds a cell lasts
  // what is known about the question on the screen: tried = the instruments that have sounded (this question only), res = what the last play of the song as it is now showed
  let S = { rnd: null, tried: {}, res: null, prev: null, run: null, cur: -1, hand: null, intro: null };

  function wave(level) {
    const amp = level === 'loud' ? 17 : 6, pts = [];
    for (let i = 0; i <= 48; i++) { const x = 6 + (108 * i) / 48; pts.push((i ? 'L' : 'M') + x.toFixed(1) + ' ' + (24 + amp * Math.sin((i / 48) * Math.PI * 6)).toFixed(1)); }
    return '<svg class="shk-w" viewBox="0 0 120 48" aria-hidden="true" focusable="false"><path d="' + pts.join('') + '" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  const art = (id, cls) => '<span class="' + cls + '">' + LE.glyphs.html('⭐', id) + '</span>';
  const songOf = (v) => v.slots.map((s) => (s.items[0] ? s.items[0].kind : null));
  const sigOf = (song) => song.map((k) => k || '-').join('|');
  // level 4 (the wind) uses the same cells: some are LOCKED (the song's instrument that the wind left, fixed items of the round), the empty ones wear the sign of what was there
  const isWind = () => !!(lvl && lvl.wind && lvl.wind.order);
  const orderOf = () => (isWind() ? lvl.wind.order : lvl.song.order);
  const wantOf = (i) => (isWind() ? lvl.wind.sign[i] || null : lvl.song.wants[i]);
  const pre = () => isWind() && !!S.intro && !S.intro.gone;   // the wind has not finished: the screen is the whole song, nothing says what will happen
  const lockedAt = (v, i) => !!(v.slots[i].fixed && v.slots[i].fixed[0]);
  const artOf = (kind) => LE.artMap.artFor(lvl.levelId, 'item', { id: kind + '-1', glyph: '⭐' });

  function stop() {
    if (S.run) { try { S.run.stop(); } catch (e) { /* none */ } S.run = null; }
    S.cur = -1;
  }
  // the wind's start (level 4): the song plays up to the first blown cell, the wind takes the instruments out of their cells, the song plays again without them; then 波波 speaks.
  // A touch on anything ends it at once (the child is ready to work).
  function endIntro(say_) {
    const it = S.intro; if (!it) return;
    S.intro = null; it.timers.forEach(clearTimeout); stop();
    document.querySelectorAll('.sng-cell.lit,.sng-cell.beat').forEach((c) => c.classList.remove('lit', 'beat', 'miss'));
    renderRound();
    if (say_ !== false) tellWind();
  }
  function tellWind() {
    const w = lvl.wind, sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
    if (!LE.scene || !LE.scene.active()) { S.asked = true; return; }
    const gap = w.empty.length > 1 ? 'gapMany' : 'gapOne';
    LE.scene.say([{ ids: ['sea.concert.L4.react.wind'], pose: 'wonder' }, { ids: ['sea.concert.L4.react.' + gap], pose: 'wonder' }].concat(w.pointIds && w.pointIds.length ? [{ ids: w.pointIds, pose: 'talk' }] : []), () => { S.asked = true; if (LE.coach) LE.coach.rest(); }, true);
    void sty;
  }
  // the pointing hand waits until the opening is over and 波波 has asked (hint-wire.js asks)
  function waiting() { return isWind() && !!round && S.rnd === round && (!!S.intro || !S.asked); }
  function startIntro() {
    if (!isWind() || !S.intro || S.rnd !== round) return;
    const w = lvl.wind, first = Math.min.apply(null, w.empty), it = S.intro;
    const mine = round, T = (fn, ms) => { it.timers.push(setTimeout(() => { if (S.intro === it && round === mine) fn(); }, ms)); };
    const kinds = (n) => w.song.map((k, i) => (i < n ? SFX[k] : null));
    const gust = () => {
      it.blown = true; renderRound();   // the instruments lift and fly off to the right (css)
      T(() => { it.gone = true; renderRound(); const v = round.view(); const run = LE.sfx && LE.sfx.playSong ? LE.sfx.playSong(songOf(v).map((k) => (k ? SFX[k] : null)), { step: STEP, onCell: lightCell, onEnd: () => { if (S.intro === it) endIntro(); } }) : null; S.run = run; renderRound(); if (!run) T(() => endIntro(), STEP * 6000); }, 1100);
    };
    renderRound();
    const run = first > 0 && LE.sfx && LE.sfx.playSong ? LE.sfx.playSong(kinds(first), { step: STEP, onCell: lightCell, onEnd: () => { if (S.intro === it) { S.run = null; gust(); } } }) : null;
    if (run) S.run = run; else T(gust, 400);
  }

  function draw(v, slotView, defOf) {
    if (LE.seaFit) LE.seaFit.watch();
    if (S.rnd !== round) {
      if (S.intro) S.intro.timers.forEach(clearTimeout);
      stop();
      S = { rnd: round, tried: {}, res: null, prev: null, run: null, cur: -1, hand: null, intro: isWind() ? { timers: [], blown: false, gone: false } : null };   // (the wind's opening starts in the same draw: the screen shows the whole song from the first beat)
      const mine = round;
      if (isWind()) setTimeout(() => { if (round === mine) startIntro(); }, 1500);
      setTimeout(() => { if (round === mine && LE.scene && LE.scene.active() && LE.scene.showAfter) LE.scene.showAfter(); }, 80);   // the box of words stops on the whole pointer
    }
    const song = songOf(v), sig = sigOf(song);
    if (S.hand && song[S.hand.i] !== S.hand.kind) S.hand = null;   // (what was picked up is not there any more)
    // a cell changed: the song is another song (the last play does not count any more), a song that is playing stops, and a placed instrument makes a small sound
    if (S.prev !== null && S.prev !== sig) {
      if (S.run) stop();
      S.res = null; round.openGate(false);
      if (LE.sfx && LE.sfx.play) LE.sfx.play('sfx.shaker.put');
    }
    S.prev = sig;
    const res = S.res && S.res.sig === sig ? S.res : null;
    if (!res) S.res = null;

    const st = document.createElement('div');
    st.className = 'sng-stage';
    st.dataset.tier = (lvl.instance && lvl.instance.tier) || '';
    const cells = document.createElement('div');
    cells.className = 'sng-cells';
    v.slots.forEach((sv, i) => {
      const want = pre() ? null : wantOf(i), kind = song[i] || (pre() ? lvl.wind.song[i] : null), cell = document.createElement('div');
      cell.className = 'sng-cell'; cell.dataset.i = String(i); cell.dataset.want = want || '';
      if (want) cell.insertAdjacentHTML('beforeend', '<span class="shk-want sng-want" role="img" aria-label="這一格要' + LABEL_OF[want] + '" data-want="' + want + '">' + art(ART[want], 'g') + wave(want) + '</span>');
      else cell.insertAdjacentHTML('beforeend', '<span class="shk-want sng-want shk-blank" aria-hidden="true"></span>');
      const d = slotElement(sv, { label: '第' + (i + 1) + '格' });
      d.classList.add('sng-slot');
      d.setAttribute('aria-label', '第' + (i + 1) + '格' + (kind ? '，' + G.LABEL[kind] : '，空的'));
      if (pre()) cell.classList.add('pre');
      d.insertAdjacentHTML('beforeend', '<span class="sng-n" aria-hidden="true">' + (i + 1) + '</span>');
      const locked = isWind() && !pre() && lockedAt(v, i);
      if (isWind() && pre() && lockedAt(v, i)) d.querySelectorAll('.item').forEach((b) => { b.disabled = false; });   // (a disabled button would swallow the touch that ends the opening)
      if (locked) {   // the instrument the wind left: it stays, it can be heard, it cannot be taken
        cell.classList.add('locked'); cell.dataset.locked = '1';
        d.querySelectorAll('.item').forEach((b) => { b.disabled = false; b.setAttribute('aria-disabled', 'true'); b.classList.add('locked'); });
        d.setAttribute('aria-label', d.getAttribute('aria-label') + '，吹不走的，不能拿');
      }
      if (pre() && lvl.wind.empty.includes(i)) {   // before the wind has finished: the blown instruments are still there (a picture on the empty cell)
        d.insertAdjacentHTML('beforeend', '<span class="sng-ghost' + (S.intro.blown ? ' blown' : '') + '" aria-hidden="true">' + LE.glyphs.html('⭐', artOf(lvl.wind.song[i])) + '</span>');
      }
      d.addEventListener('click', (e) => cellTap(i, e), true);
      if (S.hand && S.hand.i === i) { cell.classList.add('carry'); d.setAttribute('aria-label', d.getAttribute('aria-label') + '，拿在手上'); }
      cell.append(d);
      const r = document.createElement('span');
      r.className = 'shk-res sng-res';
      if (kind) { const lv = G.levelOf(kind); r.dataset.level = lv; r.innerHTML = wave(lv); r.setAttribute('role', 'img'); r.setAttribute('aria-label', '這個樂器的聲音：' + LABEL_OF[lv]); }
      cell.append(r);
      if (res) {
        const ok = res.cells[i];   // true / false / null (free and empty)
        if (locked) { /* (nothing to say about the instrument the wind left) */ }
        else if (ok === true) cell.dataset.fit = 'yes'; else if (ok === false) { cell.dataset.fit = 'no'; cell.classList.add('off'); }
      }
      cells.append(cell);
    });
    st.append(cells);
    const full = song.every(Boolean), allOk = !!res && res.done;
    const folk = document.createElement('div');
    folk.className = 'shk-folk sng-folk';
    const bm = allOk ? 'happy' : res && !res.done ? 'puzzled' : 'talk';
    folk.innerHTML = '<span class="shk-bobo ' + bm + '" role="img" aria-label="海獺波波">' + LE.glyphs.html('⭐', BOBO[bm]) + '</span>';
    [0, 1, 2].forEach((n) => {
      const mood = allOk ? 'cheer' : res && !res.done ? 'puzzled' : 'look';
      folk.insertAdjacentHTML('beforeend', '<span class="shk-frog sng-frog ' + mood + '" data-mood="' + mood + '" role="img" aria-label="小青蛙">' + LE.glyphs.html('⭐', ART.frog[mood]) + '</span>');
    });
    st.append(folk);
    $('visual').append(st);
    const H = LE.hintHand;
    if (H) { if (full && !res) H.idle('play', 6000, () => { const e = document.querySelector('#songplay'); if (e && S.rnd === round) H.pointAt(e); }); else H.idle('play'); }
  }

  // the instruments in the box: one card each (the round holds six of each); a card that has sounded wears its little wave; a touch on a card sounds it
  function afterChoices(box) {
    const seen = {};
    box.querySelectorAll('.opt').forEach((o) => {
      const b = o.querySelector('.item[data-item]');
      if (!b) return;
      const it = lvl.items.find((x) => x.id === b.dataset.item);
      if (!it) return;
      if (seen[it.kind]) { o.remove(); return; }   // (the other five copies wait out of sight)
      seen[it.kind] = o;
      b.dataset.kind = it.kind; b.dataset.tipTop = '1';
      const lv = S.tried[it.kind];
      if (lv) b.insertAdjacentHTML('beforeend', '<span class="shk-mark sng-mark" data-level="' + lv + '" aria-hidden="true">' + wave(lv) + '</span>');
      b.addEventListener('click', (e) => {
        if (S.intro) { e.stopImmediatePropagation(); endIntro(); return; }
        if (S.run) { e.stopImmediatePropagation(); stop(); renderRound(); return; }   // a touch while it plays only stops the song
        if (S.hand) { e.stopImmediatePropagation(); const h = S.hand; S.hand = null; afterMove(round.tap(h.id)); return; }   // the box takes back what is in the hand
        sound(it.kind);
      }, true);
    });
    // the cards always stand in the order of the question (the round shuffles its tray, and a card that comes back would land at the end)
    const tray = box.querySelector('.sea-tray');
    if (tray) orderOf().forEach((k) => { if (seen[k]) tray.append(seen[k]); });
    if (tray && pre()) {   // the instrument the wind will take is still in the box until it is blown
      const lost = document.createElement('div'); lost.className = 'opt sng-lost' + (S.intro.blown ? ' leaving' : ''); lost.setAttribute('aria-hidden', 'true');
      lost.innerHTML = '<span class="item" style="pointer-events:none"><span class="g">' + LE.glyphs.html('⭐', artOf(lvl.wind.gone)) + '</span></span>';
      tray.append(lost);
    }
    const running = !!(S.run || S.intro);
    const play = document.createElement('button');
    play.id = 'songplay'; play.className = 'iconbtn ib-play' + (running ? ' playing' : '');
    play.setAttribute('aria-label', running ? '停止' : '播放');
    play.innerHTML = '<span class="ib sng-tri" aria-hidden="true"></span>' + (running ? '停止' : '播放');
    play.onclick = () => { S.hand = null; if (S.intro) { endIntro(); return; } if (S.run) { stop(); renderRound(); } else play_(); };
    box.append(play);
  }

  // a touch on a cell. Nothing in the hand and the cell full: the instrument is picked up (it sounds, the cell is lit, it stays where it is). Something in the hand: on the same cell it is
  // put down unchanged; on another cell it moves there (a full cell trades places with it); a card from the box that is held goes through the round's own placing. While the song plays a touch
  // only stops it.
  function cellTap(i, e) {
    if (!round || !lvl || !lvl.song) return;
    if (S.intro) { e.stopPropagation(); endIntro(); return; }
    if (S.run) { e.stopPropagation(); stop(); renderRound(); return; }
    const v0 = round.view();
    if (isWind() && lockedAt(v0, i)) {   // the wind left it: a touch lets it be heard (or puts down what is in the hand); nothing else
      e.stopPropagation();
      if (S.hand) { S.hand = null; renderRound(); return; }
      if (held) return;
      sound(v0.slots[i].items[0].kind); return;
    }
    if (held) return;
    e.stopPropagation();
    const v = v0, here = v.slots[i].items[0] || null;
    if (!S.hand) { if (!here) return; S.hand = { i, id: here.id, kind: here.kind }; sound(here.kind); renderRound(); return; }
    const h = S.hand; S.hand = null;
    if (h.i === i) { renderRound(); return; }
    let r;
    if (here) { round.tap(here.id); r = round.place(h.id, 'song-' + (i + 1)); const back = round.place(here.id, 'song-' + (h.i + 1)); r = back.action === 'full' ? r : back; }
    else r = round.place(h.id, 'song-' + (i + 1));
    afterMove(r);
  }

  // an instrument touched in the box: it sounds, and from now on its card and its cells wear the wave of that sound
  function sound(kind) {
    if (S.run) { stop(); }
    if (LE.sfx && LE.sfx.play) LE.sfx.play(SFX[kind]);
    if (!S.tried[kind]) { S.tried[kind] = G.levelOf(kind); setTimeout(() => { if (round && lvl && lvl.song) renderRound(); }, 0); }
  }

  const levelWords = (k) => ({ ids: [lvl.levelId + '.react.' + k], pose: k === 'ok' ? 'happy' : 'wonder' });

  // the play button: the six cells one after the other. No cell is skipped (an empty one is silent for its turn and blinks).
  function play_() {
    if (!round || !lvl || !lvl.song) return;
    const v = round.view(), song = songOf(v), sig = sigOf(song), q = isWind() ? null : lvl.song;
    if (!song.some(Boolean)) return early();
    stop();
    S.res = null; round.openGate(false);   // (a new play: what the last one showed goes)
    const kinds = song.map((k) => k);
    const rep_ = isWind() ? LE.windGen.report(lvl.wind, song) : null;   // level 4: right cells, and the cells that clash with a neighbour
    const ok = rep_ ? rep_.cells.map((x) => x === true) : G.cellsOk(q.wants, song.map((k) => k || ''));   // an asking cell with nothing in it is not right; a free one is
    const cellsRes = rep_ ? rep_.cells : q.wants.map((w, i) => (!w ? (song[i] ? true : null) : !!song[i] && G.fits(w, song[i])));
    const finish = () => {
      if (S.rnd !== round) return;
      S.run = null; S.cur = -1;
      const full = song.every(Boolean), right = full && ok.every(Boolean);
      S.res = { sig, cells: cellsRes, done: right, clash: rep_ ? rep_.clash : {} };
      round.openGate(right);
      renderRound();
      const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
      if (!sty || !LE.scene || !LE.scene.active() || !full) return;
      const tail = right ? (LE.storyUi.finishLines(sty) || []) : LE.storyUi.hintLines(sty, lvl, null);
      LE.scene.say([levelWords(right ? 'ok' : 'off')].concat(tail), () => { if (LE.coach) LE.coach.rest(); }, true);
    };
    const run = LE.sfx && LE.sfx.playSong ? LE.sfx.playSong(kinds.map((k) => (k ? SFX[k] : null)), { step: STEP, onCell: lightCell, onEnd: finish }) : null;
    if (!run) { setTimeout(finish, STEP * 6 * 1000); }
    S.run = run || { stop() { /* nothing to stop */ } };
    renderRound();   // the button turns into "stop"
  }

  // the cell whose turn it is: lit, its instrument jumps; a cell that asks for what it did not get shakes (the picture does the telling: sound or no sound)
  function lightCell(i) {
    S.cur = i;
    document.querySelectorAll('.sng-cell').forEach((c) => { c.classList.remove('lit', 'beat', 'miss'); });
    const c = document.querySelector('.sng-cell[data-i="' + i + '"]');
    if (!c) return;
    c.classList.add('lit', 'beat');
    const w = wantOf(i), v = round.view(), k = songOf(v)[i], res = S.res && S.res.cells ? S.res : null;
    if (S.intro) { /* (the opening only plays: nothing in it is a mistake) */ }
    else if (isWind()) {
      // an empty cell with the wrong instrument shakes, and so does the neighbour it clashes with (orange only on the empty cell)
      const clash = (res && res.clash) || {}, theirs = Object.keys(clash).some((a) => clash[a] === i);
      if ((res && res.cells[i] === false) || (isWind() && !lockedAt(v, i) && w && !(k && G.fits(w, k))) || theirs) c.classList.add('miss');
    } else if (w && !(k && G.fits(w, k))) c.classList.add('miss');
  }

  // the play button touched with nothing in the cells: 波波 says again how to play (the level's own pointer sentences; nothing new is said)
  function early() {
    const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
    if (!sty || !LE.scene || !LE.scene.active()) return;
    LE.scene.say([{ ids: LE.storyUi.pointOf(sty), pose: 'talk' }], () => { if (LE.coach) LE.coach.rest(); }, true);
  }

  // the level is won: the song of the cells is saved (the `song` field of the save) and played once more while 波波 says the last sentence
  function afterWin(state, store) {
    if (isWind()) return state;   // level 4 keeps the child's own song as it is
    const v = round && round.view ? round.view() : null;
    if (!v || !LE.song) return state;
    const song = songOf(v), r = LE.song.saveSong(store, state, song);
    // 波波 says "we will sing this one": the child's song is played once more (no lights; the beat is the audio clock's)
    if (LE.sfx && LE.sfx.playSong) setTimeout(() => { LE.sfx.playSong(song.map((k) => (k ? SFX[k] : null)), { step: STEP }); }, 1500);
    return r.state;
  }

  LE.songStage = { draw, afterChoices, play: play_, stop, afterWin, startIntro, endIntro, waiting, state: () => S };
})();
