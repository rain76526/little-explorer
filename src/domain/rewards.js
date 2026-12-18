/* Reward settlement (REW-01). Pure: returns a new state, never mutates the input.
   Once-per-task-instance protection is still done by the UI (`finished` flag);
   moving it into the domain needs TaskInstance ids (V0.2 step 2). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.rewards = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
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

  return { REWARD: REWARD, recordSuccess: recordSuccess };
});
