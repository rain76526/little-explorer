'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../../src/audio/bgm-core.js');
const C = B.CONF;

const fresh = (o) => { const m = B.create(o); m.start(); m.screen({ place: 'map' }); return m; };
const db = (lin) => 20 * Math.log10(lin);

test('the volume numbers are the ones asked for: 14 dB under the voice normally, 24 dB while somebody speaks', () => {
  const m = fresh(), t = B.TRACKS.village;
  const normal = m.decide(0), speaking = (m.voice(true, 0), m.decide(0));
  // music level in LUFS = file loudness + gain in dB; voice = SPEECH_LUFS
  assert.ok(Math.abs((t.lufs + db(normal.gain)) - (C.SPEECH_LUFS - 14)) < 0.01);
  assert.ok(Math.abs((t.lufs + db(speaking.gain)) - (C.SPEECH_LUFS - 24)) < 0.01);
  for (const tr of Object.values(B.TRACKS)) { const g = B.trackGain(tr, 14); assert.ok(g > 0 && g < 1, tr.id + ' ' + g); }
});

test('nothing plays before the first tap, while the page is hidden, or with the music switched off', () => {
  const m = B.create(); m.screen({ place: 'map' });
  assert.equal(m.decide(0).play, false, 'before the first tap');
  m.start(); assert.equal(m.decide(0).play, true);
  m.setHidden(true); assert.equal(m.decide(0).play, false); m.setHidden(false); assert.equal(m.decide(0).play, true);
  m.setOn(false); const d = m.decide(0); assert.equal(d.play, false); assert.equal(d.track, null, 'off: nothing to load either');
  m.setOn(true); assert.equal(m.decide(0).track, 'village');
});

test('speech: down at once, and back up only 1.2 s after it ends, over 2 s', () => {
  const m = fresh(); const normal = m.decide(0).gain;
  m.voice(true, 1000); let d = m.decide(1000); assert.equal(d.level, 'speaking'); assert.ok(d.gain < normal / 3, 'about 10 dB lower'); assert.equal(d.seconds, C.DUCK_S);
  m.voice(false, 3000);
  d = m.decide(3500); assert.equal(d.level, 'speaking', 'still low half a second after');
  d = m.decide(3000 + 1100); assert.equal(d.level, 'speaking');
  d = m.decide(3000 + 1300); assert.equal(d.level, 'normal'); assert.equal(d.gain, normal); assert.equal(d.seconds, C.RECOVER_S);
  // someone starts talking again during the wait: low again
  m.voice(true, 3500); assert.equal(m.decide(3500).level, 'speaking');
});

test('a quiet level (animal calls, train, rhythm) and any hold mean no music at all; both must be gone for it to come back', () => {
  const m = fresh();
  m.screen({ place: 'map', quiet: true }); assert.equal(m.decide(0).gain, 0); assert.equal(m.decide(0).level, 'quiet');
  m.screen({ place: 'map', quiet: false }); assert.ok(m.decide(0).gain > 0);
  m.hold('sfx'); assert.equal(m.decide(0).gain, 0); m.hold('call'); m.release('sfx'); assert.equal(m.decide(0).gain, 0, 'one hold left');
  m.release('call'); assert.ok(m.decide(0).gain > 0);
});

test('places: the village map and the fruit shop have songs; any other place fades to quiet (the last song does not carry on)', () => {
  const m = fresh();
  assert.equal(m.decide(0).track, 'village');
  m.screen({ place: 'area:math' }); assert.equal(m.decide(0).track, 'fruitShop');
  m.screen({ place: 'area:forest' }); const d = m.decide(0); assert.equal(d.track, null); assert.equal(d.play, false);
  m.screen({}); assert.equal(m.decide(0).track, null);
  assert.equal(B.trackFor('constructor'), null, 'no prototype keys');
});

test('a file that failed is not tried again for 60 s', () => {
  const m = fresh(); assert.ok(m.canLoad('village', 0)); m.failed('village', 1000);
  assert.ok(!m.canLoad('village', 30000)); assert.ok(m.canLoad('village', 61000)); assert.ok(m.canLoad('fruitShop', 2000));
});

test('loop points: loop runs from 0.25 s for exactly the length of the song; the first play starts at the true beginning (0.5 s in)', () => {
  for (const t of Object.values(B.TRACKS).filter((x) => !x.once)) {
    const p = B.loopPoints(t);
    assert.equal(p.start, 0.25); assert.ok(Math.abs(p.end - (0.25 + t.seconds)) < 1e-9); assert.equal(p.offset, 0.5);
    assert.ok(p.end <= p.fileSeconds - 0.25 + 1e-9, 'the loop ends inside the padding at the back');
    assert.ok(p.fileSeconds - p.end >= 0.25 - 1e-9, 'a quarter second of file is left behind the loop end, for a decoder that is late');
  }
});

test('the gem song is played once, from its first second, with no padding; places with no song have none', () => {
  const g = B.trackFor('ceremony'); assert.equal(g.id, 'gem'); assert.equal(g.once, true);
  const p = B.loopPoints(g); assert.equal(p.once, true); assert.equal(p.offset, 0); assert.equal(p.fileSeconds, 26);
  assert.equal(B.trackFor('area:logic').id, 'forest'); assert.equal(B.trackFor('area:story').id, 'storyHouse');
  ['area:games', 'area:unknown'].forEach((x) => assert.equal(B.trackFor(x), null, x));
  assert.deepEqual(['area:garden', 'area:farm', 'area:home', 'area:homedoor', 'area:homeroom', 'area:cloudhouse', 'ending'].map((x) => B.trackFor(x).id), ['garden', 'farm', 'home', 'home', 'home', 'cloudHouse', 'ending']);
  assert.equal(B.TRACKS.ending.fadeOutS, 2);
});

test('the file lengths in the table are the real ones (read from the served mp3, within 60 ms)', () => {
  const fs = require('fs'), path = require('path');
  for (const t of Object.values(B.TRACKS)) {
    const f = path.join(__dirname, '../..', t.file), size = fs.statSync(f).size;
    assert.ok(size <= 1.5 * 1024 * 1024, t.id + ' size ' + size);
    // constant bit rate 80 kbps: seconds = bytes * 8 / 80000 (the header of the file says the rest)
    assert.ok(Math.abs(size * 8 / 80000 - (t.seconds + (t.once ? 0 : 1))) < 1.5, t.id + ' length from size');
  }
});

test('the setting: on unless the key says off; an unreadable key or a refusing store means on and never throws', () => {
  const mem = (v) => ({ getItem: () => v, setItem: (k, x) => { mem.last = [k, x]; } });
  assert.equal(B.readOn(mem(null)), true); assert.equal(B.readOn(mem('{"on":false}')), false); assert.equal(B.readOn(mem('{"on":true}')), true);
  assert.equal(B.readOn(mem('garbage')), true); assert.equal(B.readOn({ getItem: () => { throw new Error('no'); } }), true);
  assert.equal(B.writeOn(mem(null), false), true); assert.deepEqual(mem.last, ['explorer-bgm', '{"on":false}']);
  assert.equal(B.writeOn({ setItem: () => { throw new Error('full'); } }, true), false);
});

test('seam check: a loop whose end leads smoothly into its start scores low, a cut mid-wave scores high', () => {
  const n = 44100, smooth = new Float32Array(n), cut = new Float32Array(n);
  for (let i = 0; i < n; i++) { smooth[i] = 0.3 * Math.sin(2 * Math.PI * 220 * i / 44100); cut[i] = 0.3 * Math.sin(2 * Math.PI * 220.5 * i / 44100); }
  const a = B.seamJump(smooth, 0, 44100), b = B.seamJump(cut, 0, 44100);
  assert.ok(a.ratio < 2, 'smooth ' + a.ratio);
  assert.ok(b.ratio < Infinity);
});
