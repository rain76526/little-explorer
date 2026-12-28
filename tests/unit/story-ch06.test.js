'use strict';
// Chapter 6 (src/content/story-ch06.js + levels-ch06.js) against Ryder's final script, word for word, and the rules of its four levels.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const CH = require('../../src/content/story-ch06.js');
const M = require('../../src/content/art-map.js');
const SC = require('../../src/content/scenes.js');

const TASK = 'home.make-together';
const norm = (t) => t.replace(/\s+/g, '');
const ST = Object.fromEntries(CH.chapter.stories.map((s) => [s.id, s]));
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));
const joined = (lines) => norm(lines.map((l) => l.text).join(''));

const SCRIPT = {
  'home.door': { entry: '這是你和我的家。回到家門口，我才發現門上的顏色和圖案都不見了，我都快認不出我們的家了。可以請你陪我替家門找回喜歡的樣子嗎？選一個顏色，再配一個圖案，家門就會變得亮亮的。請看看這些顏色和圖案，把你喜歡的兩張放到家門上。選好了，就碰一碰畫面上的綠色勾勾吧。', complete: '家門變成{doorColor}了！現在一看就知道這是我們的家。真是感謝你。', wrong: null },
  'home.windchime': { entry: '家門的風鈴被風吹散了，圓形、三角形和線條都跑到地上，門口聽不到熟悉的聲音。可以請你陪我把風鈴組回來嗎？把零件放回對的地方，風一吹，家門就會唱歌了。請看風鈴上的形狀，把{shapeCount}個零件放回相同形狀的地方。放好了，就碰一碰畫面上的綠色勾勾吧。', complete: '風鈴組好了！叮叮的聲音回來了。真是感謝你。', wrong: '先看看輪廓，再找一樣的形狀放進去。' },
  'home.rhythm': { entry: '風鈴回來了，可是門口還少一段歡迎大家回家的聲音。我想用小鼓、小鈴和拍手，做一段彩虹節奏。可以請你聽聽看，再陪我把這段聲音做出來嗎？聽清楚，就知道下一個聲音是誰。請聽這段節奏，再把小鼓、小鈴和拍手圖卡排成一樣的聲音。排好了，就碰一碰畫面上的綠色勾勾吧。', complete: '彩虹節奏做好了！家門聽起來好熱鬧。真是感謝你。', wrong: '先聽一遍，再跟著聲音慢慢做。' },
  'home.safe-room': { entry: '家具被風吹到一起，桌子擋在門口，椅子也擋住走路的地方。我想讓家裡好看，也讓大家走得安全。可以請你陪我把家具放回適合的地方，再選一件你喜歡的裝飾嗎？請看門口和走道，把家具放到不會擋路的地方；最後找一件裝飾，放在你喜歡的位置。放好了，就碰一碰畫面上的綠色勾勾吧。', complete: '家裡整理好了，門口好看，走路也安全。每個角落都有我們的想法。真是感謝你。', wrong: '先留出走路的地方，再把家具和裝飾放好。' }
};

test('the four stories say the script word for word (names not yet filled), and 奶油 says one line for a wrong answer (none in level 1)', () => {
  Object.keys(SCRIPT).forEach((id) => {
    assert.equal(joined(RAW[id].entry), norm(SCRIPT[id].entry), id + ' entry');
    assert.equal(norm(RAW[id].complete.map((l) => l.text).join('')), norm(SCRIPT[id].complete), id + ' complete');
    if (SCRIPT[id].wrong) { assert.equal(norm(RAW[id].hints.wrong.text), norm(SCRIPT[id].wrong), id + ' wrong'); assert.equal(ST[id].hints.wrong.speaker, 'butter'); }
    else assert.equal(ST[id].hints.wrong, null);
  });
});

test('the door colour: three versions of the end of level 1, only the first sentence differs, the others are one recording', () => {
  const by = ST['home.door'].completeBy;
  assert.deepEqual(Object.keys(by).sort(), ['door-blue', 'door-red', 'door-yellow']);
  const say = (k) => by[k].map((b) => b.ids.map((i) => VL.textOf(i)).join('')).join('');
  assert.equal(say('door-red'), '家門變成紅色了！現在一看就知道這是我們的家。真是感謝你。');
  assert.equal(say('door-blue'), '家門變成藍色了！現在一看就知道這是我們的家。真是感謝你。');
  assert.equal(say('door-yellow'), '家門變成黃色了！現在一看就知道這是我們的家。真是感謝你。');
  assert.equal(new Set(Object.values(by).map((l) => l[1].ids[0])).size, 1); assert.equal(new Set(Object.values(by).map((l) => l[2].ids[0])).size, 1);
  assert.deepEqual(ST['home.door'].complete, by['door-red'], 'the fallback is the red one');
  assert.ok(S.voiceIds(CH.chapter).every((i) => VL.has(i)));
  assert.equal(L.get(TASK + '.L1').result.slot, 'color');
});

test('the shapes: the chime says 五 parts, the count of its parts', () => {
  const said = ST['home.windchime'].entry.map((b) => b.ids.map((i) => VL.textOf(i)).join('')).join('');
  assert.match(said, /把五個零件放回相同形狀的地方/);
  assert.equal(L.get(TASK + '.L2').items.length, 5);
  Object.keys(ST).forEach((id) => assert.doesNotMatch(ST[id].entry.concat(ST[id].complete).map((b) => b.ids.map((i) => VL.textOf(i)).join('')).join(''), /[{}]/, id));
});

test('the end of the chapter: thanks and gem from 奶油, then the mayor gem line (where to go next is chosen from the save: story-next.js)', () => {
  const r = CH.chapter.transitions.reward;
  assert.deepEqual(r.map((b) => b.speaker || 'butter'), ['butter', 'butter', 'mayor']);
  assert.equal(norm(r.map((b) => VL.textOf(b.ids[0])).join('')), norm('謝謝你，家門、風鈴和屋裡的家具都變成我們喜歡的樣子了。這顆紫寶石送給你吧。紫色的寶石回到樹上了。'));
});

test('the chapter is ch06 of the main story: my home, 奶油, creative gem; level 1-3 at the door, level 4 inside', () => {
  assert.equal(CH.chapter.id, 'ch06'); assert.equal(CH.chapter.area, 'home'); assert.equal(CH.chapter.gemId, 'creative'); assert.equal(CH.DEF.helper, 'butter'); assert.equal(CH.DEF.npcId, 'butter');
  assert.deepEqual(CH.chapter.stories.map((s) => s.levelId), [1, 2, 3, 4].map((n) => TASK + '.L' + n));
  assert.deepEqual(CH.chapter.stories.map((s) => s.sceneArea), ['homedoor', 'homedoor', 'homedoor', 'homeroom']);
  assert.equal(S.mainlineEntry('ch06').taskId, TASK);
  if (SC.get('homedoor')) { assert.equal(SC.get('homedoor').bg.land, 'scene.home-door.land'); assert.equal(SC.get('homedoor').npc.id, 'butter'); assert.ok(SC.get('homeroom')); }   // the scenes are registered by the wiring (scenes.js)
});

const play = (level, order) => { const r = R.createRound(level, { seed: 1 }); level.slots.forEach((s, k) => { if (order[k]) r.place(order[k], s.id); }); return r.complete().outcome; };

test('level 1: every colour with every pattern is right; a colour only goes in the colour place and a pattern in the pattern place', () => {
  const l = L.get(TASK + '.L1');
  L.get(TASK + '.L1').items.filter((i) => i.group === 'color').forEach((c) => l.items.filter((i) => i.group === 'pattern').forEach((p) => assert.equal(play(l, [c.id, p.id]), 'correct', c.id + ' ' + p.id)));
  const r = R.createRound(l, { seed: 2 });
  assert.deepEqual(r.targetsFor('door-red'), ['color']); assert.deepEqual(r.targetsFor('pattern-star'), ['pattern']);
  assert.notEqual(play(l, ['door-red']), 'correct', 'a pattern is needed too');
  assert.equal(l.slots.length, 2); assert.equal(l.items.length, 6);
});
test('level 2: the two circles and the two triangles swap; a circle in a triangle shadow is wrong', () => {
  const l = L.get(TASK + '.L2'), ids = l.slots.map((s) => s.id);
  assert.deepEqual(ids, ['circle-a', 'triangle-a', 'line-a', 'circle-b', 'triangle-b']);
  assert.equal(play(l, ['circle-1', 'triangle-1', 'line-1', 'circle-2', 'triangle-2']), 'correct');
  assert.equal(play(l, ['circle-2', 'triangle-2', 'line-1', 'circle-1', 'triangle-1']), 'correct', 'same shapes swap');
  assert.notEqual(play(l, ['triangle-1', 'circle-1', 'line-1', 'circle-2', 'triangle-2']), 'correct');
  assert.notEqual(play(l, ['circle-1', 'triangle-1', 'circle-2', 'line-1', 'triangle-2']), 'correct');
});
test('level 3: drum, bell, clap, bell; the cards of a kind swap; any other order is wrong; the rhythm is heard by itself first and after a wrong answer', () => {
  const l = L.get(TASK + '.L3');
  assert.equal(l.slots.length, 4); assert.equal(l.items.length, 6);
  assert.equal(play(l, ['drum-1', 'bell-1', 'clap-1', 'bell-2']), 'correct');
  assert.equal(play(l, ['drum-2', 'bell-2', 'clap-2', 'bell-1']), 'correct');
  [['bell-1', 'drum-1', 'clap-1', 'bell-2'], ['drum-1', 'bell-1', 'bell-2', 'clap-1'], ['clap-1', 'bell-1', 'drum-1', 'bell-2'], ['drum-1', 'drum-2', 'clap-1', 'bell-1']].forEach((o) => assert.notEqual(play(l, o), 'correct', o.join()));
  assert.deepEqual(l.replay.pattern, ['drum', 'bell', 'clap', 'bell']); assert.equal(l.replay.kind, 'listen'); assert.ok(l.replay.auto && l.replay.afterWrong);
});
test('level 4: table and chair in the room and at least one decoration; anything on the mat or the path is wrong', () => {
  const l = L.get(TASK + '.L4'), inRoom = (...ids) => { const r = R.createRound(l, { seed: 1 }); ids.forEach((id) => r.place(id, 'room')); return r.complete().outcome; };
  assert.equal(inRoom('table', 'chair', 'decor-1'), 'correct'); assert.equal(inRoom('table', 'chair', 'decor-2'), 'correct'); assert.equal(inRoom('table', 'chair', 'decor-1', 'decor-2'), 'correct');
  assert.notEqual(inRoom('table', 'chair'), 'correct', 'no decoration');
  assert.notEqual(inRoom('table', 'decor-1'), 'correct', 'no chair');
  const r1 = R.createRound(l, { seed: 1 }); r1.place('table', 'doorway'); r1.place('chair', 'room'); r1.place('decor-1', 'room'); assert.notEqual(r1.complete().outcome, 'correct', 'table on the mat');
  const r2 = R.createRound(l, { seed: 1 }); r2.place('table', 'room'); r2.place('chair', 'walkway'); r2.place('decor-1', 'room'); assert.notEqual(r2.complete().outcome, 'correct', 'chair on the path');
  const r3 = R.createRound(l, { seed: 1 }); r3.place('table', 'room'); r3.place('chair', 'room'); r3.place('decor-1', 'room'); r3.place('decor-2', 'walkway'); assert.notEqual(r3.complete().outcome, 'correct', 'decoration on the path');
});

test('the pictures: every card has its own picture; the shadows of the chime shapes are the shapes; the door, mat and path have their pictures', () => {
  [1, 2, 3, 4].forEach((n) => {
    const l = L.get(TASK + '.L' + n);
    l.items.forEach((it) => assert.ok(M.artFor(l.levelId, 'item', it), l.levelId + ' ' + it.id));
    l.slots.forEach((s) => assert.ok(M.artFor(l.levelId, 'slot', s), l.levelId + ' ' + s.id));
  });
  const l2 = L.get(TASK + '.L2');
  assert.equal(M.artFor(l2.levelId, 'slot', l2.slots[0]), 'card.ch06.windchime-circle'); assert.equal(M.artFor(l2.levelId, 'slot', l2.slots[4]), 'card.ch06.windchime-triangle');
  assert.equal(M.artFor(l2.levelId, 'item', l2.items[3]), M.artFor(l2.levelId, 'item', l2.items[0]), 'two circles, one picture');
  const l3 = L.get(TASK + '.L3'); assert.equal(M.artFor(l3.levelId, 'item', l3.items[0]), 'card.rhythm.drum');
  assert.equal(M.artFor(l3.levelId, 'slot', l3.slots[2]), 'card.wash-hands.num-3', 'the four places are the numbers 1 to 4');
  assert.equal(M.artFor(TASK + '.L1', 'slot', { id: 'color' }), 'card.ch06.door-plain');
  assert.equal(M.artFor(TASK + '.L4', 'slot', { id: 'doorway' }), 'card.ch06.zone-door'); assert.equal(M.artFor(TASK + '.L4', 'slot', { id: 'walkway' }), 'card.ch06.zone-walk');
});
