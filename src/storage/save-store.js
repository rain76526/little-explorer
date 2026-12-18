/* Save store behind a replaceable storage adapter (SAVE-02: load / save / backup).
   Game logic never touches localStorage; swap the adapter to change the backend.
   Adapter interface: { get(key) -> string|null, set(key, value), remove(key), keys() -> string[] }.
   Any adapter method may throw (storage denied, quota full); the store handles it. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { save: require('../domain/save.js') }
    : root.LE;
  var api = factory(deps.save);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.saveStore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (saveRules) {
  'use strict';

  // localStorage is read lazily inside each method so a denied/throwing
  // localStorage getter is caught by the store, not at construction time.
  function createLocalStorageAdapter(win) {
    var w = win || globalThis;
    return {
      get: function (k) { return w.localStorage.getItem(k); },
      set: function (k, v) { w.localStorage.setItem(k, v); },
      remove: function (k) { w.localStorage.removeItem(k); },
      keys: function () { return Object.keys(w.localStorage); }
    };
  }

  function createSaveStore(adapter, opts) {
    opts = opts || {};
    var key = opts.key || saveRules.SAVE_KEY;
    var keepBackups = opts.keepBackups >= 1 ? opts.keepBackups : 3;
    var now = opts.now || Date.now;
    var backupPrefix = key + '-backup-';
    var damaged = false;

    // Copies the raw text to a timestamped key and keeps only the newest N backups.
    function backup(raw) {
      try {
        adapter.set(backupPrefix + now(), raw);
        adapter.keys()
          .filter(function (k) { return k.indexOf(backupPrefix) === 0; })
          .sort()
          .slice(0, -keepBackups)
          .forEach(function (k) { adapter.remove(k); });
        return true;
      } catch (e) {
        return false;
      }
    }

    // status: 'new' (nothing stored) | 'ok' | 'damaged' | 'unavailable' (storage threw)
    // backup: null | 'kept' | 'failed' (only set when status is 'damaged')
    function load() {
      var result = { state: saveRules.freshSave(), status: 'new', backup: null };
      try {
        var raw = adapter.get(key);
        if (raw !== null) {
          var parsed = null;
          try { parsed = JSON.parse(raw); } catch (e) { /* damaged below */ }
          if (saveRules.isValidSave(parsed)) {
            result.state = parsed;
            result.status = 'ok';
          } else {
            damaged = true;
            result.status = 'damaged';
            result.backup = backup(raw) ? 'kept' : 'failed';
          }
        }
      } catch (e) {
        result.status = 'unavailable';
      }
      return result;
    }

    // 'saved' | 'skipped' (a damaged save is on disk and not yet acknowledged) | 'failed'
    function save(state) {
      if (damaged) return 'skipped';
      try {
        adapter.set(key, JSON.stringify(state));
        return 'saved';
      } catch (e) {
        return 'failed';
      }
    }

    // V0.1 behaviour: after the parent taps "start fresh", writes are allowed again
    // and replace the damaged save (open question Q-004, behaviour intentionally unchanged).
    function acknowledgeDamaged() { damaged = false; }

    function isDamaged() { return damaged; }

    return { load: load, save: save, backup: backup, acknowledgeDamaged: acknowledgeDamaged, isDamaged: isDamaged };
  }

  return { createSaveStore: createSaveStore, createLocalStorageAdapter: createLocalStorageAdapter };
});
