/* Level content of chapter 5, the nature farm (story.farm.care-life), levels 1 to 4 (PLAN-CH2-FINALE.md section 2):
     L1 a thirsty seed: one picture goes beside the seed (the watering can; a stone and a sun hat are the other two);
     L2 the seed grows into a flower: five pictures in order (seed, water, wet soil, sprout, flower);
     L3 what a plant needs: three plants with a trouble (dry soil, too dark, a bug on the leaf) each get the picture that helps (water, sun, care);
     L4 a safe farm day: the sky is sunny; one piece of clothes goes beside it (the sun hat; rain boots and a thick coat are the other two).
        The glowing footprints home after the win are an animation (src/ui/ch05-ui.js), not a second place to fill.
   Content only; the rules live in src/game/round.js. Classic script: window.LE.levelsCh05 and require() in node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) require('./voice-lines-ch05.js');   // the level's sentences are known wherever the levels are
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh05 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'story.farm.care-life.';
  var STEP_GLYPH = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣'];
  function steps(n) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push({ id: 'step-' + i, capacity: 1, min: 1, glyph: STEP_GLYPH[i - 1], caption: '第 ' + i + ' 步' });
    return out;
  }
  function item(id, glyph, label) { return { id: id, kind: id, glyph: glyph, label: label, voice: 'item.ch05.' + id }; }
  function voice(n) {
    return { instruction: P + 'L' + n + '.instruction', complete: 'common.complete-choice', correct: P + 'L' + n + '.correct', hints: [P + 'L' + n + '.hint.1'] };   // 奶油's one line of the script
  }

  var LEVELS = [
    {
      levelId: P + 'L1', cardLook: 'big',
      title: '種子口渴了',
      unit: '個',
      prompt: '請看水壺和小種子，把水壺放到小種子旁邊，讓水流進土裡。澆好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('stone', '⚪', '石頭'), item('watering-can', '🚿', '水壺'), item('sun-hat', '☀', '草帽')],
      slots: [{ id: 'seed', capacity: 1, min: 1, glyph: '🌱', caption: '小種子' }],
      answer: [{ type: 'one-of', slot: 'seed', kinds: ['watering-can'] }],
      afterWin: 'ch05-after',
      voice: voice(1)
    },
    {
      levelId: P + 'L2', cardLook: 'big', trayNeverSolved: true,
      title: '種子長成花',
      unit: '張',
      prompt: '請看五張圖，先找小種子躺在土裡，再接上澆水、泥土變濕、發芽，最後找到開花的那一張。排好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('sprout', '🌱', '發芽'), item('flower', '🌻', '開花'), item('seed', '🌰', '種子'), item('wet-soil', '💧', '泥土變濕'), item('water', '🚰', '澆水')],
      slots: steps(5),
      answer: [{ type: 'sequence', slots: ['step-1', 'step-2', 'step-3', 'step-4', 'step-5'], expect: ['seed', 'water', 'wet-soil', 'sprout', 'flower'] }],
      voice: voice(2)
    },
    {
      levelId: P + 'L3', cardLook: 'big', slotLook: 'baskets', afterWin: 'ch05-after',
      title: '植物需要什麼',
      unit: '個',
      prompt: '請看植物的樣子，把水、陽光和照顧葉子的圖放到對的地方。選好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('adult', '🐛', '照顧葉子'), item('water', '💧', '水'), item('sun', '☀', '陽光')],
      slots: [{ id: 'dry', capacity: 1, min: 1, glyph: '🏜', caption: '土乾了' }, { id: 'dark', capacity: 1, min: 1, glyph: '🌑', caption: '太暗了' }, { id: 'bug', capacity: 1, min: 1, glyph: '🐛', caption: '葉子有蟲' }],
      answer: [{ type: 'match', pairs: [{ slot: 'dry', kind: 'water' }, { slot: 'dark', kind: 'sun' }, { slot: 'bug', kind: 'adult' }] }],
      voice: voice(3)
    },
    {
      levelId: P + 'L4', cardLook: 'big',
      title: '安全的農場日',
      unit: '件',
      prompt: '請看天空的樣子，找能保護身體的衣物。選好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('thick-coat', '👕', '厚外套'), item('sun-hat', '☀', '草帽'), item('rain-boots', '🌧', '雨鞋')],
      slots: [{ id: 'wear', capacity: 1, min: 1, glyph: '☀', caption: '今天的天氣' }],
      answer: [{ type: 'one-of', slot: 'wear', kinds: ['sun-hat'] }],
      afterWin: 'ch05-footprints',   // the animals picture replaces the sunny sky, then the footprints
      voice: voice(4)
    }
  ];

  return { LEVELS: LEVELS };
});
