'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const MV = require('../../src/content/voice-lines-minigame.js');
const fs = require('node:fs');

test('the 21 mini-game lines (water sort and puzzle) are registered, have text, and are all marked pending recording', () => {
  assert.equal(Object.keys(MV.LINES).length, 21);
  assert.deepEqual(MV.PENDING.slice().sort(), Object.keys(MV.LINES).sort());
  for (const [id, text] of Object.entries(MV.LINES)) {
    assert.equal(VL.has(id), true, id); assert.equal(VL.textOf(id), text); assert.equal(VL.audioFile(id), null, id + ' has no recording yet');
  }
});
test('the spec section 6.2 wording is kept word for word', () => {
  assert.equal(VL.textOf('watersort.invalid-target'), '這瓶現在不能接水，換一瓶試試。');
  assert.equal(VL.textOf('watersort.dead-end'), '現在沒有可走的步，試試復原一步或重新開始。');
  assert.equal(VL.textOf('watersort.progress-not-saved'), '這次完成了，但進度暫時沒有記住。');
});
test('no line says wrong or failed, or speaks a number or colour name', () => {
  for (const text of Object.values(MV.LINES)) {
    assert.equal(/錯|失敗|輸/.test(text), false, text);
    assert.equal(/[0-9０-９]|紅|藍|綠|黃|紫|橙|粉/.test(text), false, text);
  }
});
test('register refuses to replace an existing line and keeps old lines as they were', () => {
  const before = VL.textOf('common.fail');
  assert.throws(() => VL.register({ 'common.fail': 'x' }), /already/);
  assert.throws(() => VL.register({ 'watersort.undo': 'x' }), /already/);
  assert.throws(() => VL.register({ 'new.line': '  ' }), /text/);
  assert.equal(VL.textOf('common.fail'), before);
  assert.equal(VL.has('__proto__'), false); assert.equal(VL.has('toString'), false);
});
test('the main voice list itself is unchanged: its own LINES do not contain the mini-game lines', () => {
  assert.equal(Object.keys(VL.LINES).some((k) => /^(watersort|minigame)\./.test(k)), false);
});
