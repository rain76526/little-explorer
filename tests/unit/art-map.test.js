'use strict';
// The card pictures: every picture the table can name exists in the manifest, every story / fruit / logic thing that has a drawing
// has a picture (except the question-mark gap slots, kept on purpose), and the table never answers for the wrong task.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const M = require('../../src/content/art-map.js');
const L = require('../../src/content/levels.js');
const ART = require('../../assets/art/manifest.js');
const T = require('../../tools/build-art-manifest.js');
const ROOT = path.join(__dirname, '..', '..');

test('every picture id the table can answer with is in the manifest, and its file is there', () => {
  const missing = M.allIds().filter((id) => !ART.files[id]);
  assert.deepEqual(missing, []);
  M.allIds().forEach((id) => assert.ok(fs.existsSync(path.join(ROOT, ART.files[id].file)), id));
});

test('cards in the manifest that no level uses (kept for later): only these', () => {
  const unused = Object.keys(ART.files).filter((id) => /^card\./.test(id) && !M.allIds().includes(id)).sort();
  assert.deepEqual(unused, ['card.grow-plant.grow-leaf', 'card.logic.gap', 'card.wash-hands.soap']);
});

test('every item, slot, group, layout block, sequence cell and goal glyph with a drawing has a picture, except the gap slots', () => {
  const unmapped = [];
  L.ids().forEach((id) => {
    const l = L.get(id);
    const chk = (role, o) => { if (typeof o === 'object' && o.glyph === undefined) return; if (!M.artFor(id, role, o)) unmapped.push(id + ' ' + role + ' ' + (o.id || o.glyph || o)); };
    (l.items || []).forEach((o) => chk('item', o)); (l.slots || []).forEach((o) => chk('slot', o)); (l.groups || []).forEach((o) => chk('group', o));
    (l.layout || []).forEach((o) => chk('block', o)); (l.sequence || []).forEach((o) => { if (!o.slot) chk('glyph', o); }); ((l.goal && l.goal.glyphs) || []).forEach((g) => chk('glyph', g));
  });
  assert.ok(unmapped.length > 0 && unmapped.every((u) => /^logic\.pattern\.abab\.\S+ slot gap\d?$/.test(u)), unmapped.join('\n'));
});

test('forLevel lists exactly the pictures a level draws, no duplicates, all in the manifest', () => {
  L.ids().forEach((id) => {
    const ids = M.forLevel(L.get(id));
    assert.equal(new Set(ids).size, ids.length);
    ids.forEach((a) => assert.ok(ART.files[a], id + ' ' + a));
  });
  assert.ok(M.forLevel(L.get('story.sequence.wash-hands.L1')).includes('card.wash-hands.tap-on'));
  assert.deepEqual(M.forLevel(null), []);
});

test('the answer depends on the task: same item id in different tasks, other levels, unknown things', () => {
  assert.equal(M.artFor('story.sequence.wash-hands.L1', 'item', { id: 'water' }), 'card.wash-hands.tap-on');
  assert.equal(M.artFor('story.cause-effect.grow-plant.L2', 'item', { id: 'g-water' }), 'card.grow-plant.water-drop');
  assert.equal(M.artFor('story.cause-effect.grow-plant.L3', 'item', { id: 'g3-adult' }), 'card.help-friend.adult-help');
  assert.equal(M.artFor('story.sequence.wash-hands.L2', 'slot', { id: 'step-3' }), 'card.wash-hands.num-3');
  assert.equal(M.artFor('story.social.help-friend.L1', 'group', { id: 'first' }), 'card.help-friend.step-first');
  assert.equal(M.artFor('story.cause-effect.grow-plant.L1', 'group', { id: 'first' }), 'card.grow-plant.cause');
  assert.equal(M.artFor('math.count.fruit.L1', 'item', { kind: 'apple' }), 'card.fruit.apple');
  assert.equal(M.artFor('logic.pattern.abab.L1', 'glyph', { glyph: 'svg:dot-red' }), 'card.logic.gem-red');
  assert.equal(M.artFor('story.sequence.wash-hands.L1', 'item', { id: 'nope' }), null);
  assert.equal(M.artFor('story.sequence.wash-hands.L1', 'slot', { id: 'step-9' }), null);
  assert.equal(M.artFor('home.something', 'item', { id: 'water', kind: 'apple', glyph: '🍎' }), null, 'only the task families that have cards');
  assert.equal(M.artFor(undefined, 'item', undefined), null);
});

test('the manifest and folder agree (pictures added without rebuilding the manifest fail here)', () => {
  assert.deepEqual(Object.keys(T.scan(ROOT).files).sort(), Object.keys(ART.files).sort());
});
