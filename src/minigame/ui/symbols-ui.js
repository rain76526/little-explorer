/* UI: the zhuyin book and the English letters book (symbol practice) in the games room: one file, two books (build(cfg) below), each with its own content, recordings, progress name and sentences. Screens, no reading needed: the groups, the three ways to play a group, a round, the end.
   Rules are in symbols/engine.js, the symbols and words in symbols/content-zhuyin.js, the recordings in symbols/audio.js, what is remembered in
   symbols/progress.js, what 奶油 says in content/voice-lines-zhuyin.js. This file draws and listens; it never writes the main save, coins, stars or gems.
   Nothing is counted against the child: no score, no clock, nothing is taken away. The sound of a symbol and of its word are only ever Ryder's recordings.
   LE.minigame.symbolsUI.open(ctx)   ctx = { back() }   (the story house's list is where it is opened from); LE.minigame.lettersUI is the same for the letters
   LE.minigame.symbolsUI.hasGroups()  true when at least one group has all its recordings (the entry shows only then) */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  LE.minigame = LE.minigame || {};
  const S = LE.minigame.symbols, A = LE.minigame.symbolAudio, PR = LE.minigame.symbolProgress;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const prng = LE.minigame.prng;
  const MAT_GAP = 8, NAV = 56;
  // what makes one book different from the other: its content, the name of its recordings and progress, its words and its sentences
  function build(cfg) {
  const Z = cfg.content, NAME = cfg.name, engine = S.create(Z), KIND_LABEL = cfg.kindLabel, V = cfg.voice, KIND_VOICE = { sound: V.sound, picture: V.picture, pairs: V.pairs };
  const txt = (id, face) => cfg.text(engine.symbol(id), face), both = (id) => cfg.both(engine.symbol(id));
  let rounds = 0, ctx = null, store = null, view = 'list', grp = 0, kind = 'sound', rnd = null, qi = 0, qst = null, board = null, locked = false, timers = [], failed = new Set(), rightN = 0, sizeKey = '', toldMismatch = false;

  // a picture exists when the art list knows it (the "which picture" round is only offered then: no stand-in card with a word on it)
  const hasArt = (id) => !!(LE.art && LE.art.files && LE.art.files[id]);
  const progress = () => store || (store = PR.create((() => { try { return window.localStorage; } catch (e) { return null; } })()));
  const seed = () => (typeof window.__zySeed === 'number' ? window.__zySeed : (Date.now() ^ Math.imul(++rounds, 2654435761)) >>> 0);
  const flipMs = () => Math.max(S.FLIP_BACK_MS, typeof window.__zyFlipMs === 'number' ? window.__zyFlipMs : 0);   // (never shorter than 1.2 s: a check may only make it longer)
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || (typeof motion !== 'undefined' && motion.motionOn && !motion.motionOn()); } catch (e) { return false; } };
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; if (LE.hintHand) LE.hintHand.stop(); };

  // ---- what can be offered ----
  const files = (g) => engine.groupIds(g).reduce((a, id) => a.concat(engine.files(id)), []);
  const groups = () => engine.availableGroups(A.has(NAME)).filter((g) => !failed.has(g));
  const hasGroups = () => groups().length > 0;
  const symOf = (id) => engine.symbol(id);
  const rec = (id) => engine.files(id)[0];
  const recWord = (id) => engine.files(id)[1];

  // ---- room (the leather mat of the games house, as the puzzle uses it) ----
  function room() {
    const st = $('scene-stage'), cs = getComputedStyle(st), rc = st.getBoundingClientRect();
    let box = { l: rc.left + parseFloat(cs.paddingLeft), t: rc.top + parseFloat(cs.paddingTop), r: rc.right - parseFloat(cs.paddingRight), b: rc.bottom - parseFloat(cs.paddingBottom) };
    const pm = LE.minigame.puzzleUI && LE.minigame.puzzleUI._mat;
    if (pm) { const m = pm(); box = { l: Math.max(box.l, m.l + MAT_GAP), t: Math.max(box.t, m.t + MAT_GAP), r: Math.min(box.r, m.r - MAT_GAP), b: Math.min(box.b, m.b - MAT_GAP) }; }
    return { w: Math.max(0, Math.floor(box.r - box.l)), h: Math.max(0, Math.floor(box.b - box.t)), left: Math.round(box.l), top: Math.round(box.t) };
  }
  const isRow = (r) => r.w > r.h * 1.5;
  function mount() {
    const root = $('choices'); root.textContent = '';
    const r = room(), row = isRow(r), out = row && r.left >= NAV + 14;
    const z = el('div', 'pz zy zy-v-' + view + (cfg.cls ? ' ' + cfg.cls : '') + (row ? ' row' : '') + (row && out ? ' out' : '')); z.id = 'zy';
    z.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
    root.append(z); sizeKey = r.w + 'x' + r.h + 'k' + bk(); return z;
  }
  function navRow(onBack) {
    const row = el('div', 'pz-nav');
    const b = el('button', 'pz-back', '<img class="art" src="assets/art/icons/icon.ui-back.webp" alt="" draggable="false">');
    b.type = 'button'; b.id = 'zyback'; b.setAttribute('aria-label', '返回'); b.onclick = () => { clearTimers(); A.stop(); onBack(); };
    row.append(b); return row;
  }
  // the box the screen's own things stand in (under the way back, or right of it in a wide short window)
  function body() { const z = $('zy'), r = room(), row = isRow(r), out = row && r.left >= NAV + 14; return { w: Math.max(0, r.w - (row && !out ? NAV + 8 : 0)), h: Math.max(0, r.h - (row ? 0 : NAV + 6)), row: row }; }

  // ---- what 奶油 says (always before a recording, never over it) ----
  function say(ids, then) {
    const list = [].concat(ids);
    if (LE.scene && LE.scene.active && LE.scene.active() && LE.scene.sayIds) { let called = false; const go = () => { if (!called) { called = true; if (then) then(); } }; LE.scene.sayIds(list, go); later(go, 6000); }
    else if (then) then();
  }
  function play(ids, then) { A.play(NAME, ids, then); }

  // ---- opening and leaving ----
  function open(c) {
    ctx = c; failed = new Set(); toldMismatch = false; document.body.classList.add('pz-on', 'zy-on');
    window.removeEventListener('resize', onResize); window.addEventListener('resize', onResize);
    show('list');
  }
  function leave() { clearTimers(); A.stop(); document.body.classList.remove('pz-on', 'zy-on', 'pz-done'); window.removeEventListener('resize', onResize); }
  function show(v, opts) {
    clearTimers(); A.stop(); view = v; locked = false; document.body.classList.remove('pz-done');
    clear(cfg.title, '', [v === 'list' ? V.pick : v === 'group' ? V.group : KIND_VOICE[kind]]);
    if (LE.coach) LE.coach.calm();
    if (LE.scene) { if (LE.scene.active() && LE.scene.area() !== 'games') LE.scene.leave(); LE.scene.ensure('games', null); }   // (the book stands in the games room, the entry in the story house: one scene at a time)
    document.body.classList.add('pz-on', 'zy-on');
    if (v === 'list') renderList(); else if (v === 'group') renderGroup(); else if (v === 'done') renderDone(); else renderPlay(opts);
    if (opts && opts.silent) return;
    if (v === 'list') say(V.pick); else if (v === 'group') say(V.group);
    else if (v === 'play') { const k = kind; say(KIND_VOICE[k], () => startQuestionSound()); }   // (every time a round is entered: the dialog shows its sentence and it is said)
  }
  function bk() { return document.body.classList.contains('wide-ui') ? 1.8 : 1; }   // a big window (wide-layout.js): the pictures may be bigger
  function onResize() { if (!$('zy')) { leave(); return; } const r = room(); if (r.w + 'x' + r.h + 'k' + bk() === sizeKey) return; if (view === 'play' || view === 'done') { relayout(); return; } show(view, { silent: true }); }

  // ---- list of groups ----
  function best(n, w, h, gap, minSide, maxSide) {
    let pick = { cols: 1, side: 0 };
    for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), s = Math.min((w - gap * (c - 1)) / c, (h - gap * (rows - 1)) / rows); if (s > pick.side) pick = { cols: c, side: s }; }
    return { cols: pick.cols, side: Math.max(minSide, Math.min(maxSide * bk(), Math.floor(pick.side))) };
  }
  function dot(done) { return '<i class="zy-dot' + (done ? ' on' : '') + '" aria-hidden="true"></i>'; }
  function offered(g) { return engine.kindsOf(g, hasArt); }
  const groupDone = (g) => progress().groupDone(NAME, g, offered(g));
  function renderList() {
    const z = mount(), b = body(), gs = groups(); z.append(navRow(() => { leave(); if (LE.scene && LE.scene.active() && LE.scene.area() === 'games') LE.scene.leave(); ctx.back(); }));
    const grid = el('div', 'zy-grid'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', cfg.groupsLabel);
    const f = best(gs.length, b.w, b.h - 8, 10, 64, 140);
    grid.style.cssText = '--cols:' + f.cols + ';--side:' + f.side + 'px';
    gs.forEach((g) => {
      const t = el('button', 'zy-tile', '<span class="zy-glyphs">' + engine.groupIds(g).map((id) => txt(id)).join('') + '</span>' + dot(groupDone(g)));
      t.type = 'button'; t.dataset.group = String(g); t.setAttribute('aria-label', '第 ' + (g + 1) + ' 組：' + engine.groupIds(g).map((id) => txt(id)).join(' ') + (groupDone(g) ? '，做完了' : ''));
      t.onclick = () => { grp = g; show('group'); };
      grid.append(t);
    });
    z.append(grid);
  }

  // ---- the ways to play one group ----
  function kindIcon(k) {
    if (k === 'sound') return '<img class="art" src="assets/art/icons/icon.ui-speaker.webp" alt="" draggable="false">';
    if (k === 'picture') return '<span class="zy-kglyph">' + txt(engine.groupIds(grp)[0]) + '</span><span class="zy-kpic">' + pictureMark() + '</span>';
    const g0 = engine.groupIds(grp)[0]; return '<span class="zy-kpair"><b>' + txt(g0, 'upper') + '</b><b>' + txt(g0, 'lower') + '</b></span>';
  }
  const pictureMark = () => { const f = (LE.art && LE.art.files) || {}; return f['card.fruit.apple'] ? '<img class="art" src="' + f['card.fruit.apple'].file + '" alt="" draggable="false">' : '▢'; };
  function renderGroup() {
    const z = mount(), b = body(), ks = offered(grp); z.append(navRow(() => show('list')));
    const wrap = el('div', 'zy-group');
    wrap.append(el('div', 'zy-title', engine.groupIds(grp).map((id) => txt(id)).join('')));
    const rowBox = el('div', 'zy-rounds'); rowBox.setAttribute('role', 'group'); rowBox.setAttribute('aria-label', '玩法');
    const side = Math.max(84, Math.min(150 * bk(), Math.floor(Math.min((b.w - 20) / ks.length, b.h - 90))));
    rowBox.style.setProperty('--side', side + 'px');
    ks.forEach((k) => {
      const done = progress().kindsDone(NAME, grp).indexOf(k) >= 0;
      const btn = el('button', 'zy-round', kindIcon(k) + dot(done)); btn.type = 'button'; btn.dataset.kind = k; btn.setAttribute('aria-label', KIND_LABEL[k] + (done ? '，做完了' : ''));
      btn.onclick = () => startRound(grp, k);
      rowBox.append(btn);
    });
    wrap.append(rowBox); z.append(wrap);
  }

  // ---- a round ----
  function startRound(g, k) {
    if (locked) return; locked = true; grp = g; kind = k;
    A.ready(NAME, files(g), (ok) => {
      locked = false;
      if (!ok) { failed.add(g); show('list', { silent: true }); return; }   // a recording that cannot be loaded: the group is not offered this visit, nothing else stands in for it
      rnd = engine.round(g, k, prng.create(seed()), hasArt); qi = 0; rightN = 0; board = k === 'pairs' ? engine.board(rnd) : null; qst = null;
      show('play');
    });
  }
  function chosenCard(id, cls) { return '<span class="zy-glyph">' + txt(id) + '</span>'; }
  const pictureHtml = (id) => (hasArt(symOf(id).art) ? LE.glyphs.html('', symOf(id).art) : '');   // (no picture yet: nothing, never a card with the word written on it)
  function dots() { const n = rnd.questions ? rnd.questions.length : 0; let h = ''; for (let i = 0; i < n; i++) h += '<i class="' + (i < qi ? 'on' : i === qi ? 'now' : '') + '"></i>'; return '<div class="zy-prog" aria-hidden="true">' + h + '</div>'; }

  function renderPlay(opts) {
    const z = mount(); z.append(navRow(() => show('group')));
    const wrap = el('div', 'zy-play zy-k-' + kind); z.append(wrap);
    if (kind === 'pairs') return renderBoard(wrap);
    const q = rnd.questions[qi]; qst = engine.question(q); locked = false;
    wrap.insertAdjacentHTML('beforeend', dots());
    const head = el('div', 'zy-head'); wrap.append(head);
    if (kind === 'sound') {
      const sp = el('button', 'zy-speak', '<img class="art" src="assets/art/icons/icon.ui-speaker.webp" alt="" draggable="false">'); sp.type = 'button'; sp.id = 'zyspeak'; sp.setAttribute('aria-label', '再聽一次');
      sp.onclick = () => play([rec(q.answer)]); head.append(sp);
    } else {
      const pr = el('button', 'zy-prompt', '<span class="zy-glyph">' + txt(q.answer) + '</span>'); pr.type = 'button'; pr.id = 'zyprompt'; pr.setAttribute('aria-label', '再聽一次');
      pr.onclick = () => play([rec(q.answer)]); head.append(pr);
    }
    const row = el('div', 'zy-choices'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', '選一個');
    q.choices.forEach((id) => {
      const c = el('button', 'zy-choice', kind === 'sound' ? chosenCard(id) : '<span class="zy-pic">' + pictureHtml(id) + '</span>');
      c.type = 'button'; c.dataset.symbol = id; c.setAttribute('aria-label', kind === 'sound' ? txt(id) : symOf(id).word);
      c.onclick = () => choose(id, c);
      row.append(c);
    });
    wrap.append(row); relayout();
  }
  function startQuestionSound() { if (view !== 'play' || kind === 'pairs' || !rnd || !rnd.questions) return; if (!locked) later(() => play([rec(rnd.questions[qi].answer)]), 250); }
  function choose(id, btn) {
    if (locked || !qst) return;
    const q = rnd.questions[qi], r = qst.pick(id);
    if (r.ignored) return;
    if (r.right) return right(q, btn);
    btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
    if (r.action === 'again') say(V.again, () => play([rec(q.answer)]));
    else if (r.action === 'hand') say(V.hand, () => sweep());
    else { if (r.fade) { const c = document.querySelector('.zy-choice[data-symbol="' + r.fade + '"]'); if (c) { c.classList.add('faded'); c.disabled = true; c.setAttribute('aria-disabled', 'true'); } } play([rec(q.answer)]); }
  }
  // the hand touches each choice that is left, one after another: it points at none of them in particular
  function sweep() {
    if (!LE.hintHand || !LE.hintHand.pointAt || !qst) return;
    const els = qst.left().map((id) => document.querySelector('.zy-choice[data-symbol="' + id + '"]')).filter(Boolean); let i = 0;
    const next = () => { if (i >= els.length || view !== 'play') return; LE.hintHand.pointAt(els[i++], () => later(next, 150)); };
    next();
  }
  function right(q, btn) {
    locked = true; clearTimers(); btn.classList.add('right'); rightN++;
    const s = symOf(q.answer), wrap = document.querySelector('.zy-play'), head = document.querySelector('.zy-head');
    if (head) head.innerHTML = '<span class="zy-reveal"><span class="zy-glyph">' + txt(q.answer) + '</span>' + (hasArt(s.art) ? '<span class="zy-pic">' + pictureHtml(q.answer) + '</span>' : '') + '</span>';
    if (wrap) wrap.classList.add('revealed');
    const line = V.right.length ? V.right[(rightN - 1) % V.right.length] : null;
    const after = () => play([rec(q.answer), recWord(q.answer)], () => later(nextQuestion, 500));
    if (line && rightN % 2 === 1) say(line, after); else after();   // (a cheer every other time: the recordings are the reward)
  }
  function nextQuestion() {
    if (view !== 'play') return;
    qi++; if (qi >= rnd.questions.length) { finishRound(); return; }
    renderPlay(); startQuestionSound();
  }

  // ---- the pair cards ----
  function renderBoard(wrap) {
    const grid = el('div', 'zy-board'); grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', '六張卡');
    board.cards().forEach((c) => {
      const b = el('button', 'zy-card' + (board.isMatched(c.uid) ? ' matched open' : ''), '<span class="zy-back" aria-hidden="true"></span><span class="zy-glyph">' + txt(c.symbol, c.face) + '</span>'); if (c.face) b.dataset.face = c.face;
      b.type = 'button'; b.dataset.uid = String(c.uid); b.dataset.symbol = c.symbol; b.setAttribute('aria-label', '一張卡');
      b.onclick = () => flip(c.uid, b);
      grid.append(b);
    });
    wrap.append(grid); locked = false; relayout();
  }
  function flip(uid, btn) {
    if (view !== 'play' || kind !== 'pairs') return;
    const r = board.flip(uid); if (!r.ok) return;
    btn.classList.add('open'); btn.setAttribute('aria-label', txt(r.symbol, btn.dataset.face));
    if (!r.second) { play([rec(r.symbol)]); return; }
    const cards = r.uids.map((u) => document.querySelector('.zy-card[data-uid="' + u + '"]'));
    if (r.match) {
      cards.forEach((c) => c.classList.add('matched'));
      play([rec(r.symbol), recWord(r.symbol)], () => { if (r.done) later(finishRound, 400); });
    } else {
      play([rec(r.symbol)]);
      later(() => { cards.forEach((c) => { c.classList.remove('open'); c.setAttribute('aria-label', '一張卡'); }); board.turnBack(); }, flipMs());
      if (!toldMismatch) { toldMismatch = true; later(() => say(V.mismatch), 600); }
    }
  }

  // ---- the end of a round ----
  function finishRound() {
    if (view !== 'play') return;
    progress().mark(NAME, grp, kind);
    try { if (LE.sfx && LE.sfx.play) LE.sfx.play('sfx.feedback.success'); } catch (e) { /* a sound that cannot play */ }
    if (LE.scene) LE.scene.pose('happy');
    show('done', { silent: true });
    say(groupDone(grp) ? V.groupDone : V.roundDone);
  }
  function endButton(id, label, cls, icon, fn) {
    const b = el('button', 'iconbtn story-pic ' + cls, '<span class="ib" aria-hidden="true"><img class="art" src="assets/art/icons/' + icon + '.webp" alt="" draggable="false"></span>');
    b.type = 'button'; b.id = id; b.setAttribute('aria-label', label);
    b.onclick = () => { try { if (window.LE && LE.scene && LE.scene.hush) LE.scene.hush(); } catch (e) { /* nothing to cut */ } fn(); };   // a press cuts the voice of the win at once
    return b;
  }
  function renderDone() {
    const z = mount(); z.append(navRow(() => show('group')));
    document.body.classList.add('pz-done');
    const wrap = el('div', 'zy-play zy-doneview'), learned = el('div', 'zy-learned'); learned.setAttribute('role', 'group'); learned.setAttribute('aria-label', cfg.learnedLabel);
    engine.groupIds(grp).forEach((id) => {
      const c = el('button', 'zy-lcard', '<span class="zy-glyph">' + both(id) + '</span>'); c.type = 'button'; c.dataset.symbol = id; c.setAttribute('aria-label', both(id));
      c.onclick = () => play([rec(id), recWord(id)]); learned.append(c);
    });
    wrap.append(learned, el('div', 'zy-donemark', dot(true)));
    const ks = offered(grp), at = ks.indexOf(kind), nextKind = ks[at + 1] || null;
    const end = el('div', 'pz-end zy-end');
    end.append(
      endButton('zyagain', '再玩一次', 'ib-retry ib-again', 'icon.story-again', () => startRound(grp, kind)),
      endButton('zynext', '往前走', 'ib-next ib-forward hop', 'icon.go-next', () => { if (nextKind) startRound(grp, nextKind); else show('list'); }));
    z.append(wrap, end); relayout();
  }
  // sizes that depend on the room: set again when the window changes
  function relayout() {
    const z = $('zy'); if (!z) return; const b = body(), gap = 10;
    if (view === 'play' && kind === 'pairs') {
      const tall = b.h >= b.w, cols = tall ? 2 : 3, rows = tall ? 3 : 2;
      const s = Math.max(64, Math.min(150 * bk(), Math.floor(Math.min((b.w - gap * (cols - 1)) / cols, (b.h - gap * (rows - 1)) / rows))));
      z.style.setProperty('--cols', cols); z.style.setProperty('--side', s + 'px');
    } else if (view === 'play') {
      const ph = Math.min(110 * bk(), Math.floor(b.h * 0.3)), s = Math.max(72, Math.min(150 * bk(), Math.floor(Math.min((b.w - gap * 2) / 3, b.h * 0.42))));
      z.style.setProperty('--ph', Math.max(64, ph) + 'px'); z.style.setProperty('--side', s + 'px');
    } else if (view === 'done') {
      const n = engine.groupIds(grp).length, aw = b.w - (b.row ? 128 : 0), ah = b.h - (b.row ? 0 : 118);
      const s2 = Math.max(60, Math.min(140 * bk(), Math.floor(Math.min((aw - gap * (n - 1)) / n, ah * 0.7))));
      z.style.setProperty('--side', s2 + 'px');
    }
    sizeKey = z.style.width + 'x' + z.style.height;
  }

  return { open: open, leave: leave, hasGroups: hasGroups, groups: groups, _state: () => ({ view: view, group: grp, kind: kind, q: qi, answer: (rnd && rnd.questions && rnd.questions[qi]) ? rnd.questions[qi].answer : null, locked: locked, count: rnd && rnd.questions ? rnd.questions.length : 0, failed: Array.from(failed) }), _room: room };
  }

  // ---- the two books ----
  LE.minigame.symbolsUI = build({
    content: LE.minigame.zhuyin, name: 'zhuyin', title: '注音小書', groupsLabel: '注音的組', learnedLabel: '這一組的注音',
    kindLabel: { sound: '聽音找符號', picture: '看符號找圖', pairs: '找一樣的' },
    voice: { pick: 'zhuyin.pick', group: 'zhuyin.group', sound: 'zhuyin.sound', picture: 'zhuyin.picture', pairs: 'zhuyin.pairs', again: 'zhuyin.again', hand: 'zhuyin.hand',
      mismatch: 'zhuyin.mismatch', roundDone: 'zhuyin.round-done', groupDone: 'zhuyin.group-done', right: ['zhuyin.right.1', 'zhuyin.right.2', 'zhuyin.right.3'] },
    text: (sym) => sym.glyph, both: (sym) => sym.glyph
  });
  // the letters: capitals in the questions, a capital with its small letter on the pair cards and the cards of the end
  if (LE.minigame.english) LE.minigame.lettersUI = build({
    content: LE.minigame.english, name: 'english', title: '字母小書', groupsLabel: '字母的組', learnedLabel: '這一組的字母', cls: 'zy-en',
    kindLabel: { sound: '聽音找字母', picture: '看字母找圖', pairs: '大寫小寫配一配' },
    voice: { pick: 'english.pick', group: 'zhuyin.group', sound: 'english.sound', picture: 'english.picture', pairs: 'english.pairs', again: 'zhuyin.again', hand: 'zhuyin.hand',
      mismatch: 'zhuyin.mismatch', roundDone: 'zhuyin.round-done', groupDone: 'english.group-done', right: ['zhuyin.right.1', 'zhuyin.right.2', 'zhuyin.right.3'] },
    text: (sym, face) => (face === 'lower' ? sym.lower : sym.glyph), both: (sym) => sym.glyph + sym.lower
  });
})();
