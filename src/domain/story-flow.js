/* Which story comes next. Pure and derived from the save: nothing here is stored, nothing here writes the save.
   A story is one level (src/content/stories.js). It is "done" once its level has been won (best stars >= 1), "open" when it is the
   first of its chapter or the one before it is done, and "current" when it is the first open story that is not done. A child never
   sees a story that is not open: there is nothing to tap, nothing says "locked".
   state = the save's { levels, gems, story }. deps: stories (LE.stories), levels (LE.levels: has(levelId)).
   - current(state, area): { mode: 'story', chapterId, storyId, fresh } the story to tell now (fresh = nothing of its chapter is done
     yet), { mode: 'free' } when everything that exists is done (the picture book), { mode: 'none' } when the place has no chapter.
   - afterWin(before, after, storyId): { firstTime, nextStoryId, chapterDone } from the two saves around a win; chapterDone is true only
     for the win that finished the chapter for the first time.
   - pendingCeremony(state): the chapter whose gem is owned but whose ceremony was not seen (a v7 save only), or null.
   - storybook(state, chapterId): the stories already done, in order (for the pictures to replay).
   Classic script: window.LE.storyFlow and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { stories: require('../content/stories.js'), levels: require('../content/levels.js') } : root.LE;
  var api = factory(deps.stories, deps.levels);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyFlow = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (stories, levels) {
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
  function chapterDone(state, chapterId) {
    var c = stories.chapter(chapterId);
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

  function afterWin(before, after, storyId) {
    var s = stories.story(storyId);
    if (!s) return { firstTime: false, nextStoryId: null, chapterDone: false };
    var c = stories.chapter(s.chapterId), next = null;
    var u = firstUndone(after, c);
    if (u && isOpen(after, u.id)) next = u.id;
    return {
      firstTime: !isDone(before, storyId) && isDone(after, storyId),
      nextStoryId: next,
      chapterDone: !chapterDone(before, c.id) && chapterDone(after, c.id)
    };
  }

  function pendingCeremony(state) {
    if (!state || !state.story || typeof state.story !== 'object') return null;
    var list = stories.chapters();
    for (var i = 0; i < list.length; i++) {
      var c = list[i], rec = has(state.story.chapters, c.id) ? state.story.chapters[c.id] : null;
      var owned = !!state.gems && has(state.gems, c.gemId);
      if (owned && !(rec && rec.ceremonyDone)) return c.id;
    }
    return null;
  }

  function storybook(state, chapterId) {
    var c = stories.chapter(chapterId);
    return c ? c.stories.filter(function (s) { return exists(s) && bestOf(state, s.levelId) >= 1; }) : [];
  }

  return { isDone: isDone, isOpen: isOpen, chapterDone: chapterDone, current: current, storyToTell: storyToTell, afterWin: afterWin,
    pendingCeremony: pendingCeremony, storybook: storybook };
});
