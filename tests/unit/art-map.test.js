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
  const unused = Object.keys(ART.files).filter((id) => /^card\./.test(id) && !/^card\.(zy|en)\./.test(id) && !M.allIds().includes(id))   // (card.zy.* are the zhuyin book's, card.en.* the letters book's: src/minigame/symbols/content-zhuyin.js names them.sort();
  assert.deepEqual(unused, ['card.ch06.curtain-closed', 'card.ch06.curtain-open', 'card.ch06.frog-cheer', 'card.ch06.frog-look', 'card.ch06.frog-puzzled', 'card.ch06.mark-loud', 'card.ch06.mark-soft', 'card.ch06.shaker', 'card.ch06.shaker-open', 'card.ch06.windchime-frame', 'card.logic.gap', 'card.wash-hands.soap']);   // windchime-frame is drawn by src/ui/ch06-ui.js, the curtain and the frogs by src/ui/sea-stage.js, not by a level
});

test('every item, slot, group, layout block, sequence cell and goal glyph with a drawing has a picture (the gap slots draw the question-mark icon)', () => {
  const unmapped = [];
  L.ids().forEach((id) => {
    const l = L.get(id);
    const chk = (role, o) => { if (typeof o === 'object' && (o.glyph === undefined || o.glyph === '')) return;   // (level 2 of the finale: empty places, a hint is drawn in the corner by the page)
    if (typeof o === 'object' && /^svg:(twig|branch|drum|bell|clap)/.test(o.glyph)) return;   // the branches and instruments of the finale are drawn in glyphs.js, no picture
     if (!M.artFor(id, role, o)) unmapped.push(id + ' ' + role + ' ' + (o.id || o.glyph || o)); };
    (l.items || []).forEach((o) => chk('item', o)); (l.slots || []).forEach((o) => chk('slot', o)); (l.groups || []).forEach((o) => chk('group', o));
    (l.layout || []).forEach((o) => chk('block', o)); (l.sequence || []).forEach((o) => { if (!o.slot) chk('glyph', o); }); ((l.goal && l.goal.glyphs) || []).forEach((g) => chk('glyph', g));
  });
  assert.equal(unmapped.length, 0, unmapped.join('\n'));
  ['gap', 'gap1', 'gap2'].forEach((g) => assert.equal(M.artFor('logic.pattern.abab.L1', 'slot', { id: g, glyph: '❓' }), 'icon.slot-question'));
  assert.equal(M.artFor('math.count.fruit.L1', 'slot', { id: 'gap', glyph: '❓' }), null, 'only the pattern levels');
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

test('interface pictures: tokens, named icons and one certificate per task all name pictures that exist', () => {
  const M = require('../../src/content/art-map.js');
  const T = require('../../src/domain/tasks.js');
  ['svg:check', 'svg:lock', 'svg:star-full', 'svg:star-grey', 'svg:restart', 'svg:arrow-back', 'svg:undo', 'svg:mark-wrong', 'svg:mark-short', 'svg:tier-1', 'svg:tier-2', 'svg:tier-3', 'svg:tier-4', 'svg:game-water', 'svg:game-puzzle', 'svg:game-tangram'].forEach((t) => assert.ok(M.forToken(t), t));
  assert.equal(M.forToken('svg:undo'), 'icon.ui-undo'); assert.equal(M.forToken('svg:arrow-back'), 'icon.ui-back'); assert.equal(M.forToken('svg:soap'), null, 'drawings that a card picture covers stay drawings'); assert.equal(M.forToken('🍎'), null); assert.equal(M.forToken(3), null);
  ['speaker', 'speaker-task', 'coin', 'star', 'star-empty', 'lock', 'check', 'done', 'hint', 'warn', 'area-home', 'area-logic', 'area-math', 'area-story'].forEach((n) => assert.ok(M.icon(n), n));
  assert.equal(M.icon('nope'), null);
  T.byArea('math').concat(T.byArea('logic'), T.byArea('story')).forEach((d) => assert.ok(M.certFor(d.id), 'certificate for ' + d.id));
  assert.equal(M.certFor('nope'), null);
});
test('glyphs.html draws a token that has a picture as that picture, and the drawing when there is no manifest', () => {
  const had = globalThis.LE;
  try {
    const G = require('../../src/content/glyphs.js'), M = require('../../src/content/art-map.js');
    globalThis.LE = { artMap: M, art: { files: { 'icon.ui-check': { file: 'assets/art/icons/icon.ui-check.webp', w: 192, h: 192, bytes: 9 } } } };
    assert.match(G.html('svg:check'), /<img class="art"[^>]*data-art="icon.ui-check"[^>]*data-fb="&lt;svg/);
    assert.match(G.html('svg:check', 'icon.nope'), /^<svg/, 'a named picture that is not in the manifest: the drawing');
    assert.match(G.html('svg:undo'), /^<svg/, 'no picture for this token');
    assert.match(G.html('svg:lock'), /^<svg/, 'picture not in this manifest: the drawing');
    globalThis.LE = { artMap: M };
    assert.match(G.html('svg:check'), /^<svg/, 'no manifest at all: the drawing');
    assert.deepEqual(['a', 'b'].map(G.html), ['a', 'b'], 'list.map(html) still works');
  } finally { globalThis.LE = had; }
});

test('furniture: every sold piece (not the walls) has a picture named furn.<id>, which exists; walls and unknown ids have none', () => {
  const M = require('../../src/content/art-map.js'), H = require('../../src/domain/home.js');
  const catalog = (H.CATALOG || H.catalog || []).filter((p) => p.slot !== 'wall');
  assert.equal(catalog.length, 15);
  catalog.forEach((p) => { assert.equal(M.furniture(p.id), 'furn.' + p.id); });
  assert.equal(M.furniture('wall.wood'), null);
  assert.equal(M.furniture('wall.default'), null);
  assert.equal(M.furniture('chair.green'), null);
  assert.equal(M.furniture(undefined), null);
  assert.ok(M.allIds().includes('furn.lamp.moon'));
});

test('walls: the three shop walls have a thumbnail picture (the wall picture itself, in the manifest); anything else has none', () => {
  ['wall.wood', 'wall.rainbow', 'wall.star'].forEach((id) => { assert.equal(M.wall(id), id); assert.ok(ART.files[M.wall(id)], id); assert.ok(M.allIds().includes(id)); });
  assert.equal(M.wall('wall.default'), null);
  assert.equal(M.wall('rug.star'), null);
  assert.equal(M.wall(undefined), null);
});

test('gems: twelve pictures (six coloured, six grey) are mapped and in the manifest', () => {
  ['math', 'cognition', 'language', 'social', 'nature', 'creative'].forEach((g) => {
    [M.icon('gem-' + g), M.icon('gem-' + g + '-empty')].forEach((id) => { assert.ok(id, g); assert.ok(ART.files[id], id); assert.equal(ART.files[id].w, 192); assert.ok(M.allIds().includes(id)); });
  });
});

test('tree: stages 0..6 and the restored tree are mapped, 768 square, in the manifest; anything else has none', () => {
  for (let i = 0; i <= 6; i++) { const id = M.tree(i); assert.equal(id, 'tree.stage-' + i); assert.ok(ART.files[id]); assert.equal(ART.files[id].w, 768); assert.equal(ART.files[id].h, 768); assert.ok(M.allIds().includes(id)); }
  assert.equal(M.tree('restored'), 'tree.restored'); assert.ok(ART.files['tree.restored']);
  [-1, 7, 1.5, '3', null, undefined].forEach((x) => assert.equal(M.tree(x), null));
});
