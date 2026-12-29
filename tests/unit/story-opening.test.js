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
const SECONDS = [10, 10, 10, 11, 10, 7, 10, 10, 11, 8, 8, 8, 6, 6, 15, 12];
const ART = ['01', '02', '03', '04', '05', '06', '07', '08', '08a', '08b', '09', '10', '11', '12', '13', '14'];
// Ryder's final script (opening table), word for word, scene by scene; the half-width "!" of the script is the full-width one here
const SCRIPT = [
  ['mayor', ['小冒險家，歡迎你。', '你現在來到星光島，這是一座漂在藍藍海上的小島。']],
  ['mayor', ['早上的陽光照著小鎮。', '朋友們在街上打招呼，嬉鬧的笑聲一路飄到海邊。']],
  ['mayor', ['你看，水果店的兔子跳跳剛開店。', '她會把水果們準備好，準備送給客人。']],
  ['mayor', ['再往前看，森林裡的狐狸橘尾帶朋友找路。', '故事屋裡，熊熊棕棕正翻開一本故事書。']],
  ['mayor', ['花園裡，朋友替花朵澆水。', '農場裡，小種子安安靜靜躺在土裡，等著長大。']],
  ['mayor', ['你看這裡有許多道路，每條路都會通往村民的家。']],
  ['mayor', ['小鎮中央有一棵智慧之樹。', '智慧之樹每天都會把光送到島上的每個角落。']],
  ['mayor', ['樹上有六顆彩色寶石。', '每一顆都有自己的智慧力量，讓星光島每天亮晶晶。']],
  ['mayor', ['有一天，天空忽然吹來一陣奇怪的風。', '風吹得智慧之樹沙沙響，寶石也跟著搖晃。']],
  ['mayor', ['這陣怪風，聽說叫做忘記風，他把樹上的所有寶石都吹走了。']],
  ['mayor', ['風停下來時，六個凹槽空了。', '寶石沿著六條小路飛走了！']],
  ['mayor', ['寶石不見以後，小鎮失去了色彩。', '村民們，也開始遇到困難。']],
  ['mayor', ['請你幫幫他們，讓寶石回到智慧樹上吧。']],
  ['mayor', ['你看每條路都通往一位村民唷。']],
  ['butter', ['嘿，冒險家！我是奶油，我也是冒險家喔！', '我陪你一起去幫忙村民，好不好呀？', '來，這條紅圍巾送給你。戴好了，我們就出發囉！']],
  ['mayor', ['冒險家，你有看到那個黃色屋頂的小屋嗎，那是你的家。', '你先回家以後再出發幫助村民們吧。']]
];
const BANNED = ['選關', '按鈕', '步驟', '選項', '空格', '點一下', '按一下'];
const len = (t) => t.replace(/[，。！？、：；\s]/g, '').length;

test('16 scenes (the 14 of the table + 08a, 08b), numbered 1..16, each with the picture of its own table number, no stand-in pictures', () => {
  assert.equal(O.ACTS.length, 16);
  assert.deepEqual(O.ACTS.map((a) => a.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  assert.deepEqual(O.ACTS.map((a) => a.seconds), SECONDS);
  assert.equal(O.totalSeconds(), SECONDS.reduce((x, y) => x + y, 0));
  assert.deepEqual(O.ACTS.map((a) => a.art), ART);
  assert.equal(O.ACTS.some((a) => a.placeholder), false, 'no picture stands in for another one any more');
  assert.equal(new Set(O.ACTS.map((a) => a.art)).size, 16, 'every scene has a picture of its own');
});

test('Ryder\'s final words, word for word: the speaker and every sentence of every scene (and nothing else)', () => {
  assert.deepEqual(O.ACTS.map((a) => [a.speaker, a.lines]), SCRIPT);
});

test('the seconds follow the length of the words (the least stay: 0.28 s a character + 0.4 s a sentence + 0.5 s, at least 6)', () => {
  O.ACTS.forEach((a) => assert.equal(a.seconds, Math.max(6, Math.ceil(len(a.lines.join('')) * 0.28 + 0.4 * a.lines.length + 0.5)), 'scene ' + a.n));
});

test('every scene has one to three sentences, each with no limit on the length, no engineering words, in a known voice and pose', () => {
  O.ACTS.forEach((a) => {
    assert.ok(a.lines.length >= 1 && a.lines.length <= 3, 'scene ' + a.n);
    a.lines.forEach((t) => { assert.ok(len(t) >= 1, a.n + ' ' + t + ' ' + len(t)); BANNED.forEach((w) => assert.equal(t.includes(w), false, a.n + ' ' + w)); });
    assert.ok(O.SPEAKERS.includes(a.speaker), 'speaker ' + a.n); assert.ok(O.POSES.includes(a.pose), 'pose ' + a.n);
  });
  assert.deepEqual(O.ACTS.filter((a) => a.speaker !== 'mayor').map((a) => a.n), [15], 'only the dog speaks in scene 15 (scene 13 of the table); the adventurer never speaks');
});

test('voice ids: the script id for a one-sentence scene, id.1 / id.2 for two; unique; each says its sentence; registered as lines', () => {
  const all = [];
  O.ACTS.forEach((a) => {
    const ids = O.lineIds(a);
    assert.equal(ids.length, a.lines.length);
    if (a.lines.length === 1) assert.equal(ids[0], a.id); else assert.deepEqual(ids, a.lines.map((_, i) => a.id + '.' + (i + 1)));
    ids.forEach((id, i) => { all.push(id); assert.equal(VL.textOf(id), a.lines[i], id); assert.equal(VL.has(id), true); });
  });
  assert.equal(new Set(all).size, all.length);
  assert.equal(new Set(O.ACTS.map((a) => a.id)).size, 16, 'script ids are unique');
  assert.ok(O.ACTS.slice(8, 10).every((a, i) => a.id.startsWith('story.prologue.08' + 'ab'[i] + '.')), 'the new scenes: story.prologue.08a / 08b');
  assert.ok(O.ACTS.every((a) => /^story\.prologue\.\d\d[ab]?\.(mayor|cream)\./.test(a.id)));
  // the mayor's sentences are recorded (tests/unit/opening-audio.test.js); the dog's are still spoken by the device
  O.ACTS.forEach((a) => O.lineIds(a).forEach((id) => { if (a.speaker === 'butter') assert.equal(VL.audioFile(id), null, id + ' is pending'); }));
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

test('the 32 pictures exist in the manifest (and on disk), at the right size, one for each direction', () => {
  const files = AM.scan(ROOT).files;
  const ids = O.artIds();
  assert.equal(ids.length, 32); assert.equal(new Set(ids).size, 32);
  ids.forEach((id) => {
    assert.ok(files[id], id + ' is not in the manifest'); assert.ok(fs.existsSync(path.join(ROOT, files[id].file)), id + ' file');
    const land = id.endsWith('landscape');
    assert.deepEqual([files[id].w, files[id].h], land ? [1536, 1024] : [1024, 1536], id);
  });
});
