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
  let root = null, current = null, area = '', dlg = null, mirroring = true, obs = [], homeOf = {}, onResize = null, lastPose = 'talk';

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
  function drawNpc(pose) {
    if (!root || !current) return;
    lastPose = pose || 'talk';
    const id = LE.scenes.npcPicture(current, lastPose, has);
    const body = root.querySelector('.scene-npc'), face = root.querySelector('.dlg-face');
    body.innerHTML = id ? img(id, 'npcpic') : '';
    body.dataset.art = id || ''; body.dataset.pose = lastPose;
    // the face in the box: the map portrait of the character (a picture drawn for the box is used when there is one)
    const f = current.npc.portrait;
    face.innerHTML = has(f) ? img(f, 'facepic') : '';
  }
  // stars and coins in the top bar: two pictures and two numbers (the long words of the page's own line are not wanted here)
  function hud() {
    const b = root && root.querySelector('.scene-balance');
    if (b && typeof state !== 'undefined') b.innerHTML = LE.glyphs.html('⭐', LE.artMap.icon('star')) + ' <span class="hud-n">' + state.stars + '</span> ' + LE.glyphs.html('💰', LE.artMap.icon('coin')) + ' <span class="hud-n">' + state.coins + '</span>';
    if (b && typeof state !== 'undefined') b.setAttribute('aria-label', '星星' + state.stars + '顆，金幣' + state.coins + '枚');
  }
  function showText(t) { if (root) root.querySelector('.dlg-text').textContent = t || ''; }
  function mirror() {
    if (!root || !mirroring) return;
    const fb = $('feedback').textContent.trim();
    showText(fb || $('prompt').textContent);
  }

  function build() {
    const o = document.createElement('div');
    o.id = 'scene'; o.className = 'scene scene-' + area + ' npc-' + current.npc.side;
    o.setAttribute('role', 'region'); o.setAttribute('aria-label', current.npc.name + '的場景');
    o.innerHTML = '<div class="scene-bg" aria-hidden="true"></div>' +
      '<div class="scene-npc" aria-hidden="true"></div>' +
      '<div class="scene-top" id="scene-top"><span class="scene-hud" id="scene-hud"></span></div>' +
      '<div class="scene-stage" id="scene-stage"></div>' +
      '<div class="scene-dialog" role="group" aria-label="' + current.npc.name + '說">' +
        '<span class="dlg-name">' + current.npc.name + '</span><span class="dlg-face" aria-hidden="true"></span>' +
        '<p class="dlg-text" aria-live="polite"></p>' +
        '<button type="button" class="dlg-replay" aria-label="再聽一次"></button>' +
        '<button type="button" class="dlg-next" aria-label="下一句"><span class="tri" aria-hidden="true"></span></button>' +
      '</div>';
    return o;
  }

  function enter(a) {
    if (root) return true;
    const sc = LE.scenes.forArea(a);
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
      iconButton('回村莊', 'map', 'svg:arrow-back', () => welcome(), 'ib-map', 'scene-top');
      $('scene-top').append($('scene-hud'));
      $('scene-hud').innerHTML = '<span class="scene-balance"></span>';
      hud();
      $('scene-hud').prepend($('roundhud'));   // the stars of the round sit in the top bar
      root.querySelector('.dlg-replay').innerHTML = LE.glyphs.html('🔈', LE.artMap.icon('speaker'));
      root.querySelector('.dlg-replay').onclick = () => { if (dlg && dlg.state().running) dlg.replay(); else speak(); };
      root.querySelector('.dlg-next').onclick = () => { if (dlg && dlg.state().running) dlg.skip(); };
      if (has(LE.scenes.UI_ART.next)) root.querySelector('.dlg-next').innerHTML = img(LE.scenes.UI_ART.next, 'nextpic');
      ['header', 'main'].forEach((s) => { const e = document.querySelector(s); if (e) e.inert = true; });
      document.body.classList.add('in-scene');
      drawBackground(); drawNpc('talk');
      root.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG') { const up = t.parentElement; t.remove(); if (up && up.classList.contains('scene-npc')) { up.dataset.art = ''; } } }, true);
      [['prompt', mirror], ['feedback', mirror]].forEach(([id, fn]) => { const m = new MutationObserver(fn); m.observe($(id), { childList: true, characterData: true, subtree: true }); obs.push(m); });
      const bal = new MutationObserver(hud);
      bal.observe($('balance'), { childList: true, characterData: true, subtree: true }); obs.push(bal);
      onResize = () => drawBackground(); window.addEventListener('resize', onResize);
      mirror();
      return true;
    } catch (e) { leave(); return false; }   // a scene that cannot be built: the old page is there, nothing is lost
  }

  function leave() {
    if (dlg) dlg.stop();
    obs.forEach((m) => m.disconnect()); obs = [];
    if (onResize) { window.removeEventListener('resize', onResize); onResize = null; }
    MOVED.slice().reverse().forEach((id) => {
      const mark = homeOf[id], el = $(id);
      if (mark && mark.parentNode && el) { mark.parentNode.insertBefore(el, mark.nextSibling); mark.remove(); }
    });
    homeOf = {};
    if (root) root.remove();
    root = null; current = null; area = ''; mirroring = true;
    ['header', 'main'].forEach((s) => { const e = document.querySelector(s); if (e) e.inert = false; });
    document.body.classList.remove('in-scene');
  }

  // The character says these lines (voice ids, or { ids, pose }) one after another; the words follow in the box.
  function say(list, onEnd) {
    if (!root) return;
    const lines = (list || []).map((l) => (typeof l === 'string' ? { ids: [l] } : l));
    mirroring = false;
    ensureDialogue().start(lines, {
      onLine: (i, line) => { drawNpc(line.pose || 'talk'); showText([].concat(line.ids || line.id).map(text).join('')); },
      onEnd: () => { mirroring = true; drawNpc('talk'); mirror(); if (onEnd) onEnd(); }
    });
  }

  // Coming into a place (or back to its list of levels): the first time with his greeting, then what to pick.
  function ensure(a) {
    const fresh = !root;
    if (!enter(a)) return false;
    const sc = current;
    say(fresh ? [sc.lines.intro, sc.lines.pick] : [sc.lines.pick]);
    if (window.LE && LE.coach) LE.coach.use(() => [sc.lines.pick]);
    return true;
  }
  function pose(name) { drawNpc(name); }

  window.LE = window.LE || {};
  LE.scene = { enter, leave, ensure, say, pose, active: () => !!root, area: () => area };
})();
