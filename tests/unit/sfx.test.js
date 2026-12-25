'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/voice/sfx.js');

test('without audio support play() does not throw, reports false, and logs the id', () => {
  const before = S.log.length;
  assert.equal(S.play('sfx.feedback.try-again'), false);
  assert.equal(S.play('sfx.unknown'), false);
  assert.deepEqual(S.log.slice(before), ['sfx.feedback.try-again', 'sfx.unknown']);
});

test('the two feedback sounds exist', () => {
  assert.equal(S.ids().includes('sfx.feedback.success') && S.ids().includes('sfx.feedback.try-again'), true);
});
