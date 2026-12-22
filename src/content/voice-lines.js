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
    'common.home': '點一個家具，放進房間。',
    // shared round lines
    'common.full': '已經夠了，可以拿出一個再換。',
    'common.fail': '差一點點！再試一次，就能把三顆星帶回家。',
    'ui.round.keep-trying': '慢慢想，還有機會。',
    'common.complete-choice': '選好了，按綠色的勾勾。',
    // wrong-answer feedback (WRONG-FEEDBACK.md section 6): spoken before the level's hint; the fallback for a level with no line of its own
    'common.wrong': '嗯？這次還不對喔，再看一下。',
    'common.correct': '答對了！',
    // home: furniture names (on screen; no recording yet) and short on-screen messages ({n} and {task} are filled in by the page, so these are text only)
    'furniture.rug.rainbow': '彩虹地毯',
    'furniture.rug.star': '星星地毯',
    'furniture.rug.cloud': '雲朵地毯',
    'furniture.table.wood': '木頭桌',
    'furniture.table.round': '圓桌',
    'furniture.table.picnic': '野餐桌',
    'furniture.chair.red': '紅椅',
    'furniture.chair.blue': '藍椅',
    'furniture.chair.yellow': '黃椅',
    'furniture.lamp.sun': '太陽燈',
    'furniture.lamp.moon': '月亮燈',
    'furniture.lamp.star': '星星燈',
    'furniture.plant.sprout': '小芽',
    'furniture.plant.sunflower': '向日葵',
    'furniture.plant.flower': '彩花',
    'furniture.wall.wood': '木框牆',
    'furniture.wall.rainbow': '彩虹框牆',
    'furniture.wall.star': '星星框牆',
    'furniture.wall.default': '白牆',
    'ui.home.bought': '買好了，已經擺進房間！',
    'ui.home.placed': '換好了。',
    'ui.home.recalled': '收起來了，想用時再點一下。',
    'ui.home.short': '金幣還不夠，還差 {n} 枚。',
    'ui.home.cert': '{task}的獎狀',
    'ui.home.nosave': '目前存檔無法使用，暫時不能買或換家具。',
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
    'math.count.fruit.L1.complete': '選好了嗎？按綠色的勾勾。',
    'math.count.fruit.L1.correct': '三顆蘋果，剛剛好！',
    'math.count.fruit.L1.hint.1': '先找長得一樣的蘋果。',
    'math.count.fruit.L1.hint.2': '籃子裡要剛好三顆蘋果，其他東西不要放進去。',
    'math.count.fruit.L2.instruction': '蘋果放蘋果籃，香蕉放香蕉籃。蘋果四顆，香蕉兩根，放好了就按綠色的勾勾。',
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
    'logic.pattern.abab.L1.complete': '選好下一顆，按綠色的勾勾。',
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
    'logic.pattern.abab.L3.instruction': '紅、黃、藍，紅、黃，下一顆是什麼？',
    'logic.pattern.abab.L3.correct': '三種顏色排得真整齊！',
    'logic.pattern.abab.L3.hint.1': '從紅色重新開始數三種顏色。',
    'logic.pattern.abab.L3.hint.2': '紅、黃、藍，接下來還是藍。',
    'logic.pattern.abab.L4.instruction': '橋上有兩個洞。請照紅、藍、紅、藍的樣子，把洞補起來。',
    'logic.pattern.abab.L4.correct': '兩個洞都補對，橋修好了！',
    'logic.pattern.abab.L4.hint.1': '先找紅、藍的循環，再看第一個洞和第二個洞。',
    'logic.pattern.abab.L4.hint.2': '第三、四格要接成紅、藍，兩個洞不是同一種顏色。',
    // story levels (src/content/levels-story.js); item.story.NN are the spoken names of the cards
    'item.story.01': '開水',
    'item.story.02': '搓肥皂',
    'item.story.03': '沖乾淨',
    'item.story.04': '擦乾',
    'story.sequence.wash-hands.L1.instruction': '小熊要吃點心。請排出洗手的四個步驟，排好了就按綠色的勾勾。',
    'story.sequence.wash-hands.L1.correct': '順序正確，手手乾淨了！',
    'story.sequence.wash-hands.L1.hint.1': '先找開始的動作。',
    'story.sequence.wash-hands.L1.hint.2': '肥皂要在水後面，擦乾要最後。',
    'item.story.05': '捲袖子',
    'item.story.06': '弄濕雙手',
    'story.sequence.wash-hands.L2.instruction': '這次有五個步驟：捲袖子、弄濕手、搓泡泡、沖乾淨、擦乾，請排好。',
    'story.sequence.wash-hands.L2.correct': '泡泡沖乾淨了，手手也擦乾了！',
    'story.sequence.wash-hands.L2.hint.1': '先把袖子捲起來。',
    'story.sequence.wash-hands.L2.hint.2': '弄濕手才有泡泡，擦乾要最後。',
    'item.story.07': '拿麵包',
    'item.story.08': '坐下',
    'story.sequence.wash-hands.L3.instruction': '先從圖裡選出洗手的四張，再排好順序。',
    'story.sequence.wash-hands.L3.correct': '你找對洗手的圖，也排對了！',
    'story.sequence.wash-hands.L3.hint.1': '不是每張圖都屬於洗手。',
    'story.sequence.wash-hands.L3.hint.2': '先找水、泡泡、沖洗、擦乾。',
    'item.story.09': '沖洗',
    'item.story.10': '關水',
    'story.sequence.wash-hands.L4.instruction': '請示範給弟弟看：捲袖子、開水、搓肥皂、沖洗、關水、擦乾。',
    'story.sequence.wash-hands.L4.correct': '六個步驟都做對，弟弟學會了！',
    'story.sequence.wash-hands.L4.hint.1': '袖子先捲起來才不會濕。',
    'story.sequence.wash-hands.L4.hint.2': '關水後才拿毛巾擦乾。',
    'item.story.11': '笑他',
    'item.story.12': '跑走',
    'item.story.13': '問他還好嗎',
    'item.story.14': '搶玩具',
    'item.story.15': '找老師',
    'item.story.16': '跑遠',
    'item.story.17': '拿走玩具',
    'story.social.help-friend.L1.instruction': '朋友跌倒了，第一步你會怎麼做？',
    'story.social.help-friend.L1.instruction.2': '關心朋友後，下一步怎麼做？',
    'story.social.help-friend.L1.complete': '兩步都選好，按綠色的勾勾。',
    'story.social.help-friend.L1.correct': '你先關心，再找老師，真溫柔！',
    'story.social.help-friend.L1.hint.1': '先看看朋友的臉。',
    'story.social.help-friend.L1.hint.2': '需要幫忙時，先問他還好嗎，再找老師。',
    'item.story.18': '找大人幫忙',
    'item.story.19': '自己用力拉起來',
    'item.story.20': '裝作沒看到',
    'story.social.help-friend.L2.instruction': '朋友說膝蓋痛，請排出兩個幫忙步驟。',
    'story.social.help-friend.L2.correct': '先關心，再找大人，做得對！',
    'story.social.help-friend.L2.hint.1': '他說痛了，不能自己硬拉。',
    'story.social.help-friend.L2.hint.2': '先關心，再找能幫忙的大人。',
    'item.story.21': '問候',
    'item.story.22': '找大人',
    'item.story.23': '陪他站起來',
    'story.social.help-friend.L3.instruction': '把適合的幫忙方法放到每張情境旁。',
    'story.social.help-friend.L3.correct': '你會看情況幫忙！',
    'story.social.help-friend.L3.hint.1': '先看他的表情和身體。',
    'story.social.help-friend.L3.hint.2': '擦傷要讓大人知道，跑走不是幫忙。',
    'item.story.24': '關心擦傷的朋友',
    'item.story.25': '找老師（擦傷）',
    'item.story.26': '陪找不到媽媽的朋友留在原地',
    'item.story.27': '找老師（找家人）',
    'story.social.help-friend.L4.instruction': '兩位朋友都需要幫忙，請分別排好兩個步驟。',
    'story.social.help-friend.L4.correct': '你安全又細心地幫助兩位朋友！',
    'story.social.help-friend.L4.hint.1': '兩位朋友需要的幫忙不一樣。',
    'story.social.help-friend.L4.hint.2': '擦傷要找擦傷情境的老師卡；找不到媽媽要留在原地等老師。',
    'item.story.28': '澆水',
    'item.story.29': '蓋石頭',
    'item.story.30': '關燈',
    'item.story.31': '拿走泥土',
    'item.story.32': '泥土變濕',
    'item.story.33': '石頭變軟',
    'item.story.34': '太陽下雨',
    'item.story.35': '種子跑走',
    'story.cause-effect.grow-plant.L1.instruction': '種子口渴了，你會幫它做什麼？',
    'story.cause-effect.grow-plant.L1.instruction.2': '澆水後，哪個變化會先發生？',
    'story.cause-effect.grow-plant.L1.complete': '兩個答案都選好，按綠色的勾勾。',
    'story.cause-effect.grow-plant.L1.correct': '你找到原因和結果，種子喝到水了！',
    'story.cause-effect.grow-plant.L1.hint.1': '種子需要什麼才能不口渴？',
    'story.cause-effect.grow-plant.L1.hint.2': '澆水後，先看看泥土發生什麼變化。',
    'item.story.36': '放進泥土',
    'item.story.37': '發芽',
    'item.story.38': '拿走種子',
    'story.cause-effect.grow-plant.L2.instruction': '請排出種子發芽的三個步驟。',
    'story.cause-effect.grow-plant.L2.correct': '種子留在泥土裡，喝到水後發芽了！',
    'story.cause-effect.grow-plant.L2.hint.1': '種子要先住進泥土。',
    'story.cause-effect.grow-plant.L2.hint.2': '先澆水，才會看到它發芽；拿走種子不會長大。',
    'item.story.39': '移到陽光',
    'item.story.40': '拔出種子',
    'story.cause-effect.grow-plant.L3.instruction': '把每個植物問題配上適合的幫忙方法。',
    'story.cause-effect.grow-plant.L3.correct': '你是會觀察的植物朋友！',
    'story.cause-effect.grow-plant.L3.hint.1': '先觀察哪裡不一樣。',
    'story.cause-effect.grow-plant.L3.hint.2': '每個問題有適合的幫忙方法，拔出種子不是照顧。',
    'item.story.41': '種子入土',
    'item.story.42': '長葉開花',
    'story.cause-effect.grow-plant.L4.instruction': '請排出種子變成花的五個步驟。',
    'story.cause-effect.grow-plant.L4.correct': '從小種子到漂亮的花，順序全對！',
    'story.cause-effect.grow-plant.L4.hint.1': '植物要留在泥土裡。',
    'story.cause-effect.grow-plant.L4.hint.2': '澆水後先看到泥土變濕，接著才會發芽、長葉開花。'
  });

  var AUDIO = Object.freeze({});

  // Lines added by other files (the mini-games). They never replace a line above and never replace each other.
  var EXTRA = {};
  function register(lines) {
    Object.keys(lines).forEach(function (id) {
      if (typeof lines[id] !== 'string' || lines[id].trim() === '') throw new Error('voice line needs text: ' + id);
      if (Object.prototype.hasOwnProperty.call(LINES, id) || Object.prototype.hasOwnProperty.call(EXTRA, id)) throw new Error('voice line already exists: ' + id);
      EXTRA[id] = lines[id];
    });
  }
  function has(id) { return typeof id === 'string' && (Object.prototype.hasOwnProperty.call(LINES, id) || Object.prototype.hasOwnProperty.call(EXTRA, id)); }
  function textOf(id) { return !has(id) ? null : (Object.prototype.hasOwnProperty.call(LINES, id) ? LINES[id] : EXTRA[id]); }
  function audioFile(id) { return typeof id === 'string' && Object.prototype.hasOwnProperty.call(AUDIO, id) ? AUDIO[id] : null; }

  return { LINES: LINES, AUDIO: AUDIO, has: has, textOf: textOf, audioFile: audioFile, register: register };
});
