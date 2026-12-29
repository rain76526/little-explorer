/* Task definitions (V0.2 step 2-1). Pure data + lookups, no browser APIs.
   Ids are stable forever: text, pictures and numbers of a task may change, its id may not.
   Classic script: works via <script src> (window.LE.tasks) and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.tasks = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // The three areas of the first version, then one area per place of the main story (chapters 2-6 and the finale).
  // tasks.byArea('story') is still only the three old story tasks: a new chapter lives in its own area.
  var LEGACY_AREAS = Object.freeze(['math', 'logic', 'story']);
  var AREAS = Object.freeze(LEGACY_AREAS.concat(['forest', 'storyhouse', 'garden', 'farm', 'home', 'sea', 'cloudhouse']));

  function def(id, area, title) {
    return Object.freeze({ id: id, area: area, title: title });
  }

  // The five tasks of the first version: their ids, levels, stars, coins, certificates and gems stay as they are, forever.
  var LEGACY_DEFINITIONS = Object.freeze([
    def('math.count.fruit', 'math', '兔子的水果商店'),
    def('logic.pattern.abab', 'logic', '狐狸的智慧森林'),
    def('story.sequence.wash-hands', 'story', '小熊故事屋：洗手順序'),
    def('story.social.help-friend', 'story', '小熊故事屋：幫助朋友'),
    def('story.cause-effect.grow-plant', 'story', '小熊故事屋：植物長大')
  ]);
  // The main story after chapter 1: one task of four levels per chapter (24 level ids). Registering an id here does not make it
  // playable: a level exists once its content file is loaded (src/content/levels.js), a chapter once it is registered (stories.js).
  var MAINLINE_DEFINITIONS = Object.freeze([
    def('story.forest.return-home', 'forest', '第二章：森林'),
    def('story.storyhouse.complete-stories', 'storyhouse', '第三章：故事屋'),
    def('story.garden.help-friends', 'garden', '第四章：花園'),
    def('story.farm.care-life', 'farm', '第五章：農場'),
    def('home.make-together', 'home', '第六章：我的家'),   // the old chapter 6 (kept for ever: its levels, stars and gem stay in every save); the sea chapter replaces it in the story
    def('sea.concert', 'sea', '第六章：海邊音樂會'),
    def('cloudhouse.restore-star', 'cloudhouse', '終章：雲屋')
  ]);
  var DEFINITIONS = Object.freeze(LEGACY_DEFINITIONS.concat(MAINLINE_DEFINITIONS));

  var byId = Object.create(null);
  DEFINITIONS.forEach(function (d) { byId[d.id] = d; });

  function getDefinition(id) {
    return typeof id === 'string' && byId[id] ? byId[id] : null;
  }

  function isKnownTaskId(id) { return getDefinition(id) !== null; }

  function byArea(area) {
    return DEFINITIONS.filter(function (d) { return d.area === area; });
  }

  // ---- levels (V0.2 phase 1) ----
  // Every task has four levels. A level id is fixed forever: `<taskId>.L1` .. `<taskId>.L4`.
  // Which level ids exist follows from the task table alone; what a level contains (questions,
  // pictures, rules) lives in src/content and may change without touching ids or the save.
  var LEVELS_PER_TASK = 4;
  var LEVEL_RE = /^(.+)\.L([1-4])$/;

  function levelIdOf(taskId, order) {
    return isKnownTaskId(taskId) && Number.isInteger(order) && order >= 1 && order <= LEVELS_PER_TASK
      ? taskId + '.L' + order : null;
  }

  var levelCache = Object.create(null);
  function getLevel(levelId) {
    if (typeof levelId !== 'string') return null;
    if (levelCache[levelId]) return levelCache[levelId];
    var m = LEVEL_RE.exec(levelId);
    var d = m ? getDefinition(m[1]) : null;
    if (!d) return null;
    levelCache[levelId] = Object.freeze({ id: levelId, taskId: d.id, area: d.area, order: Number(m[2]) });
    return levelCache[levelId];
  }

  function isKnownLevelId(id) { return getLevel(id) !== null; }

  function levelIdsOf(taskId) {
    if (!isKnownTaskId(taskId)) return [];
    var out = [];
    for (var i = 1; i <= LEVELS_PER_TASK; i++) out.push(taskId + '.L' + i);
    return out;
  }

  // ---- instances (step 2-2) ----
  // instanceId = taskId@<time36>-<seq36>-<rand6>. Uniqueness is not left to chance:
  // the per-factory sequence separates ids made in the same millisecond, and the
  // domain (settleWin) additionally refuses an instanceId it has already recorded.
  function rand6(rng) {
    var r = Number(rng());
    if (!(r >= 0 && r < 1)) r = 0;
    var s = Math.floor(r * 2176782336).toString(36); // 36^6
    return ('000000' + s).slice(-6);
  }

  function createInstanceFactory(opts) {
    opts = opts || {};
    var rng = opts.rng || Math.random;
    var now = opts.now || Date.now;
    var seq = 0;
    // `definition` is a task definition or a level ({id, taskId, area, order}); the instance id
    // starts with that id. A level instance also carries its levelId.
    function make(definition, params) {
      var d = definition && (getLevel(definition.id) || getDefinition(definition.id));
      if (!d || d.area !== definition.area) throw new Error('unknown task definition');
      var isLevel = d.taskId !== undefined;
      var t = Number(now());
      if (!(t >= 0)) t = 0;
      seq += 1;
      var inst = {
        instanceId: d.id + '@' + Math.floor(t).toString(36) + '-' + seq.toString(36) + '-' + rand6(rng),
        taskId: isLevel ? d.taskId : d.id,
        area: d.area,
        params: Object.assign({}, params || {})
      };
      if (isLevel) inst.levelId = d.id;
      return inst;
    }
    return { make: make };
  }

  function instanceTaskId(instanceId) {
    if (typeof instanceId !== 'string') return null;
    var i = instanceId.indexOf('@');
    return i > 0 && i < instanceId.length - 1 ? instanceId.slice(0, i) : null;
  }

  function isInstanceIdOf(instanceId, taskId) {
    return typeof taskId === 'string' && instanceTaskId(instanceId) === taskId;
  }

  return {
    AREAS: AREAS,
    LEGACY_AREAS: LEGACY_AREAS,
    DEFINITIONS: DEFINITIONS,
    LEGACY_DEFINITIONS: LEGACY_DEFINITIONS,
    MAINLINE_DEFINITIONS: MAINLINE_DEFINITIONS,
    getDefinition: getDefinition,
    isKnownTaskId: isKnownTaskId,
    byArea: byArea,
    LEVELS_PER_TASK: LEVELS_PER_TASK,
    levelIdOf: levelIdOf,
    getLevel: getLevel,
    isKnownLevelId: isKnownLevelId,
    levelIdsOf: levelIdsOf,
    createInstanceFactory: createInstanceFactory,
    instanceTaskId: instanceTaskId,
    isInstanceIdOf: isInstanceIdOf
  };
});
