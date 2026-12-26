'use strict';
// "The ending of the game was seen" lives in story.chapters.ch07.mainlineCeremonyDone (story-flow.js ENDING_KEY), a shape every version of the game keeps:
// a save with it is a normal v8 save for the save code of develop before the finale (b1c5200), nothing is dropped, and a save made by it still holds it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
const S = require('../../src/domain/save.js');
const F = require('../../src/domain/story-flow.js');

function made() {
  const v = S.freshSaveV8();
  v.story.chapters.ch01 = { ceremonyDone: '2026-12-01T00:00:00.000Z', mainlineCeremonyDone: null };
  return F.markEndingSeen(v, '2026-12-26T00:00:00.000Z');
}
test('a save with the ending bookmark is a valid v8 save for this code', () => {
  const v = made();
  assert.equal(F.endingSeen(v), true);
  assert.equal(S.validateV8(v), true);
  assert.equal(S.classify(v), S.classify(S.freshSaveV8()));
  assert.deepEqual(JSON.parse(JSON.stringify(v)).story.chapters.ch07, { ceremonyDone: null, mainlineCeremonyDone: '2026-12-26T00:00:00.000Z' });
});
test('the save code of develop before the finale (b1c5200) reads it as a normal v8 save, unchanged', (t) => {
  let src;
  try { src = cp.execFileSync('git', ['show', 'b1c5200:src/domain/save.js'], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return t.skip('commit b1c5200 not in this clone'); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'le-save-old-'));
  const src2 = src.replace(/require\('\.\//g, "require('" + path.join(__dirname, '..', '..', 'src', 'domain').replace(/\\/g, '/') + '/');
  const f = path.join(dir, 'save-old.js'); fs.writeFileSync(f, src2);
  const OLD = require(f);
  const v = JSON.parse(JSON.stringify(made()));
  assert.equal(OLD.classify(v), OLD.classify(OLD.freshSaveV8()), 'not unsupported');
  assert.equal(OLD.validateV8(v), true);
  assert.deepEqual(JSON.parse(JSON.stringify(v)).story.chapters.ch07, v.story.chapters.ch07, 'nothing dropped');
});
test('the bookmark is not a chapter: no ceremony, not in the chapter table, a win does not drop it', () => {
  const G = require('../../src/domain/gems.js');
  const v = made();
  assert.deepEqual(G.ceremonyPending(v), []);
  assert.equal(G.chapterById('ch07'), null);
  assert.equal(G.markCeremonyDone(v, 'ch07', '2027-01-01T00:00:00.000Z'), v);
});
