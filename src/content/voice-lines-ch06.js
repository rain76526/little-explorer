/* The level sentences of chapter 6 (my home, 奶油): what a level says by itself on the pages that are not the story, and its card names.
   In the story the story's own lines (story-ch06.js) are said instead. 奶油's lines are the hints, word for word; level 1 has none (every
   door colour with every pattern is right, so nothing can be wrong). None is recorded yet (speech synthesis).
   'npc.homedoor.intro' / 'npc.homedoor.pick' belong to the scene at the door (not in the script: the story never says them).
   Classic script: window.LE.voiceLinesCh06 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesCh06 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var P = 'home.make-together.';
  var HINT = { 2: '先看看輪廓，再找一樣的形狀放進去。', 3: '先聽一遍，再跟著聲音慢慢做。', 4: '先留出走路的地方，再把家具和裝飾放好。' };
  var INSTRUCTION = {
    1: '請看看這些顏色和圖案，把你喜歡的兩張放到家門上。選好了，就碰一碰畫面上的綠色勾勾吧。',
    2: '請看風鈴上的形狀，把五個零件放回相同形狀的地方。放好了，就碰一碰畫面上的綠色勾勾吧。',
    3: '請聽這段節奏，再把小鼓、小鈴和拍手圖卡排成一樣的聲音。排好了，就碰一碰畫面上的綠色勾勾吧。',
    4: '請看門口和走道，把家具放到不會擋路的地方；最後找一件裝飾，放在你喜歡的位置。放好了，就碰一碰畫面上的綠色勾勾吧。'
  };
  var CORRECT = { 1: '家門變亮了！', 2: '風鈴組好了！', 3: '彩虹節奏做好了！', 4: '家裡整理好了！' };

  var LINES = { 'npc.homedoor.intro': '歡迎回家！我是奶油。', 'npc.homedoor.pick': '今天做哪一件事？點一個。' };
  [1, 2, 3, 4].forEach(function (n) {
    LINES[P + 'L' + n + '.instruction'] = INSTRUCTION[n];
    LINES[P + 'L' + n + '.correct'] = CORRECT[n];
    if (HINT[n]) LINES[P + 'L' + n + '.hint.1'] = HINT[n];
  });
  var NAMES = { 'door-red': '紅色', 'door-blue': '藍色', 'door-yellow': '黃色', 'pattern-star': '星星圖案', 'pattern-rainbow': '彩虹圖案', 'pattern-wood': '木紋圖案',
    circle: '圓形', triangle: '三角形', line: '線條', drum: '小鼓', bell: '小鈴', clap: '拍手', table: '桌子', chair: '椅子', decor: '裝飾' };
  Object.keys(NAMES).forEach(function (k) { LINES['item.ch06.' + k] = NAMES[k]; });

  voiceLines.register(LINES);
  return { LINES: LINES, HINT: HINT, NAMES: NAMES };
});
