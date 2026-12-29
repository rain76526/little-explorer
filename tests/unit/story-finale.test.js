'use strict';
// The finale (src/content/story-finale.js + levels-finale.js) against Ryder's final script, word for word, the rules of its four levels, and the ending.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const CH = require('../../src/content/story-finale.js');
const LF = require('../../src/content/levels-finale.js');
const M = require('../../src/content/art-map.js');
const SC = require('../../src/content/scenes.js');
const ch1 = require('../../src/content/story-ch01.js');
const ch3 = require('../../src/content/story-ch03.js');
const ch5 = require('../../src/content/story-ch05.js');
require('../../src/content/story-ch02.js'); require('../../src/content/story-ch04.js'); require('../../src/content/story-ch06.js');   // (the gems of the six chapters)

const TASK = 'cloudhouse.restore-star';
const norm = (t) => t.replace(/\s+/g, '');
const ST = Object.fromEntries(CH.chapter.stories.map((s) => [s.id, s]));
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));
const joined = (lines) => norm(lines.map((l) => l.text).join(''));
const who = (lines) => lines.map((l) => l.speaker).join();

const SCRIPT = {
  'final.clues': { entry: '六顆寶石回來了，可是樹心裡原本有一顆星光種子，現在不見了。星光種子會讓智慧之樹長出星光葉。灰霧從雲屋那邊飄來，我們去找找看吧。出發以前，我們先看看這六顆寶石。六顆寶石，是六位朋友送給你的。你還記得，哪一顆是誰送的嗎？把每位朋友，放到他送你的寶石旁邊吧。每位朋友都找到寶石了，就碰一碰綠色勾勾吧。', speakers: 'mayor,mayor,mayor,mayor,mayor,mayor', complete: '你都記得耶！每一顆寶石，都有一位朋友的故事。雲屋就在那片灰霧後面。真是感謝你。', hint: '想一想喔，你幫了他什麼忙呀？他送你什麼顏色的寶石呢？' },
  'final.mood': { entry: '我是霧絨，我住在這間雲屋裡。我把星光種子帶來了，因為我不想一個人待在這裡。大家都在忙著幫忙，我一直等不到有人來陪我。我把種子抱在懷裡，想讓大家來找我，可是小鎮變得暗暗的。霧絨不是想讓大家難過啦，她只是很想有人陪。你幫我找兩張圖卡，好不好呀？一張說出霧絨的心情，一張陪她一起玩。你看我的表情和動作，找出我現在的心情，再找一件可以和我一起做的事。心情和想做的事都找到了，就碰一碰綠色勾勾吧。', speakers: 'mist,mist,mist,mist,butter,butter,mist,mist', complete: '哇，你聽懂霧絨的心情了耶！霧絨，我們一起玩嘛！也一起照顧智慧之樹，好不好呀？真的嗎？有人願意陪我一起做，我心裡暖暖的。謝謝你。', hint: null },
  'final.lights': { entry: '霧絨帶著星光種子回到樹旁了，可是忘記風還在樹葉間吹。忘記風把寶石吹得搖搖晃晃。可以請你和我們一起，把每顆寶石放回到相同顏色的樹枝嗎？你看六顆寶石和樹枝，找找看，每顆寶石要回到哪一根樹枝？六顆寶石都放好了，就碰一碰綠色勾勾吧。', speakers: 'mayor,mayor,mayor,mayor,mayor', complete: '我也想一起做。寶石都放穩了，就不會再搖搖晃晃了。六顆寶石都放好了，謝謝你。接下來，我們一起做出一陣溫柔的彩虹風。', hint: '看看每一顆寶石是什麼顏色呀？再把它放回一樣顏色的樹枝喔。' },
  'final.wind': { entry: '你聽，忘記風還在樹葉間吹耶。我們一起跟著節奏做嘛，讓它變成溫柔的彩虹風，好不好呀？你聽聽鼓、鈴鐺和拍手的節奏，做出一樣的彩虹風。彩虹風做好了，就碰一碰綠色勾勾吧。', speakers: 'butter,butter,mist,mist', complete: '彩虹風吹起來了！樹葉不再亂飛，大家又可以一起做事了。真是感謝你。', hint: '沒關係啦，先聽一遍喔。再跟著鼓、鈴鐺和拍手一起做。' }
};
const END = ['謝謝你願意來找我，也願意陪我一起做。以後我想用小雲朵替智慧之樹澆水，讓它每天都亮晶晶。', '我也學會了喔。想幫忙以前，要先問朋友想怎麼做，再陪朋友一起試。', '星光種子回到樹心了。現在，整座星光島都亮起來了。',
  '小冒險家，謝謝你一路陪著村民。這枚探險家徽章送給你吧。', '下次你來雲屋，我們一起玩。', '請碰一碰樹前的光圈，看看六顆寶石和星光葉一起發光吧。'];

test('the four stories say the script word for word, with the right speakers; 奶油 says her line for a wrong answer (level 2 has none: the operation sentence is said again)', () => {
  Object.keys(SCRIPT).forEach((id) => {
    assert.equal(joined(RAW[id].entry), norm(SCRIPT[id].entry), id + ' entry');
    assert.equal(who(RAW[id].entry), SCRIPT[id].speakers, id + ' speakers');
    assert.equal(joined(RAW[id].complete), norm(SCRIPT[id].complete), id + ' complete');
    if (SCRIPT[id].hint) { assert.equal(norm(RAW[id].hints.wrong.text), norm(SCRIPT[id].hint)); assert.equal(ST[id].hints.wrong.speaker, 'butter'); } else assert.equal(ST[id].hints.wrong, null);
  });
  const l2 = L.get(TASK + '.L2');
  assert.deepEqual(l2.voice.hints, [l2.voice.instruction], 'level 2: the hint is the operation sentence');
});

test('the ending: six sentences in the order of the script, said by 霧絨, 奶油, 栗栗, 栗栗, 霧絨, 栗栗', () => {
  const r = CH.chapter.transitions.reward;
  assert.deepEqual(r.map((b) => b.speaker), ['mist', 'butter', 'mayor', 'mayor', 'mist', 'mayor']);
  assert.deepEqual(r.map((b) => norm(VL.textOf(b.ids[0]))), END.map(norm));
});

test('the chapter is the finale of the main story: cloudhouse, no gem, needs all six; two places registered (the cloud house with 霧絨, the tree with 栗栗); levels 1, 3, 4 happen under the tree', () => {
  assert.equal(CH.chapter.id, 'final'); assert.equal(CH.chapter.area, 'cloudhouse'); assert.equal(CH.chapter.gemId, null);
  assert.equal(S.mainlineEntry('final').taskId, TASK); assert.equal(S.mainlineEntry('final').needsAll, true);
  assert.deepEqual(CH.chapter.stories.map((s) => s.levelId), [1, 2, 3, 4].map((n) => TASK + '.L' + n));
  assert.deepEqual(CH.chapter.stories.map((s) => s.sceneArea), ['wisdomtree', 'cloudhouse', 'wisdomtree', 'wisdomtree']);
  assert.equal(SC.get('cloudhouse').npc.id, 'mist'); assert.equal(SC.get('cloudhouse').bg.land, 'scene.cloud-house.land');
  assert.equal(SC.get('wisdomtree').npc.id, 'mayor'); assert.equal(SC.get('wisdomtree').bg.port, 'scene.wisdom-tree.port');
  assert.ok(S.voiceIds(CH.chapter).every((i) => VL.has(i)));
  assert.match(VL.textOf(ST['final.lights'].entry[3].ids[0]), /你看六顆寶石和樹枝/);
});

const play = (level, order) => { const r = R.createRound(level, { seed: 1 }); level.slots.forEach((s, k) => r.place(order[k], s.id)); return r.complete().outcome; };
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));

test('level 1: each chapter\'s villager goes to the gem he gave; the gems are the real ones of the chapters; exactly one of the 720 orders is right', () => {
  const l = L.get(TASK + '.L1'), ok = ['fruit', 'forest', 'story', 'garden', 'farm', 'home'];
  assert.deepEqual(l.slots.map((s) => s.id), ['math', 'cognition', 'language', 'social', 'nature', 'creative']);
  ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'].forEach((c, i) => assert.equal(require('../../src/content/stories.js').chapter(c).gemId, l.slots[i].id, 'the gem of ' + c));
  assert.deepEqual(l.slots.map((s) => s.label), l.slots.map((s) => VL.textOf('gem.name.' + s.id)));
  assert.equal(new Set(l.items.map((i) => i.label)).size, 1, 'the six cards are named alike: a label tells nothing');
  assert.ok(l.items.every((i) => i.glyph === l.items[0].glyph));
  assert.equal(l.speakItems, true);
  assert.equal(perms(ok).filter((o) => play(l, o) === 'correct').length, 1);
  assert.equal(play(l, ok), 'correct');
});
test('level 2: the mood (lonely) and what to do with her (play); the other two pictures are wrong; two places, each takes only its own kind', () => {
  const l = L.get(TASK + '.L2');
  assert.deepEqual(l.slots.map((s) => s.id), ['feeling', 'company']);
  assert.equal(play(l, ['lonely', 'play']), 'correct');
  [['happy', 'play'], ['lonely', 'run-away'], ['happy', 'run-away']].forEach((o) => assert.notEqual(play(l, o), 'correct', o.join()));
  const r = R.createRound(l, { seed: 1 });
  assert.equal(r.place('play', 'feeling').action, 'rejected', 'a thing to do does not go in the mood place');
});
test('level 3: six gems; each goes to the branch of its own colour; a tap says the name of the gem', () => {
  const l = L.get(TASK + '.L3'), ok = l.items.map((i) => i.id);
  assert.deepEqual(ok, ['math', 'cognition', 'language', 'social', 'nature', 'creative']);
  assert.equal(play(l, ok), 'correct');
  assert.notEqual(play(l, ['cognition', 'math'].concat(ok.slice(2))), 'correct');
  assert.equal(l.speakItems, true);
  assert.equal(VL.textOf(l.items[0].voice), '數學寶石'); assert.equal(VL.textOf(l.items[5].voice), '創作寶石');
  assert.deepEqual(l.items.map((i) => i.label), l.items.map((i) => VL.textOf('gem.name.' + i.id)));
});
test('level 4: six beats drum,bell,clap,drum,clap,bell; three of each instrument on the table, interchangeable; the speaker plays it again', () => {
  const l = L.get(TASK + '.L4');
  ['drum', 'bell', 'clap'].forEach((k) => assert.equal(l.items.filter((i) => i.kind === k).length, 3, k));
  assert.equal(l.slots.length, 6);
  assert.equal(play(l, ['drum-1', 'bell-1', 'clap-1', 'drum-2', 'clap-2', 'bell-2']), 'correct');
  assert.equal(play(l, ['drum-3', 'bell-3', 'clap-3', 'drum-1', 'clap-3'.replace('3', '2'), 'bell-2']), 'correct', 'the same instrument is interchangeable');
  assert.notEqual(play(l, ['drum-1', 'bell-1', 'clap-1', 'clap-2', 'drum-2', 'bell-2']), 'correct');
  assert.equal(l.replay.key, 'finale-rhythm'); assert.deepEqual(l.replay.pattern, ['drum', 'bell', 'clap', 'drum', 'clap', 'bell']);
  assert.equal(l.replay.auto, true); assert.equal(l.replay.afterWrong, true);
});

test('the villagers of level 1 say their own first words: the same words as in their chapters (chapters 1, 3 and 5 are checked against the chapter data)', () => {
  const V = require('../../src/content/voice-lines-finale.js').VILLAGERS;
  const first = (chapter, storyId) => { const s = chapter.stories.find((x) => x.id === storyId); return s.entry.filter((b) => b.role === 'problem').map((b) => VL.textOf(b.ids[0])).join(''); };
  assert.equal(V.fruit, first(ch1.chapter, 'math.market.order'));
  // (the story house's chapter lost its second sentence "門邊的聲音圖卡也混在一起了。" in the final script; the words of level 1 of the ending are not changed in this round: they begin with the chapter's words)
  assert.ok(V.story.startsWith(first(ch3.chapter, 'storyhouse.door')), V.story);
  assert.ok(V.farm.startsWith(first(ch5.chapter, 'farm.thirsty-seed').replace(/。$/, '')), V.farm);   // (the farm's chapter lost "好像在等水喝"; the ending's level 1 keeps its words this round)
});

test('the pictures: each villager, the four moods, the lights and the instruments, the six lights\' places, the mood places', () => {
  const l1 = L.get(TASK + '.L1');
  assert.deepEqual(l1.items.map((i) => M.artFor(l1.levelId, 'item', i)), ['npc.rabbit.head.talk', 'npc.fox.head.talk', 'npc.bear.head.talk', 'npc.bird.head.talk', 'npc.goat.head.talk', 'npc.butter.head.talk']);
  // the six places are the real gems (the same pictures as the gem row and the ceremony)
  assert.deepEqual(l1.slots.map((i) => i.glyph), ['math', 'cognition', 'language', 'social', 'nature', 'creative'].map((g) => 'svg:gem-' + g));
  assert.deepEqual(l1.slots.map((i) => M.artFor(l1.levelId, 'slot', i)), ['math', 'cognition', 'language', 'social', 'nature', 'creative'].map((g) => 'icon.gem-' + g));
  const l2 = L.get(TASK + '.L2');
  assert.deepEqual(l2.items.map((i) => M.artFor(l2.levelId, 'item', i)).sort(), ['card.final.happy', 'card.final.lonely', 'card.final.play', 'card.final.run-away']);
  assert.deepEqual(l2.slots.map((i) => M.artFor(l2.levelId, 'slot', i)), [null, null], 'both places start empty (a small hint is drawn in the corner by finale-levels.js)');
  const l3 = L.get(TASK + '.L3');
  l3.items.forEach((i) => assert.match(i.glyph, /^svg:gem-/));
  assert.deepEqual(l3.items.map((i) => M.artFor(l3.levelId, 'item', i)), l3.items.map((i) => 'icon.gem-' + i.id));
  assert.deepEqual(l3.slots.map((i) => i.glyph), ['red', 'blue', 'yellow', 'pink', 'green', 'purple'].map((c) => 'svg:twig-' + c));
  const l4 = L.get(TASK + '.L4');   // the instruments are the three rhythm cards, one picture for each kind
  assert.deepEqual(l4.items.map((i) => M.artFor(l4.levelId, 'item', i)), [1, 2, 3].reduce((a, n) => a.concat(['card.rhythm.drum', 'card.rhythm.bell', 'card.rhythm.clap']), []));
});
