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

  return {
    AREAS: AREAS,
    DEFINITIONS: DEFINITIONS,
    getDefinition: getDefinition,
    isKnownTaskId: isKnownTaskId,
    byArea: byArea
  };
});
