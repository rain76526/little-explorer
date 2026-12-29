'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore } = require('../../src/storage/save-store.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const K1 = 'explorer-v1', K2 = 'explorer-v2', K4 = 'explorer-v9', K3 = 'explorer-v3';
const D = '2026-12-18T00:00:00.000Z';
const row = (area, attempts) => ({ area, attempts: attempts || 1, date: D });
const v1obj = (o) => Object.assign({ coins: 0, stars: 0, records: [], furniture: [] }, o);
const v1raw = (o) => JSON.stringify(v1obj(o));
const inst = (taskId, n) => { const levelId = taskId + '.L1', l = T.getLevel(levelId); return { instanceId: levelId + '@t-' + (n || 1) + '-bbbbbb', levelId, taskId, area: l.area, params: {} }; };
const backups = (a) => Object.keys(a.data).filter((k) => k.startsWith(K4 + '-damaged-')).sort();
const writesTo = (a, key) => a.log.filter((e) => (e[0] === 'set' || e[0] === 'remove') && e[1] === key).length;
const rb = (s) => { s.rebuildPlan(); return s.rebuild(); };
let clock = 1000000;
const mk = (adapter, extra) => createSaveStore(adapter, Object.assign({ now: () => clock++ }, extra));

// ---------- basics ----------
test('nothing stored: status new, fresh v2 state, mode rw, nothing written yet', () => {
  const a = createMemoryAdapter();
  const r = mk(a).load();
  assert.equal(r.status, 'new');
  assert.equal(r.mode, 'rw');
  assert.deepEqual(r.state, S.freshSaveV9());
  assert.deepEqual(a.data, {});
});

test('v2 written then loaded next time (round trip), only the v2 key is written', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load();
  const st = Object.assign(S.freshSaveV9(), { coins: 5, stars: 1, records: [{ area: 'math', taskId: 'math.count.fruit', instanceId: 'math.count.fruit@t-1-aaaaaa', attempts: 1, date: D }] });
  assert.equal(s.save(st), 'saved');
  assert.deepEqual(Object.keys(a.data), [K4]);
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.state, st);
});

// ---------- migration ----------
test('v1 only: migrates to v2, v1 text byte-equal and never written/removed (adapter log)', () => {
  const raw = v1raw({ coins: 5, stars: 1, records: [row('math')], furniture: ['x'] });
  const a = createMemoryAdapter({ [K1]: raw });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated');
  assert.equal(r.mode, 'rw');
  assert.equal(r.state.coins, 5);
  assert.deepEqual(r.state.levels, {});
  assert.equal(a.data[K1], raw);
  assert.equal(writesTo(a, K1), 0);
  assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
});

test('v2 write after migration: next load reads v2 (status ok) without migrating again', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ records: [row('story')] }) });
  mk(a).load();
  const before = a.data[K4];
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(a.data[K4], before);
  assert.equal(r.v1Changed, false);
});

test('migration write fails with quota: readonly + reason quota, v1 byte-equal, nothing persisted', () => {
  const raw = v1raw({ coins: 5, stars: 1, records: [row('story')] });
  const a = createMemoryAdapter({ [K1]: raw });
  a.fail.setKeys = [K4];
  a.fail.setError = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.mode, 'readonly');
  assert.equal(r.reason, 'quota');
  assert.equal(r.state.coins, 5, 'migrated copy is shown, not persisted');
  assert.equal(a.data[K1], raw);
  assert.equal(K4 in a.data, false);
  assert.equal(s.save(r.state), 'blocked');
});

test('migration write fails (other error): reason write-failed', () => {
  const a = createMemoryAdapter({ [K1]: v1raw() });
  a.fail.setKeys = [K4];
  assert.equal(mk(a).load().reason, 'write-failed');
});

test('migration write "succeeds" but read-back differs: readonly verify-failed, bad v2 removed, v1 intact', () => {
  const raw = v1raw({ records: [row('math')] });
  const a = createMemoryAdapter({ [K1]: raw });
  a.fail.corruptAfterSet = [K4];
  const r = mk(a).load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'verify-failed');
  assert.equal(K4 in a.data, false);
  assert.equal(a.data[K1], raw);
});

test('readonly after failed migration: reload later migrates once (no level progress was made, nothing was persisted)', () => {
  const raw = v1raw({ coins: 5, stars: 1, records: [row('story')] });
  const a = createMemoryAdapter({ [K1]: raw });
  a.fail.setKeys = [K4];
  const s = mk(a);
  const r = s.load();
  assert.equal(s.commitWin(r.state, inst('story.sequence.wash-hands'), 0, D).settled, false);
  a.fail.setKeys = null;
  const r2 = mk(a).load();
  assert.equal(r2.status, 'migrated');
  assert.equal(r2.state.coins, 5, 'the blocked win left no trace');
  assert.deepEqual(r2.state.levels, {});
});

test('v1 get throws: unavailable, ephemeral (old behaviour: play in memory with a warning)', () => {
  const a = createMemoryAdapter();
  a.fail.get = true;
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'unavailable');
  assert.equal(r.mode, 'ephemeral');
  assert.equal(s.save(r.state), 'skipped');
});

test('v1 damaged (no v2): readonly v1-damaged, v1 untouched, startFresh offered; startFresh writes v2 only', () => {
  const a = createMemoryAdapter({ [K1]: '{bad' });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.reason, 'v1-damaged');
  assert.equal(r.actions.startFresh, true);
  assert.equal(r.actions.rebuild, false);
  const f = s.startFresh();
  assert.equal(f.ok, true);
  assert.equal(s.mode(), 'rw');
  assert.equal(a.data[K1], '{bad');
  assert.equal(writesTo(a, K1), 0);
  assert.equal(S.classify(JSON.parse(a.data[K4])), 'v9');
});

// ---------- v2 present but unusable ----------
test('1: v2 damaged + v1 complete: readonly v2-damaged, original kept, NOT overwritten, NOT auto-backed-up-and-replaced', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5, stars: 1, records: [row('math')] }), [K4]: '{bad' });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.reason, 'v9-damaged');
  assert.equal(r.mode, 'readonly');
  assert.equal(r.actions.rebuild, true);
  assert.equal(a.data[K4], '{bad');
  assert.equal(writesTo(a, K4), 0);
  assert.equal(s.save(S.freshSaveV9()), 'blocked');
  assert.equal(a.data[K4], '{bad');
});

test('1: rebuild from v1: damaged v2 text goes to a backup first, then v2 is rebuilt; v1 untouched', () => {
  const raw1 = v1raw({ coins: 5, stars: 1, records: [row('math')] });
  const a = createMemoryAdapter({ [K1]: raw1, [K4]: '{bad' });
  const s = mk(a);
  s.load();
  const r = rb(s);
  assert.equal(r.ok, true);
  assert.equal(r.state.coins, 5);
  assert.equal(s.mode(), 'rw');
  assert.equal(backups(a).map((k) => a.data[k])[0], '{bad');
  assert.equal(a.data[K1], raw1);
  assert.equal(writesTo(a, K1), 0);
  assert.equal(mk(a).load().status, 'ok');
});

test('1: rebuild fails closed when the backup cannot be written: damaged v2 untouched', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a);
  s.load();
  a.fail.set = true;
  const r = rb(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'backup-failed');
  assert.equal(a.data[K4], '{bad');
  assert.equal(s.mode(), 'readonly');
});

test('1: rebuild: backup ok but v2 write fails (quota): damaged text still in K4 and in the backup', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a);
  s.load();
  a.fail.setKeys = [K4];
  a.fail.setError = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
  const r = rb(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'quota');
  assert.equal(a.data[K4], '{bad');
  assert.equal(backups(a).map((k) => a.data[k])[0], '{bad');
  assert.equal(s.mode(), 'readonly');
});

test('1: rebuild: read-back mismatch restores the damaged text', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a);
  s.load();
  a.fail.corruptAfterSet = [K4];
  a.fail.corruptTimes = 1; // the first v2 write reads back wrong; the restore of the damaged text works
  const r = rb(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'verify-failed');
  assert.equal(a.data[K4], '{bad');
});

test('1: v2 damaged and v1 absent or broken: no rebuild offered, v2 kept, only continue-without-saving', () => {
  for (const extra of [{}, { [K1]: '{bad' }]) {
    const a = createMemoryAdapter(Object.assign({ [K4]: '{bad' }, extra));
    const s = mk(a);
    const r = s.load();
    assert.equal(r.reason, 'v9-damaged');
    assert.equal(r.actions.rebuild, false);
    assert.equal(r.actions.startFresh, false);
    assert.deepEqual(rb(s), { ok: false, reason: 'not-allowed' });
    assert.deepEqual(s.startFresh(), { ok: false, reason: 'not-allowed' });
    assert.equal(a.data[K4], '{bad');
  }
});

test('1: a v1-shaped file under the v2 key is treated as damaged v2 (not silently accepted)', () => {
  const a = createMemoryAdapter({ [K4]: v1raw({ coins: 3 }) });
  assert.equal(mk(a).load().reason, 'v9-damaged');
});

test('4: v2 with unknown top-level field: unsupported readonly, kept as is, no rebuild/startFresh/backup', () => {
  const raw = JSON.stringify(Object.assign(S.freshSaveV9(), { avatarVariant: 'girl' }));
  const a = createMemoryAdapter({ [K4]: raw, [K1]: v1raw() });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'unsupported');
  assert.equal(r.actions.rebuild, false);
  assert.equal(r.actions.startFresh, false);
  assert.equal(a.data[K4], raw);
  assert.equal(backups(a).length, 0);
  assert.equal(s.save(r.state), 'blocked');
  assert.equal(writesTo(a, K4), 0);
});

test('5: future schema: blocked, nothing read into the game, save blocked, zero writes, raw kept', () => {
  const raw = JSON.stringify({ schemaVersion: 10, coins: 99, whatever: true });
  const a = createMemoryAdapter({ [K4]: raw, [K1]: v1raw() });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'blocked');
  assert.equal(r.mode, 'blocked');
  assert.equal(r.reason, 'future');
  assert.equal(r.state.coins, 0, 'future data is not loaded into the game state');
  assert.equal(s.save(r.state), 'blocked');
  assert.equal(s.continueWithoutSaving(), false, 'a parent cannot override a newer-version block');
  assert.equal(s.mode(), 'blocked');
  assert.equal(a.data[K4], raw);
  assert.equal(a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length, 0);
});

// ---------- readonly / ephemeral enforced below the UI ----------
test('5: readonly -> commitWin does not settle and does not touch the adapter (not only a UI check)', () => {
  const a = createMemoryAdapter({ [K4]: '{bad' });
  const s = mk(a);
  const r = s.load();
  const before = a.log.length;
  const w = s.commitWin(r.state, inst('math.count.fruit'), 0, D);
  assert.equal(w.settled, false);
  assert.equal(w.reason, 'readonly');
  assert.equal(w.state, r.state);
  assert.equal(a.log.slice(before).filter((e) => e[0] === 'set' || e[0] === 'remove').length, 0);
});

test('5: blocked -> commitWin does not settle', () => {
  const a = createMemoryAdapter({ [K4]: JSON.stringify({ schemaVersion: 10 }) });
  const s = mk(a);
  const r = s.load();
  const w = s.commitWin(r.state, inst('math.count.fruit'), 0, D);
  assert.equal(w.settled, false);
  assert.equal(w.reason, 'blocked');
});

test('continueWithoutSaving (readonly -> ephemeral): wins settle in memory, nothing is ever written', () => {
  const raw = '{bad';
  const a = createMemoryAdapter({ [K4]: raw, [K1]: v1raw({ records: [row('story')] }) });
  const s = mk(a);
  let st = s.load().state;
  assert.equal(s.continueWithoutSaving(), true);
  assert.equal(s.mode(), 'ephemeral');
  const w = s.commitWin(st, inst('math.count.fruit'), 0, D);
  assert.equal(w.settled, true);
  assert.equal(w.saved, 'skipped');
  assert.equal(w.state.coins, 5);
  assert.equal(a.data[K4], raw);
  assert.equal(a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length, 0);
  // a reload goes back to readonly: the in-memory progress is gone, which the UI text says
  const r2 = mk(a).load();
  assert.equal(r2.mode, 'readonly');
  assert.equal(r2.state.coins, 0);
});

test('normal mode: commitWin settles and saves; duplicate instance is refused and not saved twice', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  let st = s.load().state;
  const i = inst('logic.pattern.abab');
  const w1 = s.commitWin(st, i, 0, D);
  assert.equal(w1.settled, true);
  assert.equal(w1.saved, 'saved');
  assert.equal(JSON.parse(a.data[K4]).coins, 5);
  const w2 = s.commitWin(w1.state, i, 0, D);
  assert.equal(w2.settled, false);
  assert.equal(w2.reason, 'duplicate');
  assert.equal(JSON.parse(a.data[K4]).coins, 5);
});

test('normal mode: a failed write during play is reported as failed and play continues in memory with a warning. This is the V0.1 behaviour (develop: save() catches the error and calls warnSave(), the game goes on); kept on purpose, see review item 1', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const st = s.load().state;
  a.fail.set = true;
  const w = s.commitWin(st, inst('math.count.fruit'), 0, D);
  assert.equal(w.settled, true);
  assert.equal(w.saved, 'failed');
});

// ---------- 2: dual-key divergence ----------
test('2: v1 unchanged after migration -> v1Changed false', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ records: [row('math')] }) });
  mk(a).load();
  assert.equal(mk(a).load().v1Changed, false);
});

test('2: old build writes v1 after migration -> v1Changed true; v2 is NOT merged or changed', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5, stars: 1, records: [row('math')] }) });
  mk(a).load();
  const v2raw = a.data[K4];
  a.data[K1] = v1raw({ coins: 10, stars: 2, records: [row('math'), row('math')] }); // old build played on
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.v1Changed, true);
  assert.equal(r.state.coins, 5, 'new build keeps showing v2 progress');
  assert.equal(a.data[K4], v2raw);
});

test('2: v2 -> v1 -> v2 cycles: flag stays on, v2 numbers follow only new-build play, v1 numbers only old-build play', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ coins: 5, stars: 1, records: [row('math')] }) });
  let s = mk(a);
  let st = s.load().state;
  st = s.commitWin(st, inst('math.count.fruit', 1), 0, D).state; // new build: first win of fruit L1 with 3 stars: 5 + 5 coins, 1 + 3 stars
  const oldPlay = (coins, stars, n) => { a.data[K1] = v1raw({ coins, stars, records: Array.from({ length: n }, () => row('math')) }); };
  oldPlay(10, 2, 2); // old build: 10/2 (its own count)
  s = mk(a); let r = s.load();
  assert.equal(r.v1Changed, true);
  assert.deepEqual([r.state.coins, r.state.stars], [10, 4], 'new build numbers, not the old build ones');
  r.state = s.commitWin(r.state, inst('math.count.fruit', 2), 0, D).state; // new build: replay, still 10 coins, 7 stars
  oldPlay(15, 3, 3); // old build again
  s = mk(a); r = s.load();
  assert.equal(r.v1Changed, true);
  assert.deepEqual([r.state.coins, r.state.stars], [10, 7]);
  assert.equal(r.state.records.length, 3);
  assert.deepEqual(r.state.levels, { 'math.count.fruit.L1': { bestStars: 3, coinsEarned: 5 } });
});

test('2: v2 created fresh (no v1 then), old build later creates v1 -> flagged as changed', () => {
  const a = createMemoryAdapter();
  const s = mk(a); s.load(); s.save(S.freshSaveV9());
  a.data[K1] = v1raw({ coins: 5, stars: 1, records: [row('math')] });
  assert.equal(mk(a).load().v1Changed, true);
});

test('2: v1 removed after migration -> not flagged', () => {
  const a = createMemoryAdapter({ [K1]: v1raw({ records: [row('math')] }) });
  mk(a).load();
  delete a.data[K1];
  assert.equal(mk(a).load().v1Changed, false);
});

// ---------- backups of a damaged save (never pruned, never overwritten) ----------
test('3: backup key comes from the text, the same text is stored once, ok:true both times', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const b1 = s.backup('{bad');
  assert.equal(b1.ok, true);
  assert.equal(b1.key, K4 + '-damaged-' + S.fingerprint('{bad'));
  assert.equal(a.data[b1.key], '{bad');
  assert.deepEqual(s.backup('{bad'), { ok: true, key: b1.key });
  assert.equal(backups(a).length, 1);
});

test('3: an existing backup key holding different text stops the backup (backup-mismatch), nothing overwritten', () => {
  const a = createMemoryAdapter({ [K4 + '-damaged-' + S.fingerprint('{bad')]: 'SOMETHING ELSE' });
  const r = mk(a).backup('{bad');
  assert.deepEqual(r, { ok: false, reason: 'backup-mismatch' });
  assert.equal(a.data[K4 + '-damaged-' + S.fingerprint('{bad')], 'SOMETHING ELSE');
});

test('3: never pruned: the 4th different damaged text is refused (backup-full), the first three stay', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  for (const t of ['a1', 'b22', 'c333']) assert.equal(s.backup(t).ok, true);
  assert.deepEqual(s.backup('d4444'), { ok: false, reason: 'backup-full' });
  assert.deepEqual(backups(a).map((k) => a.data[k]).sort(), ['a1', 'b22', 'c333']);
  assert.equal(a.log.filter((e) => e[0] === 'remove').length, 0);
});

test('3: backup that reads back wrong is failed and its leftover is removed', () => {
  const a = createMemoryAdapter();
  const key = K4 + '-damaged-' + S.fingerprint('abc');
  a.fail.corruptAfterSet = [key];
  assert.deepEqual(mk(a).backup('abc'), { ok: false, reason: 'backup-failed' });
  assert.equal(key in a.data, false);
});

test('3: backup write or read throwing is backup-failed', () => {
  const a = createMemoryAdapter();
  a.fail.set = true;
  assert.deepEqual(mk(a).backup('x'), { ok: false, reason: 'backup-failed' });
  const b = createMemoryAdapter();
  b.fail.keys = true;
  assert.deepEqual(mk(b).backup('x'), { ok: false, reason: 'backup-failed' });
});

test('keys of older builds (v1 backups, v2 keys) are never touched by the v3 backup', () => {
  const a = createMemoryAdapter({ [K1 + '-backup-1']: 'o1', [K2 + '-backup-2']: 'o2' });
  const s = mk(a);
  for (const t of ['x0', 'x1', 'x2', 'x3']) s.backup(t);
  assert.equal(a.data[K1 + '-backup-1'], 'o1');
  assert.equal(a.data[K2 + '-backup-2'], 'o2');
});

// ---------- misc ----------
test('SAVE-02: store works with any adapter exposing get/set/remove/keys', () => {
  const calls = [];
  const adapter = {
    get: () => { calls.push('get'); return null; },
    set: () => { calls.push('set'); },
    remove: () => {}, keys: () => []
  };
  const s = createSaveStore(adapter);
  s.load(); s.save(S.freshSaveV9());
  // load reads both keys; save reads the previous text, writes, reads back (this fake never stores, so it also tries to restore)
  assert.deepEqual(calls.slice(0, 2), ['get', 'get']);
  assert.ok(calls.includes('set'));
  assert.ok(calls.every((c) => ['get', 'set', 'remove', 'keys'].includes(c)));
});

test('write failure during play (quota): save returns failed and does not throw', () => {
  const a = createMemoryAdapter();
  const s = mk(a); s.load();
  a.fail.set = true;
  assert.equal(s.save(S.freshSaveV9()), 'failed');
});

// ---------- review fixes (Codex review of b9b75ab) ----------
test('review 1: a write that reads back wrong is reported as failed and the previous good save is put back', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const st = s.load().state;
  assert.equal(s.save(st), 'saved');
  const good = a.data[K4];
  const next = Object.assign({}, st, { coins: 5, stars: 1 });
  a.fail.corruptAfterSet = [K4];
  a.fail.corruptTimes = 1;
  assert.equal(s.save(next), 'failed');
  assert.equal(a.data[K4], good, 'old save restored, not left half-written');
});

test('review 1: corrupt write with nothing stored before: the bad text is removed', () => {
  const a = createMemoryAdapter();
  const s = mk(a); s.load();
  a.fail.corruptAfterSet = [K4];
  assert.equal(s.save(S.freshSaveV9()), 'failed');
  assert.equal(K4 in a.data, false);
});

test('review 1: corrupt write and the restore also fails: still reported failed, never throws', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load(); s.save(S.freshSaveV9());
  a.fail.corruptAfterSet = [K4];
  a.fail.remove = true;
  assert.doesNotThrow(() => s.save(Object.assign(S.freshSaveV9(), { coins: 5 })));
});

test('review 1 (cost of the alternative, documented): after a failed write the store stays rw, so a later successful save stores the whole state', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  let st = s.load().state;
  a.fail.set = true;
  const w1 = s.commitWin(st, inst('math.count.fruit', 1), 0, D);
  assert.equal(w1.saved, 'failed');
  assert.equal(s.mode(), 'rw');
  a.fail.set = false;
  const w2 = s.commitWin(w1.state, inst('math.count.fruit', 2), 0, D);
  assert.equal(w2.saved, 'saved');
  const stored = JSON.parse(a.data[K4]);
  assert.equal(stored.coins, 5, 'first reward once, the failed save did not make a second one');
  assert.equal(stored.stars, 6);
  assert.equal(stored.records.length, 2);
});

test('review 2: K4 valid but reading K1 throws -> normal load, not a fresh ephemeral state', () => {
  const a = createMemoryAdapter();
  const s0 = mk(a); s0.load();
  s0.save(Object.assign(S.freshSaveV9(), { coins: 15, stars: 3 }));
  const b = createMemoryAdapter({ [K4]: a.data[K4] });
  b.fail.getKeys = [K1];
  const r = mk(b).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.mode, 'rw');
  assert.equal(r.state.coins, 15);
  assert.equal(r.v1Changed, false, 'cannot tell, so no claim');
});

test('review 2: K4 absent and K1 unreadable -> readonly read-failed (an old save may exist), nothing written', () => {
  const b = createMemoryAdapter({ [K1]: v1raw({ coins: 5 }) });
  b.fail.getKeys = [K1];
  const s = mk(b);
  const r = s.load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'read-failed');
  assert.equal(r.actions.continueWithoutSaving, true);
  assert.equal(r.actions.startFresh, false);
  assert.equal(K4 in b.data, false);
  assert.equal(b.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length, 0);
});

test('review 2: K4 damaged and K1 unreadable -> v2-damaged without rebuild', () => {
  const b = createMemoryAdapter({ [K4]: '{bad', [K1]: v1raw() });
  b.fail.getKeys = [K1];
  const r = mk(b).load();
  assert.equal(r.reason, 'v9-damaged');
  assert.equal(r.actions.rebuild, false);
});

test('review 2: K4 read throwing is still "storage unavailable" (V0.1 behaviour)', () => {
  const b = createMemoryAdapter();
  b.fail.getKeys = [K4];
  const r = mk(b).load();
  assert.equal(r.status, 'unavailable');
  assert.equal(r.mode, 'ephemeral');
});

test('review 3: a v1 file the old validator accepts (record without date, odd area) still migrates; v1 stays byte-equal', () => {
  const raw = JSON.stringify({ coins: 10, stars: 2, records: [{ area: 'math', attempts: 1 }, { area: 'mystery', attempts: 2, date: D }], furniture: [] });
  const a = createMemoryAdapter({ [K1]: raw });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated');
  assert.equal(r.state.coins, 10);
  assert.equal(r.state.stars, 2);
  assert.equal(r.state.records.length, 1, 'the unknown-area row is left out of v2; v1 keeps it');
  assert.equal(r.state.records[0].date, '');
  assert.equal(a.data[K1], raw);
});

test('review 4: rebuild verify failure and remove() also failing: damaged text is put back by overwriting, K4 === original', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a); s.load();
  a.fail.corruptAfterSet = [K4];
  a.fail.corruptTimes = 1;
  a.fail.remove = true;
  const r = rb(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'verify-failed');
  assert.equal(r.restored, true);
  assert.equal(a.data[K4], '{bad');
  assert.equal(s.mode(), 'readonly');
});

test('review 4: rebuild where even the restore fails: reported restored:false, stays readonly, backup holds the original', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a); s.load();
  a.fail.corruptAfterSet = [K4];
  a.fail.remove = true;
  const r = rb(s);
  assert.equal(r.ok, false);
  assert.equal(r.restored, false);
  assert.equal(s.mode(), 'readonly');
  assert.equal(backups(a).map((k) => a.data[k]).includes('{bad'), true);
  // next load: the leftover is just another damaged v2, still recoverable from v1
  a.fail.corruptAfterSet = null; a.fail.remove = false;
  const r2 = mk(a).load();
  assert.equal(r2.reason, 'v9-damaged');
  assert.equal(r2.actions.rebuild, true);
});

test('review 5 (kept as is, behaviour pinned): after v1Changed the new build keeps writing v2 only and never touches v1', () => {
  const raw = v1raw({ coins: 5, stars: 1, records: [row('math')] });
  const a = createMemoryAdapter({ [K1]: raw });
  mk(a).load();
  const changed = v1raw({ coins: 50, stars: 9, records: [row('math')] });
  a.data[K1] = changed;
  const s = mk(a);
  const r = s.load();
  assert.equal(r.v1Changed, true);
  const w = s.commitWin(r.state, inst('math.count.fruit'), 0, D);
  assert.equal(w.saved, 'saved');
  assert.equal(JSON.parse(a.data[K4]).coins, 10);
  assert.equal(JSON.parse(a.data[K4]).stars, 4);
  assert.equal(a.data[K1], changed);
  assert.equal(mk(a).load().v1Changed, true, 'the note keeps showing on every load');
});

// ---------- second review round: restore must be a compare-and-swap, and never act on an unknown state ----------
test('round2-1: verify fails, then another tab writes before we restore -> no restore, failed + conflict', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load(); s.save(S.freshSaveV9());
  const newer = JSON.stringify(Object.assign(S.freshSaveV9(), { coins: 40, stars: 8 }));
  // our write reads back wrong; right after that read another tab writes `newer`
  a.fail.corruptAfterSet = [K4];
  a.fail.corruptTimes = 1;
  a.fail.afterGet = (k, data) => { if (k === K4) data[K4] = newer; };
  // the hook must fire on the verify read, not the earlier prev read, so arm it after prev is read:
  const origGet = a.get;
  let reads = 0;
  a.get = (k) => { reads++; if (reads === 1) { const h = a.fail.afterGet; a.fail.afterGet = null; const v = origGet(k); a.fail.afterGet = h; return v; } return origGet(k); };
  const r = s.save(Object.assign(S.freshSaveV9(), { coins: 5 }));
  assert.equal(r, 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(a.data[K4], newer, 'the newer data is left alone');
});

test('round2-1: no conflict -> lastFailure is verify-failed and the previous text is restored (unchanged behaviour)', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load(); s.save(S.freshSaveV9());
  const good = a.data[K4];
  a.fail.corruptAfterSet = [K4]; a.fail.corruptTimes = 1;
  assert.equal(s.save(Object.assign(S.freshSaveV9(), { coins: 5 })), 'failed');
  assert.equal(s.lastFailure(), 'verify-failed');
  assert.equal(a.data[K4], good);
});

test('round2-1: a good save clears lastFailure', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load();
  a.fail.corruptAfterSet = [K4]; a.fail.corruptTimes = 1;
  s.save(S.freshSaveV9());
  assert.equal(s.lastFailure(), 'verify-failed');
  assert.equal(s.save(S.freshSaveV9()), 'saved');
  assert.equal(s.lastFailure(), null);
});

test('round2-1: rebuild: another tab writes between our bad read-back and the restore -> conflict, damaged text NOT written back over it', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a); s.load();
  const newer = JSON.stringify(Object.assign(S.freshSaveV9(), { coins: 40, stars: 8 }));
  a.fail.corruptAfterSet = [K4]; a.fail.corruptTimes = 1;
  const origSet = a.set;
  a.set = (k, v) => { origSet(k, v); if (k === K4) a.fail.afterGet = (kk, data) => { if (kk === K4) data[K4] = newer; }; };
  const r = rb(s);
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'conflict');
  assert.equal(r.restored, false);
  assert.equal(a.data[K4], newer);
});

const anyWrites = (a) => a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length;
test('round2-2: the current K4 cannot be read -> nothing is written at all, the good save stays', () => {
  for (const corrupt of [false, true]) {
    const a = createMemoryAdapter();
    const s = mk(a);
    s.load(); s.save(S.freshSaveV9());
    const existing = a.data[K4];
    a.log.length = 0;
    a.fail.getThrowOnce = K4;              // the read before the write throws once; set itself would work
    if (corrupt) { a.fail.corruptAfterSet = [K4]; a.fail.corruptTimes = 1; }
    assert.equal(s.save(Object.assign(S.freshSaveV9(), { coins: 5 })), 'failed');
    assert.equal(s.lastFailure(), 'verify-failed');
    assert.equal(anyWrites(a), 0, 'no set, no remove (corrupt=' + corrupt + ')');
    assert.equal(a.data[K4], existing, 'K4 bytes unchanged');
    a.fail.corruptAfterSet = null;
    assert.equal(s.save(Object.assign(S.freshSaveV9(), { coins: 5 })), 'saved', 'the next save works once the key can be read');
  }
});

// ---------- lastFailure must not outlive the situation it described ----------
const failOnce = (a) => { a.fail.corruptAfterSet = [K4]; a.fail.corruptTimes = 1; };

test('lastFailure is cleared by load()', () => {
  const a = createMemoryAdapter();
  const s = mk(a); s.load();
  failOnce(a);
  assert.equal(s.save(S.freshSaveV9()), 'failed');
  assert.equal(s.lastFailure(), 'verify-failed');
  s.load();
  assert.equal(s.lastFailure(), null);
});

test('startFresh(): a failed attempt records its reason, a later success clears it', () => {
  const a = createMemoryAdapter({ [K1]: '{bad' });
  const s = mk(a); s.load();
  failOnce(a);
  assert.equal(s.startFresh().ok, false);
  assert.equal(s.lastFailure(), 'verify-failed');
  assert.equal(s.startFresh().ok, true);
  assert.equal(s.lastFailure(), null);
});

test('rebuildFromV1(): a failed attempt records its reason, a later success clears it', () => {
  const a = createMemoryAdapter({ [K1]: v1raw(), [K4]: '{bad' });
  const s = mk(a); s.load();
  failOnce(a);
  assert.equal(rb(s).ok, false);
  assert.equal(s.lastFailure(), 'verify-failed');
  assert.equal(rb(s).ok, true);
  assert.equal(s.lastFailure(), null);
});
