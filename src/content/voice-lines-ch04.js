/* The names of the cards that chapter 4 (the garden) adds: what the small speaker on a card says when it is touched. Each is only the word
   that is written under the card. None is recorded yet: every line is pending (speech synthesis) and is added to the main voice list.
   The cards of the listening-by-face level (the feelings) and of the snack pile have no speaker, but their names are kept for the reader.
   The sentences of the chapter itself (the bird, the helper) are in story-ch04.js, where the script is kept word for word.
   Classic script: window.LE.voiceLinesCh04 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesCh04 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'item.ch04.stay-with': '陪伴',
    'item.ch04.adult-help': '找大人幫忙',
    'item.ch04.playing': '正在玩',
    'item.ch04.next': '下一位',
    'item.ch04.after': '再下一位',
    'item.ch04.sad-company': '難過，有人陪',
    'item.ch04.sad-alone': '難過，一個人',
    'item.ch04.happy-company': '開心，有人陪',
    'item.ch04.snack': '花朵點心'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
