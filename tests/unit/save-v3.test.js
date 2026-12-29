'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/domain/save.js');

const D = '2026-12-19T00:00:00.000Z';
const v3 = (o) => Object.assign({ schemaVersion: 3, coins: 0, stars: 0, records: [], furniture: [], firstRewards: [], certificates: [], migration: null }, o);
const cert = (o) => Object.assign({ taskId: 'math.count.fruit', stars: 3, date: D }, o);
const withCert = (c) => v3({ firstRewards: ['math.count.fruit'], certificates: [c || cert()] });

test('keys: v3 data lives in explorer-v3, older keys keep their names', () => {
  assert.equal(S.SAVE_KEY_V3, 'explorer-v3');
  assert.equal(S.SAVE_KEY_V2, 'explorer-v2');
  assert.equal(S.LEGACY_KEY, 'explorer-v1');
});

test('freshSaveV3 validates and has empty certificates', () => {
  const f = S.freshSaveV3();
  assert.equal(S.validateV3(f), true);
  assert.deepEqual(f.certificates, []);
  assert.equal(f.schemaVersion, 3);
});

test('classify: valid v3 -> v3', () => {
  assert.equal(S.classify(v3()), 'v3');
  assert.equal(S.classify(withCert()), 'v3');
  assert.equal(S.classify(v3({ migration: { v1Fingerprint: 'a-1', v2Fingerprint: null, at: D } })), 'v3');
  assert.equal(S.classify(v3({ migration: { v1Fingerprint: null, v2Fingerprint: 'b-2', at: D } })), 'v3');
});

test('classify: v3 without certificates is damaged (required in v3)', () => {
  const s = v3(); delete s.certificates;
  assert.equal(S.classify(s), 'damaged');
});

test('classify: certificate rules (duplicate, unknown task, bad stars, bad date, not in firstRewards)', () => {
  const dupe = v3({ firstRewards: ['math.count.fruit'], certificates: [cert(), cert({ stars: 1 })] });
  assert.equal(S.classify(dupe), 'damaged');
  assert.equal(S.classify(withCert(cert({ taskId: 'nope' }))), 'damaged');
  for (const stars of [0, 4, 1.5, '3', null, NaN, -1]) assert.equal(S.classify(withCert(cert({ stars }))), 'damaged', String(stars));
  assert.equal(S.classify(withCert(cert({ date: 5 }))), 'damaged');
  assert.equal(S.classify(v3({ certificates: [cert()] })), 'damaged', 'certificate without firstRewards');
  assert.equal(S.classify(v3({ certificates: 'x' })), 'damaged');
  assert.equal(S.classify(v3({ certificates: [null] })), 'damaged');
});

test('classify: unknown field on v3 (top level, record, certificate) -> unsupported', () => {
  assert.equal(S.classify(v3({ avatarVariant: 'girl' })), 'unsupported');
  assert.equal(S.classify(withCert(cert({ note: 'x' }))), 'unsupported');
  assert.equal(S.classify(v3({ records: [{ area: 'math', attempts: 1, date: D, hintCount: 1 }] })), 'unsupported');
  assert.equal(S.classify(withCert(cert({ stars: 9, note: 'x' }))), 'damaged', 'unknown + broken -> damaged');
});

test('classify: migration note of v3 needs at least one fingerprint', () => {
  assert.equal(S.classify(v3({ migration: { v1Fingerprint: null, v2Fingerprint: null, at: D } })), 'damaged');
  assert.equal(S.classify(v3({ migration: { v1Fingerprint: '', v2Fingerprint: 'x-1', at: D } })), 'damaged');
  assert.equal(S.classify(v3({ migration: { v1Fingerprint: 'x-1', v2Fingerprint: 'y-1' } })), 'damaged');
});

test('classify: v3 shape under other versions is not accepted as v2 or v3', () => {
  assert.equal(S.classify(Object.assign(v3(), { schemaVersion: 2 })), 'unsupported', 'v2 with certificates is unknown-field v2');
  assert.equal(S.classify(Object.assign(v3(), { schemaVersion: 4 })), 'damaged', 'a v3 shape claiming v4 has no levels: damaged, not future');
  assert.equal(S.classify(Object.assign(v3(), { schemaVersion: 5 })), 'damaged', 'a v3 shape claiming v5 has no hero: damaged, not future');
  assert.equal(S.classify(Object.assign(v3(), { schemaVersion: 6 })), 'damaged', 'a v3 shape claiming v6: damaged, not future');
  assert.equal(S.classify(Object.assign(v3(), { schemaVersion: 10 })), 'future');
});

test('v2 with schemaVersion 3 is not valid v2 and vice versa', () => {
  assert.equal(S.validateV2(v3()), false);
  assert.equal(S.validateV3(Object.assign(v3(), { schemaVersion: 2 })), false);
});
