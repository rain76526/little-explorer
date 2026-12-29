'use strict';
// Save schema v4 (V0.2 phase 1): level progress, star-less certificates that follow from it, placements.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');
const T = require('../../src/domain/tasks.js');

const D = '2026-12-20T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const L1 = FRUIT + '.L1';
const v4 = (o) => Object.assign(S.freshSaveV4(), o);
const allThree = (taskId) => Object.fromEntries(T.levelIdsOf(taskId).map((l) => [l, { bestStars: 3, coinsEarned: 5 }]));
const lrec = (levelId, n) => ({ area: T.getLevel(levelId).area, taskId: T.getLevel(levelId).taskId, levelId, instanceId: levelId + '@t-' + n + '-aaaaaa', attempts: 1, date: D });

test('keys: current data lives in explorer-v9, older keys keep their names', () => {
  assert.equal(S.SAVE_KEY, 'explorer-v9');
  assert.equal(S.SAVE_KEY_V6, 'explorer-v6');
  assert.equal(S.SAVE_KEY_V5, 'explorer-v5');
  assert.equal(S.SAVE_KEY_V4, 'explorer-v4');
  assert.equal(S.SAVE_KEY_V3, 'explorer-v3');
  assert.equal(S.SAVE_KEY_V2, 'explorer-v2');
  assert.equal(S.LEGACY_KEY, 'explorer-v1');
});

test('coins paid per best star count: 1, 3, 5', () => {
  assert.deepEqual({ ...S.COINS_BY_STARS }, { 1: 1, 2: 3, 3: 5 });
  assert.throws(() => { 'use strict'; S.COINS_BY_STARS[3] = 99; });
});

test('fresh v4 save is valid, independent and classified v4', () => {
  const f = S.freshSaveV4();
  assert.deepEqual(f, { schemaVersion: 4, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, migration: null });
  assert.equal(S.validateV4(f), true);
  assert.equal(S.classify(f), 'v4');
  f.levels.x = 1; f.placements.y = 'z';
  assert.deepEqual(S.freshSaveV4().levels, {});
  assert.deepEqual(S.freshSaveV4().placements, {});
});

test('levels: known ids, bestStars 1..3, coinsEarned a whole number up to what that best pays', () => {
  const ok = (levels) => S.validateV4(v4({ levels }));
  assert.equal(ok({ [L1]: { bestStars: 1, coinsEarned: 1 } }), true);
  assert.equal(ok({ [L1]: { bestStars: 2, coinsEarned: 3 } }), true);
  assert.equal(ok({ [L1]: { bestStars: 3, coinsEarned: 5 } }), true);
  assert.equal(ok({ [L1]: { bestStars: 3, coinsEarned: 0 } }), true, 'paid less than the best pays: the next win pays the rest');
  assert.equal(ok({ [L1]: { bestStars: 1, coinsEarned: 2 } }), false, 'more than 1 star pays');
  assert.equal(ok({ [L1]: { bestStars: 3, coinsEarned: 6 } }), false);
  for (const bad of [0, 4, -1, 1.5, '3', null, undefined]) assert.equal(ok({ [L1]: { bestStars: bad, coinsEarned: 0 } }), false, String(bad));
  for (const bad of [-1, 1.5, '1', null, undefined]) assert.equal(ok({ [L1]: { bestStars: 1, coinsEarned: bad } }), false, String(bad));
  assert.equal(ok({ 'math.count.fruit.L5': { bestStars: 1, coinsEarned: 1 } }), false, 'unknown level');
  assert.equal(ok({ [FRUIT]: { bestStars: 1, coinsEarned: 1 } }), false, 'a task id is not a level id');
  assert.equal(ok(JSON.parse('{"__proto__":{"bestStars":1,"coinsEarned":1}}')), false, 'an own __proto__ key from JSON');
  assert.equal(ok([]), false);
  assert.equal(ok(null), false);
  assert.equal(ok({ [L1]: 'x' }), false);
});

test('certificates: only for a task whose four levels all have 3 stars; one per task; star-less', () => {
  const cert = { taskId: FRUIT, date: D };
  assert.equal(S.validateV4(v4({ levels: allThree(FRUIT), certificates: [cert] })), true);
  assert.equal(S.validateV4(v4({ certificates: [cert] })), false, 'no levels at all');
  const lv = allThree(FRUIT); lv[FRUIT + '.L4'] = { bestStars: 2, coinsEarned: 3 };
  assert.equal(S.validateV4(v4({ levels: lv, certificates: [cert] })), false, 'one level at 2 stars');
  const three = allThree(FRUIT); delete three[FRUIT + '.L2'];
  assert.equal(S.validateV4(v4({ levels: three, certificates: [cert] })), false, 'a level missing');
  assert.equal(S.validateV4(v4({ levels: allThree(FRUIT), certificates: [cert, cert] })), false, 'duplicate');
  assert.equal(S.validateV4(v4({ levels: allThree(FRUIT), certificates: [{ taskId: 'nope', date: D }] })), false);
  assert.equal(S.validateV4(v4({ levels: allThree(FRUIT), certificates: [{ taskId: FRUIT }] })), false, 'date required');
  assert.equal(S.validateV4(v4({ levels: allThree(FRUIT) })), true, 'all four at 3 stars without a certificate is fine (settle makes it)');
  // a star count on a certificate is an unknown field, not part of v4
  assert.equal(S.classify(v4({ levels: allThree(FRUIT), certificates: [{ taskId: FRUIT, stars: 3, date: D }] })), 'unsupported');
});

test('placements: a plain object of non-empty strings, shape only', () => {
  assert.equal(S.validateV4(v4({ placements: { bed: 'bed-blue', plant: '🪴' } })), true);
  assert.equal(S.validateV4(v4({ placements: { unknownSlot: 'unknownThing' } })), true, 'not checked against furniture or rooms');
  assert.equal(S.validateV4(v4({ placements: { bed: '' } })), false);
  assert.equal(S.validateV4(v4({ placements: { '': 'x' } })), false);
  assert.equal(S.validateV4(v4({ placements: { bed: 3 } })), false);
  assert.equal(S.validateV4(v4({ placements: { bed: ['x'] } })), false);
  assert.equal(S.validateV4(v4({ placements: [] })), false);
  assert.equal(S.validateV4(v4({ placements: null })), false);
  const noPlacements = v4(); delete noPlacements.placements;
  assert.equal(S.validateV4(noPlacements), false, 'placements is required');
});

test('records: old shapes stay valid; a level record needs its level, its task and its own instance id', () => {
  assert.equal(S.validateV4(v4({ records: [{ area: 'math', attempts: 1, date: D }] })), true, 'v1-style, no ids');
  assert.equal(S.validateV4(v4({ records: [{ area: 'math', taskId: FRUIT, instanceId: FRUIT + '@t-1-aaaaaa', attempts: 1, date: D }] })), true, 'v2/v3-style');
  assert.equal(S.validateV4(v4({ records: [lrec(L1, 1)] })), true);
  const bad = (o) => S.validateV4(v4({ records: [Object.assign(lrec(L1, 1), o)] }));
  assert.equal(bad({ levelId: 'math.count.fruit.L9' }), false);
  assert.equal(bad({ taskId: 'logic.pattern.abab' }), false, 'task must be the level\'s task');
  assert.equal(bad({ area: 'logic' }), false);
  assert.equal(bad({ instanceId: 'math.count.fruit.L2@t-1-aaaaaa' }), false, 'instance of another level');
  assert.equal(bad({ instanceId: undefined }), false);
  assert.equal(bad({ taskId: undefined }), false);
  assert.equal(bad({ attempts: 0 }), false);
  assert.equal(bad({ date: 5 }), false);
  assert.equal(S.validateV4(v4({ records: [lrec(L1, 1), lrec(L1, 1)] })), false, 'same instance twice');
});

test('migration note: object with a time and at least one fingerprint', () => {
  const m = (o) => S.classify(v4({ migration: Object.assign({ v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: 'a-1', at: D }, o) }));
  assert.equal(m({}), 'v4');
  assert.equal(m({ v1Fingerprint: 'b-2', v3Fingerprint: null }), 'v4');
  assert.equal(m({ v3Fingerprint: null }), 'damaged', 'all null: not a note');
  assert.equal(m({ v3Fingerprint: '' }), 'damaged');
  assert.equal(m({ v2Fingerprint: 5 }), 'damaged');
  assert.equal(m({ at: undefined }), 'damaged');
  assert.equal(S.classify(v4({ migration: 'x' })), 'damaged');
});

test('classify: unknown fields make v4 unsupported (kept as it is); schemaVersion > 9 is future; a v4 shape claiming v5 or v6 is damaged; broken is damaged', () => {
  assert.equal(S.classify(v4({ extra: 1 })), 'unsupported');
  assert.equal(S.classify(v4({ records: [Object.assign(lrec(L1, 1), { note: 'x' })] })), 'unsupported');
  assert.equal(S.classify(v4({ levels: { [L1]: { bestStars: 1, coinsEarned: 1, extra: 1 } } })), 'unsupported');
  assert.equal(S.classify(v4({ schemaVersion: 5 })), 'damaged');
  assert.equal(S.classify(v4({ schemaVersion: 6 })), 'damaged');
  assert.equal(S.classify(v4({ schemaVersion: 10 })), 'future');
  assert.equal(S.classify({ schemaVersion: 10, coins: 'x' }), 'future');
  assert.equal(S.classify(v4({ coins: -1 })), 'damaged');
  assert.equal(S.classify(v4({ coins: 1, extra: 1, stars: 'x' })), 'damaged', 'unknown + broken is damaged');
  assert.equal(S.classify(v4({ furniture: ['a', 'a'] })), 'damaged');
  assert.equal(S.classify(null), 'damaged');
});

test('v3 and v2 shapes are not accepted as v4 and the other way round', () => {
  assert.equal(S.validateV3(v4()), false);
  assert.equal(S.validateV4(S.freshSaveV3()), false);
  assert.equal(S.validateV4(Object.assign(S.freshSaveV3(), { schemaVersion: 4 })), false);
  assert.equal(S.classify(S.freshSaveV3()), 'v3');
  assert.equal(S.classify(S.freshSaveV2()), 'v2');
});

test('fingerprint is unchanged', () => {
  assert.equal(S.fingerprint('abc'), S.fingerprint('abc'));
  assert.notEqual(S.fingerprint('abc'), S.fingerprint('abd'));
});
