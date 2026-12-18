'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { recordSuccess, REWARD } = require('../../src/domain/rewards.js');
const { isValidSave } = require('../../src/domain/save.js');

const start = () => ({ coins: 0, stars: 0, records: [], furniture: [] });

test('REW-01: one success gives +5 coins and +1 star', () => {
  assert.deepEqual(REWARD, { coins: 5, stars: 1 });
  const s = recordSuccess(start(), 'math', 0, '2026-12-18T00:00:00.000Z');
  assert.equal(s.coins, 5);
  assert.equal(s.stars, 1);
});

test('record stores wrongCount + 1 attempts, area and date', () => {
  const s = recordSuccess(start(), 'logic', 2, 'D');
  assert.deepEqual(s.records, [{ area: 'logic', attempts: 3, date: 'D' }]);
});

test('first-try success is attempts === 1 (PAR-01 first-success count)', () => {
  assert.equal(recordSuccess(start(), 'story', 0, 'D').records[0].attempts, 1);
});

test('does not mutate the input state', () => {
  const before = start();
  const copy = JSON.parse(JSON.stringify(before));
  recordSuccess(before, 'math', 0, 'D');
  assert.deepEqual(before, copy);
});

test('successes accumulate and the result is a valid save', () => {
  let s = start();
  s = recordSuccess(s, 'math', 0, 'a');
  s = recordSuccess(s, 'story', 1, 'b');
  assert.equal(s.coins, 10);
  assert.equal(s.stars, 2);
  assert.equal(s.records.length, 2);
  assert.equal(isValidSave(s), true);
});

test('keeps furniture and unknown extra fields', () => {
  const s = recordSuccess({ ...start(), furniture: ['f'], avatarVariant: 'boy' }, 'math', 0, 'D');
  assert.deepEqual(s.furniture, ['f']);
  assert.equal(s.avatarVariant, 'boy');
});
