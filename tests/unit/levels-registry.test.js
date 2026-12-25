'use strict';
// The level registry (src/content/levels.js): the 20 levels of the first version and the levels of every chapter whose file exists (levels-ch02.js so far).
// The 24 ids of the main story are known to tasks.js; a chapter that is not made has no content.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../../src/content/levels.js');
const T = require('../../src/domain/tasks.js');

test('the registry holds the 20 levels of the five first-version tasks, and of the main story only whole chapters (all four levels of a task, or none)', () => {
  const legacy = T.LEGACY_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id));
  legacy.forEach((id) => assert.equal(L.has(id), true, id));
  const main = T.MAINLINE_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id));
  assert.deepEqual(L.ids().slice().sort(), legacy.concat(main.filter((id) => L.has(id))).sort());
  T.MAINLINE_DEFINITIONS.forEach((d) => { const n = T.levelIdsOf(d.id).filter((id) => L.has(id)).length; assert.ok(n === 0 || n === 4, d.id + ' has ' + n + ' levels'); });
});

test('a chapter file placed next to the others is picked up (and a missing one is simply not there)', () => {
  // an isolated copy of levels.js with stand-in neighbours, so no other test can see the stand-in chapter file
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'le-levels-'));
  try {
    fs.copyFileSync(require.resolve('../../src/content/levels.js'), path.join(dir, 'levels.js'));
    ['logic', 'fruit', 'story'].forEach((k) => fs.writeFileSync(path.join(dir, 'levels-' + k + '.js'), 'module.exports = { LEVELS: [{ levelId: "' + k + '.x.L1" }] };\n'));
    assert.deepEqual(require(path.join(dir, 'levels.js')).ids().sort(), ['fruit.x.L1', 'logic.x.L1', 'story.x.L1'], 'no chapter file: just the first version');
    delete require.cache[path.join(dir, 'levels.js')];
    fs.writeFileSync(path.join(dir, 'levels-ch02.js'), 'module.exports = { LEVELS: [{ levelId: "story.forest.return-home.L1" }] };\n');
    const L2 = require(path.join(dir, 'levels.js'));
    assert.equal(L2.has('story.forest.return-home.L1'), true);
    assert.equal(L2.ids().length, 4);
    delete require.cache[path.join(dir, 'levels.js')];
    fs.writeFileSync(path.join(dir, 'levels-ch03.js'), 'throw new Error("a broken chapter file must not be hidden");\n');
    assert.throws(() => require(path.join(dir, 'levels.js')), /broken chapter file/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
