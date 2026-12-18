/* Save store behind a replaceable storage adapter (SAVE-02: load / save / backup).
   Game logic never touches localStorage; swap the adapter to change the backend.
   Adapter interface: { get(key) -> string|null, set(key, value), remove(key), keys() -> string[] }.
   Any adapter method may throw (storage denied, quota full); the store handles it.

   Keys: v2 data lives in `explorer-v2`. The old `explorer-v1` key is only ever READ (to migrate
   from it); this store never writes, removes or backs it up, so it stays as a complete copy of the
   pre-upgrade save and an older build that still uses it is never disturbed.

   Modes (store.mode()):
     'rw'        normal: settle and save.
     'ephemeral' settle in memory, never write (storage unavailable, or a parent chose "continue without saving").
     'readonly'  a storage fault stopped loading or migrating: playable, but nothing is settled or written.
     'blocked'   the save comes from a newer version: no task may start, nothing is read into the game or written.
   Enforcement lives here (save/commitWin), not only in the UI. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { save: require('../domain/save.js'), migrate: require('../domain/migrate.js'), rewards: require('../domain/rewards.js') }
    : root.LE;
  var api = factory(deps.save, deps.migrate, deps.rewards);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.saveStore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (saveRules, migrator, rewards) {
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

  function writeFailReason(e) {
    return e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014) ? 'quota' : 'write-failed';
  }

  function parseJson(raw) {
    try { return JSON.parse(raw); } catch (e) { return undefined; }
  }

  function createSaveStore(adapter, opts) {
    opts = opts || {};
    var K2 = saveRules.SAVE_KEY_V2, K1 = saveRules.LEGACY_KEY;
    var keepBackups = opts.keepBackups >= 1 ? opts.keepBackups : 3;
    var now = opts.now || Date.now;
    var backupPrefix = K2 + '-backup-';

    var mode = 'rw';
    var last = null; // last load() result, kept for action preconditions
    var lastFail = null; // reason of the last failed save(): write/quota/verify-failed/conflict, null after a good one

    function nowIso() { return new Date(now()).toISOString(); }

    // Writes text and reads it back; returns null on success or a failure reason.
    // On a read-back mismatch it tries to put the key back to `prev` (the text it held before,
    // or null for "was absent"), but only when that is safe:
    //  - prev must be known (undefined = the earlier read failed: touch nothing);
    //  - best-effort compare-before-restore (not atomic): the key must still hold exactly what we
    //    read back after our write. If it holds something else, another tab wrote in between:
    //    leave it, reason 'conflict'. A write landing after that second read can still be overwritten.
    // Restoring overwrites (it does not depend on remove()). Callers check the key afterwards.
    function writeVerified(key, text, prev) {
      try { adapter.set(key, text); } catch (e) { return writeFailReason(e); }
      var back;
      try { back = adapter.get(key); } catch (e) { back = undefined; }
      if (back === text) return null;
      if (prev === undefined || back === undefined) return 'verify-failed';
      var cur;
      try { cur = adapter.get(key); } catch (e) { return 'verify-failed'; }
      if (cur !== back) return 'conflict';
      try {
        if (typeof prev === 'string') adapter.set(key, prev);
        else adapter.remove(key);
      } catch (e) { /* the caller reports what state the key is in */ }
      return 'verify-failed';
    }

    function readKey(key) {
      try { return { ok: true, value: adapter.get(key) }; } catch (e) { return { ok: false, value: null }; }
    }

    // Copies raw text to a new timestamped key (never overwrites an existing backup),
    // verifies it, then prunes to the newest N. A pruning error does not fail the backup
    // and the backup just written is never a pruning candidate.
    function backup(raw) {
      var key = null;
      try {
        var base = backupPrefix + now();
        key = base;
        for (var i = 1; adapter.get(key) !== null; i++) {
          if (i > 50) return false;
          key = base + '-' + i;
        }
        adapter.set(key, raw);
        if (adapter.get(key) !== raw) return false;
      } catch (e) {
        return false;
      }
      try {
        var mine = key;
        adapter.keys()
          .filter(function (k) { return k.indexOf(backupPrefix) === 0 && k !== mine; })
          .sort()
          .slice(0, -(keepBackups - 1) || undefined)
          .forEach(function (k) { adapter.remove(k); });
      } catch (e) { /* keep going: the backup itself is safe */ }
      return true;
    }

    function result(state, status, extra) {
      var r = Object.assign({
        state: state, status: status, mode: mode, reason: null,
        v1Changed: false, backup: null,
        actions: { rebuild: false, startFresh: false, continueWithoutSaving: false }
      }, extra || {});
      r.mode = mode;
      last = r;
      return r;
    }

    function readonly(state, reason, extra) {
      mode = 'readonly';
      var actions = Object.assign({ rebuild: false, startFresh: false, continueWithoutSaving: true }, (extra && extra.actions) || {});
      return result(state, 'readonly', Object.assign({}, extra, { reason: reason, actions: actions }));
    }

    function migrateRawV1(raw1) {
      var parsed = parseJson(raw1);
      if (saveRules.classify(parsed) !== 'v1') return { ok: false, reason: 'v1-damaged' };
      var m = migrator.migrateV1toV2(parsed, raw1, nowIso());
      return m.ok ? { ok: true, state: m.state } : { ok: false, reason: 'v1-unmigratable' };
    }

    // status: 'new' | 'ok' | 'migrated' | 'readonly' | 'blocked' | 'unavailable'
    function load() {
      mode = 'rw';
      lastFail = null;
      // K2 unreadable = storage is not usable (V0.1 behaviour). K1 unreadable is a separate case:
      // it must not hide a valid K2, and without K2 we cannot tell whether an old save exists.
      var r2 = readKey(K2);
      if (!r2.ok) {
        mode = 'ephemeral';
        return result(saveRules.freshSaveV2(), 'unavailable');
      }
      var raw2 = r2.value;
      var r1 = readKey(K1);
      var raw1 = r1.value;

      if (raw2 !== null) {
        var parsed2 = parseJson(raw2);
        var kind = parsed2 === undefined ? 'damaged' : saveRules.classify(parsed2);
        if (kind === 'v2') {
          var m = parsed2.migration;
          var changed = r1.ok && raw1 !== null && (m === null || saveRules.fingerprint(raw1) !== m.v1Fingerprint);
          return result(parsed2, 'ok', { v1Changed: changed });
        }
        if (kind === 'future') {
          mode = 'blocked';
          return result(saveRules.freshSaveV2(), 'blocked', { reason: 'future' });
        }
        if (kind === 'unsupported') return readonly(saveRules.freshSaveV2(), 'unsupported');
        // v2 key present but unusable (damaged, or a v1-shaped file under the v2 key).
        var canRebuild = r1.ok && raw1 !== null && migrateRawV1(raw1).ok;
        return readonly(saveRules.freshSaveV2(), 'v2-damaged', { actions: { rebuild: canRebuild } });
      }

      if (!r1.ok) return readonly(saveRules.freshSaveV2(), 'read-failed');
      if (raw1 === null) return result(saveRules.freshSaveV2(), 'new');

      var mig = migrateRawV1(raw1);
      if (!mig.ok) {
        // v1 stays untouched either way; a fresh v2 start loses nothing that is on disk.
        return readonly(saveRules.freshSaveV2(), mig.reason, { actions: { startFresh: true } });
      }
      var fail = writeVerified(K2, JSON.stringify(mig.state), null);
      if (fail) return readonly(mig.state, fail); // migrated copy shown, nothing persisted
      return result(mig.state, 'migrated');
    }

    // 'saved' | 'skipped' (ephemeral: by design) | 'blocked' (readonly/blocked) | 'failed'
    // A write counts as saved only after reading it back. A failed write leaves the mode at 'rw'
    // (V0.1 behaviour: warn the parent and keep playing); the previous good text is put back.
    function save(state) {
      if (mode === 'blocked' || mode === 'readonly') return 'blocked';
      if (mode === 'ephemeral') return 'skipped';
      var prev = readKey(K2);
      var fail = writeVerified(K2, JSON.stringify(state), prev.ok ? prev.value : undefined);
      lastFail = fail;
      return fail === null ? 'saved' : 'failed';
    }

    function canSettle() { return mode === 'rw' || mode === 'ephemeral'; }

    // Settles one win through the pure rewards.settleWin and saves it. In readonly/blocked mode
    // nothing is settled, so the guarantee does not depend on the UI.
    function commitWin(state, instance, wrongCount, nowIsoStr) {
      if (!canSettle()) {
        return { state: state, settled: false, firstReward: false, reason: mode, saved: null };
      }
      var r = rewards.settleWin(state, instance, wrongCount, nowIsoStr);
      r.saved = r.settled ? save(r.state) : null;
      return r;
    }

    // Parent action: play on without writing anything. Not allowed for a newer-version save.
    function continueWithoutSaving() {
      if (mode !== 'readonly') return false;
      mode = 'ephemeral';
      return true;
    }

    // Parent action for v1-damaged: start a fresh v2 save. v1 is untouched, so nothing on disk is lost.
    function startFresh() {
      if (!last || !last.actions.startFresh) return { ok: false, reason: 'not-allowed' };
      var fresh = saveRules.freshSaveV2();
      var fail = writeVerified(K2, JSON.stringify(fresh), null);
      lastFail = fail;
      if (fail) return { ok: false, reason: fail };
      mode = 'rw';
      result(fresh, 'ok');
      return { ok: true, state: fresh };
    }

    // Parent action for v2-damaged when a complete v1 exists: keep the damaged v2 text in a
    // backup (required), then rebuild v2 from v1. Fails closed: any step failing leaves the
    // damaged v2 text where it was.
    function rebuildFromV1() {
      if (!last || !last.actions.rebuild) return { ok: false, reason: 'not-allowed' };
      var raw2, raw1;
      try { raw2 = adapter.get(K2); raw1 = adapter.get(K1); } catch (e) { return { ok: false, reason: 'unavailable' }; }
      if (raw2 === null || raw1 === null) return { ok: false, reason: 'changed' };
      var mig = migrateRawV1(raw1);
      if (!mig.ok) return { ok: false, reason: mig.reason };
      if (!backup(raw2)) return { ok: false, reason: 'backup-failed' };
      var fail = writeVerified(K2, JSON.stringify(mig.state), raw2);
      lastFail = fail;
      if (fail) {
        var now2 = readKey(K2);
        return { ok: false, reason: fail, restored: now2.ok && now2.value === raw2 };
      }
      mode = 'rw';
      result(mig.state, 'migrated', { rebuilt: true });
      return { ok: true, state: mig.state };
    }

    return {
      load: load, save: save, commitWin: commitWin, canSettle: canSettle,
      mode: function () { return mode; },
      lastFailure: function () { return lastFail; },
      continueWithoutSaving: continueWithoutSaving, startFresh: startFresh, rebuildFromV1: rebuildFromV1,
      backup: backup
    };
  }

  return { createSaveStore: createSaveStore, createLocalStorageAdapter: createLocalStorageAdapter };
});
