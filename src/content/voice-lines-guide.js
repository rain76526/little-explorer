/* Sentences that tell a child who cannot read what to do next, said at the moments the screen used to show only words
   (first tap on the map, the level list, the box of pictures, a picture in the hand, "done" that cannot be pressed yet,
   the win and fail pages, the home, the water-sort level list). Short, spoken, one instruction each, no numbers.
   None of these is recorded yet, so every line is "pending" and falls back to speech synthesis; they are added to the main
   voice list with register(). Classic script: window.LE.voiceLinesGuide and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesGuide = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'ui.map.again': '再點一下，就進去囉。',
    'ui.area.pick': '點一個數字，開始玩。',
    'ui.area.locked': '這一關還沒開，先玩前面的。',
    'ui.round.tray': '選一個圖，放進上面的空格。',
    'ui.round.held': '再點一個空格，把它放下去。',
    'ui.round.need-more': '還沒放好喔，再選一個圖放進去。',
    'ui.win.next': '好棒！按綠色的箭頭，玩下一關。',
    'ui.win.again': '好棒！想再玩，就按黃色轉圈圈的箭頭。',
    'ui.fail.again': '再試一次，按黃色轉圈圈的箭頭。',
    'ui.home.earn': '金幣還不夠，去玩遊戲賺金幣。',
    'ui.home.nosave-voice': '現在不能存檔，先不能買。',
    'ui.ws.pick': '選一關開始玩。',
    'ui.ws.locked': '先玩前面的關卡。'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
