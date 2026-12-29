'use strict';
// The lines of the story flow that belong to no chapter (src/content/voice-lines-story.js): the stars of a round (Ryder's words, word for
// word), the question after a result, and the encouragement after a third wrong answer. A round only ever gives: no word takes away.
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
require('../../src/content/voice-lines-guide.js');
const V = require('../../src/content/voice-lines-story.js');
const S = require('../../src/content/scenes.js');

test('the star lines are Ryder\'s words, word for word', () => {
  assert.equal(VL.textOf('common.result.3'), '三顆星都拿到了，你好厲害！');
  assert.equal(VL.textOf('common.result.2'), '你這次拿到兩顆星，好棒唷！我們再加油，再玩一次。');
  assert.equal(VL.textOf('common.result.1'), '你這次拿到一顆星，好棒唷！我們再加油，再玩一次。');
  assert.equal(VL.textOf('common.fail'), '沒關係，我們再試一次。');
  assert.equal(VL.textOf('story.choose.end'), VL.textOf('story.choose'), 'the last story asks the same final sentence');
  assert.equal(VL.textOf('story.choose'), '想再玩一次，就碰圓箭頭；想繼續，就碰發光腳印，跟我往前走。');
});

test('starLine picks the line of the stars of the round', () => {
  assert.deepEqual([1, 2, 3].map(V.starLine), ['common.result.1', 'common.result.2', 'common.result.3']);
  assert.equal(V.starLine(0), 'common.result.1'); assert.equal(V.starLine(9), 'common.result.3');
});

test('nothing a child hears or reads about a result takes anything away', () => {
  const BAD = /少|扣|失去|沒拿到|失敗|不對|輸/;
  ['common.result.1', 'common.result.2', 'common.result.3', 'common.fail', 'story.choose', 'story.choose.end', 'ui.fail.again'].forEach((id) => assert.doesNotMatch(VL.textOf(id), BAD, id));
});

test('every line exists and is pending (not recorded yet); none is empty', () => {
  V.PENDING.forEach((id) => { assert.equal(VL.has(id), true, id); assert.ok(VL.textOf(id).length >= 6, id); });
  assert.equal(V.PENDING.length, 5 + 8, 'five story lines and the guide sentence of the seven places and the sea');
});

test('the guide sentence: the same words for each place of the main story, only its name changes; it takes nothing away', () => {
  const names = { math: '水果商店', logic: '智慧森林', story: '故事屋', garden: '花園', farm: '農場', home: '我的家', sea: '海邊', cloudhouse: '雲屋' };
  Object.keys(names).forEach((p) => {
    assert.equal(VL.textOf('guide.follow.' + p), '我們先跟著發光腳印，去' + names[p] + '。', p);
    assert.doesNotMatch(VL.textOf('guide.follow.' + p), /少|扣|失去|沒拿到|失敗|不對|輸|不能|不行/);
  });
});

test('scenes.byNpc: a line said by another character borrows his scene (Butter comforts in every place)', () => {
  assert.equal(S.byNpc('butter').npc.name, '奶油');
  assert.equal(S.byNpc('rabbit').area, 'math');
  assert.equal(S.byNpc('nobody'), null);
  ['talk', 'happy', 'wonder'].forEach((pose) => assert.ok(S.byNpc('butter').npc.poses[pose], pose));
});
