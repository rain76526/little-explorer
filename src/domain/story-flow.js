/* Which story comes next. Pure and derived from the save: nothing here is stored, nothing here writes the save.
   A story is one level (src/content/stories.js). It is "done" once its level has been won (best stars >= 1), "open" when it is the
   first of its chapter or the one before it is done, and "current" when it is the first open story that is not done. A child never
   sees a story that is not open: there is nothing to tap, nothing says "locked".
   state = the save's { levels, gems, story }. deps: stories (LE.stories), levels (LE.levels: has(levelId)).
   - current(state, area): { mode: 'story', chapterId, storyId, fresh } the story to tell now (fresh = nothing of its chapter is done
     yet), { mode: 'free' } when everything that exists is done (the picture book), { mode: 'none' } when the place has no chapter.
   - afterWin(before, after, storyId): { firstTime, nextStoryId, chapterDone } from the two saves around a win; chapterDone is true only
     for the win that finished the chapter for the first time.
   - pendingCeremony(state): the first chapter that is owed its ceremony (gems.ceremonyPending decides: chapter 1 by ceremonyDone, later chapters by
     mainlineCeremonyDone once their four levels are won), or null.
   - storybook(state, chapterId): the stories already done, in order (for the pictures to replay).
   The main story across places (the order is stories.MAINLINE; a chapter takes part once it is released = registered with all its levels
   made, so a chapter that is not made yet changes nothing):
   - currentMainline(state): { mode: 'story', chapterId, placeId, storyId, levelId, fresh } the chapter to play now, or
     { mode: 'free', ... null } when every released chapter is done (a child is never left with a dead end: the places are free).
   - placeGate(state, placeId): { allowed, redirectPlaceId, spokenPlaceName, visible }. A place is held back only when a released
     chapter of its own has not had its turn yet (the guide then leads to redirectPlaceId, the place of the current chapter); the games
     house and my home are always open; a place of a chapter that is not released is not held back and, if it is new (garden, farm,
     cloud house), not shown at all.
   Classic script: window.LE.storyFlow and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { stories: require('../content/stories.js'), levels: require('../content/levels.js'), gems: require('./gems.js') } : root.LE;
  var api = factory(deps.stories, deps.levels, deps.gems);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyFlow = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (stories, levels, gems) {
  'use strict';

  function has(o, k) { return o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k); }
  function bestOf(state, levelId) {
    var e = state && has(state.levels, levelId) ? state.levels[levelId] : null;
    return e && Number.isInteger(e.bestStars) ? e.bestStars : 0;
  }
  function exists(story) { return !!story && levels.has(story.levelId); }   // the level of a story that is not made yet is not played
  function isDone(state, storyId) { var s = stories.story(storyId); return !!s && bestOf(state, s.levelId) >= 1; }
  function isOpen(state, storyId) {
    var s = stories.story(storyId);
    if (!exists(s)) return false;
    if (s.order === 1) return true;
    var c = stories.chapter(s.chapterId);
    return isDone(state, c.stories[s.order - 2].id);
  }
  // Chapter 6 used to be my home (home.make-together); the sea chapter replaced it. A child who had won the four old levels has finished chapter 6: the finale
  // stays open and the guide does not send her back (the sea levels are new things to play, never owed). Nothing is stored for this: it is read from the levels.
  var LEGACY_DONE = { ch06: ['home.make-together.L1', 'home.make-together.L2', 'home.make-together.L3', 'home.make-together.L4'] };
  function legacyDone(state, chapterId) {
    return has(LEGACY_DONE, chapterId) && LEGACY_DONE[chapterId].every(function (id) { return bestOf(state, id) >= 1; });
  }
  function chapterDone(state, chapterId) {
    var c = stories.chapter(chapterId);
    if (c && legacyDone(state, chapterId)) return true;
    return !!c && c.stories.length > 0 && c.stories.every(function (s) { return exists(s) && bestOf(state, s.levelId) >= 1; });
  }
  function firstUndone(state, c) {
    for (var i = 0; i < c.stories.length; i++) if (bestOf(state, c.stories[i].levelId) < 1) return c.stories[i];
    return null;
  }

  function current(state, area) {
    var list = stories.chaptersOfArea(area);
    if (!list.length) return { mode: 'none', chapterId: null, storyId: null, fresh: false };
    for (var i = 0; i < list.length; i++) {
      var c = list[i], s = firstUndone(state, c);
      if (s === null) continue;                                   // this chapter is finished: the next one of the place
      if (!isOpen(state, s.id)) return { mode: 'free', chapterId: c.id, storyId: null, fresh: false };   // what comes next is not made yet
      return { mode: 'story', chapterId: c.id, storyId: s.id, fresh: s.order === 1 };
    }
    return { mode: 'free', chapterId: list[list.length - 1].id, storyId: null, fresh: false };
  }
  // a level asked for by id (an old link, a stale page): the story to tell instead, or null when the level is not part of a chapter
  function storyToTell(state, levelId) {
    var s = stories.storyOfLevel(levelId);
    if (!s) return null;
    if (isDone(state, s.id) || isOpen(state, s.id)) return s;     // done = a replay; open = the current one
    var c = current(state, stories.chapter(s.chapterId).area);
    return c.mode === 'story' ? stories.story(c.storyId) : null;
  }

  // the story after this one in the same chapter (level 1 to 2, 2 to 3, 3 to 4), whether or not it was won before: what "go on" does in a replay too.
  // null after the last one, and when the next one is not open (the first time through it always is, a win opens it).
  function nextStory(state, storyId) {
    var s = stories.story(storyId);
    if (!s) return null;
    var n = stories.chapter(s.chapterId).stories[s.order];
    return n && (isDone(state, n.id) || isOpen(state, n.id)) ? n.id : null;
  }

  function afterWin(before, after, storyId) {
    var s = stories.story(storyId);
    if (!s) return { firstTime: false, nextStoryId: null, chapterDone: false };
    var c = stories.chapter(s.chapterId), next = null;
    var u = firstUndone(after, c);
    if (u && isOpen(after, u.id)) next = u.id;
    next = nextStory(after, storyId) || next;   // a replay goes on to the next level of the chapter too
    return {
      firstTime: !isDone(before, storyId) && isDone(after, storyId),
      nextStoryId: next,
      chapterDone: !chapterDone(before, c.id) && chapterDone(after, c.id)
    };
  }

  function pendingCeremony(state) {
    if (!state || typeof state !== 'object') return null;
    var list = gems.ceremonyPending(state);
    return list.length ? list[0] : null;
  }

  function storybook(state, chapterId) {
    var c = stories.chapter(chapterId);
    return c ? c.stories.filter(function (s) { return exists(s) && bestOf(state, s.levelId) >= 1; }) : [];
  }

  // ---- the main story across places ----
  var NEW_PLACES = ['garden', 'farm', 'sea', 'cloudhouse'];   // places that exist on the map only once their chapter is released
  var ALWAYS_OPEN = ['games', 'home'];
  function released(entry) {
    var c = stories.chapter(entry.chapterId);
    return !!c && c.levelIds.length > 0 && c.levelIds.every(function (id) { return levels.has(id); });
  }
  function ownedGem(state, gemId) { return !!state && !!state.gems && has(state.gems, gemId); }
  // the finale opens when every chapter before it is done and its six gems are on the tree
  function finaleReady(state) {
    return stories.mainline().filter(function (e) { return !e.needsAll; }).every(function (e) { return released(e) && chapterDone(state, e.chapterId) && ownedGem(state, e.gemId); });
  }
  // The finale has no gem. Its levels are done like any chapter's; its ending (the last scene) is done when it was seen to the end.
  // A tree that is lit already (state.tree.restoredOn: the old "make the tree light up" button gave it before the finale existed) says nothing about either.
  // "The ending was seen" is kept in the save as story.chapters[ENDING_KEY].mainlineCeremonyDone (a date): a shape every version of the game
  // reads and keeps (save.js keeps chapter ids it does not know), so no field is added and an old page or a rollback still opens the save.
  // ENDING_KEY is not a chapter: it is a bookmark of the ending. Never make a real chapter 7 with this id.
  var ENDING_KEY = 'ch07';
  function endingSeen(state) {
    var chs = state && state.story && state.story.chapters;
    return !!chs && has(chs, ENDING_KEY) && !!chs[ENDING_KEY].mainlineCeremonyDone;
  }
  function markEndingSeen(state, nowIso) {
    if (endingSeen(state) || typeof nowIso !== 'string' || nowIso === '') return state;
    var st = state.story || { prologueSeen: false, chapters: {} }, chs = Object.assign({}, st.chapters);
    chs[ENDING_KEY] = { ceremonyDone: null, mainlineCeremonyDone: nowIso };
    return Object.assign({}, state, { story: { prologueSeen: st.prologueSeen, chapters: chs } });
  }
  // the finale is done: its four levels are won and the ending was seen to the end
  function finaleDone(state) { return chapterDone(state, 'final') && endingSeen(state); }
  // Where the mayor sends her after a gem ceremony: the first released chapter (in the story's order) that is not finished yet, not the one just done, else
  // 'tree' (every gem is back). The finale is not asked (it needs all six). The answer follows the save, never the chapter that was finished.
  function nextAfter(state, chapterId) {
    var list = stories.mainline();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.chapterId === 'final' || e.chapterId === chapterId || !released(e)) continue;
      if (!chapterDone(state, e.chapterId)) return e.chapterId;
    }
    return 'tree';
  }
  function takesPart(state, e) { return released(e) && (!e.needsAll || finaleReady(state)); }

  function currentMainline(state) {
    var list = stories.mainline();
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!takesPart(state, e)) continue;
      var c = stories.chapter(e.chapterId), s = firstUndone(state, c);
      if (s === null || legacyDone(state, e.chapterId)) continue;
      return { mode: 'story', chapterId: e.chapterId, placeId: e.placeId, storyId: s.id, levelId: s.levelId, fresh: s.order === 1 };
    }
    return { mode: 'free', chapterId: null, placeId: null, storyId: null, levelId: null, fresh: false };
  }

  // The pieces of the map (map-paths.js) that the released chapters add: the road to the garden when chapter 4 is released, and so on.
  var PIECES = { ch03: ['storyMoved'], ch04: ['garden'], ch05: ['farm'], ch06: ['sea'], final: ['cloudhouse'] };
  function mapPieces(state) {
    var out = [];
    stories.mainline().forEach(function (e) { if (has(PIECES, e.chapterId) && takesPart(state, e)) PIECES[e.chapterId].forEach(function (p) { if (out.indexOf(p) === -1) out.push(p); }); });
    return out;
  }

  // The old tasks that a released chapter replaces: they leave the list of the story house (the "old stories"); their progress, stars, certificates and
  // gem sources stay exactly as they are in the save (nothing here touches the state).
  var REPLACED_BY = { 'logic.pattern.abab': 'ch02', 'story.sequence.wash-hands': 'ch03', 'story.social.help-friend': 'ch04', 'story.cause-effect.grow-plant': 'ch05' };
  function legacyHidden(taskId) {
    if (!has(REPLACED_BY, taskId)) return false;
    var e = stories.mainlineEntry(REPLACED_BY[taskId]);
    return !!e && released(e);
  }

  function placeGate(state, placeId) {
    var here = stories.mainlineAt(placeId);
    var out = { allowed: true, redirectPlaceId: null, spokenPlaceName: null, visible: true };
    if (ALWAYS_OPEN.indexOf(placeId) !== -1) return out;
    var mine = here.filter(function (e) { return released(e); });
    if (NEW_PLACES.indexOf(placeId) !== -1 && !mine.some(function (e) { return takesPart(state, e); })) { out.visible = false; out.allowed = false; return out; }
    var cur = currentMainline(state);
    if (cur.mode !== 'story') return out;
    var waiting = mine.some(function (e) { return takesPart(state, e) && e.chapterId !== cur.chapterId && !chapterDone(state, e.chapterId); });
    if (waiting) {
      var target = stories.mainlineEntry(cur.chapterId);
      out.allowed = false; out.redirectPlaceId = cur.placeId; out.spokenPlaceName = target ? target.placeName : null;
    }
    return out;
  }

  return { nextAfter: nextAfter, currentMainline: currentMainline, mapPieces: mapPieces, legacyHidden: legacyHidden, placeGate: placeGate, released: released, finaleReady: finaleReady, endingSeen: endingSeen, markEndingSeen: markEndingSeen, finaleDone: finaleDone, isDone: isDone, nextStory: nextStory, isOpen: isOpen, chapterDone: chapterDone, current: current, storyToTell: storyToTell, afterWin: afterWin,
    pendingCeremony: pendingCeremony, storybook: storybook };
});
