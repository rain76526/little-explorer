'use strict';
// A story may carry `hints.wrong` (src/content/stories.js): one line the helper says for any wrong answer of that level.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/content/stories.js');

const L = (id, text, extra) => Object.assign({ id, text, pose: 'talk' }, extra || {});
const raw = (withWrong) => ({
  id: 'chX', area: 'logic', npcId: 'fox', gemId: 'cognition', helper: 'butter',
  stories: [{ id: 'chX.s1', levelId: 'logic.pattern.abab.L1', entry: [L('x.e1', '一', { role: 'problem' })], replay: [L('x.r1', '二')], complete: [L('x.c1', '三', { role: 'result' })],
    hints: withWrong ? { wrong: L('x.w1', '先看顏色，再選一張。', { pose: 'wonder' }) } : {} }], transitions: {}
});

test('hints.wrong: its words are a voice line, it is said by the chapter helper, and it is counted among the chapter\'s voice ids', () => {
  const b = S.build(raw(true));
  assert.equal(b.lines['x.w1'], '先看顏色，再選一張。');
  const s = b.chapter.stories[0];
  assert.deepEqual(s.hints.wrong.ids, ['x.w1']);
  assert.equal(s.hints.wrong.speaker, 'butter');
  assert.equal(s.hints.wrong.pose, 'wonder');
  assert.ok(S.voiceIds(b.chapter).includes('x.w1'));
  assert.equal(Object.isFrozen(s.hints), true);
});
test('no hints.wrong: null, and nothing else about the story changes', () => {
  const s = S.build(raw(false)).chapter.stories[0];
  assert.equal(s.hints.wrong, null); assert.equal(s.hints.idle, null); assert.equal(s.hints.kind, null);
});
test('register: the helper of the wrong-answer line is known to speakerOf', () => {
  const c = S.build(Object.assign(raw(true), { id: 'chW' })).chapter;
  S.register(Object.assign({}, c));
  assert.equal(S.speakerOf('x.w1'), 'butter');
});
