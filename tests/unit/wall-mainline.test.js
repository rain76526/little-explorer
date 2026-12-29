'use strict';
// The certificate wall with the mainline tasks: the old five never move; a mainline place appears only when its chapter is released
// or the child already holds its certificate (so while only chapter 1 is out, the wall is the five places it always was).
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../../src/domain/home.js');
const S = require('../../src/domain/save.js');

const OLD = ['math.count.fruit', 'logic.pattern.abab', 'story.sequence.wash-hands', 'story.social.help-friend', 'story.cause-effect.grow-plant'];
const NEW = ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'sea.concert', 'cloudhouse.restore-star'];

test('nothing released, nothing held: the wall is the five old places', () => {
  const w = H.wallCertificates(S.freshSaveV8());
  assert.deepEqual(w.map((c) => c.taskId), OLD);
  assert.equal(w.every((c) => c.filled === false && c.title), true);
  assert.deepEqual(H.MAINLINE_TASKS.slice(), NEW);
  assert.equal(H.taskReleased(NEW[0]), false); assert.equal(H.areaReleased('forest'), false);
});

test('released chapters add their place in chapter order; the old five keep their place', () => {
  const w = H.wallCertificates(S.freshSaveV8(), (id) => id === NEW[0] || id === NEW[2]);
  assert.deepEqual(w.map((c) => c.taskId), OLD.concat([NEW[0], NEW[2]]));
  assert.deepEqual(H.wallCertificates(S.freshSaveV8(), () => true).map((c) => c.taskId), OLD.concat(NEW));
});

test('a certificate the child already holds shows its place even when the chapter is not released; a certificate fills its own place', () => {
  const certs = [{ taskId: 'cloudhouse.restore-star', date: 'd' }, { taskId: 'math.count.fruit', date: 'd' }, { taskId: 'story.garden.help-friends', date: 'd' }];
  const w = H.wallCertificates(Object.assign(S.freshSaveV8(), { certificates: certs }), () => false);
  assert.deepEqual(w.map((c) => c.taskId), OLD.concat(['story.garden.help-friends', 'cloudhouse.restore-star']));
  assert.deepEqual(w.map((c) => c.filled), [true, false, false, false, false, true, true]);
});

test('with the page\'s story flow loaded (only chapter 1 out) the default is still the five places', () => {
  const saved = globalThis.LE;
  try {
    const stories = require('../../src/content/stories.js'); require('../../src/content/story-ch01.js');
    globalThis.LE = { stories, storyFlow: { released: (e) => e.chapterId === 'ch01' } };
    assert.equal(H.wallCertificates(S.freshSaveV8()).length, 5);
    globalThis.LE = { stories, storyFlow: { released: () => true } };
    assert.equal(H.wallCertificates(S.freshSaveV8()).length, 11);
    assert.equal(H.areaReleased('forest'), true);
  } finally { globalThis.LE = saved; }
});

test('chapter 6 is one place on the wall: the old home certificate fills the sea concert place; holding both never makes a twelfth cell', () => {
  const certs = [{ taskId: 'home.make-together', date: 'd' }, { taskId: 'sea.concert', date: 'd' }];
  const only = H.wallCertificates(Object.assign(S.freshSaveV8(), { certificates: [certs[0]] }), () => false);
  assert.deepEqual(only.map((c) => [c.taskId, c.filled]), OLD.map((id) => [id, false]).concat([['sea.concert', true]]));
  const both = H.wallCertificates(Object.assign(S.freshSaveV8(), { certificates: certs }), () => true);
  assert.equal(both.length, 11);
  assert.equal(both.filter((c) => c.taskId === 'sea.concert').length, 1);
  assert.equal(both.some((c) => c.taskId === 'home.make-together'), false);
});
