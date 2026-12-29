/* UI: the puzzle in the games house. Three screens inside the games scene, no words: pick a picture (the ones of the finished chapters in colour, the
   others grey with a lock, a dot for each piece count already done), pick how many pieces (4, 6, 9, 12: the picture itself cut in that many), play.
   Playing: the board (a faint picture and the cells) and the tray (the same grid, the pieces shuffled in it); drag a piece to a cell, or touch a piece and
   then a cell. The right cell takes the piece; any other cell sends it gliding back. Nothing is counted against the child: no score, no clock, no sound
   for a miss. After two misses of one piece its cell glows. A hand shows how once per visit and again after 10 s without a touch; after 10 s more
   the cell of a piece glows softly.
   Rules are in puzzle/model.js, the grids in puzzle/layout.js, the pictures in puzzle/catalog.js, the piece look in puzzle/shape.js, what is remembered in
   puzzle/progress.js. This file only draws and listens. It reads the chapters (read only) and never writes the main save.
   LE.minigame.puzzleUI.open(ctx)   ctx = { clear(title, prompt, ids), say(ids), back() (to the zone), toMap() } */
(function () {
  'use strict';
  const LE = window.LE = window.LE || {};
  LE.minigame = LE.minigame || {};
  const C = LE.minigame.puzzleCatalog, M = LE.minigame.puzzle, L = LE.minigame.puzzleLayout, SH = LE.minigame.puzzleShape, PR = LE.minigame.puzzleProgress;
  const $ = (id) => document.getElementById(id);
  // the sentences are the editor's: these ids stay silent until the lines exist (nothing here waits for them)
  const VOICE = { pick: 'minigame.puzzle.pick', locked: 'minigame.puzzle.locked', count: 'minigame.puzzle.count', play: 'minigame.puzzle.play', done: 'minigame.puzzle.done' };
  const TRAY_OUT = 6;
  const DRAG_AT = 8, SLIDE_MS = 260;
  const idleMs = () => (typeof window.__pzIdle === 'number' ? window.__pzIdle : 10000);   // (a check that plays fast sets it high so the hand does not walk over its clicks)
  let games = 0, ctx = null, store = null, view = 'pick', picId = null, countN = null, game = null, selected = null, drag = null, timers = [], sizeKey = '', locked = false, fieldBox = null, shownDemo = false, wide = false;

  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || (typeof motion !== 'undefined' && motion.motionOn && !motion.motionOn()); } catch (e) { return false; } };
  const progress = () => store || (store = PR.create((() => { try { return window.localStorage; } catch (e) { return null; } })()));
  const flow = () => LE.storyFlow, stories = () => LE.stories;

  // ---- what is open (read only, asked of the story flow: the chapter's own four main-story levels are won) ----
  function entryOf(chapterId) { return stories().mainline().filter((e) => e.chapterId === chapterId)[0] || null; }
  function isReleased(chapterId) { const e = entryOf(chapterId); return !!e && flow().released(e); }
  function isDone(chapterId) { return flow().chapterDone(typeof state !== 'undefined' ? state : null, chapterId); }
  function pictures() { return C.list(isReleased, isDone); }
  function openPictures() { return pictures().filter((p) => p.open).map((p) => p.id); }

  // ---- room ----
  // The leather mat of the games house (scene.games-room): where its stitched inside lies in each picture, as fractions of the picture. The pictures cover the
  // window from the middle, so the mat moves with the window; everything of the puzzle sits inside it, centred (a window too small for 44 px pieces on the mat
  // uses the whole stage instead: `wide`).
  const MAT_GAP = 8;
  const matBox = (W, H) => L.matBox(W, H);
  function bigK() { return document.body.classList.contains('wide-ui') ? 2 : 1; }   // a big window (wide-layout.js): the pictures may be twice as big
  function room(wideRoom) {
    const inScene = !!($('scene-stage') && LE.scene && LE.scene.active());
    const st = inScene ? $('scene-stage') : $('panel');
    const cs = getComputedStyle(st), rc = st.getBoundingClientRect();
    let box = { l: rc.left + parseFloat(cs.paddingLeft), t: rc.top + parseFloat(cs.paddingTop), r: rc.right - parseFloat(cs.paddingRight), b: rc.bottom - parseFloat(cs.paddingBottom) };
    if (inScene && !wideRoom) {
      const m = matBox(window.innerWidth, window.innerHeight);
      box = { l: Math.max(box.l, m.l + MAT_GAP), t: Math.max(box.t, m.t + MAT_GAP), r: Math.min(box.r, m.r - MAT_GAP), b: Math.min(box.b, m.b - MAT_GAP) };
    }
    if (inScene) {   // the three buttons of Butter's box lie over the lower right corner of the middle: nothing the child touches may lie under them
      const tops = [...document.querySelectorAll('.dlg-ctl button')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && e.offsetWidth > 0).map((e) => e.getBoundingClientRect().top);
      if (tops.length) box.b = Math.min(box.b, Math.min.apply(null, tops) - 4);
    }
    return { w: Math.max(0, Math.floor(box.r - box.l)), h: Math.max(0, Math.floor(box.b - box.t)), left: Math.round(box.l), top: Math.round(box.t), scene: inScene };
  }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; if (LE.hintHand) LE.hintHand.stop(); }
  function mount() {
    const root = $('choices'); root.textContent = '';
    const u = usable(), r = room(wide), pz = el('div', 'pz pz-v-' + view + (u.row ? ' row' : '') + (u.row && u.out ? ' out' : '')); pz.id = 'pz'; pz.dataset.fit = wide ? 'stage' : 'mat';
    if (r.scene) pz.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.w + 'px;height:' + r.h + 'px';
    root.append(pz); return pz;
  }
  function navRow(onBack, withEye) {
    const row = el('div', 'pz-nav');
    const b = el('button', 'pz-back', '<img class="art" src="assets/art/icons/icon.ui-back.webp" alt="" draggable="false">');
    b.type = 'button'; b.id = 'pzback'; b.setAttribute('aria-label', '返回'); b.onclick = onBack;
    row.append(b);
    if (withEye) row.append(eyeButton());
    return row;
  }
  // The eye: hold it to see the finished picture, let go and it is gone (it never stays on). A finger, the mouse or the space / enter key; a lost pointer,
  // a lost focus or another tab also lets go.
  function peek(on) { const f = $('pzfield'); if (f) f.classList.toggle('peeking', !!on); }
  function eyeButton() {
    const b = el('button', 'pz-btn pz-eye', '<span class="ib" aria-hidden="true">' + LE.glyphs.html('svg:look-eye') + '</span>');
    b.type = 'button'; b.id = 'pzeye'; b.setAttribute('aria-label', '看完成的圖');
    const off = () => peek(false);
    b.addEventListener('pointerdown', (ev) => { if (ev.button > 0) return; ev.preventDefault(); try { b.setPointerCapture(ev.pointerId); } catch (e) { /* works without */ } peek(true); anyTouch(); });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach((t) => b.addEventListener(t, off));
    b.addEventListener('keydown', (ev) => { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) { ev.preventDefault(); peek(true); anyTouch(); } });
    b.addEventListener('keyup', (ev) => { if (ev.key === ' ' || ev.key === 'Enter') off(); });
    b.addEventListener('contextmenu', (ev) => ev.preventDefault());
    return b;
  }
  // the back and eye buttons: 52 px, and 72 px from 1200 px wide on (a big window, a bigger hand), with 4 px of air
  const navPx = () => (window.innerWidth >= 1200 ? 72 : 52) + 4;
  // a wide short window puts the way back (and, at the end, the two buttons) in a column at the left, so the pictures get the whole height
  function usable(wideRoom) {
    if (wideRoom === undefined) wideRoom = wide;
    const r = room(wideRoom), row = r.w > r.h * 1.5, out = row && r.scene && !wideRoom && r.left >= navPx() + 14;   // `out`: the column stands on the wall at the left of the mat
    return row ? { w: Math.max(0, r.w - (out ? 0 : navPx() + 8)), h: r.h, row: true, out: out } : { w: r.w, h: Math.max(0, r.h - navPx() - 6), row: false, out: false };
  }
  // (the two buttons at the end take a column at the right of the picture, or a row under it)
  const END_W = 124, END_H = 104;

  // ---- screens ----
  function open(c) {
    if (!(window.CSS && CSS.supports && CSS.supports('clip-path', 'path("M0 0")'))) SH.use('cloth');   // (a browser that cannot cut by a path keeps the cloth patches)
    wide = false; ctx = c; view = 'pick'; picId = null; countN = null; game = null; selected = null; locked = false; shownDemo = false;
    document.body.classList.add('pz-on');
    show('pick');
  }
  // any touch anywhere starts the waiting again (the hand itself goes away at a touch)
  function onHidden() { if (document.hidden) peek(false); }
  function anyTouch() { if (view !== 'play' || !game || M.isDone(game) || locked) return; clearTimers(); timers.push(setTimeout(demo, idleMs())); }
  function leave() { document.removeEventListener('visibilitychange', onHidden); document.body.classList.remove('pz-done'); document.removeEventListener('pointerdown', anyTouch, true); clearTimers(); document.body.classList.remove('pz-on'); window.removeEventListener('resize', onResize); }
  function show(v) {
    clearTimers(); view = v; selected = null; drag = null; wide = false; document.body.classList.remove('pz-done');
    ctx.clear('拼圖', '', [VOICE[v === 'pick' ? 'pick' : v === 'count' ? 'count' : 'play']]);
    if (v !== 'play' && LE.coach) LE.coach.calm();   // choosing a picture or a piece count: said once, no reminder (the board keeps the hand and the glow)
    document.body.classList.add('pz-on');
    if (LE.scene) LE.scene.ensure('games', null);
    window.removeEventListener('resize', onResize); window.addEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onHidden); document.addEventListener('visibilitychange', onHidden);
    document.removeEventListener('pointerdown', anyTouch, true); if (v === 'play') document.addEventListener('pointerdown', anyTouch, true);
    if (v === 'pick') renderPick(); else if (v === 'count') renderCount(); else renderPlay(true);
    if (ctx.say) ctx.say([VOICE[v === 'play' ? 'play' : v]]);
  }
  function onResize() { if (!document.getElementById('pz')) { leave(); return; } const k = key(); if (k === sizeKey) return; if (view === 'pick') renderPick(); else if (view === 'count') renderCount(); else if (!drag) renderPlay(false); }
  function key() { const r = room(wide); return r.w + 'x' + r.h; }

  const gender = () => { try { return window.state && window.state.hero ? window.state.hero.gender : (typeof state !== 'undefined' && state.hero ? state.hero.gender : null); } catch (e) { return null; } };
  // the list and the piece counts use the small picture (300 x 225); the big one is fetched when the board opens
  function thumbBg(p, tw, th, big) {
    const cut = L.cut({ boardW: tw, boardH: th, nat: big ? p.nat : 4 / 3, col: 0, row: 0, cellW: tw, cellH: th });
    return 'background-image:url("' + (big ? C.srcFor(p, gender()) : C.thumbFor(p, gender())) + '");background-size:' + cut.size + ';background-position:' + cut.pos + ';';
  }
  function renderPick() {
    const pz = mount(); sizeKey = key();
    pz.append(navRow(() => { leave(); ctx.back(); }));
    const r = usable(), list = pictures();
    const g = L.gridFit(list.length, r.w, r.h, C.ASPECT, 10, 220 * bigK());
    const wrap = el('div', 'pz-thumbs'); wrap.style.cssText = 'grid-template-columns:repeat(' + g.cols + ',' + g.tileW + 'px)';
    list.forEach((e) => {
      const done = progress().doneOf(e.id);
      const b = el('button', 'pz-thumb' + (e.open ? '' : ' locked'));
      b.type = 'button'; b.dataset.pic = e.id; b.dataset.state = e.open ? 'open' : 'locked'; b.setAttribute('aria-label', e.open ? '圖片' : '還沒打開的圖片');
      b.style.cssText = 'width:' + g.tileW + 'px;height:' + g.tileH + 'px';
      b.append(el('span', 'pz-img')); b.firstChild.style.cssText = thumbBg(e.picture, g.tileW, g.tileH);   // (the picture is its own layer: grey when locked, the lock stays in colour)
      if (!e.open) b.append(el('span', 'pz-lock', '<img class="art" src="assets/art/icons/icon.level-lock.webp" alt="" draggable="false">'));
      else {   // one dot for each piece count: an empty white ring = not done yet, a gold one = done
        const dots = el('span', 'pz-dots'); C.COUNTS.forEach((c) => dots.append(el('i', done.indexOf(c.n) >= 0 ? 'on' : '')));
        b.append(dots);
      }
      b.onclick = () => {
        if (!e.open) {   // a locked picture: it shakes a little and Butter says why
          [b, b.querySelector('.pz-lock')].forEach((x) => { x.classList.remove('shake'); void x.offsetWidth; x.classList.add('shake'); });
          if (ctx.say) ctx.say([VOICE.locked]);
          return;
        }
        picId = e.id; show('count');
      };
      wrap.append(b);
    });
    pz.append(wrap);
  }
  // where a count of pieces goes in this window (the mat, the whole stage, or nowhere: see layout.choose)
  function planFor(c) { return L.choose({ cols: c.cols, rows: c.rows, aspect: C.ASPECT, mat: usable(false), stage: usable(true), winW: window.innerWidth }); }
  function offeredCounts() { const l = C.COUNTS.filter((c) => planFor(c).where); return l.length ? l : [C.COUNTS[0]]; }
  function renderCount() {
    const pz = mount(); sizeKey = key();
    pz.append(navRow(() => show('pick')));
    const p = C.picture(picId), r = usable(), done = progress().doneOf(picId), counts = offeredCounts();
    const g = L.gridFit(counts.length, r.w, r.h, C.ASPECT, 12, 230 * bigK());
    const wrap = el('div', 'pz-counts'); wrap.style.cssText = 'grid-template-columns:repeat(' + g.cols + ',' + g.tileW + 'px)';
    counts.forEach((c) => {
      const b = el('button', 'pz-count'); b.type = 'button'; b.dataset.count = String(c.n); b.setAttribute('aria-label', c.n + ' 片');
      b.style.cssText = 'width:' + g.tileW + 'px;height:' + g.tileH + 'px';
      const cw = Math.floor((g.tileW - 4) / c.cols), ch = Math.floor((g.tileH - 4) / c.rows), bw = cw * c.cols, bh = ch * c.rows;
      const mini = el('span', 'pz-mini'); mini.style.cssText = 'width:' + bw + 'px;height:' + bh + 'px;grid-template-columns:repeat(' + c.cols + ',' + cw + 'px)';
      for (let k = 0; k < c.n; k++) {
        const cut = L.cut({ boardW: bw, boardH: bh, nat: 4 / 3, col: k % c.cols, row: Math.floor(k / c.cols), cellW: cw, cellH: ch });
        const piece = el('i'); piece.style.cssText = 'width:' + (cw - 2) + 'px;height:' + (ch - 2) + 'px;margin:1px;background-image:url("' + C.thumbFor(p, gender()) + '");background-size:' + cut.size + ';background-position:' + cut.pos;
        mini.append(piece);
      }
      b.append(mini);
      if (done.indexOf(c.n) >= 0) b.append(el('span', 'pz-done-mark', '<img class="art" src="assets/art/icons/icon.star-full.webp" alt="" draggable="false">'));
      b.onclick = () => { countN = c.n; show('play'); };
      wrap.append(b);
    });
    pz.append(wrap);
  }

  // ---- play ----
  function startGame() { const c = C.count(countN); game = M.start(c.cols, c.rows, LE.minigame.prng.create(typeof window.__pzSeed === 'number' ? window.__pzSeed : (Date.now() + (++games) * 7919))); selected = null; locked = false; }
  function renderPlay(fresh) {
    if (fresh || !game) startGame();
    const c = C.count(countN), p = C.picture(picId);
    const ch = planFor(c); wide = ch.where === 'stage';
    let plan = ch.plan;
    if (!plan) { wide = true; const r = usable(true); plan = L.plan({ w: r.w, h: r.h, cols: c.cols, rows: c.rows, aspect: C.ASPECT }); }   // (a count that is not offered but is open: the best there is)
    const pz = mount(); sizeKey = key();
    pz.append(navRow(() => show('count'), true));
    const field = el('div', 'pz-field'); field.id = 'pzfield';
    field.style.cssText = 'width:' + plan.totalW + 'px;height:' + plan.totalH + 'px';
    field.dataset.mode = plan.mode; field.dataset.min = String(plan.minEdge);
    pz.append(field); fieldBox = plan;
    const tx = plan.mode === 'side' ? plan.boardW + plan.gap : 0, ty = plan.mode === 'side' ? 0 : plan.boardH + plan.gap;
    const geo = 'left:0;top:0;width:' + plan.boardW + 'px;height:' + plan.boardH + 'px;';
    // the board holds no picture: only the outlines of the empty places (an eye shows the picture while it is held)
    const board = el('div', 'pz-board'); board.id = 'pzboard'; board.style.cssText = geo;
    const tray = el('div', 'pz-tray'); tray.id = 'pztray'; tray.style.cssText = 'left:' + (tx - TRAY_OUT) + 'px;top:' + (ty - TRAY_OUT) + 'px;width:' + (plan.boardW + 2 * TRAY_OUT) + 'px;height:' + (plan.boardH + 2 * TRAY_OUT) + 'px';   // (the frame stands a little outside the slots: the outer tabs have air)
    field.append(board, tray);
    const at = (kind, i) => kind === 'board' ? { x: (i % c.cols) * plan.cellW, y: Math.floor(i / c.cols) * plan.cellH } : { x: tx + (i % c.cols) * plan.cellW, y: ty + Math.floor(i / c.cols) * plan.cellH };
    const looks = [];
    for (let k = 0; k < game.n; k++) { const col = k % c.cols, row = Math.floor(k / c.cols); looks.push(SH.look({ w: plan.cellW, h: plan.cellH, col: col, row: row, cols: c.cols, rows: c.rows, placed: game.board[k] === k, edges: M.edgesOf(game, col, row) })); }
    const jig = !!looks[0].path;
    field.classList.toggle('flatcells', !jig);
    if (jig) {   // one outline for each place, the same path as the cut of its piece
      const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'pz-holes'); svg.setAttribute('width', plan.boardW); svg.setAttribute('height', plan.boardH); svg.setAttribute('aria-hidden', 'true');
      // every border is drawn ONCE (two dashed lines of two places on one border would lie over each other and look solid): the place above or at the left
      // owns the border below / at its right, a place at the rim owns its rim; a border is shown while one of its two places is still empty
      const edge = (i, key, other) => {
        const q = at('board', i), pa = document.createElementNS(NS, 'path');
        pa.setAttribute('d', looks[i].sides[key]); pa.setAttribute('transform', 'translate(' + (q.x - looks[i].pad) + ' ' + (q.y - looks[i].pad) + ')');
        pa.dataset.a = String(i); pa.dataset.b = String(other); svg.append(pa);
      };
      for (let i = 0; i < game.n; i++) {
        const col = i % c.cols, row = Math.floor(i / c.cols);
        if (row === 0) edge(i, 't', -1);
        if (col === 0) edge(i, 'l', -1);
        edge(i, 'r', col === c.cols - 1 ? -1 : i + 1);
        edge(i, 'b', row === c.rows - 1 ? -1 : i + c.cols);
      }
      field.append(svg);
      syncHoles();
    }
    for (let i = 0; i < game.n; i++) {
      const cell = el('button', 'pz-cell', ''); cell.type = 'button'; cell.dataset.cell = String(i); cell.setAttribute('aria-label', '格子');
      const q = at('board', i); cell.style.cssText = 'left:' + q.x + 'px;top:' + q.y + 'px;width:' + plan.cellW + 'px;height:' + plan.cellH + 'px';
      if (game.board[i] !== null) cell.classList.add('full');
      cell.onclick = () => { if (locked || drag) return; if (selected !== null) attempt(selected, i); };
      field.append(cell);
    }
    const side = Math.min(plan.cellW, plan.cellH);
    for (let k = 0; k < game.n; k++) {
      const placed = game.board[k] === k, slot = M.slotOf(game, k);
      const home = placed ? at('board', k) : at('tray', slot);
      const col = k % c.cols, row = Math.floor(k / c.cols), look = looks[k], pad = look.pad || 0;
      const cut = L.cut({ boardW: plan.boardW, boardH: plan.boardH, nat: p.nat, col: col, row: row, cellW: plan.cellW, cellH: plan.cellH });
      const pp = cut.pos.split(' ').map(parseFloat);
      const b = el('button', 'pz-piece' + (placed ? ' placed' : ' intray') + (selected === k ? ' sel' : ''));
      b.type = 'button'; b.dataset.piece = String(k); b.setAttribute('aria-label', '拼圖片'); if (placed) b.disabled = true;
      b._pad = pad; b._home = home; b._cut = cut;
      b.style.cssText = 'left:' + (home.x - pad) + 'px;top:' + (home.y - pad) + 'px;width:' + (plan.cellW + 2 * pad) + 'px;height:' + (plan.cellH + 2 * pad) + 'px'; if (!placed) b.style.setProperty('--ts', String(L.trayScale(Math.min(plan.cellW, plan.cellH))));  // (after the text above: that one would wipe it)
      const face = el('span', 'pz-face');
      face.style.cssText = 'border-radius:' + look.radius + 'px;box-shadow:' + look.seam + (look.clip ? ';clip-path:' + look.clip : '') + ';background-image:url("' + C.srcFor(p, gender()) + '");background-size:' + cut.size + ';background-position:' + (pp[0] + pad) + 'px ' + (pp[1] + pad) + 'px';
      b.append(face);
      field.append(b);
      if (placed) continue;
      // in the tray the piece is drawn at .8 and takes no touch itself (a clip also clips touches): a transparent square on its slot, as wide as the slot is
      // low or narrow (52 px at least, never over the next one), takes the touch for it
      b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
      const hit = el('button', 'pz-hit'); hit.type = 'button'; hit.dataset.piece = String(k); hit.setAttribute('aria-label', '拼圖片');
      hit.style.cssText = 'left:' + (home.x + (plan.cellW - side) / 2) + 'px;top:' + (home.y + (plan.cellH - side) / 2) + 'px;width:' + side + 'px;height:' + side + 'px';
      hit.addEventListener('pointerdown', (ev) => onDown(ev, hit, b));
      hit.addEventListener('click', (ev) => { if (ev.detail === 0) toggleSelect(k); });   // a key press
      field.append(hit);
    }
    const pk = el('div', 'pz-peek'); pk.id = 'pzpeek'; pk.style.cssText = geo + thumbBg(p, plan.boardW, plan.boardH, true); field.append(pk);
    if (M.isDone(game)) { field.classList.add('complete'); showDone(true); }
    else arm(fresh);
  }

  function pieceEl(k) { return document.querySelector('.pz-piece[data-piece="' + k + '"]'); }
  function hitEl(k) { return document.querySelector('.pz-hit[data-piece="' + k + '"]'); }
  function cellEl(i) { return document.querySelector('.pz-cell[data-cell="' + i + '"]'); }
  function holeEls(i) { return [...document.querySelectorAll('.pz-holes path[data-a="' + i + '"], .pz-holes path[data-b="' + i + '"]')]; }
  // a border shows while one of its places is empty (a rim border: while its one place is empty)
  function syncHoles() { if (!game) return; document.querySelectorAll('.pz-holes path').forEach((e) => { const a = +e.dataset.a, b = +e.dataset.b; e.classList.toggle('full', game.board[a] !== null && (b < 0 || game.board[b] !== null)); }); }
  // a piece's place is the place of its core (the cell-sized part); its box is drawn a pad further out
  function put(b, x, y) { b.style.left = (x - b._pad) + 'px'; b.style.top = (y - b._pad) + 'px'; }
  function coreOf(b) { return { x: parseFloat(b.style.left) + b._pad, y: parseFloat(b.style.top) + b._pad }; }
  function toggleSelect(k) {
    if (locked) return;
    selected = selected === k ? null : k;
    document.querySelectorAll('.pz-piece.sel').forEach((e) => e.classList.remove('sel'));
    if (selected !== null) { const e = pieceEl(selected); if (e) e.classList.add('sel'); }
    arm();
  }
  function slideHome(b) { b.classList.add('glide'); put(b, b._home.x, b._home.y); setTimeout(() => b.classList.remove('glide', 'drag'), SLIDE_MS + 40); }
  function attempt(k, cell) {
    const b = pieceEl(k), r = M.place(game, k, cell);
    if (r.ok) {
      const dest = { x: (cell % game.cols) * fieldBox.cellW, y: Math.floor(cell / game.cols) * fieldBox.cellH };
      b._home = dest; b.classList.remove('sel', 'intray'); b.classList.add('placed', 'snap'); b.disabled = true; selected = null;
      const h = hitEl(k); if (h) h.remove();
      b.classList.add('glide'); put(b, dest.x, dest.y);
      const ce = cellEl(cell); if (ce) ce.classList.add('full');
      syncHoles();
      setTimeout(() => { b.classList.remove('glide', 'drag'); }, SLIDE_MS + 40);
      if (r.done) { clearTimers(); setTimeout(() => showDone(false), SLIDE_MS + 60); } else arm();
    } else {
      selected = null; b.classList.remove('sel'); slideHome(b);
      if (r.reason === 'wrong' && M.missedTwice(game, k)) pulse(k);
      arm();
    }
  }
  function pulse(k) {
    const ce = cellEl(k), all = [ce].concat(holeEls(k)); if (!ce) return;
    all.forEach((e) => e.classList.remove('glow')); void ce.offsetWidth; all.forEach((e) => e.classList.add('glow')); setTimeout(() => all.forEach((e) => e.classList.remove('glow')), 2600);
  }

  // ---- touch: a touch on a piece is a tap (select) unless the finger moves, then it is a drag ----
  // `h` is what takes the touch (the square of a tray piece), `b` the piece that moves
  function onDown(ev, h, b) {
    if (locked || b.disabled || ev.button > 0) return;
    ev.preventDefault();
    clearTimers();
    const k = +b.dataset.piece, f = $('pzfield').getBoundingClientRect(), o = coreOf(b);
    drag = { k: k, b: b, h: h, sx: ev.clientX, sy: ev.clientY, bx: o.x, by: o.y, moved: false, f: f, id: ev.pointerId };
    try { h.setPointerCapture(ev.pointerId); } catch (e) { /* a pointer that cannot be captured still works on the element */ }
    h.addEventListener('pointermove', onMove); h.addEventListener('pointerup', onUp); h.addEventListener('pointercancel', onCancel);
  }
  function onMove(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_AT) return;
    if (!drag.moved) { drag.moved = true; drag.b.classList.remove('glide'); drag.b.classList.add('drag'); }
    const W = fieldBox.totalW - fieldBox.cellW, H = fieldBox.totalH - fieldBox.cellH;
    put(drag.b, Math.max(-fieldBox.cellW / 3, Math.min(W + fieldBox.cellW / 3, drag.bx + dx)), Math.max(-fieldBox.cellH / 3, Math.min(H + fieldBox.cellH / 3, drag.by + dy)));
  }
  function release(h) { h.removeEventListener('pointermove', onMove); h.removeEventListener('pointerup', onUp); h.removeEventListener('pointercancel', onCancel); }
  function onCancel() { if (!drag) return; const d = drag; drag = null; release(d.h); slideHome(d.b); arm(); }
  function onUp(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag; drag = null; release(d.h);
    try { d.h.releasePointerCapture(d.id); } catch (e) { /* released already */ }
    if (!d.moved) { toggleSelect(d.k); return; }
    // where is the middle of the core (a tab never decides the cell): the cell under it
    const o = coreOf(d.b), cx = o.x + fieldBox.cellW / 2, cy = o.y + fieldBox.cellH / 2;
    const col = Math.floor(cx / fieldBox.cellW), row = Math.floor(cy / fieldBox.cellH);
    if (cx >= 0 && cy >= 0 && col < game.cols && row < game.rows && cx < fieldBox.boardW && cy < fieldBox.boardH) attempt(d.k, row * game.cols + col);
    else { selected = null; d.b.classList.remove('sel'); slideHome(d.b); arm(); }
  }

  // ---- the hand and the soft glow ----
  // idle: a hand shows how after 10 s (and once at the start of the first game of the visit), then 10 s later the cell of a piece glows softly
  function arm(atStart) {
    clearTimers();
    if (!game || M.isDone(game) || locked) return;
    timers.push(setTimeout(demo, atStart && !shownDemo && idleMs() < 100000 ? 500 : idleMs()));   // (the first game of the visit shows the hand at once, every other wait is 10 s)
  }
  function demo() {
    if (!game || M.isDone(game) || drag || !LE.hintHand) return;
    shownDemo = true;
    const left = M.piecesLeft(game), free = M.cellsFree(game);
    if (!left.length) return;
    const from = hitEl(left[0]) || pieceEl(left[0]), slots = free.map(cellEl).filter(Boolean);
    const after = () => { timers.push(setTimeout(glowOne, idleMs())); };
    if (slots.length >= 2 && from) LE.hintHand.demoSweep(from, slots, after); else after();
  }
  function glowOne() {
    if (!game || M.isDone(game) || drag) return;
    const k = selected !== null ? selected : M.piecesLeft(game)[0];
    if (k !== undefined) pulse(k);
    timers.push(setTimeout(glowOne, idleMs()));
  }

  // ---- done ----
  // The tray goes away, the finished picture grows to the middle of the mat, Butter cheers beside it (he does not move when motion is off), and two
  // pictures after it, the same as after a story: "go on" (big, hops a little) to the pictures, "again" (smaller) for a new shuffle.
  function endButton(id, label, cls, icon, fn) {
    const b = el('button', 'iconbtn story-pic ' + cls, '<span class="ib" aria-hidden="true"><img class="art" src="assets/art/icons/' + icon + '.webp" alt="" draggable="false"></span>');
    b.type = 'button'; b.id = id; b.setAttribute('aria-label', label);
    b.onclick = () => { try { if (window.LE && LE.scene && LE.scene.hush) LE.scene.hush(); } catch (e) { /* nothing to cut */ } fn(); };   // a press cuts the voice of the win at once
    return b;
  }
  function showDone(already) {
    locked = true; clearTimers();
    if (!already) {
      progress().mark(picId, countN);
      try { if (LE.sfx && LE.sfx.play) LE.sfx.play('sfx.feedback.success'); } catch (e) { /* a sound that cannot play */ }
      if (LE.scene) LE.scene.pose('happy');
      if (ctx.say) ctx.say([VOICE.done]);
    }
    const pz = $('pz'), f = $('pzfield'), board = $('pzboard'); if (!pz || !f || !board) return;
    document.body.classList.add('pz-done');
    const instant = already || reduced();
    f.classList.toggle('instant', instant);
    f.classList.add('complete');
    if (!pz.querySelector('.pz-end')) {
      const row = el('div', 'pz-end');
      row.append(
        endButton('pzagain', '再玩一次', 'ib-retry ib-again', 'icon.story-again', () => { renderPlay(true); }),
        endButton('pzpics', '往前走', 'ib-next ib-forward hop', 'icon.go-next', () => show('pick')));
      pz.append(row);
    }
    const r = usable(), aw = Math.max(0, r.w - (r.row ? END_W : 0)), ah = Math.max(0, r.h - (r.row ? 0 : END_H));
    const bw = Math.max(fieldBox.boardW, Math.floor(Math.min(aw, ah * C.ASPECT))), bh = Math.round(bw / C.ASPECT);
    f.style.width = bw + 'px'; f.style.height = bh + 'px';
    board.style.width = bw + 'px'; board.style.height = bh + 'px';
    const pk = $('pzpeek'); if (pk) { pk.style.width = bw + 'px'; pk.style.height = bh + 'px'; pk.style.backgroundSize = '100% 100%'; pk.style.backgroundPosition = '0 0'; }
  }

  LE.minigame.puzzleUI = { open: open, leave: leave, _mat: () => matBox(window.innerWidth, window.innerHeight), openPictures: openPictures, _state: () => ({ view: view, picId: picId, countN: countN, game: game, plan: fieldBox, selected: selected, locked: locked }) };
})();
