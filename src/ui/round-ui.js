/* UI: the level list of an area, playing a level (tap, hold-and-place, drag), the win and fail panels, the home
   screen, the map. Rules are in src/game/round.js, content in src/content/levels*.js, unlocking in src/domain/unlock.js. */
let round = null, lvl = null, seedUsed = 0, held = null, fullTimer = null, drag = null;
let fb = null, lockTimer = null, buttonTimer = null;   // fb: the marks of the last wrong answer, kept on screen until the child changes something

// ---------- the list of levels of an area ----------
function levelNodeLabel(p, hasContent) {
  if (!hasContent) return '第 ' + p.order + ' 關 尚未開放';
  if (!p.unlocked) return '第 ' + p.order + ' 關 還沒解鎖，先完成上一關';
  return '第 ' + p.order + ' 關' + (p.bestStars ? '，最佳 ' + p.bestStars + ' 顆星' : '，還沒玩過');
}
// The picture of a level's card in the list (LE.stories.cardOf says what it is): a file from the art list, one picture or several, things on
// a base (a shelf, a basket), a dashed empty place. '' when the art list does not know a picture (the card then shows the number only).
function cardArtHtml(card) {
  const files = (LE.art && LE.art.files) || {};
  const im = (id, cls) => files[id] ? '<img class="art ' + cls + '" src="' + files[id].file + '" alt="" draggable="false">' : '';
  if (!card) return '';
  if (card.kind === 'one') return im(card.ids[0], 'c1');
  if (card.kind === 'row') return card.ids.map(id => im(id, 'cr n' + card.ids.length)).join('');
  return im(card.base, 'cbase') + '<span class="con n' + card.ids.length + (card.slot ? ' withslot' : '') + '">' + card.ids.map(id => im(id, 'cs')).join('') + (card.slot ? '<i class="cslot"></i>' : '') + '</span>';
}
function showArea(area) {
  active = area;
  if (LE.storyUi && LE.storyUi.enter(area)) return;   // a place with a story: its character tells it (story-ui.js); else the list of levels
  clear({ math: '兔子的水果商店', logic: '狐狸的智慧森林', story: '小熊故事屋', garden: '小鳥的花園', farm: '山羊的農場' }[area] || '選一關', '選一關開始。完成前一關就會打開下一關。', ['ui.area.pick']);   // (the title is what a screen reader says: the place's own name)
  const oldStory = (def) => !/[?&](story|scene)=off(&|$)/.test(location.search) && !!(LE.storyFlow && LE.storyFlow.legacyHidden && LE.storyFlow.legacyHidden(def.id));   // a task that a released chapter replaces is not listed (its progress stays in the save)
  // the place's chapter comes first (its four levels, replayable: the forest and the story house do not list them among their old tasks), then the old tasks no chapter has replaced
  const chapterDef = (() => {
    if (/[?&](story|scene)=off(&|$)/.test(location.search) || !LE.stories || !LE.storyFlow) return null;
    const e = LE.stories.mainline().filter(m => m.placeId === area)[0];
    return e && LE.stories.chapter(e.chapterId) && LE.storyFlow.released(e) ? LE.tasks.getDefinition(e.taskId) : null;
  })();
  const defs = (chapterDef ? [chapterDef] : []).concat(LE.tasks.byArea(area).filter(def => !oldStory(def) && !(chapterDef && def.id === chapterDef.id)));
  defs.forEach((def, di) => {
    const row = document.createElement('div');
    row.className = 'taskrow' + (chapterDef && di > 0 ? ' legacy' : '');   // (a stitched line sets the old tasks apart; no words)
    row.dataset.task = def.id;
    if (defs.length > 1 && !chapterDef) {
      const h = document.createElement('strong');
      h.textContent = def.title;
      row.append(h);
    }
    const progress = LE.unlock.taskProgress(state.levels, def.id);
    const cardOf = (p) => { const st = LE.stories && LE.stories.storyOfLevel(p.levelId); return st && st.card && cardArtHtml(st.card) ? st.card : null; };
    const cards = !/[?&](story|scene)=off(&|$)/.test(location.search) && !!LE.scene && progress.length > 0 && progress.every(p => LE.levels.has(p.levelId) && cardOf(p));   // a chapter's four levels: big cards with the level's picture; an old task: the numbers
    if (cards) row.classList.add('cards');
    progress.forEach(p => {
      const has = LE.levels.has(p.levelId);
      const b = document.createElement('button');
      b.className = 'node' + (has && p.unlocked ? '' : ' off');
      b.dataset.level = p.levelId;
      b.setAttribute('aria-label', levelNodeLabel(p, has));
      b.disabled = !(has && p.unlocked);
      const ico = (g, name) => LE.glyphs.html(g, LE.artMap.icon(name));
      if (cards) {   // (the number small in a corner, the picture, the stars as the game's star pictures; a level not open yet: the picture faded and the coloured lock at the lower right)
        b.classList.add('card');
        b.innerHTML = '<span class="cn">' + p.order + '</span><span class="cart' + (p.unlocked ? '' : ' faded') + '">' + cardArtHtml(cardOf(p)) + '</span>' + (p.unlocked ? '<small>' + ico('★', 'star').repeat(p.bestStars) + ico('☆', 'star-empty').repeat(3 - p.bestStars) + '</small>' : '') + (p.unlocked ? '' : '<span class="clock">' + ico('🔒', 'lock') + '</span>');
        b.onclick = () => play(p.levelId);
        row.append(b);
        return;
      }
      b.innerHTML = '<span class="n">' + (has && !p.unlocked ? ico('🔒', 'lock') : p.order) + '</span><small>' + (has ? ico('★', 'star').repeat(p.bestStars) + ico('☆', 'star-empty').repeat(3 - p.bestStars) : '尚未開放') + '</small>';
      b.onclick = () => play(p.levelId);
      row.append(b);
    });
    // a locked level is a disabled button (guide.css lets the tap fall through to the row): answer it with a voice, start nothing
    row.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('.node:not(:disabled)')) return;
      const hit = [...row.querySelectorAll('.node:disabled')].find(n => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
      if (hit) { if (hit.classList.contains('card')) { hit.classList.remove('shake'); void hit.offsetWidth; hit.classList.add('shake'); } else say(['ui.area.locked'], false); }   // (a locked card only wobbles: no words)
    });
    $('visual').append(row);
  });
  // the little books under the four cards of the story house, side by side: the zhuyin book and the English letters book. Each shows only when a group of it has
  // all its recordings (a book with none shows no entry at all), and each is its own screen, list and progress.
  if (area === 'story' && !/[?&](story|scene)=off(&|$)/.test(location.search) && LE.scene && LE.minigame) {
    const books = [
      { id: 'zybook', ui: LE.minigame.symbolsUI, label: '注音小書', art: 'icon.zy-book', cover: 'ㄅㄆㄇ' },
      { id: 'enbook', ui: LE.minigame.lettersUI, label: '字母小書', art: 'icon.en-book', cover: 'ABC' }
    ].filter((b) => b.ui && b.ui.hasGroups());
    if (books.length) {
      const shelf = document.createElement('div'); shelf.className = 'zyshelf';
      books.forEach((b) => {
        const book = document.createElement('button');
        book.type = 'button'; book.className = 'zybook'; book.id = b.id; book.setAttribute('aria-label', b.label);
        const bookArt = LE.art && LE.art.files && LE.art.files[b.art];
        const cover = '<span class="zyb-cover" aria-hidden="true">' + b.cover + '</span>';
        book.innerHTML = bookArt ? '<img class="zyb-img" src="' + bookArt.file + '" alt="" draggable="false">' : cover;
        const bi = book.querySelector('img.zyb-img'); if (bi) bi.onerror = () => { book.innerHTML = cover; };   // (a picture that will not load: the plain cover)
        book.onclick = () => b.ui.open({ back: () => showArea('story') });
        shelf.append(book);
      });
      $('visual').append(shelf);
    }
  }
  iconButton('回村莊', 'map', 'svg:arrow-back', welcome, 'ib-map');
  if (LE.coach) LE.coach.calm();   // the list of levels is a choosing screen: said once, no reminder (the levels keep theirs)
  if (!(LE.scene && LE.scene.ensure(area))) say(spoken, false);   // in a scene the character greets and asks which level (scene.js); else the page says it
}

// ---------- a round ----------
function needText(v) {
  if (lvl.minPlaced) return '先放一些東西進去';
  const countLevel = LE.round.clausesOf(lvl).some(c => c.type === 'count' || c.type === 'min-kind');
  if (!countLevel && lvl.slots.length === 1 && lvl.slots[0].capacity === 1) return '請先選一個';
  return '還要放 ' + v.need + ' ' + (lvl.unit || '個');
}
// the real picture for something on this level's screen (null: the old emoji / drawing is used)
const art = (role, o) => LE.artMap.artFor(lvl && lvl.levelId, role, o);
function itemButton(it, inSlot, fixed) {
  const b = document.createElement('button');
  b.className = 'item' + (inSlot ? ' sel' : '') + (fixed ? ' fixed' : '') + (held === it.id ? ' held' : '');
  b.setAttribute('aria-label', it.label + (fixed ? '（本來就在這裡）' : inSlot ? '（已選，再按一下拿出來）' : held === it.id ? '（拿在手上，點一個空格放下）' : ''));
  b.dataset.item = it.id;
  b.innerHTML = (it.glyph ? '<span class="g">' + LE.glyphs.html(it.glyph, art('item', it)) + '</span>' : '') + '<small>' + it.label + '</small>';
  if (fixed) { b.disabled = true; return b; }
  b.onclick = () => { if (drag && drag.moved) return; onItem(it.id); };
  b.addEventListener('pointerdown', e => startDrag(e, it.id));
  return b;
}
// A candidate in the box: the card plus a small speaker that only says its name (no select, no mistake).
function trayOption(it, stack) {
  const w = document.createElement('div');
  w.className = 'opt';
  const btn = itemButton(it, false, false);
  w.append(btn);
  if (stack) {   // level.stackSame: one pile for each kind, a tap takes one card; the dots tell how many are left, an empty pile fades
    w.classList.add('stack');
    const dots = document.createElement('span');
    dots.className = 'stackdots';
    dots.setAttribute('aria-hidden', 'true');
    dots.textContent = '●'.repeat(stack.left);
    w.append(dots);
    btn.setAttribute('aria-label', it.label + '（還有 ' + stack.left + ' 張）');
    if (!stack.left) { w.classList.add('spent'); btn.disabled = true; }
  }
  if (lvl && lvl.itemSpeakers === false) return w;   // a level that would give the answer away by a card's name (the listening level): no small speaker on its cards
  const r = document.createElement('button');
  r.className = 'replay';
  r.dataset.replay = it.id;
  r.innerHTML = LE.glyphs.html('🔈', LE.artMap.icon('speaker'));
  r.setAttribute('aria-label', '再聽一次：' + it.label);
  r.onclick = e => { e.stopPropagation(); say([it.voice], true); };
  w.append(r);
  return w;
}
let platesSeen = {};   // plates look: how many snacks each plate showed at the last drawing (who hops)
function slotElement(s, def) {
  let plateBox = null;
  const d = document.createElement('div');
  d.className = 'slot' + (held && round.targetsFor(held).includes(s.id) ? ' target' : '');   // only the places with room glow
  d.dataset.slot = s.id;
  d.dataset.cap = s.capacity;
  if (s.items.length) d.classList.add('filled');
  d.setAttribute('aria-label', def.label || def.caption || '答案');
  if (def.glyph) {
    d.classList.add('has-g');
    if (def.glyph === '❓' || def.silhouette) d.classList.add('ask');   // the picture is the question mark: it is the place itself (cards-big.css)
    const g = document.createElement('span');
    g.className = 'g';
    g.innerHTML = LE.glyphs.html(def.glyph, art('slot', def));
    d.append(g);
    if (lvl.slotLook === 'plates') {   // the snacks lie on the plate of the picture (the plate's place is fixed in the picture: cards-big.css .platebox)
      plateBox = document.createElement('span'); plateBox.className = 'platebox'; g.append(plateBox);
      if (s.items.length && platesSeen[s.id] !== s.items.length) g.classList.add('hop');   // the guest who has just been given a snack hops once
      platesSeen[s.id] = s.items.length;
    }
  }
  const stepNo = def.dots || (/第\s*(\d)\s*步/.exec(def.caption || '') || [])[1];   // 'step 2' is shown as two dots on the big cards (the word stays as the label for the reader)
  if (stepNo && lvl.cardLook === 'big') {
    const sd = document.createElement('span');
    sd.className = 'stepdots';
    sd.setAttribute('aria-hidden', 'true');
    sd.textContent = '●'.repeat(+stepNo);
    d.append(sd);
  }
  if (def.caption) {
    const cap = document.createElement('small');
    cap.className = 'cap';
    cap.textContent = def.caption;
    d.append(cap);
  }
  if (def.silhouette) d.classList.add('silhouette');   // the place shows the card that belongs in it as a pale shadow (cards-big.css)
  const into = plateBox || d;
  s.items.forEach((it, i) => into.append(itemButton(it, true, s.fixed[i])));
  if (!plateBox) for (let i = s.items.length; i < s.capacity; i++) {
    const e = document.createElement('span');
    e.className = 'empty';
    e.setAttribute('aria-hidden', 'true');
    d.append(e);
  }
  if (lvl.dots) {
    const c = document.createElement('span');
    c.className = 'dots';
    c.setAttribute('aria-label', '籃子裡有 ' + s.items.length + ' 顆');
    c.textContent = '●'.repeat(s.items.length) + '○'.repeat(s.capacity - s.items.length);
    d.append(c);
  }
  d.onclick = e => { if (held && e.target.closest('.item') === null) onSlot(s.id); };
  return d;
}

// ---------- the round bar (stars left this round, the character) and the marks of a wrong answer ----------
function renderHud() {
  const hud = $('roundhud');
  if (!round) { hud.hidden = true; return; }
  const wrong = Math.min(3, round.view().wrongCount);
  hud.hidden = false;
  $('roundstars').setAttribute('aria-label', '這一輪還有 ' + (3 - wrong) + ' 顆星');
  $('roundstars').innerHTML = [0, 1, 2].map(i => '<span class="rs' + (i < 3 - wrong ? '' : ' gone') + '">' + LE.glyphs.html(i < 3 - wrong ? 'svg:star-full' : 'svg:star-grey') + '</span>').join('');
  const FACE = { confused: 'svg:char-confused', happy: 'svg:char-happy', comfort: 'svg:char-comfort' };
  $('mascot').innerHTML = LE.glyphs.html(fb && FACE[fb.mood] ? FACE[fb.mood] : '');
}
function mark(el, cls, icon) {
  if (!el) return;
  el.classList.add(cls);
  if (icon) { const q = document.createElement('span'); q.className = 'qm'; q.setAttribute('aria-hidden', 'true'); q.innerHTML = LE.glyphs.html(icon); el.append(q); }
}
function applyMarks() {
  document.body.classList.toggle('calm', !motion.motionOn());
  fb.targets.forEach(t => {
    const slot = document.querySelector('[data-slot="' + t.slotId + '"]');
    if (!slot) return;
    if (t.type === 'short') {
      slot.classList.add('feedback-short');
      const s = document.createElement('span');
      s.className = 'shortmark';
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = LE.glyphs.html('svg:mark-short');
      slot.append(s);
    } else if (t.type === 'wrong-slot') {
      mark(slot, 'feedback-wrong', 'svg:mark-wrong');
    } else {
      mark(slot, 'feedback-wrong');
      mark(slot.querySelector('[data-item="' + t.itemId + '"]'), 'feedback-wrong', 'svg:mark-wrong');
    }
  });
}
// While the marks and the voice play the answer area is locked, so a quick extra tap does not cut them short. Only a
// timer unlocks it (never an animation event), and every screen change unlocks it too.
function lockInput(ms) {
  clearTimeout(lockTimer);
  $('panel').classList.add('locked');
  $('visual').inert = true;
  $('choices').inert = true;
  lockTimer = setTimeout(unlockInput, ms);
}
function cancelRoundTimers() {
  clearTimeout(buttonTimer);
  buttonTimer = null;
  unlockInput();
}
function unlockInput() {
  clearTimeout(lockTimer);
  lockTimer = null;
  $('panel').classList.remove('locked');
  $('visual').inert = false;
  $('choices').inert = false;
}
// The pictures of a level that have not arrived yet (a slow line): the places and cards are not shown as empty frames; the whole block
// is held invisible and fades in when every picture is there (or has failed: it is then drawn with its old drawing), at most 2.5 s.
function waitPics() {
  const boxes = [$('visual'), $('choices')].filter(Boolean);
  const late = boxes.flatMap(b => [...b.querySelectorAll('img.art')]).filter(i => !i.complete);
  if (!late.length) return;
  boxes.forEach(b => b.classList.add('pics-wait'));
  let n = late.length, ended = false;
  const fin = () => { if (!ended) { ended = true; boxes.forEach(b => b.classList.remove('pics-wait')); } };
  late.forEach(i => { const one = () => { if (--n <= 0) fin(); }; i.addEventListener('load', one, { once: true }); i.addEventListener('error', one, { once: true }); });
  setTimeout(fin, 2500);
}
function renderRound(keepFeedback) {
  if (round && trayRound === round) holdTray(true);   // the box as it stands before this move (its biggest height so far is kept)
  if (!keepFeedback) { fb = null; $('panel').removeAttribute('data-feedback'); }
  const v = round.view();
  document.body.classList.toggle('card-big', lvl.cardLook === 'big');   // the big picture cards of the chapters of the main story (cards-big.css)
  document.body.classList.toggle('card-stack', !!lvl.stackSame);
  $('choices').dataset.cards = String(v.tray.length);   // how many cards in the box: four to six are laid out in two rows
  $('visual').replaceChildren();
  $('choices').replaceChildren();
  if (lvl.replay && LE.storyUi) LE.storyUi.addReplay(lvl);   // 'look again' / 'listen again' of a level that has one (story-ui.js)
  const slotView = {};
  v.slots.forEach(s => { slotView[s.id] = s; });
  const defOf = id => lvl.slots.find(x => x.id === id);
  if (lvl.goal) {
    const g = document.createElement('div');
    g.className = 'goal';
    g.setAttribute('role', 'img');
    g.setAttribute('aria-label', lvl.goal.label);
    g.innerHTML = lvl.goal.glyphs.map(x => LE.glyphs.html(x, art('glyph', x))).join(' ');
    $('visual').append(g);
  }
  const sectioned = !!lvl.groups && lvl.slots.every(x => x.accepts && x.accepts.length);
  if (sectioned) {
    // two-step question: each part reads top to bottom - heading, its own gap, then its own candidates
    lvl.groups.forEach(g => {
      const sec = document.createElement('section');
      sec.className = 'part';
      const h = document.createElement('strong');
      h.className = 'parthead';
      h.innerHTML = (g.glyph ? LE.glyphs.html(g.glyph, art('group', g)) + ' ' : '') + LE.glyphs.html(g.label);
      sec.append(h);
      lvl.slots.filter(x => x.accepts.includes(g.id)).forEach(x => sec.append(slotElement(slotView[x.id], x)));
      const tr = document.createElement('div');
      tr.className = 'traygroup';
      tr.dataset.group = g.id;
      v.tray.filter(it => it.group === g.id).forEach(it => tr.append(trayOption(it)));
      sec.append(tr);
      $('visual').append(sec);
    });
  } else if (lvl.sequence) {
    const row = document.createElement('div');
    row.className = 'seq';
    row.dataset.cells = lvl.sequence.length;   // a long row (the bridge: six) draws its gaps small so it stays one line (art.css)
    row.setAttribute('aria-label', '要看的順序');
    lvl.sequence.forEach(c => {
      if (c.slot) { row.append(slotElement(slotView[c.slot], defOf(c.slot))); return; }
      const cellEl = document.createElement('span');
      cellEl.className = 'cell';
      cellEl.setAttribute('role', 'img');
      cellEl.setAttribute('aria-label', c.label);
      cellEl.innerHTML = LE.glyphs.html(c.glyph, art('glyph', c));
      row.append(cellEl);
    });
    $('visual').append(row);
  } else if (lvl.stage && LE.seaStage) {   // chapter 6, level 1: the stage with the frogs and 波波 (sea-stage.js)
    LE.seaStage.draw(v, slotView, defOf);
  } else if (lvl.shaker && LE.shakerStage) {   // chapter 6, level 2: the shaker with 波波 and the frogs (shaker-stage.js)
    LE.shakerStage.draw(v, slotView, defOf);
  } else if (lvl.song && LE.songStage) {   // chapter 6, level 3: the six cells of the song with 波波 and the frogs (song-stage.js)
    LE.songStage.draw(v, slotView, defOf);
  } else if (lvl.layout) {
    lvl.layout.forEach(block => {
      const b = document.createElement('div');
      b.className = 'block';
      const h = document.createElement('strong');
      h.innerHTML = LE.glyphs.html(block.glyph, art('block', block)) + ' ' + LE.glyphs.html(block.label);
      b.append(h);
      const row = document.createElement('div');
      row.className = 'seq';
      block.slots.forEach(id => row.append(slotElement(slotView[id], defOf(id))));
      b.append(row);
      $('visual').append(b);
    });
  } else if (v.slots.length > 1) {
    const row = document.createElement('div');
    row.className = 'seq';
    if (lvl.cardLook === 'big') row.dataset.cells = v.slots.length;   // (other levels keep their rows as they were: art.css has rules for data-cells)
    if (lvl.slotLook) row.dataset.look = lvl.slotLook;   // how the places are drawn (art.css): 'baskets' = a big picture over the places of each
    v.slots.forEach(s => row.append(slotElement(s, defOf(s.id))));
    $('visual').append(row);
  } else if (lvl.slotLook === 'rows') {   // one place drawn like the rows of several (cards-big.css)
    const row = document.createElement('div');
    row.className = 'seq'; row.dataset.look = 'rows';
    v.slots.forEach(s => row.append(slotElement(s, defOf(s.id))));
    $('visual').append(row);
  } else {
    v.slots.forEach(s => $('visual').append(slotElement(s, defOf(s.id))));
  }
  if (sectioned) {
    // candidates already sit under their own gap
  } else if (lvl.groups) {
    lvl.groups.forEach(g => {
      const items = v.tray.filter(it => it.group === g.id);
      const row = document.createElement('div');
      row.className = 'traygroup';
      row.dataset.group = g.id;
      const h = document.createElement('strong');
      h.textContent = g.label;
      row.append(h);
      items.forEach(it => row.append(trayOption(it)));
      $('choices').append(row);
    });
  } else {
    const lead = document.createElement('span');
    lead.className = 'lead';
    lead.innerHTML = LE.glyphs.html('👇', LE.artMap.icon('hint')) + ' 選好，放進上面的空格';
    $('choices').append(lead);
    if (lvl.stackSame) {
      const kinds = [];
      lvl.items.forEach(i => { if (!kinds.includes(i.kind)) kinds.push(i.kind); });
      kinds.forEach(k => {
        const left = v.tray.filter(i => i.kind === k);
        $('choices').append(trayOption(left[0] || lvl.items.find(i => i.kind === k && !i.fixed) || lvl.items.find(i => i.kind === k), { left: left.length }));
      });
      $('choices').dataset.cards = String(kinds.length);
    } else if (lvl.stage || lvl.shaker || lvl.song) {   // the stage's (and the shaker's) things wait in one row of their own, the curtain below it (sea-stage.css)
      const tr = document.createElement('div');
      tr.className = 'sea-tray';
      tr.dataset.n = String(lvl.items.filter(i => i.fixedIn === undefined).length);   // (how many things there were: the row keeps its height while they leave it)
      v.tray.forEach(it => tr.append(trayOption(it)));
      $('choices').append(tr);
    } else v.tray.forEach(it => $('choices').append(trayOption(it)));
  }
  if (lvl.shaker && LE.shakerStage) LE.shakerStage.afterChoices($('choices'));
  if (lvl.song && LE.songStage) LE.songStage.afterChoices($('choices'));   // one card for each instrument, the play button   // the little waves of the materials that have been shaken
  if (lvl.stage && LE.seaStage) LE.seaStage.curtainButton($('choices'));   // the try before the green tick
  const done = document.createElement('button');
  done.id = 'done';
  done.className = 'iconbtn ib-done';
  done.innerHTML = '<span class="ib">' + LE.glyphs.html('svg:check', LE.artMap.icon('check')) + '</span>';
  done.append(document.createTextNode('完成'));   // the word is a text node of the button itself (selectors that look for the button by its word keep working)
  done.disabled = !v.canComplete;
  done.onclick = onDone;
  $('choices').append(done);
  const why = document.createElement('span');
  why.id = 'why';
  why.textContent = v.canComplete || (lvl.gate && v.need === 0) ? '' : needText(v);
  why.style.cssText = 'font-size:16px;align-self:center';
  $('choices').append(why);
  renderHud();
  if (LE.hintWire) LE.hintWire.sync(lvl, round);   // the green tick: the hand taps it when it waits for a while
  if (fb) applyMarks();
  if (lvl.memoryPreview && LE.ch02Lights) LE.ch02Lights.sync(lvl, round);
  if (lvl.replay && lvl.replay.auto && LE.storyUi) LE.storyUi.autoReplay(lvl, round);   // replay.auto: the replay runs by itself once, as the round begins   // a level that shows something first (the lights of chapter 2) shows it once per round
  holdTray(false);
}
// The box of cards keeps the height it had at the start of the round: when a card goes to its place and a row of the box is empty, the frames above do not
// move (the middle of the screen is centred between the top bar and the words, so a box that shrinks would move them).
let trayRound = null, trayMin = 0, traySize = '';
function holdTray(measure) {
  const c = $('choices');
  if (!c || document.querySelector('.ch06-stage')) return;   // (chapter 6 lays its own stage out: the cards go onto the picture)
  const size = window.innerWidth + 'x' + window.innerHeight;
  if (trayRound !== round || traySize !== size) { trayRound = round; traySize = size; trayMin = 0; c.style.removeProperty('--tray-min'); }
  if (!measure) return;   // (at the end of a drawing the box is still settling: its height is taken just before the next move)
  const h = c.offsetHeight;
  if (h > trayMin) trayMin = h;
  if (trayMin > 0) c.style.setProperty('--tray-min', trayMin + 'px');
}
function showFull() {
  const text = LE.voiceLines.textOf('common.full');
  $('feedback').textContent = text;
  clearTimeout(fullTimer);
  fullTimer = setTimeout(() => { if ($('feedback').textContent === text) $('feedback').textContent = ''; }, 800);
}
let finishTimer = null;
const FINISH_WAIT_MS = 1500;
let viewBefore = null;   // the round as it was before the last move (a story answers the move that made something true)
// "all is placed" for the last sentence of a level: it can be finished and - on a counting level, where done may be pressed with too few - every place is full or no card is left on the tray
function allPlaced(v) { return !!v && v.canComplete && (!(lvl && lvl.minPlaced) || v.slots.every((s) => s.items.length >= s.capacity) || v.tray.length === 0); }
function afterMove(r) {
  clearTimeout(finishTimer);
  if (r.speak.length) say(r.speak);
  const sty = lvl && LE.storyUi && LE.storyUi.storyOf(lvl.levelId), now = round.view(), wasHeld = held;
  const finLines = sty ? LE.storyUi.finishLines(sty) : null;
  const becameReady = !!(finLines && allPlaced(now) && !allPlaced(viewBefore));   // everything is placed just now: only now the last sentence is said
  let spokeStory = false;
  if (sty && viewBefore && ['placed', 'moved', 'replaced', 'swapped'].includes(r.action)) {
    let said = LE.storyUi.placeLines(sty, viewBefore, now);   // quick taps: the newest answer cuts the one before, none waits in a queue
    // a level that pauses on the finished picture (level.beforeResult: the door stays 1.5 s) lets the child look first: the last sentence comes after the pause
    const wait = becameReady && lvl.beforeResult;
    if (said && becameReady && !wait) said = said.concat(finLines);   // the answer to the placing first, then touch-the-green-tick
    if (wait) { clearTimeout(finishTimer); const lv0 = lvl, rd0 = round; finishTimer = setTimeout(() => { if (round === rd0 && lvl === lv0 && allPlaced(round.view()) && LE.scene && LE.scene.active()) LE.scene.say(finLines, () => { if (LE.coach) LE.coach.rest(); }, true); }, FINISH_WAIT_MS); }
    if (said) { spokeStory = true; LE.scene.say(said, () => { if (LE.coach) LE.coach.rest(); }, true); }
  }
  viewBefore = now;
  held = null;
  if (sty && LE.scene && LE.scene.showAfter) LE.scene.showAfter(allPlaced(now) ? LE.storyUi.finishLine(sty) : LE.storyUi.pointOf(sty), allPlaced(now) && finLines ? finLines : LE.storyUi.taskLines(sty));   // the box and the replay button: the last sentence once all is placed, the task otherwise
  renderRound();
  // once a card is down and all is placed, the box says what to do next (a story: the last sentence, once, when it becomes true)
  if (!spokeStory && LE.scene && LE.scene.active() && (sty ? becameReady && !lvl.beforeResult : wasHeld && now.canComplete)) say(levelIdle());
  $('feedback').textContent = '';
  if (r.action === 'full') showFull();
}
// a tap on an item: in a slot -> take it out; on the tray -> into its slot, or pick it up when it could go to several slots
function onItem(id) {
  if (!round) return;
  const inSlot = round.view().slots.some(s => s.items.some(i => i.id === id));
  if (inSlot) {
    if (held) { const s = round.view().slots.find(x => x.items.some(i => i.id === id)); return onSlot(s.id); }
    return afterMove(round.tap(id));
  }
  if (held === id) { held = null; renderRound(); return; }
  const targets = round.targetsFor(id);
  if (round.acceptingSlots(id).length > 1) {   // two or more places could take it (full or not): always pick it up first, so the level plays one way from start to finish
    held = id;
    const it = lvl.items.find(i => i.id === id);
    say((lvl.speakItems && it.voice ? [it.voice] : []).concat(['ui.round.held']));   // what to do with it (its name only on a level that asks for it)
    renderRound();
    $('feedback').textContent = '選一個空格，把它放下去。';
    return;
  }
  afterMove(round.tap(id));
}
function onSlot(slotId) {
  if (!round || !held) return;
  afterMove(round.place(held, slotId));
}
// ---------- dragging (pointer events: mouse, pen and touch). Tap and hold-and-place work without it. ----------
function startDrag(e, id) {
  if (e.button !== undefined && e.button !== 0) return;
  drag = { id, x: e.clientX, y: e.clientY, moved: false, ghost: null, pointer: e.pointerId };
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', cancelDrag);
}
function moveDrag(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
  if (!drag.moved) {
    drag.moved = true;
    const src = document.querySelector('[data-item="' + drag.id + '"]');
    drag.ghost = src.cloneNode(true);
    drag.ghost.className = 'item ghost';
    drag.ghost.removeAttribute('data-item');
    drag.ghost.style.cssText = 'position:fixed;pointer-events:none;z-index:9;transform:translate(-50%,-50%)' + (motion.motionOn() ? ' scale(1.1)' : '');
    document.body.append(drag.ghost);
  }
  drag.ghost.style.left = e.clientX + 'px';
  drag.ghost.style.top = e.clientY + 'px';
  document.querySelectorAll('.slot.over').forEach(x => x.classList.remove('over'));
  const t = slotAt(e.clientX, e.clientY);
  if (t) t.classList.add('over');
}
function slotAt(x, y) {
  const el = document.elementFromPoint(x, y);
  return el ? el.closest('[data-slot]') : null;
}
function finishDrag() {
  window.removeEventListener('pointermove', moveDrag);
  window.removeEventListener('pointerup', endDrag);
  window.removeEventListener('pointercancel', cancelDrag);
  if (drag && drag.ghost) drag.ghost.remove();
  document.querySelectorAll('.slot.over').forEach(x => x.classList.remove('over'));
}
function endDrag(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  const d = drag;
  const target = d.moved ? slotAt(e.clientX, e.clientY) : null;
  finishDrag();
  if (!d.moved) { drag = null; return; }
  setTimeout(() => { if (drag === d) drag = null; }, 0); // swallow the click that follows a drag
  if (!round) return;
  const inSlot = round.view().slots.some(s => s.items.some(i => i.id === d.id));
  if (target) afterMove(round.place(d.id, target.dataset.slot));
  else if (inSlot) afterMove(round.tap(d.id));   // dropped away from every slot: take it out
  else renderRound();                              // dropped nowhere: it springs back
}
function cancelDrag() { finishDrag(); drag = null; }

// not ready yet: in a story the character says again what to do (the story's pointer), else the page's own "put some in first"
function needMoreIds() {
  const sty = lvl && LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
  return sty ? LE.storyUi.instructionOf(sty) : ['ui.round.need-more'];
}
// "done" before it can be pressed is a disabled button (guide.css lets the tap fall through to the box it sits in): tell what is missing
$('choices').addEventListener('click', e => {
  const d = document.getElementById('done');
  if (!d || !d.disabled || !round) return;
  const r = d.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  $('feedback').textContent = needText(round.view());
  say(needMoreIds(), false);
});
function onDone() {
  clearTimeout(finishTimer);
  if (!round) return;
  const c = round.complete();
  if (c.outcome === 'ignored') return;
  if (c.outcome === 'not-ready') { $('feedback').textContent = needText(round.view()); say(needMoreIds(), false); return; }
  if (c.outcome === 'correct') return win(c);
  if (c.outcome === 'failed') return fail();
  fb = { mood: 'confused', targets: c.feedbackTargets || [], newWrong: c.newWrong };
  renderRound(true);
  $('panel').dataset.feedback = 'wrong';
  $('feedback').textContent = c.speak.length ? LE.voiceLines.textOf(c.speak[0]) : '再試一次，慢慢想就好。';
  const soft = document.createElement('small');
  soft.className = 'soft';
  soft.textContent = ' ' + LE.voiceLines.textOf('ui.round.keep-trying');
  $('feedback').append(soft);
  if (c.newWrong) {
    LE.sfx.play('sfx.feedback.try-again');
    motion.dropStar(document.querySelectorAll('#roundstars .rs')[3 - c.wrongCount]);
  }
  lockInput(1500);
  const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
  const askedRound = round;
  if (sty) LE.scene.sayGuarded(LE.storyUi.hintLines(sty, lvl, c.hintId), () => { if (LE.coach) LE.coach.rest(); LE.storyUi.afterWrong(lvl, askedRound, round.view().slots.flatMap(s => s.items.map(i => i.kind))); }, true);   // the story's helper says the hint; then the level's replay if it asks (replay.afterWrong)
  else say(['common.wrong'].concat(c.speak));
  if (LE.scene) LE.scene.pose('wonder');
}
function nextLevelId() {
  const next = LE.tasks.levelIdOf(current.taskId, LE.tasks.getLevel(current.levelId).order + 1);
  return next && LE.levels.has(next) && LE.unlock.isUnlocked(state.levels, next) ? next : null;
}
function panelButtons(area) {
  const next = nextLevelId();
  if (next) iconButton('下一關', 'next', 'svg:arrow-back', () => play(next), 'ib-next flip');
  iconButton('再玩一次', 'retry', 'svg:restart', () => play(current.levelId), 'ib-retry');
  iconButton('回關卡', 'levels', 'svg:arrow-back', () => showArea(area), 'ib-levels');
  iconButton('回村莊', 'map', 'svg:arrow-back', welcome, 'ib-map');
}
function win(c) {
  const area = current.area;
  fb = { mood: 'happy', targets: [], correct: true };
  renderRound(true);
  $('choices').replaceChildren();
  document.body.classList.toggle('calm', !motion.motionOn());
  document.querySelectorAll('#visual [data-slot], #visual [data-slot] .item:not(.fixed)').forEach(e => e.classList.add('feedback-correct'));
  document.querySelectorAll('#roundstars .rs:not(.gone)').forEach(e => e.classList.add('pop'));
  $('panel').dataset.feedback = 'correct';
  LE.sfx.play('sfx.feedback.success');
  if (lvl.winSound === 'train' && LE.sfx.playTrain) setTimeout(() => { if (LE.sfx) LE.sfx.playTrain(); }, 600);   // level.winSound: the sound the level gives as a reward at its win, once (the little train of chapter 3: no clue, only a gift)
  // the result is settled and saved right here; only the buttons wait, so the child sees the result first
  const before = state, sty = LE.storyUi && LE.storyUi.storyOf(current.levelId);   // sty: this level is a story in a scene (story-ui.js)
  const r = store.commitWin(state, current, c.wrongCount, new Date().toISOString());
  if (r.settled && r.certificate) motion.queueCert(r.certificate.taskId);
  if (LE.scene) LE.scene.pose('happy');
  // every settled win: the scene may show a reward before the buttons come (sceneHooks.onTaskComplete decides if there is one)
  const gate = LE.scene && r.settled ? LE.scene.taskComplete({ taskId: current.taskId, area, result: r }) : null;
  const seq = LE.scene ? LE.scene.gen() : 0;
  if (r.settled && lvl.song && LE.songStage) r.state = LE.songStage.afterWin(r.state, store);   // the child's song is kept in the save (the `song` field)
  if (r.settled) { state = r.state; if (r.saved === 'failed') warnSave(); balance(); $('feedback').innerHTML = winHtml(r); if (LE.gemsUi) LE.gemsUi.afterWin(r); }
  else $('feedback').textContent = '任務完成！目前存檔無法使用，這次先不計分。';
  const starLine = LE.voiceLinesStory.starLine(c.stars);   // the stars of this round, in Ryder's words (a round only ever gives)
  lockInput(1600);
  clearTimeout(buttonTimer);
  const showButtons = () => { if (LE.scene && LE.scene.gen() !== seq) return; if (sty) LE.storyUi.showChoices(sty); else panelButtons(area); };   // the child may have left meanwhile
  const afterReward = () => { if (gate) gate.then(showButtons, showButtons); else showButtons(); };
  if (sty) {
    // the character thanks, shows the result, says the stars and asks; the two pictures come when he has asked (and not before 1.6 s)
    const info = LE.storyFlow.afterWin(before, r.settled ? r.state : before, sty.id), ask = LE.storyUi.hasNextStop(sty, info) ? 'story.choose' : 'story.choose.end';
    let waited = false, asked = false, shown = false;
    // The two pictures come when 1.6 s have passed: not after the words (a child who has heard enough must not wait for the stars and the question to be
    // said). A press on one of them cuts the voice (the screen changes: scene.screenChanged) and the words after it never run (the screen's number moved).
    const go = () => { if (shown || !waited) return; shown = true; afterReward(); };
    const pickedSlot = lvl.result && round.view().slots.filter((x) => x.id === lvl.result.slot)[0], choice = pickedSlot && pickedSlot.items[0] ? pickedSlot.items[0].kind : null;   // level.result: the card that tells which ending is said
    const speakResult = () => LE.storyUi.sayResult(sty, c.stars, LE.storyUi.hasNextStop(sty, info), () => { if (LE.scene && LE.scene.gen() !== seq) return; LE.storyUi.runAfterWin(lvl, $('visual'), () => { asked = true; go(); }); }, choice);
    if (lvl.beforeResult) LE.storyUi.runAfterWin({ afterWin: lvl.beforeResult }, $('visual'), speakResult); else speakResult();   // level.beforeResult: a pause on the finished picture before the character speaks   // level.afterWin: an action of the level (a picture, footprints) before the buttons
    LE.coach.use(() => [ask]);
    buttonTimer = setTimeout(() => { waited = true; go(); buttonTimer = setTimeout(() => { buttonTimer = null; asked = true; go(); }, 23400); }, 1600);   // a voice that never ends cannot hide the pictures (25 s)
    return;
  }
  // 1-2 stars: the star line already says "play again"; on the last level do not say it a second time (ui.win.again)
  const lastTry = !nextLevelId(), tail = lastTry && c.stars < 3 ? [] : [lastTry ? 'ui.win.again' : 'ui.win.next'];
  say(c.speak.concat([starLine], tail));
  LE.coach.use(() => [nextLevelId() ? 'ui.win.next' : 'ui.win.again']);   // the praise, then what to press (the buttons come 1.6 s later)
  buttonTimer = setTimeout(() => { buttonTimer = null; afterReward(); }, 1600);
}
// The third different wrong answer: the answer area gives way to a calm panel. Nothing is saved or counted here.
function fail() {
  const area = current.area, id = current.levelId, sd = seedUsed;
  fb = { mood: 'comfort', targets: [] };
  if (LE.scene) LE.scene.pose('wonder');
  $('roundhud').hidden = true;
  $('visual').replaceChildren();
  $('choices').replaceChildren();
  $('panel').dataset.feedback = 'failed';
  const text = LE.voiceLines.textOf('common.fail');
  const cut = text.indexOf('！') + 1;
  const panel = document.createElement('div');
  panel.className = 'failpanel';
  panel.innerHTML = '<div class="mascot-big" aria-hidden="true">' + LE.glyphs.html('svg:char-comfort') + '</div>' +
    '<div class="stars-big" role="img" aria-label="三顆星都先休息了">' + [0, 1, 2].map(() => '<span class="rs gone">' + LE.glyphs.html('svg:star-grey') + '</span>').join('') + '</div>' +
    '<h3></h3><p></p>';
  panel.querySelector('h3').textContent = cut > 0 ? text.slice(0, cut) : text;
  panel.querySelector('p').textContent = cut > 0 ? text.slice(cut) : '';
  $('visual').append(panel);
  $('feedback').textContent = text;
  $('feedback').classList.add('sr-only');   // the panel already shows these words; keep them for assistive technology
  LE.sfx.play('sfx.feedback.try-again');
  // "沒關係，我們再試一次。" is always Butter's (he comforts in every place); then the place's own character says what to press
  if (LE.scene && LE.scene.active()) LE.scene.say([{ ids: ['common.fail'], speaker: 'butter', pose: 'wonder' }, { ids: ['ui.fail.again'] }], () => { if (LE.coach) LE.coach.rest(); }, true);
  else say(['common.fail', 'ui.fail.again']);
  LE.coach.use(() => ['ui.fail.again']);
  const sty = LE.storyUi && LE.storyUi.storyOf(id);   // a story has no list of levels to go back to
  const bs = [iconButton('再試一次', 'retry', 'svg:restart', () => (sty ? (LE.storyUi.keepQuestionOf(lvl && lvl.levelId), LE.storyUi.tell(sty.id)) : (LE.levelInstances && LE.levelInstances.begin(id, state, { keep: true }), play(id, sd))), 'ib-retry')].concat(sty ? [] : [iconButton('回關卡', 'levels', 'svg:arrow-back', () => showArea(area), 'ib-levels')], [iconButton('回村莊', 'map', 'svg:arrow-back', welcome, 'ib-map')]);
  bs.forEach(x => { x.disabled = true; });
  clearTimeout(buttonTimer);
  buttonTimer = setTimeout(() => { buttonTimer = null; bs.forEach(x => { x.disabled = false; }); bs[0].focus(); }, 1800);
}
function play(levelId, seed) {
  const L = LE.tasks.getLevel(levelId);
  if (!L || !LE.levels.has(levelId) || !LE.unlock.isUnlocked(state.levels, levelId)) return;
  lvl = (LE.levelInstances && LE.levelInstances.take(levelId, state)) || LE.levels.get(levelId);   // chapter 1: this time's question (the one the story has just told)
  platesSeen = {};
  active = L.area;
  held = null;
  seedUsed = seed === undefined ? Math.floor(Math.random() * 4294967296) : seed;
  current = instances.make(L, { seed: seedUsed });
  const sty = LE.storyUi && LE.storyUi.storyOf(levelId);   // a level of a story
  if (sty && LE.storyUi.began) LE.storyUi.began(levelId);   // (won before? where "go on" goes after it): the story's own words say what to do (the level's instruction is not said)
  clear(lvl.title, sty ? LE.voiceLines.textOf(LE.storyUi.instructionOf(sty).slice(-1)[0]) : lvl.prompt, sty ? LE.storyUi.instructionOf(sty) : [].concat(lvl.voice.instruction));
  if (LE.bgmWire) LE.bgmWire.level(lvl);   // a level that must be listened to plays without the music
  round = LE.round.createRound(lvl, { seed: seedUsed });
  // after the task: what to do with the pictures in the box (also what the listen button says again)
  if (!sty && round.view().tray.length) spoken = spoken.concat(['ui.round.tray']);
  LE.glyphs.preload(LE.artMap.forLevel(lvl));
  viewBefore = round.view();
  renderRound();
  if (LE.ch06Ui) LE.ch06Ui.stage(lvl, $('visual'));   // the picture the places lie on (door, chime, room: ch06-ui.js)
  waitPics();
  if (!sty) say(spoken, false);   // in a story the character has just said it (story-ui.js tell)
  idleLast = ''; LE.coach.use(levelIdle);
  if (LE.hintWire) LE.hintWire.begin(lvl, round);   // two or more places: the first time, a hand shows touch-the-card-then-the-frame
}
// what to say again when the child has been quiet in a level: the picture in the hand, the box, or that it can be finished
// the reminder takes turns: the sentence, then the helper's hint, then the sentence again; with no second sentence to say it stays quiet
// the second time (the lit things and the hand are still there) and never says the same sentence twice in a row
let idleLast = '';
function levelIdle() {
  const ids = idleLines() || [], key = ids.join('|');
  if (key && key === idleLast) {
    const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId), h = sty && LE.stories.story(sty.id).hints, alt = h && (h.kind || h.wrong || h.idle);
    const other = alt && [].concat(alt.ids || alt.id || []);
    if (other && other.length && other.join('|') !== key) { idleLast = ''; return other; }
    return [];
  }
  idleLast = key; return ids;
}
function idleLines() {
  if (!round || !lvl) return spoken;
  if (held) return ['ui.round.held'];
  const v = round.view();
  const sty = LE.storyUi && LE.storyUi.storyOf(lvl.levelId);
  if (v.canComplete) return sty && LE.storyUi.finishLine(sty) || [].concat(lvl.voice.complete || 'common.complete-choice');
  if (sty && v.wrongCount === 0 && sty.hints.idle) return sty.hints.idle.ids;   // too long before any mistake: the helper's first hint
  return v.tray.length && !sty ? ['ui.round.tray'] : spoken;
}
function start(area) {
  active = area;
  if (store.mode() === 'blocked') { active = ''; clear('需要更新遊戲', '這份存檔來自較新版本，請家長先更新遊戲。'); return; }
  if (area === 'home') {   // my home always opens, and is only the room (chapter 6 is at the sea now; a build that still tells chapter 6 at the home door says its story there)
    const c6 = LE.stories && LE.stories.chapter('ch06');
    if (c6 && c6.area === 'home' && LE.storyFlow && LE.storyFlow.currentMainline(state).chapterId === 'ch06') { showArea('home'); return; }
    showHome(); return;
  }
  showArea(area);
}
// ---------- the map places: first tap picks (walk there, say the name), second tap goes in ----------
// the hero walks with her picture frames (hero-walk.js); without it (or after a picture failed) she just glides as before
const heroGo = (x, y, cheer) => {
  if (LE.hero && LE.hero.walkTo) { LE.hero.walkTo(x, y, { cheer }); return; }
  $('hero').style.left = x + '%'; $('hero').style.top = y + '%';
};
const placeButton = id => id === 'games' ? document.querySelector('[data-games-place]') : document.querySelector('[data-place="' + id + '"]');
LE.placeSelect = LE.placeSelectFactory.create({
  now: () => Date.now(),
  // a tap says "我們去" and the name (a child who cannot read does not see the bubble)
  speak: id => { if (LE.voiceLines.has('place.' + id)) say(['ui.map.go', 'place.' + id], false); },
  // she walks the roads to the place's stop and, once there (and cheered), onArrive lets the place open
  walk: (id, onArrive) => {
    const stop = LE.mapPaths && LE.mapPaths.stop(id), here = LE.hero && LE.hero.pos ? LE.hero.pos() : null;
    // the roads end at the stop; the last few steps take her to where she stands beside or below the plate (map-stand.js), never over it
    const spot = stop && LE.mapStand ? LE.mapStand.stand(id) : stop;
    if (stop && here && LE.hero.walkPath) {
      // already standing there (a tap on the place she is at): no walk, the place opens as if she had just arrived
      const mr = $('map').getBoundingClientRect();
      if (spot && mr.width && Math.hypot((here.x - spot.x) / 100 * mr.width, (here.y - spot.y) / 100 * mr.height) <= 16) { setTimeout(onArrive, 0); return; }
      let road = LE.mapPaths.route(here, id);
      // the last point of the road (the stop) is replaced by where she stands, and no bend turns her round (map-stand.js approach)
      if (road && spot && road.length) road = LE.mapStand.approach(here, road, spot, { w: mr.width, h: mr.height });
      LE.hero.walkPath(road, { cheer: true, onArrive }); return;
    }
    // no road data or no walking pictures: she is simply put at the place, which still opens after a moment
    if (spot) { $('hero').style.left = spot.x + '%'; $('hero').style.top = spot.y + '%'; }
    setTimeout(onArrive, 0);
  },
  // keyboard / screen reader: no trip, she just goes to the door (the place opens at once)
  jump: id => { const stop = LE.mapPaths && LE.mapPaths.stop(id), spot = stop && LE.mapStand ? LE.mapStand.stand(id) : stop; if (spot) heroGo(spot.x, spot.y, true); },
  stop: () => { if (LE.hero && LE.hero.halt) LE.hero.halt(); },
  skip: () => !!(LE.hero && LE.hero.finish && LE.hero.finish()),
  later: (f, ms) => setTimeout(f, ms),
  unlater: h => clearTimeout(h),
  whenQuiet: f => LE.gate.whenQuiet(f),   // the place opens after "我們去…" has been said (at most 6 s)
  walkTo: (x, y) => { if (LE.mapStand) LE.mapStand.forget(); heroGo(x, y, false); },   // (bare ground: she is her full size again)
  mark: (id, on) => {
    const b = placeButton(id); if (!b) return;
    const old = b.querySelector('.place-bubble'); if (old) old.remove();
    b.classList.toggle('place-selected', on);
    b.classList.toggle('place-wiggle', on && motion.motionOn());
    if (on) {
      const name = b.textContent.trim(), bub = document.createElement('em');
      bub.className = 'place-bubble' + (parseFloat(b.style.top) < 32 ? ' below' : ''); bub.setAttribute('aria-hidden', 'true'); bub.textContent = name;
      b.append(bub);
    }
  }
});
// each place shows its character picture; the old drawing (svg animal or emoji) stays as the fallback
function placeArt(b, id) {
  const old = b.querySelector('img:not(.art), span:not(.gicon)'), art = LE.artMap.place(id);
  if (old && art && !b.querySelector('img.art')) old.outerHTML = LE.glyphs.withFallback(old.outerHTML, art);
}
document.querySelectorAll('[data-place]:not([data-new-place])').forEach(b => placeArt(b, b.dataset.place));   // (a new place, the garden, fetches its picture when it first shows: map-lead.js)
// a place whose chapter has not had its turn: the guide leads to the one that is next (map-lead.js) instead of going in
document.querySelectorAll('[data-place]').forEach(b => b.onclick = e => { if (LE.mapLead && LE.mapLead.tap(b.dataset.place)) { LE.placeSelect.clear(); return; } LE.placeSelect.tap(b.dataset.place, () => start(b.dataset.place), e.detail === 0); });
$('map').addEventListener('click', e => { if (e.target !== $('map')) return; const r = $('map').getBoundingClientRect(); LE.placeSelect.ground((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100); });
// a tap anywhere that is not a place lets go of a picked place (the map's own bare ground does it above)
document.addEventListener('click', e => { if (!(e.target.closest && e.target.closest('.place'))) LE.placeSelect.clear(); }, true);
function confirmButton(label, fn) {
  let armed = false;
  const b = button(label, () => { if (!armed) { armed = true; b.textContent = '再按一次確認：' + label; return; } fn(); });
  return b;
}
