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

test('each definition has id, area, title and the first-completion coin reward (stars come from the round, not the task)', () => {
  for (const d of T.DEFINITIONS) {
    assert.equal(typeof d.id, 'string');
    assert.ok(['math', 'logic', 'story'].includes(d.area));
    assert.equal(d.id.split('.')[0], d.area, 'id prefix matches area');
    assert.equal(typeof d.title, 'string');
    assert.deepEqual(d.reward, { coins: 5 });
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

// ---- instances (step 2-2) ----
const ID_RE = /^[a-z][a-z0-9.-]*@[0-9a-z]+-[0-9a-z]+-[0-9a-z]{6}$/;

test('instance: id has the form taskId@time-seq-rand and carries its taskId', () => {
  const f = T.createInstanceFactory({ rng: () => 0.5, now: () => 1766000000000 });
  const inst = f.make(T.getDefinition('math.count.fruit'), { target: 5 });
  assert.match(inst.instanceId, ID_RE);
  assert.equal(inst.taskId, 'math.count.fruit');
  assert.equal(inst.area, 'math');
  assert.deepEqual(inst.params, { target: 5 });
  assert.equal(T.instanceTaskId(inst.instanceId), 'math.count.fruit');
});

test('instance: same millisecond and same rng still gives distinct ids (sequence)', () => {
  const f = T.createInstanceFactory({ rng: () => 0.123, now: () => 1766000000000 });
  const d = T.getDefinition('logic.pattern.abab');
  const ids = new Set();
  for (let i = 0; i < 500; i++) ids.add(f.make(d).instanceId);
  assert.equal(ids.size, 500);
});

test('instance: params default to {} and are copied, not shared', () => {
  const f = T.createInstanceFactory({ rng: Math.random, now: Date.now });
  const p = { a: 1 };
  const inst = f.make(T.getDefinition('story.social.help-friend'), p);
  p.a = 2;
  assert.deepEqual(inst.params, { a: 1 });
  assert.deepEqual(f.make(T.getDefinition('story.social.help-friend')).params, {});
});

test('instance: rng outside [0,1) or throwing clock still yields a well-formed id', () => {
  const f = T.createInstanceFactory({ rng: () => 7, now: () => NaN });
  assert.match(f.make(T.getDefinition('math.count.fruit')).instanceId, ID_RE);
});

test('instance: make rejects an unknown definition', () => {
  const f = T.createInstanceFactory({ rng: Math.random, now: Date.now });
  assert.throws(() => f.make(null));
  assert.throws(() => f.make({ id: 'fake.task', area: 'math' }));
});

test('instanceTaskId: parses, and rejects malformed ids', () => {
  assert.equal(T.instanceTaskId('story.sequence.wash-hands@abc-1-xyzxyz'), 'story.sequence.wash-hands');
  for (const bad of ['', 'nope', '@x', 'a@', null, undefined, 5, {}]) assert.equal(T.instanceTaskId(bad), null, String(bad));
});

test('isInstanceIdOf: id task part must equal the taskId', () => {
  const id = 'math.count.fruit@abc-1-xyzxyz';
  assert.equal(T.isInstanceIdOf(id, 'math.count.fruit'), true);
  assert.equal(T.isInstanceIdOf(id, 'logic.pattern.abab'), false);
  assert.equal(T.isInstanceIdOf(id, 'math.count'), false);
  assert.equal(T.isInstanceIdOf(5, 'math.count.fruit'), false);
});
