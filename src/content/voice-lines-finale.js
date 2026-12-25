/* The sentences of the finale (the cloud house) that belong to the levels: what a level says by itself on the pages that are not the story,
   the names of the cards, the villagers' own first words (a tap on a picture of level 1 says them; they are the words of the chapters, 
   with the names filled in) and the names of the lights and instruments. The story's own lines are in story-finale.js. 奶油's lines are
   the hints, word for word. None is recorded yet (speech synthesis); the six villager sentences are said twice in the game (here and in
   their own chapter), so they are recorded twice or the chapter's recording is reused by id.
   Classic script: window.LE.voiceLinesFinale and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesFinale = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var P = 'cloudhouse.restore-star.';
  var INSTRUCTION = {
    1: '請聽村民說的話，再把事情圖放到相同顏色的光旁邊。每一道光，都有自己的故事。接好了，就碰一碰畫面上的綠色勾勾吧。',
    2: '請看看我的表情和動作，找出我現在的心情，再找一個可以一起做的事情。找好了，就碰一碰畫面上的綠色勾勾吧。',
    3: '請把六道彩色光接到相同顏色的樹枝。接好了，就碰一碰畫面上的綠色勾勾吧。',
    4: '請聽鼓、鈴鐺和拍手的聲音，再把彩色圖卡排成一樣的節奏。排好了，就碰一碰畫面上的綠色勾勾吧。'
  };
  var HINT = { 1: '先聽清楚村民遇到什麼事，再看看哪一道光能幫上忙。', 3: '先看看每道光的顏色，再把它送到相同顏色的樹枝。', 4: '先聽一遍，再跟著鼓、鈴鐺和拍手圖卡一起做。' };
  var CORRECT = { 1: '六道光的故事都接起來了！', 2: '你聽懂霧絨的心情了。', 3: '六道光都接好了！', 4: '彩虹風吹起來了！' };
  // the first words of the six villagers (PLAN 3.7), names filled in (浣熊啵啵, 小芽芽)
  var VILLAGERS = {
    fruit: '風把水果吹得到處都是，有客人在等著我的水果，我一時找不到它們，如果沒辦法拿水果給他們，他們可是會餓肚子的。',
    forest: '我是狐狸橘尾。森林的朋友浣熊啵啵和朋友們還坐在小火車上，可是回家的路斷掉了。',
    story: '門外的朋友在敲門，可是我還看不見他。門邊的聲音圖卡也混在一起了。',
    garden: '我是小鳥小羽。我剛剛跌倒了，膝蓋碰到地上，現在痛痛的。我有點害怕，不知道該先請誰來幫我。',
    farm: '我是山羊阿禾。農場的風把水壺吹到一邊，小芽芽躺在乾乾的土裡，好像在等水喝。',
    home: '這是你和我的家。回到家門口，我才發現門上的顏色和圖案都不見了，我都快認不出我們的家了。'
  };
  var LIGHTS = { 'red-star': '紅色的星星', 'blue-wave': '藍色的波浪', 'yellow-leaf': '黃色的葉子', 'pink-heart': '粉色的愛心', 'green-seed': '綠色的種子', 'purple-cloud': '紫色的雲朵' };
  var MOODS = { happy: '開心', lonely: '孤單', 'run-away': '跑開', play: '一起玩' };
  var BEATS = { drum: '鼓', bell: '鈴鐺', clap: '拍手' };

  var LINES = { 'npc.cloud.intro': '這裡是雲屋。我是霧絨。', 'npc.cloud.pick': '點一下，開始。', 'npc.tree.intro': '我是栗栗。', 'final.leave': '按下回村莊，就可以回去了。', 'ui.tree.cloud': '六顆寶石都找到了。我們去雲屋看看。', 'npc.tree.pick': '點一下，開始。' };   // the two places' own first words (the story does not say them)
  [1, 2, 3, 4].forEach(function (n) {
    LINES[P + 'L' + n + '.instruction'] = INSTRUCTION[n];
    LINES[P + 'L' + n + '.correct'] = CORRECT[n];
    if (HINT[n]) LINES[P + 'L' + n + '.hint.1'] = HINT[n];
  });
  Object.keys(VILLAGERS).forEach(function (k) { LINES['finale.f1.' + k] = VILLAGERS[k]; });
  Object.keys(MOODS).forEach(function (k) { LINES['finale.f2.' + k] = MOODS[k]; });
  Object.keys(LIGHTS).forEach(function (k) { LINES['finale.f3.' + k] = LIGHTS[k]; });
  Object.keys(BEATS).forEach(function (k) { LINES['finale.f4.' + k] = BEATS[k]; });

  voiceLines.register(LINES);
  return { LINES: LINES, VILLAGERS: VILLAGERS, LIGHTS: LIGHTS };
});
