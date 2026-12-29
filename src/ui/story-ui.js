/* UI: the story of a place instead of a list of levels (step 2 of the story flow; rules in src/domain/story-flow.js, words in
   src/content/story-ch01.js). Entering a place that has a chapter: its character tells the story that is current (what is wrong,
   what he needs, a pointer), then the level starts by itself. The same story again in one visit: only the short line. After a win:
   thanks, the result, the stars, the question; then two pictures, no words: the round arrow (again) and the glowing footprints
   (go on). Nothing is shown that has not come yet and nothing says "locked".
   Only inside a scene; with ?scene=off, ?story=off (tests and checking the old pages), a place without a chapter, or a place that is
   finished (the picture book comes later) the page keeps its list of levels.
   Classic script: shares the page's top-level names (state, clear, play, welcome, $, motion, LE.scene ...). */
(function () {
  'use strict';
  let tellToken = 0;   // the story that is being told now (a new tell, or the level beginning, ends the watch of the one before)
  const told = new Set();   // stories already told in this visit (memory only: a reload tells them again in full)
  const wonBefore = new Map();   // story id -> was it already won when it began (a replay)
  const TITLE = { math: '兔子的水果商店', logic: '狐狸的智慧森林', story: '小熊故事屋', garden: '小鳥的花園', farm: '山羊的農場', home: '我的家' };
  const off = () => /[?&]story=off(&|$)/.test(location.search);
  const sceneOn = () => !!(LE.scene && LE.scene.active());

  // the story a level belongs to, while a scene is up and the story flow is not switched off; else null (the old behaviour)
  function storyOf(levelId) {
    if (off() || !sceneOn() || !LE.stories) return null;
    return withQuestion(LE.stories.storyOfLevel(levelId));
  }
  // a level whose question changes every time: the story that says the question being played (the static story for any other level)
  const withQuestion = (st) => (st && LE.levelInstances ? LE.levelInstances.storyOf(st) : st);
  let keepQuestion = null;   // the retry after three failures: the same question is played again
  const lines = (beats) => beats.map((b) => ({ ids: b.ids, pose: b.pose, speaker: b.speaker }));

  // what to do in this level, as the child hears it again: the pointer sentences; a story with no pointer: the request. The last sentence (finish:
  // touch the green tick) is not in it: it is said only once everything is placed (finishLine)
  function instructionOf(story) {
    const pick = (role) => [].concat(...story.entry.filter((b) => b.role === role).map((b) => b.ids));
    const point = pick('point');
    return point.length ? point : pick('request');
  }
  // how to play (what the box shows when a short sentence is over): the pointer sentences, a story with none: the last sentence of the request
  const pointOf = (story) => { const pick = (role) => [].concat(...story.entry.filter((b) => b.role === role).map((b) => b.ids)); const p = pick('point'); if (p.length) return p; const rq = story.entry.filter((b) => b.role === 'request'); return rq.length ? rq[rq.length - 1].ids : []; };   // no pointer sentence: the last request sentence (the replay button still says the whole request)
  // the instruction as lines to say: one box, or (story.pages) one sentence to a page - two sentences in one box are three lines on a short screen
  // the task of a level while there is work to do, as the box's replay button says it from the start: the request and how to play (not the story's
  // trouble, not the last sentence: that one belongs to the moment everything is placed, see finishLines)
  const taskLines = (story) => {
    const pick = (role) => [].concat(...story.entry.filter((b) => b.role === role).map((b) => b.ids));
    const ids = pick('request').concat(pick('point'));
    return story.pages ? ids.map((id) => ({ ids: [id], pose: 'talk' })) : [{ ids, pose: 'talk' }];
  };
  const instructionLines = (story) => (story.pages ? instructionOf(story).map((id) => ({ ids: [id], pose: 'talk' })) : [{ ids: instructionOf(story), pose: 'talk' }]);
  // Fetch the pictures of a level and of the one after it ahead of time, so a level opens with its pictures there: called when the character
  // starts to tell a story (this level and the next) and when a level is won (the next one). Nothing waits for it; a picture that fails just comes late.
  const nextLevelOf = (id) => { const m = /^(.*\.L)(\d+)$/.exec(id || ''); return m ? m[1] + (+m[2] + 1) : null; };
  function prefetch(levelId) {
    try {
      const ids = [];
      [levelId, nextLevelOf(levelId)].forEach((id) => { const l = id && LE.levels && LE.levels.get(id); if (l && LE.artMap) LE.artMap.forLevel(l).forEach((a) => ids.push(a)); });
      if (ids.length && LE.glyphs) LE.glyphs.preload(ids);
    } catch (e) { /* only a head start */ }
  }
  // tell a story: its full entry the first time in this visit, else the short line; then the level
  function tell(storyId) {
    const s0 = LE.stories.story(storyId), c = LE.stories.chapter(s0.chapterId);
    if (LE.levelInstances && LE.levelInstances.has(s0.levelId)) LE.levelInstances.begin(s0.levelId, state, { keep: keepQuestion === s0.levelId });   // a level of changing questions: this one is chosen now, the words and the level both come from it
    keepQuestion = null;
    const s = withQuestion(s0);
    prefetch(s.levelId);
    LE.scene.hold(s.holdPose);   // her face is the clue of some levels: it stays until the level is won (sayResult)
    const fin = finishLine(s) || [];
    const again = told.has(s.id);   // told in this visit already: "play again" (not the first time in from the map or the list)
    let beats = (again ? s.replay : s.entry).filter((b) => !(b.role === 'finish' || b.ids.some((id) => fin.indexOf(id) !== -1)));   // the last sentence waits until all is placed
    // A level played again: the cards are there at once and the character says only the last sentence of what to do (chapter 1 says its request, which is different every time:
    // how many this time). A level that is heard or watched first (its own call or lights at the start: level.replay.auto) is not hurried: the sentence, then the level.
    const lv0 = LE.levels.get(s.levelId), listens = !!(lv0 && lv0.replay && lv0.replay.auto), fresh = !!(LE.levelInstances && LE.levelInstances.has(s.levelId));
    if (again && !fresh && beats.length > 1) beats = beats.slice(-1);
    const instant = again && !listens;
    told.add(s.id);
    wonBefore.set(s.id, !!LE.storyFlow.isDone(state, s.id));   // a level that was won before is a replay: "go on" after it never sends the child back to the village
    const sa = s.sceneArea || c.area;   // a story told in a scene of its own (chapter 6: the door, then the room)
    if (LE.scene.active() && LE.scene.area() !== sa) { LE.scene.leave(); LE.scene.ensure(sa, null); }
    clear(TITLE[c.area] || c.area, '', []);
    spoken = instructionOf(s);   // "listen again" and the reminder say what to do, whole (not the story's trouble)
    // The level begins when the story has been told. That is not left to one callback (scene.sayGuarded: a watchdog): a sentence whose end is lost,
    // another voice taking the box over, a page that was hidden, must never leave her with a story and no options. Once; and not when she has left.
    const myTell = ++tellToken;
    let begun = false;
    if (instant) {   // the cards first, the sentence while the child already may touch them
      begun = true; play(s.levelId); LE.scene.setReplay(taskLines(s), pointOf(s));
      if (beats.length) LE.scene.say(lines(beats), () => { if (LE.coach) LE.coach.rest(); }, true);
      return;
    }
    LE.scene.sayGuarded(lines(beats), () => { if (begun || myTell !== tellToken) return; begun = true; play(s.levelId); LE.scene.setReplay(taskLines(s), pointOf(s)); });
  }

  // true when the story took the screen
  function enter(area) {
    if (off() || !LE.scene || !LE.storyFlow || !LE.stories) return false;
    const cur = LE.storyFlow.current(state, area);
    if (cur.mode !== 'story') return false;
    clear(TITLE[area] || area, '', []);
    const first = LE.stories.story(cur.storyId);
    if (!LE.scene.ensure((first && first.sceneArea) || area, null)) return false;
    tell(cur.storyId);
    return true;
  }

  // what the character says when a placement has just made something true (the first apple is in; the shelf has four): a line of story.place, or null.
  // before/after = round.view() around the move; a rule fires when all its conditions hold now and did not all hold before.
  const countOf = (view, slot, kind) => { const sl = view.slots.filter((x) => x.id === slot)[0]; return sl ? sl.items.filter((i) => i.kind === kind).length : 0; };
  const holds = (c, view) => (c.op === 'eq' ? countOf(view, c.slot, c.kind) === c.n : countOf(view, c.slot, c.kind) >= c.n);
  function placeLines(story, before, after) {
    const hit = story.place.filter((r) => r.when.every((c) => holds(c, after)) && !r.when.every((c) => holds(c, before)));
    return hit.length ? lines(hit[hit.length - 1].beats) : null;   // two rules at once: the latest says it, nothing queues
  }
  // what is said for a wrong answer: the hint of the level, said by the story's helper (butter); the level's "which kind" hint is the story's own
  // sentence; the level's own instruction is the story's pointer, said by the character; no hint for this mistake: the old short line
  // A story with its own `hints.wrong` line (the chapters of the main story: one helper sentence per level) says that line for any wrong
  // answer, so a mistake is always heard with its hint; only the level's "which kind" and "instruction" hints keep their own routes.
  function hintLines(story, level, hintId) {
    const by = level.voice.hintsBy || {};
    if (hintId && hintId === by.kind && story.hints.kind) return lines([story.hints.kind]);
    if (hintId && hintId === level.voice.instruction) return instructionLines(story);
    if (story.hints.wrong) return lines([story.hints.wrong]);
    if (!hintId) return [{ ids: ['common.wrong'], pose: 'wonder' }];
    return [{ ids: [hintId], pose: 'wonder', speaker: LE.stories.chapter(story.chapterId).helper || undefined }];
  }

  // what is said after a win: the answer, the thanks and the result, the stars of this round, and the question (said by the character, happy)
  function sayResult(story, stars, hasNext, done, choice) {
    LE.scene.hold(null);
    prefetch(story.levelId);   // the level just won is still on the screen: the next one's pictures come now
    const mid = (choice && story.completeBy && story.completeBy[choice]) || story.complete;   // chapter 6: the ending depends on the door colour the child chose; else the story's own words after a win (the level's own "correct" line is not said in a story)
    const ask = hasNext ? 'story.choose' : 'story.choose.end';
    const list = lines(mid).concat(
      [{ ids: [LE.voiceLinesStory.starLine(stars)], pose: 'happy' }, { ids: [ask], pose: 'talk' }]);
    spoken = [ask];
    LE.scene.setReplay(list, [ask]);   // after a win the box's replay says these words again
    LE.scene.sayGuarded(list, done, true);   // (the buttons after a win come even when a sentence's end is lost)
  }
  // the last sentence of the entry: what to do when it is placed (the reminder says it when the child can finish)
  const finishLine = (story) => { const f = story.entry.filter((b) => b.role === 'finish')[0]; return f ? f.ids : null; };

  // The art of the two pictures is icon.story-again / icon.story-forward (assets/art/icons); if one cannot load the buttons wear the
  // pictures of "try again" and "next".
  const artOf = (name, placeholder) => { const id = 'icon.' + name; return LE.glyphs.artFile && LE.glyphs.artFile(id) ? id : LE.artMap.icon(placeholder); };
  // a button that is only a picture: the word is its label for screen readers, not text on the screen
  function pictureButton(label, art, fallback, fn, cls) {
    const b = document.createElement('button');
    b.className = 'iconbtn story-pic ' + cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = '<span class="ib" aria-hidden="true">' + LE.glyphs.html(fallback, art) + '</span>';
    b.onclick = fn;
    $('choices').append(b);
    return b;
  }
  const again = (story) => () => tell(story.id);
  // "go on": the next level of the chapter (a replay too, won before or not); after level 4 the first time through: the village (the ceremony comes
  // from there); after level 4 in a replay: the place's own list of levels
  // The old chapter 6 ("my home", before the sea chapter) is not a next chapter for a replay: this one line is the whole rule (explorer takes it out when the sea chapter is in).
  const isOldHome = (e) => e.chapterId === 'ch06';
  // A replay of a chapter's last level goes on along the main line, whatever way the level was begun (the list, "again", the footprints of the level before):
  // { storyId } the next chapter was finished: its first level; { area } it is the next chapter's turn: the way the map goes in; null: the list of this place's levels.
  // The finale (needsAll) is not a next chapter; the chapters are taken from the main line, no chapter's name is written here.
  function replayStop(story) {
    const list = LE.stories.mainline().filter((e) => !e.needsAll), i = list.findIndex((e) => e.chapterId === story.chapterId), e = i >= 0 ? list[i + 1] : null;
    if (!e || isOldHome(e) || !LE.stories.chapter(e.chapterId) || !LE.storyFlow.released(e)) return null;
    if (LE.storyFlow.chapterDone(state, e.chapterId)) { const c = LE.stories.chapter(e.chapterId); return c.stories.length ? { storyId: c.stories[0].id } : null; }
    const cur = LE.storyFlow.currentMainline(state);
    return cur && cur.chapterId === e.chapterId ? { area: e.placeId } : null;   // (the place's own name, as a tap on the map gives it)
  }
  // is there a next stop after this win? (what the character asks: story.choose, or story.choose.end when there is none) - the same answer as where "go on" goes
  const hasNextStop = (story, info) => !!(info && info.nextStoryId) || (!!wonBefore.get(story.id) && !LE.storyFlow.nextStory(state, story.id) && !!replayStop(story));
  const forward = (story) => () => {
    const nx = LE.storyFlow.nextStory(state, story.id);
    if (nx) { tell(nx); return; }
    if (!wonBefore.get(story.id)) { welcome(); return; }
    const st = replayStop(story);
    if (st && st.storyId) tell(st.storyId);
    else if (st && st.area) { if (LE.scene.active()) LE.scene.leave(); showArea(st.area); }   // (the way the map goes in: the scene of this place is left first)
    else { const pl = LE.stories.chapter(story.chapterId).area; if (pl === 'home') showHome(); else showArea(pl); }   // my home has no list of levels: the room
  };
  // The two pictures after a win. `early`: they are drawn while the question is still being asked (so its words can light them), not yet pressable;
  // the call without `early` (the question is over) makes them pressable. "go on" is the big one, with a big arrow after the footprints.
  function showChoices(story, early) {
    const have = $('choices').querySelector('.ib-forward');
    if (have) {
      if (!early) { $('choices').querySelectorAll('.ib-forward, .ib-again').forEach((b) => { b.disabled = false; }); have.focus(); if (LE.hintWire) LE.hintWire.choicesReady(); }
      return;
    }
    const a = pictureButton('再玩一次', artOf('story-again', 'retry'), 'svg:restart', again(story), 'ib-retry ib-again');
    const f = pictureButton('往前走', artOf('go-next', 'next'), 'svg:arrow-back', forward(story), 'ib-next ib-forward flip');
    keepInView();
    if (early) { a.disabled = true; f.disabled = true; return; }
    f.focus();
    if (LE.hintWire) LE.hintWire.choicesReady();
  }
  // After a win the two pictures stand in one fixed place (endPanel); everything else the level left in the row (the cards, their speakers, the green
  // tick) is put away, so the child's finished work (the door, the wind chime, the plates, the train) stays in view; the demo hand is gone.
  let resizeHooked = false;
  function keepInView() {
    if (LE.hintHand) LE.hintHand.clear();   // (the hand that showed how, is gone; when the hint comes again it points at the footprints only)
    requestAnimationFrame(() => {
      const f = $('choices') && ($('choices').querySelector('.ib-forward') || document.querySelector('.storyend .ib-forward')), a = document.querySelector('.ib-again.story-pic');
      if (!f) return;
      document.body.classList.add('story-won');   // (app.js clear() takes it off when the screen changes)
      let box = document.querySelector('.storyend');
      if (!box) { box = document.createElement('div'); box.className = 'storyend'; $('choices').append(box); box.append(a, f); }   // (the same order as everywhere: again at the left, the big one on at the right)
      [].slice.call($('choices').children).forEach((e) => { if (e !== box && !e.matches('.sr-only,#feedback,#why,[aria-live],[role=status]')) e.classList.add('won-hide'); });
      endPanel(box, $('visual'));
      if (!resizeHooked) { resizeHooked = true; window.addEventListener('resize', () => { const b = document.querySelector('.storyend'); if (b) endPanel(b, $('visual')); }); }
    });
  }
  // A big window (wide-layout.css, body.wide-on): the child's finished work stays in the middle of the free ground, made bigger (up to 1.6 times), and the two
  // pictures stand right under it, centred; nothing is moved to a corner. (box is fixed in the window; the work is moved with a transform.)
  function endPanelWide(box, work, st, ceil, floor, bw, bh) {
    const W = innerWidth, cs = st ? getComputedStyle(st) : null, GAP = 18;
    box.style.left = Math.round(W / 2) + 'px';
    let u = null;
    [].slice.call(work.querySelectorAll('*')).forEach((e) => { if (e.children.length) return; const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1) return; u = u ? { l: Math.min(u.l, q.left), t: Math.min(u.t, q.top), r: Math.max(u.r, q.right), b: Math.max(u.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; });
    // chapter 6's stage picture (door, chimes, room): the box is frozen at the size it has now (inline width and height, not changed by the zoom), the picture is
    // drawn once more for that size, the yellow frames of the places are hidden, and the whole box is zoomed with one transform: the parts, the frames of the places
    // and the picture keep one scale. (ch06-ui.js stop() clears the inline size and the class when the screen goes; endPanel() clears them before a new fit.)
    const stage6 = work.classList.contains('ch06-onstage');
    if (stage6) {
      const bw0 = work.offsetWidth, bh0 = work.offsetHeight;
      work.style.setProperty('width', bw0 + 'px', 'important'); work.style.setProperty('height', bh0 + 'px', 'important'); work.style.setProperty('aspect-ratio', 'auto', 'important');
      work.classList.add('ch06-won');
      if (window.LE && LE.ch06Ui && LE.ch06Ui.refresh) LE.ch06Ui.refresh();
    }
    // the frames of the work (its boxes, borders, shadows) are part of it: its own children count too, and 6 px more all round; chapter 6's stage
    // pictures (door, chimes, room) are one drawing: the whole box of the work is the work, so every part scales with it
    const w1 = work.getBoundingClientRect();
    if (work.classList.contains('ch06-onstage')) u = { l: w1.left, t: w1.top, r: w1.right, b: w1.bottom };
    else if (u) [].slice.call(work.children).forEach((e) => { const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1) return; u = { l: Math.min(u.l, q.left), t: Math.min(u.t, q.top), r: Math.max(u.r, q.right), b: Math.max(u.b, q.bottom) }; });
    if (!u) { box.style.top = Math.round(Math.max(ceil, floor - bh)) + 'px'; return; }
    u = { l: u.l - 6, t: u.t - 6, r: u.r + 6, b: u.b + 6 };
    ceil += 6;   // (12 px under the top bar: endPanel gave 4)
    const w0 = work.getBoundingClientRect(), uw = u.r - u.l, uh = u.b - u.t;
    const fw = cs ? st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : W - 120, fh = floor - ceil;
    const k = Math.max(0.3, Math.min(1.6, fw / uw, (fh - bh - GAP) / uh));
    const top0 = ceil + Math.max(0, (fh - (uh * k + GAP + bh)) / 2);
    const tx = W / 2 - uw * k / 2 - w0.left - (u.l - w0.left) * k, ty = top0 - w0.top - (u.t - w0.top) * k;
    work.style.transformOrigin = '0 0'; work.style.transform = 'translate(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px) scale(' + k.toFixed(3) + ')';
    box.style.top = Math.round(top0 + uh * k + GAP) + 'px';
  }
  // The panel with the two end pictures, fixed in the window: at the bottom just above the character's box (its name and buttons too) on a tall window, at
  // the right on a wide short one; the child's work (`work`, the element that holds it) is scaled and moved into the part that is left, so that every
  // piece of it can be seen. Nothing scrolls: the middle is put back to the top. Also used by the colour water sort (its board is the work).
  function endPanel(box, work) {
    const W = innerWidth, H = innerHeight, dg = document.querySelector('.scene-dialog'), st = $('scene-stage'), top0 = $('scene-top');
    if (st) st.scrollTop = 0;
    if (work) work.style.transform = '';
    if (work && work.classList.contains('ch06-won')) { ['width', 'height', 'aspect-ratio'].forEach((k) => work.style.removeProperty(k)); work.classList.remove('ch06-won'); }   // (a new fit of the window: the box takes its own size again first)
    const floor = dg ? dg.getBoundingClientRect().top - 40 : H - 8, ceil = Math.max(8, top0 ? top0.getBoundingClientRect().bottom + 4 : 8);
    const bw = box.offsetWidth || 220, bh = box.offsetHeight || 130, wide = W > H * 1.2;
    if (work && document.body.classList.contains('wide-on') ) { endPanelWide(box, work, st, ceil, dg ? dg.getBoundingClientRect().top - 14 : H - 8, bw, bh); return; }   // a big window: the finished work stays in the middle, bigger, the two pictures right under it (wide-layout.css)
    let cx, top, free;
    if (wide) { cx = W - bw / 2 - 12; top = Math.max(ceil, Math.min(floor - bh, (ceil + floor) / 2 - bh / 2)); free = { l: 8, t: ceil, r: W - bw - 24, b: floor }; }
    else { cx = W / 2; top = Math.max(8, floor - bh); free = { l: 8, t: ceil, r: W - 8, b: top - 8 }; }
    box.style.left = Math.round(cx) + 'px'; box.style.top = Math.round(top) + 'px';
    if (!work) return;
    // the work's real extent: every visible leaf inside it
    let u = null;
    [].slice.call(work.querySelectorAll('*')).forEach((e) => { if (e.children.length) return; const q = e.getBoundingClientRect(); if (q.width < 1 || q.height < 1) return; u = u ? { l: Math.min(u.l, q.left), t: Math.min(u.t, q.top), r: Math.max(u.r, q.right), b: Math.max(u.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; });
    if (!u) return;
    const w0 = work.getBoundingClientRect(), uw = u.r - u.l, uh = u.b - u.t, fw = free.r - free.l, fh = free.b - free.t;
    const k = Math.min(1, fw / uw, fh / uh);
    if (k >= 0.999 && u.r <= free.r && u.b <= free.b && u.l >= free.l && u.t >= free.t) return;   // it fits where it is
    const tx = free.l + (fw - uw * k) / 2 - w0.left - (u.l - w0.left) * k, ty = free.t + (fh - uh * k) / 2 - w0.top - (u.t - w0.top) * k;
    work.style.transformOrigin = '0 0'; work.style.transform = 'translate(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px) scale(' + k.toFixed(3) + ')';
  }

  // "look again" / "listen again": a level may carry `replay: { key, kind: 'look' | 'listen' }`. The round shows a big button (64 px or more; an eye for
  // look, an ear for listen) that, at ONE press and in the same moment, shows or plays what the chapter registered for `key` (the lights of the
  // fireflies, the call at the door, the beat of the drum ...): nothing is said first (the words are the box's own replay), what is being said is
  // cut. As often as she likes. It adds nothing to the round: no mistake, no star, the cards on the places stay.
  const replays = Object.create(null);
  function registerReplay(key, fn) { replays[key] = fn; }
  let replayBusy = false;   // one replay at a time: the button, the automatic one and the one after a wrong answer never overlap
  const autoSeen = new WeakSet();   // the rounds that had their automatic replay already
  // run what the chapter registered for the level's replay key, by itself (not from the button). `ok` is asked just before: the child may
  // have begun or left, then nothing runs. Returns true when it started.
  function runReplay(level, rnd, ok) {
    const story = storyOf(level.levelId), f = story && replays[level.replay.key];
    if (!f || replayBusy || typeof round === 'undefined' || round !== rnd || !ok(rnd)) return false;
    replayBusy = true;
    let ended = false;
    const end = () => { if (!ended) { ended = true; replayBusy = false; } };
    f({ story, level, done: end, auto: true });
    return true;
  }
  const untouched = (rnd) => rnd.view().slots.every((s) => s.items.every((i, k) => s.fixed && s.fixed[k]));   // nothing of the child's is on the table yet
  // replay.auto: as the round begins (the story has been told by now), once per round, only if the child has not touched anything
  function autoReplay(level, rnd) {
    if (!level || !level.replay || !level.replay.auto || autoSeen.has(rnd)) return false;
    autoSeen.add(rnd);
    return runReplay(level, rnd, untouched);
  }
  // replay.afterWrong: when the hint of a wrong answer has been said (the same round still on the screen)
  // level.wrongCue { key, kinds? }: a small picture cue after the hint of a wrong answer (the empty seat next to the bird glows when the face chosen was
  // the one alone). `placed` = the kinds of the cards that were on the places; the cue runs only if one of them is in `kinds` (or `kinds` is not given).
  const wrongCues = {};
  const registerWrongCue = (key, fn) => { wrongCues[key] = fn; };
  function runWrongCue(level, rnd, placed) {
    const c = level && level.wrongCue, f = c && wrongCues[c.key];
    if (!f || (typeof round !== 'undefined' && round !== rnd)) return false;
    if (c.kinds && !(placed || []).some((k) => c.kinds.indexOf(k) !== -1)) return false;
    try { f(level); } catch (e) { return false; }
    return true;
  }
  function afterWrong(level, rnd, placed) {
    runWrongCue(level, rnd, placed);
    if (!level || !level.replay || !level.replay.afterWrong) return false;
    return runReplay(level, rnd, () => true);
  }
  function addReplay(level) {
    const story = level && level.replay ? storyOf(level.levelId) : null;
    if (!story) return null;
    const label = level.replay.kind === 'listen' ? '再聽一次' : '再看一次';
    const b = document.createElement('button');
    b.className = 'iconbtn story-replay';
    b.dataset.replay = level.replay.key;
    b.setAttribute('aria-label', label);
    const icon = level.replay.kind === 'listen' ? 'ear' : 'eye';
    b.dataset.icon = icon;
    b.innerHTML = '<span class="ib" aria-hidden="true">' + LE.glyphs.html(icon === 'ear' ? 'svg:listen-ear' : 'svg:look-eye') + '</span>';
    b.onclick = (e) => {
      e.stopPropagation();
      if (replayBusy) return;
      const f = replays[level.replay.key];
      if (!f) return;
      replayBusy = true; b.classList.add('on');
      let ended = false;
      const end = () => { if (!ended) { ended = true; replayBusy = false; b.classList.remove('on'); } };
      if (LE.scene.hush) LE.scene.hush();   // what is being said stops: the clue is heard / seen now, by itself
      try { f({ story, level, done: end }); } catch (err) { end(); }   // (in this very call: a phone lets a sound out only inside the press)
    };
    $('visual').prepend(b);
    return b;
  }

  // level.afterWin = 'key': after a win, once the story has said its completion lines, the registered action runs (fn(container, done)); the
  // buttons ('play again', 'go on') come when it calls done. An action that throws or never ends lets the buttons come after 6 s.
  const afterWins = {};
  const registerAfterWin = (key, fn) => { afterWins[key] = fn; };
  function runAfterWin(level, container, done) {
    const key = level && level.afterWin && (level.afterWin.key || level.afterWin);
    const f = key && afterWins[key];
    if (!f) { done(); return false; }
    let over = false, timer = null;
    const end = () => { if (over) return; over = true; clearTimeout(timer); done(); };
    timer = setTimeout(end, 6000);
    try { f(container, end); } catch (e) { end(); }
    return true;
  }

  // a level begins (from tell(), or straight from the list of levels: play() in round-ui.js): was it won before? (decides where "go on" goes after it)
  const began = (levelId) => { const s = storyOf(levelId); if (s) wonBefore.set(s.id, !!LE.storyFlow.isDone(state, s.id)); };
  LE.storyUi = { began, hasNextStop, replayStop, keepQuestionOf: (id) => { keepQuestion = id; }, pointOf, taskLines, finishLines: (story) => { const f = finishLine(story); return f ? [{ ids: f, pose: 'talk' }] : null; }, prefetch, registerReplay, registerWrongCue, registerAfterWin, runAfterWin, addReplay, autoReplay, afterWrong, enter, storyOf, tell, sayResult, finishLine, instructionOf, placeLines, hintLines, showChoices, endPanel, told: () => [...told], forget: () => told.clear() };
})();
