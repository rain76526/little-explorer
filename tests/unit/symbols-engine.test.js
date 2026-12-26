'use strict';
// The symbol practice (src/minigame/symbols): the zhuyin table against Ryder's recording script, the groups, the rounds, what a wrong touch does,
// the pair cards, which groups a list of recordings opens, what is remembered.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const E = require('../../src/minigame/symbols/engine.js');
const Z = require('../../src/minigame/symbols/content-zhuyin.js');
const P = require('../../src/minigame/symbols/progress.js');
const PRNG = require('../../src/minigame/watersort/prng.js');
const V = require('../../src/content/voice-lines-zhuyin.js');
const T = require('../../tools/build-audio-manifest.js');

const eng = E.create(Z);
const rng = (n) => PRNG.create(n);

// Ryder's recording script: symbol, symbol, word - the words are copied exactly
const SCRIPT = 'ㄅ杯子 ㄆ蘋果 ㄇ帽子 ㄈ飛機 ㄉ蛋糕 ㄊ兔子 ㄋ牛奶 ㄌ老虎 ㄍ狗狗 ㄎ恐龍 ㄏ河馬 ㄐ雞蛋 ㄑ汽車 ㄒ西瓜 ㄓ蜘蛛 ㄔ車子 ㄕ獅子 ㄖ熱狗 ㄗ嘴巴 ㄘ草莓 ㄙ松鼠 ㄧ衣服 ㄨ烏龜 ㄩ魚 ㄚ阿姨 ㄛ喔喔叫 ㄜ鵝 ㄝ鞋子 ㄦ耳朵 ㄞ愛心 ㄟ杯子 ㄠ貓咪 ㄡ海鷗 ㄢ安全帽 ㄣ門 ㄤ糖果 ㄥ燈'.split(' ');

test('the table is valid: 37 symbols, each in one group, none left out', () => {
  assert.deepEqual(E.validate(Z), []);
  assert.equal(Z.symbols.length, 37);
  assert.equal(Z.groups.flat().length, 37);
});
test('the words are exactly the recording script', () => {
  assert.deepEqual(Z.symbols.map((s) => s.glyph + s.word).sort(), SCRIPT.slice().sort());   // (the table is in group order, the script puts ㄦ last)
});
test('ten groups of three or four, none of the small families split', () => {
  assert.deepEqual(Z.groups.map((g) => g.length), [4, 4, 3, 3, 4, 3, 4, 4, 4, 4]);
  const glyphs = Z.groups.map((g) => g.map((id) => eng.symbol(id).glyph).join(''));
  assert.deepEqual(glyphs, ['ㄅㄆㄇㄈ', 'ㄉㄊㄋㄌ', 'ㄍㄎㄏ', 'ㄐㄑㄒ', 'ㄓㄔㄕㄖ', 'ㄗㄘㄙ', 'ㄧㄨㄩㄦ', 'ㄚㄛㄜㄝ', 'ㄞㄟㄠㄡ', 'ㄢㄣㄤㄥ']);
});
test('the seven whose word does not begin with the sound are not "head"; the others are', () => {
  const notHead = Z.symbols.filter((s) => !s.head).map((s) => s.glyph).sort().join('');
  assert.equal(notHead, ['ㄝ', 'ㄟ', 'ㄠ', 'ㄣ', 'ㄤ', 'ㄥ', 'ㄡ'].sort().join(''));
});
test('ids are the file name parts: ascii, unique, one symbol file and one word file each', () => {
  const ids = Z.symbols.map((s) => s.id); assert.equal(new Set(ids).size, 37);
  ids.forEach((id) => assert.match(id, /^[a-z]{1,3}$/));
  assert.deepEqual(eng.files('b'), ['zy-b.mp3', 'zy-b-word.mp3']);
  assert.deepEqual(eng.files('zh'), ['zy-zh.mp3', 'zy-zh-word.mp3']);
  assert.equal(Z.symbols.find((s) => s.id === 'yu').art, 'card.zy.yu');
  const art = (id) => Z.symbols.find((s) => s.id === id).art;
  assert.equal(art('p'), 'card.fruit.apple'); assert.equal(art('t'), 'card.ch02.animal-rabbit'); assert.equal(art('g'), 'card.ch03.dog');
  assert.equal(art('s'), 'card.ch02.animal-squirrel'); assert.equal(art('ao'), 'card.ch04.guest-cat'); assert.equal(art('ei'), art('b'));   // (one cup for both)
});
test('kinds a group offers: the picture round needs three symbols whose word begins with the sound', () => {
  const k = Z.groups.map((_, i) => eng.kindsOf(i).join());
  assert.equal(k[0], 'sound,picture,pairs'); assert.equal(k[7], 'sound,picture,pairs');   // (ㄚ ㄛ ㄜ)
  assert.equal(k[8], 'sound,pairs'); assert.equal(k[9], 'sound,pairs');
  for (let i = 0; i <= 7; i++) assert.equal(k[i], 'sound,picture,pairs', 'group ' + i);
});

test('the picture round is offered only for pictures that exist: three of the group and three to choose from', () => {
  const none = () => false, all = () => true;
  Z.groups.forEach((_, g) => assert.deepEqual(eng.kindsOf(g, none), ['sound', 'pairs']));
  assert.deepEqual(eng.kindsOf(0, all), ['sound', 'picture', 'pairs']);
  const some = (id) => ['card.zy.b', 'card.fruit.apple'].includes(id);   // two pictures: not enough
  assert.deepEqual(eng.kindsOf(0, some), ['sound', 'pairs']);
  const three = (id) => ['card.zy.b', 'card.fruit.apple', 'card.zy.m'].includes(id);
  assert.deepEqual(eng.kindsOf(0, three), ['sound', 'picture', 'pairs']);
  assert.deepEqual(eng.kindsOf(1, three), ['sound', 'pairs']);   // group 2 has none of its own
  for (let seed = 1; seed <= 50; seed++) eng.round(0, 'picture', rng(seed), three).questions.forEach((q) => {
    assert.ok(['b', 'p', 'm'].includes(q.answer)); q.choices.forEach((c) => assert.ok(['b', 'p', 'm'].includes(c)));
  });
  assert.equal(eng.round(0, 'picture', rng(1), three).questions.length, 4);   // (three symbols: four questions)
});

test('sound and picture rounds: four or five questions, three choices with the answer, never the same answer twice in a row', () => {
  for (let seed = 1; seed <= 60; seed++) Z.groups.forEach((_, g) => {
    eng.kindsOf(g).filter((k) => k !== 'pairs').forEach((kind) => {
      const r = eng.round(g, kind, rng(seed));
      assert.ok(r.questions.length >= 4 && r.questions.length <= 5, kind + ' group ' + g);
      r.questions.forEach((q, i) => {
        assert.equal(q.choices.length, 3); assert.ok(q.choices.includes(q.answer)); assert.equal(new Set(q.choices).size, 3);
        if (i) assert.notEqual(q.answer, r.questions[i - 1].answer);
        assert.ok(eng.groupIds(g).includes(q.answer), 'the answer is of the group');
        q.choices.forEach((c) => assert.ok(eng.groupOf(c) <= g, 'a choice of a later group'));
      });
    });
  });
});
test('picture round: answers and choices only have a word that begins with the sound; the cup and the car never stand together', () => {
  for (let seed = 1; seed <= 200; seed++) Z.groups.forEach((_, g) => {
    if (!eng.kindsOf(g).includes('picture')) return;
    eng.round(g, 'picture', rng(seed)).questions.forEach((q) => {
      q.choices.forEach((c) => assert.ok(eng.symbol(c).head, c + ' is not a head symbol'));
      for (const [a, b] of Z.conflicts) assert.ok(!(q.choices.includes(a) && q.choices.includes(b)), a + ' and ' + b + ' together');
    });
  });
});
test('conflicts are honoured in sound rounds too (the same two never stand together)', () => {
  for (let seed = 1; seed <= 200; seed++) Z.groups.forEach((_, g) => eng.round(g, 'sound', rng(seed)).questions.forEach((q) => {
    for (const [a, b] of Z.conflicts) assert.ok(!(q.choices.includes(a) && q.choices.includes(b)));
  }));
});
test('pairs round: six cards, three symbols twice, all of the group when it has three', () => {
  for (let seed = 1; seed <= 40; seed++) Z.groups.forEach((g, i) => {
    const r = eng.round(i, 'pairs', rng(seed));
    assert.equal(r.cards.length, 6);
    const by = {}; r.cards.forEach((c) => { by[c.symbol] = (by[c.symbol] || 0) + 1; });
    assert.equal(Object.keys(by).length, 3); Object.values(by).forEach((n) => assert.equal(n, 2));
    Object.keys(by).forEach((s) => assert.ok(g.includes(s)));
    assert.equal(new Set(r.cards.map((c) => c.uid)).size, 6);
    if (g.length === 3) assert.deepEqual(Object.keys(by).sort(), g.slice().sort());
  });
});
test('the same seed gives the same round', () => {
  assert.deepEqual(eng.round(1, 'sound', rng(5)), eng.round(1, 'sound', rng(5)));
  assert.notDeepEqual(eng.round(1, 'sound', rng(5)), eng.round(1, 'sound', rng(6)));
});

test('a wrong touch: 1st "again", 2nd "hand", from the 3rd the touched wrong choice pales, two choices always stay, nothing is counted', () => {
  const q = { answer: 'b', choices: ['b', 'p', 'm'] };
  const a = eng.question(q);
  assert.deepEqual(a.pick('p'), { right: false, n: 1, action: 'again' });
  assert.deepEqual(a.pick('p'), { right: false, n: 2, action: 'hand' });
  assert.deepEqual(a.pick('m'), { right: false, n: 3, action: 'fade', fade: 'm' });
  assert.deepEqual(a.left().sort(), ['b', 'p']);
  assert.deepEqual(a.pick('m'), { right: false, ignored: true });   // a pale one takes no touch
  const r4 = a.pick('p'); assert.equal(r4.action, 'fade'); assert.equal(r4.fade, null);   // two are left: nothing more goes
  assert.deepEqual(a.left().sort(), ['b', 'p']);
  assert.deepEqual(a.pick('b'), { right: true });
  assert.deepEqual(eng.question(q).pick('b'), { right: true });
  assert.deepEqual(eng.question(q).pick('zzz'), { right: false, ignored: true });
});

test('pair cards: first flip, a match stays, a mismatch is blocked until turned back, done when all are matched', () => {
  const r = { cards: [{ uid: 1, symbol: 'b' }, { uid: 2, symbol: 'p' }, { uid: 3, symbol: 'b' }, { uid: 4, symbol: 'p' }, { uid: 5, symbol: 'm' }, { uid: 6, symbol: 'm' }] };
  const b = eng.board(r);
  assert.deepEqual(b.flip(1), { ok: true, symbol: 'b', second: false });
  assert.deepEqual(b.flip(1), { ok: false });   // the same card again
  const miss = b.flip(2); assert.equal(miss.match, false); assert.deepEqual(miss.uids, [1, 2]);
  assert.ok(b.busy()); assert.deepEqual(b.flip(3), { ok: false });   // no third card while two stand open
  b.turnBack(); assert.ok(!b.busy()); assert.ok(!b.isOpen(1));
  b.flip(1); const hit = b.flip(3); assert.equal(hit.match, true); assert.ok(b.isMatched(1) && b.isMatched(3)); assert.deepEqual(b.flip(1), { ok: false });
  b.flip(2); b.flip(4); b.flip(5); const last = b.flip(6); assert.equal(last.done, true); assert.ok(b.done());
  assert.equal(E.FLIP_BACK_MS >= 1200, true);
});

test('which groups a list of recordings opens: every symbol file and every word file of the group', () => {
  const have = new Set(); eng.groupIds(0).concat(eng.groupIds(2)).forEach((id) => eng.files(id).forEach((f) => have.add(f)));
  assert.deepEqual(eng.availableGroups((f) => have.has(f)), [0, 2]);
  have.delete('zy-p-word.mp3'); assert.deepEqual(eng.availableGroups((f) => have.has(f)), [2]);   // one word missing: the whole group goes
  have.delete('zy-g.mp3'); assert.deepEqual(eng.availableGroups((f) => have.has(f)), []);
  assert.deepEqual(eng.availableGroups(() => false), []);
  assert.equal(eng.availableGroups(() => true).length, 10);
});

test('the engine knows nothing of zhuyin: a table of letters works the same', () => {
  const L = { prefix: 'en', symbols: ['a', 'b', 'c', 'd', 'e'].map((x) => ({ id: x, glyph: x.toUpperCase(), word: x, head: true, art: 'card.en.' + x })), groups: [['a', 'b', 'c', 'd'], ['e']], conflicts: [] };
  assert.deepEqual(E.validate(L), []);
  const e = E.create(L); assert.deepEqual(e.files('a'), ['en-a.mp3', 'en-a-word.mp3']);
  assert.equal(e.round(0, 'sound', rng(1)).questions.length, 5);
});
test('validate finds a symbol in two groups, in none, or unknown', () => {
  assert.ok(E.validate({ symbols: [{ id: 'a', glyph: 'A' }, { id: 'b', glyph: 'B' }], groups: [['a'], ['a']] }).length >= 2);
  assert.ok(E.validate({ symbols: [{ id: 'a', glyph: 'A' }], groups: [['a', 'x']] }).length >= 1);
});

test('what is remembered: a round of a group, read back; a broken text is nothing; a storage that cannot write keeps it for the visit', () => {
  const mem = {}; const st = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const p = P.create(st);
  assert.deepEqual(p.kindsDone('zhuyin', 0), []); assert.ok(p.mark('zhuyin', 0, 'sound')); p.mark('zhuyin', 0, 'sound'); p.mark('zhuyin', 0, 'pairs');
  assert.deepEqual(P.create(st).kindsDone('zhuyin', 0), ['sound', 'pairs']);
  assert.ok(!p.groupDone('zhuyin', 0, ['sound', 'picture', 'pairs'])); p.mark('zhuyin', 0, 'picture'); assert.ok(p.groupDone('zhuyin', 0, ['sound', 'picture', 'pairs']));
  assert.ok(P.create(st).groupDone('zhuyin', 0, ['sound', 'pairs']));
  assert.equal(p.mark('zhuyin', 0, 'bogus'), false); assert.equal(p.mark('Zhuyin!', 0, 'sound'), false); assert.equal(p.mark('zhuyin', -1, 'sound'), false);
  assert.deepEqual(P.parse('not json'), {}); assert.deepEqual(P.parse('{"v":2,"done":{}}'), {});
  assert.deepEqual(P.create({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); } }).kindsDone('zhuyin', 0), []);
  const full = P.create({ getItem: () => null, setItem: () => { throw new Error('full'); } }); full.mark('zhuyin', 2, 'sound');
  assert.deepEqual(full.kindsDone('zhuyin', 2), ['sound']); assert.equal(full.saves(), false);
  assert.equal(P.KEY, 'explorer-symbols-v1');
});

test('Cream\'s lines: all in one file, every one waiting for approval, none of the words that must not be said', () => {
  assert.equal(V.PENDING.length, Object.keys(V.LINES).length);
  Object.values(V.LINES).forEach((t) => { assert.ok(t.length <= 20, t); ['少', '扣', '失去', '沒拿到', '失敗'].forEach((w) => assert.ok(!t.includes(w), t + ' has ' + w)); });
  V.RIGHT.forEach((id) => assert.ok(V.LINES[id]));
});

test('the list tool: only zy files, sorted; the text it writes loads as the list', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-'));
  ['zy-b.mp3', 'zy-b-word.mp3', 'notes.txt', 'zy-ZZ.mp3', 'zy-zh.mp3'].forEach((f) => fs.writeFileSync(path.join(dir, f), 'x'));
  const list = { name: 'zhuyin', dir: path.relative(path.join(__dirname, '..', '..'), dir), file: T.LISTS[0].file };
  assert.deepEqual(T.scan(list), ['zy-b-word.mp3', 'zy-b.mp3', 'zy-zh.mp3']);
  const g = { LE: null }; const code = T.textOf('zhuyin', T.scan(list)); const win = { }; new Function('window', code)(win);
  assert.deepEqual(win.LE.audioManifest.zhuyin.files, ['zy-b-word.mp3', 'zy-b.mp3', 'zy-zh.mp3']); void g;
});
test('the list on disk is what its folder says; with no recordings in the public folder it is empty (nothing is offered)', () => {
  const root = path.join(__dirname, '..', '..');
  const text = fs.readFileSync(path.join(root, 'assets', 'audio', 'zh-TW', 'zhuyin', 'manifest.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(text, T.textOf('zhuyin', T.scan(T.LISTS[0])));
  assert.deepEqual(T.scan(T.LISTS[0]), [], 'no recording is in the public folder until Ryder\'s files are approved to go in');
});

test('the pictures the table names that are already drawn are in the art list; the groups that have all theirs can have the picture round', () => {
  const fs2 = require('node:fs'), root = path.join(__dirname, '..', '..');
  const text = fs2.readFileSync(path.join(root, 'assets', 'art', 'manifest.js'), 'utf8');
  ['card.fruit.apple', 'card.ch02.animal-rabbit', 'card.ch03.dog', 'card.ch02.animal-squirrel', 'card.ch04.guest-cat', 'card.zy.b'].forEach((id) => assert.ok(text.includes('"' + id + '"'), id));
  const has = (id) => text.includes('"' + id + '"');
  // the first batches (ㄅ to ㄏ, ㄐ to ㄙ) are in: those six groups have their picture round
  [0, 1, 2, 3, 4, 5].forEach((g) => assert.ok(eng.kindsOf(g, has).includes('picture'), 'group ' + g));
});
