/* Level content of chapter 6, the sea concert (sea.concert.L1 to L4): 6-1 the stage, 6-2 the shaker, 6-3 a song of our own, 6-4 the concert (SEA-SPEC.md).
   STEP 0: the four levels are placeholders (one card, one place, always right) so that the chapter, the map and the save can be built and tested around them;
   each level is replaced by its real content in the step that builds it. `placeholder: true` marks them; nothing reads that but the tests.
   Content only; the rules live in src/game/round.js. Classic script: window.LE.levelsCh06sea and require() in node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) require('./voice-lines-ch06sea.js');   // the level's sentences are known wherever the levels are
  var api = factory(typeof module === 'object' && module.exports ? require('./sea-gen.js') : root.LE.seaGen, typeof module === 'object' && module.exports ? require('./shaker-gen.js') : root.LE.shakerGen, typeof module === 'object' && module.exports ? require('./song-gen.js') : root.LE.songGen, typeof module === 'object' && module.exports ? require('./wind-gen.js') : root.LE.windGen);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh06sea = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (seaGen, shakerGen, songGen, windGen) {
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

  // level 1, the stage (src/content/sea-gen.js makes the questions, level-instances plays a new one each time; this one is what a page with fixed questions plays)
  function stage() {
    var q = seaGen.make(1, 20261229, null);
    return Object.assign({
      levelId: P + 'L1', title: TITLES[1], unit: '個', stage: true,
      noWrong: true,   // the green tick only wakes after a curtain try that all the frogs saw through: the page never sends a wrong arrangement
      prompt: '想一想，高高的東西要放哪裡，小青蛙才看得到波波？放好了，就拉開布幕試試看。',
      voice: voice(1)
    }, q);
  }
  // level 2, the shaker (src/content/shaker-gen.js makes the questions): the green tick only wakes after a shake that sounded as wanted, so the page never sends a wrong answer
  function shaker() {
    var q = shakerGen.make(1, 20261230, null);
    return Object.assign({
      levelId: P + 'L2', title: TITLES[2], unit: '個', shaker: true,
      noWrong: true,
      prompt: '選一個放進去，搖一搖，聽聽看有沒有聲音。',
      voice: voice(2)
    }, q);
  }
  // level 3, the song (src/content/song-gen.js makes the questions): the green tick only wakes after a play of the whole song that was right in every cell, so the page never sends a wrong answer
  function song() {
    var q = songGen.make(1, 20261231, null);
    return Object.assign({
      levelId: P + 'L3', title: TITLES[3], unit: '個', song: true,
      noWrong: true,
      prompt: '先碰碰樂器，聽聽看是什麼聲音。編好了，就放出來聽聽看。',
      voice: voice(3)
    }, q);
  }
  // level 4 (the wind): the question is made new each time from the child's song (wind-instances.js); this one is made from the default song so the level is complete without it
  function wind() {
    var q = windGen.make(1, ['bell', 'shaker', 'drum', 'clap', 'drum', 'clap'], 20261231, null);
    return Object.assign({
      levelId: P + 'L4', title: TITLES[4], unit: '個', song: true, wind: true,
      noWrong: true,
      prompt: '聽聽看，哪裡沒有聲音了？換別的樂器試試看，讓歌接回來。',
      voice: voice(4)
    }, q);
  }
  var LEVELS = [stage(), shaker(), song(), wind()];
  return { LEVELS: LEVELS, TITLES: TITLES };
});
