/* Save store behind a replaceable storage adapter (SAVE-02: load / save / backup).
   Game logic never touches localStorage; swap the adapter to change the backend.
   Adapter interface: { get(key) -> string|null, set(key, value), remove(key), keys() -> string[] }.
   Any adapter method may throw (storage denied, quota full); the store handles it.

   Keys (the key name is the version): data lives in `explorer-v9`. `explorer-v8`, `explorer-v7`, `explorer-v6`, `explorer-v5`, `explorer-v4`, `explorer-v3`, `explorer-v2`
   and `explorer-v1` are only ever READ (to migrate from them); this store never writes, removes or backs
   them up, so each stays a complete copy of what an older build saved. Load order: v9, else the
   newest older key (v8, then v7, then v6, then v5, then v4, then v3, then v2; migrated in memory, written to v9 only when something is really
   saved), else v1 (migrated and written at once). A valid v9 always wins; an older key that changed
   afterwards only raises a note (v1Changed / v2Changed / v3Changed / v4Changed / v5Changed / v6Changed / v7Changed / v8Changed), nothing is merged.

   Modes (store.mode()):
     'rw'        normal: settle and save.
     'ephemeral' settle in memory, never write (storage unavailable, or a parent chose "continue without saving").
     'readonly'  a storage fault stopped loading or migrating: playable, but nothing is settled or written.
     'blocked'   the save comes from a newer version: no task may start, nothing is read into the game or written.
   Enforcement lives here (save/commitWin), not only in the UI. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports)
    ? { save: require('../domain/save.js'), migrate: require('../domain/migrate.js'), rewards: require('../domain/rewards.js'), gems: require('../domain/gems.js') }
    : root.LE;
  var api = factory(deps.save, deps.migrate, deps.rewards, deps.gems);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.saveStore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (saveRules, migrator, rewards, gems) {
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
  // Records, levels, certificates and placements become sorted strings that include every field
  // that matters, so equal-looking counts cannot hide a difference. Fields an older shape does not
  // have (levels, placements) read as empty.
  function peek(raw) {
    var p = parseJson(raw);
    if (!isObj(p)) return { readable: false, fields: {} };
    var no = { ok: false };
    var f = {};
    f.coins = isInt(p.coins) ? { ok: true, value: p.coins } : no;
    f.stars = isInt(p.stars) ? { ok: true, value: p.stars } : no;
    f.furniture = strs(p.furniture) ? { ok: true, value: p.furniture.slice().sort() } : no;
    f.records = no;
    if (Array.isArray(p.records) && p.records.every(function (r) {
      return isObj(r) && typeof r.area === 'string' && isInt(r.attempts) &&
        (r.taskId === undefined || typeof r.taskId === 'string') &&
        (r.levelId === undefined || typeof r.levelId === 'string') &&
        (r.instanceId === undefined || typeof r.instanceId === 'string') &&
        (r.date === undefined || typeof r.date === 'string');
    })) f.records = { ok: true, value: p.records.map(recordKey).sort() };
    if (p.levels === undefined) f.levels = { ok: true, value: [] };
    else if (isObj(p.levels) && Object.keys(p.levels).every(function (k) {
      return isObj(p.levels[k]) && isInt(p.levels[k].bestStars) && isInt(p.levels[k].coinsEarned);
    })) f.levels = { ok: true, value: Object.keys(p.levels).map(function (k) { return levelKey(k, p.levels[k]); }).sort() };
    else f.levels = no;
    if (p.certificates === undefined) f.certificates = { ok: true, value: [] };
    else if (Array.isArray(p.certificates) && p.certificates.every(function (c) {
      return isObj(c) && typeof c.taskId === 'string' && (c.date === undefined || typeof c.date === 'string');
    })) f.certificates = { ok: true, value: p.certificates.map(certKey).sort() };
    else f.certificates = no;
    if (p.placements === undefined) f.placements = { ok: true, value: [] };
    else if (isObj(p.placements) && Object.keys(p.placements).every(function (k) { return typeof p.placements[k] === 'string'; })) {
      f.placements = { ok: true, value: Object.keys(p.placements).map(function (k) { return k + '|' + p.placements[k]; }).sort() };
    } else f.placements = no;
    if (p.hero === undefined) f.hero = { ok: true, value: [] };
    else if (isObj(p.hero) && (p.hero.gender === null || typeof p.hero.gender === 'string') && strs(p.hero.outfits) &&
      (p.hero.worn === null || typeof p.hero.worn === 'string')) f.hero = { ok: true, value: heroKey(p.hero) };
    else f.hero = no;
    if (p.gems === undefined) f.gems = { ok: true, value: [] };
    else if (isObj(p.gems) && Object.keys(p.gems).every(function (k) { return isObj(p.gems[k]) && typeof p.gems[k].date === 'string' && typeof p.gems[k].source === 'string'; })) f.gems = { ok: true, value: gemsKey(p.gems) };
    else f.gems = no;
    if (p.tree === undefined) f.tree = { ok: true, value: [] };
    else if (isObj(p.tree) && (p.tree.restoredOn === null || typeof p.tree.restoredOn === 'string')) f.tree = { ok: true, value: treeKey(p.tree) };
    else f.tree = no;
    return { readable: true, fields: f };
  }

  function recordKey(r) {
    return [r.taskId || '', r.levelId || '', r.instanceId || '', r.area, r.attempts, r.date === undefined ? '' : r.date].join('|');
  }
  function heroKey(h) {
    return ['gender|' + (h.gender === null ? '' : h.gender), 'worn|' + (h.worn === null ? '' : h.worn)].concat(h.outfits.map(function (o) { return 'outfit|' + o; })).sort();
  }
  function gemsKey(g) { return Object.keys(g).map(function (k) { return [k, g[k].date, g[k].source].join('|'); }).sort(); }
  function treeKey(t) { return t.restoredOn === null ? [] : ['restored|' + t.restoredOn]; }
  function levelKey(id, e) { return [id, e.bestStars, e.coinsEarned].join('|'); }
  function certKey(c) { return [c.taskId, c.date === undefined ? '' : c.date].join('|'); }

  function fieldsOf(state) {
    return {
      coins: { ok: true, value: state.coins },
      stars: { ok: true, value: state.stars },
      furniture: { ok: true, value: state.furniture.slice().sort() },
      records: { ok: true, value: state.records.map(recordKey).sort() },
      levels: { ok: true, value: Object.keys(state.levels).map(function (k) { return levelKey(k, state.levels[k]); }).sort() },
      certificates: { ok: true, value: state.certificates.map(certKey).sort() },
      placements: { ok: true, value: Object.keys(state.placements).map(function (k) { return k + '|' + state.placements[k]; }).sort() },
      hero: { ok: true, value: heroKey(state.hero) },
      gems: { ok: true, value: gemsKey(state.gems) },
      tree: { ok: true, value: treeKey(state.tree) }
    };
  }

  // Multiset: how many items of `a` have no partner in `b`.
  function missingFrom(a, b) {
    var left = b.slice(), missing = 0;
    a.forEach(function (x) { var i = left.indexOf(x); if (i === -1) missing++; else left.splice(i, 1); });
    return missing;
  }

  var FIELD_ORDER = ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'gems', 'tree'];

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
    var HEAD = saveRules.SAVE_KEY_V9;
    // Older keys, newest first. `ver` is the kind classify() must return for the text under that key;
    // `fp` names the fingerprint field in the v9 migration note; `immediate` = migrate and write at once.
    var SOURCES = [
      { key: saveRules.SAVE_KEY_V8, ver: 'v8', fp: 'v8Fingerprint', immediate: false, migrate: migrator.migrateV8toV9 },
      { key: saveRules.SAVE_KEY_V7, ver: 'v7', fp: 'v7Fingerprint', immediate: false, migrate: migrator.migrateV7toV9 },
      { key: saveRules.SAVE_KEY_V6, ver: 'v6', fp: 'v6Fingerprint', immediate: false, migrate: migrator.migrateV6toV9 },
      { key: saveRules.SAVE_KEY_V5, ver: 'v5', fp: 'v5Fingerprint', immediate: false, migrate: migrator.migrateV5toV9 },
      { key: saveRules.SAVE_KEY_V4, ver: 'v4', fp: 'v4Fingerprint', immediate: false, migrate: migrator.migrateV4toV9 },
      { key: saveRules.SAVE_KEY_V3, ver: 'v3', fp: 'v3Fingerprint', immediate: false, migrate: migrator.migrateV3toV9 },
      { key: saveRules.SAVE_KEY_V2, ver: 'v2', fp: 'v2Fingerprint', immediate: false, migrate: migrator.migrateV2toV9 },
      { key: saveRules.LEGACY_KEY, ver: 'v1', fp: 'v1Fingerprint', immediate: true, migrate: migrator.migrateV1toV9 }
    ];
    var maxDamaged = opts.keepDamaged >= 1 ? opts.keepDamaged : 3;
    var now = opts.now || Date.now;
    var damagedPrefix = HEAD + '-damaged-';

    var mode = 'rw';
    var last = null; // last load() result, kept for action preconditions
    var lastFail = null; // reason of the last failed save(): write/quota/verify-failed/conflict/invalid-state, null after a good one
    var pending = null; // { index, raw }: the in-memory state came from SOURCES[index] and explorer-v9 does not exist yet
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
        v1Changed: false, v2Changed: false, v3Changed: false, v4Changed: false, v5Changed: false, v6Changed: false, v7Changed: false, v8Changed: false,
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

    // Kind of the text under a source key: classify() of the parsed text, or 'damaged'.
    function kindOf(raw) {
      var parsed = parseJson(raw);
      return parsed === undefined ? { kind: 'damaged', parsed: undefined } : { kind: saveRules.classify(parsed), parsed: parsed };
    }

    // Migrates the text under SOURCES[i] to a v9 state, or { ok:false }.
    function migrateSource(i, raw) {
      var k = kindOf(raw);
      if (k.kind !== SOURCES[i].ver) return { ok: false, kind: k.kind };
      var m = SOURCES[i].migrate(k.parsed, raw, nowIso());
      return m.ok ? { ok: true, state: m.state } : { ok: false, kind: k.kind };
    }

    // The rebuilt state: the newest source from `from` on whose text is complete and migrates.
    function candidateFrom(raws, from) {
      for (var i = from; i < SOURCES.length; i++) {
        if (typeof raws[i] !== 'string') continue;
        var m = migrateSource(i, raws[i]);
        if (m.ok) return { ok: true, source: SOURCES[i].ver, index: i, state: m.state };
      }
      return { ok: false, source: null, index: -1, state: null };
    }

    // An older key that changed after the v4 save was made from it: a note only, never merged.
    function changeFlags(m, rs) {
      var out = {};
      SOURCES.forEach(function (src, i) {
        var r = rs[i];
        out[src.ver + 'Changed'] = r.ok && r.value !== null &&
          (m === null || m[src.fp] === null || m[src.fp] === undefined || saveRules.fingerprint(r.value) !== m[src.fp]);
      });
      return out;
    }

    function rawsOf(rs) { return rs.map(function (r) { return r.ok ? r.value : null; }); }

    // status: 'new' | 'ok' | 'migrated' | 'migrated-pending' | 'readonly' | 'blocked' | 'unavailable'
    function load() {
      mode = 'rw';
      lastFail = null;
      pending = null;
      plan = null;
      var fresh = saveRules.freshSaveV9;
      // The v9 key unreadable = storage is not usable (V0.1 behaviour). Older keys unreadable are
      // separate cases: they must not hide a valid v9, and without v8 we cannot tell whether an
      // older save exists.
      var r4 = readKey(HEAD);
      if (!r4.ok) {
        mode = 'ephemeral';
        return result(fresh(), 'unavailable');
      }
      var rs = SOURCES.map(function (s) { return readKey(s.key); });
      var raws = rawsOf(rs);

      if (r4.value !== null) {
        var k4 = kindOf(r4.value);
        if (k4.kind === 'v9') return result(k4.parsed, 'ok', changeFlags(k4.parsed.migration, rs));
        if (k4.kind === 'future') {
          mode = 'blocked';
          return result(fresh(), 'blocked', { reason: 'future' });
        }
        if (k4.kind === 'unsupported') return readonly(fresh(), 'unsupported');
        // Anything else under the v9 key (broken, or an older shape) is unusable. It is kept as it is.
        return readonly(fresh(), 'v9-damaged', { actions: { rebuild: candidateFrom(raws, 0).ok }, damaged: { index: -1 } });
      }

      for (var i = 0; i < SOURCES.length; i++) {
        var src = SOURCES[i], r = rs[i];
        if (!r.ok) return readonly(fresh(), 'read-failed');
        if (r.value === null) continue;
        var k = kindOf(r.value);
        if (k.kind === 'future') {
          mode = 'blocked';
          return result(fresh(), 'blocked', { reason: 'future' });
        }
        if (k.kind === 'unsupported') return readonly(fresh(), 'unsupported');
        var mig = k.kind === src.ver ? src.migrate(k.parsed, r.value, nowIso()) : { ok: false };
        if (!mig.ok) {
          if (src.ver === 'v1') {
            // v1 stays untouched either way; a fresh start loses nothing that is on disk.
            return readonly(fresh(), k.kind === 'v1' ? 'v1-unmigratable' : 'v1-damaged', { actions: { startFresh: true } });
          }
          return readonly(fresh(), src.ver + '-damaged', { actions: { rebuild: candidateFrom(raws, i + 1).ok }, damaged: { index: i } });
        }
        var flags = changeFlags(mig.state.migration, rs);
        if (!src.immediate) {
          pending = { index: i, raw: r.value }; // nothing is written until something is really saved
          return result(mig.state, 'migrated-pending', flags);
        }
        // Write only if v9 is still absent, no newer key has appeared and the source is still the text this state was made from.
        var again = [readKey(HEAD)].concat(SOURCES.map(function (s) { return readKey(s.key); }));
        if (again.some(function (a) { return !a.ok; })) return readonly(mig.state, 'verify-failed');
        if (again[0].value !== null || again.slice(1).some(function (a, j) { return j < i ? a.value !== null : (j === i && a.value !== r.value); })) {
          return readonly(mig.state, 'conflict');
        }
        var fail = writeVerified(HEAD, JSON.stringify(mig.state), null);
        if (fail) return readonly(mig.state, fail); // migrated copy shown, nothing persisted
        return result(mig.state, 'migrated');
      }
      return result(fresh(), 'new');
    }

    // 'saved' | 'skipped' (ephemeral: by design) | 'blocked' (readonly/blocked) | 'failed'
    // A write counts as saved only after reading it back. A failed write leaves the mode at 'rw'
    // (V0.1 behaviour: warn the parent and keep playing); the previous good text is put back.
    // Only a valid v9 state is ever written, and only to the v9 key.
    function save(state) {
      if (mode === 'blocked' || mode === 'readonly') return 'blocked';
      if (mode === 'ephemeral') return 'skipped';
      if (!saveRules.validateV9(state)) { lastFail = 'invalid-state'; return 'failed'; }
      var prev = readKey(HEAD);
      // What the key holds now must be known before anything is written: without it a failed read-back
      // could not be undone, and an unreadable key may hold a good save. Touch nothing.
      if (!prev.ok) { lastFail = 'verify-failed'; return 'failed'; }
      // The v9 key was absent when this state was made from an older save. If it exists now, another tab made it.
      if (pending) {
        if (prev.value !== null) { lastFail = 'conflict'; return 'failed'; }
        // The state was made from this older text. If a newer key has appeared since, or the source
        // is gone or different, or it cannot be read to check, do not write: the state stays in
        // memory (same as a failed write).
        for (var j = 0; j <= pending.index; j++) {
          var chk = readKey(SOURCES[j].key);
          if (!chk.ok) { lastFail = 'verify-failed'; return 'failed'; }
          if (j < pending.index ? chk.value !== null : chk.value !== pending.raw) { lastFail = 'conflict'; return 'failed'; }
        }
      }
      var fail = writeVerified(HEAD, JSON.stringify(state), prev.value);
      lastFail = fail;
      if (fail === null) pending = null;
      return fail === null ? 'saved' : 'failed';
    }

    function canSettle() { return mode === 'rw' || mode === 'ephemeral'; }

    // Settles one win through the pure rewards.settleLevelWin and saves it. In readonly/blocked
    // mode nothing is settled, so the guarantee does not depend on the UI.
    function commitWin(state, instance, wrongCount, nowIsoStr) {
      if (!canSettle()) {
        return { state: state, settled: false, coinsGiven: 0, starsGained: 0, level: null, certificate: null, gem: null, chapterDone: null, reason: mode, saved: null };
      }
      var r = rewards.settleLevelWin(state, instance, wrongCount, nowIsoStr);
      r.saved = r.settled ? save(r.state) : null;
      return r;
    }

    // The two story flags. Each is one write of the whole state with only that flag changed (the pure change is gems.js);
    // asking again for a flag that is already set writes nothing. Nothing is written in readonly/blocked mode.
    // Returns { ok, state, saved }: saved is 'saved' | 'unchanged' | 'skipped' (ephemeral) or, when ok is false, the reason.
    function setFlag(state, next) {
      if (mode === 'blocked' || mode === 'readonly') return { ok: false, state: state, saved: mode };
      if (next === state) return { ok: true, state: state, saved: 'unchanged' };
      var res = save(next);
      if (res === 'failed') return { ok: false, state: state, saved: lastFail || 'failed' };
      return { ok: true, state: next, saved: res };
    }
    function markCeremonyDone(state, chapterId) { return setFlag(state, gems.markCeremonyDone(state, chapterId, nowIso())); }
    function markPrologueSeen(state) { return setFlag(state, gems.markPrologueSeen(state)); }

    // Parent action: play on without writing anything. Not allowed for a newer-version save.
    function continueWithoutSaving() {
      if (mode !== 'readonly') return false;
      mode = 'ephemeral';
      return true;
    }

    // Parent action for v1-damaged: start a fresh v9 save. v1 is untouched, so nothing on disk is lost.
    function startFresh() {
      if (!last || !last.actions.startFresh) return { ok: false, reason: 'not-allowed' };
      var cur = readKey(HEAD);
      if (!cur.ok) return { ok: false, reason: 'unavailable' };
      if (cur.value !== null) return { ok: false, reason: 'changed' };
      var fresh = saveRules.freshSaveV9();
      var fail = writeVerified(HEAD, JSON.stringify(fresh), null);
      lastFail = fail;
      if (fail) return { ok: false, reason: fail };
      mode = 'rw';
      result(fresh, 'ok');
      return { ok: true, state: fresh };
    }

    function snapshot() {
      var a = readKey(HEAD), rs = SOURCES.map(function (s) { return readKey(s.key); });
      if (!a.ok || rs.some(function (r) { return !r.ok; })) return null;
      return { raw4: a.value, raws: rawsOf(rs) };
    }

    function sameSnapshot(a, b) {
      return a.raw4 === b.raw4 && a.raws.every(function (x, i) { return x === b.raws[i]; });
    }

    // Read-only step before a rebuild: what would be rebuilt, from which older save, and how it
    // compares with the damaged text field by field. Nothing is written. rebuild() only runs on
    // the snapshot taken here. `defaultRebuild` is false whenever the comparison is not clean:
    // the page then leads with "do not rebuild".
    function rebuildPlan() {
      plan = null;
      if (!last || !last.actions.rebuild || !last.damaged) return { ok: false, reason: 'not-allowed' };
      var snap = snapshot();
      if (!snap) return { ok: false, reason: 'unavailable' };
      var di = last.damaged.index; // -1: the v9 key itself; else the index of the damaged older key
      var cand = candidateFrom(snap.raws, di + 1);
      if (!cand.ok) return { ok: false, reason: 'no-source' };
      var overwrites = di === -1; // a damaged v9 would be replaced; a damaged older key is left alone
      var damagedRaw = overwrites ? snap.raw4 : snap.raws[di];
      if (damagedRaw === null) return { ok: false, reason: 'changed' };
      var cmp = compare(peek(damagedRaw), cand.state);
      plan = { snap: snap };
      return {
        ok: true, source: cand.source, overwrites: overwrites,
        rows: cmp.rows, risk: cmp.risk, defaultRebuild: cmp.risk === 'none'
      };
    }

    // Parent action for a damaged save when an older complete save exists. Order: re-read all keys
    // and stop if anything changed since the plan; keep the damaged v9 text (required, verified);
    // then write the rebuilt v9. Fails closed: any step failing leaves the damaged text where it was.
    // The older keys are never written.
    function rebuild() {
      if (!plan || !last || !last.actions.rebuild || !last.damaged) return { ok: false, reason: 'not-allowed' };
      var snap = snapshot();
      if (!snap) return { ok: false, reason: 'unavailable' };
      if (!sameSnapshot(snap, plan.snap)) { plan = null; return { ok: false, reason: 'changed' }; }
      var cand = candidateFrom(snap.raws, last.damaged.index + 1);
      if (!cand.ok) return { ok: false, reason: 'no-source' };
      if (snap.raw4 !== null) {
        var b = backup(snap.raw4);
        if (!b.ok) return { ok: false, reason: b.reason };
      }
      var fail = writeVerified(HEAD, JSON.stringify(cand.state), snap.raw4);
      lastFail = fail;
      if (fail) {
        var now4 = readKey(HEAD);
        return { ok: false, reason: fail, restored: now4.ok && now4.value === snap.raw4 };
      }
      mode = 'rw';
      pending = null;
      plan = null;
      result(cand.state, 'migrated', { rebuilt: true });
      return { ok: true, state: cand.state, source: cand.source };
    }

    return {
      load: load, save: save, commitWin: commitWin, canSettle: canSettle,
      markCeremonyDone: markCeremonyDone, markPrologueSeen: markPrologueSeen,
      mode: function () { return mode; },
      lastFailure: function () { return lastFail; },
      continueWithoutSaving: continueWithoutSaving, startFresh: startFresh,
      rebuildPlan: rebuildPlan, rebuild: rebuild,
      backup: backup
    };
  }

  return { createSaveStore: createSaveStore, createLocalStorageAdapter: createLocalStorageAdapter, peek: peek };
});
