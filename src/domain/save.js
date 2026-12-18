/* Save-data rules: shape, validation. Pure, no browser APIs.
   Classic script: works via <script src> (window.LE.save) and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { tasks: require('./tasks.js') } : root.LE;
  var api = factory(deps.tasks);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.save = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (tasks) {
  'use strict';

  var SAVE_KEY = 'explorer-v3'; // current key; explorer-v2 and the v1 key (LEGACY_KEY) are read only, for migration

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

  function freshSaveV3() {
    return { schemaVersion: 3, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], certificates: [], migration: null };
  }

  function freshSaveV2() {
    return { schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null };
  }

  function isPlainObject(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  function validRecordV2(r) {
    if (!isPlainObject(r)) return false;
    if (tasks.AREAS.indexOf(r.area) === -1) return false;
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
    if (!Array.isArray(s.records) || !s.records.every(validRecordV2)) return false;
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

  function hasUnknownFields(s, fields) {
    var recordsUnknown = s.records.some(function (r) { return Object.keys(r).some(function (k) { return RECORD_FIELDS.indexOf(k) === -1; }); });
    var certsUnknown = Array.isArray(s.certificates) && s.certificates.some(function (c) { return Object.keys(c).some(function (k) { return CERT_FIELDS.indexOf(k) === -1; }); });
    return Object.keys(s).some(function (k) { return fields.indexOf(k) === -1; }) || recordsUnknown || certsUnknown;
  }

  // 'v1' | 'v2' | 'v3' | 'future' | 'unsupported' | 'damaged'. Dispatch is by schemaVersion only:
  // absent -> v1 rules; 2 -> v2 rules; 3 -> v3 rules; integer > 3 -> future (never judged further);
  // anything else -> damaged. A v2/v3 file with extra fields is 'unsupported', not damaged:
  // it may be newer data and must be kept as it is.
  function classify(parsed) {
    if (!isPlainObject(parsed)) return 'damaged';
    if (!Object.prototype.hasOwnProperty.call(parsed, 'schemaVersion')) return validateV1(parsed) ? 'v1' : 'damaged';
    var v = parsed.schemaVersion;
    if (Number.isInteger(v) && v > 3) return 'future';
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
    SAVE_KEY: SAVE_KEY, LEGACY_KEY: LEGACY_KEY, SAVE_KEY_V2: SAVE_KEY_V2, SAVE_KEY_V3: SAVE_KEY_V3,
    freshSave: freshSaveV3, freshSaveV2: freshSaveV2, freshSaveV3: freshSaveV3,
    isNonNegInt: isNonNegInt,
    isValidSave: validateV1, validateV1: validateV1, validateV2: validateV2, validateV3: validateV3,
    classify: classify, fingerprint: fingerprint
  };
});
