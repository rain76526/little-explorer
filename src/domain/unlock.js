/* Level unlocking. Pure and derived: nothing is stored. A task's levels are played in a line: level 1 is always
   open, level n is open once level n-1 has been won at least once (best stars >= 1). Won levels stay open, so a
   level can always be replayed. Classic script: window.LE.unlock and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { tasks: require('./tasks.js') } : root.LE;
  var api = factory(deps.tasks);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.unlock = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks) {
  'use strict';

  function bestOf(levels, levelId) {
    var e = levels && Object.prototype.hasOwnProperty.call(levels, levelId) ? levels[levelId] : null;
    return e && Number.isInteger(e.bestStars) ? e.bestStars : 0;
  }

  // levels: the save's `levels` map. Unknown level ids are never open.
  function isUnlocked(levels, levelId) {
    var L = tasks.getLevel(levelId);
    if (!L) return false;
    if (L.order === 1) return true;
    return bestOf(levels, tasks.levelIdOf(L.taskId, L.order - 1)) >= 1;
  }

  // The four levels of a task in order, each with what the save knows about it.
  function taskProgress(levels, taskId) {
    return tasks.levelIdsOf(taskId).map(function (id, i) {
      var e = levels && Object.prototype.hasOwnProperty.call(levels, id) ? levels[id] : null;
      return { levelId: id, order: i + 1, bestStars: bestOf(levels, id), coinsEarned: e && Number.isInteger(e.coinsEarned) ? e.coinsEarned : 0, unlocked: isUnlocked(levels, id) };
    });
  }

  return { isUnlocked: isUnlocked, taskProgress: taskProgress };
});
