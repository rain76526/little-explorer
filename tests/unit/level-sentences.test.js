'use strict';
// Sentences a child hears are read aloud to someone who cannot read: no letters-as-jargon, and what is said is what is on the screen.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');

const said = (id) => [].concat(L.get(id).voice.instruction).map((k) => VL.textOf(k)).join('');

test('no instruction says ABAB (a jargon word a five-year-old does not know)', () => {
  L.ids().forEach((id) => assert.doesNotMatch(said(id), /ABAB/, id));
});
test('pattern L4: the bridge sentence names the colours the child has to end up with (red blue red blue), and screen = voice', () => {
  const l = L.get('logic.pattern.abab.L4');
  assert.equal(l.prompt, said('logic.pattern.abab.L4'));
  assert.equal(l.prompt, '橋上有兩個洞。請照紅、藍、紅、藍的樣子，把洞補起來。');
  // the cells around the holes plus the expected answer really are red blue red blue red blue
  const cells = l.sequence.map((c) => (c.slot ? l.answer[0].expect[l.answer[0].slots.indexOf(c.slot)] : c.glyph.replace('svg:dot-', '')));
  assert.deepEqual(cells, ['red', 'blue', 'red', 'blue', 'red', 'blue']);
});
test('pattern L3 asks a question (what comes next), and screen = voice', () => {
  const l = L.get('logic.pattern.abab.L3');
  assert.equal(l.prompt, said('logic.pattern.abab.L3'));
  assert.equal(l.prompt, '紅、黃、藍，紅、黃，下一顆是什麼？');
});
