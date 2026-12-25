/* The names of the cards that chapter 2 (the forest) adds: what the small speaker on a card says when it is touched. Each is only the word
   that is written under the card. None is recorded yet: every line is pending (speech synthesis) and is added to the main voice list.
   The sentences of the chapter itself (the fox, the helper) are in story-ch02.js, where the script is kept word for word.
   Classic script: window.LE.voiceLinesCh02 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesCh02 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'item.ch02.rabbit': '兔子',
    'item.ch02.squirrel': '松鼠',
    'item.ch02.hammer': '槌子',
    'item.ch02.shovel': '鏟子',
    'item.ch02.up': '往上',
    'item.ch02.right': '往右',
    'item.ch02.left': '往左',
    'item.ch02.down': '往下'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
