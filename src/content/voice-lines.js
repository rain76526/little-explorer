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
    'item.fruit.apple': '蘋果',
    'item.fruit.banana': '香蕉',
    'item.fruit.leaf': '葉子',
    // math.count.fruit.L1 to L4 (L2 to L4 use common.complete-choice: the voice script has no done line for them)
    'math.count.fruit.L1.instruction': '兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。',
    'math.count.fruit.L1.complete': '選好了嗎？按完成。',
    'math.count.fruit.L1.correct': '三顆蘋果，剛剛好！',
    'math.count.fruit.L1.hint.1': '先找長得一樣的蘋果。',
    'math.count.fruit.L1.hint.2': '籃子裡要剛好三顆蘋果，其他東西不要放進去。',
    'math.count.fruit.L2.instruction': '蘋果放蘋果籃，香蕉放香蕉籃。蘋果四顆，香蕉兩根，完成後按完成。',
    'math.count.fruit.L2.correct': '兩個籃子都準備好了！',
    'math.count.fruit.L2.hint.1': '先看看籃子上的圖案。',
    'math.count.fruit.L2.hint.2': '蘋果進蘋果籃，香蕉進香蕉籃。',
    'math.count.fruit.L3.instruction': '架上已經有兩顆紅蘋果，請補到六顆。',
    'math.count.fruit.L3.correct': '補上四顆紅蘋果，架子滿了！',
    'math.count.fruit.L3.hint.1': '先數架上原本的兩顆。',
    'math.count.fruit.L3.hint.2': '還要四顆紅蘋果，香蕉不能放上架。',
    'math.count.fruit.L4.instruction': '籃子要五個水果：三顆蘋果、兩根香蕉。',
    'math.count.fruit.L4.correct': '三顆蘋果、兩根香蕉，組成剛剛好！',
    'math.count.fruit.L4.hint.1': '先數五個位置。',
    'math.count.fruit.L4.hint.2': '五個裡面要剛好三顆蘋果和兩根香蕉。',
    // logic.pattern.abab.L1
    'logic.pattern.abab.L1.instruction': '寶石火車要照規律走。紅、藍、紅、藍，下一顆是什麼？',
    'logic.pattern.abab.L1.complete': '選好下一顆，按完成。',
    'logic.pattern.abab.L1.correct': '紅、藍輪流出現，你找到了！',
    'logic.pattern.abab.L1.hint.1': '看前面兩顆怎麼輪流。',
    'logic.pattern.abab.L1.hint.2': '紅、藍、紅、藍，下一個是誰？',
    'item.berry.red': '紅色果實',
    'item.berry.blue': '藍色果實',
    'item.berry.yellow': '黃色果實',
    'item.berry.green': '綠色果實',
    // logic.pattern.abab.L2 to L4 (L2 to L4 use common.complete-choice: the voice script has no done line for them)
    'logic.pattern.abab.L2.instruction': '兩個黃色，兩個綠色，兩個黃色，接下來要放兩個什麼？',
    'logic.pattern.abab.L2.correct': '兩個一組的規律接上了！',
    'logic.pattern.abab.L2.hint.1': '每種顏色出現兩次才換顏色。',
    'logic.pattern.abab.L2.hint.2': '最後兩格要和中間的兩顆一樣。',
    'logic.pattern.abab.L3.instruction': '紅、黃、藍，紅、黃，下一顆要讓三色循環繼續。',
    'logic.pattern.abab.L3.correct': '三種顏色排得真整齊！',
    'logic.pattern.abab.L3.hint.1': '從紅色重新開始數三種顏色。',
    'logic.pattern.abab.L3.hint.2': '紅、黃、藍，接下來還是藍。',
    'logic.pattern.abab.L4.instruction': '橋上有兩個洞。請把紅、藍、空、空、紅、藍補成 ABAB 規律。',
    'logic.pattern.abab.L4.correct': '兩個洞都補對，橋修好了！',
    'logic.pattern.abab.L4.hint.1': '先找紅、藍的循環，再看第一個洞和第二個洞。',
    'logic.pattern.abab.L4.hint.2': '第三、四格要接成紅、藍，兩個洞不是同一種顏色。',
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
