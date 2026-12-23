'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/content/scenes.js');
const N = require('../../src/content/voice-lines-npc.js');
require('../../src/content/voice-lines-minigame.js');   // the games' own sentences (the house asks with one of them)
const VL = require('../../src/content/voice-lines.js');
const tasks = require('../../src/domain/tasks.js');
const artMap = require('../../src/content/art-map.js');

test('every place a child can enter has a scene, switched on', () => {
  assert.deepEqual(S.areas().filter((a) => a !== 'games').sort(), tasks.AREAS.slice().sort());
  assert.ok(S.areas().includes('games'), 'and the mini-game house');
  S.areas().forEach((a) => { assert.equal(S.get(a).area, a); assert.equal(S.forArea(a), S.get(a)); });
  assert.equal(S.get('nowhere'), null); assert.equal(S.forArea('constructor'), null);
});

test('each scene: a character with a name, a side, a map portrait that exists, three poses, two pictures behind it', () => {
  const ids = new Set();
  S.areas().forEach((a) => {
    const sc = S.get(a);
    assert.ok(sc.npc.name && /[一-鿿]/.test(sc.npc.name), a);
    assert.ok(['left', 'right'].includes(sc.npc.side), a);
    assert.ok(artMap.place(a === 'math' ? 'math' : a) === sc.npc.portrait, a + ' portrait is the map picture of the place');
    assert.deepEqual(Object.keys(sc.npc.poses).sort(), a === 'games' ? ['happy', 'offer', 'talk', 'wonder'] : ['happy', 'talk', 'wonder']);
    assert.ok(sc.bg.port && sc.bg.land && sc.bg.port !== sc.bg.land);
    assert.equal(ids.has(sc.npc.id), false, 'unique character'); ids.add(sc.npc.id);
  });
});

test('every sentence a scene says exists in the voice list, with its text', () => {
  S.areas().forEach((a) => { ['intro', 'pick'].forEach((k) => { const id = S.get(a).lines[k]; assert.equal(VL.has(id), true, id); assert.ok(VL.textOf(id).length > 0); }); });
  assert.equal(Object.keys(N.LINES).length, 11, '7 sentences of the places + 4 of the dialogue buttons');
  for (const [id, text] of Object.entries(N.LINES)) {
    assert.equal(VL.audioFile(id), null, id + ' is not recorded yet');
    assert.doesNotMatch(text, /[0-9０-９{}]/, id);
    assert.ok(text.length <= (id.startsWith('npc.ui.') ? 36 : 18), id + ' is long: ' + text);
  }
  assert.match(VL.textOf('npc.story.pick'), /今天聽哪個故事/, 'the story house asks which story');
});

test('npcPicture: the pose, else the talking one, else the map portrait, else nothing', () => {
  const sc = S.get('math');
  const all = () => true;
  assert.equal(S.npcPicture(sc, 'happy', all), 'npc.rabbit.happy');
  assert.equal(S.npcPicture(sc, 'happy', (id) => id !== 'npc.rabbit.happy'), 'npc.rabbit.talk');
  assert.equal(S.npcPicture(sc, 'wonder', (id) => id === 'place.fruit-rabbit'), 'place.fruit-rabbit');
  assert.equal(S.npcPicture(sc, 'talk', () => false), null);
  assert.equal(S.npcPicture(sc, 'nonsense', (id) => id === 'npc.rabbit.talk'), 'npc.rabbit.talk');
});

test('bgPicture: the picture for the shape of the screen, else the other shape, else a plain colour', () => {
  const sc = S.get('logic');
  assert.equal(S.bgPicture(sc, true, () => true), 'scene.forest.port');
  assert.equal(S.bgPicture(sc, false, () => true), 'scene.forest.land');
  assert.equal(S.bgPicture(sc, true, (id) => id === 'scene.forest.land'), 'scene.forest.land');
  assert.equal(S.bgPicture(sc, false, () => false), null);
});

test('artNeeded lists every picture the scenes ask for: 3 places x (2 backgrounds + 3 poses + 3 heads), the mini-game house (+ the offering pose) and the three pieces of the box', () => {
  const n = S.artNeeded();
  assert.equal(n.length, 36); assert.equal(new Set(n).size, 36);
  assert.ok(n.includes('scene.fruit-shop.port') && n.includes('npc.bear.puzzled') && n.includes('npc.fox.head.happy') && n.includes('icon.ui-continue') && n.includes('ui.name-plate'));
  const files = require('../../tools/build-art-manifest.js').scan(require('path').join(__dirname, '..', '..')).files;
  // the room of the mini-game house is not drawn yet (a plain colour stands in); take an id off this list when its picture is added
  const NOT_DRAWN_YET = ['scene.games-room.port', 'scene.games-room.land'];
  assert.deepEqual(n.filter((id) => !files[id]).sort(), NOT_DRAWN_YET.slice().sort(), 'every picture the scenes ask for is in assets/art, except the room of the games');
});

test('headPicture: the head in that mood, else the talking one, else the map portrait, else nothing', () => {
  const sc = S.forArea('logic');
  assert.equal(S.headPicture(sc, 'happy', () => true), 'npc.fox.head.happy');
  assert.equal(S.headPicture(sc, 'wonder', (id) => id === 'npc.fox.head.talk'), 'npc.fox.head.talk');
  assert.equal(S.headPicture(sc, 'wonder', (id) => id === sc.npc.portrait), sc.npc.portrait);
  assert.equal(S.headPicture(sc, 'wonder', () => false), null);
});
