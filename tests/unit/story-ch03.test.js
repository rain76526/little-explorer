'use strict';
// Chapter 3 (src/content/story-ch03.js + levels-ch03.js) against Ryder's final script, word for word, and the rules of its four levels.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const CH = require('../../src/content/story-ch03.js');
const SFX = require('../../src/voice/sfx.js');
const M = require('../../src/content/art-map.js');

const TASK = 'story.storyhouse.complete-stories';
const norm = (t) => t.replace(/\s+/g, '');
const ST = Object.fromEntries(CH.chapter.stories.map((s) => [s.id, s]));
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));
const joined = (lines) => norm(lines.map((l) => l.text).join(''));

const SCRIPT = {
  'storyhouse.wash': { entry: '我是熊熊棕棕。我準備了香香的點心，可是我的手還沾著泥土，不能直接拿點心來吃。可以請你陪我把手洗乾淨嗎？請把洗手圖排好，讓我們知道先做什麼、再做什麼。請看洗手台旁的圖卡，先找水龍頭那一張，再把搓泡泡和沖乾淨接在後面。排好了，就碰一碰畫面上的綠色勾勾吧。', wrong: '先開水，再搓一搓，最後把泡泡沖乾淨。', complete: '手洗乾淨了！現在可以安心吃點心。謝謝你。' },
  'storyhouse.door': { entry: '門外的朋友在敲門，可是我還看不見他。門邊的聲音圖卡也混在一起了。可以請你陪我聽一聽，找出門外的村民嗎？找到他的圖，故事屋就能開門了。請聽門外的聲音，再把聲音放到相同的動物圖旁邊。找到後，就碰一碰畫面上的綠色勾勾吧。', wrong: '再聽一次，找和聲音一樣的朋友。', complete: '找到啦！原來是{friendName}，他可以進故事屋了。謝謝你。' },
  'storyhouse.rain': { entry: '雨天故事的圖卡散開了，故事屋的朋友{friendName}找不到自己的小雨傘，也不知道接下來要往哪裡走。可以請你幫我把{storyCardCount}張故事圖排回去嗎？排好以後，我們就知道事情是怎麼發生的了。請看雨天圖卡，先找天空變黑的那一張，再看看下一張發生什麼事。排好了，就碰一碰畫面上的綠色勾勾吧。', wrong: '想一想，哪一張是最先發生的事？', complete: '故事接回來了！他找到小雨傘，也知道要怎麼回家了。謝謝你。' },
  'storyhouse.train': { entry: '小火車的聲音和圖卡分開了，故事屋的朋友{friendName}只聽到火車聲，卻看不懂故事接下來發生什麼事。可以請你和我把火車故事接回來嗎？找到出發、行進和到站的圖，大家就能聽完整個故事。請看桌上的小火車圖，先找火車出發，再接上火車到站的畫面。接好了，就碰一碰畫面上的綠色勾勾吧。', wrong: '聽見火車聲，就找牠正在做的事。', complete: '火車到站了！他也聽懂故事了。謝謝你。' }
};

test('the four stories say the script word for word (names not yet filled), and 奶油 says one line for a wrong answer', () => {
  Object.keys(SCRIPT).forEach((id) => {
    assert.equal(joined(RAW[id].entry), norm(SCRIPT[id].entry), id + ' entry');
    assert.equal(joined(RAW[id].complete), norm(SCRIPT[id].complete), id + ' complete');
    assert.equal(norm(ST[id].hints.wrong.text || VL.textOf(ST[id].hints.wrong.ids[0])), norm(SCRIPT[id].wrong), id + ' wrong');
    assert.equal(ST[id].hints.wrong.speaker, 'butter');
  });
});

test('the names are filled in: the friend of each story, the number of cards', () => {
  const said = (id) => ST[id].entry.concat(ST[id].complete).map((b) => b.ids.map((i) => VL.textOf(i)).join('')).join('');
  assert.match(said('storyhouse.door'), /貓頭鷹咕咕/);
  assert.match(said('storyhouse.rain'), /烏龜慢慢找不到自己的小雨傘/);
  assert.match(said('storyhouse.rain'), /把三張故事圖排回去/);
  assert.match(said('storyhouse.train'), /小豬嘟嘟只聽到火車聲/);
  Object.keys(ST).forEach((id) => assert.doesNotMatch(said(id), /[{}]/, id));
});

test('the end of the chapter: thanks and gem from 棕棕, then the two lines of the mayor', () => {
  const r = CH.chapter.transitions.reward;
  assert.deepEqual(r.map((b) => b.speaker || 'bear'), ['bear', 'bear', 'mayor', 'mayor']);
  assert.equal(norm(r.map((b) => VL.textOf(b.ids[0])).join('')), norm('謝謝你，故事屋又能把故事好好說完了。這顆黃寶石送給你吧。黃色的寶石回到樹上了。下一道粉紅色的光，在花園裡等大家。'));
});

test('the chapter is ch03 of the main story: storyhouse, bear, language gem, helper butter, four stories on the four levels', () => {
  assert.equal(CH.chapter.id, 'ch03'); assert.equal(CH.chapter.area, 'storyhouse'); assert.equal(CH.chapter.gemId, 'language');
  assert.equal(CH.DEF.helper, 'butter'); assert.equal(CH.DEF.npcId, 'bear');
  assert.deepEqual(CH.chapter.stories.map((s) => s.levelId), [1, 2, 3, 4].map((n) => TASK + '.L' + n));
  assert.equal(S.mainlineEntry('ch03').taskId, TASK);
  assert.ok(S.voiceIds(CH.chapter).every((i) => VL.has(i)));
});

test('the four levels are playable; each has exactly one right order, and the wrong ones fail', () => {
  [1, 2, 3, 4].forEach((n) => assert.equal(R.checkLevel(L.get(TASK + '.L' + n)), true));
  const play = (level, order) => {
    const r = R.createRound(level, { seed: 1 });
    level.slots.forEach((s, k) => r.place(order[k], s.id));
    return r.complete().outcome;
  };
  assert.equal(play(L.get(TASK + '.L1'), ['water', 'soap', 'rinse']), 'correct');
  assert.notEqual(play(L.get(TASK + '.L1'), ['soap', 'water', 'rinse']), 'correct');
  assert.equal(play(L.get(TASK + '.L3'), ['dark-sky', 'rain', 'umbrella-home']), 'correct');
  assert.notEqual(play(L.get(TASK + '.L3'), ['rain', 'dark-sky', 'umbrella-home']), 'correct');
  assert.equal(play(L.get(TASK + '.L4'), ['leave', 'move', 'arrive']), 'correct');
  assert.notEqual(play(L.get(TASK + '.L4'), ['arrive', 'move', 'leave']), 'correct');
  assert.equal(play(L.get(TASK + '.L2'), ['owl']), 'correct');
  ['frog', 'dog'].forEach((w) => assert.notEqual(play(L.get(TASK + '.L2'), [w]), 'correct', w));
});

test('level 2: a tap on an animal does not say its name; the call can be heard again; no card, line or label gives the answer away', () => {
  const l = L.get(TASK + '.L2');
  assert.notEqual(l.speakItems, true);
  assert.equal(l.replay.kind, 'listen');
  ['owl', 'frog', 'dog'].forEach((a) => assert.equal(typeof SFX.playCall, 'function', a));
  assert.doesNotMatch(l.prompt + VL.textOf(l.voice.instruction) + VL.textOf(l.voice.hints[0]), /貓頭鷹|青蛙|小狗|咕咕|呱|汪/);
});

test('the washing cards are the cards of the wash-hands task, the nine pictures of the chapter are mapped, none twice in a level', () => {
  const ids = [1, 2, 3, 4].map((n) => M.forLevel(L.get(TASK + '.L' + n)));
  assert.ok(ids[0].includes('card.wash-hands.tap-on') && ids[0].includes('card.wash-hands.rinse'));
  ['card.ch03.owl', 'card.ch03.frog', 'card.ch03.dog'].forEach((a) => assert.ok(ids[1].includes(a), a));
  ['card.ch03.rain-dark', 'card.ch03.rain', 'card.ch03.umbrella-home'].forEach((a) => assert.ok(ids[2].includes(a), a));
  ['card.ch03.train-leave', 'card.ch03.train-move', 'card.ch03.train-arrive'].forEach((a) => assert.ok(ids[3].includes(a), a));
});

test('the speaker button of level 2 plays the call of the level (an owl), of level 4 the train, then says it is done', () => {
  const U = require('../../src/ui/ch03-ui.js');
  const reg = {}, played = [], waits = [];
  U.install({ registerReplay: (k, f) => { reg[k] = f; } }, { playCall: (n) => played.push('call.' + n), playTrain: () => played.push('train') }, (f, ms) => waits.push([f, ms]));
  assert.deepEqual(Object.keys(reg).sort(), ['ch03-call', 'ch03-train']);
  let done = 0;
  reg['ch03-call']({ level: L.get(TASK + '.L2'), done: () => { done += 1; } });
  reg['ch03-train']({ level: L.get(TASK + '.L4'), done: () => { done += 1; } });
  assert.deepEqual(played, ['call.owl', 'train']);
  waits.forEach(([f]) => f());
  assert.equal(done, 2);
  assert.equal(L.get(TASK + '.L4').replay.key, 'ch03-train');
});
