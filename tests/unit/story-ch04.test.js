'use strict';
// Chapter 4 (src/content/story-ch04.js, levels-ch04.js) against Ryder's final script, word for word, and the four levels played through the engine.
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const L = require('../../src/content/levels.js');
const R = require('../../src/game/round.js');
const AM = require('../../src/content/art-map.js');
const CH = require('../../src/content/story-ch04.js');
require('../../src/content/voice-lines-ch04.js');
const ART = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../assets/art/manifest.js'), 'utf8');

const norm = (t) => t.replace(/\s+/g, '');
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));
const P = 'story.garden.help-friends.';

const SCRIPT = {
  'garden.help': {
    entry: ['我是小鳥小羽。我剛剛跌倒了，膝蓋碰到地上，現在痛痛的。我有點害怕，不知道該先請誰來幫我。',
      '可以請你陪我找出先後順序嗎？先有人陪著我，再請大人來看看膝蓋，我就安心了。',
      '請看這兩張幫忙圖，先找陪伴，再找可以幫忙的大人。排好了，就碰一碰畫面上的綠色勾勾吧。'],
    wrong: '先陪小羽坐好，再去找大人。',
    complete: '謝謝你陪著我，我知道要怎麼找大人了。'
  },
  'garden.swing': {
    entry: ['我和村民朋友都想玩鞦韆，大家一起跑到前面，就不知道誰要先玩了。',
      '如果大家一起擠過去，就會撞在一起。可以請你幫我們排好隊，讓大家一個一個輪流玩嗎？',
      '請看鞦韆前的隊伍圖，先找正在玩的人，再排下一位村民。排好了，就碰一碰畫面上的綠色勾勾吧。'],
    wrong: '一個人玩完，就換下一個人。',
    complete: '大家排好了，每個人都等得到自己玩鞦韆的時候。謝謝你。'
  },
  'garden.feeling': {
    entry: ['我的畫被風吹濕了，我看著它，心裡很難過。花園的朋友{friendName} 問我怎麼了，可是我不知道怎麼說。',
      '可以請你看看我的表情，幫我找一張說出難過心情、也能陪陪我的圖嗎？',
      '請看我的臉和翅膀，找一張能說出我心情的圖。選好了，就碰一碰畫面上的綠色勾勾吧。'],
    wrong: '看小羽的表情，再找能陪陪她的話。',
    complete: '謝謝你聽懂我的心情，我可以好好告訴他了。'
  },
  'garden.snacks': {
    entry: ['我準備了花朵點心，可是 {guestCount} 位村民還沒有分到點心，大家都在等著。',
      '可以請你幫我把點心一樣一樣分到每個餐盤嗎？這樣大家就能坐在一起吃。',
      '請看 {guestCount} 個小餐盤，從第一位村民開始，每個餐盤放一份點心。分好了，就碰一碰畫面上的綠色勾勾吧。'],
    wrong: '一個餐盤一份，再看看下一位村民。',
    complete: '每位村民都有點心了，大家可以一起分享。謝謝你。'
  }
};
const END = /[。！？]$/;
const WITH = (id) => { const v = CH.chapter.stories.find((s) => s.id === id).vars; return (t) => t.replace(/\{(\w+)\}/g, (m, k) => v[k]); };

test('chapter 4 is the chapter of the garden place, helped by 奶油, with the social (pink) gem and the four levels of its task', () => {
  assert.deepEqual(CH.chapter.storyIds, Object.keys(SCRIPT));
  assert.equal(CH.chapter.area, 'garden'); assert.equal(CH.chapter.gemId, 'social'); assert.equal(CH.chapter.helper, 'butter'); assert.equal(CH.chapter.npcId, 'bird');
  assert.deepEqual(CH.chapter.levelIds, [1, 2, 3, 4].map((n) => P + 'L' + n));
  assert.equal(S.chapter('ch04'), CH.chapter);
});

test('what the bird says on the way in = the script paragraphs, word for word, cut only after 。 ！ ？', () => {
  Object.keys(SCRIPT).forEach((id) => {
    const all = RAW[id].entry.map((l) => l.text);
    assert.equal(all.join(''), norm(SCRIPT[id].entry.join('')), id);
    all.forEach((l) => { assert.match(l, END, id + ': ' + l); assert.equal(l.slice(0, -1).match(/[。！？]/g), null, id + ' one sentence: ' + l); });
  });
});

test('what she says after a win and the helper\'s line for a wrong answer = the script, word for word', () => {
  Object.keys(SCRIPT).forEach((id) => {
    const s = CH.chapter.stories.find((x) => x.id === id);
    assert.equal(s.complete.map((b) => VL.textOf(b.ids[0])).join(''), norm(SCRIPT[id].complete), id);
    s.complete.forEach((b) => assert.match(VL.textOf(b.ids[0]), END));
    assert.equal(VL.textOf(s.hints.wrong.ids[0]), SCRIPT[id].wrong, id);
    assert.equal(s.hints.wrong.speaker, 'butter', id);
  });
});

test('the end of the chapter, word for word: the bird two sentences, 栗栗 three sentences', () => {
  const t = CH.chapter.transitions.reward.map((b) => ({ s: b.speaker || 'bird', t: VL.textOf(b.ids[0]) }));
  assert.deepEqual(t, [
    { s: 'bird', t: '謝謝你，花園裡的村民又一起笑了。' },
    { s: 'bird', t: '這顆粉紅寶石送給你吧。' },
    { s: 'mayor', t: '粉紅色的寶石回到樹上了。' },
    { s: 'mayor', t: '還有兩道光，正等著我們去幫忙。' },
    { s: 'mayor', t: '下一站是農場的綠色小路。' }
  ]);
});

test('names and numbers come from the tables and the levels, never typed in a sentence; no placeholder name is live', () => {
  Object.values(CH.FRIENDS).forEach((n) => assert.notEqual(n, CH.PENDING));
  assert.deepEqual(CH.FRIENDS, { 'garden.feeling': '貓咪圓圓' });
  assert.equal(VL.textOf('npc.bird.m03.entry.problem.02'), '花園的朋友貓咪圓圓問我怎麼了，可是我不知道怎麼說。');
  assert.equal(VL.textOf('npc.bird.m04.entry.problem.01'), '我準備了花朵點心，可是三位村民還沒有分到點心，大家都在等著。');
  assert.equal(VL.textOf('npc.bird.m04.entry.point.01'), '請看三個小餐盤，從第一位村民開始，每個餐盤放一份點心。');
  assert.equal(L.get(P + 'L4').slots.length, 3);
  Object.values(RAW).forEach((s) => s.entry.concat(s.complete).forEach((l) => assert.doesNotMatch(l.text, /[三]位|[三]個/, 'a number is typed: ' + l.text)));
});

test('no sentence of the chapter takes anything away (少 扣 失去 沒拿到 失敗)', () => {
  S.voiceIds(CH.chapter).forEach((id) => assert.doesNotMatch(VL.textOf(id), /少|扣|失去|沒拿到|失敗/, id));
});

test('every sentence is its own voice line that exists, ids unique', () => {
  const ids = S.voiceIds(CH.chapter);
  CH.chapter.stories.forEach((s) => { const own = [].concat(s.entry, s.complete).flatMap((b) => b.ids); assert.equal(new Set(own).size, own.length, s.id); });
  ids.forEach((id) => { assert.equal(VL.has(id), true, id); assert.match(id, /^npc\.bird\./); });
});

// ---- the levels, played through the engine ----
const lvl = (n) => L.get(P + 'L' + n);
function play(level, put, seed) {
  const r = R.createRound(level, seed === undefined ? 7 : seed);
  put.forEach(([i, s]) => r.place(i, s));
  return r.complete();
}
test('every level has an answer a child can reach with the cards it is given', () => {
  assert.equal(play(lvl(1), [['stay-with', 'step1'], ['adult-help', 'step2']]).outcome, 'correct');
  assert.equal(play(lvl(2), [['playing', 'turn1'], ['next', 'turn2'], ['after', 'turn3']]).outcome, 'correct');
  assert.equal(play(lvl(3), [['sad-company', 'feeling']]).outcome, 'correct');
  [[1, 2, 3], [2, 4, 5], [3, 1, 5], [4, 5, 2]].forEach(([a, b, c]) => assert.equal(play(lvl(4), [['snack-' + a, 'plate-1'], ['snack-' + b, 'plate-2'], ['snack-' + c, 'plate-3']]).outcome, 'correct'), 'any three of the five snacks');
});

test('every wrong answer says the story\'s helper line (奶油) and nothing else', () => {
  const wrongs = [
    [1, [['adult-help', 'step1'], ['stay-with', 'step2']]],
    [2, [['next', 'turn1'], ['playing', 'turn2'], ['after', 'turn3']]], [2, [['playing', 'turn1'], ['after', 'turn2'], ['next', 'turn3']]],
    [3, [['sad-alone', 'feeling']]], [3, [['happy-company', 'feeling']]],
    [4, [['snack-1', 'plate-1']]], [4, [['snack-1', 'plate-1'], ['snack-2', 'plate-1'], ['snack-3', 'plate-2'], ['snack-4', 'plate-3']]], [4, [['snack-1', 'plate-1'], ['snack-2', 'plate-1']]]
  ];
  wrongs.forEach(([n, put]) => {
    const r = play(lvl(n), put), id = 'npc.bird.m0' + n + '.hint.wrong';
    assert.equal(r.outcome, 'wrong', n + ' ' + JSON.stringify(put));
    assert.deepEqual(r.speak, [id], n);
  });
});

test('level 3: only the sad-with-company face is right; the other two faces are the two ways to be wrong; no card gives its own name (no speaker)', () => {
  const l = lvl(3);
  assert.deepEqual(l.answer, [{ type: 'one-of', slot: 'feeling', kinds: ['sad-company'] }]);
  assert.deepEqual(l.items.map((i) => i.id).sort(), ['happy-company', 'sad-alone', 'sad-company']);
  assert.equal(l.itemSpeakers, false);
});

test('level 4: five snacks, three plates of two, exactly one on every plate; the two left stay on the table', () => {
  const l = lvl(4);
  assert.equal(l.items.length, 5); assert.ok(l.items.every((i) => i.kind === 'snack'));
  assert.deepEqual(l.slots.map((s) => s.capacity), [2, 2, 2]);
  assert.equal(l.stackSame, true);
  const r = R.createRound(l, 5);
  [1, 2, 3].forEach((n) => r.place('snack-' + n, 'plate-' + n));
  assert.equal(r.complete().outcome, 'correct');
  assert.equal(r.view().tray.length, 2);
});

test('the cards of a level of putting in order never start in the right order (levels 1 and 2), for any seed', () => {
  [1, 2].forEach((n) => {
    const l = lvl(n), want = l.answer[0].expect;
    assert.equal(l.trayNeverSolved, true);
    for (let seed = 0; seed < 3000; seed++) {
      const t = R.createRound(l, seed).view().tray.map((i) => i.kind);
      assert.notDeepEqual(t, want, 'level ' + n + ' seed ' + seed);
      assert.deepEqual(t.slice().sort(), want.slice().sort());
    }
  });
  // a level without the flag is left as the shuffle made it: some seed does start in order
  const free = Object.assign({}, lvl(2), { trayNeverSolved: false });
  assert.ok(Array.from({ length: 300 }, (_, s) => R.createRound(free, s).view().tray.map((i) => i.kind).join()).includes(free.answer[0].expect.join()));
});

test('the voice of each level is the story\'s own: instruction = its point sentences and the finish, hint = the helper line', () => {
  [1, 2, 3, 4].forEach((n) => {
    const v = lvl(n).voice, s = CH.chapter.stories[n - 1];
    assert.deepEqual(v.instruction, s.entry.filter((b) => b.role === 'point' || b.role === 'finish').flatMap((b) => b.ids), n);
    assert.deepEqual(v.hints, s.hints.wrong.ids, n);
  });
});

test('every picture the garden levels draw exists in the manifest: the cards, the plates and the snack', () => {
  [1, 2, 3, 4].forEach((n) => {
    const l = lvl(n);
    AM.forLevel(l).forEach((id) => assert.ok(ART.includes('"' + id + '"'), n + ' ' + id));
    l.items.forEach((i) => assert.ok(AM.artFor(l.levelId, 'item', i), n + ' item ' + i.id));
  });
  assert.deepEqual(lvl(4).slots.map((s) => AM.artFor(P + 'L4', 'slot', s)), ['card.ch04.guest-cat', 'card.ch04.guest-bear', 'card.ch04.guest-frog']);
  lvl(4).items.forEach((i) => assert.equal(AM.artFor(P + 'L4', 'item', i), 'card.ch04.flower-snack'));
  assert.equal(AM.artFor(P + 'L1', 'item', { id: 'stay-with' }), 'card.help-friend.stay-with');
  assert.equal(AM.artFor(P + 'L1', 'item', { id: 'adult-help' }), 'card.help-friend.adult-help');
  assert.deepEqual(['playing', 'next', 'after'].map((k) => AM.artFor(P + 'L2', 'item', { id: k })), ['card.ch04.turn-playing', 'card.ch04.turn-next', 'card.ch04.turn-after']);
});

test('the pictures of chapter 4 are all used somewhere: the ten cards', () => {
  const used = new Set(AM.allIds().filter((id) => id.startsWith('card.ch04.')));
  CH.chapter.stories.forEach((s) => used.add(s.thumb));
  const files = require('node:fs').readdirSync(require('node:path').join(__dirname, '../../assets/art/cards')).filter((f) => f.startsWith('card.ch04.')).map((f) => f.replace('.webp', ''));
  assert.equal(files.length, 10);
  files.forEach((f) => assert.ok(used.has(f), f + ' is not used'));
});

test('level 1 and level 3 hold the bird\'s face (hurt, sad) until the win; the other two hold none', () => {
  assert.deepEqual(CH.chapter.stories.map((s) => s.holdPose), ['hurt', null, 'sad', null]);
});
