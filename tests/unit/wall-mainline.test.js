'use strict';
// The certificate wall with the mainline tasks: the old five never move, the six new ones follow in chapter order.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../helpers/new-tasks.js').install();
const H = require('../../src/domain/home.js');
const S = require('../../src/domain/save.js');

const OLD = ['math.count.fruit', 'logic.pattern.abab', 'story.sequence.wash-hands', 'story.social.help-friend', 'story.cause-effect.grow-plant'];
const NEW = ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'];

test('wall: eleven fixed places, old five first then the six mainline tasks in chapter order', () => {
  const w = H.wallCertificates(S.freshSaveV8());
  assert.deepEqual(w.map((c) => c.taskId), OLD.concat(NEW));
  assert.equal(w.every((c) => c.filled === false && typeof c.title === 'string' && c.title), true);
  assert.deepEqual(H.MAINLINE_TASKS.slice(), NEW);
});

test('wall: a certificate fills its own place whatever order they were earned; the old five keep their place', () => {
  const certs = [{ taskId: 'cloudhouse.restore-star', date: 'd' }, { taskId: 'math.count.fruit', date: 'd' }, { taskId: 'story.garden.help-friends', date: 'd' }];
  const w = H.wallCertificates(Object.assign(S.freshSaveV8(), { certificates: certs }));
  assert.deepEqual(w.map((c) => c.filled), [true, false, false, false, false, false, false, true, false, false, true]);
  assert.deepEqual(w.slice(0, 5).map((c) => c.taskId), OLD);
});
