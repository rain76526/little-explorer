/* The six wisdom gems and the wisdom tree (GDD-08). Pure: every function returns a new state and never mutates its input.

   A gem is earned once, ever:
   - five gems belong to a task: math <- math.count.fruit, cognition <- logic.pattern.abab, language <- story.sequence.wash-hands,
     social <- story.social.help-friend, nature <- story.cause-effect.grow-plant. The gem comes the moment all four levels of that
     task have been won at least once (any star count: the gems follow "finish", the certificate follows "perfect").
   - creative used to belong to the home: it came the moment all five floor places (rug, table, chair, lamp, plant) had a piece standing (a gem
     given so keeps its source 'home' for ever, and migrate.js v8 -> v9 gave it once to a child who had furnished the home before). From v9 on the home
     gives nothing: creative is the sea chapter's gem (chapter:sea.concert). Taking pieces away never takes a gem back.
   A gem is written in the same state change as the win (or the placing) that earned it, with the date and where it came from.
   Replaying never gives it again; the tree is restored once all six are there (restoreTree), also only once.
   The task-to-gem table is the only place that says which task makes which gem: a later task can take over a gem here without
   touching the save (the gem ids and what is saved stay the same).
   Classic script: window.LE.gems and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { tasks: require('./tasks.js'), home: require('./home.js') } : root.LE;
  var api = factory(deps.tasks, deps.home);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.gems = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, home) {
  'use strict';

  // in the order of the tree's six branches
  var GEM_IDS = Object.freeze(['math', 'cognition', 'language', 'social', 'nature', 'creative']);
  var NAMES = Object.freeze({ math: '數學寶石', cognition: '認知寶石', language: '語文寶石', social: '社交寶石', nature: '自然寶石', creative: '創作寶石' });
  var TASK_GEM = Object.freeze({
    'math.count.fruit': 'math',
    'logic.pattern.abab': 'cognition',
    'story.sequence.wash-hands': 'language',
    'story.social.help-friend': 'social',
    'story.cause-effect.grow-plant': 'nature'
  });
  var HOME_SOURCE = 'home';
  // Where each gem may come from (v8). The first one is the original source (what sourceOfGem says); the others are the mainline
  // chapters that replaced the old task one by one: a save keeps whichever it was given, and every one of them stays valid for ever.
  // 'chapter:<taskId>' is a gem given for finishing the four levels of that new task.
  var GEM_SOURCES = Object.freeze({
    math: Object.freeze(['task:math.count.fruit']),
    cognition: Object.freeze(['task:logic.pattern.abab', 'chapter:story.forest.return-home']),
    language: Object.freeze(['task:story.sequence.wash-hands', 'chapter:story.storyhouse.complete-stories']),
    social: Object.freeze(['task:story.social.help-friend', 'chapter:story.garden.help-friends']),
    nature: Object.freeze(['task:story.cause-effect.grow-plant', 'chapter:story.farm.care-life']),
    creative: Object.freeze(['home', 'chapter:home.make-together', 'chapter:sea.concert'])
  });
  var FLOOR_SLOTS = Object.freeze(['rug', 'table', 'chair', 'lamp', 'plant']);

  function has(o, k) { return o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
  function isGemId(id) { return GEM_IDS.indexOf(id) !== -1; }
  function gemOfTask(taskId) { return has(TASK_GEM, taskId) ? TASK_GEM[taskId] : null; }
  function taskOfGem(gemId) {
    for (var t in TASK_GEM) if (has(TASK_GEM, t) && TASK_GEM[t] === gemId) return t;
    return null;
  }
  function sourceOfGem(gemId) { var t = taskOfGem(gemId); return t ? 'task:' + t : (gemId === 'creative' ? HOME_SOURCE : null); }
  function owned(state, gemId) { return !!state && has(state.gems, gemId); }
  function sourcesOfGem(gemId) { return has(GEM_SOURCES, gemId) ? GEM_SOURCES[gemId].slice() : []; }
  function sourceAllowed(gemId, source) { return typeof source === 'string' && sourcesOfGem(gemId).indexOf(source) !== -1; }
  // the task whose four levels must be won for this source ('task:x' and 'chapter:x' -> x), null for the home
  function taskOfSource(source) {
    if (typeof source !== 'string') return null;
    var i = source.indexOf(':');
    return i > 0 && (source.slice(0, i) === 'task' || source.slice(0, i) === 'chapter') ? source.slice(i + 1) : null;
  }

  // all four levels of the task won at least once
  function taskCleared(state, taskId) {
    var ids = tasks.levelIdsOf(taskId);
    return ids.length > 0 && ids.every(function (id) { return has(state.levels, id) && state.levels[id].bestStars >= 1; });
  }
  // all five floor places have a piece (the wall is not counted: the free white wall is always there)
  function homeFurnished(state) {
    return FLOOR_SLOTS.every(function (slot) { return home.standing(state, slot) !== null; });
  }

  function give(state, gemId, source, nowIso) {
    var gems = Object.assign({}, state.gems);
    gems[gemId] = { date: nowIso, source: source };
    return Object.assign({}, state, { gems: gems });
  }
  // Gives the gem for `gemId` when its condition holds and it is not owned yet. Returns { state, gem }:
  // gem = { id, change: 'new' } when it was just given, else null (and the very same state object comes back).
  function check(state, gemId, nowIso) {
    if (!isGemId(gemId) || owned(state, gemId) || typeof nowIso !== 'string') return { state: state, gem: null };
    var task = taskOfGem(gemId);
    // creative belongs to no task: since v9 it is given by the sea chapter only (chapterAward). A furnished home used to give it; migrate.js v8 -> v9 settles that once.
    var ok = task ? taskCleared(state, task) : false;
    if (!ok) return { state: state, gem: null };
    return { state: give(state, gemId, sourceOfGem(gemId), nowIso), gem: { id: gemId, change: 'new' } };
  }
  // after a win of a level of `taskId`
  function afterWin(state, taskId, nowIso) {
    var g = gemOfTask(taskId);
    return g ? check(state, g, nowIso) : { state: state, gem: null };
  }
  // after a win of `levelId`: the chapter that owns this level decides (chapterAward); a level no chapter owns falls back to its task's own gem
  // (the old rule). Returns { state, gem, chapterDone } - chapterDone: the chapter the level belongs to is finished in the returned state.
  function afterLevelWin(state, levelId, nowIso, list) {
    var all = chapters(list), ch = null;
    for (var i = 0; i < all.length && !ch; i++) if (all[i].levelIds.indexOf(levelId) !== -1) ch = all[i];
    if (ch) return chapterAward(state, ch.id, nowIso, list);
    var lv = tasks.getLevel(levelId), r = lv ? afterWin(state, lv.taskId, nowIso) : { state: state, gem: null };
    return { state: r.state, gem: r.gem, chapterDone: false };
  }
  // after anything that changed the home: nothing (since v9 the home gives no gem; it only keeps the coins' furniture). Kept so that a caller need not change.
  function afterHome(state, nowIso) { return { state: state, gem: null }; }

  // ---- chapters (the story flow) ----
  // A chapter is data: { id: 'chNN', gemId, levelIds[] }. The table comes from LE.stories.chapters when the content has
  // one, else from the five task gems (ch01..ch05, the levels of that task). Nothing here knows how many chapters or
  // levels there are. The home gem belongs to no chapter.
  var CHAPTER_ID = /^ch\d{2}$/;
  function validChapter(c) {
    return !!c && typeof c === 'object' && CHAPTER_ID.test(c.id) && isGemId(c.gemId) && Array.isArray(c.levelIds) && c.levelIds.length > 0 &&
      c.levelIds.every(function (l) { return typeof l === 'string' && l !== ''; });
  }
  function derivedChapters() {
    return Object.keys(TASK_GEM).map(function (t, i) { return { id: 'ch0' + (i + 1), gemId: TASK_GEM[t], levelIds: tasks.levelIdsOf(t) }; });
  }
  function chapters(list) {
    var g = typeof globalThis !== 'undefined' ? globalThis : {};
    var st = g.LE && g.LE.stories ? g.LE.stories.chapters : null;   // stories.js: chapters() returns the list (a plain array is read too)
    var src = Array.isArray(list) ? list : (typeof st === 'function' ? st() : (Array.isArray(st) ? st : null));
    var ok = src ? src.filter(validChapter) : [];
    return ok.length ? ok : derivedChapters();
  }
  function chapterById(id, list) {
    var all = chapters(list);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function chapterOfGem(gemId, list) {
    var all = chapters(list);
    for (var i = 0; i < all.length; i++) if (all[i].gemId === gemId) return all[i];
    return null;
  }
  function chapterCleared(state, ch) {
    var ids = ch && ch.levelIds;
    return !!state && Array.isArray(ids) && ids.length > 0 && ids.every(function (id) { return has(state.levels, id) && state.levels[id].bestStars >= 1; });
  }
  // true only when `after` finished the chapter and `before` had not
  function chapterDone(before, after, ch) { return chapterCleared(after, ch) && !chapterCleared(before, ch); }
  // The ceremony trigger: a win that finished the chapter for the first time AND gave its gem now. newGem = the `gem` of check/afterWin.
  function chapterCompleted(before, after, newGem, list) {
    if (!newGem || !newGem.id) return null;
    var ch = chapterOfGem(newGem.id, list);
    return ch && chapterDone(before, after, ch) ? { chapterId: ch.id, gemId: ch.gemId } : null;
  }

  // The chapter's gem, once the four levels of the chapter are won: given when the child does not hold it yet, never given twice and
  // never replaced (any allowed source counts as holding it). Where it says it came from: the gem's own old source when this chapter's
  // task is the one that always made it (chapter 1), else 'chapter:<task>'. Returns { state, gem, chapterDone }: gem = { id, change: 'new' }
  // or null; chapterDone = the chapter is finished (also when the gem was already there). The same state object comes back when nothing changed.
  function taskIdOfLevel(levelId) { return typeof levelId === 'string' ? levelId.replace(/\.L\d+$/, '') : ''; }
  function chapterAward(state, chapterId, nowIso, list) {
    var ch = chapterById(chapterId, list);
    if (!ch || !state || typeof nowIso !== 'string' || !chapterCleared(state, ch)) return { state: state, gem: null, chapterDone: false };
    if (owned(state, ch.gemId)) return { state: state, gem: null, chapterDone: true };
    var task = taskIdOfLevel(ch.levelIds[0]);
    var source = taskOfGem(ch.gemId) === task || (ch.gemId === 'creative' && task === '') ? sourceOfGem(ch.gemId) : 'chapter:' + task;
    if (!sourceAllowed(ch.gemId, source)) return { state: state, gem: null, chapterDone: true };
    return { state: give(state, ch.gemId, source, nowIso), gem: { id: ch.gemId, change: 'new' }, chapterDone: true };
  }
  // The ceremony trigger of a win (new): the chapter that owns `levelId` was finished by this win (not before, yes now) - with a gem given now
  // or not (a child who already holds the gem of an older task still sees the new chapter's ceremony). { chapterId, gemId, gemNew } | null.
  function chapterFinishedBy(before, after, levelId, list) {
    var all = chapters(list);
    for (var i = 0; i < all.length; i++) {
      var ch = all[i];
      if (ch.levelIds.indexOf(levelId) !== -1) {
        return chapterDone(before, after, ch) ? { chapterId: ch.id, gemId: ch.gemId, gemNew: owned(after, ch.gemId) && !owned(before, ch.gemId) } : null;
      }
    }
    return null;
  }

  // ---- the story flags (state.story) ----
  // The ceremony is only a show: the gem is already in `gems`. `ceremonyDone` says the show was seen (or skipped), so a
  // chapter whose gem is held and whose flag is empty is owed one ceremony (the child left in the middle of it).
  // Two flags per chapter. Chapter 1 looks at `ceremonyDone` alone (a child who has the gem and never saw the show is owed it, as it always was).
  // Every later chapter looks at `mainlineCeremonyDone` alone and is owed its show only once its own four levels are won: a ceremonyDone an
  // old migration wrote for an older gem never counts, and a gem held from an older task never makes a later chapter pending by itself.
  var FIRST_CHAPTER = 'ch01';
  function ceremonyFlagOf(chapterId) { return chapterId === FIRST_CHAPTER ? 'ceremonyDone' : 'mainlineCeremonyDone'; }
  function storyOf(state) { return state && state.story && state.story.chapters ? state.story : { prologueSeen: false, chapters: {} }; }
  function ceremonySeen(state, chapterId) {
    var chs = storyOf(state).chapters, f = ceremonyFlagOf(chapterId);
    return has(chs, chapterId) && !!chs[chapterId][f];
  }
  // Chapter 6 (the sea) gives its show only to the child who was given the gem by it: a child who already held the purple gem (from the home, or from the old
  // chapter 6) is not handed it a second time, so no show (the chapter says its first two lines of the end instead; see story-ch06sea.js OWNER_END).
  var OWN_GEM_ONLY = { ch06: true };
  function ceremonyOwed(state, ch) {
    if (!owned(state, ch.gemId) || ceremonySeen(state, ch.id)) return false;
    if (has(OWN_GEM_ONLY, ch.id) && state.gems[ch.gemId].source !== 'chapter:' + taskIdOfLevel(ch.levelIds[0])) return false;
    return ch.id === FIRST_CHAPTER ? true : chapterCleared(state, ch);
  }
  function ceremonyPending(state, list) {
    return chapters(list).filter(function (ch) { return ceremonyOwed(state, ch); }).map(function (ch) { return ch.id; });
  }
  // Only the one flag changes; every other field is carried over as it is. The same state object comes back when there is
  // nothing to do (already done, unknown chapter, ceremony not owed, no clock).
  function markCeremonyDone(state, chapterId, nowIso, list) {
    var ch = chapterById(chapterId, list);
    if (!ch || typeof nowIso !== 'string' || nowIso === '' || !ceremonyOwed(state, ch)) return state;
    var st = storyOf(state), old = has(st.chapters, ch.id) ? st.chapters[ch.id] : {};
    var entry = { ceremonyDone: old.ceremonyDone || null, mainlineCeremonyDone: old.mainlineCeremonyDone || null };
    entry[ceremonyFlagOf(ch.id)] = nowIso;
    var chs = Object.assign({}, st.chapters); chs[ch.id] = entry;
    return Object.assign({}, state, { story: { prologueSeen: st.prologueSeen, chapters: chs } });
  }
  function markPrologueSeen(state) {
    var st = storyOf(state);
    if (st.prologueSeen) return state;
    return Object.assign({}, state, { story: { prologueSeen: true, chapters: Object.assign({}, st.chapters) } });
  }

  function count(state) { return GEM_IDS.filter(function (id) { return owned(state, id); }).length; }
  function complete(state) { return count(state) === GEM_IDS.length; }
  // for the page: every gem in tree order with whether it is owned and the date
  function view(state) {
    return GEM_IDS.map(function (id) { return { id: id, name: NAMES[id], owned: owned(state, id), date: owned(state, id) ? state.gems[id].date : null }; });
  }
  function restored(state) { return !!state && !!state.tree && state.tree.restoredOn !== null && state.tree.restoredOn !== undefined; }
  // The finale: only with all six gems, only once. Returns { ok, state, reason } (reason: 'incomplete' | 'already').
  function restoreTree(state, nowIso) {
    if (typeof nowIso !== 'string') return { ok: false, state: state, reason: 'bad-input' };
    if (!complete(state)) return { ok: false, state: state, reason: 'incomplete' };
    if (restored(state)) return { ok: false, state: state, reason: 'already' };
    return { ok: true, state: Object.assign({}, state, { tree: { restoredOn: nowIso } }), reason: null };
  }
  // 0..6: which picture of the tree to show (one more branch lights per gem; 6 = all lit)
  function treeStage(state) { return count(state); }

  return {
    GEM_IDS: GEM_IDS, NAMES: NAMES, TASK_GEM: TASK_GEM, FLOOR_SLOTS: FLOOR_SLOTS, HOME_SOURCE: HOME_SOURCE,
    GEM_SOURCES: GEM_SOURCES, sourcesOfGem: sourcesOfGem, sourceAllowed: sourceAllowed, taskOfSource: taskOfSource,
    isGemId: isGemId, gemOfTask: gemOfTask, taskOfGem: taskOfGem, sourceOfGem: sourceOfGem, owned: owned,
    taskCleared: taskCleared, homeFurnished: homeFurnished, check: check, afterWin: afterWin, afterHome: afterHome,
    afterLevelWin: afterLevelWin, chapterAward: chapterAward, chapterFinishedBy: chapterFinishedBy, ceremonyFlagOf: ceremonyFlagOf, ceremonySeen: ceremonySeen,
    chapters: chapters, chapterById: chapterById, chapterOfGem: chapterOfGem, chapterCleared: chapterCleared, chapterDone: chapterDone, chapterCompleted: chapterCompleted, ceremonyPending: ceremonyPending, markCeremonyDone: markCeremonyDone, markPrologueSeen: markPrologueSeen,
    count: count, complete: complete, view: view, restored: restored, restoreTree: restoreTree, treeStage: treeStage
  };
});
