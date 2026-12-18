/* Save store behind a replaceable storage adapter (SAVE-02: load / save / backup).
   Game logic never touches localStorage; swap the adapter to change the backend.
   Adapter interface: { get(key) -> string|null, set(key, value), remove(key), keys() -> string[] }.
   Any adapter method may throw (storage denied, quota full); the store handles it.

   Keys (the key name is the version): data lives in `explorer-v3`. `explorer-v2` and `explorer-v1`
   are only ever READ (to migrate from them); this store never writes, removes or backs them up, so
   each stays a complete copy of what an older build saved. Load order: v3, else v2 (migrated in
   memory, written to v3 only when something is really saved), else v1. A valid v3 always wins; an
   older key that changed afterwards only raises a note (v1Changed / v2Changed), nothing is merged.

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

  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function isInt(n) { return Number.isInteger(n) && n >= 0; }
  function strs(a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string'; }); }

  // Lenient read of a damaged save text, for the parent's "what would be lost" comparison only.
  // Every field is either { ok: true, value } or { ok: false } (cannot be read reliably).
  // Records and certificates become sorted strings that include every field that matters
  // (task, instance, attempts, date / task, stars, date) so equal-looking counts cannot hide a difference.
  function peek(raw) {
    var p = parseJson(raw);
    if (!isObj(p)) return { readable: false, fields: {} };
    var no = { ok: false };
    var f = {};
    f.coins = isInt(p.coins) ? { ok: true, value: p.coins } : no;
    f.stars = isInt(p.stars) ? { ok: true, value: p.stars } : no;
    f.furniture = strs(p.furniture) ? { ok: true, value: p.furniture.slice().sort() } : no;
    f.firstRewards = strs(p.firstRewards) ? { ok: true, value: p.firstRewards.slice().sort() } : no;
    f.records = no;
    if (Array.isArray(p.records) && p.records.every(function (r) {
      return isObj(r) && typeof r.area === 'string' && isInt(r.attempts) &&
        (r.taskId === undefined || typeof r.taskId === 'string') &&
        (r.instanceId === undefined || typeof r.instanceId === 'string') &&
        (r.date === undefined || typeof r.date === 'string');
    })) f.records = { ok: true, value: p.records.map(recordKey).sort() };
    // A v2 file has no certificates by design: absent is an empty list, a wrong shape is unreadable.
    if (p.certificates === undefined) f.certificates = { ok: true, value: [] };
    else if (Array.isArray(p.certificates) && p.certificates.every(function (c) {
      return isObj(c) && typeof c.taskId === 'string' && isInt(c.stars) && (c.date === undefined || typeof c.date === 'string');
    })) f.certificates = { ok: true, value: p.certificates.map(certKey).sort() };
    else f.certificates = no;
    return { readable: true, fields: f };
  }

  function recordKey(r) { return [r.taskId || '', r.instanceId || '', r.area, r.attempts, r.date === undefined ? '' : r.date].join('|'); }
  function certKey(c) { return [c.taskId, c.stars, c.date === undefined ? '' : c.date].join('|'); }

  function fieldsOf(state) {
    return {
      coins: { ok: true, value: state.coins },
      stars: { ok: true, value: state.stars },
      furniture: { ok: true, value: state.furniture.slice().sort() },
      firstRewards: { ok: true, value: state.firstRewards.slice().sort() },
      records: { ok: true, value: state.records.map(recordKey).sort() },
      certificates: { ok: true, value: state.certificates.map(certKey).sort() }
    };
  }

  // Multiset: how many items of `a` have no partner in `b`.
  function missingFrom(a, b) {
    var left = b.slice(), missing = 0;
    a.forEach(function (x) { var i = left.indexOf(x); if (i === -1) missing++; else left.splice(i, 1); });
    return missing;
  }

  var FIELD_ORDER = ['coins', 'stars', 'furniture', 'records', 'firstRewards', 'certificates'];

  // Row status: 'same' | 'candidate-more' | 'loss' (the damaged copy has something the rebuilt one lacks)
  // | 'unreadable'. Overall risk: 'unknown' if anything cannot be read or compared, else 'loss' if any
  // row loses data, else 'none'.
  function compare(damaged, candidateState) {
    var cand = fieldsOf(candidateState);
    var rows = FIELD_ORDER.map(function (name) {
      var d = damaged.fields[name] || { ok: false }, c = cand[name];
      var row = { field: name, damaged: d.ok ? d.value : null, candidate: c.value, status: 'unreadable' };
      if (!d.ok) return row;
      if (typeof c.value === 'number') {
        row.status = d.value === c.value ? 'same' : (d.value > c.value ? 'loss' : 'candidate-more');
      } else {
        var lost = missingFrom(d.value, c.value), extra = missingFrom(c.value, d.value);
        row.status = lost > 0 ? 'loss' : (extra > 0 ? 'candidate-more' : 'same');
      }
      return row;
    });
    var risk = 'none';
    if (!damaged.readable || rows.some(function (r) { return r.status === 'unreadable'; })) risk = 'unknown';
    else if (rows.some(function (r) { return r.status === 'loss'; })) risk = 'loss';
    return { rows: rows, risk: risk };
  }

  function createSaveStore(adapter, opts) {
    opts = opts || {};
    var K3 = saveRules.SAVE_KEY_V3, K2 = saveRules.SAVE_KEY_V2, K1 = saveRules.LEGACY_KEY;
    var maxDamaged = opts.keepDamaged >= 1 ? opts.keepDamaged : 3;
    var now = opts.now || Date.now;
    var damagedPrefix = K3 + '-damaged-';

    var mode = 'rw';
    var last = null; // last load() result, kept for action preconditions
    var lastFail = null; // reason of the last failed save(): write/quota/verify-failed/conflict/invalid-state, null after a good one
    var pending = false; // the in-memory state came from v2 and explorer-v3 does not exist yet
    var pendingRaw = null; // the exact v2 text that state was made from; it must still be there at the first write
    var plan = null; // snapshot taken by rebuildPlan(), checked again by rebuild()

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

    // Keeps the text of a damaged save before it is replaced. The key is derived from the text
    // (fingerprint), so the same text is stored once. It is never pruned and never overwritten:
    // an existing key with different text stops the rebuild instead of trusting the wrong copy,
    // and when the room is full (maxDamaged copies) the rebuild is refused.
    // Returns { ok, key } or { ok:false, reason: 'backup-failed' | 'backup-mismatch' | 'backup-full' }.
    function backup(raw) {
      var key = damagedPrefix + saveRules.fingerprint(raw);
      try {
        var existing = adapter.get(key);
        if (existing !== null) return existing === raw ? { ok: true, key: key } : { ok: false, reason: 'backup-mismatch' };
        var count = adapter.keys().filter(function (k) { return k.indexOf(damagedPrefix) === 0; }).length;
        if (count >= maxDamaged) return { ok: false, reason: 'backup-full' };
        adapter.set(key, raw);
        if (adapter.get(key) === raw) return { ok: true, key: key };
        try { adapter.remove(key); } catch (e) { /* a leftover reads as a mismatch next time: safe */ }
        return { ok: false, reason: 'backup-failed' };
      } catch (e) {
        return { ok: false, reason: 'backup-failed' };
      }
    }

    function result(state, status, extra) {
      var r = Object.assign({
        state: state, status: status, mode: mode, reason: null,
        v1Changed: false, v2Changed: false,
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
      var m = migrator.migrateV1toV3(parsed, raw1, nowIso());
      return m.ok ? { ok: true, state: m.state } : { ok: false, reason: 'v1-unmigratable' };
    }

    // The rebuilt state for a damaged save: a valid v2 (newer) first, else a valid v1.
    function candidateFrom(raw2, raw1) {
      if (typeof raw2 === 'string') {
        var p2 = parseJson(raw2);
        if (p2 !== undefined && saveRules.classify(p2) === 'v2') {
          var m2 = migrator.migrateV2toV3(p2, raw2, nowIso());
          if (m2.ok) return { ok: true, source: 'v2', state: m2.state };
        }
      }
      if (typeof raw1 === 'string') {
        var m1 = migrateRawV1(raw1);
        if (m1.ok) return { ok: true, source: 'v1', state: m1.state };
      }
      return { ok: false, source: null, state: null };
    }

    // An older key that changed after the v3 save was made from it: a note only, never merged.
    function changeFlags(m, r1, r2) {
      return {
        v1Changed: r1.ok && r1.value !== null && (m === null || m.v1Fingerprint === null || saveRules.fingerprint(r1.value) !== m.v1Fingerprint),
        v2Changed: r2.ok && r2.value !== null && (m === null || m.v2Fingerprint === null || saveRules.fingerprint(r2.value) !== m.v2Fingerprint)
      };
    }

    // status: 'new' | 'ok' | 'migrated' | 'migrated-pending' | 'readonly' | 'blocked' | 'unavailable'
    function load() {
      mode = 'rw';
      lastFail = null;
      pending = false;
      pendingRaw = null;
      plan = null;
      var fresh = saveRules.freshSaveV3;
      // K3 unreadable = storage is not usable (V0.1 behaviour). K2 / K1 unreadable are separate
      // cases: they must not hide a valid K3, and without K3 we cannot tell whether an old save exists.
      var r3 = readKey(K3);
      if (!r3.ok) {
        mode = 'ephemeral';
        return result(fresh(), 'unavailable');
      }
      var r2 = readKey(K2), r1 = readKey(K1);

      if (r3.value !== null) {
        var parsed3 = parseJson(r3.value);
        var kind3 = parsed3 === undefined ? 'damaged' : saveRules.classify(parsed3);
        if (kind3 === 'v3') return result(parsed3, 'ok', changeFlags(parsed3.migration, r1, r2));
        if (kind3 === 'future') {
          mode = 'blocked';
          return result(fresh(), 'blocked', { reason: 'future' });
        }
        if (kind3 === 'unsupported') return readonly(fresh(), 'unsupported');
        // Anything else under the v3 key (broken, or an older shape) is unusable. It is kept as it is.
        return readonly(fresh(), 'v3-damaged', { actions: { rebuild: candidateFrom(r2.value, r1.value).ok } });
      }

      if (!r2.ok) return readonly(fresh(), 'read-failed');
      if (r2.value !== null) {
        var parsed2 = parseJson(r2.value);
        var kind2 = parsed2 === undefined ? 'damaged' : saveRules.classify(parsed2);
        if (kind2 === 'v2') {
          var m2 = migrator.migrateV2toV3(parsed2, r2.value, nowIso());
          if (m2.ok) {
            pending = true; // nothing is written until something is really saved
            pendingRaw = r2.value;
            return result(m2.state, 'migrated-pending', changeFlags(m2.state.migration, r1, r2));
          }
        } else if (kind2 === 'future') {
          mode = 'blocked';
          return result(fresh(), 'blocked', { reason: 'future' });
        } else if (kind2 === 'unsupported') {
          return readonly(fresh(), 'unsupported');
        }
        return readonly(fresh(), 'v2-damaged', { actions: { rebuild: candidateFrom(null, r1.value).ok } });
      }

      if (!r1.ok) return readonly(fresh(), 'read-failed');
      if (r1.value === null) return result(fresh(), 'new');

      var mig = migrateRawV1(r1.value);
      if (!mig.ok) {
        // v1 stays untouched either way; a fresh v3 start loses nothing that is on disk.
        return readonly(fresh(), mig.reason, { actions: { startFresh: true } });
      }
      // Write only if v3 is still absent and v1 is still the text this state was made from.
      var again1 = readKey(K1), again3 = readKey(K3);
      if (!again1.ok || !again3.ok) return readonly(mig.state, 'verify-failed');
      if (again1.value !== r1.value || again3.value !== null) return readonly(mig.state, 'conflict');
      var fail = writeVerified(K3, JSON.stringify(mig.state), null);
      if (fail) return readonly(mig.state, fail); // migrated copy shown, nothing persisted
      return result(mig.state, 'migrated');
    }

    // 'saved' | 'skipped' (ephemeral: by design) | 'blocked' (readonly/blocked) | 'failed'
    // A write counts as saved only after reading it back. A failed write leaves the mode at 'rw'
    // (V0.1 behaviour: warn the parent and keep playing); the previous good text is put back.
    // Only a valid v3 state is ever written, and only to the v3 key.
    function save(state) {
      if (mode === 'blocked' || mode === 'readonly') return 'blocked';
      if (mode === 'ephemeral') return 'skipped';
      if (!saveRules.validateV3(state)) { lastFail = 'invalid-state'; return 'failed'; }
      var prev = readKey(K3);
      // The v3 key was absent when this state was made from v2. If it exists now, another tab made it.
      if (pending) {
        if (!prev.ok) { lastFail = 'verify-failed'; return 'failed'; }
        if (prev.value !== null) { lastFail = 'conflict'; return 'failed'; }
        // The state was made from this v2 text. If v2 is gone or different, or cannot be read to
        // check, do not write: the state stays in memory (same as a failed write).
        var src = readKey(K2);
        if (!src.ok) { lastFail = 'verify-failed'; return 'failed'; }
        if (src.value !== pendingRaw) { lastFail = 'conflict'; return 'failed'; }
      }
      var fail = writeVerified(K3, JSON.stringify(state), prev.ok ? prev.value : undefined);
      lastFail = fail;
      if (fail === null) { pending = false; pendingRaw = null; }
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

    // Parent action for v1-damaged: start a fresh v3 save. v1 is untouched, so nothing on disk is lost.
    function startFresh() {
      if (!last || !last.actions.startFresh) return { ok: false, reason: 'not-allowed' };
      var cur = readKey(K3);
      if (!cur.ok) return { ok: false, reason: 'unavailable' };
      if (cur.value !== null) return { ok: false, reason: 'changed' };
      var fresh = saveRules.freshSaveV3();
      var fail = writeVerified(K3, JSON.stringify(fresh), null);
      lastFail = fail;
      if (fail) return { ok: false, reason: fail };
      mode = 'rw';
      result(fresh, 'ok');
      return { ok: true, state: fresh };
    }

    function snapshot() {
      var a = readKey(K3), b = readKey(K2), c = readKey(K1);
      if (!a.ok || !b.ok || !c.ok) return null;
      return { raw3: a.value, raw2: b.value, raw1: c.value };
    }

    function sameSnapshot(a, b) { return a.raw3 === b.raw3 && a.raw2 === b.raw2 && a.raw1 === b.raw1; }

    // Read-only step before a rebuild: what would be rebuilt, from which older save, and how it
    // compares with the damaged text field by field. Nothing is written. rebuild() only runs on
    // the snapshot taken here. `defaultRebuild` is false whenever the comparison is not clean:
    // the page then leads with "do not rebuild".
    function rebuildPlan() {
      plan = null;
      if (!last || !last.actions.rebuild) return { ok: false, reason: 'not-allowed' };
      var snap = snapshot();
      if (!snap) return { ok: false, reason: 'unavailable' };
      var cand = candidateFrom(snap.raw2, snap.raw1);
      if (!cand.ok) return { ok: false, reason: 'no-source' };
      var overwrites = snap.raw3 !== null; // a damaged v3 would be replaced; a damaged v2 is left alone
      var damagedRaw = overwrites ? snap.raw3 : snap.raw2;
      if (damagedRaw === null) return { ok: false, reason: 'changed' };
      var cmp = compare(peek(damagedRaw), cand.state);
      plan = { snap: snap };
      return {
        ok: true, source: cand.source, overwrites: overwrites,
        rows: cmp.rows, risk: cmp.risk, defaultRebuild: cmp.risk === 'none'
      };
    }

    // Parent action for a damaged save when an older complete save exists. Order: re-read all three
    // keys and stop if anything changed since the plan; keep the damaged v3 text (required, verified);
    // then write the rebuilt v3. Fails closed: any step failing leaves the damaged text where it was.
    // v2 and v1 are never written.
    function rebuild() {
      if (!plan || !last || !last.actions.rebuild) return { ok: false, reason: 'not-allowed' };
      var snap = snapshot();
      if (!snap) return { ok: false, reason: 'unavailable' };
      if (!sameSnapshot(snap, plan.snap)) { plan = null; return { ok: false, reason: 'changed' }; }
      var cand = candidateFrom(snap.raw2, snap.raw1);
      if (!cand.ok) return { ok: false, reason: 'no-source' };
      if (snap.raw3 !== null) {
        var b = backup(snap.raw3);
        if (!b.ok) return { ok: false, reason: b.reason };
      }
      var fail = writeVerified(K3, JSON.stringify(cand.state), snap.raw3);
      lastFail = fail;
      if (fail) {
        var now3 = readKey(K3);
        return { ok: false, reason: fail, restored: now3.ok && now3.value === snap.raw3 };
      }
      mode = 'rw';
      pending = false;
      pendingRaw = null;
      plan = null;
      result(cand.state, 'migrated', { rebuilt: true });
      return { ok: true, state: cand.state, source: cand.source };
    }

    return {
      load: load, save: save, commitWin: commitWin, canSettle: canSettle,
      mode: function () { return mode; },
      lastFailure: function () { return lastFail; },
      continueWithoutSaving: continueWithoutSaving, startFresh: startFresh,
      rebuildPlan: rebuildPlan, rebuild: rebuild,
      backup: backup
    };
  }

  return { createSaveStore: createSaveStore, createLocalStorageAdapter: createLocalStorageAdapter, peek: peek };
});
