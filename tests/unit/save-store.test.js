'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore } = require('../../src/storage/save-store.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');

const KEY = 'explorer-v1';
const good = { coins: 10, stars: 2, records: [{ area: 'math', attempts: 1, date: 'x' }], furniture: ['f'] };
const backupKeys = (a) => Object.keys(a.data).filter((k) => k.startsWith(KEY + '-backup-')).sort();
let clock = 1000;
const mk = (adapter) => createSaveStore(adapter, { now: () => clock++ });

test('T01: nothing stored -> status new, fresh state, nothing written', () => {
  const a = createMemoryAdapter();
  const r = mk(a).load();
  assert.equal(r.status, 'new');
  assert.deepEqual(r.state, { coins: 0, stars: 0, records: [], furniture: [] });
  assert.deepEqual(a.data, {});
});

test('T07: save then load round-trips and writes only the explorer-v1 key', () => {
  const a = createMemoryAdapter();
  const s = mk(a);
  assert.equal(s.save(good), 'saved');
  assert.deepEqual(Object.keys(a.data), [KEY]);
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.deepEqual(r.state, good);
});

test('old V0.1 save loads unchanged, no backup, no extra keys', () => {
  const raw = JSON.stringify(good);
  const a = createMemoryAdapter({ [KEY]: raw });
  const r = mk(a).load();
  assert.equal(r.status, 'ok');
  assert.equal(a.data[KEY], raw);
  assert.equal(backupKeys(a).length, 0);
});

test('unknown extra fields survive load and save (forward compatible)', () => {
  const extra = { ...good, avatarVariant: 'boy', schemaVersion: 2 };
  const a = createMemoryAdapter({ [KEY]: JSON.stringify(extra) });
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'ok');
  s.save(r.state);
  assert.deepEqual(JSON.parse(a.data[KEY]), extra);
});

const damagedCases = {
  'broken JSON': '{bad',
  'wrong types': '{"coins":"x","stars":null,"records":[],"furniture":[]}',
  'negative coins': '{"coins":-1,"stars":0,"records":[],"furniture":[]}',
  'fractional coins': '{"coins":1.5,"stars":0,"records":[],"furniture":[]}',
  'record without area': '{"coins":0,"stars":0,"records":[{"attempts":1}],"furniture":[]}',
  'duplicate furniture': '{"coins":0,"stars":0,"records":[],"furniture":["a","a"]}'
};
for (const [name, raw] of Object.entries(damagedCases)) {
  test('T08 damaged (' + name + '): backed up, original kept, writes skipped', () => {
    const a = createMemoryAdapter({ [KEY]: raw });
    const s = mk(a);
    const r = s.load();
    assert.equal(r.status, 'damaged');
    assert.equal(r.backup, 'kept');
    assert.deepEqual(r.state, { coins: 0, stars: 0, records: [], furniture: [] });
    assert.equal(a.data[KEY], raw);
    const b = backupKeys(a);
    assert.equal(b.length, 1);
    assert.equal(a.data[b[0]], raw);
    assert.equal(s.isDamaged(), true);
    assert.equal(s.save(good), 'skipped');
    assert.equal(a.data[KEY], raw, 'original untouched while damaged');
  });
}

test('only the 3 newest backups are kept', () => {
  const a = createMemoryAdapter();
  for (let i = 1; i <= 5; i++) {
    a.data[KEY] = '{bad' + i;
    mk(a).load();
  }
  const values = backupKeys(a).map((k) => a.data[k]);
  assert.deepEqual(values, ['{bad3', '{bad4', '{bad5']);
  assert.equal(a.data[KEY], '{bad5');
});

test('backup failure: status damaged, backup failed, original still kept', () => {
  const a = createMemoryAdapter({ [KEY]: '{bad' });
  a.fail.setKeys = [KEY + '-backup-1000'];
  clock = 1000;
  const r = mk(a).load();
  assert.equal(r.status, 'damaged');
  assert.equal(r.backup, 'failed');
  assert.equal(a.data[KEY], '{bad');
  assert.equal(backupKeys(a).length, 0);
});

test('CURRENT BEHAVIOUR (open question Q-004, not a decision): after acknowledgeDamaged the next save replaces the damaged save, even if the backup failed', () => {
  const a = createMemoryAdapter({ [KEY]: '{bad' });
  a.fail.setKeys = [KEY + '-backup-2000'];
  clock = 2000;
  const s = mk(a);
  assert.equal(s.load().backup, 'failed');
  s.acknowledgeDamaged();
  assert.equal(s.save({ coins: 0, stars: 0, records: [], furniture: [] }), 'saved');
  assert.notEqual(a.data[KEY], '{bad');
});

test('after acknowledgeDamaged with a kept backup, the backup still holds the old data', () => {
  const a = createMemoryAdapter({ [KEY]: '{bad' });
  const s = mk(a);
  s.load();
  s.acknowledgeDamaged();
  s.save({ coins: 0, stars: 0, records: [], furniture: [] });
  assert.equal(backupKeys(a).map((k) => a.data[k])[0], '{bad');
});

test('T08 storage denied on read: status unavailable, fresh state, game can continue', () => {
  const a = createMemoryAdapter();
  a.fail.get = true;
  const r = mk(a).load();
  assert.equal(r.status, 'unavailable');
  assert.equal(r.state.coins, 0);
});

test('write failure (quota): save returns failed and does not throw', () => {
  const a = createMemoryAdapter();
  a.fail.set = true;
  assert.equal(mk(a).save(good), 'failed');
});

test('damaged read plus failing writes: both reported, nothing thrown', () => {
  const a = createMemoryAdapter({ [KEY]: '{bad' });
  a.fail.set = true;
  const s = mk(a);
  const r = s.load();
  assert.equal(r.status, 'damaged');
  assert.equal(r.backup, 'failed');
  s.acknowledgeDamaged();
  assert.equal(s.save(good), 'failed');
});

test('adapter keys() failure during pruning counts as backup failed', () => {
  const a = createMemoryAdapter({ [KEY]: '{bad' });
  a.fail.keys = true;
  assert.equal(mk(a).load().backup, 'failed');
});

test('SAVE-02: store works with any adapter exposing get/set/remove/keys', () => {
  const calls = [];
  const adapter = {
    get: (k) => { calls.push('get'); return null; },
    set: (k, v) => { calls.push('set'); },
    remove: () => {}, keys: () => []
  };
  const s = createSaveStore(adapter);
  s.load(); s.save(good);
  assert.deepEqual(calls, ['get', 'set']);
});
