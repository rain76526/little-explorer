'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { freshSave, isValidSave, isNonNegInt, SAVE_KEY } = require('../../src/domain/save.js');

test('current key is explorer-v9 (explorer-v6, explorer-v5, -v4, -v3, -v2 and -v1 are only read for migration)', () => assert.equal(SAVE_KEY, 'explorer-v9'));

test('fresh save is valid and starts at zero (T01)', () => {
  const s = freshSave();
  assert.deepEqual(s, { schemaVersion: 9, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: null, outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: false, chapters: {} }, migration: null, song: null });
  assert.equal(require('../../src/domain/save.js').validateV9(s), true);
});

test('freshSave returns independent objects', () => {
  const a = freshSave(); a.records.push({}); assert.deepEqual(freshSave().records, []);
});

test('V0.1 save shape is readable (old save compatibility)', () => {
  const old = { coins: 10, stars: 2, records: [{ area: 'math', attempts: 1, date: '2026-12-17T00:00:00.000Z' }], furniture: ['x'] };
  assert.equal(isValidSave(old), true);
});

test('extra unknown fields are allowed (forward compatible)', () => {
  assert.equal(isValidSave({ coins: 0, stars: 0, records: [], furniture: [], avatarVariant: 'girl', schemaVersion: 2 }), true);
});

test('isNonNegInt', () => {
  for (const ok of [0, 1, 99]) assert.equal(isNonNegInt(ok), true);
  for (const bad of [-1, 1.5, NaN, Infinity, '1', null, undefined]) assert.equal(isNonNegInt(bad), false);
});

const base = () => ({ coins: 0, stars: 0, records: [], furniture: [] });
const invalid = {
  'null': null,
  'string': 'x',
  'array': [],
  'coins string': { ...base(), coins: 'x' },
  'stars null': { ...base(), stars: null },
  'coins negative': { ...base(), coins: -1 },
  'coins fractional': { ...base(), coins: 1.5 },
  'records not array': { ...base(), records: {} },
  'record without area': { ...base(), records: [{ attempts: 1 }] },
  'record attempts 0': { ...base(), records: [{ area: 'math', attempts: 0 }] },
  'record attempts fractional': { ...base(), records: [{ area: 'math', attempts: 1.5 }] },
  'record null': { ...base(), records: [null] },
  'furniture not array': { ...base(), furniture: 'x' },
  'furniture non-string': { ...base(), furniture: [1] },
  'furniture duplicate': { ...base(), furniture: ['a', 'a'] }
};
for (const [name, value] of Object.entries(invalid)) {
  test('rejects: ' + name, () => assert.equal(isValidSave(value), false));
}
