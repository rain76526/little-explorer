/* What 奶油 says in the zhuyin practice: ALL of it is here, in one place. DRAFT sentences, waiting for Ryder's approval (the editor will shorten them);
   they are said by the device like every other line. The sounds of the symbols and their words are never in this file: they are Ryder's recordings
   (assets/audio/zh-TW/zhuyin/). A sentence is always said before a recording, never over it.
   Classic script: window.LE.voiceLinesZhuyin and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesZhuyin = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';
  var LINES = Object.freeze({
    'zhuyin.pick': '我們來玩注音！選一組。',
    'zhuyin.group': '選一種玩法。',
    'zhuyin.sound': '聽一聽，是哪一個？',
    'zhuyin.picture': '這個音，哪一張圖開頭一樣？',
    'zhuyin.pairs': '找兩個一樣的。',
    'zhuyin.right.1': '對了！',
    'zhuyin.right.2': '就是它！',
    'zhuyin.right.3': '你聽出來了！',
    'zhuyin.again': '再聽一次。',
    'zhuyin.hand': '我們一個一個看。',
    'zhuyin.mismatch': '不一樣喔，再找找。',
    'zhuyin.round-done': '這一輪做完了！',
    'zhuyin.group-done': '這一組都學會了！'
  });
  // every one of them is still waiting for Ryder
  var PENDING = Object.freeze(Object.keys(LINES));
  var RIGHT = Object.freeze(['zhuyin.right.1', 'zhuyin.right.2', 'zhuyin.right.3']);
  voiceLines.register(LINES);
  return { LINES: LINES, PENDING: PENDING, RIGHT: RIGHT };
});
