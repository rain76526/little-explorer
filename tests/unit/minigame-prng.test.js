'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../src/minigame/watersort/prng.js');

test('the generator is pinned: the same seed always gives these numbers (version 1)', () => {
  assert.equal(P.GENERATOR_VERSION, 1);
  const r = P.create(12345);
  assert.deepEqual([r(), r(), r()].map((x) => x.toFixed(10)), ['0.9797282678', '0.3067522645', '0.4842054215']);
  assert.equal(P.shuffled(P.create(1), [1, 2, 3, 4, 5, 6, 7, 8]).join(), '3,2,7,8,5,4,1,6');
});
test('fnv1a matches the known value for "abc"; seedFrom is stable', () => {
  assert.equal(P.fnv1a('abc'), '1a47e90b');
  assert.equal(P.seedFrom('watersort-v1:beginner-01'), 742241418);
});
test('numbers stay in range; same seed twice is the same stream; different seeds differ', () => {
  const a = P.create(7), b = P.create(7), c = P.create(8);
  const xs = [], ys = [], zs = [];
  for (let i = 0; i < 1000; i++) { const x = a(); assert.ok(x >= 0 && x < 1); xs.push(x); ys.push(b()); zs.push(c()); }
  assert.deepEqual(xs, ys);
  assert.notDeepEqual(xs, zs);
  for (let i = 0; i < 1000; i++) { const n = P.int(a, 5); assert.ok(n >= 0 && n < 5 && Number.isInteger(n)); }
});
test('shuffled returns a new array with the same members and leaves the input alone', () => {
  const input = [1, 2, 3, 4, 5];
  const out = P.shuffled(P.create(3), input);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
  assert.deepEqual(out.slice().sort(), [1, 2, 3, 4, 5]);
});
test('no Math.random in the mini-game sources', () => {
  const fs = require('node:fs'), path = require('node:path');
  const dir = path.join(__dirname, '../../src/minigame');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  walk(dir).filter((f) => f.endsWith('.js')).forEach((f) => assert.equal(/Math\.random/.test(fs.readFileSync(f, 'utf8')), false, f));
});
