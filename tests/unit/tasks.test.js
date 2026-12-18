'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../src/domain/tasks.js');

test('task id table is fixed: five ids, exact strings', () => {
  assert.deepEqual(T.DEFINITIONS.map((d) => d.id), [
    'math.count.fruit',
    'logic.pattern.abab',
    'story.sequence.wash-hands',
    'story.social.help-friend',
    'story.cause-effect.grow-plant'
  ]);
});

test('each definition has id, area, title and the current reward', () => {
  for (const d of T.DEFINITIONS) {
    assert.equal(typeof d.id, 'string');
    assert.ok(['math', 'logic', 'story'].includes(d.area));
    assert.equal(d.id.split('.')[0], d.area, 'id prefix matches area');
    assert.equal(typeof d.title, 'string');
    assert.deepEqual(d.reward, { coins: 5, stars: 1 });
  }
});

test('ids are unique and contain no @ (instanceId separator)', () => {
  const ids = T.DEFINITIONS.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.equal(id.includes('@'), false);
});

test('byArea: math 1, logic 1, story 3, unknown 0', () => {
  assert.equal(T.byArea('math').length, 1);
  assert.equal(T.byArea('logic').length, 1);
  assert.equal(T.byArea('story').length, 3);
  assert.deepEqual(T.byArea('home'), []);
});

test('getDefinition / isKnownTaskId', () => {
  assert.equal(T.getDefinition('math.count.fruit').area, 'math');
  assert.equal(T.getDefinition('nope'), null);
  assert.equal(T.isKnownTaskId('logic.pattern.abab'), true);
  for (const bad of ['nope', '', null, undefined, 5, 'toString', '__proto__', 'constructor']) {
    assert.equal(T.isKnownTaskId(bad), false, String(bad));
  }
});

test('table is frozen: callers cannot change ids or rewards', () => {
  assert.throws(() => { 'use strict'; T.DEFINITIONS.push({}); });
  assert.throws(() => { 'use strict'; T.DEFINITIONS[0].id = 'x'; });
  assert.throws(() => { 'use strict'; T.DEFINITIONS[0].reward.coins = 99; });
});

test('AREAS lists the three playable areas', () => {
  assert.deepEqual(T.AREAS, ['math', 'logic', 'story']);
});
