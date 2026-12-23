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

  // the fixed parts: top buttons, board, live line (built once per level; render() fills the board)
  function build() {
    const c = cur;
    const nav = document.createElement('div'); nav.className = 'gamenav wsnav';
    nav.append(
      mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:arrow-back') + '</span><span>關卡</span>', { id: 'wsback', type: 'button' }, () => c.ctx.back()),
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
    let h = Math.max(300, window.innerHeight - 240);
    if (st) { const cs = getComputedStyle(st); h = Math.max(200, st.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 2 * (parseFloat(cs.rowGap) || 8) - (nav ? nav.offsetHeight : 56)); }
    return LYT.planJar({ count: cur.state.bottles.length, capacity: cur.state.capacity, width: w, height: h, fitHeight: !!st });
  }

  function render() {
    if (!cur || !$('wsboard')) return;
    const c = cur, b = $('wsboard'), v = V.board(c.state), p = plan();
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
    const c = cur, x = $('wsextra'); x.innerHTML = ''; x.className = '';
    b2(v.complete);
    if (LE.scene) LE.scene.pose(v.complete && c.result ? 'happy' : v.deadEnd ? 'wonder' : 'talk');
    if (v.complete && c.result) {
      x.className = 'wspanel wsdone';
      const R = c.result;
      const next = nextLevelId();
      x.innerHTML = '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:check', 'icon.ui-done') + '</span><h3>做到了！</h3><p>全部的水都分好了，用了 ' + c.state.moves + ' 步。</p>' +
        (R.best !== null ? '<p>這一關最少 ' + R.best + ' 步' + (R.newRecord ? '，這次比以前更少！' : '。') + '</p>' : '') +
        (R.notSaved ? '<p class="soft">這次的進度沒有存下來，之後還是可以再玩。</p>' : '');
      const row = document.createElement('div'); row.className = 'gamenav';
      if (next) row.append(mk('button', 'gnav primary', '<span>下一關</span>', { id: 'wsnext', type: 'button' }, () => c.ctx.next(next)));
      row.append(mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:restart') + '</span><span>再玩一次</span>', { id: 'wsagain', type: 'button' }, () => act({ type: 'restart' })));
      row.append(mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:arrow-back') + '</span><span>回關卡</span>', { id: 'wslist', type: 'button' }, () => c.ctx.back()));
      x.append(row);
    } else if (v.deadEnd) {
      x.className = 'wspanel wsstuck';
      x.innerHTML = '<h3>現在沒有可以倒的水了</h3><p>沒關係，退回一步，或是重新開始。</p>';
      const row = document.createElement('div'); row.className = 'gamenav';
      row.append(mk('button', 'gnav primary', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:undo') + '</span><span>退回一步</span>', { id: 'wsstuckundo', type: 'button' }, () => act({ type: 'undo' })));
      row.append(mk('button', 'gnav', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:restart') + '</span><span>重新開始</span>', { id: 'wsstuckrestart', type: 'button' }, () => act({ type: 'restart' })));
      x.append(row);
    }
  }
  function b2(done) { $('wsboard').classList.toggle('finished', !!done); }
  function nextLevelId() {
    const c = cur, list = CAT.levels(c.meta.tier), i = list.findIndex((l) => l.id === c.id);
    return i >= 0 && i + 1 < list.length ? list[i + 1].id : null;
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
    if (ev && ev.type === 'restarted') { c.recorded = false; c.result = null; }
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
  return { open: open, _state: () => cur && cur.state };
})();
