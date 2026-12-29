'use strict';
// Phase 1: the explorer-v4 key and its load chain (v4, else v3, else v2, else v1).
// The older keys are only read: never written, removed or backed up by this store.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore } = require('../../src/storage/save-store.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const K1 = 'explorer-v1', K2 = 'explorer-v2', K3 = 'explorer-v3', K4 = 'explorer-v9';
const D = '2026-12-20T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const v1raw = (o) => JSON.stringify(Object.assign({ coins: 0, stars: 0, records: [], furniture: [] }, o));
const v2raw = (o) => JSON.stringify(Object.assign(S.freshSaveV2(), o));
const v3obj = (o) => Object.assign(S.freshSaveV3(), o);
const v3raw = (o) => JSON.stringify(v3obj(o));
const v4raw = (o) => JSON.stringify(Object.assign(S.freshSaveV9(), o));
const oldRec = (n) => ({ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-' + n + '-aaaaaa', attempts: 1, date: D });
const writesTo = (a, key) => a.log.filter((e) => (e[0] === 'set' || e[0] === 'remove') && e[1] === key).length;
const anyWrites = (a) => a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length;
const backups = (a) => Object.keys(a.data).filter((k) => k.startsWith(K4 + '-damaged-'));
let clock = 7000000, seq = 0;
const mk = (a, extra) => createSaveStore(a, Object.assign({ now: () => clock++ }, extra));
const inst = (levelId) => { const l = T.getLevel(levelId); seq += 1; return { instanceId: levelId + '@t-' + seq + '-dddddd', levelId, taskId: l.taskId, area: l.area, params: {} }; };

test('v4 present: it wins; v3, v2 and v1 are only read and each raises its own note', () => {
  const raw4 = v4raw({ coins: 20 });
  const a = createMemoryAdapter({ [K4]: raw4, [K3]: v3raw({ coins: 99 }), [K2]: v2raw({ coins: 98 }), [K1]: v1raw({ coins: 97 }) });
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.state.coins, 20);
  assert.deepEqual([r.v1Changed, r.v2Changed, r.v3Changed], [true, true, true]);
  assert.equal(anyWrites(a), 0);
});

test('v3 only: migrated in memory, nothing written until a real save; v3 bytes never change', () => {
  const raw3 = v3raw({ coins: 12, stars: 7, furniture: ['🪴'], records: [oldRec(1)], firstRewards: [FRUIT], certificates: [{ taskId: FRUIT, stars: 3, date: D }] });
  const a = createMemoryAdapter({ [K3]: raw3 });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.mode, 'rw');
  assert.equal(r.state.schemaVersion, 9);
  assert.deepEqual([r.state.coins, r.state.stars], [12, 7]);
  assert.deepEqual(r.state.furniture, ['🪴']);
  assert.deepEqual(r.state.records, [oldRec(1)]);
  assert.deepEqual(r.state.levels, {}, 'level progress starts at 0');
  assert.deepEqual(r.state.certificates, [], 'no certificate is made backwards');
  assert.equal(r.state.migration.v3Fingerprint, S.fingerprint(raw3));
  assert.equal(anyWrites(a), 0);
  assert.equal(K4 in a.data, false);
  mk(a).load(); mk(a).load();
  assert.equal(anyWrites(a), 0, 'browsing twice writes nothing');
  assert.equal(s.save(r.state), 'saved');
  assert.deepEqual(Object.keys(a.data).sort(), [K3, K4]);
  assert.equal(a.data[K3], raw3);
  assert.equal(writesTo(a, K3), 0);
  const again = mk(a).load();
  assert.equal(again.status, 'ok');
  assert.equal(again.v3Changed, false, 'v3 is what the v4 save was made from');
});

test('v3 beats v2 and v1 as the source; v2 and v1 only raise notes', () => {
  const a = createMemoryAdapter({ [K3]: v3raw({ coins: 3 }), [K2]: v2raw({ coins: 50 }), [K1]: v1raw({ coins: 60 }) });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.state.coins, 3);
});

test('v3 changed after the v4 save was made: v3Changed note, v4 stays the truth, nothing merged, v3 never written', () => {
  const a = createMemoryAdapter({ [K3]: v3raw({ coins: 5 }) });
  const s = mk(a); const r0 = s.load(); s.save(r0.state);
  const played = v3raw({ coins: 77, stars: 9 });
  a.data[K3] = played; // an older build played on
  const s2 = mk(a); const r = s2.load();
  assert.equal(r.status, 'ok');
  assert.equal(r.state.coins, 5);
  assert.equal(r.v3Changed, true);
  const w = s2.commitWin(r.state, inst(FRUIT + '.L1'), 0, D);
  assert.equal(w.saved, 'saved');
  assert.equal(a.data[K3], played);
  assert.equal(writesTo(a, K3), 0);
});

test('pending from v3: v3 changed before the first save -> failed/conflict, v4 not created, state stays in memory', () => {
  const a = createMemoryAdapter({ [K3]: v3raw({ coins: 5 }) });
  const s = mk(a); const st = s.load().state;
  const changed = v3raw({ coins: 50 });
  a.data[K3] = changed;
  const w = s.commitWin(st, inst(FRUIT + '.L1'), 0, D);
  assert.equal(w.settled, true, 'settled in memory (V0.1 rule for a failed write)');
  assert.equal(w.saved, 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(K4 in a.data, false);
  assert.equal(a.data[K3], changed);
  assert.equal(mk(a).load().v3Changed, false, 'with no v4 the changed v3 is simply the new source');
});

test('pending from v2: a v3 key that appears before the first save stops the write (a newer source exists)', () => {
  const a = createMemoryAdapter({ [K2]: v2raw({ coins: 5 }) });
  const s = mk(a); const st = s.load().state;
  a.data[K3] = v3raw({ coins: 60 });
  const w = s.commitWin(st, inst(FRUIT + '.L1'), 0, D);
  assert.equal(w.saved, 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(K4 in a.data, false);
});

test('pending from v3: v3 unreadable at the first save -> failed/verify-failed, nothing written', () => {
  const a = createMemoryAdapter({ [K3]: v3raw({ coins: 5 }) });
  const s = mk(a); const st = s.load().state;
  a.fail.getKeys = [K3];
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'verify-failed');
  assert.equal(K4 in a.data, false);
});

test('v4 appears in another tab before our first write -> conflict, the other tab\'s v4 is left alone', () => {
  const a = createMemoryAdapter({ [K3]: v3raw({ coins: 5 }) });
  const s = mk(a); const st = s.load().state;
  const other = v4raw({ coins: 30 });
  a.data[K4] = other;
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(a.data[K4], other);
});

test('v1 direct path: a v3 key appearing before the write stops it (readonly conflict), nothing written', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }] }) });
  let armed = true;
  const orig = a.get;
  a.get = (k) => { const v = orig(k); if (armed && k === K1) { armed = false; a.data[K3] = v3raw({ coins: 9 }); } return v; };
  const r = mk(a).load();
  assert.equal(r.mode, 'readonly');
  assert.equal(r.reason, 'conflict');
  assert.equal(K4 in a.data, false);
  assert.equal(writesTo(a, K1), 0);
});

test('v1 only: migrates straight to v4 and writes at once; v1 never written', () => {
  const raw1 = v1raw({ coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }] });
  const a = createMemoryAdapter({ [K1]: raw1 });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated');
  assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
  assert.deepEqual(r.state.migration, { v1Fingerprint: S.fingerprint(raw1), v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, v7Fingerprint: null, v8Fingerprint: null, at: r.state.migration.at });
  assert.equal(writesTo(a, K1), 0);
});

test('v4 future (schemaVersion 5) or v3 under the v3 key claiming a newer version: blocked, nothing written or read into the game', () => {
  for (const files of [{ [K4]: JSON.stringify({ schemaVersion: 10, coins: 99 }) }, { [K3]: JSON.stringify({ schemaVersion: 10, coins: 99 }) }]) {
    const a = createMemoryAdapter(files);
    const s = mk(a);
    const r = s.load();
    assert.equal(r.status, 'blocked');
    assert.equal(r.mode, 'blocked');
    assert.equal(r.state.coins, 0);
    assert.equal(s.save(r.state), 'blocked');
    assert.equal(anyWrites(a), 0);
  }
});

test('v4 or v3 with unknown fields: readonly unsupported, kept as it is', () => {
  for (const files of [{ [K4]: v4raw({ extra: 1 }) }, { [K3]: v3raw({ extra: 1 }) }]) {
    const a = createMemoryAdapter(files);
    const s = mk(a);
    const r = s.load();
    assert.equal(r.reason, 'unsupported');
    assert.equal(r.mode, 'readonly');
    assert.equal(s.save(S.freshSaveV9()), 'blocked');
    assert.equal(anyWrites(a), 0);
  }
});

test('v3 key holding another shape (v4 text, v2 text, broken) is a damaged v3, never accepted', () => {
  for (const raw of [v4raw(), v2raw(), '{bad']) {
    const a = createMemoryAdapter({ [K3]: raw });
    const r = mk(a).load();
    assert.equal(r.reason, 'v3-damaged');
    assert.equal(r.mode, 'readonly');
    assert.equal(a.data[K3], raw);
    assert.equal(anyWrites(a), 0);
  }
});

test('damaged v3, no v4: rebuild only from a complete v2 or v1; it writes v4 only and leaves v3 alone, with no backup', () => {
  for (const [extra, want, src] of [[{}, false], [{ [K2]: v2raw({ coins: 4 }) }, true, 'v2'], [{ [K1]: v1raw({ coins: 2 }) }, true, 'v1'], [{ [K2]: '{bad' }, false]]) {
    const a = createMemoryAdapter(Object.assign({ [K3]: '{bad' }, extra));
    const s = mk(a);
    const r = s.load();
    assert.equal(r.reason, 'v3-damaged');
    assert.equal(r.actions.rebuild, want);
    if (!want) continue;
    const p = s.rebuildPlan();
    assert.equal(p.ok, true);
    assert.equal(p.source, src);
    assert.equal(p.overwrites, false, 'a damaged older key is not overwritten');
    assert.equal(anyWrites(a), 0, 'planning writes nothing');
    const b = s.rebuild();
    assert.equal(b.ok, true);
    assert.equal(a.data[K3], '{bad');
    assert.equal(backups(a).length, 0);
    assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
    assert.equal(writesTo(a, K3), 0);
  }
});

test('damaged v4 with a complete v3: rebuild plan prefers v3, backs the damaged text up, writes v4, leaves v3 as it is', () => {
  const raw3 = v3raw({ coins: 5, stars: 2 });
  const damaged = '{"schemaVersion":4,"coins":';
  const a = createMemoryAdapter({ [K4]: damaged, [K3]: raw3, [K2]: v2raw({ coins: 1 }) });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.reason, 'v9-damaged');
  assert.equal(r.actions.rebuild, true);
  const p = s.rebuildPlan();
  assert.equal(p.source, 'v3');
  assert.equal(p.overwrites, true);
  assert.deepEqual(p.rows.map((x) => x.field), ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'gems', 'tree']);
  const b = s.rebuild();
  assert.equal(b.ok, true);
  assert.equal(b.source, 'v3');
  assert.equal(JSON.parse(a.data[K4]).coins, 5);
  assert.equal(a.data[K3], raw3);
  assert.deepEqual(backups(a).map((k) => a.data[k]), [damaged]);
});

test('rebuild warns when the damaged v4 text holds level progress the older save cannot give back', () => {
  const damaged = JSON.stringify(Object.assign(S.freshSaveV9(), { coins: 9, levels: { [FRUIT + '.L1']: { bestStars: 3, coinsEarned: 5 } }, migration: 'broken' }));
  const a = createMemoryAdapter({ [K4]: damaged, [K3]: v3raw({ coins: 9 }) });
  const s = mk(a); s.load();
  const p = s.rebuildPlan();
  assert.equal(p.risk, 'loss');
  assert.equal(p.defaultRebuild, false);
  assert.equal(p.rows.find((x) => x.field === 'levels').status, 'loss');
});

test('rebuild stops when any key changed since the plan, and the plan is single use', () => {
  const a = createMemoryAdapter({ [K4]: '{bad', [K3]: v3raw({ coins: 5 }) });
  const s = mk(a); s.load(); s.rebuildPlan();
  a.data[K3] = v3raw({ coins: 6 });
  assert.deepEqual(s.rebuild(), { ok: false, reason: 'changed' });
  assert.equal(a.data[K4], '{bad');
  assert.equal(s.rebuild().reason, 'not-allowed');
});

test('save refuses anything but a valid v4 (a v3 state is invalid-state), writes nothing', () => {
  const a = createMemoryAdapter();
  const s = mk(a); s.load();
  assert.equal(s.save(S.freshSaveV3()), 'failed');
  assert.equal(s.lastFailure(), 'invalid-state');
  assert.equal(s.save(Object.assign(S.freshSaveV9(), { levels: { nope: { bestStars: 1, coinsEarned: 1 } } })), 'failed');
  assert.equal(anyWrites(a), 0);
});

test('commitWin: a failed round (3 wrong) writes nothing and changes nothing, in every mode', () => {
  const a = createMemoryAdapter();
  const s = mk(a); const st = s.load().state;
  a.log.length = 0;
  const w = s.commitWin(st, inst(FRUIT + '.L1'), 3, D);
  assert.equal(w.settled, false);
  assert.equal(w.reason, 'failed');
  assert.equal(w.saved, null);
  assert.equal(anyWrites(a), 0);
  const eph = mk(createMemoryAdapter({ [K4]: '{bad' }));
  const st2 = eph.load().state; eph.continueWithoutSaving();
  assert.equal(eph.commitWin(st2, inst(FRUIT + '.L1'), 3, D).settled, false);
});

test('commitWin in readonly and blocked mode: nothing settles', () => {
  for (const files of [{ [K4]: '{bad' }, { [K4]: JSON.stringify({ schemaVersion: 5 }) }]) {
    const a = createMemoryAdapter(files);
    const s = mk(a); const st = s.load().state;
    const w = s.commitWin(st, inst(FRUIT + '.L1'), 0, D);
    assert.equal(w.settled, false);
    assert.equal(w.coinsGiven, 0);
    assert.equal(anyWrites(a), 0);
  }
});

test('four 3-star levels through the store make exactly one certificate, saved with the last level', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  let st = s.load().state;
  const ids = T.levelIdsOf(FRUIT);
  for (let k = 0; k < 3; k++) {
    const w = s.commitWin(st, inst(ids[k]), 0, D);
    assert.equal(w.saved, 'saved');
    assert.equal(w.certificate, null);
    st = w.state;
  }
  assert.deepEqual(JSON.parse(a.data[K4]).certificates, []);
  const last = s.commitWin(st, inst(ids[3]), 0, D);
  assert.deepEqual(last.certificate, { taskId: FRUIT, change: 'new' });
  const stored = JSON.parse(a.data[K4]);
  assert.deepEqual(stored.certificates, [{ taskId: FRUIT, date: D }]);
  assert.equal(stored.coins, 20);
  assert.equal(S.classify(stored), 'v9');
});

test('failed write during a win: settled in memory, reported failed, a later save stores the whole state; reload shows nothing persisted', () => {
  const a = createMemoryAdapter();
  const s = mk(a); const st = s.load().state;
  a.fail.set = true;
  const w = s.commitWin(st, inst(FRUIT + '.L1'), 0, D);
  assert.equal(w.settled, true);
  assert.equal(w.saved, 'failed');
  a.fail.set = false;
  assert.equal(mk(a).load().state.coins, 0);
  assert.equal(s.save(w.state), 'saved');
  assert.equal(JSON.parse(a.data[K4]).coins, 5);
});

test('unreadable v4 key = storage not usable: ephemeral, nothing written', () => {
  const a = createMemoryAdapter();
  a.fail.getKeys = [K4];
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'unavailable');
  assert.equal(r.mode, 'ephemeral');
  assert.equal(s.save(r.state), 'skipped');
});

test('no v4 and an unreadable v3 or v2: readonly read-failed (an older save may exist)', () => {
  for (const key of [K3, K2]) {
    const a = createMemoryAdapter({ [K1]: v1raw({ coins: 3 }) });
    a.fail.getKeys = [key];
    const r = mk(a).load();
    assert.equal(r.reason, 'read-failed', key);
    assert.equal(r.mode, 'readonly');
    assert.equal(anyWrites(a), 0);
  }
});

test('a valid v4 is not hidden by unreadable older keys', () => {
  const a = createMemoryAdapter({ [K4]: v4raw({ coins: 4 }), [K3]: v3raw() });
  a.fail.getKeys = [K3, K2, K1];
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.state.coins, 4);
});

// Known limit, documented in SPEC section 7: the checks before the first K4 write and the write itself are not
// one atomic step. These tests describe what happens today; they do not ask for it to be removed.
test('KNOWN LIMIT: another tab creates K4 between the last check and our first write -> our write replaces it (not detected)', () => {
  const raw3 = v3raw({ coins: 4 });
  const a = createMemoryAdapter({ [K3]: raw3 });
  const s = mk(a);
  assert.equal(s.load().status, 'migrated-pending');
  const other = v4raw({ coins: 77 });
  // another tab writes K4 right after our check that K4 is absent, before our set
  a.fail.afterGet = (kk, data) => { data[K4] = other; };
  a.log.length = 0;
  const res = s.save(Object.assign(S.freshSaveV9(), { coins: 9 }));
  assert.equal(res, 'saved', 'the race is not seen: the store believes its write is the first');
  assert.equal(JSON.parse(a.data[K4]).coins, 9, 'the other tab\'s K4 was replaced');
  assert.equal(a.data[K3], raw3, 'the older key is still untouched');
});

test('KNOWN LIMIT: a write landing after our read-back is not detected either; the older keys stay untouched', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load();
  assert.equal(s.save(Object.assign(S.freshSaveV9(), { coins: 1 })), 'saved');
  a.data[K4] = v4raw({ coins: 50 });                 // another tab, a moment after our verified write
  assert.equal(s.save(Object.assign(S.freshSaveV9(), { coins: 2 })), 'saved');
  assert.equal(JSON.parse(a.data[K4]).coins, 2, 'last writer wins; there is no merge');
  assert.equal(a.log.filter((e) => e[0] === 'set' && e[1] !== K4).length, 0);
});

