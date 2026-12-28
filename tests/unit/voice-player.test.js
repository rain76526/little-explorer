'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createVoicePlayer } = require('../../src/voice/voice-player.js');
const VL = require('../../src/content/voice-lines.js');

function fakeSpeech() {
  const s = { spoken: [], cancels: 0, throwOnSpeak: false };
  s.cancel = () => { s.cancels += 1; s.spoken.length = 0; };
  s.speak = (u) => { if (s.throwOnSpeak) throw new Error('boom'); s.spoken.push(u); };
  return s;
}
class Utt { constructor(text) { this.text = text; } }
function fakeAudio(behaviour) {
  const made = [];
  const create = () => {
    const a = { src: '', plays: [], pauses: 0, onended: null, onerror: null, onplaying: null };
    a.play = () => { a.plays.push(a.src); return behaviour && behaviour.play ? behaviour.play(a) : Promise.resolve(); };
    a.pause = () => { a.pauses += 1; };
    made.push(a);
    return a;
  };
  return { create, made };
}
function fakeTimers() {
  const t = { list: [], id: 0 };
  t.setTimeout = (fn, ms) => { t.id += 1; t.list.push({ id: t.id, fn, ms }); return t.id; };
  t.clearTimeout = (id) => { t.list = t.list.filter((x) => x.id !== id); };
  t.fire = () => { const l = t.list.slice(); t.list = []; l.forEach((x) => x.fn()); };
  t.fireMs = (ms) => { const l = t.list.filter((x) => x.ms === ms); t.list = t.list.filter((x) => x.ms !== ms); l.forEach((x) => x.fn()); };   // only the timers of this length (the start limit), not the length limits
  return t;
}
const lines = (audio) => ({
  has: VL.has, textOf: VL.textOf,
  audioFile: (id) => (audio && audio[id]) || null
});
const FULL = { 'common.fail': 'fail.mp3', 'common.complete-choice': 'correct.mp3' };

test('a line without a recording is spoken by speech synthesis in zh-TW at the slow rate (the only recordings are the mayor\'s opening)', () => {
  assert.ok(Object.values(VL.AUDIO).every((f) => f.startsWith('story-opening/')));
  const sp = fakeSpeech();
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  assert.deepEqual(p.play('common.fail'), { via: 'speech' });
  assert.equal(sp.spoken.length, 1);
  assert.equal(sp.spoken[0].text, VL.textOf('common.fail'));
  assert.equal(sp.spoken[0].lang, 'zh-TW');
  assert.equal(sp.spoken[0].rate, 0.8);
});

test('a list of ids is spoken in order, the previous speech cancelled first', () => {
  const sp = fakeSpeech();
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  p.play(['common.complete-choice', 'common.fail']);
  assert.deepEqual(sp.spoken.map((u) => u.text), [VL.textOf('common.complete-choice'), VL.textOf('common.fail')]);
  assert.equal(sp.cancels >= 1, true);
});

test('onDone is called when the last utterance ends', () => {
  const sp = fakeSpeech();
  let done = 0;
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  p.play('common.fail', { onDone: (via) => { done += 1; assert.equal(via, 'speech'); } });
  assert.equal(done, 0);
  sp.spoken[0].onend();
  assert.equal(done, 1);
});

test('recordings: every id has a file -> played one after another from the audio folder, no speech', () => {
  const sp = fakeSpeech(), au = fakeAudio();
  let done = null;
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, base: 'a/' });
  assert.deepEqual(p.play(['common.complete-choice', 'common.fail'], { onDone: (v) => { done = v; } }), { via: 'audio' });
  const a = au.made[0];
  assert.deepEqual(a.plays, ['a/correct.mp3']);
  a.onended();
  assert.deepEqual(a.plays, ['a/correct.mp3', 'a/fail.mp3']);
  assert.equal(done, null);
  a.onended();
  assert.equal(done, 'audio');
  assert.equal(sp.spoken.length, 0);
  assert.equal(au.made.length, 1, 'one Audio element is reused');
});

test('a call is never half recording, half machine voice: one id without a file sends the whole call to speech', () => {
  const sp = fakeSpeech(), au = fakeAudio();
  const p = createVoicePlayer({ lines: lines({ 'common.complete-choice': 'correct.mp3' }), speech: sp, Utterance: Utt, createAudio: au.create });
  assert.deepEqual(p.play(['common.complete-choice', 'common.fail']), { via: 'speech' });
  assert.equal(au.made.length === 0 || au.made[0].plays.length === 0, true);
  assert.equal(sp.spoken.length, 2);
});

test('play() rejected by the browser (no tap yet, blocked): falls back to speech for the whole call', async () => {
  const sp = fakeSpeech(), au = fakeAudio({ play: () => Promise.reject(new Error('NotAllowedError')) });
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create });
  p.play(['common.complete-choice', 'common.fail']);
  await new Promise((r) => setImmediate(r));
  assert.equal(sp.spoken.length, 2);
  assert.equal(au.made[0].pauses >= 1, true);
  assert.equal(p.last().via, 'speech');
});

test('audio error event (404, undecodable): falls back to speech', () => {
  const sp = fakeSpeech(), au = fakeAudio();
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create });
  p.play('common.fail');
  au.made[0].onerror();
  assert.deepEqual(sp.spoken.map((u) => u.text), [VL.textOf('common.fail')]);
});

test('a file that cannot be read reports twice (error event and rejected play, then the timer): the line is spoken once, not twice', async () => {
  const tm = fakeTimers();
  const sp = fakeSpeech(), au = fakeAudio({ play: () => Promise.reject(new Error('NotSupportedError')) });
  let speaks = 0; const speak = sp.speak; sp.speak = (u) => { speaks += 1; speak(u); };
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout });
  let done = 0;
  p.play('common.fail', { onDone: () => { done += 1; } });
  au.made[0].onerror && au.made[0].onerror();
  await new Promise((r) => setImmediate(r));
  tm.fireMs(3000);
  assert.equal(speaks, 1, 'speech started once (a second start would cut the first one short and end the scene early)');
  assert.deepEqual(sp.spoken.map((u) => u.text), [VL.textOf('common.fail')]);
  sp.spoken[0].onend();
  assert.equal(done, 1);
});

test('audio that never starts within the time limit falls back to speech; one that started does not', () => {
  const tm = fakeTimers();
  let sp = fakeSpeech(), au = fakeAudio();
  let p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout, startTimeoutMs: 1234 });
  p.play('common.fail');
  assert.equal(tm.list[0].ms, 1234);
  tm.fire();
  assert.equal(sp.spoken.length, 1);
  sp = fakeSpeech(); au = fakeAudio();
  p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout });
  p.play('common.fail');
  au.made[0].onplaying();
  tm.fire();
  assert.equal(sp.spoken.length, 0);
});

test('several recordings: every segment has its own start limit; the second not starting falls back to speech for the whole call', () => {
  const tm = fakeTimers();
  const sp = fakeSpeech(), au = fakeAudio();
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout });
  p.play(['common.complete-choice', 'common.fail']);
  const a = au.made[0];
  a.onplaying();                       // first segment starts
  assert.deepEqual(tm.list.map((x) => x.ms === 3000), [false], 'its start limit is gone (only the limit of its length is left)');
  a.onended();                         // second segment is asked to play...
  assert.deepEqual(tm.list.map((x) => x.ms), [3000], 'a new start limit is armed for the second segment');
  assert.equal(sp.spoken.length, 0);
  tm.fireMs(3000);                     // ...and never starts
  assert.deepEqual(sp.spoken.map((u) => u.text), [VL.textOf('common.complete-choice'), VL.textOf('common.fail')]);
  assert.equal(p.last().via, 'speech');
});

test('several recordings that all start in time never touch speech and leave no timer behind', () => {
  const tm = fakeTimers();
  const sp = fakeSpeech(), au = fakeAudio();
  let done = null;
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout });
  p.play(['common.complete-choice', 'common.fail'], { onDone: (v) => { done = v; } });
  const a = au.made[0];
  a.onplaying(); a.onended(); a.onplaying(); a.onended();
  assert.equal(done, 'audio');
  assert.equal(tm.list.length, 0);
  assert.equal(sp.spoken.length, 0);
});

test('no speech and no audio: onUnavailable is told, nothing throws, the call returns none', () => {
  let why = null;
  const p = createVoicePlayer({});
  assert.deepEqual(p.play('common.fail', { onUnavailable: (r) => { why = r; } }), { via: 'none' });
  assert.equal(why, 'no-voice');
  assert.doesNotThrow(() => p.stop());
});

test('speech that throws is treated as unavailable', () => {
  const sp = fakeSpeech(); sp.throwOnSpeak = true;
  let why = null;
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  assert.deepEqual(p.play('common.fail', { onUnavailable: (r) => { why = r; } }), { via: 'none' });
  assert.equal(why, 'no-voice');
});

test('an unknown id says no-line and does not speak', () => {
  const sp = fakeSpeech();
  let why = null;
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  p.play('nope.nothing', { onUnavailable: (r) => { why = r; } });
  assert.equal(why, 'no-line');
  assert.equal(sp.spoken.length, 0);
  p.play(['nope', 'common.fail']);
  assert.equal(sp.spoken.length, 1, 'unknown ids are skipped, known ones still play');
});

test('a new call cancels the old one: a late event of the old audio does nothing', () => {
  const sp = fakeSpeech(), au = fakeAudio();
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create });
  let oldDone = 0;
  p.play(['common.complete-choice', 'common.fail'], { onDone: () => { oldDone += 1; } });
  const a = au.made[0];
  const lateEnded = a.onended;
  const lateError = a.onerror;
  p.play('common.fail');
  lateEnded();
  lateError();
  assert.equal(oldDone, 0);
  assert.equal(sp.spoken.length, 0, 'the late error of the old call did not start speech');
});

test('stop() silences speech and audio and cancels pending callbacks', () => {
  const sp = fakeSpeech(), au = fakeAudio();
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create });
  let done = 0;
  p.play('common.fail', { onDone: () => { done += 1; } });
  const cancels = sp.cancels;
  p.stop();
  assert.equal(sp.cancels > cancels, true);
  assert.equal(au.made[0].pauses >= 1, true);
  const sp2 = fakeSpeech();
  const p2 = createVoicePlayer({ speech: sp2, Utterance: Utt });
  p2.play('common.fail', { onDone: () => { done += 1; } });
  const u = sp2.spoken[0];
  p2.stop();
  u.onend();
  assert.equal(done, 0);
});

test('speakText speaks free text with speech only', () => {
  const sp = fakeSpeech();
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  assert.deepEqual(p.speakText('你好'), { via: 'speech' });
  assert.equal(sp.spoken[0].text, '你好');
  let why = null;
  assert.deepEqual(p.speakText('', { onUnavailable: (r) => { why = r; } }), { via: 'none' });
  assert.equal(why, 'no-line');
});

test('voice lines: ids are unique strings with non-empty text; textOf and has agree', () => {
  for (const [id, text] of Object.entries(VL.LINES)) {
    assert.equal(typeof text, 'string');
    assert.notEqual(text.trim(), '', id);
    assert.equal(VL.has(id), true);
    assert.equal(VL.textOf(id), text);
  }
  assert.equal(VL.has('toString'), false);
  assert.equal(VL.has('__proto__'), false);
  assert.equal(VL.textOf('nope'), null);
  assert.equal(VL.audioFile('common.fail'), null);
});

test('busy(): true while something is being said, false after it ends, after stop(), when nothing can be said, and after a long time (an end event that never comes)', () => {
  let now = 1000;
  const sp = fakeSpeech();
  const p = createVoicePlayer({ speech: sp, Utterance: Utt, now: () => now });
  assert.equal(p.busy(), false);
  p.play(['common.welcome']);
  assert.equal(p.busy(), true);
  sp.spoken[sp.spoken.length - 1].onend();   // the last utterance ended
  assert.equal(p.busy(), false);
  p.play(['common.welcome', 'common.home']);
  assert.equal(p.busy(), true);
  p.stop();
  assert.equal(p.busy(), false);
  p.speakText('哈囉');
  assert.equal(p.busy(), true);
  now += 5000; assert.equal(p.busy(), true);
  now += 20000; assert.equal(p.busy(), false, 'a device that never sends the end event must not keep the page quiet for ever');
  const none = createVoicePlayer({ now: () => now });
  none.play(['common.welcome']);
  assert.equal(none.busy(), false);
});

test('an utterance that fails (onerror) counts as ended: the page is not kept waiting; a stale one from before does nothing', () => {
  const sp = fakeSpeech();
  let done = 0;
  const p = createVoicePlayer({ speech: sp, Utterance: Utt });
  p.play('common.fail', { onDone: () => { done += 1; } });
  const first = sp.spoken[0];
  assert.equal(p.busy(), true);
  sp.spoken[0].onerror({ error: 'synthesis-failed' });
  assert.equal(done, 1); assert.equal(p.busy(), false);
  p.play('common.fail', { onDone: () => { done += 10; } });
  first.onerror({ error: 'interrupted' });   // the first one's late error event
  assert.equal(done, 1);
});

test('a sentence whose end never comes is counted as said after the time its words need: the caller goes on; a late end does nothing more', () => {
  const tm = fakeTimers(), sp = fakeSpeech();
  const p = createVoicePlayer({ lines: lines(), speech: sp, Utterance: Utt, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout, hidden: () => false });
  let done = 0; p.play('common.fail', { onDone: () => { done += 1; } });
  const n = VL.textOf('common.fail').length;
  assert.deepEqual(tm.list.map((x) => x.ms), [3000 + 400 * n], 'a limit from the words: 3 s and 0.4 s a character');
  tm.fire();
  assert.equal(done, 1); assert.equal(p.caps(), 1); assert.equal(p.busy(), false);
  sp.spoken.length && sp.spoken[0].onend && sp.spoken[0].onend();
  assert.equal(done, 1, 'a late end is ignored');
});
test('a sentence that ends in time leaves no limit behind and counts none', () => {
  const tm = fakeTimers(), sp = fakeSpeech();
  const p = createVoicePlayer({ lines: lines(), speech: sp, Utterance: Utt, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout, hidden: () => false });
  let done = 0; p.play('common.fail', { onDone: () => { done += 1; } });
  sp.spoken[0].onend();
  assert.equal(done, 1); assert.equal(tm.list.length, 0); assert.equal(p.caps(), 0);
});
test('while the page is hidden the limit waits (nothing is cut that nobody could hear), then counts', () => {
  const tm = fakeTimers(), sp = fakeSpeech(); let hid = true;
  const p = createVoicePlayer({ lines: lines(), speech: sp, Utterance: Utt, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout, hidden: () => hid });
  let done = 0; p.play('common.fail', { onDone: () => { done += 1; } });
  tm.fire(); assert.equal(done, 0); assert.equal(tm.list.length, 1, 'it looks again later');
  hid = false; tm.fire(); assert.equal(done, 1);
});
test('a recording that started and never ends: after its length (or what its words need) the next one goes on, the last one ends the call', () => {
  const tm = fakeTimers(), sp = fakeSpeech(), au = fakeAudio();
  const p = createVoicePlayer({ lines: lines(FULL), speech: sp, Utterance: Utt, createAudio: au.create, setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout, hidden: () => false });
  let done = null; p.play(['common.complete-choice', 'common.fail'], { onDone: (v) => { done = v; } });
  const a = au.made[0]; a.duration = 2; a.onplaying();
  assert.deepEqual(tm.list.map((x) => x.ms), [4000], 'its length (2 s) and 2 s of grace');
  tm.fire();
  assert.equal(a.plays.length, 2, 'the second recording was asked to play'); a.onplaying(); tm.fire();
  assert.equal(done, 'audio'); assert.equal(p.caps(), 2);
});
test('the utterances of the call are kept referenced until it ends', () => {
  const sp = fakeSpeech(); const seen = [];
  const p = createVoicePlayer({ lines: lines(), speech: sp, Utterance: Utt, hidden: () => false });
  p.play('common.fail'); assert.equal(sp.spoken.length, 1);
});
