'use strict';
// Mini-game progress: its own key, strict reading, never touches the main save, never loses a better result.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const PR = require('../../src/minigame/progress.js');
const REG = require('../../src/minigame/registry.js');

const KNOWN = { 'beginner-01': 1, 'beginner-02': 1, 'hard-01': 1 };
const ctx = { catalogVersion: 2, games: ['watersort'], knownLevel: (g, l) => g === 'watersort' && !!KNOWN[l] };
const MAIN = { 'explorer-v4': '{"main":"save"}', 'explorer-v3': 'old3', 'explorer-v2': 'old2', 'explorer-v1': 'old1', 'explorer-v4-damaged-abc': 'kept' };
const good = (levels) => JSON.stringify({ schemaVersion: 1, catalogVersion: 2, watersort: { levels } });
const store = (data) => { const a = createMemoryAdapter(Object.assign({}, MAIN, data || {})); return { a, s: PR.createProgressStore(a, ctx) }; };
const mainUntouched = (a) => Object.keys(MAIN).forEach((k) => assert.equal(a.data[k], MAIN[k], k));
const mainTouched = (a) => a.log.filter((e) => e[0] !== 'keys' && e[1] !== PR.KEY);

test('the key is its own and never one of the main save keys', () => {
  assert.equal(PR.KEY, 'explorer-minigames-v1');
  assert.ok(!/^explorer-v\d/.test(PR.KEY));
});

test('no key yet: empty progress, writable', () => {
  const { s } = store();
  const r = s.load();
  assert.equal(r.mode, 'rw'); assert.deepEqual(r.progress.watersort.levels, {});
});

test('first win with a proved best: saved, firstTime, bestMoves kept, only the mini-game key written', () => {
  const { a, s } = store(); s.load();
  const r = s.record('watersort', 'beginner-01', 9, true);
  assert.deepEqual(r, { saved: true, reason: null, firstTime: true, newBest: false });
  assert.deepEqual(JSON.parse(a.data[PR.KEY]).watersort.levels['beginner-01'], { completed: true, bestMoves: 9 });
  assert.equal(mainTouched(a).length, 0); mainUntouched(a);
  assert.equal(a.log.filter((e) => e[0] === 'remove').length, 0);
});

test('bestMoves only goes down; a worse replay keeps the better one; lower one is a new record', () => {
  const { s } = store(); s.load();
  s.record('watersort', 'beginner-01', 9, true);
  assert.equal(s.record('watersort', 'beginner-01', 12, true).newBest, false);
  assert.equal(s.bestMoves('watersort', 'beginner-01'), 9);
  const r = s.record('watersort', 'beginner-01', 7, true);
  assert.equal(r.newBest, true); assert.equal(r.firstTime, false);
  assert.equal(s.bestMoves('watersort', 'beginner-01'), 7);
  assert.equal(s.record('watersort', 'beginner-01', 7, true).newBest, false, 'equal is not a new record');
});

test('a level without a proved best records completion only and never a step count', () => {
  const { a, s } = store(); s.load();
  s.record('watersort', 'hard-01', 31, false);
  assert.deepEqual(JSON.parse(a.data[PR.KEY]).watersort.levels['hard-01'], { completed: true });
  assert.equal(s.bestMoves('watersort', 'hard-01'), null);
});

test('survives a reload: what was saved is read back the same', () => {
  const { a, s } = store(); s.load();
  s.record('watersort', 'beginner-01', 9, true); s.record('watersort', 'hard-01', 20, false);
  const s2 = PR.createProgressStore(a, ctx); const r = s2.load();
  assert.equal(r.mode, 'rw');
  assert.deepEqual(r.progress.watersort.levels, { 'beginner-01': { completed: true, bestMoves: 9 }, 'hard-01': { completed: true } });
});

test('unknown level or game, and a bad step count, are refused and write nothing', () => {
  const { a, s } = store(); s.load();
  assert.equal(s.record('watersort', 'nope', 5, true).reason, 'unknown-level');
  assert.equal(s.record('other', 'beginner-01', 5, true).reason, 'unknown-level');
  for (const bad of [0, -1, 2.5, NaN, '5', null]) assert.equal(s.record('watersort', 'beginner-01', bad, true).reason, 'bad-moves');
  assert.equal(a.log.filter((e) => e[0] === 'set').length, 0);
});

const DAMAGED = [
  ['not json', '{oops'],
  ['array', '[]'],
  ['wrong schemaVersion', JSON.stringify({ schemaVersion: 0, catalogVersion: 2, watersort: { levels: {} } })],
  ['string schemaVersion', JSON.stringify({ schemaVersion: '1', catalogVersion: 2 })],
  ['missing catalogVersion', JSON.stringify({ schemaVersion: 1, watersort: { levels: {} } })],
  ['unknown top field', JSON.stringify({ schemaVersion: 1, catalogVersion: 2, coins: 5, watersort: { levels: {} } })],
  ['unknown game', JSON.stringify({ schemaVersion: 1, catalogVersion: 2, puzzle: { levels: {} } })],
  ['unknown level id', good({ 'beginner-99': { completed: true } })],
  ['completed false', good({ 'beginner-01': { completed: false } })],
  ['bestMoves zero', good({ 'beginner-01': { completed: true, bestMoves: 0 } })],
  ['bestMoves fraction', good({ 'beginner-01': { completed: true, bestMoves: 1.5 } })],
  ['bestMoves text', good({ 'beginner-01': { completed: true, bestMoves: '9' } })],
  ['extra level field', good({ 'beginner-01': { completed: true, stars: 3 } })],
  ['extra game field', JSON.stringify({ schemaVersion: 1, catalogVersion: 2, watersort: { levels: {}, coins: 1 } })]
];
for (const [name, text] of DAMAGED) {
  test('damaged key (' + name + '): playable, readonly, text kept untouched, nothing written, main save untouched', () => {
    const { a, s } = store({ [PR.KEY]: text });
    const r = s.load();
    assert.equal(r.mode, 'readonly'); assert.equal(r.reason, 'damaged');
    const w = s.record('watersort', 'beginner-01', 9, true);
    assert.equal(w.saved, false); assert.equal(w.reason, 'damaged');
    assert.equal(s.isCompleted('watersort', 'beginner-01'), true, 'still remembered for this session');
    assert.equal(a.data[PR.KEY], text); assert.equal(s.keptRaw(), text);
    assert.equal(a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length, 0);
    mainUntouched(a);
  });
}

test('a newer schemaVersion or catalogVersion is read-only, not damaged', () => {
  for (const t of [JSON.stringify({ schemaVersion: 2, anything: 1 }), JSON.stringify({ schemaVersion: 1, catalogVersion: 3, watersort: { levels: {} } })]) {
    const { a, s } = store({ [PR.KEY]: t });
    const r = s.load();
    assert.equal(r.mode, 'readonly'); assert.equal(r.reason, 'future');
    s.record('watersort', 'beginner-01', 9, true);
    assert.equal(a.data[PR.KEY], t);
  }
});

test('read failure: readonly, nothing written', () => {
  const { a, s } = store(); a.fail.getKeys = [PR.KEY];
  const r = s.load();
  assert.equal(r.mode, 'readonly'); assert.equal(r.reason, 'read-failed');
  assert.equal(s.record('watersort', 'beginner-01', 9, true).saved, false);
  assert.equal(a.log.filter((e) => e[0] === 'set').length, 0);
});

test('write failure: reported, the win is still remembered in memory, main save and mode untouched', () => {
  const { a, s } = store(); s.load();
  a.fail.setKeys = [PR.KEY];
  const r = s.record('watersort', 'beginner-01', 9, true);
  assert.equal(r.saved, false); assert.equal(r.reason, 'write-failed'); assert.equal(r.firstTime, true);
  assert.equal(s.isCompleted('watersort', 'beginner-01'), true);
  assert.equal(s.mode(), 'rw');
  assert.equal(a.data[PR.KEY], undefined); mainUntouched(a);
});
test('quota failure is named quota', () => {
  const { a, s } = store(); s.load();
  a.fail.setKeys = [PR.KEY]; a.fail.setError = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
  assert.equal(s.record('watersort', 'beginner-01', 9, true).reason, 'quota');
});
test('read-back mismatch: reported verify-failed, the earlier text is put back, main save untouched', () => {
  const before = good({ 'beginner-01': { completed: true, bestMoves: 12 } });
  const { a, s } = store({ [PR.KEY]: before }); s.load();
  a.fail.corruptAfterSet = [PR.KEY]; a.fail.corruptTimes = 1;
  const r = s.record('watersort', 'beginner-01', 9, true);
  assert.equal(r.saved, false); assert.equal(r.reason, 'verify-failed');
  assert.equal(a.data[PR.KEY], before);
  mainUntouched(a);
});
test('read-back that cannot be read: verify-failed', () => {
  const { a, s } = store(); s.load();
  let n = 0; const origGet = a.get;
  a.get = (k) => { if (k === PR.KEY && ++n >= 2) throw new Error('denied'); return origGet(k); };
  assert.equal(s.record('watersort', 'beginner-01', 9, true).reason, 'verify-failed');
});

test('K4 lock: through load, record, failures and damage, the main save keys are never read, set or removed', () => {
  for (const setup of [(a) => {}, (a) => { a.fail.setKeys = [PR.KEY]; }, (a) => { a.data[PR.KEY] = '{bad'; }, (a) => { a.fail.getKeys = [PR.KEY]; }]) {
    const { a, s } = store(); setup(a); s.load(); s.record('watersort', 'beginner-01', 9, true); s.record('watersort', 'hard-01', 9, false);
    assert.deepEqual(mainTouched(a), [], 'only ' + PR.KEY + ' is ever touched');
    assert.equal(a.log.filter((e) => e[0] === 'remove').length, 0, 'remove is never called');
    assert.equal(a.log.filter((e) => e[0] === 'keys').length, 0, 'keys() is never called');
    mainUntouched(a);
  }
});

test('the main-save code never names the mini-game key (a backup or rebuild cannot touch it)', () => {
  const fs = require('node:fs'), path = require('node:path');
  for (const f of ['src/storage/save-store.js', 'src/domain/save.js', 'src/domain/migrate.js', 'src/domain/rewards.js']) {
    assert.equal(fs.readFileSync(path.join(__dirname, '../..', f), 'utf8').indexOf('minigames'), -1, f);
  }
});

test('registry: validates, keeps order, refuses duplicates, hands out frozen copies', () => {
  const r = REG.createRegistry();
  r.register({ id: 'watersort', title: '色彩倒水', status: 'playable', listIcon: 'svg:game-water' });
  r.register({ id: 'puzzle', title: '拼圖', status: 'coming-soon', listIcon: 'svg:game-puzzle' });
  assert.deepEqual(r.list().map((g) => g.id), ['watersort', 'puzzle']);
  assert.equal(r.get('puzzle').status, 'coming-soon'); assert.equal(r.get('none'), undefined);
  assert.throws(() => r.register({ id: 'watersort', title: 'x', status: 'playable', listIcon: 'i' }), /already/);
  assert.throws(() => r.register({ id: 'a', title: 'x', status: 'later', listIcon: 'i' }), /status/);
  assert.throws(() => r.register({ title: 'x', status: 'playable', listIcon: 'i' }), /id/);
  assert.throws(() => r.register({ id: 'b', status: 'playable', listIcon: 'i' }), /title/);
  assert.throws(() => r.register({ id: 'c', title: 'x', status: 'playable' }), /icon/);
  assert.equal(Object.isFrozen(r.get('puzzle')), true);
  r.list().pop(); assert.equal(r.list().length, 2);
});

// ---- catalog version 2: bestMoves of an older save is dropped, completed levels stay ----
test('a save made under catalog version 1 keeps the completed levels and loses bestMoves (they counted whole-run pours)', () => {
  const old = JSON.stringify({ schemaVersion: 1, catalogVersion: 1, watersort: { levels: { 'beginner-01': { completed: true, bestMoves: 7 }, 'beginner-02': { completed: true } } } });
  const r = PR.validate(JSON.parse(old), ctx);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value.watersort.levels, { 'beginner-01': { completed: true }, 'beginner-02': { completed: true } });
  assert.equal(r.value.catalogVersion, 2);
  assert.equal(PR.BEST_MOVES_SINCE_CATALOG, 2);
});
test('a save made under catalog version 2 keeps bestMoves; a damaged bestMoves in an old save is still damaged', () => {
  const now = JSON.parse(good({ 'beginner-01': { completed: true, bestMoves: 9 } }));
  assert.deepEqual(PR.validate(now, ctx).value.watersort.levels['beginner-01'], { completed: true, bestMoves: 9 });
  const bad = { schemaVersion: 1, catalogVersion: 1, watersort: { levels: { 'beginner-01': { completed: true, bestMoves: 'x' } } } };
  assert.equal(PR.validate(bad, ctx).ok, false);
});
test('the store reading an old save: bestMoves is gone, the first new record becomes the best and is not a "new record" message', () => {
  const old = JSON.stringify({ schemaVersion: 1, catalogVersion: 1, watersort: { levels: { a: { completed: true, bestMoves: 3 } } } });
  const o = JSON.parse(old); o.watersort.levels = { 'beginner-01': { completed: true, bestMoves: 3 } };
  const { a, s: st } = store({ [PR.KEY]: JSON.stringify(o) });
  st.load();
  assert.equal(st.isCompleted('watersort', 'beginner-01'), true);
  assert.equal(st.bestMoves('watersort', 'beginner-01'), null);
  const r = st.record('watersort', 'beginner-01', 12, true);
  assert.equal(r.saved, true); assert.equal(r.newBest, false);
  assert.equal(st.bestMoves('watersort', 'beginner-01'), 12);
  assert.equal(JSON.parse(a.data[PR.KEY]).catalogVersion, 2);
  assert.equal(a.data['explorer-v4'], MAIN['explorer-v4'], 'the main save is not touched');
});
