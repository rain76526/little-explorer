/* UI: the mini-game house on the map, the zone with its game cards, and the colour water sort tier and level list.
   Draws with the shared helpers of the main screen (clear, say, button, $); all choices and numbers come from
   zone-model.js, the address from router.js, progress from progress.js (its own storage key). Nothing here reads or writes the
   main save, coins, stars, certificates or furniture, and the coin/star line is hidden while in the zone.
   The board itself is drawn by watersort-ui.js when it is loaded (LE.minigame.watersortUI.open(levelId, ctx)). */
const MG = LE.minigame, WS = MG.watersort;
const zoneRegistry = MG.registry.createRegistry();
[
  { id: 'watersort', title: '色彩倒水', status: 'playable', listIcon: 'svg:game-water', voiceTitle: 'minigame.watersort.title' },
  { id: 'puzzle', title: '拼圖', status: 'playable', listIcon: 'svg:game-puzzle', voiceTitle: 'minigame.puzzle.title' },
  { id: 'tangram', title: '七巧板', status: 'coming-soon', listIcon: 'svg:game-tangram' }
].forEach((g) => zoneRegistry.register(g));

const zone = (function () {
  let active = false, rendering = false, pstore = null, tier = 'beginner', current = null;
  const known = (g, l) => WS.catalog.knownLevel(g, l) || (g === 'watersort' && l === 'endless');   // 'endless' is the keep-playing road (its own save)
  let endlessStore = null;
  function endless() {
    if (!endlessStore) { endlessStore = WS.endless.createStore(MG.progress.createLocalStorageAdapter(window)); endlessStore.load(); }
    return endlessStore;
  }

  function progress() {
    if (!pstore) {
      pstore = MG.progress.createProgressStore(MG.progress.createLocalStorageAdapter(window), { catalogVersion: WS.catalog.catalogVersion, games: ['watersort'], knownLevel: WS.catalog.knownLevel });
      pstore.load();
    }
    return pstore;
  }
  function icon(g) { return '<span class="gicon" aria-hidden="true">' + LE.glyphs.html(g) + '</span>'; }
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  function notSavingNote() {
    if (progress().mode() !== 'rw') { const n = el('p', 'soft'); n.textContent = '這次的小遊戲進度暫時不會保存，還是可以玩。'; return n; }
    return null;
  }

  // ---- address ----
  function setHash(route, replace) {
    const h = MG.router.build(route);
    if (location.hash === h) return;
    // replaceState does not fire hashchange; assigning location.hash does (once, later), and that one must be ignored
    if (replace) history.replaceState(null, '', location.pathname + location.search + h);
    else { suppress++; location.hash = h; }
  }
  let suppress = 0;
  function clearHash() { if (MG.router.isOurs(location.hash)) history.replaceState(null, '', location.pathname + location.search); }

  // ---- entering and leaving ----
  function show(route, how) {
    // how: 'push' (new place), 'replace', or 'none' (the address already says it)
    active = true; current = route;
    document.body.classList.add('in-games'); document.body.classList.remove('ws-play');
    if (MG.puzzleUI && !(route.view === 'game' && route.game === 'puzzle')) MG.puzzleUI.leave();
    if (MG.watersortUI && MG.watersortUI.leaveEndless && !(route.view === 'level' && route.levelId === 'endless')) MG.watersortUI.leaveEndless();
    rendering = true;
    try {
      if (route.view === 'zone') renderZone();
      else if (route.view === 'game') { if (route.game === 'puzzle') renderPuzzle(); else renderGame(); }
      else renderLevel(route.levelId);
    } finally { rendering = false; }
    if (how === 'push') setHash(route, false); else if (how === 'replace') setHash(route, true);
  }
  function deactivate() {
    if (!active) return;
    active = false; current = null;
    if (MG.puzzleUI) MG.puzzleUI.leave();
    if (MG.watersortUI && MG.watersortUI.leaveEndless) MG.watersortUI.leaveEndless();
    document.body.classList.remove('in-games'); document.body.classList.remove('ws-play');
    clearHash();
  }
  function leaveToMap() { deactivate(); welcome(); }

  function open() {
    if (store_blocked()) return;
    show({ view: 'zone' }, 'push');
  }
  function store_blocked() {
    if (store.mode() === 'blocked') { rendering = true; active = false; clear('需要更新遊戲', '這份存檔來自較新版本，請家長先更新遊戲。'); rendering = false; return true; }
    return false;
  }

  // ---- screens ----
  function backRow(items) {
    const row = el('div', 'gamenav');
    items.forEach((it) => {
      const b = el('button', 'gnav', icon(it.glyph) + '<span>' + it.label + '</span>');
      b.type = 'button'; b.onclick = it.fn; if (it.id) b.id = it.id; row.append(b);
    });
    $('choices').append(row);
  }

  function renderZone() {
    clear('小遊戲專區', '選一個小遊戲！', ['minigame.zone.subtitle']);
    if (LE.coach) LE.coach.calm();   // a choosing screen: said once
    const inScene = !!(LE.scene && LE.scene.ensure('games'));   // Butter greets and asks; the top bar has the way back to the map
    if (!inScene) { say(spoken, false); backRow([{ glyph: 'svg:arrow-back', label: '回地圖', fn: leaveToMap, id: 'gamesback' }]); }
    const wrap = el('div', 'gamecards');
    wrap.setAttribute('role', 'list');
    const cards = Z().zoneCards(zoneRegistry);   // (only the games that can be played: a game not ready yet has no card and no empty place)
    wrap.dataset.count = String(cards.length);
    cards.forEach((c) => {
      const b = el('button', 'gamecard', icon(c.glyph) + '<strong>' + c.title + '</strong><small>可以玩</small>');
      b.type = 'button'; b.setAttribute('role', 'listitem'); b.dataset.game = c.id; b.dataset.status = c.status;
      b.onclick = () => { say([c.voiceTitle], false); show({ view: 'game', game: c.id }, 'push'); };
      wrap.append(b);
    });
    $('choices').append(wrap);
    const n = notSavingNote(); if (n) $('choices').append(n);
  }

  // the puzzle draws its own screens (pictures, piece counts, the board); every screen of it is still the zone's, so its clear() must not end the zone
  function renderPuzzle() {
    if (!MG.puzzleUI) { clear('拼圖', '', []); return; }
    const keep = (f) => (...a) => { const was = rendering; rendering = true; try { return f(...a); } finally { rendering = was; } };
    MG.puzzleUI.open({ clear: keep(clear), say: (ids) => say(ids, false), back: () => show({ view: 'zone' }, 'push'), toMap: leaveToMap });
  }

  function renderGame() {
    clear('色彩倒水', '把相同的水倒在一起。', ['ui.ws.pick']);
    if (LE.coach) LE.coach.calm();   // the list says to pick a level; the goal of the game is said inside a level
    if (!(LE.scene && LE.scene.ensure('games', ['ui.ws.pick']))) say(spoken, false);
    backRow([{ glyph: 'svg:arrow-back', label: '小遊戲專區', fn: () => show({ view: 'zone' }, 'push'), id: 'gamesback' }]);
    const snap = progress().snapshot();
    const tiers = el('div', 'tiers'); tiers.setAttribute('role', 'group'); tiers.setAttribute('aria-label', '難度');
    Z().tierButtons(WS.catalog, snap).forEach((t) => {
      const b = el('button', 'tierbtn' + (t.tier === tier ? ' on' : ''), icon(t.glyph) + '<strong>' + t.name + '</strong><small>' + t.done + ' / ' + t.total + '</small>');
      b.type = 'button'; b.dataset.tier = t.tier; b.setAttribute('aria-pressed', t.tier === tier ? 'true' : 'false');
      b.onclick = () => { tier = t.tier; show({ view: 'game', game: 'watersort' }, 'none'); };
      tiers.append(b);
    });
    let endlessCard = null;
    if (WS.endless && MG.watersortUI) {
      // the keep-playing road: a picture and the number of the level in hand (no words)
      const n = endless().level();
      const eb = el('button', 'endlessbtn', '<span class="gicon" aria-hidden="true">' + LE.glyphs.html('svg:game-water', 'icon.water-endless') + '</span>' + '<span class="lnum">' + n + '</span>');
      eb.type = 'button'; eb.id = 'endlessbtn'; eb.setAttribute('aria-label', '一直玩，第' + n + '關');
      eb.onclick = () => show({ view: 'level', game: 'watersort', levelId: 'endless' }, 'push');
      endlessCard = eb;
    }
    $('choices').append(tiers);
    if (endlessCard) $('choices').append(endlessCard);   // one big card between the four difficulties and the levels
    const grid = el('div', 'levelgrid'); grid.setAttribute('role', 'list');
    Z().levelCards(WS.catalog, snap, tier).forEach((c) => {
      const label = '第' + c.number + '關，' + (c.state === 'done' ? '已完成' + (c.best !== null ? '，最佳' + c.best + '步' : '') : c.state === 'open' ? '可以玩' : '還沒開，先完成前一關');
      const b = el('button', 'levelcard ' + c.state, '<span class="lnum">' + c.number + '</span>' +
        (c.state === 'done' ? icon('svg:check') : c.state === 'locked' ? icon('svg:lock') : '') +
        (c.best !== null ? '<small>最佳 ' + c.best + ' 步</small>' : ''));
      b.type = 'button'; b.setAttribute('role', 'listitem'); b.setAttribute('aria-label', label); b.dataset.level = c.id; b.dataset.state = c.state;
      b.onclick = () => {
        if (c.state === 'locked') { $('feedback').textContent = '先完成前一關，這一關就會打開。'; say(['ui.ws.locked'], false); return; }
        show({ view: 'level', game: 'watersort', levelId: c.id }, 'push');
      };
      grid.append(b);
    });
    $('choices').append(grid);
    const n = notSavingNote(); if (n) $('choices').append(n);
  }

  function renderLevel(levelId) {
    const snap = progress().snapshot();
    if (levelId === 'endless' && WS.endless && MG.watersortUI && MG.watersortUI.openEndless) {
      tier = tier || 'beginner';
      MG.watersortUI.openEndless(endless(), { progress: progress(), back: () => show({ view: 'game', game: 'watersort' }, 'push'), toZone: () => show({ view: 'zone' }, 'push'), toMap: leaveToMap, next: () => show({ view: 'level', game: 'watersort', levelId: 'endless' }, 'replace'), clear: clear });
      return;
    }
    if (!Z().canOpen(WS.catalog, snap, levelId)) { current = { view: 'game', game: 'watersort' }; renderGame(); setHash(current, true); return; }
    tier = Z().tierOf(WS.catalog, levelId) || tier;
    if (MG.watersortUI && MG.watersortUI.open) {
      MG.watersortUI.open(levelId, { progress: progress(), back: () => show({ view: 'game', game: 'watersort' }, 'push'), toZone: () => show({ view: 'zone' }, 'push'), toMap: leaveToMap, next: (id) => show({ view: 'level', game: 'watersort', levelId: id }, 'replace'), clear: clear });
    } else {
      clear('色彩倒水', '第 ' + (WS.catalog.get(levelId).index) + ' 關', []);
      backRow([{ glyph: 'svg:arrow-back', label: '回關卡', fn: () => show({ view: 'game', game: 'watersort' }, 'push'), id: 'gamesback' }]);
      $('visual').textContent = '棋盤還沒接上。';
    }
  }
  const Z = () => MG.zoneModel;

  // ---- browser back / forward and typed addresses ----
  window.addEventListener('hashchange', () => {
    if (suppress > 0) { suppress--; return; }
    const route = MG.router.parse(location.hash, known);
    if (route) show(route, route.view === 'zone' ? 'replace' : 'none');   // (an address of a game that is not here, like the tangram, is made #games)
    else if (active) leaveToMap();
  });

  // the main screen calls this from clear(): any other screen means the zone is over (unless we are the one drawing)
  function onClear() { if (!rendering) deactivate(); }

  // the map button
  function bind() {
    const b = document.querySelector('[data-games-place]');
    if (!b) return;
    const g = b.querySelector('.gicon'); if (g) g.innerHTML = LE.glyphs.html('svg:game-house', LE.artMap.place('games'));
    b.onclick = (e) => LE.placeSelect.tap('games', open, e.detail === 0);
  }
  bind();
  // an address typed or reloaded with #games
  { const r = MG.router.parse(location.hash, known); if (r) show(r, 'replace'); }

  return { open: open, show: show, onClear: onClear, deactivate: deactivate, isActive: () => active, progress: progress };
})();
MG.zone = zone;
