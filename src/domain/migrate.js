/* Save migration v1 -> v2 (V0.2 step 2-3, option M3). Pure: no storage, no clock, no mutation.
   M3: an area that has exactly one task (math, logic) and was played gets that task marked as
   "first reward claimed". The story area has three tasks and old records cannot tell which was
   played, so nothing is guessed there. Coins, stars and furniture are copied as they are. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { tasks: require('./tasks.js'), save: require('./save.js'), gems: require('./gems.js') }
    : root.LE;
  var api = factory(deps.tasks, deps.save, deps.gems);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.migrate = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, saveRules, gems) {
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
      .filter(function (r) { return tasks.LEGACY_AREAS.indexOf(r.area) !== -1; })
      .map(function (r) { return { area: r.area, attempts: r.attempts, date: typeof r.date === 'string' ? r.date : '' }; });
    var firstRewards = [];
    tasks.LEGACY_AREAS.forEach(function (area) {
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

  // ---- v2 -> v3 (step 2-4) ----
  // Pure: never mutates its input, shares no arrays or objects with it, and gives the same result
  // for the same input. A valid v3 object passes through unchanged. v2Raw is the exact stored text
  // of the v2 save (fingerprinted so a later change can be noticed); pass null when `v2` is only an
  // in-memory step of the v1 chain. certificates start empty: old saves do not know their stars.
  function migrateV2toV3(v2, v2Raw, nowIso) {
    if (v2 && typeof v2 === 'object' && v2.schemaVersion === 3) {
      return saveRules.classify(v2) === 'v3' ? { ok: true, state: v2, reason: null } : fail();
    }
    if (saveRules.classify(v2) !== 'v2') return fail();
    var f1 = v2.migration ? v2.migration.v1Fingerprint : null;
    var f2 = typeof v2Raw === 'string' ? saveRules.fingerprint(v2Raw) : null;
    var out = {
      schemaVersion: 3,
      coins: v2.coins,
      stars: v2.stars,
      records: v2.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v2.furniture.slice(),
      firstRewards: v2.firstRewards.slice(),
      certificates: [],
      migration: (f1 === null && f2 === null) ? null : { v1Fingerprint: f1, v2Fingerprint: f2, at: nowIso }
    };
    return saveRules.validateV3(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v1 -> v3 in one go: the v1 chain (M3) and then v2 -> v3. The v1 fingerprint is kept.
  function migrateV1toV3(v1, v1Raw, nowIso) {
    var a = migrateV1toV2(v1, v1Raw, nowIso);
    if (!a.ok) return a;
    return migrateV2toV3(a.state, null, nowIso);
  }

  // ---- v3 -> v4 (V0.2 phase 1: levels) ----
  // Same promises as v2 -> v3 (pure, no shared objects, same input same output; a valid v4 passes
  // through). Coins, the star history, furniture and records are carried over unchanged.
  // Level progress starts empty: nothing is worked out backwards from old records, and no
  // certificate is created (the old per-task certificates and first-reward marks belong to the
  // old rules; they stay in the untouched explorer-v3 key). v3Raw is the exact stored text of the
  // v3 save (fingerprinted so a later change can be noticed); null when `v3` is only an
  // in-memory step of an older chain.
  function migrateV3toV4(v3, v3Raw, nowIso) {
    if (v3 && typeof v3 === 'object' && v3.schemaVersion === 4) {
      return saveRules.classify(v3) === 'v4' ? { ok: true, state: v3, reason: null } : fail();
    }
    if (saveRules.classify(v3) !== 'v3') return fail();
    var m = v3.migration;
    var f1 = m ? m.v1Fingerprint : null;
    var f2 = m ? m.v2Fingerprint : null;
    var f3 = typeof v3Raw === 'string' ? saveRules.fingerprint(v3Raw) : null;
    var out = {
      schemaVersion: 4,
      coins: v3.coins,
      stars: v3.stars,
      records: v3.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v3.furniture.slice(),
      levels: {},
      certificates: [],
      placements: {},
      migration: (f1 === null && f2 === null && f3 === null) ? null : { v1Fingerprint: f1, v2Fingerprint: f2, v3Fingerprint: f3, at: nowIso }
    };
    return saveRules.validateV4(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v2 -> v4 and v1 -> v4 in one go. The fingerprint of the stored text they start from is kept.
  function migrateV2toV4(v2, v2Raw, nowIso) {
    var a = migrateV2toV3(v2, v2Raw, nowIso);
    if (!a.ok) return a;
    return migrateV3toV4(a.state, null, nowIso);
  }

  function migrateV1toV4(v1, v1Raw, nowIso) {
    var a = migrateV1toV3(v1, v1Raw, nowIso);
    if (!a.ok) return a;
    return migrateV3toV4(a.state, null, nowIso);
  }

  // ---- v4 -> v5 (outfits) ----
  // Same promises as before (pure, no shared objects, same input same output; a valid v5 passes through).
  // Everything is carried over as it is; the hero starts empty (no gender chosen, nothing bought, plain explorer).
  // v4Raw is the exact stored text of the v4 save (fingerprinted so a later change can be noticed); null when
  // `v4` is only an in-memory step of an older chain. The migration note keeps the older fingerprints.
  function migrateV4toV5(v4, v4Raw, nowIso) {
    if (v4 && typeof v4 === 'object' && v4.schemaVersion === 5) {
      return saveRules.classify(v4) === 'v5' ? { ok: true, state: v4, reason: null } : fail();
    }
    if (saveRules.classify(v4) !== 'v4') return fail();
    var m = v4.migration;
    var f1 = m ? m.v1Fingerprint : null;
    var f2 = m ? m.v2Fingerprint : null;
    var f3 = m ? m.v3Fingerprint : null;
    var f4 = typeof v4Raw === 'string' ? saveRules.fingerprint(v4Raw) : null;
    var out = {
      schemaVersion: 5,
      coins: v4.coins,
      stars: v4.stars,
      records: v4.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v4.furniture.slice(),
      levels: {},
      certificates: v4.certificates.map(function (c) { return Object.assign({}, c); }),
      placements: Object.assign({}, v4.placements),
      hero: saveRules.freshHero(),
      migration: (f1 === null && f2 === null && f3 === null && f4 === null) ? null
        : { v1Fingerprint: f1, v2Fingerprint: f2, v3Fingerprint: f3, v4Fingerprint: f4, at: nowIso }
    };
    Object.keys(v4.levels).forEach(function (k) { out.levels[k] = Object.assign({}, v4.levels[k]); });
    return saveRules.validateV5(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v3, v2 and v1 -> v5 in one go. The fingerprint of the stored text they start from is kept.
  function migrateV3toV5(v3, v3Raw, nowIso) {
    var a = migrateV3toV4(v3, v3Raw, nowIso);
    if (!a.ok) return a;
    return migrateV4toV5(a.state, null, nowIso);
  }

  function migrateV2toV5(v2, v2Raw, nowIso) {
    var a = migrateV2toV4(v2, v2Raw, nowIso);
    if (!a.ok) return a;
    return migrateV4toV5(a.state, null, nowIso);
  }

  function migrateV1toV5(v1, v1Raw, nowIso) {
    var a = migrateV1toV4(v1, v1Raw, nowIso);
    if (!a.ok) return a;
    return migrateV4toV5(a.state, null, nowIso);
  }

  // ---- v5 -> v6 (wisdom gems) ----
  // Same promises as before (pure, no shared objects, same input same output; a valid v6 passes through). Everything is
  // carried over as it is. The gems the player has already earned are given now (gems.js rules: a task's four levels
  // all won; the five floor places furnished), dated with the last record of that task (or `nowIso` when there is none, and for
  // the home), so nobody has to replay anything. The tree starts not restored (it needs the finale). v5Raw is the exact
  // stored text of the v5 save (fingerprinted); null when `v5` is only an in-memory step of an older chain.
  function migrateV5toV6(v5, v5Raw, nowIso) {
    if (v5 && typeof v5 === 'object' && v5.schemaVersion === 6) {
      return saveRules.classify(v5) === 'v6' ? { ok: true, state: v5, reason: null } : fail();
    }
    if (saveRules.classify(v5) !== 'v5' || typeof nowIso !== 'string') return fail();
    var m = v5.migration;
    var f1 = m ? m.v1Fingerprint : null, f2 = m ? m.v2Fingerprint : null, f3 = m ? m.v3Fingerprint : null, f4 = m ? m.v4Fingerprint : null;
    var f5 = typeof v5Raw === 'string' ? saveRules.fingerprint(v5Raw) : null;
    var out = {
      schemaVersion: 6,
      coins: v5.coins,
      stars: v5.stars,
      records: v5.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v5.furniture.slice(),
      levels: {},
      certificates: v5.certificates.map(function (c) { return Object.assign({}, c); }),
      placements: Object.assign({}, v5.placements),
      hero: { gender: v5.hero.gender, outfits: v5.hero.outfits.slice(), worn: v5.hero.worn },
      gems: {},
      tree: { restoredOn: null },
      migration: (f1 === null && f2 === null && f3 === null && f4 === null && f5 === null) ? null
        : { v1Fingerprint: f1, v2Fingerprint: f2, v3Fingerprint: f3, v4Fingerprint: f4, v5Fingerprint: f5, at: nowIso }
    };
    Object.keys(v5.levels).forEach(function (k) { out.levels[k] = Object.assign({}, v5.levels[k]); });
    Object.keys(gems.TASK_GEM).forEach(function (taskId) {
      if (!gems.taskCleared(out, taskId)) return;
      var dates = out.records.filter(function (r) { return r.taskId === taskId && typeof r.date === 'string' && r.date !== ''; }).map(function (r) { return r.date; }).sort();
      out.gems[gems.TASK_GEM[taskId]] = { date: dates.length ? dates[dates.length - 1] : nowIso, source: 'task:' + taskId };
    });
    if (gems.homeFurnished(out)) out.gems.creative = { date: nowIso, source: gems.HOME_SOURCE };
    return saveRules.validateV6(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v4, v3, v2 and v1 -> v6 in one go. The fingerprint of the stored text they start from is kept.
  function migrateV4toV6(v4, v4Raw, nowIso) {
    var a = migrateV4toV5(v4, v4Raw, nowIso);
    if (!a.ok) return a;
    return migrateV5toV6(a.state, null, nowIso);
  }
  function migrateV3toV6(v3, v3Raw, nowIso) {
    var a = migrateV3toV5(v3, v3Raw, nowIso);
    if (!a.ok) return a;
    return migrateV5toV6(a.state, null, nowIso);
  }
  function migrateV2toV6(v2, v2Raw, nowIso) {
    var a = migrateV2toV5(v2, v2Raw, nowIso);
    if (!a.ok) return a;
    return migrateV5toV6(a.state, null, nowIso);
  }
  function migrateV1toV6(v1, v1Raw, nowIso) {
    var a = migrateV1toV5(v1, v1Raw, nowIso);
    if (!a.ok) return a;
    return migrateV5toV6(a.state, null, nowIso);
  }

  // ---- v6 -> v7 (the story flow) ----
  // Same promises (pure, no shared objects, same input same output; a valid v7 comes back as the very same object).
  // Everything is carried over as it is; only `story` is new. A chapter whose gem the player already holds is marked
  // done at `nowIso` (they saw the old flash, nobody replays a ceremony); the opening has not been seen, for everyone
  // (it can be skipped). `chapterList` is the chapter table (default: gems.chapters()). v6Raw is the exact stored
  // text of the v6 save (fingerprinted); null when `v6` is only an in-memory step of an older chain.
  function migrateV6toV7(v6, v6Raw, nowIso, chapterList) {
    if (v6 && typeof v6 === 'object' && v6.schemaVersion === 7) {
      return saveRules.classify(v6) === 'v7' ? { ok: true, state: v6, reason: null } : fail();
    }
    if (saveRules.classify(v6) !== 'v6' || typeof nowIso !== 'string') return fail();
    var m = v6.migration;
    var f = [m ? m.v1Fingerprint : null, m ? m.v2Fingerprint : null, m ? m.v3Fingerprint : null, m ? m.v4Fingerprint : null, m ? m.v5Fingerprint : null];
    var f6 = typeof v6Raw === 'string' ? saveRules.fingerprint(v6Raw) : null;
    var out = {
      schemaVersion: 7,
      coins: v6.coins,
      stars: v6.stars,
      records: v6.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v6.furniture.slice(),
      levels: {},
      certificates: v6.certificates.map(function (c) { return Object.assign({}, c); }),
      placements: Object.assign({}, v6.placements),
      hero: { gender: v6.hero.gender, outfits: v6.hero.outfits.slice(), worn: v6.hero.worn },
      gems: {},
      tree: { restoredOn: v6.tree.restoredOn },
      story: { prologueSeen: false, chapters: {} },
      migration: (f.every(function (x) { return x === null; }) && f6 === null) ? null
        : { v1Fingerprint: f[0], v2Fingerprint: f[1], v3Fingerprint: f[2], v4Fingerprint: f[3], v5Fingerprint: f[4], v6Fingerprint: f6, at: nowIso }
    };
    Object.keys(v6.levels).forEach(function (k) { out.levels[k] = Object.assign({}, v6.levels[k]); });
    Object.keys(v6.gems).forEach(function (k) { out.gems[k] = Object.assign({}, v6.gems[k]); });
    gems.chapters(chapterList).forEach(function (ch) {
      if (gems.owned(out, ch.gemId)) out.story.chapters[ch.id] = { ceremonyDone: nowIso };
    });
    return saveRules.validateV7(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v5, v4, v3, v2 and v1 -> v7 in one go. The fingerprint of the stored text they start from is kept.
  function migrateV5toV7(v5, v5Raw, nowIso, chapterList) {
    var a = migrateV5toV6(v5, v5Raw, nowIso);
    return a.ok ? migrateV6toV7(a.state, null, nowIso, chapterList) : a;
  }
  function migrateV4toV7(v4, v4Raw, nowIso, chapterList) {
    var a = migrateV4toV6(v4, v4Raw, nowIso);
    return a.ok ? migrateV6toV7(a.state, null, nowIso, chapterList) : a;
  }
  function migrateV3toV7(v3, v3Raw, nowIso, chapterList) {
    var a = migrateV3toV6(v3, v3Raw, nowIso);
    return a.ok ? migrateV6toV7(a.state, null, nowIso, chapterList) : a;
  }
  function migrateV2toV7(v2, v2Raw, nowIso, chapterList) {
    var a = migrateV2toV6(v2, v2Raw, nowIso);
    return a.ok ? migrateV6toV7(a.state, null, nowIso, chapterList) : a;
  }
  function migrateV1toV7(v1, v1Raw, nowIso, chapterList) {
    var a = migrateV1toV6(v1, v1Raw, nowIso);
    return a.ok ? migrateV6toV7(a.state, null, nowIso, chapterList) : a;
  }

  // ---- v7 -> v8 (the mainline chapters) ----
  // Same promises (pure, no shared objects, a valid v8 comes back as the very same object). Nothing a child earned changes:
  // coins, stars, records, levels, certificates, gems, tree, wardrobe, home and the opening flag come over as they are.
  // Only the chapter entries grow the second flag: `mainlineCeremonyDone` starts as null for every chapter. A ceremonyDone that
  // an older migration wrote for a gem that was held before the new chapters existed therefore never counts as "the new
  // chapter's ceremony was seen" (chapter 1 alone looks at ceremonyDone). v7Raw = the exact stored text of the v7 save
  // (fingerprinted); null when `v7` is only an in-memory step of an older chain.
  function migrateV7toV8(v7, v7Raw, nowIso) {
    if (v7 && typeof v7 === 'object' && v7.schemaVersion === 8) {
      return saveRules.classify(v7) === 'v8' ? { ok: true, state: v7, reason: null } : fail();
    }
    if (saveRules.classify(v7) !== 'v7' || typeof nowIso !== 'string') return fail();
    var m = v7.migration;
    var f = [m ? m.v1Fingerprint : null, m ? m.v2Fingerprint : null, m ? m.v3Fingerprint : null, m ? m.v4Fingerprint : null, m ? m.v5Fingerprint : null, m ? m.v6Fingerprint : null];
    var f7 = typeof v7Raw === 'string' ? saveRules.fingerprint(v7Raw) : null;
    var out = {
      schemaVersion: 8,
      coins: v7.coins,
      stars: v7.stars,
      records: v7.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v7.furniture.slice(),
      levels: {},
      certificates: v7.certificates.map(function (c) { return Object.assign({}, c); }),
      placements: Object.assign({}, v7.placements),
      hero: { gender: v7.hero.gender, outfits: v7.hero.outfits.slice(), worn: v7.hero.worn },
      gems: {},
      tree: { restoredOn: v7.tree.restoredOn },
      story: { prologueSeen: v7.story.prologueSeen, chapters: {} },
      migration: (f.every(function (x) { return x === null; }) && f7 === null) ? null
        : { v1Fingerprint: f[0], v2Fingerprint: f[1], v3Fingerprint: f[2], v4Fingerprint: f[3], v5Fingerprint: f[4], v6Fingerprint: f[5], v7Fingerprint: f7, at: nowIso }
    };
    Object.keys(v7.levels).forEach(function (k) { out.levels[k] = Object.assign({}, v7.levels[k]); });
    Object.keys(v7.gems).forEach(function (k) { out.gems[k] = Object.assign({}, v7.gems[k]); });
    Object.keys(v7.story.chapters).forEach(function (id) { out.story.chapters[id] = { ceremonyDone: v7.story.chapters[id].ceremonyDone, mainlineCeremonyDone: null }; });
    return saveRules.validateV8(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v6, v5, v4, v3, v2 and v1 -> v8 in one go. The fingerprint of the stored text they start from is kept.
  function migrateV6toV8(v6, v6Raw, nowIso, chapterList) {
    var a = migrateV6toV7(v6, v6Raw, nowIso, chapterList);
    return a.ok ? migrateV7toV8(a.state, null, nowIso) : a;
  }
  function migrateV5toV8(v5, v5Raw, nowIso, chapterList) {
    var a = migrateV5toV7(v5, v5Raw, nowIso, chapterList);
    return a.ok ? migrateV7toV8(a.state, null, nowIso) : a;
  }
  function migrateV4toV8(v4, v4Raw, nowIso, chapterList) {
    var a = migrateV4toV7(v4, v4Raw, nowIso, chapterList);
    return a.ok ? migrateV7toV8(a.state, null, nowIso) : a;
  }
  function migrateV3toV8(v3, v3Raw, nowIso, chapterList) {
    var a = migrateV3toV7(v3, v3Raw, nowIso, chapterList);
    return a.ok ? migrateV7toV8(a.state, null, nowIso) : a;
  }
  function migrateV2toV8(v2, v2Raw, nowIso, chapterList) {
    var a = migrateV2toV7(v2, v2Raw, nowIso, chapterList);
    return a.ok ? migrateV7toV8(a.state, null, nowIso) : a;
  }
  function migrateV1toV8(v1, v1Raw, nowIso, chapterList) {
    var a = migrateV1toV7(v1, v1Raw, nowIso, chapterList);
    return a.ok ? migrateV7toV8(a.state, null, nowIso) : a;
  }

  // ---- v8 -> v9 (the sea chapter) ----
  // Same promises (pure, no shared objects, a valid v9 comes back as the very same object, the input is not touched). Nothing a child earned changes.
  // Two things are new: `song` starts as null, and the old "home gem" ends. Until v8 a home with all five floor places furnished gave the purple gem
  // (afterHome); from v9 on that gem comes from the sea chapter only. This migration is the one moment that tells "before" from "after": a child
  // whose v8 save shows a furnished home and no creative gem gets it now, once (it was owed), with the source 'home'. Later furnishing gives nothing.
  // The migration runs once per child (the v9 key it writes exists afterwards), and running it again on the same v8 text gives the same gem.
  // v8Raw = the exact stored text of the v8 save (fingerprinted); null when `v8` is only an in-memory step of an older chain.
  function migrateV8toV9(v8, v8Raw, nowIso) {
    if (v8 && typeof v8 === 'object' && v8.schemaVersion === 9) {
      return saveRules.classify(v8) === 'v9' ? { ok: true, state: v8, reason: null } : fail();
    }
    if (saveRules.classify(v8) !== 'v8' || typeof nowIso !== 'string') return fail();
    var m = v8.migration;
    var f = [m ? m.v1Fingerprint : null, m ? m.v2Fingerprint : null, m ? m.v3Fingerprint : null, m ? m.v4Fingerprint : null, m ? m.v5Fingerprint : null, m ? m.v6Fingerprint : null, m ? m.v7Fingerprint : null];
    var f8 = typeof v8Raw === 'string' ? saveRules.fingerprint(v8Raw) : null;
    var out = {
      schemaVersion: 9,
      coins: v8.coins,
      stars: v8.stars,
      records: v8.records.map(function (r) { return Object.assign({}, r); }),
      furniture: v8.furniture.slice(),
      levels: {},
      certificates: v8.certificates.map(function (c) { return Object.assign({}, c); }),
      placements: Object.assign({}, v8.placements),
      hero: { gender: v8.hero.gender, outfits: v8.hero.outfits.slice(), worn: v8.hero.worn },
      gems: {},
      tree: { restoredOn: v8.tree.restoredOn },
      story: { prologueSeen: v8.story.prologueSeen, chapters: {} },
      migration: (f.every(function (x) { return x === null; }) && f8 === null) ? null
        : { v1Fingerprint: f[0], v2Fingerprint: f[1], v3Fingerprint: f[2], v4Fingerprint: f[3], v5Fingerprint: f[4], v6Fingerprint: f[5], v7Fingerprint: f[6], v8Fingerprint: f8, at: nowIso },
      song: null
    };
    Object.keys(v8.levels).forEach(function (k) { out.levels[k] = Object.assign({}, v8.levels[k]); });
    Object.keys(v8.gems).forEach(function (k) { out.gems[k] = Object.assign({}, v8.gems[k]); });
    Object.keys(v8.story.chapters).forEach(function (id) { out.story.chapters[id] = Object.assign({}, v8.story.chapters[id]); });
    if (!Object.prototype.hasOwnProperty.call(out.gems, 'creative') && gems.homeFurnished(out)) out.gems.creative = { date: nowIso, source: gems.HOME_SOURCE };
    return saveRules.validateV9(out) ? { ok: true, state: out, reason: null } : fail();
  }

  // v7, v6, v5, v4, v3, v2 and v1 -> v9 in one go. The fingerprint of the stored text they start from is kept.
  function migrateV7toV9(v7, v7Raw, nowIso) { var a = migrateV7toV8(v7, v7Raw, nowIso); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }
  function migrateV6toV9(v6, v6Raw, nowIso, chapterList) { var a = migrateV6toV8(v6, v6Raw, nowIso, chapterList); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }
  function migrateV5toV9(v5, v5Raw, nowIso, chapterList) { var a = migrateV5toV8(v5, v5Raw, nowIso, chapterList); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }
  function migrateV4toV9(v4, v4Raw, nowIso, chapterList) { var a = migrateV4toV8(v4, v4Raw, nowIso, chapterList); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }
  function migrateV3toV9(v3, v3Raw, nowIso, chapterList) { var a = migrateV3toV8(v3, v3Raw, nowIso, chapterList); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }
  function migrateV2toV9(v2, v2Raw, nowIso, chapterList) { var a = migrateV2toV8(v2, v2Raw, nowIso, chapterList); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }
  function migrateV1toV9(v1, v1Raw, nowIso, chapterList) { var a = migrateV1toV8(v1, v1Raw, nowIso, chapterList); return a.ok ? migrateV8toV9(a.state, null, nowIso) : a; }

  return {
    migrateV8toV9: migrateV8toV9, migrateV7toV9: migrateV7toV9, migrateV6toV9: migrateV6toV9, migrateV5toV9: migrateV5toV9, migrateV4toV9: migrateV4toV9, migrateV3toV9: migrateV3toV9, migrateV2toV9: migrateV2toV9, migrateV1toV9: migrateV1toV9,
    migrateV7toV8: migrateV7toV8, migrateV6toV8: migrateV6toV8, migrateV5toV8: migrateV5toV8, migrateV4toV8: migrateV4toV8, migrateV3toV8: migrateV3toV8, migrateV2toV8: migrateV2toV8, migrateV1toV8: migrateV1toV8,
    migrateV6toV7: migrateV6toV7, migrateV5toV7: migrateV5toV7, migrateV4toV7: migrateV4toV7, migrateV3toV7: migrateV3toV7, migrateV2toV7: migrateV2toV7, migrateV1toV7: migrateV1toV7,
    migrateV5toV6: migrateV5toV6, migrateV4toV6: migrateV4toV6, migrateV3toV6: migrateV3toV6, migrateV2toV6: migrateV2toV6, migrateV1toV6: migrateV1toV6,
    migrateV4toV5: migrateV4toV5, migrateV3toV5: migrateV3toV5, migrateV2toV5: migrateV2toV5, migrateV1toV5: migrateV1toV5,
    migrateV1toV2: migrateV1toV2, migrateV2toV3: migrateV2toV3, migrateV1toV3: migrateV1toV3,
    migrateV3toV4: migrateV3toV4, migrateV2toV4: migrateV2toV4, migrateV1toV4: migrateV1toV4
  };
});
