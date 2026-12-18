/* Save-data rules: shape, validation. Pure, no browser APIs.
   Classic script: works via <script src> (window.LE.save) and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.save = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SAVE_KEY = 'explorer-v1';

  function freshSave() {
    return { coins: 0, stars: 0, records: [], furniture: [] };
  }

  function isNonNegInt(n) {
    return Number.isInteger(n) && n >= 0;
  }

  // Same rules as the V0.1 inline validator (okSave); extra fields are allowed.
  function isValidSave(s) {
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

  return { SAVE_KEY: SAVE_KEY, freshSave: freshSave, isNonNegInt: isNonNegInt, isValidSave: isValidSave };
});
