/* What 栗栗 (the mayor) says at the end of a gem ceremony about where to go next. It is not fixed to the chapter that was just finished: a child may have
   taken the gems in any order, so the line follows the save (LE.storyFlow.nextAfter picks the first chapter that is not finished yet, else the wisdom tree)
   and each destination has its own line. Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？), none is recorded yet (speech synthesis).
   idsFor(key) -> the voice ids of a destination ('ch01' .. 'ch06', or 'tree' when every gem is back).
   Classic script: window.LE.storyNext and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyNext = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  // destination -> its sentences (the shop, the forest, the story house, the garden, the farm, home, the tree)
  var SENTENCES = Object.freeze({
    ch01: ['水果商店的兔子跳跳，正在找客人要的紅蘋果。', '我們快去幫他找找吧！'],
    ch02: ['智慧森林的狐狸橘尾，正在找回家的路。', '小冒險家，我們去幫幫他吧！'],
    ch03: ['故事屋的熊熊棕棕，正等著你陪他把洗手的順序找回來。', '走吧，我們去幫幫他！'],
    ch04: ['花園的小鳥小羽跌倒了，正在找能幫助她的人。', '小冒險家，我們一起去陪陪她吧！'],
    ch05: ['農場的山羊阿禾，正在替乾乾的土找水。', '去看看能怎麼幫他吧！'],
    ch06: ['奶油正在家裡等你，一起把新家整理好。', '我們回家看看吧！'],
    // chapter 6 at the sea (SEA-SPEC: the plan names the sea as chapter 6 once story-ch06sea.js is loaded)
    sea: ['海邊的海獺波波，正在辦音樂會，等你去幫忙。', '我們一起去看看吧！'],
    tree: ['六顆寶石都回來了，栗栗正在智慧之樹等你。', '小冒險家，我們一起去看看星光島吧！']
  });
  var KEYS = Object.keys(SENTENCES);
  var LINES = {};
  KEYS.forEach(function (k) { SENTENCES[k].forEach(function (t, i) { LINES['npc.mayor.next.' + k + '.0' + (i + 1)] = t; }); });
  voiceLines.register(LINES);

  // which sentences a destination says: chapter 6 says the sea's when the plan has the sea there
  function keyOf(key) {
    var st = typeof globalThis !== 'undefined' && globalThis.LE ? globalThis.LE.stories : (typeof module === 'object' && module.exports ? require('./stories.js') : null);
    var e = key === 'ch06' && st && st.mainlineEntry ? st.mainlineEntry('ch06') : null;
    return e && e.placeId === 'sea' ? 'sea' : key;
  }
  function idsFor(rawKey) { var key = keyOf(rawKey); return Object.prototype.hasOwnProperty.call(SENTENCES, key) ? SENTENCES[key].map(function (t, i) { return 'npc.mayor.next.' + key + '.0' + (i + 1); }) : []; }
  return { SENTENCES: SENTENCES, KEYS: KEYS, LINES: LINES, idsFor: idsFor };
});
