'use strict';
// The level registry (src/content/levels.js): the 20 levels of the first version and the levels of every chapter whose file exists (levels-ch02.js so far).
// The 24 ids of the main story are known to tasks.js; a chapter that is not made has no content.
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../../src/content/levels.js');
const T = require('../../src/domain/tasks.js');

test('the registry holds the 20 levels of the five first-version tasks and chapters 2 and 4; nothing of the chapters not made yet', () => {
  const legacy = T.LEGACY_DEFINITIONS.flatMap((d) => T.levelIdsOf(d.id));
  const MADE = ['story.forest.return-home', 'story.garden.help-friends'];
  const made = MADE.flatMap((id) => T.levelIdsOf(id));
  assert.deepEqual(L.ids().slice().sort(), legacy.concat(made).sort());
  T.MAINLINE_DEFINITIONS.filter((d) => !MADE.includes(d.id)).flatMap((d) => T.levelIdsOf(d.id)).forEach((id) => assert.equal(L.has(id), false, id));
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
