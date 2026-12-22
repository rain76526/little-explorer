'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const G = require('../../src/content/voice-lines-guide.js');

test('the 13 guide lines are registered, have text, and are all pending recording', () => {
  assert.equal(Object.keys(G.LINES).length, 13);
  assert.deepEqual(G.PENDING.slice().sort(), Object.keys(G.LINES).sort());
  for (const [id, text] of Object.entries(G.LINES)) {
    assert.equal(VL.has(id), true, id); assert.equal(VL.textOf(id), text); assert.equal(VL.audioFile(id), null, id + ' has no recording yet');
  }
});
test('each guide line is one short spoken instruction: no numbers, no placeholders, no word that blames', () => {
  for (const [id, text] of Object.entries(G.LINES)) {
    assert.doesNotMatch(text, /[0-9０-９{}]/, id);
    assert.doesNotMatch(text, /錯|不對|失敗|笨/, id);
    assert.ok(text.length <= 18, id + ' is long for a five-year-old: ' + text);
  }
});
test('the main voice list itself does not contain them (they are registered, so the main list and its coverage test stay as they were)', () => {
  assert.equal(Object.keys(VL.LINES).some((k) => k in G.LINES), false);
});
