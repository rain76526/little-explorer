'use strict';
// The explorer-v8 key (the story flow) and its load chain: v7, else v6, v5, v4, v3, v2, v1 (older keys are only read).
// Older keys are only read: never written, removed or backed up. A save with a gem is one write.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createSaveStore, peek } = require('../../src/storage/save-store.js');
const { createMemoryAdapter } = require('../helpers/memory-adapter.js');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');
const G = require('../../src/domain/gems.js');

const K1 = 'explorer-v1', K4 = 'explorer-v4', K5 = 'explorer-v5', K9 = 'explorer-v9';
const D = '2026-12-23T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const lv = (taskId, stars) => T.levelIdsOf(taskId).reduce((o, id) => Object.assign(o, { [id]: { bestStars: stars, coinsEarned: S.COINS_BY_STARS[stars] } }), {});
const v5obj = (o) => Object.assign(S.freshSaveV5(), o);
const v5raw = (o) => JSON.stringify(v5obj(o));
const v9obj = (o) => Object.assign(S.freshSaveV9(), o);
const v9raw = (o) => JSON.stringify(v9obj(o));
const v4raw = (o) => JSON.stringify(Object.assign(S.freshSaveV4(), o));
const v1raw = (o) => JSON.stringify(Object.assign({ coins: 0, stars: 0, records: [], furniture: [] }, o));
const writesTo = (a, key) => a.log.filter((e) => (e[0] === 'set' || e[0] === 'remove') && e[1] === key).length;
const anyWrites = (a) => a.log.filter((e) => e[0] === 'set' || e[0] === 'remove').length;
const backups = (a) => Object.keys(a.data).filter((k) => k.startsWith(K9 + '-damaged-'));
let clock = 11000000;
const mk = (a, extra) => createSaveStore(a, Object.assign({ now: () => clock++ }, extra));
const fruitDone = () => ({ levels: lv(FRUIT, 2), records: [1, 2, 3, 4].map((n) => ({ area: 'math', taskId: FRUIT, levelId: FRUIT + '.L' + n, instanceId: FRUIT + '.L' + n + '@t-' + n + '-aaaaaa', attempts: 1, date: D })) });
const gemsOk = () => ({ gems: { math: { date: D, source: 'task:' + FRUIT } } });

test('v7: nothing stored: a fresh v7, mode rw, nothing written; the first save writes only explorer-v8', () => {
  const a = createMemoryAdapter(), s = mk(a), r = s.load();
  assert.equal(r.status, 'new'); assert.deepEqual(r.state, S.freshSaveV9()); assert.equal(anyWrites(a), 0);
  assert.equal(s.save(Object.assign(r.state, { coins: 3 })), 'saved');
  assert.deepEqual(Object.keys(a.data), [K9]); assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9');
});
test('v7 present: it wins; v5, v4 and v1 are only read; an older key that differs raises its note (v5Changed too), nothing is merged', () => {
  const a = createMemoryAdapter({ [K9]: v9raw({ coins: 20 }), [K5]: v5raw({ coins: 98 }), [K4]: v4raw({ coins: 97 }), [K1]: v1raw({ coins: 96 }) });
  const before = Object.assign({}, a.data);
  const r = mk(a).load();
  assert.equal(r.status, 'ok'); assert.equal(r.state.coins, 20);
  assert.deepEqual([r.v1Changed, r.v4Changed, r.v5Changed, r.v2Changed, r.v3Changed], [true, true, true, false, false]);
  assert.equal(anyWrites(a), 0); assert.deepEqual(a.data, before);
});
test('v5 only (a real one): migrated in memory with its gems, NOTHING is written on load, v5 bytes never change; the first save writes v7 only', () => {
  const raw = v5raw(Object.assign({ coins: 12 }, fruitDone()));
  const a = createMemoryAdapter({ [K5]: raw }), s = mk(a), r = s.load();
  assert.equal(r.status, 'migrated-pending'); assert.equal(r.mode, 'rw');
  assert.equal(r.state.schemaVersion, 9); assert.deepEqual(Object.keys(r.state.gems), ['math']);
  assert.equal(r.state.migration.v5Fingerprint, S.fingerprint(raw));
  assert.equal(anyWrites(a), 0); assert.equal(a.data[K5], raw); assert.equal(K9 in a.data, false);
  assert.equal(r.v5Changed, false);
  assert.equal(s.save(r.state), 'saved');
  assert.equal(writesTo(a, K5), 0); assert.equal(a.data[K5], raw);
  assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9'); assert.deepEqual(JSON.parse(a.data[K9]).gems, r.state.gems);
  const again = mk(a).load();
  assert.equal(again.status, 'ok'); assert.equal(again.v5Changed, false);
});
test('v5 only: a failed first write leaves v5 intact, the state stays pending, a retry then works', () => {
  const raw = v5raw({ coins: 4 });
  const a = createMemoryAdapter({ [K5]: raw }), s = mk(a), r = s.load();
  a.fail.setKeys = [K9];
  assert.equal(s.save(r.state), 'failed'); assert.equal(a.data[K5], raw); assert.equal(K9 in a.data, false);
  a.fail.setKeys = null;
  assert.equal(s.save(r.state), 'saved'); assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9');
});
test('v5 only: if v7 appears meanwhile (another tab), our first save is a conflict and writes nothing', () => {
  const a = createMemoryAdapter({ [K5]: v5raw({ coins: 4 }) }), s = mk(a), r = s.load();
  a.data[K9] = v9raw({ coins: 99 });
  assert.equal(s.save(r.state), 'failed'); assert.equal(s.lastFailure(), 'conflict'); assert.equal(a.data[K9], v9raw({ coins: 99 }));
});
test('v5 changed after the v7 was made from it: a note only, never merged', () => {
  const a = createMemoryAdapter({ [K5]: v5raw({ coins: 4 }) }), s = mk(a), r = s.load();
  s.save(r.state);
  a.data[K5] = v5raw({ coins: 77 });
  const r2 = mk(a).load();
  assert.equal(r2.state.coins, 4); assert.equal(r2.v5Changed, true);
});
test('v4 only: migrates in memory to v7 (the v4 chain goes through v5), nothing written until a real save; v1 only migrates at once and writes v7 only', () => {
  const raw4 = v4raw({ coins: 5 });
  const a = createMemoryAdapter({ [K4]: raw4 }), r = mk(a).load();
  assert.equal(r.status, 'migrated-pending'); assert.equal(r.state.schemaVersion, 9); assert.equal(anyWrites(a), 0); assert.equal(a.data[K4], raw4);
  const raw1 = v1raw({ coins: 5, stars: 1, records: [{ area: 'math', attempts: 1, date: D }] });
  const b = createMemoryAdapter({ [K1]: raw1 }), r1 = mk(b).load();
  assert.equal(r1.status, 'migrated'); assert.equal(S.classify(JSON.parse(b.data[K9])), 'v9');
  assert.equal(r1.state.migration.v1Fingerprint, S.fingerprint(raw1)); assert.equal(r1.state.migration.v5Fingerprint, null);
  assert.equal(writesTo(b, K1), 0); assert.equal(b.data[K1], raw1);
});
test('v7 key claims a newer version (10): blocked, nothing written; unknown field (anywhere): readonly "unsupported", kept; a v5 text under the v7 key is damaged', () => {
  const a = createMemoryAdapter({ [K9]: JSON.stringify({ schemaVersion: 10, coins: 99 }) });
  const r = mk(a).load(); assert.equal(r.status, 'blocked'); assert.equal(r.mode, 'blocked'); assert.equal(anyWrites(a), 0);
  const s = mk(a); s.load(); assert.equal(s.save(S.freshSaveV9()), 'blocked');
  for (const bad of [Object.assign(S.freshSaveV9(), { extra: 1 }), Object.assign(S.freshSaveV9(), { tree: { restoredOn: null, glow: 1 } }), Object.assign(S.freshSaveV9(), { gems: { creative: { date: D, source: 'home', note: 'x' } } })]) {
    const raw = JSON.stringify(bad), b = createMemoryAdapter({ [K9]: raw }), rb = mk(b).load();
    assert.equal(rb.status, 'readonly'); assert.equal(rb.reason, 'unsupported'); assert.equal(anyWrites(b), 0); assert.equal(b.data[K9], raw);
  }
  const c = createMemoryAdapter({ [K9]: v5raw({ coins: 5 }) }), rc = mk(c).load();
  assert.equal(rc.status, 'readonly'); assert.equal(rc.reason, 'v9-damaged'); assert.equal(anyWrites(c), 0);
});
test('a gem with an unknown id, a wrong source, or without its levels makes the v7 damaged: readonly, kept as it is, a rebuild from v5 is offered', () => {
  const bads = [{ gems: { ruby: { date: D, source: 'home' } } }, { gems: { math: { date: D, source: 'home' } }, levels: lv(FRUIT, 1) }, { gems: { math: { date: D, source: 'task:' + FRUIT } } }];
  bads.forEach((o) => {
    const raw = v9raw(o), a = createMemoryAdapter({ [K9]: raw, [K5]: v5raw({ coins: 3 }) }), s = mk(a), r = s.load();
    assert.equal(r.status, 'readonly'); assert.equal(r.reason, 'v9-damaged'); assert.equal(r.actions.rebuild, true);
    assert.equal(s.save(S.freshSaveV9()), 'blocked'); assert.equal(anyWrites(a), 0); assert.equal(a.data[K9], raw);
  });
});
test('damaged v7 with a complete v5: the plan prefers v5 and has gems and tree rows; a readable damaged v7 with a gem the rebuilt one lacks is a LOSS row', () => {
  const damaged = '{"schemaVersion":6,"coins":';
  const a = createMemoryAdapter({ [K9]: damaged, [K5]: v5raw({ coins: 3 }) }), s = mk(a);
  assert.equal(s.load().reason, 'v9-damaged');
  const p = s.rebuildPlan();
  assert.equal(p.ok, true); assert.equal(p.source, 'v5');
  assert.deepEqual(p.rows.map((x) => x.field).slice(-3), ['hero', 'gems', 'tree']);
  assert.equal(p.rows.find((x) => x.field === 'gems').status, 'unreadable');
  const b = s.rebuild();
  assert.equal(b.ok, true); assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9'); assert.equal(writesTo(a, K5), 0);
  assert.deepEqual(backups(a).map((k) => a.data[k]), [damaged]);
  // readable but not valid (bestStars 4): its gem would be lost by a rebuild from a v5 that has no gems
  const bad = JSON.stringify(v9obj({ gems: { creative: { date: D, source: 'home' } }, levels: { [FRUIT + '.L1']: { bestStars: 4, coinsEarned: 1 } } }));
  const c = createMemoryAdapter({ [K9]: bad, [K5]: v5raw({}) }), sc = mk(c);
  assert.equal(sc.load().reason, 'v9-damaged');
  const pc = sc.rebuildPlan();
  assert.equal(pc.rows.find((x) => x.field === 'gems').status, 'loss'); assert.equal(pc.risk, 'loss'); assert.equal(pc.defaultRebuild, false);
});
test('peek reads gems and tree: missing = empty (older shapes), broken = unreadable, sorted keys', () => {
  assert.deepEqual(peek(v5raw({})).fields.gems, { ok: true, value: [] });
  assert.deepEqual(peek(v5raw({})).fields.tree, { ok: true, value: [] });
  const p = peek(v9raw({ gems: { creative: { date: D, source: 'home' }, math: { date: D, source: 'task:' + FRUIT } }, tree: { restoredOn: D } }));
  assert.deepEqual(p.fields.gems.value, ['creative|' + D + '|home', 'math|' + D + '|task:' + FRUIT]);
  assert.deepEqual(p.fields.tree.value, ['restored|' + D]);
  assert.equal(peek(JSON.stringify({ gems: 5 })).fields.gems.ok, false);
  assert.equal(peek(JSON.stringify({ tree: { restoredOn: 5 } })).fields.tree.ok, false);
});
test('a gem is one write: the win, its coins and the gem are in the same stored text, read back as a valid v7 (commitWin)', () => {
  const a = createMemoryAdapter(), s = mk(a);
  let state = s.load().state, st = null, n = 0;
  T.levelIdsOf(FRUIT).forEach((id) => {
    const r = s.commitWin(state, { instanceId: id + '@t-' + (++n) + '-cccccc', levelId: id, taskId: FRUIT, area: 'math', params: {} }, 2, D);
    assert.equal(r.settled, true, r.reason); assert.equal(r.saved, 'saved'); state = r.state; st = r;
  });
  assert.deepEqual(st.gem, { id: 'math', change: 'new' });
  const stored = JSON.parse(a.data[K9]);
  assert.equal(S.classify(stored), 'v9'); assert.deepEqual(stored.gems.math, { date: stored.gems.math.date, source: 'task:' + FRUIT });
  assert.equal(writesTo(a, K9), 4, 'one write per win, the gem rides along with the last');
});

// ---- v6 is now a source (read only), the story flags, and chapterDone through commitWin ----
const K6 = 'explorer-v6';
const v6done = () => Object.assign(S.freshSaveV6(), {
  coins: 8, stars: 12, levels: lv(FRUIT, 2), records: [1, 2, 3, 4].map((n) => ({ area: 'math', taskId: FRUIT, levelId: FRUIT + '.L' + n, instanceId: FRUIT + '.L' + n + '@t-' + n + '-aaaaaa', attempts: 1, date: D })),
  gems: { math: { date: D, source: 'task:' + FRUIT } }, hero: { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }
});

test('v6 only: migrated in memory with the story added, NOTHING is written on load, v6 bytes never change; the first save writes v7 only', () => {
  const raw6 = JSON.stringify(v6done());
  const a = createMemoryAdapter({ [K6]: raw6 }), s = mk(a), r = s.load();
  assert.equal(r.status, 'migrated-pending'); assert.equal(S.classify(r.state), 'v9'); assert.equal(anyWrites(a), 0);
  const v6 = v6done();
  ['coins', 'stars', 'levels', 'records', 'gems', 'tree', 'hero', 'furniture', 'placements', 'certificates'].forEach((k) => assert.deepEqual(r.state[k], v6[k], k));
  assert.deepEqual(r.state.story, { prologueSeen: false, chapters: { ch01: { ceremonyDone: r.state.migration.at, mainlineCeremonyDone: null } } });
  assert.equal(r.state.migration.v6Fingerprint, S.fingerprint(raw6));
  assert.equal(s.save(Object.assign({}, r.state, { coins: 9 })), 'saved');
  assert.deepEqual(Object.keys(a.data).sort(), [K6, K9].sort()); assert.equal(a.data[K6], raw6); assert.equal(writesTo(a, K6), 0);
  assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9');
});

test('v7 present: it wins over v6; a v6 that differs only raises v6Changed, nothing is merged', () => {
  const v7 = Object.assign(S.freshSaveV9(), { coins: 2 });
  const same = JSON.stringify(v6done());
  const a = createMemoryAdapter({ [K9]: JSON.stringify(Object.assign(S.freshSaveV9(), { coins: 2, migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: S.fingerprint(same), v7Fingerprint: null, v8Fingerprint: null, at: D } })), [K6]: same });
  const r1 = mk(a).load();
  assert.equal(r1.status, 'ok'); assert.equal(r1.state.coins, 2); assert.equal(r1.v6Changed, false);
  const b = createMemoryAdapter({ [K9]: JSON.stringify(Object.assign(S.freshSaveV9(), { coins: 2, migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: null, v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: S.fingerprint(same), v7Fingerprint: null, v8Fingerprint: null, at: D } })), [K6]: same + ' ' });
  const r2 = mk(b).load();
  assert.equal(r2.v6Changed, true); assert.equal(r2.state.coins, 2);
  assert.equal(v7.coins, 2);
});

test('a damaged v7 offers a rebuild from a complete v6; the v6 key is never written', () => {
  const raw6 = JSON.stringify(v6done());
  const a = createMemoryAdapter({ [K9]: '{"schemaVersion":7,"coins":"x"}', [K6]: raw6 }), s = mk(a), r = s.load();
  assert.equal(r.reason, 'v9-damaged'); assert.equal(r.actions.rebuild, true);
  assert.equal(s.rebuildPlan().ok, true);
  const rb = s.rebuild();
  assert.equal(rb.ok, true); assert.equal(rb.source, 'v6'); assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9');
  assert.equal(a.data[K6], raw6); assert.equal(writesTo(a, K6), 0);
});

test('a v7 key claiming a newer version (10) blocks; a v6-shaped text under the v7 key is damaged', () => {
  const a = createMemoryAdapter({ [K9]: JSON.stringify({ schemaVersion: 10, coins: 1 }) }), r = mk(a).load();
  assert.equal(r.status, 'blocked'); assert.equal(anyWrites(a), 0);
  const b = createMemoryAdapter({ [K9]: JSON.stringify(S.freshSaveV6()) }), r2 = mk(b).load();
  assert.equal(r2.reason, 'v9-damaged'); assert.equal(anyWrites(b), 0);
});

// chapterDone through commitWin
const play = (s, state, ids, wrong, startN) => {
  let n = startN || 0, last = null;
  ids.forEach((id) => { last = s.commitWin(state, { instanceId: id + '@t-' + (++n) + '-dddddd', levelId: id, taskId: FRUIT, area: 'math', params: {} }, wrong, D); assert.equal(last.settled, true, last.reason); state = last.state; });
  return { state, last, n };
};
test('commitWin: chapterDone is { chapterId, gemId } only for the win that finishes the chapter and gives its gem; middle wins, replays: null', () => {
  const a = createMemoryAdapter(), s = mk(a);
  const ids = T.levelIdsOf(FRUIT);
  let state = s.load().state;
  const first = play(s, state, ids.slice(0, 3), 2);
  assert.equal(first.last.chapterDone, null);
  const fin = play(s, first.state, ids.slice(3), 2, first.n);
  assert.deepEqual(fin.last.chapterDone, { chapterId: 'ch01', gemId: 'math', gemNew: true });
  const again = play(s, fin.state, ids, 0, fin.n);
  again.state && assert.equal(again.last.chapterDone, null, 'replay');
  const st = JSON.parse(a.data[K9]);
  assert.deepEqual(st.story, { prologueSeen: false, chapters: {} }, 'the win alone writes no ceremony flag (the show does)');
});
test('commitWin: a rejected or blocked win has chapterDone null', () => {
  const a = createMemoryAdapter({ [K9]: JSON.stringify({ schemaVersion: 10 }) }), s = mk(a), r0 = s.load();
  const r = s.commitWin(r0.state, { instanceId: 'x', levelId: FRUIT + '.L1', taskId: FRUIT, area: 'math', params: {} }, 0, D);
  assert.equal(r.settled, false); assert.equal(r.chapterDone, null);
});

// the two flags
test('markCeremonyDone / markPrologueSeen: one write each, only that flag changes, readback valid; idempotent (no second write); refused when nothing may be written', () => {
  const a = createMemoryAdapter(), s = mk(a);
  let state = s.load().state;
  const p = play(s, state, T.levelIdsOf(FRUIT), 2); state = p.state;
  const before = JSON.parse(a.data[K9]), w0 = writesTo(a, K9);
  const m = s.markCeremonyDone(state, 'ch01');
  assert.equal(m.ok, true); assert.equal(m.saved, 'saved'); assert.equal(writesTo(a, K9), w0 + 1);
  const after = JSON.parse(a.data[K9]);
  assert.equal(S.classify(after), 'v9');
  assert.ok(after.story.chapters.ch01.ceremonyDone);
  Object.keys(before).filter((k) => k !== 'story').forEach((k) => assert.deepEqual(after[k], before[k], k));
  assert.equal(after.story.prologueSeen, false);
  const m2 = s.markCeremonyDone(m.state, 'ch01');
  assert.equal(m2.ok, true); assert.equal(m2.saved, 'unchanged'); assert.equal(writesTo(a, K9), w0 + 1);
  const pr = s.markPrologueSeen(m.state);
  assert.equal(pr.ok, true); assert.equal(JSON.parse(a.data[K9]).story.prologueSeen, true); assert.deepEqual(JSON.parse(a.data[K9]).story.chapters, after.story.chapters);
  assert.equal(s.markPrologueSeen(pr.state).saved, 'unchanged');
  // not allowed to write
  const b = createMemoryAdapter({ [K9]: JSON.stringify({ schemaVersion: 10 }) }), t = mk(b); t.load();
  const x = t.markPrologueSeen(S.freshSaveV9());
  assert.equal(x.ok, false); assert.equal(anyWrites(b), 0);
});
test('markCeremonyDone on a failed write: reports it, the previous good text is kept', () => {
  const a = createMemoryAdapter(), s = mk(a);
  let state = s.load().state;
  state = play(s, state, T.levelIdsOf(FRUIT), 2).state;
  const good = a.data[K9];
  const orig = a.set; a.set = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  const m = s.markCeremonyDone(state, 'ch01');
  a.set = orig;
  assert.equal(m.ok, false); assert.equal(a.data[K9], good);
});

// ---- explorer-v7 is the newest read-only source ----
const K7src = 'explorer-v7';
const v7finished = () => {
  const s = Object.assign(S.freshSaveV7(), fruitDone(), gemsOk(), { coins: 12, stars: 30, story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D } } } });
  return s;
};
test('v7 only: migrated in memory, NOTHING is written on load, the v7 bytes never change; the first save writes v8 only; nothing earned is lost', () => {
  const raw7 = JSON.stringify(v7finished());
  const a = createMemoryAdapter({ [K7src]: raw7 }), s = mk(a), r = s.load();
  assert.equal(r.status, 'migrated-pending'); assert.equal(S.classify(r.state), 'v9'); assert.equal(anyWrites(a), 0);
  const v7 = v7finished();
  ['coins', 'stars', 'levels', 'records', 'gems', 'tree', 'hero', 'furniture', 'placements', 'certificates'].forEach((k) => assert.deepEqual(r.state[k], v7[k], k));
  assert.deepEqual(r.state.story, { prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: null } } });
  assert.equal(r.state.migration.v7Fingerprint, S.fingerprint(raw7));
  assert.equal(s.save(Object.assign({}, r.state, { coins: 13 })), 'saved');
  assert.deepEqual(Object.keys(a.data).sort(), [K7src, K9].sort());
  assert.equal(a.data[K7src], raw7); assert.equal(writesTo(a, K7src), 0);
  assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9');
  assert.equal(JSON.parse(a.data[K9]).coins, 13);
});

test('v8 present: it wins over v7; a v7 that differs afterwards only raises v7Changed, nothing is merged, v7 never written', () => {
  const raw7 = JSON.stringify(v7finished());
  const a = createMemoryAdapter({ [K7src]: raw7 }), s = mk(a), r = s.load();
  s.save(Object.assign({}, r.state, { coins: 40 }));
  const same = mk(a).load();
  assert.equal(same.status, 'ok'); assert.equal(same.state.coins, 40); assert.equal(same.v7Changed, false);
  a.data[K7src] = raw7.replace('"coins":12', '"coins":99');   // an older build played on
  const changed = mk(a).load();
  assert.equal(changed.state.coins, 40); assert.equal(changed.v7Changed, true);
  assert.equal(writesTo(a, K7src), 0);
});

test('a damaged v7 (and no v8): readonly v7-damaged, kept as it is, a rebuild from a complete v6 is offered; a v7 claiming a newer version blocks', () => {
  const raw6 = JSON.stringify(Object.assign(S.freshSaveV6(), fruitDone(), gemsOk()));
  const a = createMemoryAdapter({ [K7src]: '{bad', [K6]: raw6 }), s = mk(a), r = s.load();
  assert.equal(r.reason, 'v7-damaged'); assert.equal(r.mode, 'readonly'); assert.equal(r.actions.rebuild, true);
  assert.equal(a.data[K7src], '{bad'); assert.equal(anyWrites(a), 0);
  const b = createMemoryAdapter({ [K7src]: JSON.stringify({ schemaVersion: 10 }) }), r2 = mk(b).load();
  assert.equal(r2.status, 'blocked'); assert.equal(anyWrites(b), 0);
});

test('the whole point of v8: an old save of every kind keeps every star, coin, gem, certificate and piece of furniture through the store', () => {
  const v7 = Object.assign(S.freshSaveV7(), fruitDone(), gemsOk(), { coins: 77, stars: 91, furniture: ['rug.rainbow'], placements: { rug: 'rug.rainbow' }, certificates: [{ taskId: FRUIT, date: D }] });
  v7.levels = lv(FRUIT, 3);
  const a = createMemoryAdapter({ [K7src]: JSON.stringify(v7) }), s = mk(a), r = s.load();
  s.save(r.state);
  const back = mk(a).load().state;
  ['coins', 'stars', 'furniture', 'placements', 'certificates', 'gems', 'levels', 'records'].forEach((k) => assert.deepEqual(back[k], v7[k], k));
});

// ---- explorer-v8 is the newest read-only source (the sea chapter) ----
const K8src = 'explorer-v8';
const H9 = require('../../src/domain/home.js');
const floor9 = () => { const furniture = [], placements = {}; G.FLOOR_SLOTS.forEach((slot) => { const p = H9.CATALOG.find((c) => c.slot === slot); furniture.push(p.id); placements[slot] = p.id; }); return { furniture, placements }; };
const v8src = (o) => JSON.stringify(Object.assign(S.freshSaveV8(), o));
test('v8 only: migrated in memory, NOTHING is written on load, the v8 bytes never change (not on load, not on the first save); the first save writes v9 only; the v8 text is fingerprinted', () => {
  const raw = v8src(Object.assign({ coins: 12 }, fruitDone(), gemsOk()));
  const a = createMemoryAdapter({ [K8src]: raw }), s = mk(a), r = s.load();
  assert.equal(r.status, 'migrated-pending'); assert.equal(r.mode, 'rw'); assert.equal(r.state.schemaVersion, 9); assert.equal(r.state.coins, 12);
  assert.equal(anyWrites(a), 0); assert.equal(K9 in a.data, false); assert.equal(r.v8Changed, false);
  assert.equal(r.state.migration.v8Fingerprint, S.fingerprint(raw));
  assert.equal(s.save(r.state), 'saved');
  assert.equal(a.data[K8src], raw, 'explorer-v8 is word for word what it was'); assert.equal(writesTo(a, K8src), 0);
  assert.equal(S.classify(JSON.parse(a.data[K9])), 'v9');
  const again = mk(a).load(); assert.equal(again.status, 'ok'); assert.equal(again.v8Changed, false); assert.equal(a.data[K8src], raw);
});
test('the old page was still open and played on in v8: the new page does not merge, the v9 progress does not shrink, and v8Changed says so (also after a reload)', () => {
  const raw = v8src(Object.assign({ coins: 12 }, fruitDone(), gemsOk()));
  const a = createMemoryAdapter({ [K8src]: raw }), s = mk(a), r = s.load();
  assert.equal(s.save(Object.assign({}, r.state, { coins: 30 })), 'saved');
  const v9text = a.data[K9];
  // the old build plays one more level and writes v8 again
  const played = v8src(Object.assign({ coins: 99, stars: 50 }, fruitDone(), gemsOk()));
  a.data[K8src] = played;
  const before = Object.assign({}, a.data);
  const r2 = mk(a).load();
  assert.equal(r2.status, 'ok'); assert.equal(r2.state.coins, 30, 'the v9 progress is what the page shows'); assert.equal(r2.v8Changed, true);
  assert.deepEqual(a.data, before, 'loading changes no byte of either key'); assert.equal(a.data[K9], v9text); assert.equal(a.data[K8src], played);
  assert.equal(mk(a).load().v8Changed, true, 'the note stays');
});
test('E: a home furnished before the update and no gem in the v8 save: the gem is given once on the first load; loading twice, saving, reloading give the same one gem', () => {
  const f = floor9(), raw = v8src({ coins: 7, furniture: f.furniture, placements: f.placements });
  const a = createMemoryAdapter({ [K8src]: raw });
  const r1 = mk(a).load(), r2 = mk(a).load();
  assert.equal(r1.state.gems.creative.source, 'home'); assert.equal(Object.keys(r1.state.gems).length, 1);
  assert.equal(anyWrites(a), 0);
  const s = mk(a), r = s.load(); assert.equal(s.save(r.state), 'saved');
  const gemDate = JSON.parse(a.data[K9]).gems.creative.date;
  const r3 = mk(a).load(), r4 = mk(a).load();
  assert.equal(r3.status, 'ok'); assert.deepEqual(r3.state.gems, r4.state.gems); assert.equal(r3.state.gems.creative.date, gemDate); assert.equal(Object.keys(r3.state.gems).length, 1);
  assert.equal(a.data[K8src], raw);
});
test('a v8 that is damaged (no v9): readonly v8-damaged, kept as it is, a rebuild from a complete v7 is offered; a v8 key claiming a newer version blocks', () => {
  const raw7 = JSON.stringify(Object.assign(S.freshSaveV7(), fruitDone(), gemsOk()));
  const a = createMemoryAdapter({ [K8src]: '{bad', [K7src]: raw7 }), s = mk(a), r = s.load();
  assert.equal(r.reason, 'v8-damaged'); assert.equal(r.mode, 'readonly'); assert.equal(r.actions.rebuild, true);
  assert.equal(a.data[K8src], '{bad'); assert.equal(anyWrites(a), 0);
  const b = createMemoryAdapter({ [K8src]: JSON.stringify({ schemaVersion: 10 }) }), r2 = mk(b).load();
  assert.equal(r2.status, 'blocked'); assert.equal(anyWrites(b), 0);
});
test('v9 present: it wins over a v8 that is the very text it was made from (no note) and over older keys that differ (their own notes)', () => {
  const raw8 = v8src({ coins: 4 });
  const a = createMemoryAdapter({ [K8src]: raw8, [K7src]: JSON.stringify(Object.assign(S.freshSaveV7(), { coins: 3 })) });
  const s = mk(a), r = s.load(); assert.equal(s.save(r.state), 'saved');
  const r2 = mk(a).load();
  assert.equal(r2.status, 'ok'); assert.equal(r2.state.coins, 4); assert.equal(r2.v8Changed, false); assert.equal(r2.v7Changed, true);
});
