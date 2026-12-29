'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');

const D = '2026-12-18T00:00:00.000Z';
const v2 = (o) => Object.assign({ schemaVersion: 2, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], migration: null }, o);
const rec = (o) => Object.assign({ area: 'math', taskId: 'math.count.fruit', instanceId: 'math.count.fruit@t-1-aaaaaa', attempts: 1, date: D }, o);

test('classify: no schemaVersion + valid v1 shape -> v1 (extra unknown fields still allowed, as before)', () => {
  assert.equal(S.classify({ coins: 1, stars: 1, records: [{ area: 'math', attempts: 1, date: D }], furniture: [] }), 'v1');
  assert.equal(S.classify({ coins: 0, stars: 0, records: [], furniture: [], avatarVariant: 'girl' }), 'v1');
});

test('classify: valid v2 -> v2', () => {
  assert.equal(S.classify(v2()), 'v2');
  assert.equal(S.classify(v2({ coins: 10, stars: 2, records: [rec(), { area: 'story', attempts: 2, date: D }], firstRewards: ['math.count.fruit'], furniture: ['a'], migration: { v1Fingerprint: 'abc-3', at: D } })), 'v2');
});

test('classify: schemaVersion integer > 9 -> future, whatever else is in it', () => {
  assert.equal(S.classify({ schemaVersion: 10 }), 'future');
  assert.equal(S.classify({ schemaVersion: 109, coins: 'x', anything: [1] }), 'future');
});

test('classify: other schemaVersion values -> damaged (not future, not v1)', () => {
  for (const sv of [1, 0, -1, '2', 2.5, null, NaN, true, [], {}]) {
    assert.equal(S.classify(v2({ schemaVersion: sv })), 'damaged', String(sv));
  }
});

test('classify: not an object -> damaged', () => {
  for (const x of [null, undefined, 'x', 5, true, []]) assert.equal(S.classify(x), 'damaged');
});

test('classify: unknown top-level field on v2 -> unsupported (not damaged)', () => {
  assert.equal(S.classify(v2({ avatarVariant: 'girl' })), 'unsupported');
  assert.equal(S.classify(v2({ records: [rec({ hintCount: 1 })] })), 'unsupported', 'unknown record field too');
});

test('classify: unknown field AND broken known field -> damaged', () => {
  assert.equal(S.classify(v2({ avatarVariant: 'girl', coins: -1 })), 'damaged');
});

const invalidV2 = {
  'coins negative': v2({ coins: -1 }),
  'coins fractional': v2({ coins: 1.5 }),
  'stars string': v2({ stars: '1' }),
  'records not array': v2({ records: {} }),
  'record attempts 0': v2({ records: [rec({ attempts: 0 })] }),
  'record area unknown': v2({ records: [{ area: 'nowhere', attempts: 1, date: D }] }),
  'record date missing': v2({ records: [{ area: 'math', attempts: 1 }] }),
  'record taskId without instanceId': v2({ records: [{ area: 'math', taskId: 'math.count.fruit', attempts: 1, date: D }] }),
  'record instanceId without taskId': v2({ records: [{ area: 'math', instanceId: 'math.count.fruit@t-1-aaaaaa', attempts: 1, date: D }] }),
  'record taskId unknown': v2({ records: [rec({ taskId: 'nope', instanceId: 'nope@t-1-aaaaaa' })] }),
  'record instanceId task part differs': v2({ records: [rec({ instanceId: 'logic.pattern.abab@t-1-aaaaaa' })] }),
  'record area differs from task area': v2({ records: [rec({ area: 'logic' })] }),
  'record instanceId not a string': v2({ records: [rec({ instanceId: 5 })] }),
  'duplicate instanceId': v2({ records: [rec(), rec()] }),
  'firstRewards not array': v2({ firstRewards: 'x' }),
  'firstRewards unknown task': v2({ firstRewards: ['nope'] }),
  'firstRewards duplicate': v2({ firstRewards: ['math.count.fruit', 'math.count.fruit'] }),
  'firstRewards non-string': v2({ firstRewards: [1] }),
  'firstRewards missing': (() => { const s = v2(); delete s.firstRewards; return s; })(),
  'furniture duplicate': v2({ furniture: ['a', 'a'] }),
  'furniture non-string': v2({ furniture: [1] }),
  'migration wrong type': v2({ migration: 'x' }),
  'migration empty fingerprint': v2({ migration: { v1Fingerprint: '', at: D } }),
  'migration missing at': v2({ migration: { v1Fingerprint: 'abc-3' } })
};
for (const [name, s] of Object.entries(invalidV2)) {
  test('validateV2 rejects: ' + name, () => {
    assert.equal(S.validateV2(s), false);
    assert.equal(S.classify(s), 'damaged');
  });
}

test('records without taskId/instanceId (migrated legacy rows) are fine in v2', () => {
  assert.equal(S.validateV2(v2({ records: [{ area: 'story', attempts: 1, date: D }] })), true);
});

test('validateV1 keeps the old rules; isValidSave is the same function', () => {
  assert.equal(S.isValidSave, S.validateV1);
  assert.equal(S.validateV1({ coins: 0, stars: 0, records: [], furniture: [], schemaVersion: 2 }), true, 'old validator ignored extra fields');
});

test('fingerprint: stable, depends on content, includes length', () => {
  const a = S.fingerprint('{"coins":5}');
  assert.equal(a, S.fingerprint('{"coins":5}'));
  assert.notEqual(a, S.fingerprint('{"coins":6}'));
  assert.match(a, /^[0-9a-f]{8}-\d+$/);
  assert.equal(S.fingerprint(''), S.fingerprint(''));
  assert.notEqual(S.fingerprint('a'), S.fingerprint('b'));
});

test('freshSaveV2 is valid v2 and independent per call', () => {
  const f = S.freshSaveV2();
  assert.equal(S.classify(f), 'v2');
  assert.deepEqual(f, v2());
  f.records.push({}); assert.deepEqual(S.freshSaveV2().records, []);
});

test('LEGACY_KEY and SAVE_KEY_V2 names', () => {
  assert.equal(S.LEGACY_KEY, 'explorer-v1');
  assert.equal(S.SAVE_KEY_V2, 'explorer-v2');
});
