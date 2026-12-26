/* What 奶油 says in the English letters practice that is NEW (the rest is the zhuyin practice's: "which game", "again", "slowly", "not the same", "round done", the cheers).
   DRAFT sentences, waiting for Ryder's approval; said by the device like every other line. The names of the letters and their words are never in this file:
   they are Ryder's recordings (assets/audio/zh-TW/english/). A sentence is always said before a recording, never over it.
   Classic script: window.LE.voiceLinesEnglish and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesEnglish = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';
  var LINES = Object.freeze({
    'english.pick': '想練習哪一組字母？碰一碰它。',
    'english.sound': '聽一聽，碰出你聽到的字母。',
    'english.picture': '聽聽這個字母。它的圖是哪一張？',
    'english.pairs': '大字母和小字母是一家人。翻開卡片，找出它們。',
    'english.group-done': '這一組字母，你都認識了！'
  });
  // every one of them is still waiting for Ryder
  var PENDING = Object.freeze(Object.keys(LINES));
  voiceLines.register(LINES);
  return { LINES: LINES, PENDING: PENDING };
});
