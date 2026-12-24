'use strict';
// The home is a scene without a character (scenes.PLAIN). It must not leak into the places that have one.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/content/scenes.js');

test('plainFor finds the home and nothing else', () => {
  assert.equal(S.plainFor('home').area, 'home');
  assert.equal(S.plainFor('home').npc, null);
  assert.equal(S.plainFor('math'), null); assert.equal(S.plainFor('nobody'), null); assert.equal(S.plainFor('toString'), null);
});

test('the home is not one of the places with a character: forArea, areas, byNpc and the art list do not see it', () => {
  assert.equal(S.forArea('home'), null);
  assert.deepEqual(S.areas().sort(), ['games', 'logic', 'math', 'story']);
  assert.equal(S.byNpc('home'), null);
  assert.ok(S.artNeeded().every((id) => !/home/.test(id)));
});
