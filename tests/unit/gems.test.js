'use strict';
// The six gems and the tree (src/domain/gems.js): which task makes which gem, when it is given, never twice, never taken back.
const test = require('node:test');
const assert = require('node:assert/strict');
const G = require('../../src/domain/gems.js');
const T = require('../../src/domain/tasks.js');
const H = require('../../src/domain/home.js');

const D = '2026-12-23T00:00:00.000Z';
const base = () => ({ coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, gems: {}, tree: { restoredOn: null } });
const withLevels = (taskId, stars, upTo) => {
  const s = base(); T.levelIdsOf(taskId).slice(0, upTo === undefined ? 4 : upTo).forEach((id) => { s.levels[id] = { bestStars: stars, coinsEarned: 1 }; }); return s;
};
const deepFreeze = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) deepFreeze(v); }); return o; };
const furnished = (omit) => {
  const s = base();
  G.FLOOR_SLOTS.filter((x) => x !== omit).forEach((slot) => { const piece = H.CATALOG.find((c) => c.slot === slot); s.furniture.push(piece.id); s.placements[slot] = piece.id; });
  return s;
};

test('six gems in tree order, each with a name; the five task gems map to the five tasks, one each', () => {
  assert.deepEqual(G.GEM_IDS, ['math', 'cognition', 'language', 'social', 'nature', 'creative']);
  G.GEM_IDS.forEach((id) => assert.ok(G.NAMES[id], id));
  const tasks = T.LEGACY_DEFINITIONS ? T.LEGACY_DEFINITIONS.map((d) => d.id) : Object.keys(G.TASK_GEM);
  assert.deepEqual(Object.keys(G.TASK_GEM).sort(), tasks.slice().sort());
  assert.equal(new Set(Object.values(G.TASK_GEM)).size, 5);
  Object.entries(G.TASK_GEM).forEach(([t, g]) => { assert.ok(T.isKnownTaskId(t), t); assert.ok(G.isGemId(g)); assert.equal(G.taskOfGem(g), t); assert.equal(G.sourceOfGem(g), 'task:' + t); });
  assert.equal(G.taskOfGem('creative'), null); assert.equal(G.sourceOfGem('creative'), 'home');
  assert.equal(G.gemOfTask('nope'), null); assert.equal(G.isGemId('x'), false);
});

test('each task gem: given only when all four levels have been won (any stars), with its date and source', () => {
  Object.entries(G.TASK_GEM).forEach(([task, gem]) => {
    for (let n = 0; n < 4; n++) { const r = G.afterWin(withLevels(task, 1, n), task, D); assert.equal(r.gem, null, task + ' with ' + n + ' levels'); assert.deepEqual(r.state.gems, {}); }
    const r = G.afterWin(withLevels(task, 1), task, D);
    assert.deepEqual(r.gem, { id: gem, change: 'new' });
    assert.deepEqual(r.state.gems[gem], { date: D, source: 'task:' + task });
    assert.equal(G.count(r.state), 1);
  });
});
test('one star per level is enough (gems follow finishing, not perfection); a level that was never won is not', () => {
  const s = withLevels('math.count.fruit', 1); delete s.levels['math.count.fruit.L3'];
  assert.equal(G.afterWin(s, 'math.count.fruit', D).gem, null);
  s.levels['math.count.fruit.L3'] = { bestStars: 1, coinsEarned: 1 };
  assert.equal(G.afterWin(s, 'math.count.fruit', D).gem.id, 'math');
});
test("a win of one task never gives another task's gem, and an unknown task gives nothing", () => {
  const s = withLevels('math.count.fruit', 3);
  assert.equal(G.afterWin(s, 'logic.pattern.abab', D).gem, null);
  assert.equal(G.afterWin(s, 'no.such.task', D).gem, null);
});
test('never twice: with the gem already there nothing changes (same state object), replaying changes no date', () => {
  const first = G.afterWin(withLevels('logic.pattern.abab', 3), 'logic.pattern.abab', D);
  const again = G.afterWin(first.state, 'logic.pattern.abab', '2027-01-01T00:00:00.000Z');
  assert.equal(again.gem, null); assert.equal(again.state, first.state);
  assert.equal(again.state.gems.cognition.date, D);
});
test('creative (F): since v9 a furnished home gives NO gem - all five floor places filled, one missing, any order: nothing; check() and afterHome() agree', () => {
  G.FLOOR_SLOTS.forEach((missing) => assert.equal(G.afterHome(furnished(missing), D).gem, null, missing));
  assert.equal(G.afterHome(base(), D).gem, null);
  const f = furnished(), r = G.afterHome(f, D);
  assert.equal(r.gem, null); assert.equal(r.state, f, 'the very same state object, nothing written'); assert.equal(G.owned(r.state, 'creative'), false);
  assert.equal(G.check(f, 'creative', D).gem, null); assert.equal(G.check(f, 'creative', D).state, f);
  assert.equal(G.homeFurnished(f), true, 'the furnished-home rule is still known (the v8 -> v9 migration uses it once)');
});
test('creative (F): the sea chapter is what gives it - a furnished home does not stand in for it, four sea levels do', () => {
  const f = furnished();
  const sea = Object.assign({}, f, { levels: Object.assign({}, f.levels, withLevels('sea.concert', 1).levels) });
  const r = G.chapterAward(sea, 'ch06', D, [{ id: 'ch06', gemId: 'creative', levelIds: T.levelIdsOf('sea.concert') }]);
  assert.deepEqual(r.gem, { id: 'creative', change: 'new' }); assert.deepEqual(r.state.gems.creative, { date: D, source: 'chapter:sea.concert' });
});
test('creative that was given is never taken back: pieces recalled later leave the gem', () => {
  const f = Object.assign(furnished(), { gems: { creative: { date: D, source: 'home' } } });
  const after = Object.assign({}, f, { placements: {} });
  assert.equal(G.owned(after, 'creative'), true);
  assert.equal(G.afterHome(after, '2028-01-01T00:00:00.000Z').state.gems.creative.date, D);
});
test('inputs are never mutated (deep-frozen state works)', () => {
  const s = deepFreeze(withLevels('story.social.help-friend', 2));
  const r = G.afterWin(s, 'story.social.help-friend', D);
  assert.equal(r.gem.id, 'social'); assert.deepEqual(s.gems, {});
  const h = deepFreeze(furnished()); assert.equal(G.afterHome(h, D).gem, null);
  assert.deepEqual(h.gems, {});
});
test('bad input: an unknown gem id or a missing date gives nothing', () => {
  const s = withLevels('math.count.fruit', 3);
  assert.equal(G.check(s, 'nope', D).gem, null);
  assert.equal(G.check(s, 'math').gem, null);
  assert.equal(G.check(s, 'math', 5).gem, null);
});
test('view: six rows in tree order with owned flag and date; count/complete/treeStage follow the gems', () => {
  let s = base(); assert.equal(G.count(s), 0); assert.equal(G.treeStage(s), 0); assert.equal(G.complete(s), false);
  assert.deepEqual(G.view(s).map((v) => v.owned), [false, false, false, false, false, false]);
  s = G.afterWin(withLevels('math.count.fruit', 1), 'math.count.fruit', D).state;
  const v = G.view(s); assert.equal(v[0].id, 'math'); assert.equal(v[0].owned, true); assert.equal(v[0].date, D); assert.equal(v[0].name, '數學寶石');
  assert.equal(G.treeStage(s), 1);
});
test('the tree: only with all six gems, only once; restoredOn is never overwritten', () => {
  let s = base();
  assert.deepEqual([G.restoreTree(s, D).ok, G.restoreTree(s, D).reason], [false, 'incomplete']);
  G.GEM_IDS.forEach((id) => { s = Object.assign({}, s, { gems: Object.assign({}, s.gems, { [id]: { date: D, source: G.sourceOfGem(id) } }) }); });
  assert.equal(G.complete(s), true); assert.equal(G.treeStage(s), 6); assert.equal(G.restored(s), false);
  const r = G.restoreTree(s, D);
  assert.equal(r.ok, true); assert.deepEqual(r.state.tree, { restoredOn: D }); assert.equal(G.restored(r.state), true);
  const again = G.restoreTree(r.state, '2030-01-01T00:00:00.000Z');
  assert.equal(again.ok, false); assert.equal(again.reason, 'already'); assert.equal(again.state, r.state);
  assert.equal(G.restoreTree(s, undefined).reason, 'bad-input');
});
