'use strict';
// Chapter 1 (src/content/story-ch01.js) against Ryder's final script, word for word. The script is written here as it stands
// ({names} not filled); a sentence of the data is a piece of a paragraph that is cut only after 。 ！ or ？.
const test = require('node:test');
const assert = require('node:assert/strict');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const CH = require('../../src/content/story-ch01.js');
const SC = require('../../src/content/story-counts.js');

const norm = (t) => t.replace(/\s+/g, '').replace(/!/g, '！');
const ST = Object.fromEntries(CH.chapter.stories.map((s) => [s.id, s]));
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));   // the data before the names are filled
const text = (l) => l.text;

// the script: for each story the paragraphs of the helper (跳跳) on the way in, in order, then what she says after a win
const SCRIPT = {
  'math.market.order': {
    entry: ['風把水果吹得到處都是，有客人在等著我的水果，我一時找不到它們，如果沒辦法拿水果給他們，他們可是會餓肚子的。',
      '{villagerName} 需要 {appleCount} 顆紅蘋果，可以請你幫我挑出 {appleCount} 顆紅蘋果嗎？',
      '請幫我看桌上的水果，幫我把{appleCount} 顆紅蘋果送進前面的籃子。找到了，就跟我一起數一數。放好了，就碰一碰畫面上的綠色勾勾吧。'],
    hints: ['慢慢看，紅紅的蘋果在這裡。', '再看看桌上的圖片，跟著紅色的蘋果找。'],
    place: ['找到一顆了！再看看，還需要幾顆？'],
    complete: ['水果準備好了，{villagerName} 可以來拿了。訂單籃裝好了，我可以把它交給{villagerName} 了。', '太棒了，謝謝你的幫忙。']
  },
  'math.market.sort': {
    entry: ['風把水果牌吹歪了，蘋果和香蕉混在一起，{villagerName} 找不到自己的水果。',
      '我有 {basketCount} 個籃子，可是每個籃子的水果圖案都看不清楚。可以請你先看籃子上的圖案，再陪我把水果送回自己的家嗎？',
      '請看這些籃子的水果圖，水果要回到相同圖案旁。蘋果請放到蘋果的圖案旁邊，香蕉請放到香蕉的圖案旁邊。先碰一顆蘋果，再碰上面的蘋果框框。分好了，就碰一碰畫面上的綠色勾勾吧。'],
    hints: ['我們一起看看籃子上的水果圖，好嗎？', '再看看籃子的圖案，慢慢想，跟著圖片。'],
    place: ['蘋果放進籃子了！香蕉也放進籃子了！'],
    complete: ['客人的水果都分好了，現在一眼就能找到。真是太感謝你了。']
  },
  'math.market.restock': {
    entry: ['風把架上的水果吹散了，原本整齊的一排蘋果空了幾個位置。',
      '客人走進店裡時，看不見完整的蘋果架，也不知道要挑哪一顆。可以請你先數一數，再陪我把 {needCount} 顆紅蘋果放回空的位置嗎？',
      '請看架上的蘋果和空位置，紅蘋果要回到空的地方。碰一顆紅蘋果，它就會跳到空的位置。每放一顆，就和我看看架子變完整了嗎？排好了，就碰一碰畫面上的綠色勾勾吧。'],
    hints: ['我們一起數架上的水果，好嗎？', '再看看哪裡是空的，紅蘋果要回到那裡。'],
    place: ['找到紅蘋果了！架上有 {currentCount} 顆了！'],
    complete: ['紅蘋果整齊排好，客人可以清楚看到每一顆。你真棒!!']
  },
  // the picnic as the screen has it now (the paragraph "目前上線的過渡畫面"): one basket
  'math.market.picnic': {
    entry: ['風把野餐桌吹得亂七八糟，朋友們坐好了，籃子卻還是空的。我們要準備五樣水果，大家才有東西一起分享。這一籃要三顆蘋果和兩根香蕉，剛好裝滿。可以請你陪我把這些水果裝進野餐籃嗎？放好了，就碰一碰畫面上的綠色勾勾吧。'],
    complete: ['謝謝你，野餐水果準備好了！野餐籃剛好裝滿了。']
  }
};
// the numbers of the script are the names: the data must say the name, not the number
const NAMES = { '五樣': '{basketTotal}樣', '三顆蘋果': '{applesInBasket}顆蘋果', '兩根香蕉': '{bananasInBasket}根香蕉' };
const withNames = (t) => Object.keys(NAMES).reduce((x, k) => x.split(k).join(NAMES[k]), t);

const lineTexts = (list) => list.map(text);
const END = /[。！？]$/;

test('the data has the four stories of the script, in order', () => {
  assert.deepEqual(CH.chapter.storyIds, Object.keys(SCRIPT));
});

test('what the helper says on the way in = the script paragraphs, word for word (cut only after 。 ！ ？)', () => {
  Object.keys(SCRIPT).forEach((id) => {
    const lines = lineTexts(RAW[id].entry), cut = lines.join('');
    assert.equal(cut, norm(SCRIPT[id].entry.map(withNames).join('')), id);
    lines.forEach((l) => { assert.match(l, END, id + ' ends at a sentence end: ' + l); assert.equal(l.slice(0, -1).replace(/！！$/, '').match(/[。！？]/g), null, id + ' one sentence: ' + l); });
  });
});

test('what the helper says after a win = the script, word for word; the sentences of a paragraph are cut only after 。 ！ ？', () => {
  Object.keys(SCRIPT).forEach((id) => {
    const lines = lineTexts(RAW[id].complete);
    assert.equal(lines.join(''), norm(SCRIPT[id].complete.join('')), id);
    lines.forEach((l) => assert.match(l, END, l));
  });
});

test('the hints (奶油) and the answers to a placement (跳跳) of the script, word for word', () => {
  ['math.market.order', 'math.market.sort', 'math.market.restock'].forEach((id) => {
    const r = RAW[id], h = r.hints;
    assert.deepEqual([h.idle.text, h.kind.text], SCRIPT[id].hints.map(norm), id);
    assert.equal(h.idle.speaker, 'butter'); assert.equal(h.kind.speaker, 'butter');
    const said = r.place.map((p) => p.lines.map(text).join('')), want = SCRIPT[id].place.map(norm);
    if (id === 'math.market.sort') assert.equal(said.join(''), want[0], id);   // two rules, one per kind, in the order of the script
    else said.forEach((t) => assert.equal(t, id === 'math.market.restock' ? want[0].replace(/\s/g, '') : want[0], id));   // the shelf has one rule for every number: the line says {currentCount}
    assert.equal(said.length, id === 'math.market.restock' ? 3 : id === 'math.market.sort' ? 2 : 1, id);
  });
  assert.deepEqual(RAW['math.market.picnic'].hints, {}, 'the picnic level has no helper line in the script of this screen (the plates version has)');
});

test('the shelf says every number between the apples that are there and the full shelf, from the data (3, 4, 5)', () => {
  const said = ST['math.market.restock'].place.map((p) => VL.textOf(p.beats[1].ids[0]));
  assert.deepEqual(said, ['架上有三顆了！', '架上有四顆了！', '架上有五顆了！']);
  const c = SC.countsOf('math.count.fruit.L3');
  assert.deepEqual(ST['math.market.restock'].place.map((p) => p.when[0].n), [c.fixedCount + 1, c.fixedCount + 2, c.shelfTotal - 1]);
});

test('the end of the chapter, word for word: 跳跳 two sentences, 栗栗 one sentence - where to go next is chosen from the save (story-next.js) - (the hand-over is the picture, no words)', () => {
  const t = CH.chapter.transitions.reward.map((b) => ({ s: b.speaker || 'rabbit', t: VL.textOf(b.ids[0]) }));
  assert.deepEqual(t, [
    { s: 'rabbit', t: '謝謝你，大家都有水果可以一起吃了。' },
    { s: 'rabbit', t: '這顆紅寶石是從智慧之樹上掉下來的，就送給你吧。' },
    { s: 'mayor', t: '紅色的寶石回到樹上了。' }
  ]);
});

test('the numbers the child hears are the numbers of the levels: every filled line says what the level data gives (and the data says the same as the script)', () => {
  assert.match(VL.textOf('npc.rabbit.m01.entry.request.01'), /需要三顆紅蘋果，可以請你幫我挑出三顆紅蘋果嗎/);
  assert.equal(VL.textOf('npc.rabbit.m02.entry.request.01'), '我有兩個籃子，可是每個籃子的水果圖案都看不清楚。');
  assert.equal(VL.textOf('npc.rabbit.m03.entry.request.02'), '可以請你先數一數，再陪我把四顆紅蘋果放回空的位置嗎？');
  assert.equal(VL.textOf('npc.rabbit.m04.entry.problem.02'), '我們要準備五樣水果，大家才有東西一起分享。');
  assert.equal(VL.textOf('npc.rabbit.m04.entry.request.01'), '這一籃要三顆蘋果和兩根香蕉，剛好裝滿。');
});

test('no number is typed into a sentence: the script\'s numbers (三 兩 四 五 六) appear only as {names} in the data', () => {
  CH.DEF.stories.forEach((s) => [].concat(s.entry, s.complete, s.hints && s.hints.idle ? [s.hints.idle, s.hints.kind] : [], ...s.place.map((p) => p.lines)).forEach((l) => {
    assert.doesNotMatch(l.text.replace(/一樣|一起|一顆|一點/g, ''), /[兩二三四五六七八九十]+(?=[顆根個樣位份籃隻張盤])/, l.id + ' has a typed number: ' + l.text);
  }));
});

test('every sentence is its own voice line with a pending (not recorded) voice, ids unique within a story', () => {
  const ids = S.voiceIds(CH.chapter);
  ids.forEach((id) => { assert.equal(VL.has(id), true, id); assert.equal(VL.audioFile(id), null, id); });
});

test('{villagerName}: Ryder has not chosen the names yet - this test is RED until the table in story-ch01.js holds real names (it keeps a placeholder from going live)', () => {
  Object.keys(CH.VILLAGERS).forEach((id) => assert.ok(!CH.VILLAGERS[id].includes(CH.PENDING), id + ' still has the placeholder name'));
});

test('villager names: every story whose script says {villagerName} has one in the table', () => {
  CH.DEF.stories.forEach((s) => {
    const uses = [].concat(s.entry, s.complete).some((l) => l.text.includes('{villagerName}'));
    assert.equal(uses, Object.prototype.hasOwnProperty.call(CH.VILLAGERS, s.id), s.id);
  });
});

test('the guests are named in full, animal and name: story 1 松鼠果果, story 2 刺蝟球球; no sentence of the chapter says 待定', () => {
  assert.deepEqual(CH.VILLAGERS, { 'math.market.order': '松鼠果果', 'math.market.sort': '刺蝟球球' });
  assert.equal(VL.textOf('npc.rabbit.m01.entry.request.01'), '松鼠果果需要三顆紅蘋果，可以請你幫我挑出三顆紅蘋果嗎？');
  assert.equal(VL.textOf('npc.rabbit.m01.complete.01'), '水果準備好了，松鼠果果可以來拿了。');
  assert.equal(VL.textOf('npc.rabbit.m01.complete.02'), '訂單籃裝好了，我可以把它交給松鼠果果了。');
  assert.equal(VL.textOf('npc.rabbit.m02.entry.problem.01'), '風把水果牌吹歪了，蘋果和香蕉混在一起，刺蝟球球找不到自己的水果。');
  S.voiceIds(CH.chapter).forEach((id) => assert.doesNotMatch(VL.textOf(id), /待定/, id));
  assert.ok(!JSON.stringify(CH.LINES).includes('待定'));
});
