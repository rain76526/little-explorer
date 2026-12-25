/* Reward settlement (REW-01). Pure: returns a new state, never mutates the input.

   Rules (V0.2 phase 1, levels):
   - A round starts at 3 stars and loses one per wrong answer: 0 wrong = 3, 1 = 2, 2 = 1.
     The third wrong answer fails the round (no reward, no record, nothing changes).
   - Every level keeps its best star count and the coins it has already paid. A win with more
     stars than the best raises the best and pays only the difference: a level pays 1 coin at
     1 star, 3 in total at 2 stars and 5 in total at 3 stars, never more than 5 whatever is replayed.
     A win that does not beat the best pays nothing.
   - Every valid win adds its stars to the `stars` history total (never spent) and one record.
   - A task gets one certificate (no star count) the moment all four of its levels have 3 stars,
     once. Settling a level checks all four levels of its task in the same step.
   - A task's gem (gems.js) is given in the same step, the moment all four of its levels have been won at least once; never twice.
   - The same instanceId never settles twice. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { tasks: require('./tasks.js'), save: require('./save.js'), gems: require('./gems.js') }
    : root.LE;
  var api = factory(deps.tasks, deps.save, deps.gems);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.rewards = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, saveRules, gems) {
  'use strict';

  var MAX_WRONG = 3; // the third wrong answer fails the round

  // Stars of a round that was won: 3 - wrongCount. 0 means the round failed (3 or more wrong).
  // Returns null for input that is not a non-negative integer.
  function roundStars(wrongCount) {
    if (!saveRules.isNonNegInt(wrongCount)) return null;
    return wrongCount >= MAX_WRONG ? 0 : 3 - wrongCount;
  }

  function reject(state, reason) {
    return { state: state, settled: false, coinsGiven: 0, starsGained: 0, level: null, certificate: null, gem: null, chapterDone: null, reason: reason };
  }

  // Never mutates its inputs and touches no storage; the caller decides whether the returned
  // state may be saved. A rejected settlement returns the same state object and a reason:
  // 'bad-input' | 'bad-state' | 'unknown-level' | 'failed' | 'duplicate'.
  // Success: { state, settled:true, coinsGiven, starsGained,
  //            level:{levelId, bestStars, previousBest, improved, coinsEarned},
  //            certificate:{taskId, change:'new'} | null, gem:{id, change:'new'} | null, reason:null }
  // `instance` must be a level instance: { instanceId, levelId, taskId, area, params }.
  function settleLevelWin(state, instance, wrongCount, nowIso) {
    if (!saveRules.isNonNegInt(wrongCount) || typeof nowIso !== 'string') return reject(state, 'bad-input');
    if (!saveRules.validateV8(state)) return reject(state, 'bad-state');
    var lv = instance && typeof instance === 'object' ? tasks.getLevel(instance.levelId) : null;
    if (!lv || lv.taskId !== instance.taskId || lv.area !== instance.area || !tasks.isInstanceIdOf(instance.instanceId, lv.id)) {
      return reject(state, 'unknown-level');
    }
    if (wrongCount >= MAX_WRONG) return reject(state, 'failed');
    if (state.records.some(function (r) { return r.instanceId === instance.instanceId; })) {
      return reject(state, 'duplicate');
    }

    var stars = roundStars(wrongCount);
    var prev = state.levels[lv.id] || { bestStars: 0, coinsEarned: 0 };
    var best = Math.max(prev.bestStars, stars);
    var coinsGiven = Math.max(0, saveRules.COINS_BY_STARS[best] - prev.coinsEarned);

    var levels = Object.assign({}, state.levels);
    for (var k in levels) levels[k] = Object.assign({}, levels[k]);
    levels[lv.id] = { bestStars: best, coinsEarned: prev.coinsEarned + coinsGiven };

    var certificates = state.certificates.map(function (c) { return Object.assign({}, c); });
    var certificate = null;
    var has = certificates.some(function (c) { return c.taskId === lv.taskId; });
    var complete = tasks.levelIdsOf(lv.taskId).every(function (id) { return levels[id] && levels[id].bestStars === 3; });
    if (complete && !has) {
      certificates.push({ taskId: lv.taskId, date: nowIso });
      certificate = { taskId: lv.taskId, change: 'new' };
    }

    var next = Object.assign({}, state, {
        coins: state.coins + coinsGiven,
        stars: state.stars + stars,
        records: state.records.concat([{
          area: lv.area, taskId: lv.taskId, levelId: lv.id, instanceId: instance.instanceId,
          attempts: wrongCount + 1, date: nowIso
        }]),
        levels: levels,
        certificates: certificates,
        furniture: state.furniture.slice(),
        placements: Object.assign({}, state.placements),
        hero: { gender: state.hero.gender, outfits: state.hero.outfits.slice(), worn: state.hero.worn },
        gems: Object.assign({}, state.gems),
        tree: { restoredOn: state.tree.restoredOn },
        story: { prologueSeen: state.story.prologueSeen, chapters: Object.keys(state.story.chapters).reduce(function (o, k) { o[k] = Object.assign({}, state.story.chapters[k]); return o; }, {}) }
    });
    var award = gems.afterLevelWin(next, lv.id, nowIso);

    return {
      state: award.state,
      settled: true,
      coinsGiven: coinsGiven,
      starsGained: stars,
      level: { levelId: lv.id, bestStars: best, previousBest: prev.bestStars, improved: best > prev.bestStars, coinsEarned: prev.coinsEarned + coinsGiven },
      certificate: certificate,
      gem: award.gem,
      chapterDone: gems.chapterFinishedBy(state, award.state, lv.id), // { chapterId, gemId, gemNew } | null: this win finished a chapter (its gem is given now, or the child already held it)
      reason: null
    };
  }

  return { MAX_WRONG: MAX_WRONG, roundStars: roundStars, settleLevelWin: settleLevelWin };
});
