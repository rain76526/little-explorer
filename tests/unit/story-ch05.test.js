'use strict';
// Chapter 5 (src/content/story-ch05.js + levels-ch05.js) against Ryder's final script, word for word, and the rules of its four levels.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../src/game/round.js');
const L = require('../../src/content/levels.js');
const VL = require('../../src/content/voice-lines.js');
const S = require('../../src/content/stories.js');
const CH = require('../../src/content/story-ch05.js');
const M = require('../../src/content/art-map.js');
const U = require('../../src/ui/ch05-ui.js');
const SC = require('../../src/content/scenes.js');

const TASK = 'story.farm.care-life';
const norm = (t) => t.replace(/\s+/g, '');
const ST = Object.fromEntries(CH.chapter.stories.map((s) => [s.id, s]));
const RAW = Object.fromEntries(CH.DEF.stories.map((s) => [s.id, s]));
const joined = (lines) => norm(lines.map((l) => l.text).join(''));

const SCRIPT = {
  'farm.thirsty-seed': { entry: '我是山羊阿禾。農場的風把水壺吹到一邊，{seedName}躺在乾乾的土裡。土一直乾著，{seedName}就長不大。可以請你幫我找到水壺，陪我替它澆水嗎？你看{seedName}旁邊乾乾的土，找找水壺在哪裡。水澆好了，就碰一碰綠色勾勾吧。', wrong: '慢慢看喔，乾乾的土，小種子是不是想喝水呀？', complete: '土變濕了，{seedName}可以在土裡長大了。真是感謝你。' },
  'farm.seed-to-flower': { entry: '風把{seedName}長大的圖卡吹散了，我記不起來它先喝水，還是先長出花。可以請你陪我把{seedName}長大的圖排回去嗎？排好以後，我們就知道它怎麼慢慢長大了。你看五張{seedName}長大的圖，想一想，哪一張最先發生？{seedName}的故事排好了，就碰一碰綠色勾勾吧。', wrong: '想一想喔，哪一張最先發生呀？再一張一張往後排。', complete: '小花開了！我們看見{seedName}一步一步長大了。真是感謝你。' },
  'farm.plant-needs': { entry: '農場裡有三株植物需要幫忙。有的土乾了，有的地方太暗，還有一片葉子被小蟲咬了。可以請你幫我看看每株植物需要什麼嗎？找到對的方法，植物才會慢慢變好。你看每株植物的樣子，找出它需要的水、陽光或照顧葉子的圖。植物的幫忙找好了，就碰一碰綠色勾勾吧。', wrong: '咦，這株植物哪裡不舒服呀？我們找找能幫助它的圖。', complete: '你找對方法了！植物喝到水、看見陽光，葉子也有人照顧了。真是感謝你。' },
  'farm.safe-day': { entry: '今天是{weatherName}，農場的衣服被風吹混了，小動物也在等大家準備好一起回家。可以請你幫我挑一件適合今天的衣服嗎？穿好以後，我們就沿著安全腳印走回家。你看看天空，今天太陽好大。小動物出門要戴什麼，才不會曬傷？適合的衣服找到了，就碰一碰綠色勾勾吧。', wrong: '你看看今天的天氣嘛。出門要穿戴什麼，身體才不會不舒服呀？', complete: '小動物戴好帽子了，可以安心回家了。真是感謝你。' }
};

test('the four stories say the script word for word (names not yet filled), and 奶油 says one line for a wrong answer', () => {
  Object.keys(SCRIPT).forEach((id) => {
    assert.equal(joined(RAW[id].entry), norm(SCRIPT[id].entry), id + ' entry');
    assert.equal(joined(RAW[id].complete), norm(SCRIPT[id].complete), id + ' complete');
    assert.equal(norm(RAW[id].hints.wrong.text), norm(SCRIPT[id].wrong), id + ' wrong');
    assert.equal(ST[id].hints.wrong.speaker, 'butter');
  });
});

test('the names are filled in: the seed is 小種子 and the day is 大晴天', () => {
  const said = (id) => ST[id].entry.concat(ST[id].complete).map((b) => b.ids.map((i) => VL.textOf(i)).join('')).join('');
  assert.match(said('farm.thirsty-seed'), /小種子躺在乾乾的土裡/);
  assert.match(said('farm.seed-to-flower'), /小種子長大的圖卡/);
  assert.match(said('farm.safe-day'), /今天是大晴天/);
  Object.keys(ST).forEach((id) => assert.doesNotMatch(said(id), /[{}]/, id));
});

test('the end of the chapter: thanks and gem from 阿禾, then the mayor gem line (where to go next is chosen from the save: story-next.js)', () => {
  const r = CH.chapter.transitions.reward;
  assert.deepEqual(r.map((b) => b.speaker || 'goat'), ['goat', 'goat', 'mayor']);
  assert.equal(norm(r.map((b) => VL.textOf(b.ids[0])).join('')), norm('謝謝你，農場的種子、植物和小動物都得到照顧了。這顆綠寶石送給你吧。綠色的寶石回到樹上了。'));
});

test('the chapter is ch05 of the main story: farm, goat, nature gem, helper butter, the farm scene with the goat', () => {
  assert.equal(CH.chapter.id, 'ch05'); assert.equal(CH.chapter.area, 'farm'); assert.equal(CH.chapter.gemId, 'nature');
  assert.equal(CH.DEF.helper, 'butter'); assert.equal(CH.DEF.npcId, 'goat');
  assert.deepEqual(CH.chapter.stories.map((s) => s.levelId), [1, 2, 3, 4].map((n) => TASK + '.L' + n));
  assert.equal(S.mainlineEntry('ch05').taskId, TASK);
  assert.ok(S.voiceIds(CH.chapter).every((i) => VL.has(i)));
  const sc = SC.get('farm');
  assert.equal(sc.npc.id, 'goat'); assert.equal(sc.bg.land, 'scene.farm.land'); assert.equal(sc.bg.port, 'scene.farm.port');
});

const play = (level, order) => { const r = R.createRound(level, { seed: 1 }); level.slots.forEach((s, k) => r.place(order[k], s.id)); return r.complete().outcome; };

test('level 1: only the watering can waters the seed (a stone or the sun hat does not)', () => {
  const l = L.get(TASK + '.L1');
  assert.equal(play(l, ['watering-can']), 'correct');
  ['stone', 'sun-hat'].forEach((w) => assert.notEqual(play(l, [w]), 'correct', w));
  assert.equal(l.items.length, 3);
});
test('level 2: five pictures, one order', () => {
  const l = L.get(TASK + '.L2'), ok = ['seed', 'water', 'wet-soil', 'sprout', 'flower'];
  assert.equal(l.slots.length, 5); assert.equal(play(l, ok), 'correct');
  assert.notEqual(play(l, ['water', 'seed', 'wet-soil', 'sprout', 'flower']), 'correct');
  assert.notEqual(play(l, ['seed', 'water', 'wet-soil', 'flower', 'sprout']), 'correct');
  assert.notEqual(play(l, ['flower', 'sprout', 'wet-soil', 'water', 'seed']), 'correct');
});
test('level 3: each trouble gets its help (dry-water, dark-sun, bug-care); any swap is wrong', () => {
  const l = L.get(TASK + '.L3');
  assert.equal(play(l, ['water', 'sun', 'adult']), 'correct');   // slots dry, dark, bug
  [['sun', 'water', 'adult'], ['water', 'adult', 'sun'], ['adult', 'sun', 'water'], ['sun', 'adult', 'water'], ['adult', 'water', 'sun']].forEach((o) => assert.notEqual(play(l, o), 'correct', o.join()));
});
test('level 4: the sunny day takes the sun hat; the thick coat and the rain boots are not accepted; the footprints are not a slot', () => {
  const l = L.get(TASK + '.L4');
  assert.equal(play(l, ['sun-hat']), 'correct');
  ['thick-coat', 'rain-boots'].forEach((w) => assert.notEqual(play(l, [w]), 'correct', w));
  assert.equal(l.slots.length, 1);
  assert.equal(l.afterWin, 'ch05-footprints');
});

test('the pictures: every card and every empty place of the four levels has its own picture; the dark soil is not used in level 1', () => {
  [1, 2, 3, 4].forEach((n) => {
    const l = L.get(TASK + '.L' + n);
    l.items.forEach((it) => assert.ok(M.artFor(l.levelId, 'item', it), l.levelId + ' ' + it.id));
    if (n !== 2) l.slots.forEach((s) => assert.ok(M.artFor(l.levelId, 'slot', s), l.levelId + ' ' + s.id));
  });
  assert.ok(!M.forLevel(L.get(TASK + '.L1')).some((a) => /dark/.test(a)));
  assert.ok(M.forLevel(L.get(TASK + '.L4')).includes('card.ch05.weather-sunny'));
});

test('the footprints: six, alternating feet, left to right; the animation ends by itself and says done (also with no page at all)', () => {
  const s = U.steps(U.COUNT);
  assert.equal(s.length, 6);
  assert.deepEqual(s.map((x) => x.foot), ['left', 'right', 'left', 'right', 'left', 'right']);
  assert.ok(s.every((x, i) => i === 0 || x.x > s[i - 1].x));
  assert.ok(s.every((x) => x.x >= 0 && x.x <= 100));
  let n = 0; U.footprints(null, () => { n += 1; });
  assert.equal(n, 1);
});
