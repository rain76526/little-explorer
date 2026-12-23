/* The six wisdom gems and the wisdom tree (GDD-08). Pure: every function returns a new state and never mutates its input.

   A gem is earned once, ever:
   - five gems belong to a task: math <- math.count.fruit, cognition <- logic.pattern.abab, language <- story.sequence.wash-hands,
     social <- story.social.help-friend, nature <- story.cause-effect.grow-plant. The gem comes the moment all four levels of that
     task have been won at least once (any star count: the gems follow "finish", the certificate follows "perfect").
   - creative belongs to the home: it comes the moment all five floor places (rug, table, chair, lamp, plant) have a piece standing.
     Taking pieces away later never takes the gem back.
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
    var ok = task ? taskCleared(state, task) : homeFurnished(state);
    if (!ok) return { state: state, gem: null };
    return { state: give(state, gemId, sourceOfGem(gemId), nowIso), gem: { id: gemId, change: 'new' } };
  }
  // after a win of a level of `taskId`
  function afterWin(state, taskId, nowIso) {
    var g = gemOfTask(taskId);
    return g ? check(state, g, nowIso) : { state: state, gem: null };
  }
  // after anything that changed the home
  function afterHome(state, nowIso) { return check(state, 'creative', nowIso); }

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
    isGemId: isGemId, gemOfTask: gemOfTask, taskOfGem: taskOfGem, sourceOfGem: sourceOfGem, owned: owned,
    taskCleared: taskCleared, homeFurnished: homeFurnished, check: check, afterWin: afterWin, afterHome: afterHome,
    count: count, complete: complete, view: view, restored: restored, restoreTree: restoreTree, treeStage: treeStage
  };
});
