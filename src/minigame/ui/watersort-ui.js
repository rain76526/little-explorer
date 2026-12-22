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

  const calm = () => !(typeof motion !== 'undefined' && motion.motionOn());
  const live = (t) => { const n = $('wslive'); if (n) n.textContent = t; };
  function sayIds(ids) { if (ids && ids.length) say(ids, false); }

  function open(levelId, ctx) {
    const lvl = CAT.toLevel(levelId), meta = CAT.get(levelId);
    cur = { id: levelId, meta: meta, ctx: ctx, state: E.start(lvl), firstSelect: true, uid: 'ws' + (++uidCounter), recorded: false, result: null };
    ctx.clear('色彩倒水　第 ' + (CAT.levels(meta.tier).indexOf(meta) + 1) + ' 關', '把相同的水倒在一起。', ['watersort.instruction']);
    document.body.classList.add('ws-play');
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
    return LYT.planJar({ count: cur.state.bottles.length, capacity: cur.state.capacity, width: w, height: Math.max(300, window.innerHeight - 240) });
  }

  function render() {
    if (!cur || !$('wsboard')) return;
    const c = cur, b = $('wsboard'), v = V.board(c.state), p = plan();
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
        D.bottleMarkup(bt.layers, { uid: c.uid, plan: p, image: image }) + '</span>' +
        (bt.selected ? '<span class="wstick" aria-hidden="true">' + LE.glyphs.html('svg:check') + '</span>' : '') + '</button>';
    });
    b.innerHTML = html;
    b.querySelectorAll('.wsbottle').forEach((el) => { el.onclick = () => act({ type: 'tap', bottle: +el.dataset.index }); });
    $('wsmoves').textContent = '步數 ' + c.state.moves;
    const undo = $('wsundo'), restart = $('wsrestart');
    undo.setAttribute('aria-disabled', v.undo.enabled ? 'false' : 'true'); undo.classList.toggle('off', !v.undo.enabled);
    restart.setAttribute('aria-disabled', v.restart.enabled ? 'false' : 'true'); restart.classList.toggle('off', !v.restart.enabled);
    afterRender(v);
  }
  function afterRender() { /* step 4 adds the finished and stuck panels here */ }

  function act(a) {
    const c = cur; if (!c) return;
    const before = c.state;
    if (a.type === 'undo' && $('wsundo').getAttribute('aria-disabled') === 'true') { live('已經在最開始'); return; }
    if (a.type === 'restart' && $('wsrestart').getAttribute('aria-disabled') === 'true') { live('這一關還在最開始'); return; }
    c.state = a.type === 'tap' ? E.tap(before, a.bottle) : E.dispatch(before, a);
    const ev = c.state.event;
    const r = V.reaction(ev, c.state, { firstSelectThisLevel: c.firstSelect });
    if (ev && ev.type === 'selected') c.firstSelect = false;
    render();
    live(r.live);
    sayIds(r.voice);
    motionFor(r, ev);
    if (c.state.status === 'complete' && ev && ev.type === 'poured') onComplete();
  }

  function motionFor(r, ev) {
    if (calm() || !r.motion || r.motion === 'none') return;
    const b = $('wsboard');
    const pulse = (index, cls) => { const el = b.querySelector('[data-index="' + index + '"]'); if (!el) return; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), 360); };
    if (r.motion === 'nudge' && ev) pulse(ev.to !== undefined ? ev.to : ev.bottle, 'nudge');
    if (r.motion === 'pour' && ev) pulse(ev.to, 'poured');
  }

  function onComplete() { live('完成了'); }

  window.addEventListener('resize', () => { if (cur && $('wsboard')) render(); });
  return { open: open, _state: () => cur && cur.state };
})();
