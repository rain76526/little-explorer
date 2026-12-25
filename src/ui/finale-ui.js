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
  const WIND_SVG = '<svg viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fin-rb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff6b6b"/><stop offset=".2" stop-color="#ffb347"/><stop offset=".4" stop-color="#ffe66d"/><stop offset=".6" stop-color="#6fd36f"/><stop offset=".8" stop-color="#5aa9ff"/><stop offset="1" stop-color="#b57bff"/></linearGradient></defs><g fill="none" stroke-linecap="round"><path class="w1" d="M10 70 C60 20 140 20 190 70" stroke-width="9"/><path class="w2" d="M190 120 C140 175 60 175 10 120" stroke-width="9"/><path class="w3" d="M30 100 C60 70 140 70 170 100" stroke-width="7"/></g></svg>';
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
      '<div class="fin-wind gray" aria-hidden="true">' + (fxImg('wind', 'fin-windpic') || WIND_SVG) + '</div>' +
      '<div class="fin-leaves" aria-hidden="true"></div>' +
      '<div class="fin-heartseed" aria-hidden="true" hidden>' + fxImg('seed', 'cer-pic') + '</div>' +
      '<div class="fin-crowd" aria-hidden="true"></div>' +
      '<div class="fin-seed" aria-hidden="true" hidden>' + fxImg('seed', 'cer-pic') + '</div>' +
      '<div class="fin-badge" hidden aria-hidden="true">' + img(ART.badge, 'cer-pic') + '</div>' +
      '<button type="button" class="fin-ring" hidden aria-label="樹前的光圈，碰一下，讓寶石再亮一次"><span aria-hidden="true"></span></button></div>' +
      '<div class="cer-box on-board" hidden><span class="cer-name"></span><p class="cer-text"></p></div>' +
      '<button type="button" class="cer-skip" hidden aria-label="快一點，讓種子飛進樹心"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 10 L22 24 L8 38 Z M22 10 L36 24 L22 38 Z" fill="currentColor"/></svg></button>' +
      '<button type="button" class="iconbtn ib-map fin-leave" hidden><span class="ib">' + LE.glyphs.html('svg:arrow-back', LE.artMap.icon('map')) + '</span>回村莊</button>';
    const q = (c) => box.querySelector(c);
    const back = q('.cer-back'), tree = q('.cer-tree'), heart = q('.fin-heart'), gems = [...box.querySelectorAll('.fin-gem')], seed = q('.fin-seed'), badge = q('.fin-badge'), ring = q('.fin-ring');
    const wind = q('.fin-wind'), leavesEl = q('.fin-leaves'), heartSeed = q('.fin-heartseed'), crowdEl = q('.fin-crowd');
    const figs = { mayor: q('.fin-mayor'), butter: q('.fin-butter'), mist: q('.fin-mist') }, crowdEls = {}, boxEl = q('.cer-box'), textEl = q('.cer-text'), skip = q('.cer-skip:not(.fin-leave)'), leave = q('.fin-leave');
    let P = null, phase = 'return', timers = [], lit = false, seedAt = 'from';
    const at = (ms, f) => { timers.push(setTimeout(f, ms)); };
    const px = (e, r) => { e.style.left = r.x + 'px'; e.style.top = r.y + 'px'; e.style.width = r.w + 'px'; e.style.height = r.h + 'px'; };
    const center = (e, c, s) => { e.style.width = s + 'px'; e.style.height = s + 'px'; e.style.left = (c.x - s / 2) + 'px'; e.style.top = (c.y - s / 2) + 'px'; };
    function seedPlace(glide) {
      if (!P) return;
      seed.style.transition = glide && !calm() ? 'left ' + glide + 'ms ease-in-out, top ' + glide + 'ms ease-in-out, width ' + glide + 'ms, height ' + glide + 'ms, opacity 500ms' : 'none';
      center(seed, seedAt === 'heart' ? P.heart : P.seed.from, seedAt === 'heart' ? P.seed.size * 0.45 : P.seed.size);
    }
    function layout() {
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
      place('mayor', figs.mayor, P.mayor); place('butter', figs.butter, P.butter); place('mist', figs.mist, P.mist);
      Object.keys(crowdEls).forEach((k) => { if (P.crowd[k]) { px(crowdEls[k], P.crowd[k]); crowdEls[k].style.zIndex = P.crowd[k].back ? 2 : 3; } else crowdEls[k].hidden = true; });
      px(wind, P.img);
      leavesEl.innerHTML = ''; P.leaves.forEach((l, i) => { const d = document.createElement('span'); d.className = 'fin-leaf' + (lit ? ' on' : ''); d.style.cssText = 'left:' + l.x + 'px;top:' + l.y + 'px;width:' + l.w + 'px;height:' + l.h + 'px;--rot:' + l.rot + 'deg;--i:' + i; d.innerHTML = fxImg('leaf', 'cer-pic') || LEAF_SVG; leavesEl.append(d); });
      center(heartSeed, P.heart, Math.max(P.heart.r * 3.4, 40));
      center(heart, P.heart, P.heart.r * 2.6);
      gems.forEach((g, i) => { const s = P.slots[i], d = P.gem(i); g.style.left = (s.x - d / 2) + 'px'; g.style.top = (s.y - d / 2) + 'px'; g.style.width = d + 'px'; g.style.height = d + 'px'; });
      px(badge, phase === 'friends' || phase === 'over' ? P.badge.small : P.badge.big); px(ring, P.ring); px(skip, P.skip);
      boxEl.style.left = P.board.x + 'px'; boxEl.style.top = P.board.y + 'px'; boxEl.style.width = P.board.w + 'px'; boxEl.style.height = P.board.h + 'px';
      seedPlace(0); fitText();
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
      // the star leaves grow on the branches one by one once the gems are lit (all at once when motion is off)
      [...leavesEl.children].forEach((d, i) => { if (!on) { d.classList.remove('on'); return; } if (calm()) d.classList.add('on'); else at(staggered ? 1300 + i * 110 : 0, () => d.classList.add('on')); });
    };
    // the seed is in the heart: it shines, and the grey wind that circled the tree turns into the rainbow wind (idempotent: the flight may be skipped)
    const arrive = () => { seed.hidden = true; heartSeed.hidden = false; heartSeed.classList.add('shine'); wind.classList.remove('gray'); wind.classList.add('rainbow'); };
    const twinkle = () => { const all = gems.concat([...leavesEl.children]); all.forEach((d) => d.classList.remove('twinkle')); void box.offsetWidth; all.forEach((d, i) => { if (calm()) d.classList.add('twinkle'); else at(i * 60, () => d.classList.add('twinkle')); }); };
    const hooks = {
      return() {
        phase = 'return'; box.dataset.beat = 'return'; seedAt = 'from'; seed.hidden = false; seed.classList.add('pop'); lightGems(false); speaking(null);
        heartSeed.hidden = true; heartSeed.classList.remove('shine'); wind.classList.add('gray'); wind.classList.remove('rainbow'); Object.keys(crowdEls).forEach((k) => { crowdEls[k].hidden = true; });
        badge.hidden = true; ring.hidden = true; skip.hidden = true; layout(); sfx.playBeat('bell');
      },
      fly() {
        phase = 'fly'; box.dataset.beat = 'fly'; skip.hidden = false; boxEl.hidden = true; textEl.textContent = ''; speaking(null);
        sfx.play('sfx.feedback.success');
        if (calm()) { seedAt = 'heart'; seedPlace(0); arrive(); return; }
        at(150, () => { seedAt = 'heart'; seedPlace(1700); });
        at(1950, () => { seed.classList.add('gone'); arrive(); });
      },
      light() {
        timers.forEach(clearTimeout); timers = [];
        phase = 'light'; box.dataset.beat = 'light'; skip.hidden = true; seed.classList.remove('gone'); arrive();
        lightGems(true, true);
      },
      badge() {
        phase = 'badge'; box.dataset.beat = 'badge'; badge.hidden = false; badge.classList.add('pop'); px(badge, P.badge.big); sfx.play('sfx.feedback.success');
      },
      friends() {
        phase = 'friends'; box.dataset.beat = 'friends'; badge.classList.remove('pop'); layout();   // everyone under the tree
        Object.keys(crowdEls).forEach((k, i) => { const d = crowdEls[k]; if (!P.crowd[k]) return; d.hidden = false; d.style.animationDelay = (calm() ? 0 : i * 140) + 'ms'; d.classList.add('arrive'); });
      },
      line(i, line) {
        const t = [].concat((line && (line.ids || line.id)) || []).map((x) => (LE.voiceLines && LE.voiceLines.textOf(x)) || '').join('');
        textEl.textContent = t; boxEl.hidden = !t; if (t) fitText();
        speaking(line && line.speaker || null);
        if (line && line.speaker === 'mist' && phase === 'return') { const im = figs.mist.querySelector('img'), f = files()[MIST_POSE.happy]; if (im && f && line.pose === 'happy') im.src = f.file; }
        if (phase === 'friends' && /光圈/.test(t)) { ring.hidden = false; ring.classList.add('on'); }
      }
    };
    // the ending is over (and saved): the ring stays for her to touch, the arrow takes her back to the village
    const hold = () => new Promise((res) => {
      phase = 'over'; box.dataset.beat = 'over'; ring.hidden = false; skip.hidden = true; leave.hidden = false; leave.onclick = () => res(); layout();
      // the way back is said too (a child who cannot read the button): "press back to the village"
      const t = (LE.voiceLines && LE.voiceLines.textOf('final.leave')) || ''; textEl.textContent = t; boxEl.hidden = !t; if (t) fitText();
      try { if (typeof voice !== 'undefined' && voice && voice.play) voice.play(['final.leave'], { onDone() {} }); } catch (e) { /* silent */ }
    });
    ring.onclick = () => { twinkle(); sfx.play('sfx.feedback.success'); if (!calm()) gems.forEach((g, i) => at(i * 120, () => sfx.playBeat('bell'))); };
    return { el: box, hooks, skipBtn: skip, hold, layout, dispose() { timers.forEach(clearTimeout); removeEventListener('resize', onResize); } };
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
    return !!ch && LE.storyFlow.chapterDone(state, 'final') && G.complete(state) && !G.restored(state) && G.ceremonyPending(state).length === 0;
  }
  function run() {
    if (show) return show.promise;
    const none = { played: false, completed: false, saved: null };
    if (!owed()) return Promise.resolve(none);
    const ch = LE.stories.chapter('final');
    const v = artOk() ? fullView() : simpleView();
    document.body.append(v.el); v.layout();
    const handle = LE.finaleCore.run(ch, {
      play: (ids, cb) => (typeof voice !== 'undefined' && voice && voice.play ? voice.play(ids, cb) : { via: 'none' }),
      stop: () => { if (typeof voice !== 'undefined' && voice && voice.stop) voice.stop(); },
      textOf: (i) => (LE.voiceLines && LE.voiceLines.textOf(i)) || '',
      setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t), now: () => Date.now(), hidden: () => document.hidden
    }, v.hooks);
    v.skipBtn.onclick = () => handle.skipFly();
    show = { promise: null, handle };
    show.promise = handle.done.then((res) => {
      let saved = null;
      if (res.completed) {
        const r = G.restoreTree(state, new Date().toISOString());   // written when the last sentence is over; the screen stays until she leaves
        if (r.ok) { state = r.state; save(); saved = 'saved'; }
      }
      return (res.completed ? v.hold() : Promise.resolve()).then(() => res);
    }).then((res) => {
      let saved = G.restored(state) && res.completed ? 'saved' : null;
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
