'use strict';
// The story data (src/content/stories.js + story-ch01.js): the shape is complete and consistent, every line it says exists and is short and
// plain, and a changed script cannot silently break the chain.
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
require('../../src/content/story-ch01.js');
const L = require('../../src/content/levels.js');
const T = require('../../src/domain/tasks.js');
const G = require('../../src/domain/gems.js');

const ALL = S.chapters();
const FORBIDDEN = /選關|選項|空格|按鈕|步驟|關卡|鎖/;   // the script's own rule: no engineering words in what a child hears

test('chapter 1 is the fruit shop: four stories, one level each, ids of the existing levels, ending in the math gem', () => {
  const c = S.chapter('ch01');
  assert.equal(c.area, 'math'); assert.equal(c.gemId, 'math'); assert.equal(c.npcId, 'rabbit');
  assert.deepEqual(c.levelIds, T.levelIdsOf('math.count.fruit'));
  assert.deepEqual(c.storyIds, ['math.market.order', 'math.market.sort', 'math.market.restock', 'math.market.picnic']);
  assert.equal(G.gemOfTask('math.count.fruit'), c.gemId);
});

test('every chapter: unique ids, a chain of next stories in order that ends, levels that exist, a known gem', () => {
  const seenStories = new Set();
  ALL.forEach((c) => {
    assert.ok(c.stories.length >= 1, c.id);
    assert.ok(G.GEM_IDS.includes(c.gemId), c.id + ' gem');
    c.stories.forEach((s, i) => {
      assert.equal(seenStories.has(s.id), false, 'duplicate story ' + s.id); seenStories.add(s.id);
      assert.equal(s.order, i + 1); assert.equal(s.chapterId, c.id);
      assert.equal(s.nextStoryId, i + 1 < c.stories.length ? c.stories[i + 1].id : null, s.id);
      assert.equal(L.has(s.levelId), true, s.levelId);
      assert.equal(S.storyOfLevel(s.levelId).id, s.id);
    });
  });
});

test('every story: problem lines, then the request, then a pointer; a short replay; thanks, result, finish', () => {
  ALL.forEach((c) => c.stories.forEach((s) => {
    assert.deepEqual(s.entry.map((b) => b.role), ['problem', 'problem', 'request', 'point'], s.id);
    assert.equal(s.replay.length, 1, s.id);
    assert.deepEqual(s.complete.map((b) => b.role), ['thanks', 'result', 'finish'], s.id);
    assert.equal(s.sceneResultId, s.complete[1].ids[0], s.id);
  }));
});

test('every chapter has the scenes of its ceremony: start, problem, the gem handed over (six scenes), end', () => {
  ALL.forEach((c) => {
    assert.ok(c.transitions.start.length >= 1 && c.transitions.problem.length >= 1 && c.transitions.end.length >= 1, c.id);
    assert.equal(c.transitions.reward.length, 6, c.id);
    S.PARTS.forEach((p) => c.transitions[p].forEach((b) => { assert.ok(b.image, b.ids[0]); assert.ok(b.hold >= 3 && b.hold <= 10, b.ids[0] + ' hold'); }));
  });
});

test('every line a story says exists, is spoken-sized, has its numbers filled, and uses no engineering word', () => {
  ALL.forEach((c) => S.voiceIds(c).forEach((id) => {
    assert.equal(VL.has(id), true, id);
    const t = VL.textOf(id);
    assert.ok(t.length >= 3 && t.length <= 16, id + ' length ' + t.length + ': ' + t);
    assert.doesNotMatch(t, /[{}]/, id + ' has an unfilled name');
    assert.doesNotMatch(t, FORBIDDEN, id);
  }));
});

test('pose and speaker: poses are the scene poses; the place\'s own character speaks unless a line says another', () => {
  ALL.forEach((c) => [].concat(...c.stories.map((s) => [].concat(s.entry, s.replay, s.complete)), ...S.PARTS.map((p) => c.transitions[p])).forEach((b) => {
    assert.ok(S.POSES.includes(b.pose), b.ids[0]);
    if (b.speaker) assert.ok(['butter', 'mayor', 'fox', 'bear', 'rabbit'].includes(b.speaker), b.ids[0]);
  }));
});

test('numbers in a line come from the story\'s own vars: one number changed in the data changes the words', () => {
  const def = JSON.parse(JSON.stringify(require('../../src/content/story-ch01.js').DEF));
  def.stories[0].vars.appleCount = '五';
  const b = S.build(def);
  assert.equal(b.lines['npc.rabbit.m01.entry.problem.02'], '我們需要五顆蘋果。');
  assert.equal(S.fill('{a}{b}', { a: 1 }), '1{b}');
});

test('registering a chapter twice is refused; unknown ids look up as null', () => {
  assert.throws(() => S.register(S.chapter('ch01')), /twice/);
  assert.equal(S.chapter('nope'), null); assert.equal(S.story('nope'), null); assert.equal(S.storyOfLevel('nope'), null);
  assert.deepEqual(S.chaptersOfArea('logic'), []);
});

test('every picture a chapter asks for has a plain, stable name (thumb.* / transition.*)', () => {
  ALL.forEach((c) => S.imageIds(c).forEach((id) => assert.match(id, /^(thumb|transition)\.ch\d\d\.[a-z0-9.]+$/, id)));
});
