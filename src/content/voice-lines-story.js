/* The lines of the story flow that belong to no one chapter: the stars of a round (said by the place's own character, happy), the
   question after a result (stay or go on), and the line after a third wrong answer. Their words are Ryder's (stars, retry) and the
   script's (the question). None is recorded yet: every line is pending (speech synthesis) and is added to the main voice list.
   Words here must not take anything away from the child (no 少、扣、失去、沒拿到、失敗): a round only ever gives.
   Classic script: window.LE.voiceLinesStory and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js') } : root.LE;
  var api = factory(deps.voiceLines, deps.stories);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesStory = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories) {
  'use strict';

  var LINES = ({
    'common.result.3': '三顆星都拿到了，你好厲害！',
    'common.result.2': '你這次拿到兩顆星，好棒唷！我們再加油，再玩一次。',
    'common.result.1': '你這次拿到一顆星，好棒唷！我們再加油，再玩一次。',
    // after the result: stay (the round arrow) or go on (the glowing footprints); the second when there is no next story
    'story.choose': '想再玩一次，就碰圓箭頭；想繼續，就碰發光腳印，跟我往前走。',
    'story.choose.end': '想再玩一次，就碰圓箭頭；想繼續，就碰發光腳印，跟我往前走。'
  });
  // the guide's sentence when a child taps a place that is not its turn: the same words, the name of the place that is next
  // (the places of stories.MAINLINE; the names are the plan's: 森林 故事屋 花園 農場 我的家 雲屋, and 水果店 for chapter 1)
  var GUIDE = {};
  // (said in full for the two first places: 水果商店 and 智慧森林; the map's short names stay what they are)
  var SPOKEN = { math: '水果商店', logic: '智慧森林' };
  stories.MAINLINE.forEach(function (e) { GUIDE['guide.follow.' + e.placeId] = '我們先跟著發光腳印，去' + (SPOKEN[e.placeId] || e.placeName) + '。'; });
  GUIDE['guide.follow.sea'] = '我們先跟著發光腳印，去海邊。';   // chapter 6 plays at the sea (story-ch06sea.js takes the plan over after this file is loaded): the same words, the new place
  Object.keys(GUIDE).forEach(function (k) { LINES[k] = GUIDE[k]; });
  var PENDING = Object.freeze(Object.keys(LINES));

  Object.freeze(LINES);
  voiceLines.register(LINES);

  // the line for a round that gave n stars (1..3)
  function starLine(n) { return 'common.result.' + (n >= 3 ? 3 : n <= 1 ? 1 : 2); }

  return { LINES: LINES, PENDING: PENDING, starLine: starLine };
});
