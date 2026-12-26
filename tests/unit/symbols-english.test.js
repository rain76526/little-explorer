'use strict';
// The English letters book (symbols/content-english.js on the same engine as zhuyin): the table against Ryder's recording script, the eight groups
// (A-M and N-Z never mixed, letters that look alike apart), capital and small letter on the pair cards, the file names, what a list of recordings opens,
// and that the zhuyin book and its saved progress are not touched.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const E = require('../../src/minigame/symbols/engine.js');
const C = require('../../src/minigame/symbols/content-english.js');
const Z = require('../../src/minigame/symbols/content-zhuyin.js');
const P = require('../../src/minigame/symbols/progress.js');
const PRNG = require('../../src/minigame/watersort/prng.js');
const V = require('../../src/content/voice-lines-english.js');
const VZ = require('../../src/content/voice-lines-zhuyin.js');
const VL = require('../../src/content/voice-lines.js');
const T = require('../../tools/build-audio-manifest.js');

const eng = E.create(C);
const rng = (n) => PRNG.create(n);
const root = path.join(__dirname, '..', '..');

// Ryder's recording script: letter, letter, word (copied exactly; X is Fox)
const SCRIPT = 'A Apple|B Ball|C Cat|D Dog|E Egg|F Fish|G Goat|H Hat|I Igloo|J Juice|K Kite|L Lion|M Moon|N Nose|O Octopus|P Pig|Q Queen|R Rabbit|S Sun|T Tree|U Umbrella|V Van|W Water|X Fox|Y Yo-yo|Z Zebra'.split('|');

test('the table is valid: 26 letters, each in one group, none left out, none of the letters that look alike together', () => {
  assert.deepEqual(E.validate(C), []);
  assert.equal(C.symbols.length, 26);
  assert.equal(C.groups.flat().length, 26);
});
test('the words are exactly the recording script', () => {
  assert.deepEqual(C.symbols.map((s) => s.glyph + ' ' + s.word), SCRIPT);
  C.symbols.forEach((s) => { assert.equal(s.lower, s.glyph.toLowerCase()); assert.equal(s.id, s.lower); });
});
test('eight groups of three or four; the first four are A-M, the last four N-Z (a group never needs both recording files)', () => {
  assert.equal(C.groups.length, 8);
  C.groups.forEach((g) => assert.ok(g.length >= 3 && g.length <= 4, g.join()));
  const a = 'abcdefghijklm'.split(''), n = 'nopqrstuvwxyz'.split('');
  assert.deepEqual(C.groups.slice(0, 4).flat().sort(), a);
  assert.deepEqual(C.groups.slice(4).flat().sort(), n);
});
test('a group holds at most two of the names that sound alike (B C D E G P T V Z), and a question avoids two of them as choices when it can', () => {
  C.groups.forEach((g) => assert.ok(g.filter((id) => C.alike.includes(id)).length <= 2, g.join()));
  assert.deepEqual(C.alike.slice().sort(), 'bcdegptvz'.split(''));
  let two = 0, total = 0;
  for (let g = 0; g < 8; g++) for (let s = 1; s <= 40; s++) eng.round(g, 'sound', rng(s)).questions.forEach((q) => { total++; if (q.choices.filter((c) => C.alike.includes(c)).length >= 2) two++; });
  assert.ok(two <= total * 0.1, 'two that sound alike in ' + two + ' of ' + total + ' questions');
});
test('the order follows the alphabet as far as the letters that look alike allow', () => {
  const flat = C.groups.flat();
  let ups = 0; for (let i = 1; i < flat.length; i++) if (flat[i] < flat[i - 1]) ups++;
  assert.ok(ups <= 4, 'the letters go back only ' + ups + ' times');
});
test('letters easy to mix up are never in one group and never two choices of one question', () => {
  [['b', 'd'], ['p', 'q'], ['m', 'n'], ['i', 'l'], ['u', 'v'], ['v', 'w'], ['o', 'q'], ['e', 'f'], ['c', 'g']].forEach(([a, b]) => {
    assert.ok(eng.conflicts(a, b), a + b + ' listed');
    assert.notEqual(eng.groupOf(a), eng.groupOf(b), a + b + ' in one group');
  });
  for (let g = 0; g < 8; g++) for (const kind of ['sound', 'picture']) for (let s = 1; s <= 30; s++) {
    const r = eng.round(g, kind, rng(s), () => true);
    (r.questions || []).forEach((q) => {
      assert.ok(q.choices.length === 3 && q.choices.includes(q.answer), 'three choices with the answer: group ' + g + ' ' + kind);
      q.choices.forEach((x) => q.choices.forEach((y) => assert.ok(x === y || !eng.conflicts(x, y), x + y + ' together')));
    });
  }
});
test('the pair cards are a capital and its small letter: three pairs, six cards, a pair matches', () => {
  for (let g = 0; g < 8; g++) {
    const r = eng.round(g, 'pairs', rng(g + 5));
    assert.equal(r.cards.length, 6);
    const by = {}; r.cards.forEach((c) => { (by[c.symbol] = by[c.symbol] || []).push(c.face); });
    assert.equal(Object.keys(by).length, 3);
    Object.values(by).forEach((f) => assert.deepEqual(f.slice().sort(), ['lower', 'upper']));
    const b = eng.board(r), cap = r.cards.find((c) => c.face === 'upper'), small = r.cards.find((c) => c.face === 'lower' && c.symbol === cap.symbol);
    assert.equal(b.flip(cap.uid).second, false);
    const m = b.flip(small.uid); assert.ok(m.second && m.match);
  }
  // the zhuyin cards have no face
  assert.equal(E.create(Z).round(0, 'pairs', rng(1)).cards.every((c) => c.face === undefined), true);
});
test('the questions use capitals only; the small letters stay on the pair cards and the end cards', () => {
  const r = eng.round(0, 'sound', rng(3));
  r.questions.forEach((q) => q.choices.forEach((id) => assert.equal(eng.symbol(id).glyph, id.toUpperCase())));
});
test('the picture round needs three pictures in the group and Fox (X) never asks: no pictures, no picture round', () => {
  assert.deepEqual(eng.kindsOf(0, () => false), ['sound', 'pairs']);
  assert.deepEqual(eng.kindsOf(6, () => true), ['sound', 'picture', 'pairs']);   // t u w x : three heads without x
  assert.ok(!eng.round(6, 'picture', rng(1), () => true).questions.some((q) => q.answer === 'x'));
  const have = new Set(['card.fruit.apple', 'card.en.c']);   // two pictures only
  assert.deepEqual(eng.kindsOf(0, (id) => have.has(id)), ['sound', 'pairs']);
});
test('the file names: en-a.mp3 for the name of the letter and en-a-word.mp3 for its word', () => {
  assert.deepEqual(eng.files('a'), ['en-a.mp3', 'en-a-word.mp3']);
  assert.deepEqual(eng.files('z'), ['en-z.mp3', 'en-z-word.mp3']);
});
test('a list of recordings opens only the groups it has every file of; A-M never needs the N-Z file', () => {
  const files = (letters) => letters.split('').flatMap((l) => eng.files(l));
  assert.deepEqual(eng.availableGroups(() => false), []);
  const first = new Set(files('abcdefghijklm'));
  assert.deepEqual(eng.availableGroups((f) => first.has(f)), [0, 1, 2, 3]);
  const second = new Set(files('nopqrstuvwxyz'));
  assert.deepEqual(eng.availableGroups((f) => second.has(f)), [4, 5, 6, 7]);
  const one = new Set(files('abcdefghijklm').filter((f) => f !== 'en-b-word.mp3'));
  assert.deepEqual(eng.availableGroups((f) => one.has(f)), [1, 2, 3]);
});
test('every letter has its picture in the art list: 8 existing cards, the rest card.en.<letter> (X is a fox, C a plain cat); with them every group has the picture round', () => {
  const text = fs.readFileSync(path.join(root, 'assets', 'art', 'manifest.js'), 'utf8');
  const has = (id) => text.includes('"' + id + '"');
  C.symbols.forEach((s) => { assert.ok(has(s.art), s.id + ' ' + s.art); if (/^card\.en\./.test(s.art)) assert.equal(s.art, 'card.en.' + s.id); });
  assert.equal(C.symbols.filter((s) => !/^card\.en\./.test(s.art)).length, 8);   // apple dog egg (card.zy.j) fish (card.zy.yu) hat lion (card.zy.sh) rabbit water
  assert.ok(has('icon.en-book'));
  for (let g = 0; g < 8; g++) assert.deepEqual(eng.kindsOf(g, has), ['sound', 'picture', 'pairs'], 'group ' + g);
});
test('what is remembered: the letters have their own name in the same key, the zhuyin entry stays word for word', () => {
  const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };
  const st = mem(), a = P.create(st);
  a.mark('zhuyin', 0, 'sound'); const zhuyinOnly = JSON.parse(st.m[P.KEY]).done.zhuyin;
  a.mark('english', 2, 'pairs'); a.mark('english', 2, 'sound');
  const now = JSON.parse(st.m[P.KEY]).done;
  assert.deepEqual(now.zhuyin, zhuyinOnly);
  assert.deepEqual(now.english, { 2: ['pairs', 'sound'] });
  const b = P.create(st); assert.deepEqual(b.kindsDone('english', 2), ['pairs', 'sound']); assert.deepEqual(b.kindsDone('zhuyin', 0), ['sound']);
  assert.equal(b.groupDone('english', 2, ['sound', 'pairs']), true);
});
test('the sentences: the new ones are registered as drafts, the rest are the zhuyin ones that exist', () => {
  assert.deepEqual(Object.keys(V.LINES).sort(), ['english.group-done', 'english.pairs', 'english.pick', 'english.picture', 'english.sound']);
  assert.equal(V.LINES['english.picture'], '聽聽這個字母。它的圖是哪一張？');
  assert.equal(V.LINES['english.pairs'], '大字母和小字母是一家人。翻開卡片，找出它們。');
  assert.equal(V.LINES['english.group-done'], '這一組字母，你都認識了！');
  assert.deepEqual(V.PENDING.slice().sort(), Object.keys(V.LINES).sort());
  Object.keys(V.LINES).forEach((k) => assert.equal(VL.textOf(k), V.LINES[k]));
  ['zhuyin.group', 'zhuyin.again', 'zhuyin.hand', 'zhuyin.mismatch', 'zhuyin.round-done', 'zhuyin.right.1', 'zhuyin.right.2', 'zhuyin.right.3'].forEach((k) => assert.ok(VZ.LINES[k], k));
});
test('the list of recordings of the letters: an empty folder is an empty list, and only en-a.mp3 / en-a-word.mp3 names count', () => {
  const l = T.LISTS.find((x) => x.name === 'english');
  assert.ok(l && l.dir === 'assets/audio/zh-TW/english');
  ['en-a.mp3', 'en-z-word.mp3'].forEach((f) => assert.ok(l.file.test(f), f));
  ['en-ab.mp3', 'zy-b.mp3', 'en-a-word.wav', 'en-A.mp3'].forEach((f) => assert.ok(!l.file.test(f), f));
  const text = fs.readFileSync(path.join(root, 'assets', 'audio', 'zh-TW', 'english', 'manifest.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(text, T.textOf('english', T.scan(l)));
  assert.equal(T.scan(l).length, 0, 'the public folder holds no recordings (test sounds never go in)');
});
