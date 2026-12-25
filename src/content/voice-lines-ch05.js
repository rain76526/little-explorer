/* The level sentences of chapter 5 (the nature farm): what a level says by itself on the pages that are not the story, and its card names.
   In the story the story's own lines (story-ch05.js) are said instead. 奶油's lines are the hints, word for word. None is recorded yet
   (speech synthesis). 'npc.farm.intro' / 'npc.farm.pick' belong to the farm scene (not in the script: the story never says them).
   Classic script: window.LE.voiceLinesCh05 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesCh05 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var P = 'story.farm.care-life.';
  var HINT = {
    1: '慢慢看，乾乾的土需要水唷。',
    2: '先看看哪一張是最早發生的事，再往後排。',
    3: '先看植物哪裡不舒服，再找能幫忙的圖。',
    4: '先看今天的天氣，再找能保護身體的衣物。'
  };
  var INSTRUCTION = {
    1: '請看水壺和小種子，把水壺放到小種子旁邊，讓水流進土裡。澆好了，就碰一碰畫面上的綠色勾勾吧。',
    2: '請看五張圖，先找小種子躺在土裡，再接上澆水、泥土變濕、發芽，最後找到開花的那一張。排好了，就碰一碰畫面上的綠色勾勾吧。',
    3: '請看植物的樣子，把水、陽光和照顧葉子的圖放到對的地方。選好了，就碰一碰畫面上的綠色勾勾吧。',
    4: '請看天空的樣子，找能保護身體的衣物。選好了，就碰一碰畫面上的綠色勾勾吧。'
  };
  var CORRECT = { 1: '土變濕了！', 2: '小花開了！', 3: '你找對方法了！', 4: '衣物準備好了！' };

  var LINES = { 'npc.farm.intro': '歡迎來到農場！我是山羊阿禾。', 'npc.farm.pick': '今天照顧哪一個？點一個。' };
  [1, 2, 3, 4].forEach(function (n) {
    LINES[P + 'L' + n + '.instruction'] = INSTRUCTION[n];
    LINES[P + 'L' + n + '.correct'] = CORRECT[n];
    LINES[P + 'L' + n + '.hint.1'] = HINT[n];
  });
  var NAMES = { stone: '石頭', 'watering-can': '水壺', 'sun-hat': '草帽', sprout: '發芽', flower: '開花', seed: '種子', 'wet-soil': '泥土變濕', water: '水', sun: '陽光', adult: '照顧葉子', 'thick-coat': '厚外套', 'rain-boots': '雨鞋' };
  Object.keys(NAMES).forEach(function (k) { LINES['item.ch05.' + k] = NAMES[k]; });

  voiceLines.register(LINES);
  return { LINES: LINES, HINT: HINT };
});
