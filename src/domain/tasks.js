/* Task definitions (V0.2 step 2-1). Pure data + lookups, no browser APIs.
   Ids are stable forever: text, pictures and numbers of a task may change, its id may not.
   Classic script: works via <script src> (window.LE.tasks) and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.tasks = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var AREAS = Object.freeze(['math', 'logic', 'story']);

  function def(id, area, title) {
    return Object.freeze({ id: id, area: area, title: title, reward: Object.freeze({ coins: 5, stars: 1 }) });
  }

  var DEFINITIONS = Object.freeze([
    def('math.count.fruit', 'math', '兔子的水果商店'),
    def('logic.pattern.abab', 'logic', '狐狸的智慧森林'),
    def('story.sequence.wash-hands', 'story', '小熊故事屋：洗手順序'),
    def('story.social.help-friend', 'story', '小熊故事屋：幫助朋友'),
    def('story.cause-effect.grow-plant', 'story', '小熊故事屋：植物長大')
  ]);

  var byId = Object.create(null);
  DEFINITIONS.forEach(function (d) { byId[d.id] = d; });

  function getDefinition(id) {
    return typeof id === 'string' && byId[id] ? byId[id] : null;
  }

  function isKnownTaskId(id) { return getDefinition(id) !== null; }

  function byArea(area) {
    return DEFINITIONS.filter(function (d) { return d.area === area; });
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
    function make(definition, params) {
      var d = definition && getDefinition(definition.id);
      if (!d || d.area !== definition.area) throw new Error('unknown task definition');
      var t = Number(now());
      if (!(t >= 0)) t = 0;
      seq += 1;
      return {
        instanceId: d.id + '@' + Math.floor(t).toString(36) + '-' + seq.toString(36) + '-' + rand6(rng),
        taskId: d.id,
        area: d.area,
        params: Object.assign({}, params || {})
      };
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
    DEFINITIONS: DEFINITIONS,
    getDefinition: getDefinition,
    isKnownTaskId: isKnownTaskId,
    byArea: byArea,
    createInstanceFactory: createInstanceFactory,
    instanceTaskId: instanceTaskId,
    isInstanceIdOf: isInstanceIdOf
  };
});
