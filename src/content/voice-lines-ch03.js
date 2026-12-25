/* The level sentences of chapter 3 (the story house): what a level says by itself on the pages that are not the story (the level list, ?story=off)
   and its card names. In the story the story's own lines (story-ch03.js) are said instead. The words are the script's (奶油's lines are the
   hints, word for word). None is recorded yet: every line is pending (speech synthesis).
   Classic script: window.LE.voiceLinesCh03 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesCh03 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var P = 'story.storyhouse.complete-stories.';
  var HINT = {
    1: '先開水，再搓一搓，最後把泡泡沖乾淨。',
    2: '再聽一次，找和聲音一樣的朋友。',
    3: '想一想，哪一張是最先發生的事？',
    4: '聽見火車聲，就找牠正在做的事。'
  };
  var INSTRUCTION = {
    1: '請看洗手台旁的圖卡，先找水龍頭那一張，再把搓泡泡和沖乾淨接在後面。排好了，就碰一碰畫面上的綠色勾勾吧。',
    2: '請聽門外的聲音，再把聲音放到相同的動物圖旁邊。找到後，就碰一碰畫面上的綠色勾勾吧。',
    3: '請看雨天圖卡，先找天空變黑的那一張，再看看下一張發生什麼事。排好了，就碰一碰畫面上的綠色勾勾吧。',
    4: '請看桌上的小火車圖，先找火車出發，再接上火車到站的畫面。接好了，就碰一碰畫面上的綠色勾勾吧。'
  };
  var CORRECT = { 1: '手洗乾淨了！', 2: '找到了，是貓頭鷹咕咕！', 3: '故事接回來了！', 4: '火車到站了！' };

  var LINES = {};
  [1, 2, 3, 4].forEach(function (n) {
    LINES[P + 'L' + n + '.instruction'] = INSTRUCTION[n];
    LINES[P + 'L' + n + '.correct'] = CORRECT[n];
    LINES[P + 'L' + n + '.hint.1'] = HINT[n];
  });
  LINES['item.ch03.frog'] = '青蛙';
  LINES['item.ch03.owl'] = '貓頭鷹';
  LINES['item.ch03.dog'] = '小狗';
  LINES['item.ch03.dark-sky'] = '天空變黑';
  LINES['item.ch03.rain'] = '下雨了';
  LINES['item.ch03.umbrella-home'] = '撐傘回家';
  LINES['item.ch03.train-leave'] = '火車出發';
  LINES['item.ch03.train-move'] = '火車前進';
  LINES['item.ch03.train-arrive'] = '火車到站';
  var PENDING = Object.keys(LINES);

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING, HINT: HINT };
});
