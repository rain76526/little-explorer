'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const N = require('../../src/content/story-next.js');
const stories = require('../../src/content/stories.js');
const flow = require('../../src/domain/story-flow.js');
const tasks = require('../../src/domain/tasks.js');
const fs = require('fs'), path = require('path');
require('../../src/content/levels.js');
fs.readdirSync(path.join(__dirname, '..', '..', 'src', 'content')).filter((f) => /^story-ch\d\d\.js$/.test(f)).sort().forEach((f) => require(path.join('..', '..', 'src', 'content', f)));

// a save with the given chapters finished (all their levels won)
const save = (done) => {
  const levels = {};
  done.forEach((c) => { const m = stories.mainlineEntry(c); tasks.levelIdsOf(m.taskId).forEach((id) => { levels[id] = { bestStars: 3, coinsEarned: 1 }; }); });
  return { levels, story: { prologueSeen: true, chapters: {} } };
};
const ALL = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'];

test('every destination (the shop, the forest, the story house, the garden, the farm, home, the tree) has its own sentences, each a voice line of its own', () => {
  assert.deepEqual(N.KEYS, ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'sea', 'tree']);
  N.KEYS.forEach((k) => { const ids = N.idsFor(k); assert.ok(ids.length >= 1, k); ids.forEach((id) => { assert.equal(VL.has(id), true, id); assert.match(VL.textOf(id), /[。！？]$/, id); assert.equal((VL.textOf(id).match(/[。！？]/g) || []).length, 1, id + ' is one sentence'); }); });
  assert.deepEqual(N.idsFor('nowhere'), []);
});

test('the sentence follows the save: the first chapter not finished yet (not the one just finished), the tree when all are done', () => {
  assert.equal(flow.nextAfter(save(['ch01']), 'ch01'), 'ch02');
  assert.equal(flow.nextAfter(save(['ch01', 'ch02']), 'ch02'), 'ch03');
  // she took the later gems first: after the garden (ch04) the next is the first one that is still open, the forest
  assert.equal(flow.nextAfter(save(['ch01', 'ch04']), 'ch04'), 'ch02');
  assert.equal(flow.nextAfter(save(['ch04', 'ch05']), 'ch05'), 'ch01');
  assert.equal(flow.nextAfter(save(['ch01', 'ch02', 'ch03', 'ch04', 'ch06']), 'ch06'), 'ch05');
  assert.equal(flow.nextAfter(save(ALL), 'ch06'), 'tree');
  assert.equal(flow.nextAfter(save(ALL), 'ch03'), 'tree');
  assert.equal(flow.nextAfter(save([]), 'ch01'), 'ch02');   // (a save that does not hold the chapter just finished: still never the same chapter)
});

test('the sentences of the destinations name the place', () => {
  const said = (k) => N.idsFor(k).map((i) => VL.textOf(i)).join('');
  assert.match(said('ch01'), /水果商店/); assert.match(said('ch02'), /智慧森林/); assert.match(said('ch03'), /故事屋/); assert.match(said('ch04'), /花園/); assert.match(said('ch05'), /農場/); assert.match(said('ch06'), /家/); assert.match(said('tree'), /智慧之樹/);
});
