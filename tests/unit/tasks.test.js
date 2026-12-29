'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../src/domain/tasks.js');

test('task id table is fixed: the five first-version ids, exact strings', () => {
  assert.deepEqual(T.LEGACY_DEFINITIONS.map((d) => d.id), [
    'math.count.fruit',
    'logic.pattern.abab',
    'story.sequence.wash-hands',
    'story.social.help-friend',
    'story.cause-effect.grow-plant'
  ]);
});

test('each definition has id, area and title; coins and stars come from the level round, not the task', () => {
  for (const d of T.DEFINITIONS) {
    assert.equal(typeof d.id, 'string');
    assert.ok(T.AREAS.includes(d.area));
    if (T.LEGACY_DEFINITIONS.includes(d)) assert.equal(d.id.split('.')[0], d.area, 'id prefix matches area (first version)');
    assert.equal(typeof d.title, 'string');
    assert.equal('reward' in d, false);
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
  assert.deepEqual(T.byArea('nowhere'), []);
});

test('getDefinition / isKnownTaskId', () => {
  assert.equal(T.getDefinition('math.count.fruit').area, 'math');
  assert.equal(T.getDefinition('nope'), null);
  assert.equal(T.isKnownTaskId('logic.pattern.abab'), true);
  for (const bad of ['nope', '', null, undefined, 5, 'toString', '__proto__', 'constructor']) {
    assert.equal(T.isKnownTaskId(bad), false, String(bad));
  }
});

test('table is frozen: callers cannot change ids', () => {
  assert.throws(() => { 'use strict'; T.DEFINITIONS.push({}); });
  assert.throws(() => { 'use strict'; T.DEFINITIONS[0].id = 'x'; });
});

test('AREAS: the three of the first version, then one per place of the main story', () => {
  assert.deepEqual(T.LEGACY_AREAS, ['math', 'logic', 'story']);
  assert.deepEqual(T.AREAS, ['math', 'logic', 'story', 'forest', 'storyhouse', 'garden', 'farm', 'home', 'sea', 'cloudhouse']);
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

// ---- levels (V0.2 phase 1) ----
test('every task has exactly four levels with fixed ids <taskId>.L1..L4', () => {
  assert.equal(T.LEVELS_PER_TASK, 4);
  for (const d of T.DEFINITIONS) {
    assert.deepEqual(T.levelIdsOf(d.id), [1, 2, 3, 4].map((n) => d.id + '.L' + n));
  }
  assert.equal(T.LEGACY_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id)).length, 20);
  assert.equal(T.MAINLINE_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id)).length, 28);
});

test('getLevel: known ids give taskId, area, order; everything else is null', () => {
  assert.deepEqual({ ...T.getLevel('story.social.help-friend.L3') }, {
    id: 'story.social.help-friend.L3', taskId: 'story.social.help-friend', area: 'story', order: 3
  });
  for (const bad of ['math.count.fruit', 'math.count.fruit.L0', 'math.count.fruit.L5', 'math.count.fruit.L10',
    'nope.L1', '.L1', 'L1', '', null, undefined, 3, 'math.count.fruit.L1x', 'math.count.fruit.l1', '__proto__', 'constructor']) {
    assert.equal(T.getLevel(bad), null, String(bad));
    assert.equal(T.isKnownLevelId(bad), false, String(bad));
  }
});

test('levelIdOf and levelIdsOf reject unknown tasks and bad orders', () => {
  assert.equal(T.levelIdOf('logic.pattern.abab', 2), 'logic.pattern.abab.L2');
  assert.equal(T.levelIdOf('logic.pattern.abab', 0), null);
  assert.equal(T.levelIdOf('logic.pattern.abab', 5), null);
  assert.equal(T.levelIdOf('logic.pattern.abab', 1.5), null);
  assert.equal(T.levelIdOf('nope', 1), null);
  assert.deepEqual(T.levelIdsOf('nope'), []);
});

test('a level is frozen and cannot be changed by callers', () => {
  const l = T.getLevel('math.count.fruit.L2');
  assert.throws(() => { 'use strict'; l.order = 9; });
  assert.equal(T.getLevel('math.count.fruit.L2'), l);
});

test('a level instance carries levelId and taskId; its instanceId starts with the level id', () => {
  const f = T.createInstanceFactory({ rng: () => 0.5, now: () => 1000 });
  const i = f.make(T.getLevel('math.count.fruit.L1'), { seed: 7 });
  assert.equal(i.levelId, 'math.count.fruit.L1');
  assert.equal(i.taskId, 'math.count.fruit');
  assert.equal(i.area, 'math');
  assert.deepEqual(i.params, { seed: 7 });
  assert.equal(T.isInstanceIdOf(i.instanceId, 'math.count.fruit.L1'), true);
  assert.equal(T.isInstanceIdOf(i.instanceId, 'math.count.fruit'), false);
  // a task instance still works and has no levelId
  const t = f.make(T.getDefinition('math.count.fruit'));
  assert.equal(t.levelId, undefined);
  assert.equal(t.taskId, 'math.count.fruit');
});

test('a level definition with a wrong area or an unknown id is refused', () => {
  const f = T.createInstanceFactory();
  assert.throws(() => f.make({ id: 'math.count.fruit.L1', taskId: 'math.count.fruit', area: 'logic', order: 1 }));
  assert.throws(() => f.make({ id: 'math.count.fruit.L9', area: 'math' }));
});

// ---- the main story after chapter 1 (W0): 24 more level ids, each chapter in its own area ----
test('main story: seven tasks (the old chapter 6 and the sea chapter both), 28 unique level ids, none of them a first-version id, each in its own new area', () => {
  assert.deepEqual(T.MAINLINE_DEFINITIONS.map((d) => d.id), [
    'story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends',
    'story.farm.care-life', 'home.make-together', 'sea.concert', 'cloudhouse.restore-star'
  ]);
  assert.deepEqual(T.MAINLINE_DEFINITIONS.map((d) => d.area), ['forest', 'storyhouse', 'garden', 'farm', 'home', 'sea', 'cloudhouse']);
  const ids = T.MAINLINE_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id));
  assert.equal(ids.length, 28);
  assert.equal(new Set(ids).size, 28);
  const old = new Set(T.LEGACY_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id)));
  ids.forEach((id) => { assert.equal(old.has(id), false, id); assert.ok(T.isKnownLevelId(id), id); assert.ok(T.MAINLINE_DEFINITIONS.some((d) => d.id === T.getLevel(id).taskId && d.area === T.getLevel(id).area), id); });
  assert.deepEqual(T.DEFINITIONS, T.LEGACY_DEFINITIONS.concat(T.MAINLINE_DEFINITIONS));
});
test('main story: no new area is "story", and byArea of the old areas is exactly what it was', () => {
  T.MAINLINE_DEFINITIONS.forEach((d) => assert.notEqual(d.area, 'story'));
  assert.deepEqual(T.byArea('story').map((d) => d.id), ['story.sequence.wash-hands', 'story.social.help-friend', 'story.cause-effect.grow-plant']);
  assert.deepEqual(T.byArea('math').map((d) => d.id), ['math.count.fruit']);
  assert.deepEqual(T.byArea('logic').map((d) => d.id), ['logic.pattern.abab']);
  ['forest', 'storyhouse', 'garden', 'farm', 'home', 'cloudhouse'].forEach((a) => assert.equal(T.byArea(a).length, 1, a));
});
