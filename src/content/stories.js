/* The story of each place: chapters (what one place's friend needs, ending in a gem) and the stories in them (one level each).
   Data and lookups only; the rules of what comes next live in src/domain/story-flow.js. A chapter is written in ONE data file
   (story-ch01.js ...) so a new script is a change of that file and nothing else:
     build(def) takes the raw chapter and returns { chapter, lines }: the voice lines (id -> words, with {name} filled from the
     story's own vars) and the chapter as the pages read it. register(chapter) adds it to the list.
   A raw chapter:
     { id, area, npcId, gemId,
       stories: [{ id, levelId, vars?, thumb?,
                   entry:    [{ id, text, pose?, role }],     // role 'problem' | 'request' | 'point'; said in this order, then the level starts
                   replay:   [{ id, text, pose? }],           // the short version, for a story that has been told already
                   complete: [{ id, text, pose?, role }] }],  // role 'thanks' | 'result' | 'finish'
       transitions: { start|problem|reward|end: [{ id, text, speaker, pose?, image?, hold? }] } }   // the scenes between (a gem ceremony)
   A line that is said by a character other than the place's own carries `speaker` (rabbit, butter, mayor ...).
   poses: talk | happy | wonder (puzzled in a script is wonder here). hold = the least seconds a scene stays (after the voice, never less).
   Classic script: window.LE.stories and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.stories = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var POSES = ['talk', 'happy', 'wonder'];
  var PARTS = ['start', 'problem', 'reward', 'end'];

  var chapterList = [];
  var byChapter = Object.create(null), byStory = Object.create(null), byLevel = Object.create(null);

  function fill(text, vars) {
    return String(text).replace(/\{(\w+)\}/g, function (m, k) { return vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m; });
  }
  function beat(l, speaker, vars) {
    var out = { ids: [l.id], pose: POSES.indexOf(l.pose) === -1 ? 'talk' : l.pose };
    if (l.speaker || speaker) out.speaker = l.speaker || speaker;
    if (l.role) out.role = l.role;
    if (l.image) out.image = l.image;
    if (typeof l.hold === 'number') out.hold = l.hold;
    return Object.freeze(out);
  }

  // The raw chapter -> { chapter, lines }. Nothing is registered or checked here (see check()).
  function build(def) {
    var lines = {};
    function put(l, vars) { lines[l.id] = fill(l.text, vars); }
    var stories = def.stories.map(function (s, i) {
      var vars = s.vars || {};
      [].concat(s.entry, s.replay, s.complete).forEach(function (l) { put(l, vars); });
      var result = s.complete.filter(function (l) { return l.role === 'result'; })[0];
      return Object.freeze({
        id: s.id, chapterId: def.id, levelId: s.levelId, order: i + 1,
        nextStoryId: i + 1 < def.stories.length ? def.stories[i + 1].id : null,
        entry: Object.freeze(s.entry.map(function (l) { return beat(l, null, vars); })),
        replay: Object.freeze(s.replay.map(function (l) { return beat(l, null, vars); })),
        complete: Object.freeze(s.complete.map(function (l) { return beat(l, null, vars); })),
        sceneResultId: result ? result.id : null,
        thumb: s.thumb || null
      });
    });
    var tr = {};
    PARTS.forEach(function (p) {
      var list = (def.transitions && def.transitions[p]) || [];
      list.forEach(function (l) { put(l, null); });
      tr[p] = Object.freeze(list.map(function (l) { return beat(l, def.npcId, null); }));
    });
    var chapter = Object.freeze({
      id: def.id, area: def.area, npcId: def.npcId, gemId: def.gemId,
      levelIds: Object.freeze(stories.map(function (s) { return s.levelId; })),
      storyIds: Object.freeze(stories.map(function (s) { return s.id; })),
      stories: Object.freeze(stories), transitions: Object.freeze(tr)
    });
    return { chapter: chapter, lines: lines };
  }

  function register(chapter) {
    if (byChapter[chapter.id]) throw new Error('chapter registered twice: ' + chapter.id);
    chapterList.push(chapter);
    byChapter[chapter.id] = chapter;
    chapter.stories.forEach(function (s) { byStory[s.id] = s; byLevel[s.levelId] = s; });
    return chapter;
  }

  function chapters() { return chapterList.slice(); }
  function chapter(id) { return Object.prototype.hasOwnProperty.call(byChapter, id) ? byChapter[id] : null; }
  function story(id) { return Object.prototype.hasOwnProperty.call(byStory, id) ? byStory[id] : null; }
  function storyOfLevel(levelId) { return Object.prototype.hasOwnProperty.call(byLevel, levelId) ? byLevel[levelId] : null; }
  function chaptersOfArea(area) { return chapterList.filter(function (c) { return c.area === area; }); }
  function chapterOfStory(storyId) { var s = story(storyId); return s ? chapter(s.chapterId) : null; }
  // every voice id a chapter says (for the voice list and the checks)
  function voiceIds(c) {
    var out = [];
    c.stories.forEach(function (s) { [].concat(s.entry, s.replay, s.complete).forEach(function (b) { out = out.concat(b.ids); }); });
    PARTS.forEach(function (p) { c.transitions[p].forEach(function (b) { out = out.concat(b.ids); }); });
    return out;
  }
  // every picture a chapter asks for (stories' thumbnails and the scenes between)
  function imageIds(c) {
    var out = [];
    c.stories.forEach(function (s) { if (s.thumb) out.push(s.thumb); });
    PARTS.forEach(function (p) { c.transitions[p].forEach(function (b) { if (b.image) out.push(b.image); }); });
    return out;
  }

  return { build: build, register: register, fill: fill, chapters: chapters, chapter: chapter, story: story, storyOfLevel: storyOfLevel,
    chaptersOfArea: chaptersOfArea, chapterOfStory: chapterOfStory, voiceIds: voiceIds, imageIds: imageIds, POSES: POSES, PARTS: PARTS };
});
