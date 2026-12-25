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
  let show = null;

  function artOk() { return [ART.land, ART.port, ART.badge, ART.mayor, ART.butter, ART.mist].every((id) => !!files()[id]); }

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
      '<div class="fin-seed" aria-hidden="true" hidden></div>' +
      '<div class="fin-badge" hidden aria-hidden="true">' + img(ART.badge, 'cer-pic') + '</div>' +
      '<button type="button" class="fin-ring" hidden aria-label="樹前的光圈，碰一下，讓寶石再亮一次"><span aria-hidden="true"></span></button></div>' +
      '<div class="cer-box on-board" hidden><span class="cer-name"></span><p class="cer-text"></p></div>' +
      '<button type="button" class="cer-skip" hidden aria-label="快一點，讓種子飛進樹心"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 10 L22 24 L8 38 Z M22 10 L36 24 L22 38 Z" fill="currentColor"/></svg></button>' +
      '<button type="button" class="cer-skip fin-leave" hidden aria-label="回村莊"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M30 8 L14 24 L30 40" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    const q = (c) => box.querySelector(c);
    const back = q('.cer-back'), tree = q('.cer-tree'), heart = q('.fin-heart'), gems = [...box.querySelectorAll('.fin-gem')], seed = q('.fin-seed'), badge = q('.fin-badge'), ring = q('.fin-ring');
    const figs = { mayor: q('.fin-mayor'), butter: q('.fin-butter'), mist: q('.fin-mist') }, boxEl = q('.cer-box'), textEl = q('.cer-text'), skip = q('.cer-skip:not(.fin-leave)'), leave = q('.fin-leave');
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
      P = LE.finaleLayout.plan(W, H, { tree: { land: a(ART.land), port: a(ART.port) }, mayor: a(ART.mayor), butter: a(ART.butter), mist: a(ART.mist), badge: a(ART.badge) });
      const t = files()[P.kind === 'port' ? ART.port : ART.land];
      tree.innerHTML = '<img class="cer-pic" src="' + t.file + '" alt="" draggable="false">'; px(tree, P.img);
      back.style.backgroundImage = 'url("' + t.file + '")';
      px(figs.mayor, P.mayor); px(figs.butter, P.butter); px(figs.mist, P.mist);
      center(heart, P.heart, P.heart.r * 2.6);
      gems.forEach((g, i) => { const s = P.slots[i], d = P.gem(i); g.style.left = (s.x - d / 2) + 'px'; g.style.top = (s.y - d / 2) + 'px'; g.style.width = d + 'px'; g.style.height = d + 'px'; });
      px(badge, phase === 'friends' || phase === 'over' ? P.badge.small : P.badge.big); px(ring, P.ring); px(skip, P.skip); px(leave, P.skip);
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
    const speaking = (who) => Object.keys(figs).forEach((k) => { figs[k].classList.toggle('speaking', k === who); figs[k].classList.toggle('quiet', !!who && k !== who); });
    const lightGems = (on, staggered) => {
      lit = on;
      gems.forEach((g, i) => {
        const f = () => { g.classList.toggle('lit', on); if (on && staggered && !calm()) sfx.playBeat('bell'); };
        if (on && staggered && !calm()) at(i * 170, f); else f();
      });
      tree.classList.toggle('glow', on); heart.classList.toggle('lit', on);
    };
    const hooks = {
      return() {
        phase = 'return'; box.dataset.beat = 'return'; seedAt = 'from'; seed.hidden = false; seed.classList.add('pop'); lightGems(false); speaking(null);
        badge.hidden = true; ring.hidden = true; skip.hidden = true; layout(); sfx.playBeat('bell');
      },
      fly() {
        phase = 'fly'; box.dataset.beat = 'fly'; skip.hidden = false; boxEl.hidden = true; textEl.textContent = ''; speaking(null);
        sfx.play('sfx.feedback.success');
        if (calm()) { seedAt = 'heart'; seedPlace(0); seed.hidden = true; return; }
        at(150, () => { seedAt = 'heart'; seedPlace(1700); });
        at(2000, () => { seed.classList.add('gone'); });
      },
      light() {
        timers.forEach(clearTimeout); timers = [];
        phase = 'light'; box.dataset.beat = 'light'; skip.hidden = true; seed.hidden = true; seed.classList.remove('gone');
        lightGems(true, true);
      },
      badge() {
        phase = 'badge'; box.dataset.beat = 'badge'; badge.hidden = false; badge.classList.add('pop'); px(badge, P.badge.big); sfx.play('sfx.feedback.success');
      },
      friends() {
        phase = 'friends'; box.dataset.beat = 'friends'; badge.classList.remove('pop'); px(badge, P.badge.small);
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
    const hold = () => new Promise((res) => { phase = 'over'; box.dataset.beat = 'over'; ring.hidden = false; skip.hidden = true; leave.hidden = false; leave.onclick = () => res(); });
    ring.onclick = () => { lightGems(false); setTimeout(() => lightGems(true, true), calm() ? 0 : 250); sfx.play('sfx.feedback.success'); };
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
