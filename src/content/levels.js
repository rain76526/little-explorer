/* All level content, collected: math.count.fruit (levels-fruit.js), logic.pattern.abab (levels-logic.js) and the
   three story tasks (levels-story.js), four levels each. Content only: ids, candidates, slots, the answer
   and the voice ids; no rules (src/game/round.js) and no save knowledge (src/domain). A level id must be a valid
   <taskId>.L1..L4 id (src/domain/tasks.js); what a level contains may change, its id may not.
   Classic script: window.LE.levels and require() in node. */
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  // The chapters of the main story each bring their own level file (levels-ch02.js ... levels-finale.js, window.LE.levelsCh02 ...
  // levelsFinale, same { LEVELS } shape). A file that is not there yet (the chapter is not made) is simply not loaded.
  var CHAPTER_FILES = ['ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'ch06sea', 'finale'];
  function chapterLevels() {
    return CHAPTER_FILES.map(function (k) {
      if (!isNode) return root.LE['levels' + k.charAt(0).toUpperCase() + k.slice(1)] || null;
      try { return require('./levels-' + k + '.js'); } catch (e) { if (e && e.code === 'MODULE_NOT_FOUND' && String(e.message).indexOf('levels-' + k + '.js') !== -1) return null; throw e; }
    }).filter(Boolean);
  }
  var deps = isNode ? { logic: require('./levels-logic.js'), fruit: require('./levels-fruit.js'), story: require('./levels-story.js') } : { logic: root.LE.levelsLogic, fruit: root.LE.levelsFruit, story: root.LE.levelsStory };
  var api = factory(deps.logic, deps.fruit, deps.story, chapterLevels());
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levels = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (logic, fruit, story, chapters) {
  'use strict';

  var LEVELS = {};
  function add(level) { LEVELS[level.levelId] = Object.freeze(level); }

  fruit.LEVELS.forEach(add);
  story.LEVELS.forEach(add);
  logic.LEVELS.forEach(add);
  chapters.forEach(function (c) { c.LEVELS.forEach(add); });

  function get(levelId) { return typeof levelId === 'string' && Object.prototype.hasOwnProperty.call(LEVELS, levelId) ? LEVELS[levelId] : null; }
  function has(levelId) { return get(levelId) !== null; }
  function ids() { return Object.keys(LEVELS); }

  return { get: get, has: has, ids: ids };
});
