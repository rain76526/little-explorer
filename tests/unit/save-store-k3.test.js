'use strict';
// Step 2-4: the explorer-v3 key and its load chain (v3, else v2, else v1), and the rebuild guard.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore, peek } = require('../../src/storage/save-store.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const K1 = 'explorer-v1', K2 = 'explorer-v2', K4 = 'explorer-v9', K3 = 'explorer-v3';
const D = '2026-12-19T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const v1raw = (o) => JSON.stringify(Object.assign({ coins: 0, stars: 0, records: [], furniture: [] }, o));
const v2obj = (o) => Object.assign({ schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null }, o);
const v2raw = (o) => JSON.stringify(v2obj(o));
const v4obj = (o) => Object.assign(S.freshSaveV9(), o);
const v4raw = (o) => JSON.stringify(v4obj(o));
const rec = (n, attempts) => ({ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-' + n + '-aaaaaa', attempts: attempts || 1, date: D });
const writesTo = (a, key) => a.log.filter((e) => (e[0] === 'set' || e[0] === 'remove') && e[1] === key).length;
const anyWrites = (a) => a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length;
const damagedKeys = (a) => Object.keys(a.data).filter((k) => k.startsWith(K4 + '-damaged-'));
let clock = 5000000;
const mk = (a, extra) => createSaveStore(a, Object.assign({ now: () => clock++ }, extra));
const inst = (taskId, n) => { const levelId = taskId + '.L1', l = T.getLevel(levelId); return { instanceId: levelId + '@t-' + (n || 1) + '-bbbbbb', levelId, taskId, area: l.area, params: {} }; };

// ---------- load order ----------
test('v3 present: it wins, v2 and v1 are only read; an older key changed later is only a note', () => {
  const raw3 = v4raw({ coins: 20, stars: 3 });
  const a = createMemoryAdapter({ [K4]: raw3, [K2]: v2raw({ coins: 99 }), [K1]: v1raw({ coins: 98 }) });
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.state.coins, 20);
  assert.equal(r.v2Changed, true, 'a v2 file exists that this v3 never came from');
  assert.equal(r.v1Changed, true);
  assert.equal(anyWrites(a), 0);
});

test('v3 made from v2: later rewrite of v2 by an older build -> v2Changed, v3 stays the truth, v2 never written', () => {
  const raw2 = v2raw({ coins: 5, stars: 1, records: [rec(1)], firstRewards: [FRUIT] });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const s = mk(a);
  const r0 = s.load();
  assert.equal(r0.status, 'migrated-pending');
  assert.equal(r0.v2Changed, false);
  assert.equal(s.save(r0.state), 'saved');
  assert.equal(a.data[K2], raw2);
  a.data[K2] = v2raw({ coins: 50, stars: 9 }); // the old build played on
  const s2 = mk(a);
  const r = s2.load();
  assert.equal(r.status, 'ok');
  assert.equal(r.state.coins, 5, 'v3 is the truth, nothing merged');
  assert.equal(r.v2Changed, true);
  const w = s2.commitWin(r.state, inst('logic.pattern.abab'), 0, D);
  assert.equal(w.saved, 'saved');
  assert.equal(writesTo(a, K2), 0);
  assert.equal(a.data[K2], v2raw({ coins: 50, stars: 9 }));
});

test('v3 made from v2 and v2 untouched: no changed flags', () => {
  const a = createMemoryAdapter({ [K2]: v2raw({ coins: 5 }) });
  const s = mk(a);
  s.save(s.load().state);
  const r = mk(a).load();
  assert.equal(r.v2Changed, false);
  assert.equal(r.v1Changed, false);
});

test('v2 only: migrated in memory, NOTHING is written until a real save; reading changes no byte of v2', () => {
  const raw2 = v2raw({ coins: 5, stars: 1, records: [rec(1)], firstRewards: [FRUIT], furniture: ['a'] });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.mode, 'rw');
  assert.equal(r.state.schemaVersion, 9);
  assert.deepEqual(r.state.certificates, []);
  assert.deepEqual(r.state.levels, {});
  assert.equal(r.state.coins, 5);
  assert.equal(anyWrites(a), 0);
  assert.equal(a.data[K2], raw2);
  assert.equal(K4 in a.data, false);
});

test('v2 only: browsing twice, then the first real save writes v3 only (v2 set/remove = 0, bytes equal)', () => {
  const raw2 = v2raw({ coins: 5, stars: 1, records: [rec(1)], firstRewards: [FRUIT] });
  const a = createMemoryAdapter({ [K2]: raw2, [K1]: v1raw() });
  mk(a).load();
  const s = mk(a);
  const r = s.load();
  assert.equal(anyWrites(a), 0);
  const w = s.commitWin(r.state, inst('logic.pattern.abab'), 0, D);
  assert.equal(w.saved, 'saved');
  assert.equal(writesTo(a, K2), 0);
  assert.equal(writesTo(a, K1), 0);
  assert.equal(a.data[K2], raw2);
  assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
  assert.equal(mk(a).load().status, 'ok');
});

test('v2 only: failed first write leaves v2 intact and the state pending, a retry then works', () => {
  const raw2 = v2raw({ coins: 5 });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const s = mk(a);
  const st = s.load().state;
  a.fail.setKeys = [K4];
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'write-failed');
  assert.equal(a.data[K2], raw2);
  assert.equal(K4 in a.data, false);
  a.fail.setKeys = null;
  assert.equal(s.save(st), 'saved');
  assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
});

test('v2 only: read-back mismatch on the first write removes the bad v3, v2 intact', () => {
  const raw2 = v2raw({ coins: 5 });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const s = mk(a);
  const st = s.load().state;
  a.fail.corruptAfterSet = [K4];
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'verify-failed');
  assert.equal(K4 in a.data, false);
  assert.equal(a.data[K2], raw2);
});

test('v2 only: another tab creates v3 before our first save -> failed conflict, theirs is kept', () => {
  const a = createMemoryAdapter({ [K2]: v2raw({ coins: 5 }) });
  const s = mk(a);
  const st = s.load().state;
  const theirs = v4raw({ coins: 77 });
  a.data[K4] = theirs;
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(a.data[K4], theirs);
});

test('v2 migration keeps the v1 fingerprint of the v2 note, so v1Changed still works', () => {
  const raw1 = v1raw({ coins: 5, records: [{ area: 'math', attempts: 1, date: D }] });
  const a = createMemoryAdapter({ [K1]: raw1 });
  mk(a).load(); // old shape: simulate a v2 save made by the previous build
  const v1fp = S.fingerprint(raw1);
  const raw2 = v2raw({ coins: 5, firstRewards: [FRUIT], migration: { v1Fingerprint: v1fp, at: D } });
  const b = createMemoryAdapter({ [K1]: raw1, [K2]: raw2 });
  const s = mk(b);
  const r = s.load();
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.v1Changed, false);
  assert.equal(r.state.migration.v1Fingerprint, v1fp);
  b.data[K1] = v1raw({ coins: 9 });
  assert.equal(mk(b).load().v1Changed, true);
});

test('v1 only: migrates straight to v3 (v1 and v2 never written), note has the v1 fingerprint only', () => {
  const raw1 = v1raw({ coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }] });
  const a = createMemoryAdapter({ [K1]: raw1 });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated');
  assert.equal(r.state.schemaVersion, 9);
  assert.deepEqual(r.state.levels, {});
  assert.equal(r.state.migration.v1Fingerprint, S.fingerprint(raw1));
  assert.equal(r.state.migration.v2Fingerprint, null);
  assert.equal(writesTo(a, K1), 0);
  assert.equal(writesTo(a, K2), 0);
  assert.equal(a.data[K1], raw1);
});

test('v1 migrated, later an older build creates v2 -> v2Changed note, v3 stays', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5 }) });
  mk(a).load();
  a.data[K2] = v2raw({ coins: 40 });
  const r = mk(a).load();
  assert.equal(r.v2Changed, true);
  assert.equal(r.state.coins, 5);
});

// ---------- unusable states ----------
test('v3 damaged: readonly v4-damaged, original untouched, rebuild offered only if v2 or v1 is complete', () => {
  for (const [extra, want] of [[{}, false], [{ [K1]: '{bad' }, false], [{ [K1]: v1raw() }, true], [{ [K2]: v2raw() }, true], [{ [K2]: '{bad' }, false]]) {
    const a = createMemoryAdapter(Object.assign({ [K4]: '{bad' }, extra));
    const s = mk(a);
    const r = s.load();
    assert.equal(r.reason, 'v9-damaged');
    assert.equal(r.mode, 'readonly');
    assert.equal(r.actions.rebuild, want, JSON.stringify(Object.keys(extra)));
    assert.equal(a.data[K4], '{bad');
    assert.equal(s.save(S.freshSaveV9()), 'blocked');
    assert.equal(anyWrites(a), 0);
  }
});

test('v3 key holding another shape (v2 text, v1 text, broken certificates) is damaged, never accepted or overwritten', () => {
  for (const raw of [v2raw(), v1raw(), v4raw({ certificates: [{ taskId: FRUIT, date: D }] })]) {
    const a = createMemoryAdapter({ [K4]: raw });
    const r = mk(a).load();
    assert.equal(r.reason, 'v9-damaged');
    assert.equal(a.data[K4], raw);
  }
});

test('v3 future / unsupported: blocked or readonly, kept, zero writes', () => {
  const fut = JSON.stringify({ schemaVersion: 10, coins: 1 });
  const a = createMemoryAdapter({ [K4]: fut, [K2]: v2raw() });
  const s = mk(a);
  assert.equal(s.load().status, 'blocked');
  assert.equal(anyWrites(a), 0);
  const uns = v4raw({ avatar: 'x' });
  const b = createMemoryAdapter({ [K4]: uns });
  assert.equal(mk(b).load().reason, 'unsupported');
  assert.equal(anyWrites(b), 0);
});

test('v3 absent, v2 future -> blocked; v2 unsupported -> readonly; nothing written', () => {
  const a = createMemoryAdapter({ [K2]: JSON.stringify({ schemaVersion: 10 }), [K1]: v1raw() });
  assert.equal(mk(a).load().status, 'blocked');
  assert.equal(anyWrites(a), 0);
  const b = createMemoryAdapter({ [K2]: v2raw({ avatar: 'x' }), [K1]: v1raw() });
  assert.equal(mk(b).load().reason, 'unsupported');
  assert.equal(anyWrites(b), 0);
});

test('v3 absent, v2 damaged: readonly v2-damaged, rebuild only from a complete v1', () => {
  const a = createMemoryAdapter({ [K2]: '{bad', [K1]: v1raw({ coins: 5 }) });
  const r = mk(a).load();
  assert.equal(r.reason, 'v2-damaged');
  assert.equal(r.actions.rebuild, true);
  const b = createMemoryAdapter({ [K2]: '{bad' });
  assert.equal(mk(b).load().actions.rebuild, false);
});

test('v3 absent, v2 unreadable (storage error on that key) -> read-failed, not "new"', () => {
  const a = createMemoryAdapter();
  a.fail.getKeys = [K2];
  const r = mk(a).load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'read-failed');
});

test('v3 valid but v2 unreadable -> loads normally (no changed note)', () => {
  const a = createMemoryAdapter({ [K4]: v4raw({ coins: 4 }) });
  a.fail.getKeys = [K2];
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.v2Changed, false);
});

test('startFresh (v1 damaged, no v2, no v3): writes v3 only; refuses if v3 appeared meanwhile', () => {
  const a = createMemoryAdapter({ [K1]: '{bad' });
  const s = mk(a);
  s.load();
  const theirs = v4raw({ coins: 3 });
  a.data[K4] = theirs;
  assert.deepEqual(s.startFresh(), { ok: false, reason: 'changed' });
  assert.equal(a.data[K4], theirs);
  delete a.data[K4];
  assert.equal(s.startFresh().ok, true);
  assert.equal(writesTo(a, K1), 0);
  assert.equal(writesTo(a, K2), 0);
});

// ---------- save refuses invalid state ----------
test('save: a state that breaks the v3 rules is never written (certificate without first reward)', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load();
  const bad = v4obj({ certificates: [{ taskId: FRUIT, stars: 3, date: D }] });
  assert.equal(s.save(bad), 'failed');
  assert.equal(s.lastFailure(), 'invalid-state');
  assert.equal(anyWrites(a), 0);
  assert.equal(s.save(Object.assign(S.freshSaveV2(), { coins: 1 })), 'failed', 'a v2-shaped state is not v3');
  assert.equal(anyWrites(a), 0);
});

// ---------- peek ----------
test('peek: reads what it can, marks the rest unreadable, never throws', () => {
  const p = peek(JSON.stringify({ coins: 5, stars: 'x', furniture: ['b', 'a'], records: [{ area: 'math', attempts: 2, taskId: FRUIT, instanceId: 'i', date: D }], firstRewards: [FRUIT] }));
  assert.equal(p.readable, true);
  assert.deepEqual(p.fields.coins, { ok: true, value: 5 });
  assert.equal(p.fields.stars.ok, false);
  assert.deepEqual(p.fields.furniture.value, ['a', 'b']);
  assert.equal(p.fields.records.value.length, 1);
  assert.deepEqual(p.fields.certificates, { ok: true, value: [] }, 'a v2 file has none by design');
  for (const raw of ['{bad', 'null', '[]', '"x"', '']) assert.equal(peek(raw).readable, false);
  assert.equal(peek(JSON.stringify({ certificates: 'x' })).fields.certificates.ok, false);
  assert.equal(peek(JSON.stringify({ records: [1] })).fields.records.ok, false);
});

// ---------- rebuild plan and rebuild ----------
const damaged3 = (o) => JSON.stringify(Object.assign({ schemaVersion: 4, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, migration: null, extraBreak: 'x', certificates2: 1 }, o, { schemaVersion: 4, migration: 'broken' }));
const planOf = (a) => { const s = mk(a); s.load(); return { s, p: s.rebuildPlan() }; };

test('rebuildPlan: nothing is written; rows cover coins, stars, furniture, records, levels, certificates, placements', () => {
  const a = createMemoryAdapter({ [K4]: damaged3({ coins: 5 }), [K1]: v1raw({ coins: 5 }) });
  const { p } = planOf(a);
  assert.equal(p.ok, true);
  assert.deepEqual(p.rows.map((r) => r.field), ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'gems', 'tree']);
  assert.equal(anyWrites(a), 0);
  assert.equal(p.overwrites, true);
  assert.equal(p.source, 'v1');
});

test('rebuildPlan: damaged copy has nothing more than the rebuilt one -> risk none, default rebuild allowed', () => {
  const a = createMemoryAdapter({ [K4]: damaged3({ coins: 5, stars: 1, furniture: ['a'] }), [K2]: v2raw({ coins: 9, stars: 3, furniture: ['a', 'b'] }) });
  const { p } = planOf(a);
  assert.equal(p.source, 'v2', 'a valid v2 is preferred over v1');
  assert.equal(p.risk, 'none');
  assert.equal(p.defaultRebuild, true);
  assert.equal(p.rows.find((r) => r.field === 'coins').status, 'candidate-more');
});

test('rebuildPlan: damaged copy has more coins than the rebuilt one -> risk loss, no default', () => {
  const a = createMemoryAdapter({ [K4]: damaged3({ coins: 50 }), [K1]: v1raw({ coins: 5 }) });
  const { p } = planOf(a);
  assert.equal(p.risk, 'loss');
  assert.equal(p.defaultRebuild, false);
  assert.equal(p.rows.find((r) => r.field === 'coins').status, 'loss');
});

test('rebuildPlan: each field can be the one that loses (stars, furniture, records, levels, certificates, placements)', () => {
  const base = { [K1]: v1raw() };
  const cases = {
    stars: { stars: 4 },
    furniture: { furniture: ['z'] },
    records: { records: [rec(1)] },
    levels: { levels: { [FRUIT + '.L1']: { bestStars: 2, coinsEarned: 3 } } },
    certificates: { certificates: [{ taskId: FRUIT, date: D }] },
    placements: { placements: { bed: 'bed-blue' } }
  };
  for (const [field, o] of Object.entries(cases)) {
    const a = createMemoryAdapter(Object.assign({ [K4]: damaged3(o) }, base));
    const { p } = planOf(a);
    assert.equal(p.rows.find((r) => r.field === field).status, 'loss', field);
    assert.equal(p.risk, 'loss', field);
  }
});

test('rebuildPlan: same counts but different records (instanceId / attempts / date) are still a loss', () => {
  const v1 = v1raw({ records: [{ area: 'math', attempts: 1, date: D }] });
  const raw3 = damaged3({ records: [{ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D }] });
  const { p } = planOf(createMemoryAdapter({ [K4]: raw3, [K1]: v1 }));
  assert.equal(p.rows.find((r) => r.field === 'records').status, 'loss', 'counts equal (1 vs 1) but the records differ');
  const v2 = v2raw({ records: [rec(1, 1)], firstRewards: [FRUIT] });
  for (const other of [{ ...rec(1, 1), attempts: 2 }, { ...rec(1, 1), date: 'x' }, rec(2, 1)]) {
    const { p: q } = planOf(createMemoryAdapter({ [K4]: damaged3({ records: [other] }), [K2]: v2 }));
    assert.equal(q.rows.find((r) => r.field === 'records').status, 'loss', JSON.stringify(other));
  }
  const { p: same } = planOf(createMemoryAdapter({ [K4]: damaged3({ records: [rec(1, 1)] }), [K2]: v2 }));
  assert.equal(same.rows.find((r) => r.field === 'records').status, 'same');
});

test('rebuildPlan: a field that cannot be read, or an unreadable file, is risk unknown, no default', () => {
  const a = createMemoryAdapter({ [K4]: JSON.stringify({ coins: 5, stars: 'x' }), [K1]: v1raw({ coins: 5 }) });
  const { p } = planOf(a);
  assert.equal(p.risk, 'unknown');
  assert.equal(p.defaultRebuild, false);
  assert.equal(p.rows.find((r) => r.field === 'stars').status, 'unreadable');
  const b = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw() });
  const { p: q } = planOf(b);
  assert.equal(q.risk, 'unknown');
  assert.equal(q.defaultRebuild, false);
});

test('rebuildPlan: refuses when rebuild is not on offer or storage cannot be read', () => {
  const a = createMemoryAdapter({ [K4]: v4raw() });
  const s = mk(a);
  s.load();
  assert.deepEqual(s.rebuildPlan(), { ok: false, reason: 'not-allowed' });
  const b = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw() });
  const t = mk(b);
  t.load();
  b.fail.getKeys = [K2];
  assert.deepEqual(t.rebuildPlan(), { ok: false, reason: 'unavailable' });
});

test('rebuild: needs a plan first; with one it keeps the damaged text, writes v3 only, v2 and v1 untouched', () => {
  const raw1 = v1raw({ coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }] });
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: raw1 });
  const s = mk(a);
  s.load();
  assert.deepEqual(s.rebuild(), { ok: false, reason: 'not-allowed' });
  assert.equal(a.data[K4], '{bad');
  s.rebuildPlan();
  const r = s.rebuild();
  assert.equal(r.ok, true);
  assert.equal(r.source, 'v1');
  assert.equal(s.mode(), 'rw');
  assert.equal(damagedKeys(a).length, 1);
  assert.equal(a.data[damagedKeys(a)[0]], '{bad', 'backup is the damaged text, byte for byte');
  assert.equal(a.data[K1], raw1);
  assert.equal(writesTo(a, K1), 0);
  assert.equal(writesTo(a, K2), 0);
  assert.equal(mk(a).load().status, 'ok');
  assert.deepEqual(s.rebuild(), { ok: false, reason: 'not-allowed' }, 'the plan is used up');
});

test('rebuild: v3 absent and v2 damaged -> v3 written from v1, damaged v2 left where it is, no backup needed', () => {
  const a = createMemoryAdapter({ [K2]: '{bad', [K1]: v1raw({ coins: 5 }) });
  const s = mk(a);
  s.load();
  const p = s.rebuildPlan();
  assert.equal(p.overwrites, false);
  assert.equal(s.rebuild().ok, true);
  assert.equal(a.data[K2], '{bad');
  assert.equal(writesTo(a, K2), 0);
  assert.equal(damagedKeys(a).length, 0);
});

test('rebuild: aborts when v3, v2 or v1 changed after the plan', () => {
  const setups = [
    (a) => { a.data[K4] = '{bad2'; },
    (a) => { a.data[K2] = v2raw({ coins: 1 }); },
    (a) => { a.data[K1] = v1raw({ coins: 77 }); },
    (a) => { delete a.data[K1]; }
  ];
  for (const change of setups) {
    const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw({ coins: 5 }) });
    const s = mk(a);
    s.load();
    s.rebuildPlan();
    change(a);
    const before = JSON.stringify(a.data);
    assert.deepEqual(s.rebuild(), { ok: false, reason: 'changed' });
    assert.equal(JSON.stringify(a.data), before, 'nothing written on abort');
    assert.deepEqual(s.rebuild(), { ok: false, reason: 'not-allowed' }, 'the page must ask again');
  }
});

test('rebuild: a new plan replaces the old snapshot', () => {
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw({ coins: 5 }) });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  a.data[K1] = v1raw({ coins: 6 });
  assert.equal(s.rebuildPlan().ok, true);
  assert.equal(s.rebuild().ok, true);
});

test('rebuild: backup already there with different text -> abort, damaged v3 untouched, no wrong backup trusted', () => {
  const key = K4 + '-damaged-' + S.fingerprint('{bad');
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw(), [key]: 'WRONG' });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  assert.deepEqual(s.rebuild(), { ok: false, reason: 'backup-mismatch' });
  assert.equal(a.data[K4], '{bad');
  assert.equal(a.data[key], 'WRONG');
  assert.equal(s.mode(), 'readonly');
});

test('rebuild: same damaged text backed up before is reused (ok)', () => {
  const key = K4 + '-damaged-' + S.fingerprint('{bad');
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw(), [key]: '{bad' });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  assert.equal(s.rebuild().ok, true);
  assert.equal(a.data[key], '{bad');
});

test('rebuild: backup room full (3 other damaged texts) -> refused, nothing pruned, damaged v3 untouched', () => {
  const pre = {};
  for (const t of ['a1', 'b22', 'c333']) pre[K4 + '-damaged-' + S.fingerprint(t)] = t;
  const a = createMemoryAdapter(Object.assign({ [K4]: '{bad', [K1]: v1raw() }, pre));
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  assert.deepEqual(s.rebuild(), { ok: false, reason: 'backup-full' });
  assert.equal(a.data[K4], '{bad');
  assert.equal(damagedKeys(a).length, 3);
  assert.equal(a.log.filter((e) => e[0] === 'remove').length, 0);
});

test('rebuild: backup cannot be written -> damaged v3 untouched', () => {
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw() });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  a.fail.set = true;
  assert.deepEqual(s.rebuild(), { ok: false, reason: 'backup-failed' });
  assert.equal(a.data[K4], '{bad');
});

test('rebuild: v3 write fails (quota) -> damaged text still in v3 and in the backup, readonly stays', () => {
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw() });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  a.fail.setKeys = [K4];
  a.fail.setError = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
  const r = s.rebuild();
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'quota');
  assert.equal(a.data[K4], '{bad');
  assert.equal(a.data[damagedKeys(a)[0]], '{bad');
  assert.equal(s.mode(), 'readonly');
});

test('rebuild: read-back mismatch restores the damaged text', () => {
  const a = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw() });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  a.fail.corruptAfterSet = [K4];
  a.fail.corruptTimes = 1;
  const r = s.rebuild();
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'verify-failed');
  assert.equal(r.restored, true);
  assert.equal(a.data[K4], '{bad');
});

test('rebuild result: levels and certificates start empty and rebuilt state is valid v4', () => {
  const a = createMemoryAdapter({ [K4]: '{bad', [K2]: v2raw({ coins: 5, firstRewards: [FRUIT] }) });
  const s = mk(a);
  s.load();
  s.rebuildPlan();
  const r = s.rebuild();
  assert.equal(S.validateV9(r.state), true);
  assert.deepEqual(r.state.certificates, []);
  assert.deepEqual(r.state.levels, {});
  assert.equal(r.source, 'v2');
});

// ---------- rewards through the store (step 2-4) ----------
test('commitWin: first win saves coins, stars and the level together; the stored text reads back as valid v4', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const w = s.commitWin(s.load().state, inst(FRUIT), 1, D);
  assert.equal(w.saved, 'saved');
  const stored = JSON.parse(a.data[K4]);
  assert.equal(S.classify(stored), 'v9');
  assert.deepEqual([stored.coins, stored.stars], [3, 2]);
  assert.deepEqual(stored.levels, { [FRUIT + '.L1']: { bestStars: 2, coinsEarned: 3 } });
  assert.deepEqual(stored.certificates, []);
});

test('commitWin: a failed round (3 wrong) writes nothing and changes nothing, in every mode', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const st = s.load().state;
  const before = anyWrites(a);
  const w = s.commitWin(st, inst(FRUIT), 3, D);
  assert.equal(w.settled, false);
  assert.equal(w.reason, 'failed');
  assert.equal(w.saved, null);
  assert.equal(w.state, st);
  assert.equal(anyWrites(a), before);
  s.continueWithoutSaving(); // not readonly: stays rw
  assert.equal(s.mode(), 'rw');
});

test('commitWin: readonly and blocked give no certificate, no coins and no writes, even for a perfect round', () => {
  const ro = createMemoryAdapter({ [K4]: '{bad' });
  const s1 = mk(ro);
  const st1 = s1.load().state;
  const w1 = s1.commitWin(st1, inst(FRUIT), 0, D);
  assert.deepEqual([w1.settled, w1.reason, w1.certificate === undefined || w1.certificate === null], [false, 'readonly', true]);
  assert.equal(w1.state, st1);
  assert.equal(anyWrites(ro), 0);
  const bl = createMemoryAdapter({ [K4]: JSON.stringify({ schemaVersion: 10 }) });
  const s2 = mk(bl);
  const st2 = s2.load().state;
  const w2 = s2.commitWin(st2, inst(FRUIT), 0, D);
  assert.deepEqual([w2.settled, w2.reason], [false, 'blocked']);
  assert.equal(anyWrites(bl), 0);
});

test('commitWin: ephemeral settles in memory, writes nothing', () => {
  const a = createMemoryAdapter({ [K4]: '{bad' });
  const s = mk(a);
  const st = s.load().state;
  s.continueWithoutSaving();
  const w = s.commitWin(st, inst(FRUIT), 0, D);
  assert.equal(w.settled, true);
  assert.equal(w.saved, 'skipped');
  assert.deepEqual(w.level, { levelId: FRUIT + '.L1', bestStars: 3, previousBest: 0, improved: true, coinsEarned: 5 });
  assert.equal(anyWrites(a), 0);
});

test('failed write, reload, same task again: the first reward shows up again on screen but only one is ever persisted', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const st = s.load().state;
  a.fail.set = true;
  const w1 = s.commitWin(st, inst(FRUIT, 1), 0, D);
  assert.equal(w1.saved, 'failed');
  assert.equal(w1.coinsGiven, 5, 'shown on screen');
  a.fail.set = false;
  const s2 = mk(a); // page reload: the failed progress is gone
  const st2 = s2.load().state;
  assert.equal(st2.coins, 0);
  const w2 = s2.commitWin(st2, inst(FRUIT, 2), 0, D);
  assert.equal(w2.saved, 'saved');
  assert.equal(w2.coinsGiven, 5, 'first reward again on screen');
  const stored = JSON.parse(a.data[K4]);
  assert.equal(stored.coins, 5, 'persistent result: one reward, never two');
  assert.deepEqual(stored.levels, { [FRUIT + '.L1']: { bestStars: 3, coinsEarned: 5 } });
  assert.equal(stored.records.length, 1);
});

test('older v2 save with a claimed first reward: no level progress carries over, the first level win pays in full', () => {
  const raw2 = v2raw({ coins: 5, stars: 1, records: [rec(1)], firstRewards: [FRUIT] });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const s = mk(a);
  const w = s.commitWin(s.load().state, inst(FRUIT, 2), 1, D);
  assert.equal(w.saved, 'saved');
  assert.equal(w.coinsGiven, 3, '2 stars pay 3 coins');
  const stored = JSON.parse(a.data[K4]);
  assert.deepEqual([stored.coins, stored.stars], [8, 3], 'old coins and stars are kept');
  assert.deepEqual(stored.certificates, []);
  assert.equal('firstRewards' in stored, false);
  assert.equal(a.data[K2], raw2);
});

// ---------- the source must still be what it was at the first write (review round 3) ----------
test('pending v2: v2 changed before the first save -> failed/conflict, v3 not created, state stays in memory, v2Changed shows on reload', () => {
  const raw2 = v2raw({ coins: 5, firstRewards: [FRUIT] });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const s = mk(a);
  const st = s.load().state;
  const changed = v2raw({ coins: 50 });
  a.data[K2] = changed; // an older build played on
  const w = s.commitWin(st, inst(FRUIT), 0, D);
  assert.equal(w.settled, true, 'settled in memory (V0.1 rule for a failed write)');
  assert.equal(w.saved, 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(K4 in a.data, false);
  assert.equal(a.data[K2], changed);
  assert.equal(writesTo(a, K2), 0);
  assert.equal(s.mode(), 'rw');
  const r = mk(a).load(); // reload: the changed v2 is read and migrated again
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.state.coins, 50);
});

test('pending v2: v2 deleted or unreadable at the first save -> failed, nothing written', () => {
  const a = createMemoryAdapter({ [K2]: v2raw({ coins: 5 }) });
  const s = mk(a);
  const st = s.load().state;
  delete a.data[K2];
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  const b = createMemoryAdapter({ [K2]: v2raw({ coins: 5 }) });
  const t = mk(b);
  const st2 = t.load().state;
  b.fail.getKeys = [K2];
  assert.equal(t.save(st2), 'failed');
  assert.equal(t.lastFailure(), 'verify-failed');
  assert.equal(K4 in b.data, false);
  assert.equal(anyWrites(b), 0);
});

test('pending v2: v2 unchanged -> the write still goes through; after a failed conflict, putting the text back lets a retry succeed', () => {
  const raw2 = v2raw({ coins: 5 });
  const a = createMemoryAdapter({ [K2]: raw2 });
  const s = mk(a);
  const st = s.load().state;
  a.data[K2] = 'x';
  assert.equal(s.save(st), 'failed');
  a.data[K2] = raw2;
  assert.equal(s.save(st), 'saved');
  assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
  assert.equal(a.data[K2], raw2);
});

test('pending v2: another tab creates v3 first -> conflict, theirs kept (also when v2 was changed)', () => {
  const a = createMemoryAdapter({ [K2]: v2raw({ coins: 5 }) });
  const s = mk(a);
  const st = s.load().state;
  a.data[K4] = v4raw({ coins: 9 });
  assert.equal(s.save(st), 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(a.data[K4], v4raw({ coins: 9 }));
});

// wraps an adapter so that `hook` runs right after the first read of `key`
const afterFirstRead = (a, key, hook) => {
  let done = false;
  const get = a.get;
  a.get = (k) => { const v = get(k); if (!done && k === key) { done = true; hook(); } return v; };
  return a;
};

test('v1 direct migration: v1 changed between the read and the write -> readonly conflict, v3 not written, v1 is the new text', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5, records: [{ area: 'math', attempts: 1, date: D }] }) });
  const changed = v1raw({ coins: 77 });
  afterFirstRead(a, K1, () => { a.data[K1] = changed; });
  const r = mk(a).load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'conflict');
  assert.equal(K4 in a.data, false);
  assert.equal(a.data[K1], changed);
  assert.equal(anyWrites(a), 0);
  assert.equal(mk(a).load().state.coins, 77, 'the next load migrates the current v1');
});

test('v1 direct migration: v3 created by another tab between read and write -> readonly conflict, theirs kept', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5 }) });
  const theirs = v4raw({ coins: 9 });
  afterFirstRead(a, K1, () => { a.data[K4] = theirs; });
  const r = mk(a).load();
  assert.equal(r.reason, 'conflict');
  assert.equal(a.data[K4], theirs);
  assert.equal(anyWrites(a), 0);
});

test('v1 direct migration: v1 or v3 unreadable at the write check -> readonly, nothing written', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5 }) });
  let n = 0;
  const get = a.get;
  a.get = (k) => { if (k === K1 && ++n === 2) throw new Error('get denied'); return get(k); };
  const r = mk(a).load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'verify-failed');
  assert.equal(anyWrites(a), 0);
});
