'use strict';
// Chapter 2 (src/content/story-ch02.js, levels-ch02.js) against Ryder's final script, word for word, and the four levels played through the engine.
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const L = require('../../src/content/levels.js');
const R = require('../../src/game/round.js');
const AM = require('../../src/content/art-map.js');
const MAN = require('../../src/content/story-ch02.js');
require('../../src/content/voice-lines-ch02.js');
const CH = MAN;
const ART = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../assets/art/manifest.js'), 'utf8');

const norm = (t) => t.replace(/\s+/g, '');
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));
const ST = Object.fromEntries(CH.chapter.stories.map((s) => [s.id, s]));
const P = 'story.forest.return-home.';
const WITH = (id) => { const v = ST[id].vars; return (t) => t.replace(/\{(\w+)\}/g, (m, k) => v[k]); };

// the script: for each story, the fox's paragraphs on the way in, then what she says after a win, and the helper's line for a wrong answer
const SCRIPT = {
  'forest.train': {
    entry: ['我是狐狸橘尾。{friendName} 和朋友們還坐在小火車上，可是回家的路斷掉了。',
      '軌道上的圖紋缺了一塊，火車不知道下一站往哪裡走。可以請你幫我找下一個圖紋，讓大家回家嗎？',
      '請看火車前面的圖紋。你看，小火車前面的圓圈，顏色是輪流排的。想一想，下一個會是什麼顏色？圖紋接好了，就碰一碰綠色勾勾吧。'],
    wrong: '慢慢看喔，紅色、藍色要輪流。那下一張，要換什麼顏色呀？',
    complete: '接好了！火車找到回家的路了，村民們可以出發了。謝謝你。'
  },
  'forest.bridge': {
    entry: ['{friendName} 走到橋邊，卻過不了河。橋中間有 {bridgeGapCount} 個洞，回家的藍色小路就在另一邊。',
      '可以請你幫我把橋洞補好嗎？橋接起來，大家就能走回自己的家了。',
      '橋上破了 {bridgeGapCount} 個洞。看看洞旁邊的顏色，想一想，洞裡原本是什麼顏色？橋洞補好了，就碰一碰綠色勾勾吧。'],
    wrong: '你先看看洞的兩邊嘛。哪一張卡，兩邊都接得起來呀？',
    complete: '橋接起來了！梅花鹿亮亮可以走回家了。謝謝你。'
  },
  'forest.entrance': {
    entry: ['{friendName} 找不到回家的地圖。地圖被這些圖卡蓋住了。',
      '可以請你幫我把圖卡分一分嗎？',
      '你看，三個籃子上的圖案不一樣。想一想，每張圖卡是哪一個籃子的？圖卡分好了，就碰一碰綠色勾勾吧。'],
    wrong: '看清楚圖案喔。它要回到哪一家的籃子呀？',
    complete: '我發現地圖了！青蛙呱呱找到回家的路了。謝謝你。'
  },
  'forest.fireflies': {
    entry: ['天黑了，{fireflyCount} 隻螢火蟲找不到回家的路，只能停在路口等著。',
      '箭頭會一個一個亮起來，你要記住它們指哪一邊唷。可以請你幫我記住螢火蟲要走的路，再帶牠回家嗎？',
      '記住了嗎？讓每隻螢火蟲都走到對的路上吧。螢火蟲回家了，就碰一碰綠色勾勾吧。'],
    wrong: '你看，箭頭指著哪個方向呀？我們陪螢火蟲一起走嘛。',
    complete: '螢火蟲回家了，森林小路也亮起來了。謝謝你。'
  }
};
const END = /[。！？]$/;

test('chapter 2 is the chapter of the forest place, helped by 奶油, with the cognition (blue) gem and the four levels of its task', () => {
  assert.deepEqual(CH.chapter.storyIds, Object.keys(SCRIPT));
  assert.equal(CH.chapter.area, 'logic'); assert.equal(CH.chapter.gemId, 'cognition'); assert.equal(CH.chapter.helper, 'butter'); assert.equal(CH.chapter.npcId, 'fox');
  assert.deepEqual(CH.chapter.levelIds, [1, 2, 3, 4].map((n) => P + 'L' + n));
  assert.equal(S.chapter('ch02'), CH.chapter);
});

test('what the fox says on the way in = the script paragraphs, word for word, cut only after 。 ！ ？', () => {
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
    assert.equal(s.hints.idle, null); assert.equal(s.hints.kind, null);
  });
});

test('the end of the chapter, word for word: the fox two sentences, 栗栗 one sentence (where to go next is chosen from the save: story-next.js)', () => {
  const t = CH.chapter.transitions.reward.map((b) => ({ s: b.speaker || 'fox', t: VL.textOf(b.ids[0]) }));
  assert.deepEqual(t, [
    { s: 'fox', t: '謝謝你，村民們都找到回家的路了。' },
    { s: 'fox', t: '這顆藍寶石送給你吧。' },
    { s: 'mayor', t: '藍色的寶石回到樹上了。' }
  ]);
});

test('names and numbers come from the tables and the levels, never typed in a sentence; no placeholder name is live', () => {
  Object.values(CH.FRIENDS).forEach((n) => assert.notEqual(n, CH.PENDING));
  assert.deepEqual(CH.FRIENDS, { 'forest.train': '浣熊啵啵', 'forest.bridge': '梅花鹿亮亮', 'forest.entrance': '青蛙呱呱' });
  assert.equal(VL.textOf('npc.fox.m02.entry.problem.02'), '橋中間有兩個洞，回家的藍色小路就在另一邊。');
  assert.equal(VL.textOf('npc.fox.m04.entry.problem.01'), '天黑了，三隻螢火蟲找不到回家的路，只能停在路口等著。');
  assert.equal(L.get(P + 'L2').slots.length, 2); assert.equal(L.get(P + 'L4').slots.length, 3);
  Object.values(RAW).forEach((s) => s.entry.concat(s.complete).forEach((l) => assert.doesNotMatch(l.text, /[兩三]個洞|[三]隻/, 'a number is typed: ' + l.text)));
});

test('no sentence of the chapter takes anything away (少 扣 失去 沒拿到 失敗)', () => {
  S.voiceIds(CH.chapter).forEach((id) => assert.doesNotMatch(VL.textOf(id), /少|扣|失去|沒拿到|失敗/, id));
});

test('every sentence is its own voice line that exists, ids unique', () => {
  const ids = S.voiceIds(CH.chapter);
  CH.chapter.stories.forEach((s) => { const own = [].concat(s.entry, s.complete).flatMap((b) => b.ids); assert.equal(new Set(own).size, own.length, s.id); });
  ids.forEach((id) => { assert.equal(VL.has(id), true, id); assert.match(id, /^npc\.fox\./); });
});

// ---- the levels, played through the engine ----
const lvl = (n) => L.get(P + 'L' + n);
function play(level, put) {   // put: [[itemId, slotId]...] then the check
  const r = R.createRound(level, 7);
  put.forEach(([i, s]) => r.place(i, s));
  return r.complete();
}
test('every level has an answer a child can reach with the cards it is given', () => {
  assert.equal(play(lvl(1), [['gem-red', 'gap']]).outcome, 'correct');
  assert.equal(play(lvl(2), [['gem-red', 'gap1'], ['gem-blue', 'gap2']]).outcome, 'correct');
  assert.equal(play(lvl(3), [['animal-1', 'basket-animal'], ['animal-2', 'basket-animal'], ['food-1', 'basket-food'], ['food-2', 'basket-food'], ['tool-1', 'basket-tool'], ['tool-2', 'basket-tool']]).outcome, 'correct');
  assert.equal(play(lvl(3), [['animal-2', 'basket-animal'], ['animal-1', 'basket-animal'], ['food-2', 'basket-food'], ['food-1', 'basket-food'], ['tool-2', 'basket-tool'], ['tool-1', 'basket-tool']]).outcome, 'correct');
  assert.equal(play(lvl(4), [['arrow-up', 'gap1'], ['arrow-right', 'gap2'], ['arrow-left', 'gap3']]).outcome, 'correct');
});

test('every wrong answer says the story\'s helper line (奶油) and nothing else: wrong cards, a card in the wrong basket, too few in a basket, the arrows in another order', () => {
  const wrongs = [
    [1, [['gem-blue', 'gap']]], [1, [['gem-yellow', 'gap']]], [2, [['gem-blue', 'gap1'], ['gem-red', 'gap2']]], [2, [['gem-red', 'gap1'], ['gem-green', 'gap2']]],
    [3, [['animal-1', 'basket-food']]], [3, [['animal-1', 'basket-animal']]], [3, [['animal-1', 'basket-animal'], ['animal-2', 'basket-animal'], ['food-1', 'basket-tool']]],
    [4, [['arrow-up', 'gap1'], ['arrow-left', 'gap2'], ['arrow-right', 'gap3']]], [4, [['arrow-down', 'gap1'], ['arrow-right', 'gap2'], ['arrow-left', 'gap3']]]
  ];
  wrongs.forEach(([n, put]) => {
    const r = play(lvl(n), put), id = 'npc.fox.m0' + n + '.hint.wrong';
    assert.equal(r.outcome, 'wrong', n + ' ' + JSON.stringify(put));
    assert.deepEqual(r.speak, [id], n);
    assert.equal(VL.has(id), true);
  });
});

test('the same wrong arrangement is not counted twice, the third different one ends the round', () => {
  const r = R.createRound(lvl(1), 3);
  r.place('gem-blue', 'gap'); const a = r.complete(); const b = r.complete();
  assert.equal(a.wrongCount, 1); assert.equal(b.wrongCount, 1); assert.equal(b.newWrong, false);
  r.place('gem-yellow', 'gap'); assert.equal(r.complete().wrongCount, 2);
  r.place('gem-green', 'gap'); const c = r.complete();
  assert.equal(c.outcome, 'failed'); assert.deepEqual(c.speak, ['common.fail']);
  assert.equal(VL.textOf('common.fail'), '沒關係，我們再試一次。');
});

test('level 3: six cards, three baskets of two; no basket takes a third card; the done button needs something placed', () => {
  const l = lvl(3);
  assert.deepEqual(l.items.map((i) => i.id), ['animal-1', 'animal-2', 'food-1', 'food-2', 'tool-1', 'tool-2']);
  assert.deepEqual(l.slots.map((s) => [s.id, s.capacity]), [['basket-animal', 2], ['basket-food', 2], ['basket-tool', 2]]);
  const r = R.createRound(l, 5);
  assert.equal(r.view().canComplete, false);
  r.place('animal-1', 'basket-animal'); r.place('animal-2', 'basket-animal'); const third = r.place('food-1', 'basket-animal');
  assert.notEqual(third.action, 'placed');
  assert.equal(r.view().slots.find((s) => s.id === 'basket-animal').items.length, 2);
});

test('level 4: the three lights shown are the answer (up, right, left), the fourth card (down) is never right', () => {
  const l = lvl(4);
  assert.deepEqual(l.memoryPreview.steps.map((s) => s.kind), l.answer[0].expect);
  assert.deepEqual(l.memoryPreview.steps.map((s) => s.slot), l.answer[0].slots);
  assert.deepEqual(l.items.map((i) => i.kind).sort(), ['down', 'left', 'right', 'up']);
  assert.deepEqual(l.replay, { key: 'ch02.lights', kind: 'look', auto: true, afterWrong: true });
  l.items.forEach((i) => assert.equal(VL.has(i.voice), true, i.id));
});

test('levels 1 and 2 are the red-blue pattern the script says (red, blue, red, blue, ? / two holes between red-blue and red-blue)', () => {
  assert.deepEqual(lvl(1).sequence.map((c) => c.slot || c.label), ['紅色', '藍色', '紅色', '藍色', 'gap']);
  assert.deepEqual(lvl(2).sequence.map((c) => c.slot || c.label), ['紅色', '藍色', 'gap1', 'gap2', '紅色', '藍色']);
});

test('the voice of each level is the story\'s own: instruction = its point sentences and the finish, hint = the helper line', () => {
  [1, 2, 3, 4].forEach((n) => {
    const v = lvl(n).voice, s = CH.chapter.stories[n - 1];
    assert.deepEqual(v.instruction, s.entry.filter((b) => b.role === 'point' || b.role === 'finish').flatMap((b) => b.ids), n);
    assert.deepEqual(v.hints, s.hints.wrong.ids, n);
  });
});

test('every picture the forest levels draw exists in the manifest; every card, basket and firefly has one', () => {
  AM.allIds().filter((id) => id.startsWith('card.ch02.')).forEach((id) => assert.ok(ART.includes('"' + id + '"'), id));
  [1, 2, 3, 4].forEach((n) => {
    const l = lvl(n);
    AM.forLevel(l).forEach((id) => assert.ok(ART.includes('"' + id + '"'), n + ' ' + id));
    l.items.forEach((i) => assert.ok(AM.artFor(l.levelId, 'item', i), n + ' item ' + i.id));
  });
  lvl(3).slots.forEach((s) => assert.match(AM.artFor(P + 'L3', 'slot', s), /^card\.ch02\.basket-/));
  lvl(4).slots.forEach((s) => assert.equal(AM.artFor(P + 'L4', 'slot', s), 'card.ch02.firefly'));
  assert.equal(AM.artFor(P + 'L1', 'glyph', '🚂'), 'card.ch02.train');
  assert.equal(AM.artFor(P + 'L2', 'glyph', '橋'), 'card.ch02.bridge');
});

test('the 14 pictures of chapter 2 are all used somewhere: nothing is left over, nothing is missing', () => {
  const used = new Set(AM.allIds().filter((id) => id.startsWith('card.ch02.')));
  CH.chapter.stories.forEach((s) => used.add(s.thumb));
  const files = require('node:fs').readdirSync(require('node:path').join(__dirname, '../../assets/art/cards')).filter((f) => f.startsWith('card.ch02.')).map((f) => f.replace('.webp', ''));
  assert.equal(files.length, 14);
  files.forEach((f) => assert.ok(used.has(f), f + ' is not used'));
});
