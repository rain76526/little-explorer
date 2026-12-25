'use strict';
// Every voice line is used by something, every id used exists, and the home texts match the catalog.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const VL = require('../../src/content/voice-lines.js');
const L = require('../../src/content/levels.js');
require('../../src/content/voice-lines-ch02.js');   // chapter 2's levels ask for its card names and for the fox's own sentences
require('../../src/content/story-ch02.js');
require('../../src/content/voice-lines-ch04.js');   // chapter 4's levels ask for its card names and for the bird's own sentences
require('../../src/content/story-ch04.js');
const H = require('../../src/domain/home.js');

const ids = Object.keys(VL.LINES);
const fromLevels = new Set();
L.ids().forEach((id) => {
  const l = L.get(id);
  [].concat(l.voice.instruction, l.voice.complete, l.voice.correct, l.voice.hints, Object.values(l.voice.hintsBy || {}), l.items.map((i) => i.voice)).filter(Boolean).forEach((v) => fromLevels.add(v));
});
// ids that pages and the engine ask for by name
const byName = ['common.welcome', 'common.home', 'common.full', 'common.fail', 'common.wrong', 'common.correct'];

test('no line is orphaned: each id belongs to a level, the engine/page by name, or the home', () => {
  const orphans = ids.filter((i) => !fromLevels.has(i) && !byName.includes(i) && !i.startsWith('furniture.') && !i.startsWith('ui.home.') && !i.startsWith('ui.round.') && !i.startsWith('npc.'));   // npc.*: the story's own sentences, checked against the script (story-ch*.test.js)
  assert.deepEqual(orphans, []);
});

test('every id a level asks for exists; no two lines say the same words', () => {
  assert.deepEqual([...fromLevels].filter((i) => !VL.has(i)), []);
  const spoken = ids.filter((i) => !i.startsWith('npc.'));   // a story may say the same words twice (謝謝你。 ends four stories); its lines are told apart by id
  assert.equal(new Set(spoken.map((i) => VL.LINES[i])).size, spoken.length);
});

test('the think-again hints nobody speaks stay removed; the wrong-answer line and the answer fallback exist', () => {
  ['common.hint.think-1', 'common.hint.think-2'].forEach((i) => assert.equal(VL.has(i), false, i));
  assert.equal(VL.textOf('common.wrong'), '嗯？這次還不對喔，再看一下。');
  assert.equal(VL.textOf('common.correct'), '答對了！');
});

test('home: every piece has its name line, equal to the catalog name; the status messages exist', () => {
  H.CATALOG.concat([H.DEFAULT_WALL]).forEach((c) => assert.equal(VL.textOf('furniture.' + c.id), c.name, c.id));
  ['bought', 'placed', 'recalled', 'short', 'cert', 'nosave'].forEach((k) => assert.equal(VL.has('ui.home.' + k), true, k));
  assert.match(VL.textOf('ui.home.short'), /\{n\}/);
  assert.match(VL.textOf('ui.home.cert'), /\{task\}/);
});

test('the pages hold no Chinese sentence of their own for the home messages (they come from the lines)', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../src/ui/home-ui.js'), 'utf8');
  ['買好了', '換好了', '收起來了', '金幣還不夠'].forEach((w) => assert.equal(src.includes(w), false, w));
});

test('failure and wrong-answer texts are encouraging and name no fault', () => {
  assert.equal(VL.textOf('common.fail'), '沒關係，我們再試一次。');
  assert.equal(VL.textOf('ui.round.keep-trying'), '慢慢想，還有機會。');
  ['common.fail', 'ui.round.keep-trying'].forEach((i) => assert.doesNotMatch(VL.textOf(i), /錯|不對|失敗|笨/));
});
