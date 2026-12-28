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

test('no sentence a child hears names the "done" button by its word: the button is a green tick now, so the voice says "the green tick"', () => {
  const ids = Object.keys(VL.LINES).filter((k) => /\.(instruction|complete)$|^common\.complete-choice$|\.complete$/.test(k));
  assert.ok(ids.length >= 10);
  ids.forEach((k) => assert.doesNotMatch(VL.textOf(k), /按完成/, k));
  assert.equal(VL.textOf('common.complete-choice'), '放好了，就碰一碰綠色勾勾吧。');
  assert.equal(VL.textOf('math.count.fruit.L1.complete'), '選好了嗎？按綠色的勾勾。');
  assert.equal(VL.textOf('logic.pattern.abab.L1.complete'), '選好下一顆，按綠色的勾勾。');
  assert.equal(VL.textOf('story.social.help-friend.L1.complete'), '兩步都選好，按綠色的勾勾。');
  assert.equal(VL.textOf('story.cause-effect.grow-plant.L1.complete'), '兩個答案都選好，按綠色的勾勾。');
});
test('the two instructions that named the button, and their on-screen text (same words)', () => {
  const a = L.get('math.count.fruit.L2'), b = L.get('story.sequence.wash-hands.L1');
  assert.equal(a.prompt, '蘋果放蘋果籃，香蕉放香蕉籃。蘋果四顆，香蕉兩根，放好了就按綠色的勾勾。');
  assert.equal(a.prompt, said('math.count.fruit.L2'));
  assert.equal(b.prompt, '小熊要吃點心。請排出洗手的四個步驟，排好了就按綠色的勾勾。');
  assert.equal(b.prompt, said('story.sequence.wash-hands.L1'));
});
test('the win and fail sentences name the button by colour and shape (green arrow, yellow turning arrow)', () => {
  const G = require('../../src/content/voice-lines-guide.js').LINES;
  assert.equal(G['ui.win.next'], '好棒！碰綠色箭頭，玩下一關吧。');
  assert.equal(G['ui.win.again'], '好棒！想再玩，就碰黃色轉圈圈的箭頭吧。');
  assert.equal(G['ui.fail.again'], '再試一次，碰黃色轉圈圈的箭頭吧。');
});
