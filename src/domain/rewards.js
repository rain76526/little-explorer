/* Reward settlement (REW-01). Pure: returns a new state, never mutates the input.

   Rules (V0.2 step 2-4):
   - A round starts at 3 stars and loses one per wrong answer: 0 wrong = 3, 1 = 2, 2 = 1.
     The third wrong answer fails the round (no reward, no record, nothing changes).
   - The first win of a task (by TaskDefinition id) gives its coins, once. Later wins give no coins.
   - Every valid win adds its stars to the `stars` history total (never spent) and one record.
   - A task has one certificate holding its best star count: made on the first win, raised to 3
     only by a later 3-star round, never lowered. Coins and certificate are decided separately:
     coins by firstRewards, the certificate by certificates, so an older save that has the first
     reward but no certificate gets the certificate (and no coins) on its next win.
   - The same instanceId never settles twice. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { tasks: require('./tasks.js'), save: require('./save.js') }
    : root.LE;
  var api = factory(deps.tasks, deps.save);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.rewards = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, saveRules) {
  'use strict';

  var MAX_WRONG = 3; // the third wrong answer fails the round

  // Stars of a round that was won: 3 - wrongCount. 0 means the round failed (3 or more wrong).
  // Returns null for input that is not a non-negative integer.
  function roundStars(wrongCount) {
    if (!saveRules.isNonNegInt(wrongCount)) return null;
    return wrongCount >= MAX_WRONG ? 0 : 3 - wrongCount;
  }

  function reject(state, reason) {
    return { state: state, settled: false, firstReward: false, coinsGiven: 0, starsGained: 0, certificate: null, reason: reason };
  }

  // Never mutates its inputs and touches no storage; the caller decides whether the returned
  // state may be saved. A rejected settlement returns the same state object and a reason:
  // 'bad-input' | 'bad-state' | 'unknown-task' | 'failed' | 'duplicate'.
  // Success: { state, settled:true, firstReward, coinsGiven, starsGained,
  //            certificate:{taskId, stars, change:'new'|'upgraded'|null}, reason:null }
  // (firstReward = the coins of this task were given now.)
  function settleWin(state, instance, wrongCount, nowIso) {
    if (!saveRules.isNonNegInt(wrongCount) || typeof nowIso !== 'string') return reject(state, 'bad-input');
    if (!saveRules.validateV3(state)) return reject(state, 'bad-state');
    var def = instance && typeof instance === 'object' ? tasks.getDefinition(instance.taskId) : null;
    if (!def || def.area !== instance.area || !tasks.isInstanceIdOf(instance.instanceId, def.id)) {
      return reject(state, 'unknown-task');
    }
    if (wrongCount >= MAX_WRONG) return reject(state, 'failed');
    if (state.records.some(function (r) { return r.instanceId === instance.instanceId; })) {
      return reject(state, 'duplicate');
    }

    var stars = roundStars(wrongCount);
    var first = state.firstRewards.indexOf(def.id) === -1;
    var coinsGiven = first ? def.reward.coins : 0;

    var existing = null;
    state.certificates.forEach(function (c) { if (c.taskId === def.id) existing = c; });
    var certificates, certificate;
    if (!existing) {
      certificates = state.certificates.concat([{ taskId: def.id, stars: stars, date: nowIso }]);
      certificate = { taskId: def.id, stars: stars, change: 'new' };
    } else if (stars === 3 && existing.stars < 3) {
      certificates = state.certificates.map(function (c) { return c === existing ? { taskId: c.taskId, stars: 3, date: c.date } : c; });
      certificate = { taskId: def.id, stars: 3, change: 'upgraded' };
    } else {
      certificates = state.certificates.slice();
      certificate = { taskId: def.id, stars: existing.stars, change: null };
    }

    return {
      state: Object.assign({}, state, {
        coins: state.coins + coinsGiven,
        stars: state.stars + stars,
        records: state.records.concat([{
          area: def.area, taskId: def.id, instanceId: instance.instanceId,
          attempts: wrongCount + 1, date: nowIso
        }]),
        firstRewards: first ? state.firstRewards.concat([def.id]) : state.firstRewards.slice(),
        certificates: certificates
      }),
      settled: true,
      firstReward: first,
      coinsGiven: coinsGiven,
      starsGained: stars,
      certificate: certificate,
      reason: null
    };
  }

  return { MAX_WRONG: MAX_WRONG, roundStars: roundStars, settleWin: settleWin };
});
