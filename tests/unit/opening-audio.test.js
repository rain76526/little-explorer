'use strict';
// The mayor's recorded sentences of the opening: every one of them has a file that exists, the dog's three have none, and the folder holds nothing else.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const VL = require('../../src/content/voice-lines.js');
const O = require('../../src/content/story-opening.js');

const DIR = path.join(__dirname, '..', '..', 'assets', 'audio', 'zh-TW', 'story-opening');
const idsOf = (speaker) => O.ACTS.filter((a) => a.speaker === speaker).reduce((l, a) => l.concat(O.lineIds(a)), []);

test('the mayor has 26 sentences, every one has a recording that exists', () => {
  const ids = idsOf('mayor');
  assert.equal(ids.length, 26);
  ids.forEach((id) => {
    const f = VL.audioFile(id);
    assert.equal(typeof f, 'string', id + ' has a file name');
    assert.ok(f.startsWith('story-opening/') && f.endsWith('.mp3'), f);
    const p = path.join(DIR, '..', f);
    assert.ok(fs.existsSync(p), f + ' exists');
    assert.ok(fs.statSync(p).size > 5000, f + ' is not empty');
  });
});

test('the dog (3 sentences) has no recording: the device voice says it', () => {
  const ids = idsOf('butter');
  assert.equal(ids.length, 3);
  ids.forEach((id) => assert.equal(VL.audioFile(id), null, id));
});

test('nothing extra: AUDIO lists exactly the mayor\'s sentences, and the folder holds exactly those files', () => {
  assert.deepEqual(Object.keys(VL.AUDIO).sort(), idsOf('mayor').sort());
  const listed = Object.values(VL.AUDIO).map((f) => f.replace('story-opening/', '')).sort();
  assert.equal(new Set(listed).size, 26, 'one file for each sentence');
  assert.deepEqual(fs.readdirSync(DIR).sort(), listed);
});

test('the files carry no text tags: an ID3 header, if there is one, is an empty frame area', () => {
  fs.readdirSync(DIR).forEach((f) => {
    const b = fs.readFileSync(path.join(DIR, f));
    if (b.subarray(0, 3).toString('latin1') !== 'ID3') return;
    const size = ((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127);
    assert.ok(b.subarray(10, 10 + size).every((x) => x === 0), f + ' has text in its tag');
  });
});
