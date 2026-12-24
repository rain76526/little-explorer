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
const SECONDS = [6, 7, 7, 7, 7, 6, 7, 7, 7, 8, 7, 6, 8, 5, 7, 9];
const ART = ['01', '02', '03', '04', '05', '06', '07', '08', '08', '08', '09', '10', '11', '12', '13', '14'];
const BANNED = ['選關', '按鈕', '步驟', '選項', '空格', '點一下', '按一下'];
const len = (t) => t.replace(/[，。！？、：；\s]/g, '').length;

test('16 scenes (the script\'s 14 + the two wind scenes after scene 8), numbered 1..16, 111 seconds, each 5 to 9 seconds', () => {
  assert.equal(O.ACTS.length, 16);
  assert.deepEqual(O.ACTS.map((a) => a.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.deepEqual(O.ACTS.map((a) => a.seconds), SECONDS);
  assert.ok(SECONDS.every((s) => s >= 5 && s <= 9));
  assert.equal(O.totalSeconds(), 111);
  assert.deepEqual(O.ACTS.map((a) => a.art), ART);
  assert.deepEqual(O.ACTS.filter((a) => a.placeholder).map((a) => a.n), [9, 10, 15], 'the pictures not drawn yet: the two wind scenes (the picture of scene 8 stands in) and the dog with the scarf (the old picture)');
});

test('Ryder\'s words, verbatim (OPENING-BRIDGE-PROPOSAL.md, last section)', () => {
  const by = (n) => O.ACTS[n - 1].lines;
  assert.deepEqual(by(9), ['有一天，天空忽然吹來一陣奇怪的風。', '風吹得智慧之樹沙沙響，寶石也跟著搖晃。']);
  assert.deepEqual(by(10), ['這陣怪風，聽說叫做忘記風，他把寶石吹走了。']);
  assert.deepEqual(by(13), ['寶石的消失，讓朋友們的生活遇到困難。', '請你幫幫他們，讓寶石回到智慧樹上吧。']);
  assert.deepEqual(by(14), ['每道光都通往一位朋友。']);
  assert.deepEqual(by(15), ['冒險家，我是實習冒險家奶油，這次就讓我協助你吧。']);
  assert.deepEqual(by(16), ['你有看到那個黃色屋頂的小屋嗎，那是你的家。', '你先回家以後再出發幫助村民們吧。']);
  assert.equal(O.ACTS[11].lines[1], '忘記風把寶石吹向六條小路。', 'the old scene 10 is kept as it was (the writer will change it)');
});

test('every scene has one or two sentences, each with no limit on the length, no engineering words, in a known voice and pose', () => {
  O.ACTS.forEach((a) => {
    assert.ok(a.lines.length === 1 || a.lines.length === 2, 'scene ' + a.n);
    a.lines.forEach((t) => { assert.ok(len(t) >= 1, a.n + ' ' + t + ' ' + len(t)); BANNED.forEach((w) => assert.equal(t.includes(w), false, a.n + ' ' + w)); });
    assert.ok(O.SPEAKERS.includes(a.speaker), 'speaker ' + a.n); assert.ok(O.POSES.includes(a.pose), 'pose ' + a.n);
  });
  assert.deepEqual(O.ACTS.filter((a) => a.speaker !== 'mayor').map((a) => a.n), [15], 'only the dog speaks in scene 15; the adventurer never speaks');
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
  assert.equal(new Set(O.ACTS.map((a) => a.id)).size, 16, 'script ids are unique');
  assert.ok(O.ACTS.slice(8, 10).every((a, i) => a.id.startsWith('story.prologue.08' + 'ab'[i] + '.')), 'the new scenes: story.prologue.08a / 08b');
  assert.ok(O.ACTS.every((a) => /^story\.prologue\.\d\d[ab]?\.(mayor|cream)\./.test(a.id)));
  all.forEach((id) => assert.equal(VL.audioFile(id), null, id + ' is pending (not recorded)'));
});

test('beats(): the player input - ids, both pictures, holdMs in ms, lines with id and text', () => {
  const b = O.beats();
  assert.equal(b.length, 16);
  b.forEach((x, i) => {
    assert.equal(x.holdMs, SECONDS[i] * 1000);
    assert.deepEqual(x.image, { landscape: 'storyboard.opening.' + ART[i] + '.landscape', portrait: 'storyboard.opening.' + ART[i] + '.portrait' });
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
