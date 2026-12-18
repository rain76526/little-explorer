/* Save migration v1 -> v2 (V0.2 step 2-3, option M3). Pure: no storage, no clock, no mutation.
   M3: an area that has exactly one task (math, logic) and was played gets that task marked as
   "first reward claimed". The story area has three tasks and old records cannot tell which was
   played, so nothing is guessed there. Coins, stars and furniture are copied as they are. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { tasks: require('./tasks.js'), save: require('./save.js') }
    : root.LE;
  var api = factory(deps.tasks, deps.save);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.migrate = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, saveRules) {
  'use strict';

  function fail() { return { ok: false, state: null, reason: 'unmigratable' }; }

  // v1Raw: the exact stored text of the v1 save (fingerprinted so a later change can be noticed).
  // Returns { ok, state, reason }. A v2 object passes through unchanged.
  function migrateV1toV2(v1, v1Raw, nowIso) {
    if (v1 && typeof v1 === 'object' && v1.schemaVersion === 2) {
      return saveRules.classify(v1) === 'v2' ? { ok: true, state: v1, reason: null } : fail();
    }
    if (!saveRules.validateV1(v1)) return fail();

    // validateV1 is looser than v2: it accepts a record with no date or an area outside the three.
    // Anything the old validator accepted must still migrate, so a missing date becomes '' and a
    // row whose area is not playable is left out of v2 (the untouched v1 copy still has it).
    var records = v1.records
      .filter(function (r) { return tasks.AREAS.indexOf(r.area) !== -1; })
      .map(function (r) { return { area: r.area, attempts: r.attempts, date: typeof r.date === 'string' ? r.date : '' }; });
    var firstRewards = [];
    tasks.AREAS.forEach(function (area) {
      var defs = tasks.byArea(area);
      if (defs.length === 1 && records.some(function (r) { return r.area === area; })) firstRewards.push(defs[0].id);
    });

    var out = {
      schemaVersion: 2,
      coins: v1.coins,
      stars: v1.stars,
      records: records,
      furniture: v1.furniture.slice(),
      firstRewards: firstRewards,
      migration: { v1Fingerprint: saveRules.fingerprint(v1Raw), at: nowIso }
    };
    return saveRules.validateV2(out) ? { ok: true, state: out, reason: null } : fail();
  }

  return { migrateV1toV2: migrateV1toV2 };
});
