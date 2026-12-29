/* Level content of chapter 6, the sea concert (sea.concert.L1 to L4): 6-1 the stage, 6-2 the shaker, 6-3 a song of our own, 6-4 the concert (SEA-SPEC.md).
   STEP 0: the four levels are placeholders (one card, one place, always right) so that the chapter, the map and the save can be built and tested around them;
   each level is replaced by its real content in the step that builds it. `placeholder: true` marks them; nothing reads that but the tests.
   Content only; the rules live in src/game/round.js. Classic script: window.LE.levelsCh06Sea and require() in node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) require('./voice-lines-ch06sea.js');   // the level's sentences are known wherever the levels are
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh06Sea = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'sea.concert.';
  var TITLES = { 1: '佈置舞台', 2: '修沙鈴', 3: '自己編一首歌', 4: '音樂會開始' };
  function voice(n) { return { instruction: P + 'L' + n + '.instruction', complete: 'common.complete-choice', correct: P + 'L' + n + '.correct', hints: [P + 'L' + n + '.hint.1'] }; }
  function level(n) {
    return {
      levelId: P + 'L' + n, title: TITLES[n], unit: '個', cardLook: 'big', placeholder: true,
      prompt: '把圖卡放到舞台上。放好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [{ id: 'sea-card', kind: 'card', glyph: 'svg:drum', label: '圖卡', voice: 'item.ch06.circle' }, { id: 'sea-other', kind: 'other', glyph: 'svg:drum', label: '別的圖卡', voice: 'item.ch06.circle' }],
      slots: [{ id: 'stage', capacity: 1, min: 1, glyph: 'svg:drum', caption: '舞台' }],
      answer: [{ type: 'kind-count', slot: 'stage', kind: 'card', equals: 1 }],
      voice: voice(n)
    };
  }

  return { LEVELS: [1, 2, 3, 4].map(level), TITLES: TITLES };
});
