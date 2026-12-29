'use strict';
// The explorer-v6 key (the hero) and its load chain: v5, else v4, else v3, else v2, else v1.
// Older keys are only read: never written, removed or backed up. A save with outfits is one write.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore, peek } = require('../../src/storage/save-store.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const K1 = 'explorer-v1', K2 = 'explorer-v2', K3 = 'explorer-v3', K4 = 'explorer-v4', K5 = 'explorer-v9';
const D = '2026-12-22T00:00:00.000Z';
const FRUIT = 'math.count.fruit', L1 = 'math.count.fruit.L1';
const v4obj = (o) => Object.assign(S.freshSaveV4(), o);
const v4raw = (o) => JSON.stringify(v4obj(o));
const v5obj = (o) => Object.assign(S.freshSaveV9(), o);
const v5raw = (o) => JSON.stringify(v5obj(o));
const v3raw = (o) => JSON.stringify(Object.assign(S.freshSaveV3(), o));
const v1raw = (o) => JSON.stringify(Object.assign({ coins: 0, stars: 0, records: [], furniture: [] }, o));
const writesTo = (a, key) => a.log.filter((e) => (e[0] === 'set' || e[0] === 'remove') && e[1] === key).length;
const anyWrites = (a) => a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length;
const backups = (a) => Object.keys(a.data).filter((k) => k.startsWith(K5 + '-damaged-'));
let clock = 9000000;
const mk = (a, extra) => createSaveStore(a, Object.assign({ now: () => clock++ }, extra));
const realV4 = () => v4obj({
  coins: 12, stars: 9, furniture: ['rug.rainbow', 'lamp.sun'],
  records: [{ area: 'math', taskId: FRUIT, levelId: L1, instanceId: L1 + '@t-2-bbbbbb', attempts: 2, date: D }],
  levels: { [L1]: { bestStars: 2, coinsEarned: 3 } }, placements: { rug: 'rug.rainbow' },
  migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: 'abcdef12-55', at: D }
});

test('v5: nothing stored: a fresh v5, mode rw, nothing written; the first save writes only explorer-v6', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'new');
  assert.deepEqual(r.state, S.freshSaveV9());
  assert.equal(anyWrites(a), 0);
  const st = Object.assign(r.state, { coins: 3, hero: { gender: 'boy', outfits: [], worn: null } });
  assert.equal(s.save(st), 'saved');
  assert.deepEqual(Object.keys(a.data), [K5]);
  assert.deepEqual(mk(a).load().state, st);
});

test('v4 only (a real one): migrated in memory, NOTHING is written on load, v4 bytes never change', () => {
  const raw = JSON.stringify(realV4());
  const a = createMemoryAdapter({ [K4]: raw });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.mode, 'rw');
  assert.equal(S.classify(r.state), 'v9');
  assert.deepEqual([r.state.coins, r.state.furniture, r.state.placements, r.state.levels], [12, ['rug.rainbow', 'lamp.sun'], { rug: 'rug.rainbow' }, { [L1]: { bestStars: 2, coinsEarned: 3 } }]);
  assert.deepEqual(r.state.hero, { gender: null, outfits: [], worn: null });
  assert.equal(r.state.migration.v4Fingerprint, S.fingerprint(raw));
  assert.equal(anyWrites(a), 0);
  assert.equal(a.data[K4], raw);
});

test('v4 only: browsing twice changes nothing; the first real save writes v5 only (v4 set/remove = 0, bytes equal)', () => {
  const raw = JSON.stringify(realV4());
  const a = createMemoryAdapter({ [K4]: raw });
  mk(a).load();
  const s = mk(a);
  const r = s.load();
  assert.equal(anyWrites(a), 0);
  const next = Object.assign({}, r.state, { hero: { gender: 'girl', outfits: [], worn: null } });
  assert.equal(s.save(next), 'saved');
  assert.equal(writesTo(a, K4), 0);
  assert.equal(a.data[K4], raw);
  assert.equal(writesTo(a, K5), 1);
  const back = mk(a).load();
  assert.equal(back.status, 'ok');
  assert.deepEqual(back.state, next);
  assert.equal(back.v4Changed, false);
});

test('v4 only: a failed first write leaves v4 intact, the state stays pending, a retry then works', () => {
  const raw = JSON.stringify(realV4());
  const a = createMemoryAdapter({ [K4]: raw });
  const s = mk(a);
  const r = s.load();
  a.fail.setKeys = [K5];
  a.fail.setError = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
  assert.equal(s.save(r.state), 'failed');
  assert.equal(s.lastFailure(), 'quota');
  assert.equal(a.data[K4], raw);
  assert.equal(K5 in a.data, false);
  a.fail.setKeys = null; a.fail.setError = null;
  assert.equal(s.save(r.state), 'saved');
  assert.equal(S.classify(JSON.parse(a.data[K5])), 'v9');
});

test('v4 changed by another tab between load and the first save: the write is refused (conflict), v4 kept as it is', () => {
  const a = createMemoryAdapter({ [K4]: JSON.stringify(realV4()) });
  const s = mk(a);
  const r = s.load();
  a.data[K4] = v4raw({ coins: 99 });
  assert.equal(s.save(r.state), 'failed');
  assert.equal(s.lastFailure(), 'conflict');
  assert.equal(K5 in a.data, false);
  assert.equal(a.data[K4], v4raw({ coins: 99 }));
});

test('v5 present: it wins; v4, v3 and v1 are only read, an older key that differs raises its note, nothing is merged', () => {
  const a = createMemoryAdapter({ [K5]: v5raw({ coins: 20 }), [K4]: v4raw({ coins: 98 }), [K3]: v3raw({ coins: 97 }), [K1]: v1raw({ coins: 96 }) });
  const before = Object.assign({}, a.data);
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(r.state.coins, 20);
  assert.deepEqual([r.v1Changed, r.v3Changed, r.v4Changed, r.v2Changed], [true, true, true, false]);
  assert.equal(anyWrites(a), 0);
  assert.deepEqual(a.data, before);
});

test('v4 key claims a newer version (schemaVersion 7): blocked; a v5-shaped text under the v4 key is damaged, not read', () => {
  const a = createMemoryAdapter({ [K4]: JSON.stringify({ schemaVersion: 10, coins: 99 }) });
  const r = mk(a).load();
  assert.equal(r.status, 'blocked');
  assert.equal(anyWrites(a), 0);
  const b = createMemoryAdapter({ [K5]: JSON.stringify({ schemaVersion: 10, coins: 99 }) });
  assert.equal(mk(b).load().status, 'blocked');
  const c = createMemoryAdapter({ [K4]: v5raw({ coins: 5 }) });
  const rc = mk(c).load();
  assert.equal(rc.status, 'readonly');
  assert.equal(rc.reason, 'v4-damaged');
  assert.equal(anyWrites(c), 0);
});

test('v1 only: migrates straight to v5 and writes at once; v1 never written', () => {
  const raw = v1raw({ coins: 5, stars: 1, furniture: ['🪑'], records: [{ area: 'math', attempts: 1, date: D }] });
  const a = createMemoryAdapter({ [K1]: raw });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated');
  assert.equal(S.classify(JSON.parse(a.data[K5])), 'v9');
  assert.deepEqual(r.state.migration, { v1Fingerprint: S.fingerprint(raw), v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, v7Fingerprint: null, v8Fingerprint: null, at: r.state.migration.at });
  assert.deepEqual(r.state.hero, { gender: null, outfits: [], worn: null });
  assert.equal(writesTo(a, K1), 0);
  assert.equal(a.data[K1], raw);
  assert.equal(writesTo(a, K4), 0);
});

test('v3 only: migrates in memory to v5, nothing written until a real save', () => {
  const raw = v3raw({ coins: 5 });
  const a = createMemoryAdapter({ [K3]: raw });
  const r = mk(a).load();
  assert.equal(r.status, 'migrated-pending');
  assert.equal(r.state.schemaVersion, 9);
  assert.equal(anyWrites(a), 0);
});

test('damaged v4 (no v5): readonly v4-damaged, original untouched, rebuild offered only if v3, v2 or v1 is complete', () => {
  const a = createMemoryAdapter({ [K4]: '{"schemaVersion":4,"coins":' });
  const r = mk(a).load();
  assert.equal(r.status, 'readonly');
  assert.equal(r.reason, 'v4-damaged');
  assert.equal(r.actions.rebuild, false);
  const b = createMemoryAdapter({ [K4]: '{"schemaVersion":4,"coins":', [K3]: v3raw({ coins: 5 }) });
  const rb = mk(b).load();
  assert.equal(rb.reason, 'v4-damaged');
  assert.equal(rb.actions.rebuild, true);
  assert.equal(anyWrites(b), 0);
});

test('damaged v5 with a complete v4: plan prefers v4 and shows the hero row; rebuild backs the damaged text up, writes v5, leaves v4', () => {
  const raw4 = JSON.stringify(realV4());
  const damaged = '{"schemaVersion":5,"coins":';
  const a = createMemoryAdapter({ [K5]: damaged, [K4]: raw4 });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.reason, 'v9-damaged');
  assert.equal(r.actions.rebuild, true);
  const p = s.rebuildPlan();
  assert.equal(p.ok, true);
  assert.equal(p.source, 'v4');
  assert.deepEqual(p.rows.map((x) => x.field), ['coins', 'stars', 'furniture', 'records', 'levels', 'certificates', 'placements', 'hero', 'gems', 'tree']);
  assert.equal(p.rows.find((x) => x.field === 'hero').status, 'unreadable', 'a cut-off text cannot be read, so the risk is "unknown"');
  const b = s.rebuild();
  assert.equal(b.ok, true);
  assert.equal(S.classify(JSON.parse(a.data[K5])), 'v9');
  assert.equal(a.data[K4], raw4);
  assert.equal(writesTo(a, K4), 0);
  assert.deepEqual(backups(a).map((k) => a.data[k]), [damaged]);
});

test('rebuild compare: a damaged v5 that still reads and has a hero the rebuilt one lacks is a LOSS row; the same hero is "same"', () => {
  const hero = { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' };
  const bad = JSON.stringify(v5obj({ hero, levels: { [L1]: { bestStars: 4, coinsEarned: 1 } } })); // still readable, but not valid
  const a = createMemoryAdapter({ [K5]: bad, [K4]: JSON.stringify(realV4()) });
  const s = mk(a);
  assert.equal(s.load().reason, 'v9-damaged');
  const p = s.rebuildPlan();
  assert.equal(p.rows.find((x) => x.field === 'hero').status, 'loss');
  assert.equal(p.risk, 'loss');
  assert.equal(p.defaultRebuild, false);
  const same = peek(JSON.stringify(v5obj({ hero: { gender: null, outfits: [], worn: null } })));
  assert.deepEqual(same.fields.hero, { ok: true, value: ['gender|', 'worn|'] });
  assert.deepEqual(peek(v4raw()).fields.hero, { ok: true, value: [] }, 'an older shape has no hero: reads as empty');
  assert.deepEqual(peek(JSON.stringify(v5obj({ hero: { gender: 'boy', outfits: ['prince-a'], worn: 'prince-a' } }))).fields.hero.value, ['gender|boy', 'outfit|prince-a', 'worn|prince-a']);
  // only the character differs (same outfits, same worn): the rebuilt save would lose the choice, so it is a loss
  const onlyGender = JSON.stringify(v5obj({ hero: { gender: 'boy', outfits: [], worn: null }, levels: { [L1]: { bestStars: 4, coinsEarned: 1 } } }));
  const a2 = createMemoryAdapter({ [K5]: onlyGender, [K4]: JSON.stringify(realV4()) });
  const s2 = mk(a2); s2.load();
  assert.equal(s2.rebuildPlan().rows.find((x) => x.field === 'hero').status, 'loss');
  assert.equal(peek(JSON.stringify(v5obj({ hero: { gender: 3, outfits: [], worn: null } }))).fields.hero.ok, false);
});

test('buying an outfit is one write: coins and the outfit are in the same stored text, read back as a valid v5', () => {
  const a = createMemoryAdapter({ [K5]: v5raw({ coins: 20, hero: { gender: 'girl', outfits: [], worn: null } }) });
  const s = mk(a);
  const r = s.load();
  const bought = Object.assign({}, r.state, { coins: r.state.coins - 8, hero: { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' } });
  assert.equal(s.save(bought), 'saved');
  assert.equal(writesTo(a, K5), 1);
  const back = JSON.parse(a.data[K5]);
  assert.equal(S.classify(back), 'v9');
  assert.deepEqual([back.coins, back.hero.outfits, back.hero.worn], [12, ['princess-a'], 'princess-a']);
});

test('buying with a failed write: the old text is put back, so coins and outfits stay together (no coins gone without the outfit)', () => {
  const orig = v5raw({ coins: 20, hero: { gender: 'girl', outfits: [], worn: null } });
  const a = createMemoryAdapter({ [K5]: orig });
  const s = mk(a);
  const r = s.load();
  a.fail.corruptAfterSet = [K5]; a.fail.corruptTimes = 1;
  const bought = Object.assign({}, r.state, { coins: 12, hero: { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' } });
  assert.equal(s.save(bought), 'failed');
  assert.equal(a.data[K5], orig);
  a.fail.setKeys = [K5];
  assert.equal(s.save(bought), 'failed');
  assert.equal(a.data[K5], orig);
});

test('save refuses a v4-shaped or hero-less state, and a hero with a broken shape', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  s.load();
  assert.equal(s.save(S.freshSaveV4()), 'failed');
  assert.equal(s.lastFailure(), 'invalid-state');
  assert.equal(s.save(Object.assign(S.freshSaveV9(), { hero: { gender: 'x', outfits: [], worn: null } })), 'failed');
  assert.equal(anyWrites(a), 0);
});

test('readonly / blocked / ephemeral modes never write the hero either', () => {
  const a = createMemoryAdapter({ [K5]: '{bad' });
  const s = mk(a);
  assert.equal(s.load().mode, 'readonly');
  assert.equal(s.save(S.freshSaveV9()), 'blocked');
  assert.equal(s.continueWithoutSaving(), true);
  assert.equal(s.save(S.freshSaveV9()), 'skipped');
  assert.equal(a.data[K5], '{bad');
  assert.equal(anyWrites(a), 0);
  assert.equal(T.AREAS.length > 0, true);
});
