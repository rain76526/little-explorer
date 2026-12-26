'use strict';
// The picture on a level's card in the list of levels: a field of each story (`card`), made by stories.cardOf from one art id, an array of ids or
// { base, on, slot }. Every level of chapters 1-5 has one and every id it names is in the art list (the list shows only pictures that exist).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../../src/content/stories.js');
require('../../src/content/story-ch01.js'); require('../../src/content/story-ch02.js'); require('../../src/content/story-ch03.js'); require('../../src/content/story-ch04.js'); require('../../src/content/story-ch05.js'); require('../../src/content/story-ch06.js'); require('../../src/content/story-finale.js');
const manifest = fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'art', 'manifest.js'), 'utf8');

test('cardOf: one picture, a row, things on a base, nothing', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(S.cardOf('card.a'))), { kind: 'one', ids: ['card.a'], base: null, slot: false });
  assert.deepEqual(JSON.parse(JSON.stringify(S.cardOf(['card.a', 'card.b']))), { kind: 'row', ids: ['card.a', 'card.b'], base: null, slot: false });
  assert.deepEqual(JSON.parse(JSON.stringify(S.cardOf({ base: 'card.s', on: ['card.a'], slot: true }))), { kind: 'on', ids: ['card.a'], base: 'card.s', slot: true });
  assert.equal(S.cardOf(null), null); assert.equal(S.cardOf(''), null); assert.equal(S.cardOf([]), null); assert.equal(S.cardOf({ on: [] }), null);
  assert.deepEqual(S.cardIds(S.cardOf({ base: 'card.s', on: ['card.a', 'card.b'] })), ['card.s', 'card.a', 'card.b']);
});

test('every level of chapters 1-6 and the finale has a card whose pictures are all in the art list', () => {
  ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'final'].forEach((c) => {
    const ch = S.chapter(c); assert.ok(ch, c);
    assert.equal(ch.stories.length, 4, c);
    ch.stories.forEach((st) => {
      assert.ok(st.card, st.levelId + ' has no card');
      S.cardIds(st.card).forEach((id) => assert.ok(manifest.indexOf('"' + id + '"') !== -1, st.levelId + ': ' + id + ' is not in the art list'));
    });
  });
});

test('the fruit shop cards: three apples / apple and banana / two apples on the shelf with an empty place / apple and banana in the basket', () => {
  const k = S.chapter('ch01').stories.map((s) => s.card);
  assert.deepEqual(JSON.parse(JSON.stringify(k[0].ids)), ['card.fruit.apple', 'card.fruit.apple', 'card.fruit.apple']);
  assert.deepEqual(JSON.parse(JSON.stringify(k[1].ids)), ['card.fruit.apple', 'card.fruit.banana']);
  assert.equal(k[2].base, 'card.fruit.shelf'); assert.equal(k[2].slot, true); assert.equal(k[2].ids.length, 2);
  assert.equal(k[3].base, 'card.fruit.basket'); assert.equal(k[3].slot, false);
});
