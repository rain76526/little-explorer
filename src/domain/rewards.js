/* Reward settlement (REW-01). Pure: returns a new state, never mutates the input.
   Once-per-task-instance protection is still done by the UI (`finished` flag);
   moving it into the domain needs TaskInstance ids (V0.2 step 2). */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { tasks: require('./tasks.js'), save: require('./save.js') }
    : root.LE;
  var api = factory(deps.tasks, deps.save);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.rewards = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, saveRules) {
  'use strict';

  var REWARD = { coins: 5, stars: 1 };

  // wrongCount = wrong submissions before success; the record stores wrongCount + 1.
  function recordSuccess(state, area, wrongCount, nowIso) {
    return Object.assign({}, state, {
      coins: state.coins + REWARD.coins,
      stars: state.stars + REWARD.stars,
      records: state.records.concat([{ area: area, attempts: wrongCount + 1, date: nowIso }])
    });
  }

  function reject(state, reason) {
    return { state: state, settled: false, firstReward: false, reason: reason };
  }

  // Step 2 settlement: pure, one function updates records and firstRewards together.
  // Never mutates its inputs and touches no storage; the caller decides whether the
  // returned state may be saved. A rejected settlement returns the same state object.
  // Reward amounts are still the V0.1 ones for every valid, non-duplicate win (2-4 changes that).
  function settleWin(state, instance, wrongCount, nowIso) {
    if (!saveRules.isNonNegInt(wrongCount)) return reject(state, 'bad-input');
    var def = instance && typeof instance === 'object' ? tasks.getDefinition(instance.taskId) : null;
    if (!def || def.area !== instance.area || !tasks.isInstanceIdOf(instance.instanceId, def.id)) {
      return reject(state, 'unknown-task');
    }
    var records = state.records || [];
    if (records.some(function (r) { return r && r.instanceId === instance.instanceId; })) {
      return reject(state, 'duplicate');
    }
    var firstRewards = state.firstRewards || [];
    var first = firstRewards.indexOf(def.id) === -1;
    return {
      state: Object.assign({}, state, {
        coins: state.coins + def.reward.coins,
        stars: state.stars + def.reward.stars,
        records: records.concat([{
          area: def.area, taskId: def.id, instanceId: instance.instanceId,
          attempts: wrongCount + 1, date: nowIso
        }]),
        firstRewards: first ? firstRewards.concat([def.id]) : firstRewards.slice()
      }),
      settled: true,
      firstReward: first,
      reason: null
    };
  }

  return { REWARD: REWARD, recordSuccess: recordSuccess, settleWin: settleWin };
});
