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
    'zhuyin.pick': '想練習哪一組注音？碰一碰它。',
    'zhuyin.group': '想怎麼玩？選一個。',
    'zhuyin.sound': '聽一聽，碰出你聽到的注音。',
    'zhuyin.picture': '聽聽這個音。哪一張圖，開頭也是這個音？',
    'zhuyin.pairs': '翻開卡片，找出兩張一樣的注音。',
    'zhuyin.right.1': '對了！',
    'zhuyin.right.2': '就是它！',
    'zhuyin.right.3': '你聽出來了！',
    'zhuyin.again': '我們再聽一次。',
    'zhuyin.hand': '慢慢來，我們一個一個看。',
    'zhuyin.mismatch': '這兩張不一樣。再翻翻看。',
    'zhuyin.round-done': '這一輪完成了！',
    'zhuyin.group-done': '這一組注音，你都認識了！'
  });
  // every one of them is still waiting for Ryder
  var PENDING = Object.freeze(Object.keys(LINES));
  var RIGHT = Object.freeze(['zhuyin.right.1', 'zhuyin.right.2', 'zhuyin.right.3']);
  voiceLines.register(LINES);
  return { LINES: LINES, PENDING: PENDING, RIGHT: RIGHT };
});
