/* Level content of chapter 3, the story house (story.storyhouse.complete-stories), levels 1 to 4 (PLAN-CH2-FINALE.md section 2):
     L1 wash hands: three cards in order (water, soap, rinse; no drying card);
     L2 listen at the door: a call is heard (an owl), one of three animal cards is put at the door (the call is Web Audio, src/voice/sfx.js,
        never the animal's name, and a tap on a card says nothing: the child decides by ear and by the pictures);
     L3 the rainy-day story: three cards in order (dark sky, rain, umbrella and home);
     L4 the little train: three cards in order (leaves, moves, arrives; the train sound can be heard again).
   A level with `replay` gets the round's speaker button (story-ui.js addReplay). replay.auto: the registered action runs once by itself when the
   entry lines are all said (not if the child already acted or left); replay.afterWrong: it runs again after the helper's wrong-answer line.
   Classic script: window.LE.levelsCh03 and require() in node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) require('./voice-lines-ch03.js');   // the level's sentences are known wherever the levels are (voice-lines-ch03.js registers itself)
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh03 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'story.storyhouse.complete-stories.';
  var STEP_GLYPH = ['1️⃣', '2️⃣', '3️⃣'];
  function steps(n) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push({ id: 'step-' + i, capacity: 1, min: 1, glyph: STEP_GLYPH[i - 1], caption: '第 ' + i + ' 步' });
    return out;
  }
  function item(id, glyph, label, voice) { return { id: id, kind: id, glyph: glyph, label: label, voice: voice }; }
  function voice(n) {
    return { instruction: P + 'L' + n + '.instruction', complete: 'common.complete-choice', correct: P + 'L' + n + '.correct', hints: [P + 'L' + n + '.hint.1'] };   // 奶油's one line of the script
  }

  var LEVELS = [
    {
      levelId: P + 'L1', cardLook: 'big',
      title: '洗手再吃點心',
      unit: '張',
      prompt: '請看洗手台旁的圖卡，先找水龍頭那一張，再把搓泡泡和沖乾淨接在後面。排好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('water', '🚰', '開水', 'item.story.01'), item('soap', 'svg:soap', '搓肥皂', 'item.story.02'), item('rinse', '💦', '沖乾淨', 'item.story.03')],
      slots: steps(3),
      answer: [{ type: 'sequence', slots: ['step-1', 'step-2', 'step-3'], expect: ['water', 'soap', 'rinse'] }],
      voice: voice(1)
    },
    {
      levelId: P + 'L2', cardLook: 'big',
      title: '聽聲音找朋友',
      unit: '張',
      prompt: '請聽門外的聲音，再把聲音放到相同的動物圖旁邊。找到後，就碰一碰畫面上的綠色勾勾吧。',
      // a tap on a card says nothing (no `speakItems`): the picture and the call at the door are all the child has
      // no voice on the animals, and itemSpeakers:false asks the tray not to draw the little speaker of each card (round-ui.js trayOption, explorer's):
      // a speaker that says nothing is a dead button, and one that says the name would be the answer
      itemSpeakers: false,
      items: [item('frog', '🌿', '青蛙'), item('owl', '🌙', '貓頭鷹'), item('dog', '👣', '小狗')],
      slots: [{ id: 'door', capacity: 1, min: 1, glyph: '❓', caption: '門外的朋友' }],
      answer: [{ type: 'one-of', slot: 'door', kinds: ['owl'] }],
      replay: { key: 'ch03-call', kind: 'listen', call: 'owl', auto: true, afterWrong: true },
      voice: voice(2)
    },
    {
      levelId: P + 'L3', cardLook: 'big',
      title: '接回雨天故事',
      unit: '張',
      prompt: '請看雨天圖卡，先找天空變黑的那一張，再看看下一張發生什麼事。排好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('umbrella-home', '🏡', '撐傘回家', 'item.ch03.umbrella-home'), item('dark-sky', '☁', '天空變黑', 'item.ch03.dark-sky'), item('rain', '🌧', '下雨了', 'item.ch03.rain')],
      slots: steps(3),
      answer: [{ type: 'sequence', slots: ['step-1', 'step-2', 'step-3'], expect: ['dark-sky', 'rain', 'umbrella-home'] }],
      voice: voice(3)
    },
    {
      levelId: P + 'L4', cardLook: 'big',
      title: '說完整的小火車故事',
      unit: '張',
      prompt: '小火車從早上開到晚上。想一想，哪一張最先發生？把它放到第一格。接好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('arrive', '🏁', '火車到站', 'item.ch03.train-arrive'), item('leave', '🚂', '火車出發', 'item.ch03.train-leave'), item('move', '💨', '火車前進', 'item.ch03.train-move')],
      slots: steps(3),
      answer: [{ type: 'sequence', slots: ['step-1', 'step-2', 'step-3'], expect: ['leave', 'move', 'arrive'] }],
      winSound: 'train',   // the little train's sound is the reward at the win, once (round-ui win); it is no clue, the level has no replay
      voice: voice(4)
    }
  ];

  return { LEVELS: LEVELS };
});
