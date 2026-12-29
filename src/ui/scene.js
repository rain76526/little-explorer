/* UI: the scene a child walks into (the fruit shop, the forest, the story house): a full-screen picture, the character of the
   place standing in it, the page's own content (the pictures to choose from, the places to put them, the buttons) in the middle
   of it, and a dialogue box at the bottom where the character speaks (name above, face at the left, words, a button to hear
   it again and a mark to skip). The words in the box are only a help: everything is said aloud.
   How it fits the page without rewriting it: the elements the rounds draw into (#visual, #choices, #feedback, #roundhud) are
   MOVED into the scene while it is open and put back when it closes, so round-ui.js keeps working with the same ids. What the
   page writes into #prompt / #feedback is mirrored into the box (unless the character is in the middle of his own lines).
   Everything here decorates: with no picture the scene is a plain colour, with no voice the lines wait long enough to be read,
   and with reduced motion nothing moves. Rules about the lines are in dialogue.js, the data in content/scenes.js.
   Classic script: window.LE.scene. Needs the page's $, voice, welcome (app.js). */
(function () {
  'use strict';
  const MOVED = ['roundhud', 'visual', 'choices', 'feedback'];   // in this order, after the top bar
  // the three-button explanation is said once on a device: its own small key (the child's save is not touched); a device that cannot write it says it once for every load
  const CONTROLS_KEY = 'explorer-controls-told-v1';
  const readTold = () => { try { return window.localStorage.getItem(CONTROLS_KEY) === '1'; } catch (e) { return false; } };
  const writeTold = () => { try { window.localStorage.setItem(CONTROLS_KEY, '1'); } catch (e) { /* not kept: said again next load */ } };
  let controlsTold = readTold();
  let root = null, current = null, area = '', dlg = null, mirroring = true, obs = [], homeOf = {}, onResize = null, lastPose = 'talk', held = null;
  // what the replay button of the box says again, and what the box shows when a short sentence (a card's name, a hint, "how many more") is over: set by the
  // page for the level that is being played (setReplay), gone when the screen changes. null: the box's own last lines are run again.
  let replayList = null, replayShow = null;

  const files = () => (window.LE && LE.art && LE.art.files) || {};
  const has = (id) => !!files()[id];
  function img(id, cls) { const f = files()[id]; return f ? '<img class="' + cls + '" src="' + f.file + '" width="' + f.w + '" height="' + f.h + '" alt="" draggable="false" data-art="' + id + '">' : ''; }
  const upright = () => window.innerHeight >= window.innerWidth;
  const text = (id) => LE.voiceLines.textOf(id) || '';

  function ensureDialogue() {
    if (dlg) return dlg;
    dlg = LE.dialogueFactory.create({
      play: (ids, o) => voice.play(ids, o),
      stop: () => voice.stop(),
      textOf: text,
      setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (t) => clearTimeout(t),
      hidden: () => document.hidden
    });
    return dlg;
  }

  function drawBackground() {
    if (!root || !current) return;
    const id = LE.scenes.bgPicture(current, upright(), has);
    const bg = root.querySelector('.scene-bg');
    bg.style.backgroundImage = id ? 'url("' + files()[id].file + '")' : '';
    bg.dataset.art = id || '';
  }
  // who is speaking: the place's own character, or (a line with a speaker) another one, who borrows his pictures and name for that line
  let voiceOf = null;
  function drawNpc(pose) {
    if (!root || !current) return;
    lastPose = (held && !voiceOf) ? held : (pose || 'talk');   // a held mood (hold) stays for the character's own words, a helper keeps his own
    if (!current.npc) return;   // a place without a character
    const who = voiceOf || current;
    const id = LE.scenes.npcPicture(who, lastPose, has);
    const body = root.querySelector('.scene-npc'), face = root.querySelector('.dlg-face');
    body.innerHTML = id ? img(id, 'npcpic') : '';
    body.dataset.art = id || ''; body.dataset.pose = lastPose;
    // the face in the box: his round head in the same mood (else the map portrait)
    const f = LE.scenes.headPicture(who, lastPose, has);
    face.innerHTML = f ? img(f, 'facepic') : '';
    const nm = root.querySelector('.dlg-name'); if (nm.textContent !== who.npc.name) nm.textContent = who.npc.name;
  }
  // stars and coins in the top bar: two pictures and two numbers (the long words of the page's own line are not wanted here)
  function hud() {
    const b = root && root.querySelector('.scene-balance');
    if (b && typeof state !== 'undefined') b.innerHTML = LE.glyphs.html('⭐', LE.artMap.icon('star')) + ' <span class="hud-n">' + state.stars + '</span> ' + LE.glyphs.html('💰', LE.artMap.icon('coin')) + ' <span class="hud-n">' + state.coins + '</span>';
    if (b && typeof state !== 'undefined') b.setAttribute('aria-label', '星星' + state.stars + '顆，金幣' + state.coins + '枚');
  }
  // The words in the box: at most three lines. A longer sentence gets a smaller type (down to 13 px), never a cut line.
  // (the box is anchored at the bottom: when the words change its top moves, and the place of the buttons depends on its top - so it is fitted twice)
  function fitText() { fitOnce(); fitOnce(); }
  function fitOnce() {
    const el = root && root.querySelector('.dlg-text');
    if (!el) return;
    el.style.fontSize = ''; el.style.lineHeight = ''; el.style.minHeight = ''; el.style.maxHeight = ''; el.style.setProperty('--gw', '0px'); el.style.setProperty('--gh', '0px');
    // the buttons sit ABOVE the first line of words (their lower edge 2 px over its top; they may cover the character's feet, not its face or the cards):
    // the first line keeps the whole width. Only a window with no room above (a short one: the buttons would go under the top bar) leaves a place for
    // them in the first lines of words instead (the float before the words, --gw x --gh) and the buttons keep their own place.
    const ctl = root.querySelector('.dlg-ctl'), er = el.getBoundingClientRect();
    if (ctl) {
      ctl.style.top = '';
      const all = [...ctl.querySelectorAll('button')], maxH = Math.max(0, ...all.map((b) => b.offsetHeight));
      const host = ctl.offsetParent || root, hr = host.getBoundingClientRect(), bw = parseFloat(getComputedStyle(host).borderTopWidth) || 0;
      const bar = root.querySelector('#scene-top, #scene-hud') || document.getElementById('scene-top'), floor = bar ? bar.getBoundingClientRect().bottom + 2 : 0;
      const want = er.top - 2 - maxH;
      let above = all.length && want >= floor;
      if (above) {   // above the words, but never over a card, a speaker, the green tick or a place the child touches (the character's feet are fine)
        ctl.style.top = Math.round(want - hr.top - bw) + 'px';
        const vis = all.filter((b) => getComputedStyle(b).visibility !== 'hidden').map((b) => b.getBoundingClientRect());
        const hit = [...root.querySelectorAll('#choices .opt, #choices .item, #choices .speak, #choices [data-speak], #choices button, #done, #visual [data-item], #visual [data-slot]')].filter((e) => e.offsetParent && !ctl.contains(e));
        above = !hit.some((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && vis.some((b) => b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top); });
        if (!above) ctl.style.top = '';
      }
      if (!above) {
        const cb = all.filter((b) => getComputedStyle(b).visibility !== 'hidden').map((b) => b.getBoundingClientRect());
        const gh = cb.length ? Math.max(...cb.map((r) => r.bottom)) - er.top + 3 : 0, left = cb.length ? Math.min(...cb.map((r) => r.left)) : er.right;
        if (gh > 0) { el.style.setProperty('--gw', Math.max(0, er.right - left + 2) + 'px'); el.style.setProperty('--gh', gh + 'px'); }
      }
    }
    // a short window (a phone on its side): the stitched seams lie 17 px in from the top and the bottom of the box, and two lines of 15 px do not fit
    // between them. Two lines (or more) are set in 13 px with a closer line, so both lines lie between the seams; one line keeps its size.
    if (window.matchMedia && window.matchMedia('(max-height:450px)').matches) {
      const r0 = document.createRange(); r0.selectNodeContents(el);
      const lines = () => new Set([...r0.getClientRects()].map((r) => Math.round(r.top))).size;
      if (lines() >= 2) { el.style.fontSize = '13px'; el.style.lineHeight = '1.15'; el.style.minHeight = '0'; if (lines() < 2) { el.style.fontSize = ''; el.style.lineHeight = ''; el.style.minHeight = ''; } }
    }
    let px = parseFloat(getComputedStyle(el).fontSize) || 17;
    const floor = Math.min(px, 16);   // a long sentence is not made smaller than 16 px (the box grows instead)
    for (let n = 0; n < 12 && el.scrollHeight > el.clientHeight + 1 && px > floor; n++) { px -= 1; el.style.fontSize = px + 'px'; }
    if (el.scrollHeight > el.clientHeight + 1) el.style.maxHeight = 'none';   // still more than three lines: the box grows (a fourth line, not cut words)
    el.classList.remove('one');
    const rg = document.createRange(); rg.selectNodeContents(el);
    el.classList.toggle('one', rg.getClientRects().length === 1);   // one line: on a short window it is moved to the middle between the stitched seams (scene.css)
  }
  // The words go in clause by clause (a clause ends after ， 。 ？ ！ ： or ；): a line breaks after the punctuation and a word is not cut in two when the
  // clause fits on a line. When that would need one more line than plain wrapping, the plain words are used (the box never gets taller for it).
  function setWords(el, t) {
    t = t || '';
    el.textContent = t;
    const parts = t.match(/[^，。？！：；,.?!:;]+[，。？！：；,.?!:;]*|[，。？！：；,.?!:;]+/g) || [];
    if (parts.length < 2) return;
    const plain = el.scrollHeight;
    const rg = document.createRange(); rg.selectNodeContents(el);
    if (new Set([...rg.getClientRects()].map((r) => Math.round(r.top))).size < 2) return;   // one line: nothing to break
    el.textContent = '';
    parts.forEach((x) => { const s = document.createElement('span'); s.className = 'cl'; s.textContent = x; el.appendChild(s); });
    if (el.scrollHeight > plain) el.textContent = t;
  }
  function showText(t) { if (root) { setWords(root.querySelector('.dlg-text'), t); fitText(); } }
  // What the box shows when the character is not in his own lines: the last thing the page said aloud (said()), or what the
  // page wrote in #feedback after that, else the line of the screen (#prompt). Said aloud = shown, so the words never differ from the voice.
  let saidText = '', saidAt = 0, fbAt = 0;
  function mirror() {
    if (!root || !mirroring) return;
    const fb = $('feedback').textContent.trim();
    showText(saidText && saidAt >= fbAt ? saidText : (fb || saidText || $('prompt').textContent));
  }
  function said(ids) {
    if (!root) return;
    saidText = [].concat(ids).map(text).join(' '); saidAt = Date.now();
    mirror();
  }

  function build() {
    const o = document.createElement('div');
    const who = current.npc ? current.npc.name : '', side = current.npc ? current.npc.side : 'none';
    o.id = 'scene'; o.className = 'scene scene-' + area + ' npc-' + side + (current.npc ? '' : ' scene-plain');
    o.setAttribute('role', 'region'); o.setAttribute('aria-label', current.npc ? who + '的場景' : current.label);
    o.innerHTML = '<div class="scene-bg" aria-hidden="true"></div>' +
      '<div class="scene-npc" aria-hidden="true"></div>' +
      '<div class="scene-top" id="scene-top"><span class="scene-hud" id="scene-hud"></span></div>' +
      '<div class="scene-stage" id="scene-stage"></div>' +
      '<div class="scene-dialog" role="group" aria-label="' + (current.npc ? who + '說' : '說明') + '">' +
        '<span class="dlg-name">' + who + '</span><span class="dlg-face" aria-hidden="true"></span>' +
        '<p class="dlg-text" aria-live="polite"></p>' +
        '<div class="dlg-ctl">' +
          '<button type="button" class="dlg-prev" aria-label="上一句"><span class="tri" aria-hidden="true"></span></button>' +
          '<button type="button" class="dlg-replay" aria-label="整段從頭再聽一次"></button>' +
          '<button type="button" class="dlg-next" aria-label="跳過這一段"><span class="tri" aria-hidden="true"></span></button>' +
        '</div>' +
      '</div>';
    return o;
  }

  // The three buttons: the small pale left arrow = the sentence before (orange), the round arrow = all of this talk from the start (green), the double arrow = skip all of this talk
  // and go on to what can be played (blue; pale when nothing is left to skip).
  // Held down for a moment, a button says what it is for instead of doing it. With nothing to run again (the screen changed) they
  // say what the page asks again.
  const HOLD_MS = 600, HINT = { prev: 'npc.ui.prev', replay: 'npc.ui.replay', next: 'npc.ui.next' };
  function mark() {   // the next button looks tired when there is no next sentence
    const r = root && root.querySelector('.dlg-next');
    if (r && dlg) { const s = dlg.state(); r.classList.toggle('rest', !s.running); r.setAttribute('aria-disabled', s.running ? 'false' : 'true'); }
  }
  function wireControls() {
    const act = {
      prev: () => { if (!(dlg && dlg.prev())) speak(); },
      replay: () => { if (replayList) sayGuarded(replayList, null, true); else if (!(dlg && dlg.restart())) speak(); },
      next: () => { if (dlg && dlg.state().running) dlg.skipAll(); }   // the double arrow: skip the whole talk, straight to what can be played
    };
    Object.keys(act).forEach((k) => {
      const b = root.querySelector('.dlg-' + k);
      let timer = null, held = false;
      const cancel = () => { if (timer !== null) { clearTimeout(timer); timer = null; } };
      b.addEventListener('pointerdown', () => { held = false; cancel(); timer = setTimeout(() => {
        timer = null; held = true;
        // the hint cuts the sentence that is being said: when the hint is over, that sentence is said again from its start and the story goes on from there
        const resume = !!(dlg && dlg.state().running), back = () => { if (resume && dlg && dlg.state().running) dlg.replay(); };
        voice.play([HINT[k]], { onDone: back, onUnavailable: back });
      }, HOLD_MS); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, cancel));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      b.onclick = () => { if (held) { held = false; return; } act[k](); };
    });
  }

  // The step the child is on (the part of the page with the first empty place, else the first empty place) must be in sight: when the
  // middle is taller than the screen (a small or a zoomed window) it scrolls there, centred (a part taller than the middle: its top).
  // Instantly with reduced motion. The top bar, the box, the character and the done button do not scroll: only #scene-stage does.
  let focusRaf = 0;
  function focusCurrent() {
    focusRaf = 0;
    const st = root && $('scene-stage');
    if (!st || st.scrollHeight <= st.clientHeight + 1) return;
    const empty = st.querySelector('#visual .empty');
    const el = empty && (empty.closest('.part') || empty.closest('.slot') || empty);
    if (!el) return;
    const s = st.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (r.top >= s.top && r.bottom <= s.bottom) return;   // already in sight: no jumping
    const target = r.height >= s.height ? r.top - s.top - 4 : (r.top + r.bottom) / 2 - (s.top + s.bottom) / 2;
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    st.scrollTo({ top: Math.max(0, st.scrollTop + target), behavior: reduce ? 'auto' : 'smooth' });
  }
  const queueFocus = () => { if (!focusRaf) focusRaf = requestAnimationFrame(focusCurrent); };

  // Fit: when what the child works with is taller than the middle (a short window, or the basket growing as fruit goes in), it is made
  // smaller (CSS zoom on #visual and #choices, the variable --fit on the stage) until it all fits, never under the size where the smallest
  // thing to touch is 48 px; below that the middle scrolls as before. Inside one round it only gets smaller (nothing jumps back when the
  // basket empties); a new screen or a resize starts again at full size. The variable is set on the stage, which is not watched, so
  // this cannot trigger itself. Not for the mini-games (their own board rules) and not for the home (its own layout).
  const TOUCH_MIN = 48;
  let fit = 1, fitRaf = 0;
  const fitOn = () => root && current && current.npc && area !== 'games';
  function fitReset() { fit = 1; if (root) $('scene-stage').style.removeProperty('--fit'); }
  function fitStage() {
    fitRaf = 0;
    if (!fitOn()) return;
    if (document.body.classList.contains('card-big')) return;   // the big cards keep their size (cards-big.css is made to fit); never shrunk under what a child can tell apart
    const st = $('scene-stage'), over = () => st.scrollHeight - st.clientHeight;
    if (over() <= 1) return;
    const smallest = () => {
      const d = [...st.querySelectorAll('.opt .item, #visual .slot button, #visual .seq button, #visual .story-replay')].map((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }).filter((x) => x > 0);
      return d.length ? Math.min.apply(null, d) : 0;
    };
    const base = smallest() / fit;                              // the smallest thing to touch at full size
    const floor = base > 0 ? Math.min(1, TOUCH_MIN / base) : 1;   // the size under which it would be under 48 px
    for (let i = 0; i < 8 && over() > 1 && fit > floor + 0.001; i++) {
      fit = Math.max(floor, fit * Math.max(0.6, 1 - (over() / st.scrollHeight) * 1.1 - 0.01));
      st.style.setProperty('--fit', fit.toFixed(3));
    }
  }
  const queueFit = () => { if (!fitRaf) fitRaf = requestAnimationFrame(fitStage); };

  function enter(a) {
    if (root) return true;
    if (/[?&]scene=off(&|$)/.test(location.search)) return false;   // for tests and for checking the old pages: the places open as before
    const sc = LE.scenes.forArea(a) || LE.scenes.plainFor(a);   // a place with a character, or one without (my home)
    if (!sc) return false;
    try {
      current = sc; area = a;
      root = build();
      document.body.append(root);
      MOVED.forEach((id) => {   // remember where each one lives so it can go back
        const el = $(id), mark = document.createComment('scene:' + id);
        el.parentNode.insertBefore(mark, el); homeOf[id] = mark;
        $('scene-stage').append(el);
      });
      iconButton('回村莊', 'map', 'svg:arrow-back', () => leaveSoon(), 'ib-map', 'scene-top');
      $('scene-top').append($('scene-hud'));
      $('scene-hud').innerHTML = '<span class="scene-balance"></span>';
      hud();
      $('scene-hud').prepend($('roundhud'));   // the stars of the round sit in the top bar
      root.querySelector('.dlg-replay').innerHTML = LE.glyphs.html('svg:say-again');   // a round arrow: say all of it again
      wireControls();
      const U = LE.scenes.UI_ART, dg = root.querySelector('.scene-dialog'), nm = root.querySelector('.dlg-name');
      if (has(U.frame)) { dg.style.setProperty('--frame', 'url("' + new URL(files()[U.frame].file, document.baseURI).href + '")'); dg.classList.add('framed'); }   // stretched in nine parts (CSS)
      if (has(U.name)) { nm.style.setProperty('--plate', 'url("' + new URL(files()[U.name].file, document.baseURI).href + '")'); nm.classList.add('plated'); }
      root.querySelector('.dlg-next').innerHTML = LE.glyphs.html('svg:skip-talk');   // two arrows and a bar: skip all of it
      ['header', 'main'].forEach((s) => { const e = document.querySelector(s); if (e) e.inert = true; });
      document.body.classList.add('in-scene');
      root.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG') { const up = t.parentElement; t.remove(); if (up && up.classList.contains('scene-npc')) { up.dataset.art = ''; } } }, true);
      drawBackground(); drawNpc('talk');
      [['prompt', mirror], ['feedback', () => { fbAt = Date.now(); mirror(); }]].forEach(([id, fn]) => { const m = new MutationObserver(fn); m.observe($(id), { childList: true, characterData: true, subtree: true }); obs.push(m); });
      // buttons that arrive late (the result's) must be in sight: the middle scrolls to them
      const btns = new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.classList && n.classList.contains('iconbtn')))) { const s = $('scene-stage'); if (s) s.scrollTop = s.scrollHeight; } });
      btns.observe($('choices'), { childList: true }); obs.push(btns);
      const vis = new MutationObserver(queueFocus);
      vis.observe($('visual'), { childList: true, subtree: true }); obs.push(vis);
      const bal = new MutationObserver(hud);
      bal.observe($('balance'), { childList: true, characterData: true, subtree: true }); obs.push(bal);
      const fo = new MutationObserver(queueFit);
      fo.observe($('visual'), { childList: true, subtree: true }); fo.observe($('choices'), { childList: true, subtree: true }); obs.push(fo);
      onResize = () => { drawBackground(); fitText(); fitReset(); queueFit(); queueFocus(); }; window.addEventListener('resize', onResize);
      mirror();
      return true;
    } catch (e) { leave(); return false; }   // a scene that cannot be built: the old page is there, nothing is lost
  }

  // The way back to the map: the sentence being said is finished first (3 s at most); a second tap goes at once.
  const LEAVE_WAIT_MS = 3000;
  let leaving = null;
  function leaveSoon() {
    if (leaving) { leaving.now(); return; }
    if (!(LE.gate && root)) { welcome(); return; }
    let fired = false;
    const h = LE.gate.whenQuiet(() => { fired = true; leaving = null; welcome(); }, LEAVE_WAIT_MS);
    if (!fired) leaving = h;
  }

  function leave() {
    if (leaving) { leaving.cancel(); leaving = null; }
    if (dlg) dlg.stop();
    obs.forEach((m) => m.disconnect()); obs = [];
    if (focusRaf) { cancelAnimationFrame(focusRaf); focusRaf = 0; }
    if (fitRaf) { cancelAnimationFrame(fitRaf); fitRaf = 0; }
    fit = 1;
    if (onResize) { window.removeEventListener('resize', onResize); onResize = null; }
    MOVED.slice().reverse().forEach((id) => {
      const mark = homeOf[id], el = $(id);
      if (mark && mark.parentNode && el) { mark.parentNode.insertBefore(el, mark.nextSibling); mark.remove(); }
    });
    homeOf = {};
    if (root) root.remove();
    root = null; current = null; area = ''; mirroring = true; voiceOf = null; held = null;
    ['header', 'main'].forEach((s) => { const e = document.querySelector(s); if (e) e.inert = false; });
    document.body.classList.remove('in-scene');
  }

  // The character says these lines (voice ids, or { ids, pose }) one after another; the words follow in the box.
  function say(list, onEnd, keep) {
    if (!root) return;
    const lines = (list || []).map((l) => (typeof l === 'string' ? { ids: [l] } : l));
    mirroring = false;
    ensureDialogue().start(lines, {
      onLine: (i, line) => { voiceOf = (current.npc && line.speaker && line.speaker !== current.npc.id && LE.scenes.byNpc(line.speaker)) || null; drawNpc(line.pose || lastPose); if (LE.hintWire) LE.hintWire.line(line); showText([].concat(line.ids || line.id).map(text).join('')); mark(); },
      onEnd: () => { if (held) voiceOf = null; if (keep) { mirroring = false; if (replayShow) { voiceOf = null; drawNpc(held || 'talk'); showText(replayShow); } else if (held) drawNpc(held); } else { mirroring = true; drawNpc(lastPose); mirror(); } mark(); if (onEnd) onEnd(); },
      onReplayEnd: () => { mirroring = false; if (held || replayShow) voiceOf = null; drawNpc(replayShow ? (held || 'talk') : lastPose); if (replayShow) showText(replayShow); mark(); }   // a run again from the buttons: the last sentence stays, nothing else happens
    });
  }

  // say() whose `onEnd` is sure to come: what follows the words (the level that begins, the buttons after a win) must never wait on one callback. A watchdog looks
  // every second: when the character has not been talking for 3 seconds in a row (a sentence whose end was lost, another voice that took the box over and
  // finished), or far more time than the words need has passed (not counted while the page is hidden), onEnd runs - once. Not when she has left the screen
  // (it changed: clear() in app.js) or another guarded say took over.
  let guardToken = 0;
  function sayGuarded(list, onEnd, keep) {
    const tok = ++guardToken, g = genCount, t0 = Date.now();
    let fired = false, quiet = 0;
    const words = (list || []).reduce((n, l) => n + Math.min(60000, 3000 + 400 * [].concat(typeof l === 'string' ? [l] : (l.ids || l.id || [])).map((id) => text(id).length).reduce((x, y) => x + y, 0)), 0) + 15000;
    const fire = () => { if (fired || tok !== guardToken) return; fired = true; if (onEnd) onEnd(); };
    const watch = () => {
      if (fired || tok !== guardToken || !root || genCount !== g) return;
      quiet = dlg && dlg.state().running ? 0 : quiet + 1;
      if (quiet >= 3 || (Date.now() - t0 > words && !document.hidden)) { fire(); return; }
      setTimeout(watch, 1000);
    };
    say(list, fire, keep);
    setTimeout(watch, 1000);
  }

  // Coming into a place (or back to its list of levels): the first time with his greeting, then what to pick.
  // pick = the sentences that say what to do on this screen (default: the place's own "which level"); null = only be in the scene,
  // the page says its own sentences (a mini-game level). A character that has an "offer" picture holds it out while he asks.
  function ensure(a, pick) {
    const fresh = !root;
    if (!enter(a)) return false;
    const sc = current;
    document.querySelectorAll('#choices .ib-map').forEach((b) => b.remove());   // the top bar has this button
    if (pick === null) return true;
    const ids = pick === undefined ? [sc.lines.pick] : [].concat(pick);
    spoken = ids;   // what the replay button and the idle reminder say again on this page
    const ask = ids.map((id) => ({ ids: [id], pose: sc.npc.poses.offer ? 'offer' : undefined }));
    // the very first scene of the visit also says what the three buttons are (a child who cannot read cannot read them)
    const first = fresh && !controlsTold; if (first) { controlsTold = true; writeTold(); }
    const lines = (fresh && sc.lines.intro ? [{ ids: [sc.lines.intro] }] : [])   // (a place with no greeting of its own, the garden and the farm, goes straight to its question)
      .concat(ask, first ? [{ ids: ['npc.ui.controls'] }] : []);
    say(lines, () => { mirroring = false; if (ids.length) showText(text(ids[ids.length - 1])); });
    return true;
  }
  // The page's own sentences (what say() in app.js was given), said one by one through the dialogue: the box shows the sentence that is
  // being said, nothing else. The voice and the words are the same lines as before, only the gap between them is the dialogue's.
  function sayIds(ids, onEnd) {
    say([].concat(ids).map((id) => ({ ids: [id] })), onEnd, true);
    return { via: 'scene' };
  }
  // what is being said stops now, and nothing of it comes later (the pressed button has something to show or play: a sound, a row of lights)
  function hush() { if (dlg) dlg.stop(); mark(); }
  function pose(name) { drawNpc(name); }
  // The words of the level that is being played: `list` is what the replay button says from the start (the lines to say, as for say()), `showIds` what the
  // box shows once a short sentence is over. Called when the level begins and when the words after a win begin; the next screen clears it.
  // the box shows the last sentence of the ones it was given (the last one said, as at the end of the story); the others were said before it and are not put in the box together
  const lastText = (ids) => text([].concat(ids).slice(-1)[0]);
  function setReplay(list, showIds) {
    replayList = list && list.length ? list : null;
    replayShow = replayList && showIds && showIds.length ? lastText(showIds) : null;
  }
  // What the box shows after a short sentence changes while the level is played: the pointer while there is work to do, the last sentence (touch the green tick)
  // once everything is placed. Only the words of the box; the replay button still says the whole task.
  function showAfter(ids, replayLines, now) {
    if (replayList && ids && ids.length) replayShow = lastText(ids);
    if (replayShow && root && (now || !(dlg && dlg.state().running))) showText(replayShow);   // (now: a card has just been put down, the box changes its words at once, the voice that is running goes on and is not said again)   // nothing is being said: the box shows it now (a card taken out: the pointer is back)
    if (replayList && replayLines && replayLines.length) replayList = replayLines;   // the replay button says the same: the task, or the last sentence once all is placed
  }
  // Keep a mood (a pose name) on the character until hold(null): while a child works on a puzzle whose clue is her face, it does not change. Draws it now.
  function hold(name) { held = name || null; if (root && current) drawNpc(held || 'talk'); }

  // The screen changed (clear() in app.js): whatever the character was saying stops, the words follow the page again.
  let genCount = 0;
  function screenChanged() {
    genCount += 1; pending = null; saidText = ''; saidAt = 0; fbAt = 0; replayList = null; replayShow = null;
    if (!root) return;
    fitReset();   // a new screen starts at full size
    if (dlg) dlg.stop();
    mirroring = true; voiceOf = null; drawNpc('talk'); mirror(); mark();
    const r = $('scene-reward'); if (r) r.remove();
  }

  // Every settled win. A reward (the gems, written elsewhere) can hook in here:
  //   LE.sceneHooks.onTaskComplete = ({ taskId, area, npcId, container, result, narrated }) => Promise)
  // container = #scene-reward, in the middle of the scene; result = what settleLevelWin returned (the hook decides if there is a gem);
  // narrated = true when the dialogue box has already said the line (the hook must not say it again; we never do, so false).
  // The buttons of the result wait for that promise (at most 4 s), so a reward that never ends cannot lock the page. No hook: nothing happens.
  const REWARD_MAX_MS = 4000;
  let pending = null;
  function taskComplete(info) {
    const hookFn = window.LE && LE.sceneHooks && LE.sceneHooks.onTaskComplete;
    if (!root || typeof hookFn !== 'function') return Promise.resolve();
    let box = $('scene-reward');
    if (!box) { box = document.createElement('div'); box.id = 'scene-reward'; box.className = 'scene-reward'; box.setAttribute('aria-live', 'polite'); $('scene-stage').insertBefore(box, $('choices')); }
    let p;
    try { p = Promise.resolve(hookFn({ taskId: info.taskId, area: info.area || area, npcId: current.npc ? current.npc.id : '', container: box, result: info.result, narrated: false })); } catch (e) { p = Promise.resolve(); }
    const mine = genCount;
    const capped = Promise.race([p.catch(() => {}), new Promise((res) => setTimeout(res, REWARD_MAX_MS))]);
    pending = capped;
    return capped.then(() => { if (mine === genCount) { const b = $('scene-reward'); if (b && !b.childElementCount) b.remove(); } });
  }

  window.LE = window.LE || {};
  // LE.sceneHooks.onTaskComplete = fn is set by whoever has a reward (gems-ui.js); hooked tells it that a scene calls it, so the old direct call is skipped
  LE.sceneHooks = LE.sceneHooks || {};
  Object.defineProperty(LE.sceneHooks, 'hooked', { get: () => !!root, configurable: true });
  LE.scene = { enter, leave, ensure, say, sayGuarded, setReplay, showAfter, hush, sayIds, pose, hold, said, screenChanged, taskComplete, gen: () => genCount, active: () => !!root, area: () => area, talking: () => !!(dlg && dlg.state().running) };
})();
