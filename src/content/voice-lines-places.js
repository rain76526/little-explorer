/* The names of the map places, said when a place is picked with its first tap. None of these is recorded yet, so every line
   below is "pending" and falls back to speech synthesis; they are added to the main voice list with register().
   Classic script: window.LE.voiceLinesPlaces and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesPlaces = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'place.logic': '智慧森林',
    'place.story': '故事屋',
    'place.math': '水果商店',
    'place.games': '小遊戲屋',
    'place.home': '我的家'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
