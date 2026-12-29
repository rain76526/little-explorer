/* UI: the colour water sort board. Draws what view.js says, passes every tap to the engine, and plays the reaction
   (voice, live sentence, small motion). The engine decides everything: which pours are legal, when the level is done, when
   nothing can move. Progress is written through the progress store given by the zone; nothing here touches the main save.
   Each bottle is one real button (name, pressed state), placed by layout.planJar; its picture is drawn by bottle-draw.js. */
MG.watersortUI = (function () {
  const E = WS.engine, V = WS.view, LYT = WS.layout, D = WS.draw, CAT = WS.catalog;
  let uidCounter = 0, jar = 'unknown';      // 'unknown' | 'ok' | 'failed' : can the jar picture be loaded?
  let cur = null;                            // the level being played

  // find out once whether the jar picture loads (file:// too); until known the picture is tried, and drawn again if it fails
  (function probe() {
    const im = new Image();
    im.onload = () => { jar = 'ok'; };
    im.onerror = () => { jar = 'failed'; if (cur) render(); };
    im.src = D.IMG;
  })();

  // The symbol pictures (pattern-01..14, listed in LE.art). A colour whose picture is not listed or fails to load keeps the drawn pattern.
  const symbolFailed = new Set();
  function symbolMap() {
    const A = LE.art && LE.art.files, m = {};
    if (!A) return m;
    WS.palette.COLORS.forEach((x, c) => { const id = D.patternArtId(c); if (A[id] && !symbolFailed.has(id)) m[c] = A[id].file; });
    return m;
  }
  (function probeSymbols() {
    const A = LE.art && LE.art.files; if (!A) return;
    WS.palette.COLORS.forEach((x, c) => {
      const id = D.patternArtId(c); if (!A[id]) return;
      const im = new Image(); im.onerror = () => { symbolFailed.add(id); if (cur) render(); }; im.src = A[id].file;
    });
  })();

  const calm = () => !(typeof motion !== 'undefined' && motion.motionOn());
  const live = (t) => { const n = $('wslive'); if (n) n.textContent = t; };
  function sayIds(ids) { if (ids && ids.length) say(ids, false); }

  function open(levelId, ctx) {
    const lvl = CAT.toLevel(levelId), meta = CAT.get(levelId);
    cur = { id: levelId, meta: meta, ctx: ctx, state: E.start(lvl), firstSelect: true, uid: 'ws' + (++uidCounter), recorded: false, result: null };
    ctx.clear('色彩倒水　第 ' + (CAT.levels(meta.tier).indexOf(meta) + 1) + ' 關', '把相同的水倒在一起。', ['watersort.instruction']);
    document.body.classList.add('ws-play');
    if (LE.scene) LE.scene.ensure('games', null);   // in the games scene (Butter beside the board); the sentences here are said through his box
    build();
    render();
    sayIds(['watersort.instruction']);
  }

  // The keep-playing road (endless.js): the level in hand comes from its own store; no best-moves, no catalog progress.
  function openEndless(store, ctx) {
    leaveEndless();
    const lv = store.current(300), lvl = WS.endless.toLevel(lv);
    cur = { id: lvl.levelId, endless: { store: store, restarts: 0, left: false, again: false }, meta: { tier: null }, ctx: ctx, state: E.start(lvl), firstSelect: true, uid: 'ws' + (++uidCounter), recorded: false, result: null };
    ctx.clear('色彩倒水　第 ' + lv.n + ' 關', '把相同的水倒在一起。', ['watersort.instruction']);
    document.body.classList.add('ws-play');
    if (LE.scene) LE.scene.ensure('games', null);
    build();
    render();
    sayIds(['watersort.instruction']);
    setTimeout(() => { try { store.prepare(300); } catch (e) { /* the next level is then made when it is asked for */ } }, 60);   // the next level, made while this one is played
  }
  // going back without finishing the level in hand counts once for the easier road (never shown)
  function leaveEndless() {
    const c = cur;
    if (!c || !c.endless || c.endless.left || c.recorded) return;
    c.endless.left = true;
    try { c.endless.store.leave(); } catch (e) { /* the road goes on */ }
  }
  function recordEndless() {
    const c = cur, s = c.endless.store;
    let first = false;
    if (!c.recorded) { c.recorded = true; first = true; try { s.complete(c.endless.restarts); } catch (e) { /* kept in memory */ } }
    const saved = s.mode() === 'rw' && !s.saveFailed();
    c.result = { raw: { saved: saved, firstTime: first, newBest: false }, notSaved: !saved, newRecord: false, best: null };
  }

  // the fixed parts: top buttons, board, live line (built once per level; render() fills the board)
  function build() {
    const c = cur;
    const nav = document.createElement('div'); nav.className = 'gamenav wsnav';
    nav.append(
      mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:arrow-back') + '</span><span>關卡</span>', { id: 'wsback', type: 'button' }, () => { leaveEndless(); c.ctx.back(); }),
      mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:undo') + '</span><span>復原</span>', { id: 'wsundo', type: 'button' }, () => act({ type: 'undo' })),
      mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:restart') + '</span><span>重來</span>', { id: 'wsrestart', type: 'button' }, () => act({ type: 'restart' }))
    );
    const moves = document.createElement('span'); moves.id = 'wsmoves'; moves.className = 'wsmoves'; nav.append(moves);
    $('choices').append(nav);
    const board = document.createElement('div'); board.id = 'wsboard'; board.className = 'wsboard'; board.setAttribute('role', 'group'); board.setAttribute('aria-label', '倒水棋盤');
    $('visual').append(board);
    const lv = document.createElement('div'); lv.id = 'wslive'; lv.className = 'sr-only'; lv.setAttribute('role', 'status'); lv.setAttribute('aria-live', 'polite'); $('choices').append(lv);
    const extra = document.createElement('div'); extra.id = 'wsextra'; $('choices').append(extra);
  }
  function mk(tag, cls, html, attrs, fn) {
    const e = document.createElement(tag); e.className = cls; e.innerHTML = html;
    Object.keys(attrs || {}).forEach((k) => e.setAttribute(k, attrs[k]));
    if (fn) e.onclick = fn;
    return e;
  }

  function plan() {
    const w = Math.max(280, Math.floor($('wsboard').parentElement.clientWidth || $('panel').clientWidth - 32));
    // in the scene the board gets what is left of the middle (not a window-height guess): the middle's height minus the button row
    const st = LE.scene && LE.scene.active() && $('scene-stage'), nav = document.querySelector('.wsnav');
    const side = !!(window.matchMedia && window.matchMedia('(max-height:480px)').matches);   // a small window: the button row stands beside the board (minigame.css), it takes no height
    let h = Math.max(300, window.innerHeight - 240);
    if (st) { const cs = getComputedStyle(st); h = Math.max(side ? 120 : 200, st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (side ? 0 : 2 * (parseFloat(cs.rowGap) || 8) + ((nav && nav.offsetHeight) || 56))); }   // (a hidden button row, after the end panel, is still room the row takes when it comes back)
    const big = document.body.classList.contains('wide-ui');   // a big window (wide-layout.js): the bottles may grow to 3 times the phone's size
    return LYT.planJar({ count: cur.state.bottles.length, capacity: cur.state.capacity, width: w, height: h, fitHeight: !!st, maxLayer: big ? 84 : undefined, maxPerRow: w >= 700 ? 8 : undefined });   // (a wide middle: up to 8 in a row, so a board of 16 bottles has 2 rows and the bottles stay big)
  }

  function render() {
    if (!cur || !$('wsboard')) return;
    const c = cur, b = $('wsboard'), v = V.board(c.state);
    document.body.classList.toggle('ws-over', !!((v.complete && c.result) || v.deadEnd));   // (before the plan: the button row is room only while it shows)
    if (!document.body.classList.contains('ws-over')) b.style.transform = '';   // (the end panel scaled and moved the board: playing again puts it back first)
    const p = plan();
    const had = document.activeElement && b.contains(document.activeElement) && document.activeElement.dataset ? document.activeElement.dataset.index : null;
    const image = jar === 'failed' ? null : D.IMG;
    b.style.height = p.boardH + 'px';
    b.dataset.cols = p.cols; b.dataset.layer = p.layerH;
    let html = '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + D.defsMarkup(c.uid, p.scale) + '</svg>';
    p.cells.forEach((cell) => {
      const bt = v.bottles[cell.index];
      html += '<button type="button" class="wsbottle' + (bt.selected ? ' sel' : '') + (bt.finished ? ' fin' : '') + '" data-index="' + cell.index + '"' +
        ' aria-label="' + bt.label + '" aria-pressed="' + (bt.selected ? 'true' : 'false') + '"' +
        ' style="left:' + cell.hit.x + 'px;top:' + cell.hit.y + 'px;width:' + cell.hit.w + 'px;height:' + cell.hit.h + 'px">' +
        '<span class="wsinner" style="margin-left:' + Math.floor((cell.w - p.cellW) / 2) + 'px;width:' + p.cellW + 'px;height:' + p.cellH + 'px">' +
        D.bottleMarkup(bt.layers, { uid: c.uid, plan: p, image: image, patterns: symbolMap() }) + '</span>' +
        (bt.selected ? '<span class="wstick" aria-hidden="true">' + LE.glyphs.html('svg:check') + '</span>' : '') + '</button>';
    });
    b.innerHTML = html;
    b.querySelectorAll('.wsbottle').forEach((el) => { el.onclick = () => act({ type: 'tap', bottle: +el.dataset.index }); });
    $('wsmoves').textContent = '步數 ' + c.state.moves;
    const undo = $('wsundo'), restart = $('wsrestart');
    undo.setAttribute('aria-disabled', v.undo.enabled ? 'false' : 'true'); undo.classList.toggle('off', !v.undo.enabled);
    restart.setAttribute('aria-disabled', v.restart.enabled ? 'false' : 'true'); restart.classList.toggle('off', !v.restart.enabled);
    if (had !== null && had !== undefined) { const f = b.querySelector('[data-index="' + had + '"]'); if (f) f.focus(); }
    afterRender(v);
  }

  // the panel under the board: nothing while playing, the finished panel, or the soft "nothing can move" panel
  function afterRender(v) {
    const c = cur, x = $('wsextra'); x.innerHTML = ''; x.className = ''; x.removeAttribute('style');
    b2(v.complete);
    if (LE.scene) LE.scene.pose(v.complete && c.result ? 'happy' : v.deadEnd ? 'wonder' : 'talk');
    document.body.classList.toggle('ws-over', !!((v.complete && c.result) || v.deadEnd));   // the end panels replace the button row: nothing else competes with the two pictures
    if (v.complete && c.result) {
      const R = c.result, next = nextLevelId();
      // two pictures, no words, the same ones as after a story level: the footprints (the big one: on to the next level, or back to the list when there is none) and the round arrow (again)
      x.className = 'wsend wsdone';
      x.innerHTML = '<div class="sr-only" role="status"><h3>做到了！</h3><p>全部的水都分好了，用了 ' + c.state.moves + ' 步。</p>' + (R.best !== null ? '<p>這一關最少 ' + R.best + ' 步' + (R.newRecord ? '，這次比以前更少！' : '。') + '</p>' : '') + '</div>' +
        (R.notSaved ? '<p class="soft wsnote">這次的進度沒有存下來，之後還是可以再玩。</p>' : '');
      const row = document.createElement('div'); row.className = 'wsendrow';
      row.append(pic('再玩一次', 'svg:restart', 'story-again', 'retry', 'ib-retry ib-again', 'wsagain', () => act({ type: 'restart' })));
      row.append(pic(next ? '下一關' : '回關卡', 'svg:arrow-back', 'go-next', 'next', 'ib-next ib-forward hop flip', 'wsnext', () => (next ? c.ctx.next(next) : c.ctx.back())));
      x.prepend(row);
      placeEnd();
    } else if (v.deadEnd) {
      x.className = 'wsend wsstuck';
      x.innerHTML = '<p class="wstext">現在沒有可以倒的水了。沒關係，退回一步，或是重新開始。</p>';
      const row = document.createElement('div'); row.className = 'wsendrow';
      row.append(pic('重新開始', 'svg:restart', 'story-again', 'retry', 'ib-retry ib-again', 'wsstuckrestart', () => act({ type: 'restart' })));
      row.append(pic('退回一步', 'svg:undo', null, 'undo', 'ib-levels ib-forward', 'wsstuckundo', () => act({ type: 'undo' })));
      x.prepend(row);
      placeEnd();
    }
  }
  // a picture button (a big picture, no words; the label is for screen readers)
  function pic(label, fallback, artName, placeholder, cls, id, fn) {
    const art = artName && LE.glyphs.artFile && LE.glyphs.artFile('icon.' + artName) ? 'icon.' + artName : LE.artMap.icon(placeholder);
    return mk('button', 'iconbtn story-pic ' + cls, '<span class="ib" aria-hidden="true">' + LE.glyphs.html(fallback, art) + '</span>', { id: id, type: 'button', 'aria-label': label }, fn);
  }
  // The end panel is the story's (LE.storyUi.endPanel): fixed in the window, the board scaled into the part that is left so that every bottle shows.
  function placeEnd() {
    const e = $('wsextra'), b = $('wsboard');
    if (!e || !b || !e.firstChild) return;
    if (LE.storyUi && LE.storyUi.endPanel) LE.storyUi.endPanel(e, b);
    clearOfNpc(e, b);
  }
  // the end panel centres the board on the window; the big character stands at the side and the panel may stand at the other (wide, short window): when
  // the board touches either, it is shrunk a little and moved into the room between them (so every bottle shows and nothing is covered)
  function clearOfNpc(panel, b) {
    const m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)\s*scale\(([\d.]+)\)/.exec(b.style.transform || '');
    if (!m) return;
    const npc = document.querySelector('.scene-npc'), n = npc ? npc.getBoundingClientRect() : null, pr = panel.getBoundingClientRect(), br = b.getBoundingClientRect();
    let u = null;
    [].slice.call(b.querySelectorAll('.wsbottle')).forEach((e) => { const q = e.getBoundingClientRect(); u = u ? { l: Math.min(u.l, q.left), t: Math.min(u.t, q.top), r: Math.max(u.r, q.right), b: Math.max(u.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; });
    if (!u) return;
    const lo = n && n.width > 1 && n.top < u.b && n.bottom > u.t ? n.right + 8 : 8;
    const hi = pr.width > 1 && pr.top < u.b && pr.bottom > u.t && pr.left > u.l ? pr.left - 12 : innerWidth - 8;
    if (u.l >= lo - 1 && u.r <= hi + 1) return;
    const uw = u.r - u.l, sc = Math.min(1, (hi - lo) / uw), L = lo + ((hi - lo) - uw * sc) / 2;
    const left = br.left + (L - u.l) - (sc - 1) * (u.l - br.left), top = br.top - (sc - 1) * (u.t - br.top);
    b.style.transform = 'translate(' + Math.round(+m[1] + (left - br.left)) + 'px,' + Math.round(+m[2] + (top - br.top)) + 'px) scale(' + (+m[3] * sc).toFixed(3) + ')';
  }
  window.addEventListener('resize', () => { if (cur && document.body.classList.contains('ws-over')) placeEnd(); });
  window.addEventListener('orientationchange', () => setTimeout(() => { if (cur && document.body.classList.contains('ws-over')) placeEnd(); }, 300));
  function b2(done) { $('wsboard').classList.toggle('finished', !!done); }
  function doneNow() { try { return cur.ctx.progress.snapshot().progress.watersort.levels || {}; } catch (e) { return {}; } }
  function nextLevelId() {
    if (cur.endless) return 'endless';   // the road has no last level
    const c = cur, list = CAT.levels(c.meta.tier), i = list.findIndex((l) => l.id === c.id);
    if (i >= 0 && i + 1 < list.length) return list[i + 1].id;
    // the last level of a difficulty: the first of the next difficulty when it is open; none after the hardest (the list is the way on)
    const t = CAT.TIERS.indexOf(c.meta.tier), nt = t >= 0 ? CAT.TIERS[t + 1] : null, first = nt ? CAT.levels(nt)[0] : null;
    return first && CAT.isUnlocked(first.id, doneNow()) ? first.id : null;
  }

  function act(a) {
    const c = cur; if (!c) return;
    const before = c.state;
    if (a.type === 'undo' && $('wsundo').getAttribute('aria-disabled') === 'true') { live('已經在最開始'); return; }
    if (a.type === 'restart' && $('wsrestart').getAttribute('aria-disabled') === 'true') { live('這一關還在最開始'); return; }
    c.state = a.type === 'tap' ? E.tap(before, a.bottle) : E.dispatch(before, a);
    const ev = c.state.event;
    const r = V.reaction(ev, c.state, { firstSelectThisLevel: c.firstSelect });
    if (ev && ev.type === 'selected') c.firstSelect = false;
    if (ev && ev.type === 'restarted') { if (c.endless) { if (!c.recorded) c.endless.restarts += 1; } else c.recorded = false; c.result = null; }
    // the level is done the moment the engine says so: it is kept now, not after any animation
    if (c.state.status === 'complete' && ev && ev.type === 'poured') record();
    render();
    live(r.live);
    sayIds(r.voice);
    motionFor(r, ev);
    if (c.state.status === 'complete' && c.result) sayIds(V.completion(c.result.raw).voice);
  }

  function motionFor(r, ev) {
    if (calm() || !r.motion || r.motion === 'none') return;
    const b = $('wsboard');
    const pulse = (index, cls) => { const el = b.querySelector('[data-index="' + index + '"]'); if (!el) return; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 360); };
    if (r.motion === 'nudge' && ev) pulse(ev.to !== undefined ? ev.to : ev.bottle, 'nudge');
    if (r.motion === 'pour' && ev) {
      pulse(ev.to, 'poured');
      // one pour is one layer: only the layer that just arrived (the top one of the target bottle) fades in
      const layers = b.querySelectorAll('[data-index="' + ev.to + '"] .ws-layer'), top = layers[layers.length - 1];
      if (top) { top.classList.add('ws-new'); setTimeout(() => top.classList.remove('ws-new'), 360); }
    }
  }

  function record() {
    if (cur.endless) { recordEndless(); return; }
    const c = cur; if (c.recorded) return; c.recorded = true;
    let raw;
    try { raw = c.ctx.progress.record('watersort', c.id, c.state.moves, CAT.showsBest(c.id)); } catch (e) { raw = { saved: false, reason: 'error', firstTime: false, newBest: false }; }
    const comp = V.completion(raw);
    let best = null;
    if (CAT.showsBest(c.id)) { const lv = c.ctx.progress.snapshot().progress.watersort.levels[c.id]; best = lv && lv.bestMoves !== undefined ? lv.bestMoves : null; }
    c.result = { raw: raw, notSaved: comp.notSaved, newRecord: comp.newRecord, best: best };
  }

  // arrow keys move between bottles; Tab and Enter work as usual
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (!cur || !t || !t.classList || !t.classList.contains('wsbottle')) return;
    const cols = +$('wsboard').dataset.cols || 1, n = cur.state.bottles.length, i = +t.dataset.index;
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const j = Math.min(n - 1, Math.max(0, i + d));
    const nb = $('wsboard').querySelector('[data-index="' + j + '"]'); if (nb) nb.focus();
  });

  window.addEventListener('resize', () => { if (cur && $('wsboard')) render(); });
  return { open: open, openEndless: openEndless, leaveEndless: leaveEndless, _state: () => cur && cur.state, _endless: () => cur && cur.endless ? { restarts: cur.endless.restarts, left: cur.endless.left, level: cur.endless.store.level(), id: cur.id } : null };
})();
