'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../../src/ui/bgm-wire.js');
const fs = require('fs');

test('the place the music is told about: the village on the map, the place inside a scene', () => {
  assert.equal(W.placeOf(false, null), 'map');
  assert.equal(W.placeOf(false, 'math'), 'map');
  assert.equal(W.placeOf(true, 'math'), 'area:math');
  assert.equal(W.placeOf(true, 'math', true), 'ceremony'); assert.equal(W.placeOf(false, null, true), 'ceremony');
  assert.equal(W.placeOf(true, null), 'map');
});

test('a level is quiet when it says so or when it must be listened to', () => {
  assert.equal(W.quietOf(null), false);
  assert.equal(W.quietOf({}), false);
  assert.equal(W.quietOf({ quiet: true }), true);
  assert.equal(W.quietOf({ replay: { kind: 'listen' } }), true);
  assert.equal(W.quietOf({ replay: { kind: 'story' } }), false);
});

test('the wiring is in the page: boot stub and wire after sfx.js, clear() tells the music, a level opening does, the parent page has the row', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.ok(html.indexOf('src/voice/sfx.js') < html.indexOf('src/audio/bgm-boot.js') && html.indexOf('src/audio/bgm-boot.js') < html.indexOf('src/ui/bgm-wire.js'));
  assert.ok(!/src\/audio\/bgm\.js|bgm-core\.js/.test(html), 'only the boot stub is in the page; the rest comes after the first tap');
  assert.match(fs.readFileSync('src/ui/app.js', 'utf8'), /LE\.bgmWire\.screen\(\)/);
  assert.match(fs.readFileSync('src/ui/round-ui.js', 'utf8'), /LE\.bgmWire\.level\(lvl\)/);
  assert.match(fs.readFileSync('src/ui/parent.js', 'utf8'), /LE\.bgmWire\.parentRow/);
});

test('sfx holds the music while a sound plays: no bgm = nothing happens; with one, a hold with its own tag and a release', () => {
  const calls = [];
  global.LE = { bgm: { hold: (t) => calls.push('hold:' + t), release: (t) => calls.push('release:' + t) } };
  delete require.cache[require.resolve('../../src/voice/sfx.js')];
  const sfx = require('../../src/voice/sfx.js');
  sfx.playBeat('drum');   // no audio context in node: nothing is played, nothing is held
  assert.deepEqual(calls, []);
  const h = sfx.playPattern(['drum', 'bell'], null, { stepMs: 5 });
  assert.equal(calls.length, 1); assert.match(calls[0], /^hold:sfx\d+$/);
  return h.done.then(() => new Promise((r) => setTimeout(r, 400))).then(() => { assert.equal(calls.length, 2); assert.match(calls[1], /^release:sfx\d+$/); delete global.LE; });
});
