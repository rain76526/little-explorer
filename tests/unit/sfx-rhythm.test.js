'use strict';
// The drum, bell and clap, the three animal calls and playPattern (src/voice/sfx.js), on a fake clock and a fake AudioContext.
const test = require('node:test');
const assert = require('node:assert/strict');
const sfxFile = require('../../src/voice/sfx.js');

function clock() {
  let now = 0, seq = 0; const q = [];
  return {
    setTimeout(fn, ms) { const t = { id: ++seq, at: now + ms, fn }; q.push(t); return t.id; },
    clearTimeout(id) { const i = q.findIndex((t) => t.id === id); if (i !== -1) q.splice(i, 1); },
    run(ms) { const end = now + ms; for (;;) { q.sort((a, b) => a.at - b.at || a.id - b.id); const t = q[0]; if (!t || t.at > end) break; q.shift(); now = t.at; t.fn(); } now = end; },
    pending: () => q.length
  };
}
function fakeAudio() {
  const made = [];
  class Ctx {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.destination = {}; this.state = 'running'; }
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 1 }, connect() {} }; }
    createOscillator() { const o = { type: 'sine', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {}, start() { made.push({ kind: 'osc', type: o.type }); }, stop() {} }; return o; }
    createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} }; }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; }
    createBufferSource() { const s = { buffer: null, connect() {}, start() { made.push({ kind: 'noise' }); }, stop() {} }; return s; }
  }
  return { Ctx, made };
}
function make(withAudio) {
  const k = clock(), a = fakeAudio();
  const root = { setTimeout: k.setTimeout, clearTimeout: k.clearTimeout };
  if (withAudio) root.AudioContext = a.Ctx;
  const spoken = []; root.speechSynthesis = { speak: (u) => spoken.push(u), cancel() {} };
  return { s: sfxFile.create(root), k, made: a.made, spoken };
}

test('the three animal calls: three ids, three different sounds, nothing is spoken', () => {
  const { s, made, spoken } = make(true);
  assert.deepEqual(Object.values(s.CALLS).sort(), ['sfx.call.dog', 'sfx.call.frog', 'sfx.call.owl']);
  const sig = ['owl', 'frog', 'dog'].map((n) => JSON.stringify(s.signature(s.CALLS[n])));
  assert.equal(new Set(sig).size, 3);
  const o = s.signature('sfx.call.owl'), f = s.signature('sfx.call.frog'), d = s.signature('sfx.call.dog');
  assert.equal(o.wave, 'sine'); assert.equal(f.wave, 'sawtooth'); assert.equal(d.wave, 'sawtooth');
  assert.ok(o.high < 500 && f.high < 250 && f.count === 3 && d.count === 2 && d.noise === 2 && o.count === 2);
  assert.notEqual(f.gap, d.gap); assert.notEqual(o.gap, d.gap);
  assert.deepEqual(['owl', 'frog', 'dog'].map((n) => s.playCall(n)), [true, true, true]);
  assert.deepEqual(s.log.slice(-3), ['sfx.call.owl', 'sfx.call.frog', 'sfx.call.dog']);
  assert.equal(made.some((m) => m.kind === 'noise'), true);   // the dog's bark has a rough edge
  assert.equal(spoken.length, 0);
  assert.equal(s.playCall('cat'), false); assert.equal(spoken.length, 0);
});

test('drum, bell and clap are three different sounds', () => {
  const { s } = make(true);
  const sig = ['drum', 'bell', 'clap'].map((n) => JSON.stringify(s.signature(s.BEATS[n])));
  assert.equal(new Set(sig).size, 3);
  assert.equal(s.signature('sfx.beat.clap').wave, 'noise');
  assert.ok(s.signature('sfx.beat.drum').high < 200 && s.signature('sfx.beat.bell').low > 900);
  assert.deepEqual(['drum', 'bell', 'clap'].map((n) => s.playBeat(n)), [true, true, true]);
});

for (const pattern of [['drum', 'bell', 'clap', 'bell'], ['drum', 'drum', 'bell', 'clap', 'clap', 'bell']]) {
  test('playPattern ' + pattern.length + ' beats: onBeat comes in order, one every step, and done settles once', async () => {
    const { s, k } = make(true);
    const got = []; let doneCount = 0;
    const h = s.playPattern(pattern, (i, kind) => got.push([i, kind]));
    h.done.then(() => { doneCount += 1; });
    k.run(0); assert.deepEqual(got, [[0, pattern[0]]]);
    k.run(s.STEP_MS); assert.equal(got.length, 2);
    k.run(s.STEP_MS * 10);
    assert.deepEqual(got, pattern.map((kind, i) => [i, kind]));
    const r = await h.done;
    assert.deepEqual(r, { played: pattern.length, stopped: false });
    assert.equal(doneCount, 1); assert.equal(k.pending(), 0);
    assert.deepEqual(s.log.slice(-pattern.length), pattern.map((n) => s.BEATS[n]));
  });
}

test('playPattern waits while the voice is speaking: the next beat does not come until it has finished', () => {
  const { s, k } = make(true);
  let speaking = true; const got = [];
  s.playPattern(['drum', 'bell', 'clap', 'bell'], (i) => got.push(i), { busy: () => speaking });
  k.run(3000); assert.deepEqual(got, [], 'no beat over the voice');
  speaking = false; k.run(200); assert.deepEqual(got, [0]);
  speaking = true; k.run(s.STEP_MS + 1000); assert.deepEqual(got, [0], 'the voice came again: the second beat waits');
  speaking = false; k.run(200); assert.deepEqual(got, [0, 1]);
});

test('playPattern: a voice that never ends is not waited for forever', () => {
  const { s, k } = make(true);
  const got = [];
  s.playPattern(['drum', 'bell'], (i) => got.push(i), { busy: () => true });
  k.run(9000); assert.deepEqual(got, [0]);
  k.run(20000); assert.deepEqual(got, [0, 1]);
});

test('playPattern stop: nothing more comes, done settles once with stopped', async () => {
  const { s, k } = make(true);
  const got = [];
  const h = s.playPattern(['drum', 'bell', 'clap', 'bell'], (i) => got.push(i));
  k.run(s.STEP_MS + 10); h.stop(); h.stop();
  k.run(10000);
  assert.deepEqual(got, [0, 1]);
  assert.deepEqual(await h.done, { played: 2, stopped: true });
  assert.equal(k.pending(), 0);
});

test('no AudioContext: no sound (false), but every beat still comes so the pictures light up; a bad onBeat does not stop the row', async () => {
  const { s, k } = make(false);
  assert.equal(s.playBeat('drum'), false); assert.equal(s.playCall('owl'), false);
  const got = [];
  const h = s.playPattern(['drum', 'clap', 'bell', 'bell'], (i, kind) => { got.push(kind); if (i === 1) throw new Error('picture gone'); });
  k.run(10000);
  assert.deepEqual(got, ['drum', 'clap', 'bell', 'bell']);
  assert.deepEqual(await h.done, { played: 4, stopped: false });
});

test('playPattern with an empty or wrong pattern ends at once without a beat', async () => {
  const { s, k } = make(true);
  let n = 0;
  for (const p of [[], null, undefined, 'drum']) { const h = s.playPattern(p, () => { n += 1; }); k.run(10); assert.deepEqual(await h.done, { played: 0, stopped: false }); }
  assert.equal(n, 0);
});
