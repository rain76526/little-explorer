/* The story of each place: chapters (what one place's friend needs, ending in a gem) and the stories in them (one level each).
   Data and lookups only; the rules of what comes next live in src/domain/story-flow.js. A chapter is written in ONE data file
   (story-ch01.js ...) so a new script is a change of that file and nothing else:
     build(def) takes the raw chapter and returns { chapter, lines }: the voice lines (id -> words, with {name} filled from the
     story's own vars) and the chapter as the pages read it. register(chapter) adds it to the list.
   A raw chapter:
     { id, area, npcId, gemId, helper?,      // helper: the character who says the hints (butter)
       stories: [{ id, levelId, vars?, thumb?,
                   entry:    [{ id, text, pose?, role }],     // role 'problem' | 'request' | 'point' | 'finish'; said in this order, then the level starts
                                                              // ('finish' is the last sentence: what to do when it is placed; it is also what the reminder says)
                   replay:   [{ id, text, pose? }],           // the short version, for a story that has been told already
                   complete: [{ id, text, pose?, role }],     // said in this order after a win (role 'thanks' | 'result')
                   completeBy?: { choiceKey: [line] },  // the same lines for each thing the child may have chosen (the colour of the door); `complete` is the fallback
                   hints?:   { idle?: line, kind?: line, wrong?: line },    // the helper's own lines (speaker) for this story: idle = nothing placed for a while,
                                                              // kind = something of the wrong kind is there (the level's own hint lines say the rest),
                                                              // wrong = any wrong answer of the level, whatever it was: the helper says this one line (said by def.helper)
                   place?:   [{ when: cond | [cond, ...], lines: [line] }] }],  // cond = { slot, kind, op: 'eq'|'gte', n }; said when a placement makes ALL of `when` become true
       transitions: { start|problem|reward|end: [{ id, text, speaker, pose?, image?, hold? }] } }   // the scenes between (a gem ceremony)
   A line may carry `vars` of its own (a number that is only true for that line); it is filled before the story's own vars.
   A line that is said by a character other than the place's own carries `speaker` (rabbit, butter, mayor ...).
   poses: talk | happy | wonder | hurt | sad (hurt and sad are the garden bird's own; a scene without that picture shows talk) (puzzled in a script is wonder here). hold = the least seconds a scene stays (after the voice, never less).
   Classic script: window.LE.stories and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.stories = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var POSES = ['talk', 'happy', 'wonder', 'hurt', 'sad'];
  var PARTS = ['start', 'problem', 'reward', 'end'];

  // The order of the main story: chapter 1 to 6, then the finale. One entry per chapter: the place it is played in (the map's place
  // id), the area and task of its four levels, its gem, and the name the guide says for the place. This is only the plan of the story:
  // a chapter exists for the child once its story file is loaded and registered (see story-flow.js: released). Data, nothing is stored.
  var MAINLINE = Object.freeze([
    { chapterId: 'ch01', placeId: 'math', area: 'math', taskId: 'math.count.fruit', gemId: 'math', placeName: '水果店' },
    { chapterId: 'ch02', placeId: 'logic', area: 'forest', taskId: 'story.forest.return-home', gemId: 'cognition', placeName: '森林' },
    { chapterId: 'ch03', placeId: 'story', area: 'storyhouse', taskId: 'story.storyhouse.complete-stories', gemId: 'language', placeName: '故事屋' },
    { chapterId: 'ch04', placeId: 'garden', area: 'garden', taskId: 'story.garden.help-friends', gemId: 'social', placeName: '花園' },
    { chapterId: 'ch05', placeId: 'farm', area: 'farm', taskId: 'story.farm.care-life', gemId: 'nature', placeName: '農場' },
    { chapterId: 'ch06', placeId: 'home', area: 'home', taskId: 'home.make-together', gemId: 'creative', placeName: '我的家' },
    { chapterId: 'final', placeId: 'cloudhouse', area: 'cloudhouse', taskId: 'cloudhouse.restore-star', gemId: null, placeName: '雲屋', needsAll: true }
  ].map(Object.freeze));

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
    function put(l, vars) { lines[l.id] = fill(l.text, l.vars ? Object.assign({}, vars, l.vars) : vars); }
    var stories = def.stories.map(function (s, i) {
      var vars = s.vars || {};
      var hl = s.hints || {}, placeLines = [].concat.apply([], (s.place || []).map(function (r) { return r.lines; }));
      [].concat(s.entry, s.replay, s.complete, hl.idle ? [hl.idle] : [], hl.kind ? [hl.kind] : [], hl.wrong ? [hl.wrong] : [], placeLines).forEach(function (l) { put(l, vars); });
      var by = s.completeBy || null;   // sentences that depend on the child's choice: { choiceKey: [lines] } (chapter 6: the colour of the door)
      if (by) Object.keys(by).forEach(function (k) { by[k].forEach(function (l) { put(l, vars); }); });
      var result = s.complete.filter(function (l) { return l.role === 'result'; })[0];
      return Object.freeze({
        id: s.id, chapterId: def.id, levelId: s.levelId, order: i + 1,
        nextStoryId: i + 1 < def.stories.length ? def.stories[i + 1].id : null,
        sceneArea: s.sceneArea || null, pages: !!s.pages,   // the scene a story is told in when it is not the chapter's own place (chapter 6: the door, then the room)
        entry: Object.freeze(s.entry.map(function (l) { return beat(l, null, vars); })),
        replay: Object.freeze(s.replay.map(function (l) { return beat(l, null, vars); })),
        complete: Object.freeze(s.complete.map(function (l) { return beat(l, null, vars); })),
        completeBy: by ? Object.freeze(Object.keys(by).reduce(function (o, k) { o[k] = Object.freeze(by[k].map(function (l) { return beat(l, null, vars); })); return o; }, {})) : null,
        hints: Object.freeze({ idle: hl.idle ? beat(hl.idle, null, vars) : null, kind: hl.kind ? beat(hl.kind, null, vars) : null, wrong: hl.wrong ? beat(hl.wrong, def.helper || null, vars) : null }),
        place: Object.freeze((s.place || []).map(function (r) { return Object.freeze({ when: Object.freeze([].concat(r.when).map(function (c) { return Object.freeze(Object.assign({}, c)); })), beats: Object.freeze(r.lines.map(function (l) { return beat(l, null, vars); })) }); })),
        sceneResultId: result ? result.id : null,
        thumb: s.thumb || null,
        card: cardOf(s.card || s.thumb),   // the picture on the level's card in the list of levels (see cardOf)
        holdPose: s.holdPose && POSES.indexOf(s.holdPose) !== -1 ? s.holdPose : null
      });
    });
    var tr = {};
    PARTS.forEach(function (p) {
      var list = (def.transitions && def.transitions[p]) || [];
      list.forEach(function (l) { put(l, null); });
      tr[p] = Object.freeze(list.map(function (l) { return beat(l, def.npcId, null); }));
    });
    var chapter = Object.freeze({
      id: def.id, area: def.area, npcId: def.npcId, gemId: def.gemId, helper: def.helper || null,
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
    chapter.stories.forEach(function (s) {
      byStory[s.id] = s; byLevel[s.levelId] = s;
      [].concat(s.hints.idle || [], s.hints.kind || [], s.hints.wrong || []).forEach(function (b) { if (b.speaker) speakerById[b.ids[0]] = b.speaker; });
    });
    return chapter;
  }

  // who says a story line of its own (the helper's hints): id -> speaker id, '' when the place's own character does
  var speakerById = Object.create(null);
  function speakerOf(id) { return speakerById[id] || ''; }
  function registerSpeaker(id, speaker) { speakerById[id] = speaker; }   // a line made later (the changing questions of chapter 1) that the helper says
  function chapters() { return chapterList.slice(); }
  function chapter(id) { return Object.prototype.hasOwnProperty.call(byChapter, id) ? byChapter[id] : null; }
  function story(id) { return Object.prototype.hasOwnProperty.call(byStory, id) ? byStory[id] : null; }
  function storyOfLevel(levelId) { return Object.prototype.hasOwnProperty.call(byLevel, levelId) ? byLevel[levelId] : null; }
  function chaptersOfArea(area) { return chapterList.filter(function (c) { return c.area === area; }); }
  function chapterOfStory(storyId) { var s = story(storyId); return s ? chapter(s.chapterId) : null; }
  // every voice id a chapter says (for the voice list and the checks)
  function voiceIds(c) {
    var out = [];
    c.stories.forEach(function (s) {
      var more = [].concat(s.hints.idle || [], s.hints.kind || [], s.hints.wrong || [], [].concat.apply([], s.place.map(function (r) { return r.beats; })));
      [].concat(s.entry, s.replay, s.complete, more).forEach(function (b) { out = out.concat(b.ids); });
      if (s.completeBy) Object.keys(s.completeBy).forEach(function (k) { s.completeBy[k].forEach(function (b) { out = out.concat(b.ids); }); });
    });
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

  // The picture of a level's card in the list: one art id (a single picture), an array of ids (side by side, same size), or
  // { base, on: [ids], slot } (things sitting on a base picture - a shelf, a basket - and, with slot, a dashed empty place beside them).
  // Returns a frozen { kind: 'one' | 'row' | 'on', ids, base, slot } or null (no picture: the list shows the number as before).
  function cardOf(raw) {
    if (typeof raw === 'string' && raw) return Object.freeze({ kind: 'one', ids: Object.freeze([raw]), base: null, slot: false });
    if (Array.isArray(raw) && raw.length && raw.every(function (x) { return typeof x === 'string' && x; })) return Object.freeze({ kind: 'row', ids: Object.freeze(raw.slice()), base: null, slot: false });
    if (raw && typeof raw === 'object' && typeof raw.base === 'string' && Array.isArray(raw.on)) return Object.freeze({ kind: 'on', ids: Object.freeze(raw.on.slice()), base: raw.base, slot: !!raw.slot });
    return null;
  }
  function cardIds(card) { return card ? (card.base ? [card.base] : []).concat(card.ids) : []; }

  // The plan can be changed once, by a chapter file that takes over a chapter's place (chapter 6: the sea chapter replaces my home; its file calls this when
  // it is loaded, so a page that loads the old chapter 6 file keeps the old plan). Same chapter id, same order; nothing else moves.
  var plan = MAINLINE.slice();
  function takeOver(entry) {
    var i = plan.map(function (e) { return e.chapterId; }).indexOf(entry && entry.chapterId);
    if (i === -1) throw new Error('no such chapter in the plan: ' + (entry && entry.chapterId));
    plan[i] = Object.freeze(Object.assign({}, entry));
    return plan[i];
  }
  function mainline() { return plan.slice(); }
  function mainlineEntry(chapterId) { return plan.filter(function (e) { return e.chapterId === chapterId; })[0] || null; }
  function mainlineAt(placeId) { return plan.filter(function (e) { return e.placeId === placeId; }); }

  return { MAINLINE: MAINLINE, takeOver: takeOver, mainline: mainline, mainlineEntry: mainlineEntry, mainlineAt: mainlineAt, build: build, register: register, fill: fill, chapters: chapters, chapter: chapter, story: story, storyOfLevel: storyOfLevel,
    chaptersOfArea: chaptersOfArea, chapterOfStory: chapterOfStory, voiceIds: voiceIds, imageIds: imageIds, cardOf: cardOf, cardIds: cardIds, speakerOf: speakerOf, registerSpeaker: registerSpeaker, POSES: POSES, PARTS: PARTS };
});
