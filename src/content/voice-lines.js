/* Everything the game says aloud, in one place: voice id -> spoken text.
   Level code refers to ids only, so a recording or a TTS audio file can replace the spoken text
   later without touching any level or screen code. The spoken text is kept apart from the text
   shown on screen on purpose (the screen may show more, or something shorter).
   AUDIO lists the voice ids that have a recorded file (id -> file name under assets/audio/zh-TW/).
   It is empty on purpose: no audio files exist yet, so every line falls back to speech synthesis.
   All wording is provisional until Ryder has heard it on a real device.
   Classic script: window.LE.voiceLines and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLines = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LINES = Object.freeze({
    // screens
    'common.welcome': '點選地圖上的居民，開始探險！',
    'common.home': '使用探險獲得的金幣布置房間。',
    // shared round lines
    'common.full': '已經夠了，可以拿出一個再換。',
    'common.fail': '沒關係，我們再試一次。',
    'common.complete-choice': '選好了，按完成。',
    'common.correct': '答對了！',
    'common.hint.think-1': '再想一想，慢慢看每個選項。',
    'common.hint.think-2': '聽一聽題目，再選一次。',
    // candidate names
    'item.apple': '紅蘋果',
    'item.gem.red': '紅色寶石',
    'item.gem.blue': '藍色寶石',
    'item.gem.yellow': '黃色寶石',
    'item.gem.green': '綠色寶石',
    // math.count.fruit.L1
    'math.count.fruit.L1.instruction': '兔子要三顆蘋果。把蘋果放進籃子，排好後按完成。',
    'math.count.fruit.L1.complete': '數好了嗎？按完成。',
    'math.count.fruit.L1.correct': '三顆，剛剛好！',
    'math.count.fruit.L1.hint.1': '我們一起點籃子裡的點點。',
    'math.count.fruit.L1.hint.2': '數到三就停下來。',
    // logic.pattern.abab.L1
    'logic.pattern.abab.L1.instruction': '寶石火車要照規律走。紅、藍、紅、藍，下一顆是什麼？',
    'logic.pattern.abab.L1.complete': '選好下一顆，按完成。',
    'logic.pattern.abab.L1.correct': '紅、藍輪流出現，你找到了！',
    'logic.pattern.abab.L1.hint.1': '看前面兩顆怎麼輪流。',
    'logic.pattern.abab.L1.hint.2': '紅、藍、紅、藍，下一個是誰？',
    // story levels: provisional stand-ins built from the three V0.1 questions, to be replaced by the real level 1
    'story.sequence.wash-hands.L1.instruction': '小熊先洗手，再拿盤子，最後吃蛋糕。第一件事是什麼？選好答案，按完成。',
    'story.sequence.wash-hands.L1.option.0': '吃蛋糕',
    'story.sequence.wash-hands.L1.option.1': '洗手',
    'story.sequence.wash-hands.L1.option.2': '拿盤子',
    'story.social.help-friend.L1.instruction': '小兔看到朋友跌倒了。牠可以怎麼做？選好答案，按完成。',
    'story.social.help-friend.L1.option.0': '笑牠',
    'story.social.help-friend.L1.option.1': '走開',
    'story.social.help-friend.L1.option.2': '問牠還好嗎',
    'story.cause-effect.grow-plant.L1.instruction': '小狐狸種下種子，每天澆水。後來長出了什麼？選好答案，按完成。',
    'story.cause-effect.grow-plant.L1.option.0': '小植物',
    'story.cause-effect.grow-plant.L1.option.1': '石頭',
    'story.cause-effect.grow-plant.L1.option.2': '鞋子'
  });

  var AUDIO = Object.freeze({});

  function has(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(LINES, id); }
  function textOf(id) { return has(id) ? LINES[id] : null; }
  function audioFile(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(AUDIO, id) ? AUDIO[id] : null; }

  return { LINES: LINES, AUDIO: AUDIO, has: has, textOf: textOf, audioFile: audioFile };
});
