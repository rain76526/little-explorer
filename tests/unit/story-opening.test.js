'use strict';
// The opening (src/content/story-opening.js): 14 scenes, the script's words and seconds, every sentence a voice line, every picture there.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const VL = require('../../src/content/voice-lines.js');
const O = require('../../src/content/story-opening.js');
const AM = require('../../tools/build-art-manifest.js');

const ROOT = path.join(__dirname, '..', '..');
const SECONDS = [6, 7, 7, 7, 7, 6, 7, 7, 7, 6, 7, 6, 6, 6];
const BANNED = ['選關', '按鈕', '步驟', '選項', '空格', '點一下', '按一下'];
const len = (t) => t.replace(/[，。！？、：；\s]/g, '').length;

test('14 scenes, numbered 1..14, 92 seconds as the script says, each 6 or 7 seconds', () => {
  assert.equal(O.ACTS.length, 14);
  assert.deepEqual(O.ACTS.map((a) => a.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual(O.ACTS.map((a) => a.seconds), SECONDS);
  assert.equal(O.totalSeconds(), 92);
});

test('every scene has one or two sentences, each at most 15 characters, no engineering words, in a known voice and pose', () => {
  O.ACTS.forEach((a) => {
    assert.ok(a.lines.length === 1 || a.lines.length === 2, 'scene ' + a.n);
    a.lines.forEach((t) => { assert.ok(len(t) >= 1 && len(t) <= 15, a.n + ' ' + t + ' ' + len(t)); BANNED.forEach((w) => assert.equal(t.includes(w), false, a.n + ' ' + w)); });
    assert.ok(O.SPEAKERS.includes(a.speaker), 'speaker ' + a.n); assert.ok(O.POSES.includes(a.pose), 'pose ' + a.n);
  });
  assert.deepEqual(O.ACTS.filter((a) => a.speaker !== 'mayor').map((a) => a.n), [13], 'only the dog speaks in scene 13; the adventurer never speaks');
});

test('voice ids: the script id for a one-sentence scene, id.1 / id.2 for two; unique; each says its sentence; registered as lines', () => {
  const all = [];
  O.ACTS.forEach((a) => {
    const ids = O.lineIds(a);
    assert.equal(ids.length, a.lines.length);
    if (a.lines.length === 1) assert.equal(ids[0], a.id); else assert.deepEqual(ids, [a.id + '.1', a.id + '.2']);
    ids.forEach((id, i) => { all.push(id); assert.equal(VL.textOf(id), a.lines[i], id); assert.equal(VL.has(id), true); });
  });
  assert.equal(new Set(all).size, all.length);
  assert.equal(new Set(O.ACTS.map((a) => a.id)).size, 14, 'script ids are unique');
  assert.ok(O.ACTS.every((a) => /^story\.prologue\.\d\d\.(mayor|cream)\./.test(a.id)));
  all.forEach((id) => assert.equal(VL.audioFile(id), null, id + ' is pending (not recorded)'));
});

test('beats(): the player input - ids, both pictures, holdMs in ms, lines with id and text', () => {
  const b = O.beats();
  assert.equal(b.length, 14);
  b.forEach((x, i) => {
    assert.equal(x.holdMs, SECONDS[i] * 1000);
    assert.deepEqual(x.image, { landscape: 'storyboard.opening.' + String(i + 1).padStart(2, '0') + '.landscape', portrait: 'storyboard.opening.' + String(i + 1).padStart(2, '0') + '.portrait' });
    assert.ok(x.lines.length >= 1 && x.lines.every((l) => l.id && l.text));
  });
  assert.notEqual(O.beats()[0], b[0], 'a new list each time (the player may not change the data)');
});

test('the 28 pictures exist in the manifest (and on disk), at the right size, one for each direction', () => {
  const files = AM.scan(ROOT).files;
  const ids = O.artIds();
  assert.equal(ids.length, 28); assert.equal(new Set(ids).size, 28);
  ids.forEach((id) => {
    assert.ok(files[id], id + ' is not in the manifest'); assert.ok(fs.existsSync(path.join(ROOT, files[id].file)), id + ' file');
    const land = id.endsWith('landscape');
    assert.deepEqual([files[id].w, files[id].h], land ? [1536, 1024] : [1024, 1536], id);
  });
});
