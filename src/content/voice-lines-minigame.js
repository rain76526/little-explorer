/* What the mini-games say aloud (colour water sort and the little house of games). The wording is the draft from the
   design spec section 6.2; none of it is recorded yet, so every line below is "pending" and falls back to speech
   synthesis. Recording is on hold. The lines are added to the main voice list with register(), so the player and the
   level code treat them like any other line. Colour names and step counts are never spoken: they are shown instead.
   Classic script: window.LE.voiceLinesMinigame and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesMinigame = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'minigame.zone.subtitle': '選一個小遊戲！',
    'minigame.watersort.title': '色彩倒水',
    'minigame.coming-soon': '這個小遊戲快要來了，請期待！',
    'minigame.back': '回到小遊戲專區。',
    'watersort.instruction': '把相同的水倒在一起。',
    'watersort.tap.source': '先點一瓶水。',
    'watersort.tap.target': '再點要倒進去的瓶子。',
    'watersort.invalid-target': '這瓶現在不能接水，換一瓶試試。',
    'watersort.undo': '退回一步。',
    'watersort.restart': '重新開始這一關。',
    'watersort.dead-end': '現在沒有可走的步，試試復原一步或重新開始。',
    'watersort.complete': '完成了！水的顏色都整理好了！',
    'watersort.new-record': '太棒了！這是更少步的新紀錄！',
    'watersort.completed-again': '完成了！再玩一次也很棒。',
    'watersort.progress-not-saved': '這次完成了，但進度暫時沒有記住。',
    // the puzzle (Butter speaks them; the editor's words, one place to change them)
    'minigame.puzzle.title': '拼圖',
    'minigame.puzzle.pick': '這裡有好多張拼圖。你想拼哪一張？碰一碰它。',
    'minigame.puzzle.locked': '這張圖還在等故事。先去幫忙村子裡的朋友，它就會打開喔。',
    'minigame.puzzle.count': '要拼幾片呢？片數越多，越要慢慢找。',
    'minigame.puzzle.play': '先碰一片，再碰它的家。也可以按住它，慢慢拖過去。',
    'minigame.puzzle.done': '拼好了！一片一片都回家了。'
  });
  // all of them still need a recording
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
