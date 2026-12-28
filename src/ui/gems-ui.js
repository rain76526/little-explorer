/* UI: the six wisdom gems and the wisdom tree. All rules are in src/domain/gems.js (what earns a gem, once only, the tree
   rule); this file only draws and plays them.
   - the gem row in the header (#gemrow): six gems, owned = colour, not yet = grey outline; a tap opens the tree page and says
     what she has found;
   - the tree page: the tree with one more branch lit per gem; with all six gems a glowing button starts the finale (the six
     gems fly to their branches one by one, each says its name, then the tree is restored: once, saved);
   - celebrate(): the gem she has just earned appears large in the middle, is named aloud, and flies into its place in the row.
     When the story flow has a ceremony of its own (LE.sceneHooks.ceremony === true) that show is not done here: celebrate
     is then quiet (the row lights, a short pulse) and LE.sceneHooks.onChapterComplete({ chapterId, gemId, container }) draws
     the last two beats instead: the gem goes into the tree, the row lights. It writes nothing: the gem is already saved by the
     win, the ceremony flag is written by the player that runs the show (store.markCeremonyDone).
     LE.sceneHooks.onTaskComplete(ctx) is the entry for the scene screens (ctx.result is the settle result; ctx.container the
     reward box; ctx.narrated true when the scene already said the gem sentence) and returns a Promise.
   Pictures: assets/art/icons/icon.gem-<id>[-empty].webp and assets/art/tree/tree.stage-<0..6>.webp when they exist; the
   drawn gems (glyphs.js) and a drawn tree are the fallback.
   Classic script: shares the page's top-level names (state, store, save, say, clear, $, iconButton, welcome, motion ...). */
(function () {
  'use strict';
  const G = LE.gems;
  const gemArt = (id, owned) => LE.artMap.icon('gem-' + id + (owned ? '' : '-empty'));
  const gemMarkup = (id, owned) => LE.glyphs.html(['svg', 'gem-' + id + (owned ? '' : '-empty')].join(':'), gemArt(id, owned));
  const calm = () => !(typeof motion !== 'undefined' && motion.motionOn && motion.motionOn());
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // a gem the ceremony is still showing is drawn as not found yet in the rows, until the ceremony lights it
  let hold = null;
  const mine = () => G.view(state).map((g) => (g.id === hold ? Object.assign({}, g, { owned: false }) : g));
  const ceremonyOn = () => !!(LE.sceneHooks && LE.sceneHooks.ceremony === true);

  // ---- the row in the header ----
  function refresh() {
    const row = document.getElementById('gemrow');
    if (!row) return;
    const v = mine(), n = v.filter((g) => g.owned).length;
    row.innerHTML = v.map((g) => '<span class="gem' + (g.owned ? ' got' : '') + '" data-gem="' + g.id + '">' + gemMarkup(g.id, g.owned) + '</span>').join('');
    sceneRow(v);
    row.setAttribute('aria-label', '智慧寶石，' + (n ? v.filter((g) => g.owned).map((g) => g.name).join('、') : '還沒有') + '。點一下看智慧之樹');
  }
  // a scene covers the header: the same six in the scene's HUD (display only), made when the scene appears
  function sceneRow(v) {
    const hud = document.getElementById('scene-hud');
    if (!hud) return;
    let r = hud.querySelector('.scene-gems');
    if (!r) { r = document.createElement('span'); r.className = 'scene-gems'; r.setAttribute('aria-hidden', 'true'); hud.prepend(r); }
    r.innerHTML = v.map((g) => '<span class="gem' + (g.owned ? ' got' : '') + '" data-gem="' + g.id + '">' + gemMarkup(g.id, g.owned) + '</span>').join('');
  }
  // the slot she can see: in a scene the scene's HUD row (it covers the header), else the header row
  const visibleSlot = (id) => {
    const sc = document.querySelector('.scene-gems [data-gem="' + id + '"]');
    if (sc && sc.offsetWidth > 0) return sc;
    return document.getElementById('scene') ? null : document.querySelector('#gemrow [data-gem="' + id + '"]');   // a scene covers the header: nothing to fly to there
  };
  function openFromRow() {
    const v = mine().filter((g) => g.owned);
    // her first tap says what she has; the page it opens says what to do next
    say(v.length ? ['ui.gems.have'].concat(v.map((g) => 'gem.name.' + g.id)) : ['ui.gems.none'], false);
    showTree(true);
  }

  // ---- the tree ----
  const SLOTS = { math: [62, 92], cognition: [150, 44], language: [238, 92], social: [48, 172], nature: [252, 172], creative: [150, 124] };
  const COLORS = { math: '#ef4b4b', cognition: '#4b8def', language: '#f5cf3b', social: '#f07ab0', nature: '#4cc26b', creative: '#a56bf0' };
  function treeDrawn(lit) {
    const branches = G.GEM_IDS.map((id) => '<path d="M150 178 L' + SLOTS[id][0] + ' ' + SLOTS[id][1] + '" stroke="#7a4f26" stroke-width="9" stroke-linecap="round" fill="none"/>').join('');
    const slots = G.GEM_IDS.map((id) => {
      const p = SLOTS[id], on = lit.indexOf(id) !== -1;
      return '<g data-slot="' + id + '" class="' + (on ? 'lit' : 'dim') + '"><circle cx="' + p[0] + '" cy="' + p[1] + '" r="22" fill="' + (on ? COLORS[id] : '#f1efe8') + '" stroke="' + (on ? '#fff' : '#b3b3b3') + '" stroke-width="' + (on ? 5 : 3) + '"' + (on ? '' : ' stroke-dasharray="6 4"') + '/></g>';
    }).join('');
    return '<svg class="treedraw" viewBox="0 0 300 300" role="img" aria-label="智慧之樹"><path d="M138 292 L146 170 L154 170 L162 292 Z" fill="#8a5a2b"/>' + branches + '<circle cx="150" cy="150" r="70" fill="#559b76" opacity=".35"/>' + slots + '</svg>';
  }
  // stage 0..6 (one more gem lit each); 'restored' = the finished tree after the finale. The canopy of the later pictures
  // reaches the edge of the picture, so the box around it (.treepic) keeps room and never crops.
  function treeMarkup(lit, stage, restored) {
    const f = LE.glyphs.artFile(LE.artMap.tree(restored ? 'restored' : stage));
    return f ? '<img class="art treeimg" src="' + f.file + '" width="' + f.w + '" height="' + f.h + '" alt="智慧之樹" decoding="async" draggable="false" data-stage="' + (restored ? 'restored' : stage) + '">' : treeDrawn(lit);
  }
  let token = 0;
  function showTree(fromRow) {
    token++;
    const n = G.count(state), full = G.complete(state), done = G.restored(state);
    // once the finale is in the game (the cloud house), the tree is lit by its ending and not by a button here: she is sent to the cloud house
    // (the cloud house is only there once the six chapters are done: six gems from the old way, with chapters still to play, are sent to the place that is next)
    const hasFinale = full && !done && !!(LE.stories && LE.stories.chapter('final')) && !!LE.storyFlow;
    const cloud = hasFinale && LE.storyFlow.finaleReady(state);
    const cur = hasFinale && !cloud ? LE.storyFlow.currentMainline(state) : null;
    const follow = cur && cur.mode === 'story' && LE.voiceLines.has('guide.follow.' + cur.placeId) ? cur : null;
    const nextText = follow ? LE.voiceLines.textOf('guide.follow.' + follow.placeId) : '';
    const ids = ['ui.tree.title'].concat(done ? ['ui.tree.again'] : cloud ? ['ui.tree.cloud'] : follow ? ['guide.follow.' + follow.placeId] : full ? ['ui.tree.ready'] : ['ui.tree.locked']);
    clear('智慧之樹', done ? '智慧之樹亮起來了！' : cloud ? '六顆寶石都找到了！去雲屋看看。' : follow ? nextText : full ? '寶石都找到了！按發光的按鈕。' : '去玩遊戲，找齊六顆寶石。', fromRow ? [] : ids);
    const lit = G.GEM_IDS.filter((id) => G.owned(state, id));
    const box = document.createElement('div');
    box.id = 'treebox'; box.className = 'treebox' + (done ? ' restored' : '');
    box.innerHTML = '<div class="treepic">' + treeMarkup(lit, G.treeStage(state), done) + '</div>';
    const row = document.createElement('div');
    row.className = 'treegems';
    mine().forEach((g) => {
      const b = document.createElement('button');
      b.className = 'treegem' + (g.owned ? ' got' : ''); b.dataset.gem = g.id;
      b.setAttribute('aria-label', g.name + (g.owned ? '' : '（還沒找到）'));
      b.innerHTML = gemMarkup(g.id, g.owned);
      b.onclick = () => say(g.owned ? ['gem.name.' + g.id] : ['ui.tree.locked'], false);
      row.append(b);
    });
    box.append(row);
    $('visual').append(box);
    try { box.scrollIntoView({ block: 'center', behavior: 'auto' }); } catch (e) { /* stays where it is */ }
    if (fromRow) say(ids, false); // after what she has found (said by the row)
    if (full && !done && !cloud && !follow) {
      const go = document.createElement('button');
      go.className = 'treego'; go.id = 'treego';
      go.setAttribute('aria-label', '讓智慧之樹亮起來');
      go.innerHTML = '<span class="ib">' + gemMarkup('creative', true) + '</span>讓樹亮起來';
      go.onclick = () => finale(go);
      $('choices').append(go);
    }
    openingButton();
    iconButton('回村莊', 'map', 'svg:arrow-back', welcome, 'ib-map');
  }
  // the opening story again: the picture of its first scene with a play mark (a tap on it is the asking; nothing is written)
  function openingButton() {
    if (!LE.opening || !LE.storyOpening) return;
    const first = LE.storyOpening.beats()[0], files = (LE.art && LE.art.files) || {};
    const id = first.image[window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape'];
    const b = document.createElement('button');
    b.id = 'openingbtn'; b.className = 'openingbtn';
    b.setAttribute('aria-label', '再看一次開場故事');
    b.innerHTML = (files[id] ? '<img src="' + files[id].file + '" alt="" draggable="false" loading="lazy">' : '') + '<span class="playmark" aria-hidden="true"></span>';
    b.onclick = () => { LE.opening.replay(); };
    $('choices').append(b);
  }
  // The six gems go to their branches one by one (the name of each is said); then the tree is restored, once, saved.
  async function finale(go) {
    if (go.disabled) return;
    if (!store.canSettle()) { say(['ui.tree.nosave'], false); return; }
    go.disabled = true;
    const mineToken = ++token, alive = () => mineToken === token && document.getElementById('treebox');
    const lit = [];
    for (const id of G.GEM_IDS) {
      if (!alive()) return;
      const btn = document.querySelector('.treegem[data-gem="' + id + '"]');
      if (btn) btn.classList.add('flying');
      say(['gem.name.' + id], false);
      await sleep(calm() ? 700 : 1300);
      if (!alive()) return;
      lit.push(id);
      const pic = document.querySelector('#treebox .treepic');
      if (pic) pic.innerHTML = treeMarkup(lit, lit.length);
      if (btn) { btn.classList.remove('flying'); btn.classList.add('placed'); }
    }
    const r = G.restoreTree(state, new Date().toISOString());
    if (r.ok) { state = r.state; save(); }
    say(['ui.tree.done'], false);
    await sleep(calm() ? 900 : 1800);
    if (alive()) showTree(false);
  }

  // ---- a gem has just been earned ----
  // Returns a Promise that is resolved when she has flown into the row (never later than 4 s, so nothing waits on it for ever).
  function celebrate(id, opts) {
    opts = opts || {};
    if (opts.quiet === undefined ? (ceremonyOn() && !!G.chapterOfGem(id)) : opts.quiet) return quiet(id);   // a gem no chapter owns has no ceremony: the old show
    refresh();
    const slot = visibleSlot(id);
    if (slot) slot.classList.add('arriving');
    let box = opts.container || document.getElementById('scene-reward') || document.getElementById('gem-reward');
    let made = false;
    if (!box) { box = document.createElement('div'); box.id = 'gem-reward'; box.className = 'gemreward'; box.setAttribute('aria-live', 'polite'); document.body.append(box); made = true; }
    box.hidden = false;
    const big = document.createElement('div');
    big.className = 'gembig'; big.dataset.gem = id;
    big.innerHTML = gemMarkup(id, true) + '<span class="sr-only">' + G.NAMES[id] + '</span>';
    box.append(big);
    if (!opts.narrated) say(['scene.reward.gem.' + id], false);
    return new Promise((resolve) => {
      let over = false;
      const end = () => {
        if (over) return; over = true;
        big.remove(); if (made) box.remove();
        if (slot) { slot.classList.remove('arriving'); slot.classList.add('pulse'); setTimeout(() => slot.classList.remove('pulse'), 700); }
        resolve();
      };
      const guard = setTimeout(end, 4000);
      const fly = () => {
        const to = slot && slot.getBoundingClientRect(), from = big.getBoundingClientRect();
        if (calm() || !to || !to.width || !big.animate) { end(); clearTimeout(guard); return; }
        const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2), k = to.width / from.width;
        const a = big.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')', opacity: 1 }], { duration: 700, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = () => { clearTimeout(guard); end(); }; a.oncancel = () => { clearTimeout(guard); end(); };
      };
      setTimeout(fly, calm() ? 1000 : 1500);
    });
  }
  // the row lights and the slot pulses; no big gem in the middle (the story's ceremony shows it)
  function quiet(id) {
    if (hold === id) hold = null;
    refresh();
    const slot = visibleSlot(id);
    if (slot) { slot.classList.add('pulse'); setTimeout(() => slot.classList.remove('pulse'), 700); }
    return sleep(calm() ? 100 : 400);
  }

  // ---- the last two beats of a chapter's ceremony: the gem goes into the tree, the row lights ----
  const running = {};
  function onChapterComplete(ctx) {
    const id = ctx && ctx.gemId;
    if (!G.isGemId(id)) return Promise.resolve();
    if (running[id]) return running[id];
    hold = id; refresh();
    const others = G.GEM_IDS.filter((g) => g !== id && G.owned(state, g));
    const stage = G.count(state);
    let box = ctx.container, made = false;
    if (!box) { box = document.createElement('div'); box.id = 'gem-ceremony'; box.className = 'gemceremony'; box.setAttribute('aria-live', 'polite'); document.body.append(box); made = true; }
    box.hidden = false;
    const wrap = document.createElement('div');
    wrap.className = 'gemtree'; wrap.dataset.gem = id;
    wrap.innerHTML = '<div class="treepic">' + treeMarkup(others, Math.max(0, stage - 1)) + '</div><div class="gembig ceremony" data-gem="' + id + '">' + gemMarkup(id, true) + '<span class="sr-only">' + G.NAMES[id] + '</span></div>';
    box.append(wrap);
    if (!ctx.narrated) say(['gem.name.' + id], false);
    const big = wrap.querySelector('.gembig'), pic = wrap.querySelector('.treepic');
    running[id] = new Promise((resolve) => {
      let over = false;
      const end = () => {
        if (over) return; over = true;
        wrap.remove(); if (made) box.remove();
        if (hold === id) hold = null;
        refresh();
        const slot = visibleSlot(id);
        if (slot) { slot.classList.add('pulse'); setTimeout(() => slot.classList.remove('pulse'), 700); }
        delete running[id];
        resolve();
      };
      const guard = setTimeout(end, 5000);
      const put = () => {   // the gem is in the tree: the picture of one more gem, a short glow
        pic.innerHTML = treeMarkup(G.GEM_IDS.filter((g) => G.owned(state, g)), stage);
        wrap.classList.add('glow'); big.hidden = true;
        setTimeout(() => { clearTimeout(guard); end(); }, calm() ? 600 : 900);
      };
      const fly = () => {
        const to = pic.getBoundingClientRect(), from = big.getBoundingClientRect();
        if (calm() || !to.width || !big.animate) { put(); return; }
        const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height * 0.35 - (from.top + from.height / 2);
        const a = big.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.55)', opacity: 1 }], { duration: 800, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = put; a.oncancel = put;
      };
      setTimeout(fly, calm() ? 500 : 900);
    });
    return running[id];
  }
  // ---- the whole ceremony of a finished chapter: give, take (the gem flies to the tree), set (rules: src/ui/ceremony-core.js) ----
  // The villager thanks her and brings out the gem; she takes it and it flies to the tree (a picture button shortens the flight);
  // the gem is set in the tree and the mayor says what comes next. Every beat waits for its voice. Only a show that ran to the
  // end writes the flag (store.markCeremonyDone); a page closed half way writes nothing and the show is played again.
  // It gives no gem, no star, no coin: the win has done that. Resolves { played, completed, saved }.
  let show = null;
  const files = () => (LE.art && LE.art.files) || {};
  const artImg = (id, cls) => { const f = files()[id]; return f ? '<img class="' + cls + '" src="' + f.file + '" width="' + f.w + '" height="' + f.h + '" alt="" decoding="async" draggable="false">' : ''; };
  const artSize = (id) => { const f = files()[id]; return f ? { w: f.w, h: f.h } : null; };
  // the child's picture in the set she wears now (the first set when that one is not drawn), or null
  function heroFrame(name) {
    if (!LE.heroWalk || !LE.outfit) return null;
    let set = null;
    try { set = LE.outfit.currentSet(state, (x) => !!(LE.hero && LE.hero.available && LE.hero.available(x))); } catch (e) { set = null; }
    return [set, LE.heroWalk.BASE_SET].filter(Boolean).map((x) => LE.heroWalk.frameId(x, name)).filter((i) => files()[i])[0] || null;
  }
  // everything the whole-screen ceremony needs; null when a picture it cannot do without is missing (the simple view is shown then)
  function fullArt(ch) {
    const sc = LE.scenes && LE.scenes.byNpc(ch.npcId);
    if (!sc || !LE.ceremonyLayout) return null;
    const v = sc.npc.poses.happy, t = { land: 'scene.wisdom-tree.land', port: 'scene.wisdom-tree.port' }, m = { happy: 'npc.mayor.happy', talk: 'npc.mayor.talk' };
    if (!artSize(v) || !artSize(t.land) || !artSize(t.port) || !artSize(m.happy)) return null;
    const bg = { land: sc.bg.land, port: sc.bg.port };
    return { sc: sc, villager: v, tree: t, mayor: files()[m.talk] ? m : { happy: m.happy, talk: m.happy }, bg: bg, name: sc.npc.name };
  }

  // The whole-screen ceremony (opaque): stage A is the chapter's scene with the villager and the child, stage B the wisdom tree.
  // Positions come from LE.ceremonyLayout.plan (pure, tested); this only draws them. Returns { el, hooks, skipBtn, relayout }.
  function fullView(ch, art, id, others) {
    const box = document.createElement('div');
    box.id = 'gem-ceremony'; box.className = 'gemceremony ceremony-show cer-full'; box.setAttribute('aria-live', 'polite'); box.dataset.chapter = ch.id; box.dataset.beat = 'give'; box.dataset.view = 'a';
    const heroStand = heroFrame('stand');
    box.innerHTML =
      '<div class="cer-a"><div class="cer-bg" aria-hidden="true"></div>' +
        '<div class="cer-fig cer-villager" aria-hidden="true">' + artImg(art.villager, 'cer-pic') + '</div>' +
        '<div class="cer-fig cer-hero" aria-hidden="true">' + (heroStand ? artImg(heroStand, 'cer-pic') : '') + '</div></div>' +
      '<div class="cer-b" hidden><div class="cer-back" aria-hidden="true"></div><div class="cer-tree" aria-hidden="true"></div><div class="cer-gems" aria-hidden="true"></div>' +
        '<div class="cer-fig cer-mayor" aria-hidden="true" hidden>' + artImg(art.mayor.talk, 'cer-pic') + '</div></div>' +
      '<div class="cer-gem gembig" data-gem="' + id + '" hidden>' + gemMarkup(id, true) + '<span class="sr-only">' + G.NAMES[id] + '</span></div>' +
      '<div class="cer-box"><span class="cer-name"></span><p class="cer-text"></p></div>' +
      '<button type="button" class="cer-replay" aria-label="整段從頭再看一次">' + LE.glyphs.html('svg:say-again') + '</button>' +
      '<button type="button" class="cer-skip" aria-label="跳過這一段">' + LE.glyphs.html('svg:skip-talk') + '</button>';
    const q = (c) => box.querySelector(c);
    const A = q('.cer-a'), B = q('.cer-b'), bgA = q('.cer-bg'), vil = q('.cer-villager'), hero = q('.cer-hero'), gemEl = q('.cer-gem'), boxEl = q('.cer-box'), nameEl = q('.cer-name'), textEl = q('.cer-text'), may = q('.cer-mayor'), gemsB = q('.cer-gems'), treeEl = q('.cer-tree'), backEl = q('.cer-back'), skip = q('.cer-skip'), replay = q('.cer-replay');
    const idx = G.GEM_IDS.indexOf(id);
    let phase = 'give', lines = 0, timers = [], P = null, side = 'a', pos = 'from';
    const at = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const px = (e, r) => { e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; e.style.width = r.w + 'px'; e.style.height = r.h + 'px'; };
    const artFor = () => ({ villager: artSize(art.villager), hero: heroStand ? artSize(heroStand) : null, mayor: artSize(art.mayor.talk), tree: { land: artSize(art.tree.land), port: artSize(art.tree.port) } });
    const gemAt = (c, size, glide) => {
      gemEl.style.transition = glide && !calm() ? 'left ' + glide + 'ms ease-in-out, top ' + glide + 'ms ease-in-out' : 'none';
      gemEl.style.width = size + 'px'; gemEl.style.height = size + 'px'; gemEl.style.left = (c.x - size / 2) + 'px'; gemEl.style.top = (c.y - size / 2) + 'px';
    };
    function gemPlace() {   // where the gem is now, for the size of the screen now
      if (!P) return;
      if (side === 'a') gemAt(pos === 'up' ? P.a.up : pos === 'to' ? P.a.to : P.a.from, P.a.gem, 0);
      else gemAt(pos === 'drop' ? { x: P.b.slots[idx].x, y: Math.max(P.b.gem(idx) / 2 + 4, P.b.img.y + P.b.gem(idx) * 0.6) } : P.b.slots[idx], P.b.gem(idx), 0);
    }
    function layout() {
      const W = innerWidth, H = innerHeight;
      P = LE.ceremonyLayout.plan(W, H, artFor());
      const bgId = (P.b.kind === 'port' ? art.bg.port : art.bg.land) || art.bg.land || art.bg.port, f = bgId && files()[bgId];
      bgA.style.backgroundImage = f ? 'url("' + f.file + '")' : 'none';
      px(vil, P.a.villager); if (P.a.hero) px(hero, P.a.hero);
      const t = files()[art.tree[P.b.kind]];
      treeEl.innerHTML = '<img class="cer-pic" src="' + t.file + '" alt="" draggable="false">'; px(treeEl, P.b.img);
      backEl.style.backgroundImage = 'url("' + t.file + '")';
      px(may, P.b.mayor); px(skip, side === 'a' ? P.a.skip : P.b.skip); px(replay, side === 'a' ? P.a.replay : P.b.replay);
      gemsB.innerHTML = others.map((g) => { const i = G.GEM_IDS.indexOf(g), s = P.b.slots[i], d = P.b.gem(i); return '<span class="cer-slotgem" data-gem="' + g + '" style="left:' + (s.x - d / 2) + 'px;top:' + (s.y - d / 2) + 'px;width:' + d + 'px;height:' + d + 'px">' + gemMarkup(g, true) + '</span>'; }).join('');
      const r = side === 'a' ? P.a.box : P.b.board;
      boxEl.style.left = r.x + 'px'; boxEl.style.top = r.y + 'px'; boxEl.style.width = r.w + 'px'; boxEl.style.height = r.h + 'px';
      boxEl.classList.toggle('on-board', side === 'b');
      gemPlace(); fitText();
    }
    // the words grow with the screen (18 px on a phone, about 26 px at 1024 wide, 28 at most); a long sentence still shrinks to fit its box
    function fitText() {
      let n = Math.max(18, Math.min(28, innerWidth * 0.026));
      textEl.style.fontSize = n + 'px'; nameEl.style.fontSize = Math.max(17, Math.min(23, innerWidth * 0.02)) + 'px';
      for (let k = 0; k < 14 && (textEl.scrollHeight > boxEl.clientHeight - (side === 'a' ? 22 : 6)) && n > 12; k++) { n -= 1; textEl.style.fontSize = n + 'px'; }
    }
    function view(v) { side = v; box.dataset.view = v; A.hidden = v !== 'a'; B.hidden = v !== 'b'; layout(); }
    const onResize = () => layout();
    addEventListener('resize', onResize);
    const showBox = (on) => { boxEl.hidden = !on; };
    const hooks = {
      give() {
        timers.forEach(clearTimeout); timers = []; lines = 0; hero.querySelector('img') && hero.querySelector('img').classList.remove('wait');
        const stand = heroFrame('stand'), him = stand && hero.querySelector('img'), sf = stand && files()[stand]; if (him && sf) him.src = sf.file;   // (a show run again: she stands again as at the start)
        may.hidden = true; gemEl.classList.remove('lit'); treeEl.classList.remove('glow');
        phase = 'give'; box.dataset.beat = 'give'; side = 'a'; pos = 'from'; nameEl.textContent = art.name; showBox(false); view('a');
        gemEl.hidden = false; gemEl.classList.add('pop'); sfx.play('sfx.beat.bell');
      },
      take() {
        phase = 'take'; box.dataset.beat = 'take'; textEl.textContent = ''; showBox(false);
        timers.forEach(clearTimeout); timers = [];
        const cheer = heroFrame('cheer'), im = cheer && hero.querySelector('img'), f = cheer && files()[cheer];
        if (im && f) im.src = f.file;
        sfx.play('sfx.feedback.success');
        if (calm()) { pos = 'drop'; view('b'); pos = 'slot'; gemPlace(); return; }
        pos = 'to'; gemPlace();   // (she holds it)
        at(60, () => { pos = 'up'; gemAt(P.a.up, P.a.gem, 1100); });
        at(1500, () => { view('b'); pos = 'drop'; gemPlace(); });
        at(1800, () => { pos = 'slot'; gemAt(P.b.slots[idx], P.b.gem(idx), 1500); });
      },
      set() {
        timers.forEach(clearTimeout); timers = [];
        phase = 'set'; box.dataset.beat = 'set';
        if (side !== 'b') view('b');
        pos = 'slot'; gemAt(P.b.slots[idx], P.b.gem(idx), 0);
        gemEl.classList.add('lit'); treeEl.classList.add('glow'); may.hidden = false; nameEl.textContent = '栗栗'; showBox(!!textEl.textContent);
        sfx.play('sfx.beat.bell');
      },
      line(i, line) {
        const t = [].concat((line && (line.ids || line.id)) || []).map((x) => (LE.voiceLines && LE.voiceLines.textOf(x)) || '').join('');
        textEl.textContent = t; showBox(!!t); if (t) fitText();
        if (phase === 'give') { lines += 1; if (lines === 2) { pos = 'to'; gemAt(P.a.to, P.a.gem, 1400); } }   // the second sentence: "it is yours" - the gem goes to her hands
        if (phase === 'give' && lines === 1) { const im = hero.querySelector('img'); if (im) im.classList.add('wait'); }
      }
    };
    return { el: box, hooks: hooks, skipBtn: skip, replayBtn: replay, dispose() { timers.forEach(clearTimeout); removeEventListener('resize', onResize); } };
  }

  // The simple view (a picture of the show is missing): the tree and the gem on a plain screen, no characters; never an emoji.
  function simpleView(ch, id, others, stage) {
    const box = document.createElement('div');
    box.id = 'gem-ceremony'; box.className = 'gemceremony ceremony-show'; box.setAttribute('aria-live', 'polite'); box.dataset.chapter = ch.id; box.dataset.beat = 'give';
    box.innerHTML = '<div class="gemtree" data-gem="' + id + '"><div class="treepic">' + treeMarkup(others, Math.max(0, stage - 1)) + '</div>' +
      '<div class="gembig ceremony" data-gem="' + id + '" hidden>' + gemMarkup(id, true) + '<span class="sr-only">' + G.NAMES[id] + '</span></div></div>' +
      '<div class="cer-cap" aria-hidden="true"></div>' +
      '<button type="button" class="cer-skip" hidden aria-label="快一點，把寶石放上樹"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 10 L22 24 L8 38 Z M22 10 L36 24 L22 38 Z" fill="currentColor"/></svg></button>';
    const wrap = box.querySelector('.gemtree'), big = box.querySelector('.gembig'), pic = box.querySelector('.treepic'), cap = box.querySelector('.cer-cap'), skip = box.querySelector('.cer-skip');
    let anim = null;
    return { el: box, skipBtn: skip, dispose() {}, hooks: {
      give() { box.dataset.beat = 'give'; big.hidden = false; sfx.play('sfx.beat.bell'); },
      take() {
        box.dataset.beat = 'take'; cap.textContent = ''; skip.hidden = false; sfx.play('sfx.feedback.success');
        const to = pic.getBoundingClientRect(), from = big.getBoundingClientRect();
        if (calm() || !to.width || !big.animate) return;
        const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height * 0.35 - (from.top + from.height / 2);
        anim = big.animate([{ transform: 'none' }, { transform: 'scale(1.35)', offset: 0.2 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.55)' }], { duration: 2600, delay: 500, easing: 'ease-in-out', fill: 'forwards' });
      },
      set() {
        box.dataset.beat = 'set'; skip.hidden = true;
        if (anim) { try { anim.cancel(); } catch (e) { /* gone */ } anim = null; }
        big.hidden = true; pic.innerHTML = treeMarkup(G.GEM_IDS.filter((g) => G.owned(state, g)), stage);
        wrap.classList.add('glow'); sfx.play('sfx.beat.bell');
      },
      line(i, line) { const ids = [].concat((line && (line.ids || line.id)) || []); cap.textContent = ids.map((x) => (LE.voiceLines && LE.voiceLines.textOf(x)) || '').join(''); }
    } };
  }

  // what the mayor says last: where to go now, by the save (the first chapter not finished yet, else the tree), not by the chapter just finished
  function nextIds(chapterId) {
    try { return LE.storyNext && LE.storyFlow ? LE.storyNext.idsFor(LE.storyFlow.nextAfter(state, chapterId)) : []; } catch (e) { return []; }
  }
  // The show starts when its pictures are there (a sentence must not be heard before the one who says it can be seen): every <img> loaded, but never more than 2 s - a picture that does not load does not stop the show.
  function picturesReady(el, maxMs) {
    const imgs = [...el.querySelectorAll('img')].filter((i) => !i.complete);
    if (!imgs.length) return Promise.resolve();
    return new Promise((res) => {
      let left = imgs.length, done = false;
      const fin = () => { if (done) return; done = true; res(); };
      setTimeout(fin, maxMs);
      imgs.forEach((i) => { const one = () => { left -= 1; if (left <= 0) fin(); }; i.addEventListener('load', one, { once: true }); i.addEventListener('error', one, { once: true }); });
    });
  }
  function runCeremony(chapterId) {
    if (show) return show.promise;
    const none = { played: false, completed: false, saved: null };
    const ch = LE.stories && LE.stories.chapter(chapterId);
    if (!ch || !LE.ceremonyCore || !G.isGemId(ch.gemId) || G.ceremonyPending(state).indexOf(chapterId) === -1 || !store.canSettle()) return Promise.resolve(none);
    const id = ch.gemId, others = G.GEM_IDS.filter((g) => g !== id && G.owned(state, g)), stage = G.count(state);
    hold = id; refresh();
    const art = fullArt(ch);
    const v = art ? fullView(ch, art, id, others) : simpleView(ch, id, others, stage);
    v.el.style.visibility = 'hidden';   // nobody is seen before the show has placed them (positions are set when its first beat begins)
    document.body.append(v.el);
    let handle = null;
    const start = () => { handle = LE.ceremonyCore.run(ch, {
      play: (ids, cb) => (typeof voice !== 'undefined' && voice && voice.play ? voice.play(ids, cb) : { via: 'none' }),
      stop: () => { if (typeof voice !== 'undefined' && voice && voice.stop) voice.stop(); },
      textOf: (i) => (LE.voiceLines && LE.voiceLines.textOf(i)) || '',
      setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t), now: () => Date.now(), hidden: () => document.hidden
    }, v.hooks, { next: nextIds(chapterId) }); v.el.style.visibility = ''; return handle.done; };
    v.skipBtn.onclick = () => { if (handle) handle.skipAll(); };
    if (v.replayBtn) v.replayBtn.onclick = () => { if (handle) handle.restart(); };
    show = { promise: null };
    show.promise = picturesReady(v.el, 2000).then(start).then((res) => {
      let saved = null;
      if (res.completed) { const r = store.markCeremonyDone(state, chapterId); if (r && r.ok && r.state) state = r.state; saved = r ? r.saved : null; }
      v.dispose(); v.el.remove(); show = null;
      if (hold === id) hold = null;
      refresh();
      const slot = visibleSlot(id);
      if (slot) { slot.classList.add('pulse'); setTimeout(() => slot.classList.remove('pulse'), 700); }
      return { played: true, completed: !!res.completed, saved };
    });
    return show.promise;
  }
  const sfx = LE.sfx || { play() { return false; } };
  // a ceremony that is owed: the first chapter that has one, or null
  const owedCeremony = () => (LE.sceneHooks.ceremony === true && !show && store.canSettle() && !document.querySelector('.sp-open') ? (G.ceremonyPending(state)[0] || null) : null);
  function resumeCeremony() { const c = owedCeremony(); return c ? runCeremony(c) : Promise.resolve({ played: false, completed: false, saved: null }); }

  // the page without the scene screens: called once after every settled win
  function afterWin(r) {
    if (r && r.gem && !(LE.sceneHooks && LE.sceneHooks.hooked)) celebrate(r.gem.id, {});
  }

  LE.sceneHooks = LE.sceneHooks || {};
  LE.sceneHooks.onTaskComplete = function (ctx) {
    const r = ctx && ctx.result;
    if (!r || !r.gem) return Promise.resolve();
    if (ceremonyOn() && r.chapterDone) {   // (chapterDone is only set for a gem a chapter owns)
      const hid = r.gem.id; hold = hid; refresh();
      setTimeout(() => { if (hold === hid && !running[hid]) { hold = null; refresh(); } }, 30000);   // the ceremony never came: do not keep her gem hidden
      return Promise.resolve();
    }   // the ceremony shows this one (onChapterComplete)
    return celebrate(r.gem.id, { container: ctx.container, narrated: !!ctx.narrated });
  };
  LE.sceneHooks.onChapterComplete = onChapterComplete;
  // the show is ours: a chapter's gem is no longer celebrated at the win, the ceremony brings it when she goes back to the village
  if (LE.ceremonyCore && LE.stories && !/[?&]story=off(&|$)/.test(location.search)) LE.sceneHooks.ceremony = true;   // ?story=off: no story flow, so no ceremony either (the gem is celebrated at the win, as before)
  LE.gemsUi = { refresh: refresh, showTree: showTree, celebrate: celebrate, afterWin: afterWin, onChapterComplete: onChapterComplete, runCeremony: runCeremony, resumeCeremony: resumeCeremony, owedCeremony: owedCeremony, ceremonyRunning: () => !!show };
  // the village comes first, the ceremony that is owed plays over it (a page that was closed half way plays it again here)
  const baseWelcome = window.welcome;
  window.welcome = function () { baseWelcome.apply(this, arguments); resumeCeremony(); };
  setTimeout(() => { if (!document.getElementById('scene')) resumeCeremony(); }, 1800);

  // the header row follows every change of the balance line, and a tap on it opens the tree
  const row = document.getElementById('gemrow');
  if (row) { row.onclick = openFromRow; row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFromRow(); } }; }
  const baseBalance = window.balance;
  window.balance = function () { baseBalance(); refresh(); };
  refresh();
  // a scene is built after this page loaded: give its HUD the gem row as soon as it appears
  new MutationObserver(() => { if (document.getElementById('scene-hud') && !document.querySelector('.scene-gems')) refresh(); }).observe(document.body, { childList: true });
})();
