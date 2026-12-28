/* UI: the ending of the game (rules and words: src/ui/finale-core.js, src/ui/finale-layout.js, the finale chapter in story-finale.js).
   When the last level of the cloud house is won the child goes back to the village and the ending plays over it, a whole opaque screen:
   the wisdom tree, 栗栗 (mayor), 奶油 (butter) and 霧絨 (mist) standing in the meadow;
     return   霧絨 holds the star seed and gives it back;  fly  the seed glides into the dark heart of the tree;
     light    the six gems in their recesses light up together;  badge  the explorer badge (badge.explorer) comes out, big;
     friends  the goodbyes; the ring in front of the tree glows (a tap on it lights the gems again).
   Every beat waits for its voice. Reduced motion: no flight, no pop - a cut from one picture to the next and the gems simply lit. The picture
   button (bottom right) shortens the flight only. Nothing is written until the last beat is over: then gems.restoreTree (once, saved) writes
   tree.restoredOn; a page closed half way writes nothing and plays the whole ending again next time. Only one ending plays at a time and only
   when the finale is owed: the finale chapter is done, all six gems are there, the tree is not restored, no chapter ceremony is owed.
   A picture of the show missing: a plain screen with the words (never an emoji).
   Classic script: shares the page's top-level names (state, store, save, welcome ...). */
(function () {
  'use strict';
  if (!(window.LE && LE.finaleCore && LE.finaleLayout && LE.gems && LE.stories && LE.storyFlow)) return;
  const G = LE.gems, files = () => (LE.art && LE.art.files) || {};
  const calm = () => !(typeof motion !== 'undefined' && motion.motionOn && motion.motionOn());
  const sfx = LE.sfx || { play() { return false; }, playBeat() { return false; } };
  const ART = { land: 'scene.wisdom-tree.land', port: 'scene.wisdom-tree.port', badge: 'badge.explorer', mayor: 'npc.mayor.talk', butter: 'npc.butter.talk', mist: 'npc.mist.talk' };
  const MIST_POSE = { happy: 'npc.mist.happy', puzzled: 'npc.mist.puzzled' };
  const sizeOf = (id) => { const f = files()[id]; return f ? { w: f.w, h: f.h } : null; };
  const img = (id, cls) => { const f = files()[id]; return f ? '<img class="' + cls + '" src="' + f.file + '" width="' + f.w + '" height="' + f.h + '" alt="" decoding="async" draggable="false">' : ''; };
  const gemMarkup = (id) => LE.glyphs.html(['svg', 'gem-' + id].join(':'), LE.artMap.icon('gem-' + id));
  const CROWD = { rabbit: 'npc.rabbit.happy', fox: 'npc.fox.happy', bear: 'npc.bear.happy', bird: 'npc.bird.happy', goat: 'npc.goat.happy' };
  // the child in the set she wears now, cheering (the first set when that one is not drawn); null without the walk module
  function heroCheer() {
    if (!LE.heroWalk || !LE.outfit) return null;
    let set = null;
    try { set = LE.outfit.currentSet(state, (x) => !!(LE.hero && LE.hero.available && LE.hero.available(x))); } catch (e) { set = null; }
    return [set, LE.heroWalk.BASE_SET].filter(Boolean).map((x) => LE.heroWalk.frameId(x, 'cheer')).filter((i) => files()[i])[0] || null;
  }
  // pictures made later by the artists (transparent, one each): the star leaf, the rainbow wind, the star seed; drawn stand-ins until they are in
  const FX = { leaf: 'fx.star-leaf', wind: 'fx.rainbow-wind', seed: 'fx.star-seed' };
  const LEAF_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4 C40 12 44 30 24 44 C4 30 8 12 24 4 Z" fill="#6fbf4a" stroke="#3f8a2c" stroke-width="2.5"/><path d="M24 10 V40" stroke="#3f8a2c" stroke-width="2" fill="none"/><path d="M24 18 l2.6 5.2 5.8.8-4.2 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.2-4 5.8-.8z" fill="#ffe27a" stroke="#e0a800" stroke-width="1"/></svg>';
  const fxImg = (key, cls) => (files()[FX[key]] ? img(FX[key], cls) : '');
  let show = null;

  function artOk() { return [ART.land, ART.port, ART.badge, ART.mayor, ART.butter, ART.mist].concat(Object.values(CROWD)).every((id) => !!files()[id]); }

  // ---- level 4: the rhythm of the rainbow wind (the speaker button of the level plays it again; the six places light up with the beats) ----
  function flash(slotId) {
    const el = document.querySelector('#visual [data-slot="' + slotId + '"]');
    if (!el) return;
    el.classList.add('beat-on'); setTimeout(() => el.classList.remove('beat-on'), calm() ? 500 : 320);
  }
  function playRhythm(pattern, done) {
    if (!sfx.playPattern) { if (done) done(); return null; }
    const p = sfx.playPattern(pattern, (i) => flash('beat-' + (i + 1)), { busy: () => !!(typeof voice !== 'undefined' && voice && voice.speaking && voice.speaking()) });
    p.done.then(() => { if (done) done(); });
    return p;
  }
  if (LE.storyUi && LE.storyUi.registerReplay) LE.storyUi.registerReplay('finale-rhythm', (o) => playRhythm((o.level.replay && o.level.replay.pattern) || ['drum', 'bell', 'clap', 'drum', 'clap', 'bell'], o.done));

  // ---- the whole-screen view ----
  function fullView() {
    const box = document.createElement('div');
    box.id = 'finale-ceremony'; box.className = 'gemceremony cer-full fin-show'; box.setAttribute('aria-live', 'polite'); box.dataset.beat = 'return'; box.dataset.view = 'full';
    box.innerHTML =
      '<div class="cer-b"><div class="cer-back" aria-hidden="true"></div><div class="cer-tree" aria-hidden="true"></div><div class="fin-heart" aria-hidden="true"></div>' +
      '<div class="cer-gems" aria-hidden="true">' + G.GEM_IDS.map((g, i) => '<span class="cer-slotgem fin-gem" data-gem="' + g + '">' + gemMarkup(g) + '</span>').join('') + '</div>' +
      '<div class="cer-fig fin-fig fin-mayor" data-who="mayor" aria-hidden="true">' + img(ART.mayor, 'cer-pic') + '</div>' +
      '<div class="cer-fig fin-fig fin-butter" data-who="butter" aria-hidden="true">' + img(ART.butter, 'cer-pic') + '</div>' +
      '<div class="cer-fig fin-fig fin-mist" data-who="mist" aria-hidden="true">' + img(ART.mist, 'cer-pic') + '</div>' +
      '<div class="fx-layer fx-back" aria-hidden="true"></div><div class="fx-layer fx-front" aria-hidden="true"></div>' +
      '<div class="fin-heartseed" aria-hidden="true" hidden>' + fxImg('seed', 'cer-pic') + '</div>' +
      '<div class="fin-crowd" aria-hidden="true"></div>' +
      '<div class="fin-seed" aria-hidden="true" hidden>' + fxImg('seed', 'cer-pic') + '</div><div class="fx-layer fx-top" aria-hidden="true"></div>' +
      '<div class="fin-badge" hidden aria-hidden="true">' + img(ART.badge, 'cer-pic') + '</div>' +
      '<button type="button" class="fin-ring" hidden aria-label="樹前的光圈，碰一下，讓寶石再亮一次"><span aria-hidden="true"></span></button></div>' +
      '<div class="cer-box on-board" hidden><span class="cer-name"></span><p class="cer-text"></p></div>' +
      '<button type="button" class="cer-replay" aria-label="整段結局從頭再看一次">' + LE.glyphs.html('svg:say-again') + '</button>' +
      '<button type="button" class="cer-skip" aria-label="跳過這一段，直接到結局">' + LE.glyphs.html('svg:skip-talk') + '</button>' +
      '<button type="button" class="iconbtn ib-map fin-leave" hidden><span class="ib">' + LE.glyphs.html('svg:arrow-back', LE.artMap.icon('map')) + '</span>回村莊</button>';
    const q = (c) => box.querySelector(c);
    const back = q('.cer-back'), tree = q('.cer-tree'), heart = q('.fin-heart'), gems = [...box.querySelectorAll('.fin-gem')], seed = q('.fin-seed'), badge = q('.fin-badge'), ring = q('.fin-ring');
    const heartSeed = q('.fin-heartseed'), crowdEl = q('.fin-crowd');
    const figs = { mayor: q('.fin-mayor'), butter: q('.fin-butter'), mist: q('.fin-mist') }, crowdEls = {}, boxEl = q('.cer-box'), textEl = q('.cer-text'), skip = q('.cer-skip:not(.fin-leave)'), replay = q('.cer-replay'), leave = q('.fin-leave');
    let P = null, phase = 'return', timers = [], lit = false, arrived = false, instant = false;
    // the shared effect layer (fx-layer.js): pictures that move over the tree, with the specs of finale-fx.js
    const have = (id) => !!files()[id];
    const fxl = LE.fxLayer.create({ back: q('.fx-back'), front: q('.fx-front'), top: q('.fx-top'), art: (id) => files()[id] || null, calm: () => calm() || instant, max: 30 });
    const fxAll = () => LE.finaleFx;
    // the picture of the effects as it stands in this phase (after a resize: at once, in its final state)
    function paintFx() {
      fxl.clear(); instant = true;
      const F = fxAll();
      if (phase === 'return' || (phase === 'fly' && !arrived)) F.grayWind(P, have).forEach((x) => fxl.play(x));
      else { F.rainbow(P, have).forEach((x) => fxl.play(x)); if (lit) F.leaves(P, 0).forEach((x) => fxl.play(x)); }
      instant = false;
    }
    const at = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const px = (e, r) => { e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; e.style.width = r.w + 'px'; e.style.height = r.h + 'px'; };
    const center = (e, c, s) => { e.style.width = s + 'px'; e.style.height = s + 'px'; e.style.left = (c.x - s / 2) + 'px'; e.style.top = (c.y - s / 2) + 'px'; };
    function layout(keepFx) {
      const W = innerWidth, H = innerHeight, a = (id) => sizeOf(id);
      const hid = heroCheer(), crowdArt = { mayor: a(ART.mayor), butter: a(ART.butter), mist: a(ART.mist) };
      Object.keys(CROWD).forEach((k) => { crowdArt[k] = a(CROWD[k]); }); if (hid) crowdArt.hero = a(hid);
      P = LE.finaleLayout.plan(W, H, { tree: { land: a(ART.land), port: a(ART.port) }, mayor: a(ART.mayor), butter: a(ART.butter), mist: a(ART.mist), badge: a(ART.badge), crowd: crowdArt });
      if (!crowdEl.children.length) Object.keys(CROWD).concat(hid ? ['hero'] : []).forEach((k) => { const d = document.createElement('div'); d.className = 'cer-fig fin-fig fin-crowdfig'; d.dataset.who = k; d.hidden = true; d.innerHTML = img(k === 'hero' ? hid : CROWD[k], 'cer-pic'); crowdEl.append(d); crowdEls[k] = d; });
      const t = files()[P.kind === 'port' ? ART.port : ART.land];
      tree.innerHTML = '<img class="cer-pic" src="' + t.file + '" alt="" draggable="false">'; px(tree, P.img);
      back.style.backgroundImage = 'url("' + t.file + '")';
      const together = phase === 'friends' || phase === 'over';   // the goodbyes: everyone stands under the tree, in two rows
      const place = (k, el, big) => { const r = together && P.crowd[k] ? P.crowd[k] : big; px(el, r); el.style.zIndex = together && P.crowd[k] && P.crowd[k].back ? 2 : 3; };
      // the little explorer faces the others: her pictures look to the right, so on the right of them she is turned (an explorer on their left looks the way she looks)
      const faceThem = () => { const c = P.crowd, me = c.hero; if (!me || !crowdEls.hero) return; const others = Object.keys(c).filter((k) => k !== 'hero'); if (!others.length) return; const mx = others.reduce((n, k) => n + c[k].x + c[k].w / 2, 0) / others.length; crowdEls.hero.classList.toggle('fin-flip', me.x + me.w / 2 > mx); };
      place('mayor', figs.mayor, P.mayor); place('butter', figs.butter, P.butter); place('mist', figs.mist, P.mist);
      Object.keys(crowdEls).forEach((k) => { if (P.crowd[k]) { px(crowdEls[k], P.crowd[k]); crowdEls[k].style.zIndex = P.crowd[k].back ? 2 : 3; } else crowdEls[k].hidden = true; });
      if (together) faceThem(); else if (crowdEls.hero) crowdEls.hero.classList.remove('fin-flip');
      boxEl.classList.toggle('below', !!P.boardBelow);
      center(heartSeed, P.heart, Math.max(P.heart.r * 4, 44));
      center(heart, P.heart, P.heart.r * 2.6);
      gems.forEach((g, i) => { const s = P.slots[i], d = P.gem(i); g.style.left = (s.x - d / 2) + 'px'; g.style.top = (s.y - d / 2) + 'px'; g.style.width = d + 'px'; g.style.height = d + 'px'; });
      px(badge, phase === 'friends' || phase === 'over' ? P.badge.small : P.badge.big); px(ring, P.ring); px(skip, P.skip); px(replay, P.replay);
      boxEl.style.left = P.board.x + 'px'; boxEl.style.top = P.board.y + 'px'; boxEl.style.width = P.board.w + 'px'; boxEl.style.height = P.board.h + 'px';
      boxEl.style.paddingRight = leave.hidden ? '' : (Math.ceil(leave.getBoundingClientRect().width) + 24 + Math.max(0, innerWidth - (P.board.x + P.board.w) - 12 < 0 ? 0 : 0)) + 'px';   // (the way back to the village stands over the right end of the speech board: the words keep clear of it)
      center(seed, P.seed.from, P.seed.size); fitText(); if (!keepFx) paintFx();
    }
    function fitText() {
      let n = Math.max(18, Math.min(28, innerWidth * 0.026));
      textEl.style.fontSize = n + 'px';
      for (let k = 0; k < 14 && textEl.scrollHeight > boxEl.clientHeight - 4 && n > 12; k++) { n -= 1; textEl.style.fontSize = n + 'px'; }
    }
    const onResize = () => layout();
    addEventListener('resize', onResize);
    // the one who speaks grows a little and bounces; the others keep their own colours
    const speaking = (who) => Object.keys(figs).forEach((k) => figs[k].classList.toggle('speaking', k === who));
    const lightGems = (on, staggered) => {
      lit = on;
      gems.forEach((g, i) => {
        const f = () => { g.classList.toggle('lit', on); if (on && staggered && !calm()) sfx.playBeat('bell'); };
        if (on && staggered && !calm()) at(i * 170, f); else f();
      });
      tree.classList.toggle('glow', on); heart.classList.toggle('lit', on);
      if (on) { const F = fxAll(); F.leaves(P, staggered ? 1300 : 0).forEach((x) => fxl.play(x)); if (!staggered) { /* shown at once */ } F.shimmer(P, 2600).forEach((x) => fxl.play(x)); } else { fxl.fade('leaf', 1); fxl.fade('sparkle', 1); fxl.fade('halo', 1); }
    };
    // the seed is in the heart: it shines, and the grey wind that circled the tree turns into the rainbow wind (idempotent: the flight may be skipped)
    const arrive = () => {
      if (arrived) return; arrived = true;
      seed.hidden = true; heartSeed.hidden = false; heartSeed.classList.add('shine'); box.dataset.wind = 'rainbow';
      fxl.fade('gray', 900);
      fxAll().rainbow(P, have).forEach((x) => fxl.play(x));
    };
    const twinkle = () => { gems.forEach((d) => d.classList.remove('twinkle')); void box.offsetWidth; gems.forEach((d, i) => { if (calm()) d.classList.add('twinkle'); else at(i * 60, () => d.classList.add('twinkle')); }); fxl.pulse('leaf', { scale: 1.4, duration: 700, stagger: 60 }); };
    const hooks = {
      return() {
        phase = 'return'; box.dataset.beat = 'return'; skip.hidden = false; leave.hidden = true; seed.hidden = false; seed.classList.add('pop'); arrived = false; lightGems(false); speaking(null); box.dataset.wind = 'gray';
        heartSeed.hidden = true; heartSeed.classList.remove('shine'); Object.keys(crowdEls).forEach((k) => { crowdEls[k].hidden = true; });
        badge.hidden = true; ring.hidden = true; layout(true); fxl.clear(); fxAll().grayWind(P, have).forEach((x) => fxl.play(x)); sfx.playBeat('bell');
      },
      fly() {
        phase = 'fly'; box.dataset.beat = 'fly'; boxEl.hidden = true; textEl.textContent = ''; speaking(null);
        sfx.play('sfx.feedback.success');
        if (calm()) { arrive(); return; }
        seed.hidden = true; fxAll().seedFlight(P).forEach((x) => fxl.play(x));
        at(1850, () => arrive());
      },
      light() {
        timers.forEach(clearTimeout); timers = [];
        phase = 'light'; box.dataset.beat = 'light'; arrive();
        lightGems(true, true);
      },
      badge() {
        phase = 'badge'; box.dataset.beat = 'badge'; badge.hidden = false; badge.classList.add('pop'); px(badge, P.badge.big); sfx.play('sfx.feedback.success');
      },
      friends() {
        phase = 'friends'; box.dataset.beat = 'friends'; badge.classList.remove('pop'); layout();   // everyone under the tree
        Object.keys(crowdEls).forEach((k, i) => { const d = crowdEls[k]; if (!P.crowd[k]) return; d.hidden = false; d.style.animationDelay = (calm() ? 0 : i * 140) + 'ms'; d.classList.add('arrive'); });
      },
      again() { showOver(); },   // the ending was seen again by the replay button and is over: the end state is back (the way home is still there)
      line(i, line) {
        const t = [].concat((line && (line.ids || line.id)) || []).map((x) => (LE.voiceLines && LE.voiceLines.textOf(x)) || '').join('');
        textEl.textContent = t; boxEl.hidden = !t; if (t) fitText();
        speaking(line && line.speaker || null);
        if (line && line.speaker === 'mist' && phase === 'return') { const im = figs.mist.querySelector('img'), f = files()[MIST_POSE.happy]; if (im && f && line.pose === 'happy') im.src = f.file; }
        if (phase === 'friends' && /光圈/.test(t)) { ring.hidden = false; ring.classList.add('on'); }
      }
    };
    // the ending is over (and saved): the ring stays for her to touch, the arrow takes her back to the village
    const showOver = () => {
      timers.forEach(clearTimeout); timers = [];
      speaking(null); boxEl.hidden = true;
      // (the ending may have been skipped: whatever the beats had not shown yet is shown now, the end state of the story)
      arrive(); if (!lit) lightGems(true, false); badge.hidden = false; badge.classList.remove('pop');
      phase = 'over'; box.dataset.beat = 'over'; ring.hidden = false; skip.hidden = true; replay.hidden = false; leave.hidden = false; layout();
      Object.keys(crowdEls).forEach((k) => { if (P.crowd[k]) { crowdEls[k].hidden = false; crowdEls[k].classList.add('arrive'); } });
      // nothing more is said: 栗栗's last sentence is the end of the story; the arrow (a picture and the words, like the other pages) is there for her
    };
    const hold = () => new Promise((res) => { showOver(); leave.onclick = () => res(); });
    ring.onclick = () => { twinkle(); sfx.play('sfx.feedback.success'); if (!calm()) gems.forEach((g, i) => at(i * 120, () => sfx.playBeat('bell'))); };
    return { el: box, hooks, skipBtn: skip, replayBtn: replay, hold, layout, dispose() { timers.forEach(clearTimeout); fxl.dispose(); removeEventListener('resize', onResize); } };
  }

  // ---- the plain view: the words only ----
  function simpleView() {
    const box = document.createElement('div');
    box.id = 'finale-ceremony'; box.className = 'gemceremony fin-show'; box.setAttribute('aria-live', 'polite'); box.dataset.beat = 'return'; box.dataset.view = 'simple';
    box.innerHTML = '<div class="cer-cap" aria-hidden="true"></div><button type="button" class="cer-skip" hidden aria-label="快一點"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 10 L22 24 L8 38 Z M22 10 L36 24 L22 38 Z" fill="currentColor"/></svg></button>' +
      '<button type="button" class="cer-skip fin-leave" hidden aria-label="回村莊"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M30 8 L14 24 L30 40" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    const cap = box.querySelector('.cer-cap'), skip = box.querySelector('.cer-skip:not(.fin-leave)'), leave = box.querySelector('.fin-leave');
    const names = ['return', 'fly', 'light', 'badge', 'friends'];
    const mk = (n) => () => { box.dataset.beat = n; if (n === 'fly') skip.hidden = false; if (n === 'light') skip.hidden = true; };
    const hooks = { line(i, line) { cap.textContent = [].concat((line && (line.ids || line.id)) || []).map((x) => (LE.voiceLines && LE.voiceLines.textOf(x)) || '').join(''); } };
    names.forEach((n) => { hooks[n] = mk(n); });
    const hold = () => new Promise((res) => { box.dataset.beat = 'over'; skip.hidden = true; leave.hidden = false; leave.onclick = () => res(); });
    return { el: box, hooks, skipBtn: skip, hold, layout() {}, dispose() {} };
  }

  // ---- when it is owed, and the run ----
  function owed() {
    if (show || !store.canSettle() || document.getElementById('gem-ceremony') || document.querySelector('.sp-open')) return false;
    if (!(LE.sceneHooks && LE.sceneHooks.ceremony === true)) return false;   // ?story=off: no story flow, no ending
    const ch = LE.stories.chapter('final');
    return !!ch && LE.storyFlow.chapterDone(state, 'final') && !LE.storyFlow.endingSeen(state) && G.complete(state) && G.ceremonyPending(state).length === 0;   // (a tree that was lit by the old button does not mean the ending was seen)
  }
  // The ending starts when its pictures are there (every <img> loaded, never more than 2 s: a picture that does not load does not stop it).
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
  function run() {
    if (show) return show.promise;
    const none = { played: false, completed: false, saved: null };
    if (!owed()) return Promise.resolve(none);
    const ch = LE.stories.chapter('final');
    const v = artOk() ? fullView() : simpleView();
    v.el.style.visibility = 'hidden';   // nobody is seen before the show has placed them
    document.body.append(v.el); v.layout();
    let handle = null;
    const start = () => { handle = LE.finaleCore.run(ch, {
      play: (ids, cb) => (typeof voice !== 'undefined' && voice && voice.play ? voice.play(ids, cb) : { via: 'none' }),
      stop: () => { if (typeof voice !== 'undefined' && voice && voice.stop) voice.stop(); },
      textOf: (i) => (LE.voiceLines && LE.voiceLines.textOf(i)) || '',
      setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t), now: () => Date.now(), hidden: () => document.hidden
    }, v.hooks); v.layout(); v.el.style.visibility = ''; return handle.done; };
    v.skipBtn.onclick = () => { if (handle) handle.skipAll(); };
    if (v.replayBtn) v.replayBtn.onclick = () => { if (handle) handle.restart(); };
    show = { promise: null };
    show.promise = picturesReady(v.el, 2000).then(start).then((res) => {
      let saved = null;
      if (res.completed) {
        const now = new Date().toISOString();   // written when the last sentence is over; the screen stays until she leaves
        const r = G.restoreTree(state, now);   // (a tree that is lit already stays as it is: restoredOn is not written again)
        if (r.ok) state = r.state;
        state = LE.storyFlow.markEndingSeen(state, now); save(); saved = 'saved';
      }
      return (res.completed ? v.hold() : Promise.resolve()).then(() => res);
    }).then((res) => {
      let saved = LE.storyFlow.endingSeen(state) && res.completed ? 'saved' : null;
      v.dispose(); v.el.remove(); show = null;
      if (typeof LE.gemsUi !== 'undefined' && LE.gemsUi.refresh) LE.gemsUi.refresh();
      return { played: true, completed: !!res.completed, saved };
    });
    return show.promise;
  }
  function resume() { return owed() ? run() : Promise.resolve({ played: false, completed: false, saved: null }); }

  LE.finaleUi = { run, resume, owed, fullView, playRhythm };
  // the village comes first, the ending that is owed plays over it (a page that was closed half way plays it again here)
  const base = window.welcome;
  window.welcome = function () { base.apply(this, arguments); setTimeout(resume, 60); };
  setTimeout(() => { if (!document.getElementById('scene')) resume(); }, 2200);
})();
