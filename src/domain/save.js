/* Save-data rules: shape, validation. Pure, no browser APIs.
   Classic script: works via <script src> (window.LE.save) and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { tasks: require('./tasks.js'), home: require('./home.js'), gems: require('./gems.js') } : root.LE;
  var api = factory(deps.tasks, deps.home, deps.gems);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.save = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks, home, gems) {
  'use strict';

  var SAVE_KEY = 'explorer-v9'; // current key; explorer-v8, explorer-v7, explorer-v6, explorer-v5, explorer-v4, explorer-v3, explorer-v2 and the v1 key (LEGACY_KEY) are read only, for migration

  function isNonNegInt(n) {
    return Number.isInteger(n) && n >= 0;
  }

  // Same rules as the V0.1 inline validator (okSave); extra fields are allowed.
  // This is the frozen v1 rule set; v2 and future saves are judged by their own functions.
  function validateV1(s) {
    return !!(
      s && typeof s === 'object' &&
      isNonNegInt(s.coins) && isNonNegInt(s.stars) &&
      Array.isArray(s.records) &&
      s.records.every(function (r) {
        return r && typeof r.area === 'string' && isNonNegInt(r.attempts) && r.attempts > 0;
      }) &&
      Array.isArray(s.furniture) &&
      s.furniture.every(function (f) { return typeof f === 'string'; }) &&
      new Set(s.furniture).size === s.furniture.length
    );
  }

  // ---- schema v2 (step 2-3) ----
  var LEGACY_KEY = 'explorer-v1';
  var SAVE_KEY_V2 = 'explorer-v2';
  var V2_FIELDS = ['schemaVersion', 'coins', 'stars', 'furniture', 'records', 'firstRewards', 'migration'];
  var RECORD_FIELDS = ['area', 'taskId', 'instanceId', 'attempts', 'date'];

  // ---- schema v3 (step 2-4) ----
  // v3 adds certificates (one per task, best star count) and changes what `stars` means:
  // a history total that only grows and is never spent. Its key is explorer-v3: the key name
  // is the version, and older keys are only ever read.
  var SAVE_KEY_V3 = 'explorer-v3';
  var V3_FIELDS = V2_FIELDS.concat(['certificates']);
  var CERT_FIELDS = ['taskId', 'stars', 'date'];

  // ---- schema v4 (V0.2 phase 1: levels) ----
  // v4 replaces firstRewards and the per-task certificate (with stars) by per-level progress
  // (`levels`: best stars and coins already paid), a star-less certificate per task (made only
  // when all four of its levels have 3 stars), and `placements` for the home (slot -> furniture).
  // Its key is explorer-v4. Older keys are only ever read.
  var SAVE_KEY_V4 = 'explorer-v4';
  var V4_FIELDS = ['schemaVersion', 'coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'migration'];
  var RECORD_FIELDS_V4 = ['area', 'taskId', 'levelId', 'instanceId', 'attempts', 'date'];
  var CERT_FIELDS_V4 = ['taskId', 'date'];
  var LEVEL_FIELDS = ['bestStars', 'coinsEarned'];
  var COINS_BY_STARS = Object.freeze({ 1: 1, 2: 3, 3: 5 }); // total coins a level has paid at its best star count

  // ---- schema v5 (outfits) ----
  // v5 adds `hero`: which explorer she is (gender null until chosen), the outfits bought, and the one worn
  // (null = the plain explorer of her gender). Ids of outfits are judged by shape only here; which ones
  // exist, whom they fit and whether they have pictures is outfit.js's business, so an id this version
  // does not know (a newer build) is kept as it is. Its key is explorer-v5. Older keys are only ever read.
  var SAVE_KEY_V5 = 'explorer-v5';
  var V5_FIELDS = V4_FIELDS.concat(['hero']);
  var HERO_FIELDS = ['gender', 'outfits', 'worn'];
  var GENDERS = Object.freeze(['girl', 'boy']);

  // ---- schema v6 (wisdom gems) ----
  // v6 adds `gems` (which of the six gems the player has, each with its date and where it came from) and `tree`
  // (when the wisdom tree was restored, or null). What earns a gem lives in gems.js; here only the shape and the sense
  // are judged: a gem id must be one of the six, its source must be its own (a task's levels all won, or the home), and
  // a restored tree needs all six gems. Its key is explorer-v6. Older keys are only ever read.
  var SAVE_KEY_V6 = 'explorer-v6';
  var V6_FIELDS = V5_FIELDS.concat(['gems', 'tree']);
  var GEM_ENTRY_FIELDS = ['date', 'source'];
  var TREE_FIELDS = ['restoredOn'];

  function freshHero() { return { gender: null, outfits: [], worn: null }; }

  function freshSaveV5() {
    return {
      schemaVersion: 5, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {},
      hero: freshHero(), migration: null
    };
  }

  function freshSaveV6() {
    var f = freshSaveV5();
    f.schemaVersion = 6; f.gems = {}; f.tree = { restoredOn: null };
    return f;
  }

  function freshSaveV4() {
    return { schemaVersion: 4, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, migration: null };
  }

  function freshSaveV3() {
    return { schemaVersion: 3, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], certificates: [], migration: null };
  }

  function freshSaveV2() {
    return { schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null };
  }

  function isPlainObject(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  // `areas`: the areas a record may name. v1 to v7 judge by the three first areas (tasks.LEGACY_AREAS), v8 by all of them (tasks.AREAS).
  function validRecordV2(r, areas) {
    if (!isPlainObject(r)) return false;
    if ((areas || tasks.LEGACY_AREAS).indexOf(r.area) === -1) return false;
    if (!isNonNegInt(r.attempts) || r.attempts < 1) return false;
    if (typeof r.date !== 'string') return false;
    var hasTask = r.taskId !== undefined, hasInst = r.instanceId !== undefined;
    if (hasTask !== hasInst) return false; // must come as a pair
    if (hasTask) {
      var def = tasks.getDefinition(r.taskId);
      if (!def || def.area !== r.area) return false;
      if (typeof r.instanceId !== 'string' || !tasks.isInstanceIdOf(r.instanceId, r.taskId)) return false;
    }
    return true;
  }

  // Judges the known fields only; unknown fields are classified separately (see classify).
  function validateCore(s) {
    if (!isNonNegInt(s.coins) || !isNonNegInt(s.stars)) return false;
    if (!Array.isArray(s.furniture) || !s.furniture.every(function (f) { return typeof f === 'string'; })) return false;
    if (new Set(s.furniture).size !== s.furniture.length) return false;
    if (!Array.isArray(s.records) || !s.records.every(function (r) { return validRecordV2(r); })) return false;
    var ids = s.records.filter(function (r) { return r.instanceId !== undefined; }).map(function (r) { return r.instanceId; });
    if (new Set(ids).size !== ids.length) return false;
    if (!Array.isArray(s.firstRewards)) return false;
    if (!s.firstRewards.every(function (t) { return tasks.isKnownTaskId(t); })) return false;
    if (new Set(s.firstRewards).size !== s.firstRewards.length) return false;
    return true;
  }

  function validateV2(s) {
    if (!isPlainObject(s) || s.schemaVersion !== 2 || !validateCore(s)) return false;
    var m = s.migration;
    if (m !== null) {
      if (!isPlainObject(m) || typeof m.v1Fingerprint !== 'string' || m.v1Fingerprint === '' || typeof m.at !== 'string') return false;
    }
    return true;
  }

  function nonEmptyString(x) { return typeof x === 'string' && x !== ''; }

  function validCertificate(c) {
    return isPlainObject(c) && tasks.isKnownTaskId(c.taskId) &&
      Number.isInteger(c.stars) && c.stars >= 1 && c.stars <= 3 && typeof c.date === 'string';
  }

  // v3: the v2 rules, plus certificates and a migration note that names its sources.
  // Invariant: every certificate belongs to a task whose first reward is already claimed.
  function validateV3(s) {
    if (!isPlainObject(s) || s.schemaVersion !== 3 || !validateCore(s)) return false;
    if (!Array.isArray(s.certificates) || !s.certificates.every(validCertificate)) return false;
    var ids = s.certificates.map(function (c) { return c.taskId; });
    if (new Set(ids).size !== ids.length) return false;
    if (!ids.every(function (t) { return s.firstRewards.indexOf(t) !== -1; })) return false;
    var m = s.migration;
    if (m !== null) {
      if (!isPlainObject(m) || typeof m.at !== 'string') return false;
      var f1 = m.v1Fingerprint, f2 = m.v2Fingerprint;
      if (f1 !== null && !nonEmptyString(f1)) return false;
      if (f2 !== null && !nonEmptyString(f2)) return false;
      if (f1 === null && f2 === null) return false;
    }
    return true;
  }

  function validRecordV4(r, areas) {
    if (!isPlainObject(r)) return false;
    if ((areas || tasks.LEGACY_AREAS).indexOf(r.area) === -1) return false;
    if (!isNonNegInt(r.attempts) || r.attempts < 1) return false;
    if (typeof r.date !== 'string') return false;
    if (r.levelId !== undefined) {
      var lv = tasks.getLevel(r.levelId);
      if (!lv || lv.area !== r.area || r.taskId !== lv.taskId) return false;
      return typeof r.instanceId === 'string' && tasks.isInstanceIdOf(r.instanceId, r.levelId);
    }
    return validRecordV2(r, areas); // old records: none of the ids, or a task id with its instance
  }

  function validLevelEntry(e) {
    return isPlainObject(e) && Number.isInteger(e.bestStars) && e.bestStars >= 1 && e.bestStars <= 3 &&
      isNonNegInt(e.coinsEarned) && e.coinsEarned <= COINS_BY_STARS[e.bestStars];
  }

  // Shape, then sense: a piece this version knows must stand in its own position and be owned (see home.js).
  function validPlacements(p, furniture) {
    return isPlainObject(p) && Object.keys(p).every(function (k) { return nonEmptyString(k) && nonEmptyString(p[k]); }) &&
      home.placementsConsistent(p, furniture);
  }

  // v4: the shared core, level progress, certificates that follow from it, placements, and a
  // migration note that names its sources (at least one).
  function validateV4(s) {
    return isPlainObject(s) && s.schemaVersion === 4 && validateV4Body(s, 3);
  }

  // The v4 rules without the version check; `fpCount` migration fingerprints (v4 has 3, v5 has 4).
  function validateV4Body(s, fpCount) {
    if (!isNonNegInt(s.coins) || !isNonNegInt(s.stars)) return false;
    if (!Array.isArray(s.furniture) || !s.furniture.every(function (f) { return typeof f === 'string'; })) return false;
    if (new Set(s.furniture).size !== s.furniture.length) return false;
    if (!Array.isArray(s.records) || !s.records.every(function (r) { return validRecordV4(r, fpCount > 6 ? tasks.AREAS : tasks.LEGACY_AREAS); })) return false;
    var ids = s.records.filter(function (r) { return r.instanceId !== undefined; }).map(function (r) { return r.instanceId; });
    if (new Set(ids).size !== ids.length) return false;
    if (!isPlainObject(s.levels)) return false;
    var lvKeys = Object.keys(s.levels);
    if (!lvKeys.every(function (k) { return tasks.isKnownLevelId(k) && validLevelEntry(s.levels[k]); })) return false;
    if (!Array.isArray(s.certificates)) return false;
    var certIds = [];
    for (var i = 0; i < s.certificates.length; i++) {
      var c = s.certificates[i];
      if (!isPlainObject(c) || !tasks.isKnownTaskId(c.taskId) || typeof c.date !== 'string') return false;
      certIds.push(c.taskId);
      var allThree = tasks.levelIdsOf(c.taskId).every(function (l) { return s.levels[l] && s.levels[l].bestStars === 3; });
      if (!allThree) return false; // a certificate exists only when all four levels have 3 stars
    }
    if (new Set(certIds).size !== certIds.length) return false;
    if (!validPlacements(s.placements, s.furniture)) return false;
    var m = s.migration;
    if (m !== null) {
      if (!isPlainObject(m) || typeof m.at !== 'string') return false;
      var fps = [m.v1Fingerprint, m.v2Fingerprint, m.v3Fingerprint];
      if (fpCount > 3) fps.push(m.v4Fingerprint);
      if (fpCount > 4) fps.push(m.v5Fingerprint);
      if (fpCount > 5) fps.push(m.v6Fingerprint);
      if (fpCount > 6) fps.push(m.v7Fingerprint);
      if (fpCount > 7) fps.push(m.v8Fingerprint);
      if (!fps.every(function (f) { return f === null || nonEmptyString(f); })) return false;
      if (fps.every(function (f) { return f === null; })) return false;
    }
    return true;
  }

  function validHero(h) {
    if (!isPlainObject(h)) return false;
    if (h.gender !== null && GENDERS.indexOf(h.gender) === -1) return false;
    if (!Array.isArray(h.outfits) || !h.outfits.every(nonEmptyString) || new Set(h.outfits).size !== h.outfits.length) return false;
    return h.worn === null || nonEmptyString(h.worn);
  }

  // v5: the v4 rules (four migration fingerprints now) plus the hero.
  function validateV5(s) {
    return isPlainObject(s) && s.schemaVersion === 5 && validHero(s.hero) && validateV4Body(s, 4);
  }

  function validGems(s) {
    if (!isPlainObject(s.gems)) return false;
    return Object.keys(s.gems).every(function (id) {
      var e = s.gems[id];
      if (!gems.isGemId(id) || !isPlainObject(e) || !nonEmptyString(e.date) || !gems.sourceAllowed(id, e.source)) return false;
      var t = gems.taskOfSource(e.source);
      return t === null || gems.taskCleared(s, t); // a gem given for a task or a chapter exists only when all four levels of that task were won
    });
  }
  function validTree(s) {
    if (!isPlainObject(s.tree) || (s.tree.restoredOn !== null && !nonEmptyString(s.tree.restoredOn))) return false;
    return s.tree.restoredOn === null || Object.keys(s.gems).length === gems.GEM_IDS.length;
  }
  // v6: the v5 rules (five migration fingerprints now) plus the gems and the tree.
  function validateV6(s) {
    return isPlainObject(s) && s.schemaVersion === 6 && validHero(s.hero) && validateV4Body(s, 5) && validGems(s) && validTree(s);
  }
  function hasUnknownFieldsV6(s, fields) {
    return hasUnknownFieldsV4(s, fields || V6_FIELDS) || Object.keys(s.hero).some(function (k) { return HERO_FIELDS.indexOf(k) === -1; }) ||
      Object.keys(s.gems).some(function (id) { return Object.keys(s.gems[id]).some(function (k) { return GEM_ENTRY_FIELDS.indexOf(k) === -1; }); }) ||
      Object.keys(s.tree).some(function (k) { return TREE_FIELDS.indexOf(k) === -1; });
  }

  // ---- schema v7 (the story flow) ----
  // v7 adds `story`: whether the opening was seen and, per chapter, when its gem ceremony was done (null = not yet).
  // Only the shape is judged here: a chapter id is `ch` + two digits, whether such a chapter exists is the content's
  // business (stories.js), so a chapter id nobody knows is kept, never a reason to call a save damaged. The current story
  // and the pending ceremony are derived (from `levels` and `gems`), never stored. Its key is explorer-v7. Older keys are only read.
  var SAVE_KEY_V7 = 'explorer-v7';
  var V7_FIELDS = V6_FIELDS.concat(['story']);
  var STORY_FIELDS = ['prologueSeen', 'chapters'];
  var CHAPTER_FIELDS = ['ceremonyDone'];
  var CHAPTER_ID = /^ch\d{2}$/;

  function freshSaveV7() {
    var f = freshSaveV6();
    f.schemaVersion = 7; f.story = { prologueSeen: false, chapters: {} };
    return f;
  }
  function validStory(st) {
    if (!isPlainObject(st) || typeof st.prologueSeen !== 'boolean' || !isPlainObject(st.chapters)) return false;
    return Object.keys(st.chapters).every(function (id) {
      var c = st.chapters[id];
      if (!CHAPTER_ID.test(id) || !isPlainObject(c) || !('ceremonyDone' in c)) return false;
      return c.ceremonyDone === null || (nonEmptyString(c.ceremonyDone) && !isNaN(Date.parse(c.ceremonyDone)));
    });
  }
  // v7: the v6 rules (six migration fingerprints now) plus the story.
  function validateV7(s) {
    return isPlainObject(s) && s.schemaVersion === 7 && validHero(s.hero) && validateV4Body(s, 6) && validGems(s) && validTree(s) && validStory(s.story);
  }
  function hasUnknownFieldsV7(s) {
    return hasUnknownFieldsV6(s, V7_FIELDS) || Object.keys(s.story).some(function (k) { return STORY_FIELDS.indexOf(k) === -1; }) ||
      Object.keys(s.story.chapters).some(function (id) { return Object.keys(s.story.chapters[id]).some(function (k) { return CHAPTER_FIELDS.indexOf(k) === -1; }); });
  }

  // ---- schema v8 (the mainline chapters) ----
  // v8 changes one thing inside `story`: a chapter entry is { ceremonyDone, mainlineCeremonyDone }, each null or a date.
  // `ceremonyDone` keeps its v7 meaning and is the only flag chapter 1 looks at; `mainlineCeremonyDone` is the one chapters 2 and
  // later look at, so a flag a v6 -> v7 migration wrote for a gem that was held before the new chapter existed never counts as
  // "seen". The new tasks and levels (tasks.js), the new gem sources (gems.js) and the new areas are judged where they live;
  // nothing else about a v7 save changes. Its key is explorer-v8; explorer-v7 and older are only read.
  var SAVE_KEY_V8 = 'explorer-v8';
  var V8_FIELDS = V7_FIELDS;
  var CHAPTER_FIELDS_V8 = ['ceremonyDone', 'mainlineCeremonyDone'];
  function freshSaveV8() { var f = freshSaveV7(); f.schemaVersion = 8; return f; }
  function validStamp(x) { return x === null || (nonEmptyString(x) && !isNaN(Date.parse(x))); }
  function validStoryV8(st) {
    if (!isPlainObject(st) || typeof st.prologueSeen !== 'boolean' || !isPlainObject(st.chapters)) return false;
    return Object.keys(st.chapters).every(function (id) {
      var c = st.chapters[id];
      return CHAPTER_ID.test(id) && isPlainObject(c) && 'ceremonyDone' in c && 'mainlineCeremonyDone' in c && validStamp(c.ceremonyDone) && validStamp(c.mainlineCeremonyDone);
    });
  }
  // v8: the v7 rules (seven migration fingerprints now, the story of v8).
  function validateV8(s) {
    return isPlainObject(s) && s.schemaVersion === 8 && validHero(s.hero) && validateV4Body(s, 7) && validGems(s) && validTree(s) && validStoryV8(s.story);
  }
  function hasUnknownFieldsV8(s) {
    return hasUnknownFieldsV6(s, V8_FIELDS) || Object.keys(s.story).some(function (k) { return STORY_FIELDS.indexOf(k) === -1; }) ||
      Object.keys(s.story.chapters).some(function (id) { return Object.keys(s.story.chapters[id]).some(function (k) { return CHAPTER_FIELDS_V8.indexOf(k) === -1; }); });
  }

  // ---- schema v9 (the sea chapter) ----
  // v9 adds one field, `song`: the last song the child made in chapter 6 (6 cells, see src/domain/song.js), or null. It is never judged: whatever
  // is there (missing, null, a wrong shape) the save stays valid, and song.js reads it back as a song or as "none" (the default song). A wrong
  // song must never make a whole save look damaged. Everything else is the v8 rules (eight migration fingerprints now). The "home gem" rule of
  // older versions (five floor places furnished = the purple gem) ends here: from v9 on that gem comes from the sea chapter only; the migration
  // (migrate.js) gives it once to a child who had furnished the home before. Its key is explorer-v9; explorer-v8 and older are only read.
  var SAVE_KEY_V9 = 'explorer-v9';
  var V9_FIELDS = V8_FIELDS.concat(['song']);
  function freshSaveV9() { var f = freshSaveV8(); f.schemaVersion = 9; f.song = null; return f; }
  function validateV9(s) {
    return isPlainObject(s) && s.schemaVersion === 9 && validHero(s.hero) && validateV4Body(s, 8) && validGems(s) && validTree(s) && validStoryV8(s.story);
  }
  function hasUnknownFieldsV9(s) {
    var rest = {};
    Object.keys(s).forEach(function (k) { if (k !== 'song') rest[k] = s[k]; });
    return hasUnknownFieldsV8(rest);
  }

  function hasUnknownFieldsV5(s) {
    return hasUnknownFieldsV4(s, V5_FIELDS) || Object.keys(s.hero).some(function (k) { return HERO_FIELDS.indexOf(k) === -1; });
  }

  function hasUnknownFieldsV4(s, fields) {
    var rec = s.records.some(function (r) { return Object.keys(r).some(function (k) { return RECORD_FIELDS_V4.indexOf(k) === -1; }); });
    var cert = s.certificates.some(function (c) { return Object.keys(c).some(function (k) { return CERT_FIELDS_V4.indexOf(k) === -1; }); });
    var lev = Object.keys(s.levels).some(function (k) { return Object.keys(s.levels[k]).some(function (f) { return LEVEL_FIELDS.indexOf(f) === -1; }); });
    return Object.keys(s).some(function (k) { return (fields || V4_FIELDS).indexOf(k) === -1; }) || rec || cert || lev;
  }

  function hasUnknownFields(s, fields) {
    var recordsUnknown = s.records.some(function (r) { return Object.keys(r).some(function (k) { return RECORD_FIELDS.indexOf(k) === -1; }); });
    var certsUnknown = Array.isArray(s.certificates) && s.certificates.some(function (c) { return Object.keys(c).some(function (k) { return CERT_FIELDS.indexOf(k) === -1; }); });
    return Object.keys(s).some(function (k) { return fields.indexOf(k) === -1; }) || recordsUnknown || certsUnknown;
  }

  // 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v6' | 'future' | 'unsupported' | 'damaged'. Dispatch is by schemaVersion only:
  // absent -> v1 rules; 2 -> v2 rules; 3 -> v3 rules; 4 -> v4 rules; integer > 4 -> future (never
  // judged further); anything else -> damaged. A v2/v3/v4 file with extra fields is 'unsupported',
  // not damaged: it may be newer data and must be kept as it is.
  function classify(parsed) {
    if (!isPlainObject(parsed)) return 'damaged';
    if (!Object.prototype.hasOwnProperty.call(parsed, 'schemaVersion')) return validateV1(parsed) ? 'v1' : 'damaged';
    var v = parsed.schemaVersion;
    if (Number.isInteger(v) && v > 9) return 'future';
    if (v === 9) {
      var known9 = {};
      V9_FIELDS.forEach(function (k) { if (k in parsed) known9[k] = parsed[k]; });
      if (!validateV9(known9)) return 'damaged';
      return hasUnknownFieldsV9(parsed) ? 'unsupported' : 'v9';
    }
    if (v === 8) {
      var known8 = {};
      V8_FIELDS.forEach(function (k) { if (k in parsed) known8[k] = parsed[k]; });
      if (!validateV8(known8)) return 'damaged';
      return hasUnknownFieldsV8(parsed) ? 'unsupported' : 'v8';
    }
    if (v === 7) {
      var known7 = {};
      V7_FIELDS.forEach(function (k) { if (k in parsed) known7[k] = parsed[k]; });
      if (!validateV7(known7)) return 'damaged';
      return hasUnknownFieldsV7(parsed) ? 'unsupported' : 'v7';
    }
    if (v === 6) {
      var known6 = {};
      V6_FIELDS.forEach(function (k) { if (k in parsed) known6[k] = parsed[k]; });
      if (!validateV6(known6)) return 'damaged';
      return hasUnknownFieldsV6(parsed) ? 'unsupported' : 'v6';
    }
    if (v === 5) {
      var known5 = {};
      V5_FIELDS.forEach(function (k) { if (k in parsed) known5[k] = parsed[k]; });
      if (!validateV5(known5)) return 'damaged';
      return hasUnknownFieldsV5(parsed) ? 'unsupported' : 'v5';
    }
    if (v === 4) {
      var known4 = {};
      V4_FIELDS.forEach(function (k) { if (k in parsed) known4[k] = parsed[k]; });
      if (!validateV4(known4)) return 'damaged';
      return hasUnknownFieldsV4(parsed) ? 'unsupported' : 'v4';
    }
    if (v !== 2 && v !== 3) return 'damaged';
    // Check known fields on a copy without unknown keys, so unknown + broken -> damaged.
    var fields = v === 2 ? V2_FIELDS : V3_FIELDS;
    var known = {};
    fields.forEach(function (k) { if (k in parsed) known[k] = parsed[k]; });
    if (!(v === 2 ? validateV2(known) : validateV3(known))) return 'damaged';
    return hasUnknownFields(parsed, fields) ? 'unsupported' : (v === 2 ? 'v2' : 'v3');
  }

  // Not a security hash: FNV-1a over UTF-16 code units + length, to notice that a stored text changed.
  function fingerprint(raw) {
    var h = 0x811c9dc5, str = String(raw);
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8) + '-' + str.length;
  }

  return {
    SAVE_KEY: SAVE_KEY, LEGACY_KEY: LEGACY_KEY, SAVE_KEY_V2: SAVE_KEY_V2, SAVE_KEY_V3: SAVE_KEY_V3, SAVE_KEY_V4: SAVE_KEY_V4, SAVE_KEY_V5: SAVE_KEY_V5, SAVE_KEY_V6: SAVE_KEY_V6, SAVE_KEY_V7: SAVE_KEY_V7, SAVE_KEY_V8: SAVE_KEY_V8, SAVE_KEY_V9: SAVE_KEY_V9,
    COINS_BY_STARS: COINS_BY_STARS,
    freshSave: freshSaveV9, freshSaveV9: freshSaveV9, freshSaveV6: freshSaveV6, freshSaveV7: freshSaveV7, freshSaveV8: freshSaveV8, freshSaveV5: freshSaveV5, freshHero: freshHero, GENDERS: GENDERS, freshSaveV2: freshSaveV2, freshSaveV3: freshSaveV3, freshSaveV4: freshSaveV4,
    isNonNegInt: isNonNegInt,
    isValidSave: validateV1, validateV1: validateV1, validateV2: validateV2, validateV3: validateV3, validateV4: validateV4, validateV5: validateV5, validateV6: validateV6, validateV7: validateV7, validateV8: validateV8, validateV9: validateV9,
    classify: classify, fingerprint: fingerprint
  };
});
