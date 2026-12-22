'use strict';
// The two-tap rule of the map places (src/ui/place-select.js) and the place-name voice lines.
const test = require('node:test');
const assert = require('node:assert/strict');
const PS = require('../../src/ui/place-select.js');
const VL = require('../../src/content/voice-lines.js');
const VP = require('../../src/content/voice-lines-places.js');

function rig() {
  const log = []; let t = 1000;
  const s = PS.create({
    now: () => t,
    speak: (id) => log.push('say ' + id), walk: (id) => log.push('walk ' + id), walkTo: (x, y) => log.push('ground ' + x + ',' + y),
    mark: (id, on) => log.push((on ? 'mark ' : 'unmark ') + id)
  });
  return { s, log, at: (ms) => { t = ms; }, enter: (n) => () => log.push('enter ' + n) };
}

test('first tap picks (mark, walk, say), second tap after the guard goes in and lets go', () => {
  const r = rig();
  assert.equal(r.s.tap('logic', r.enter('logic'), false), 'select');
  assert.deepEqual(r.log, ['mark logic', 'walk logic', 'say logic']); assert.equal(r.s.selected(), 'logic');
  r.at(1000 + PS.GUARD_MS);
  assert.equal(r.s.tap('logic', r.enter('logic'), false), 'enter');
  assert.deepEqual(r.log.slice(3), ['unmark logic', 'enter logic']); assert.equal(r.s.selected(), null);
});
test('the second tap inside 250 ms is ignored (a double tap does not skip the pick); the pick stays', () => {
  const r = rig();
  r.s.tap('story', r.enter('story'), false);
  r.at(1000 + PS.GUARD_MS - 1);
  assert.equal(r.s.tap('story', r.enter('story'), false), 'guard');
  assert.equal(r.s.selected(), 'story'); assert.equal(r.log.filter((x) => x.startsWith('enter')).length, 0);
  assert.equal(PS.GUARD_MS, 250);
});
test('tapping another place picks that one: the old pick is let go, walk and name again, nothing entered', () => {
  const r = rig();
  r.s.tap('math', r.enter('math'), false);
  r.at(2000);
  assert.equal(r.s.tap('home', r.enter('home'), false), 'select');
  assert.deepEqual(r.log.slice(3), ['unmark math', 'mark home', 'walk home', 'say home']); assert.equal(r.s.selected(), 'home');
  r.at(2100);   // the guard starts again from the new pick
  assert.equal(r.s.tap('home', r.enter('home'), false), 'guard');
  r.at(2300);
  assert.equal(r.s.tap('home', r.enter('home'), false), 'enter');
});
test('bare ground: walk there, nothing stays picked, no name said', () => {
  const r = rig();
  r.s.tap('games', r.enter('games'), false);
  r.s.ground(40, 70);
  assert.deepEqual(r.log.slice(3), ['unmark games', 'ground 40,70']); assert.equal(r.s.selected(), null);
  assert.equal(r.log.filter((x) => x.startsWith('say')).length, 1);
});
test('keyboard / screen reader (detail 0): straight in, the name is not said again, any pick is let go', () => {
  const r = rig();
  assert.equal(r.s.tap('math', r.enter('math'), true), 'enter');
  assert.deepEqual(r.log, ['walk math', 'enter math']);
  const r2 = rig();
  r2.s.tap('math', r2.enter('math'), false);
  assert.equal(r2.s.tap('story', r2.enter('story'), true), 'enter');
  assert.equal(r2.s.selected(), null); assert.equal(r2.log.filter((x) => x === 'unmark math').length, 1);
  assert.equal(r2.log.filter((x) => x.startsWith('say')).length, 1);
});
test('clear() lets go of a pick and does nothing when nothing is picked', () => {
  const r = rig();
  r.s.clear(); assert.deepEqual(r.log, []);
  r.s.tap('logic', r.enter('logic'), false); r.s.clear();
  assert.equal(r.s.selected(), null); assert.equal(r.log[r.log.length - 1], 'unmark logic');
  r.s.clear(); assert.equal(r.log.filter((x) => x === 'unmark logic').length, 1);
});
test('five place-name lines are registered, say just the name, and are all pending recording', () => {
  assert.deepEqual(Object.keys(VP.LINES).sort(), ['place.games', 'place.home', 'place.logic', 'place.math', 'place.story']);
  assert.deepEqual(VP.PENDING.slice().sort(), Object.keys(VP.LINES).sort());
  assert.deepEqual(Object.values(VP.LINES).sort(), ['小遊戲屋', '我的家', '故事屋', '智慧森林', '水果商店'].sort());
  for (const [id, text] of Object.entries(VP.LINES)) { assert.equal(VL.has(id), true, id); assert.equal(VL.textOf(id), text); assert.equal(VL.audioFile(id), null, id); }
  assert.equal(Object.keys(VL.LINES).some((k) => k.indexOf('place.') === 0), false, 'the main list is unchanged');
});
