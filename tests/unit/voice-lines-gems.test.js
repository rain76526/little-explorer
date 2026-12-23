'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const GL = require('../../src/content/voice-lines-gems.js');
const G = require('../../src/domain/gems.js');

test('every gem has its reward sentence and its name line, and the lines say the gem name from gems.js', () => {
  G.GEM_IDS.forEach((id) => {
    assert.equal(VL.has('scene.reward.gem.' + id), true, id); assert.equal(VL.has('gem.name.' + id), true, id);
    assert.equal(VL.textOf('gem.name.' + id), G.NAMES[id]);
    assert.ok(VL.textOf('scene.reward.gem.' + id).includes(G.NAMES[id]), id);
  });
});
test('all lines are registered, have text, and are pending recording', () => {
  assert.equal(Object.keys(GL.LINES).length, 21);
  assert.deepEqual(GL.PENDING.slice().sort(), Object.keys(GL.LINES).sort());
  for (const [id, text] of Object.entries(GL.LINES)) { assert.equal(VL.has(id), true, id); assert.equal(VL.textOf(id), text); assert.equal(VL.audioFile(id), null, id); }
});
test('each line is one short spoken sentence: no digits, no placeholders, nothing that blames', () => {
  for (const [id, text] of Object.entries(GL.LINES)) {
    assert.doesNotMatch(text, /[0-9０-９{}]/, id); assert.doesNotMatch(text, /錯|不對|失敗|笨/, id);
    assert.ok(text.length <= 18, id + ': ' + text);
  }
});
test('the main voice list itself does not contain them', () => {
  assert.equal(Object.keys(VL.LINES).some((k) => k in GL.LINES), false);
});
