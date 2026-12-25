/* Level content: chapter 4, 小鳥小羽的友誼花園 (story.garden.help-friends), levels 1 to 4. Content only: the rules live in src/game/round.js,
   the words in story-ch04.js (the bird's script, word for word) and the pictures in art-map.js.
     L1 陪小羽找幫忙   two cards in order: someone stays with the bird, then a grown-up is asked      -> stay-with, adult-help
     L2 輪流玩鞦韆     three cards in order: the one playing, the one next, the one after              -> playing, next, after
     L3 說出心情       one place, three faces: sad with company (right), sad alone, happy with company   -> sad-company
     L4 分享花朵點心   a pile of five snacks, three plates (a guest sits at each): exactly one on each   -> the rest stay on the table
   The child cannot read: every answer is found by looking at the pictures. The tray of an ordering level never starts in the right
   order (level.trayNeverSolved, round.js). A wrong answer is judged when the green check is pressed; the one line said is the story's own.
   Classic script: window.LE.levelsCh04 and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh04 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'story.garden.help-friends.';
  var BIRD = 'npc.bird.m0';

  // the sentences of story n: what it says to point at the work, and the one it ends on (ids of story-ch04.js: entry.point.NN, entry.finish.01)
  function pointOf(n, count) {
    var out = [];
    for (var i = 1; i <= count; i++) out.push(BIRD + n + '.entry.point.0' + i);
    return out.concat(BIRD + n + '.entry.finish.01');
  }
  function voice(n, points) {
    return { instruction: pointOf(n, points), complete: 'common.complete-choice', correct: 'common.correct', hints: [BIRD + n + '.hint.wrong'] };
  }
  function card(id, kind, glyph, label, voiceId) { return { id: id, kind: kind, glyph: glyph, label: label, voice: voiceId }; }

  var LEVELS = [
    {
      levelId: P + 'L1', cardLook: 'big', trayNeverSolved: true,
      title: '陪小羽找幫忙',
      prompt: '先有人陪著小羽，再找大人來看看膝蓋。哪一張先？哪一張後？',
      items: [
        card('stay-with', 'stay-with', '陪', '陪伴', 'item.ch04.stay-with'),
        card('adult-help', 'adult-help', '大', '找大人幫忙', 'item.ch04.adult-help')
      ],
      slots: [
        { id: 'step1', capacity: 1, min: 1, glyph: '❓', label: '先', dots: 1 },
        { id: 'step2', capacity: 1, min: 1, glyph: '❓', label: '再', dots: 2 }
      ],
      answer: [{ type: 'sequence', slots: ['step1', 'step2'], expect: ['stay-with', 'adult-help'] }],
      voice: voice(1, 1)
    },
    {
      levelId: P + 'L2', cardLook: 'big', trayNeverSolved: true,
      title: '大家輪流玩鞦韆',
      prompt: '先找正在玩的人，再排下一位村民。',
      items: [
        card('playing', 'playing', '玩', '正在玩', 'item.ch04.playing'),
        card('next', 'next', '等', '下一位', 'item.ch04.next'),
        card('after', 'after', '後', '再下一位', 'item.ch04.after')
      ],
      slots: [
        { id: 'turn1', capacity: 1, min: 1, glyph: '❓', label: '第一位', dots: 1 },
        { id: 'turn2', capacity: 1, min: 1, glyph: '❓', label: '第二位', dots: 2 },
        { id: 'turn3', capacity: 1, min: 1, glyph: '❓', label: '第三位', dots: 3 }
      ],
      answer: [{ type: 'sequence', slots: ['turn1', 'turn2', 'turn3'], expect: ['playing', 'next', 'after'] }],
      voice: voice(2, 1)
    },
    {
      levelId: P + 'L3', cardLook: 'big', itemSpeakers: false,
      wrongCue: { key: 'ch04.company', kinds: ['sad-alone'] },   // after the hint for the face alone, the empty seat beside the bird glows (src/ui/ch04-ui.js)
      title: '陪小羽說出心情',
      prompt: '看小羽的臉和翅膀，找一張能說出她心情、也能陪陪她的圖。',
      items: [
        card('sad-company', 'sad-company', '難', '難過，有人陪', 'item.ch04.sad-company'),
        card('sad-alone', 'sad-alone', '獨', '難過，一個人', 'item.ch04.sad-alone'),
        card('happy-company', 'happy-company', '笑', '開心，有人陪', 'item.ch04.happy-company')
      ],
      slots: [{ id: 'feeling', capacity: 1, min: 1, glyph: '❓', label: '小羽的心情' }],
      answer: [{ type: 'one-of', slot: 'feeling', kinds: ['sad-company'] }],
      voice: voice(3, 1)
    },
    {
      levelId: P + 'L4', cardLook: 'big', stackSame: true, itemSpeakers: false,
      title: '分享花朵點心',
      prompt: '三位村民坐在餐盤旁。每個餐盤放一份點心。',
      // five snacks (the same card), three plates that take two each; the answer is exactly one on every plate, the two left stay on the table
      items: [1, 2, 3, 4, 5].map(function (n) { return card('snack-' + n, 'snack', '點', '花朵點心', 'item.ch04.snack'); }),
      slots: [
        { id: 'plate-1', capacity: 2, min: 0, glyph: 'svg:basket', label: '第一位的餐盤' },
        { id: 'plate-2', capacity: 2, min: 0, glyph: 'svg:basket', label: '第二位的餐盤' },
        { id: 'plate-3', capacity: 2, min: 0, glyph: 'svg:basket', label: '第三位的餐盤' }
      ],
      minPlaced: 1,
      slotLook: 'plates',   // the guest's picture with the snacks laid on its plate (round-ui, cards-big.css)
      answer: [
        { type: 'kind-count', slot: 'plate-1', kind: 'snack', equals: 1 },
        { type: 'kind-count', slot: 'plate-2', kind: 'snack', equals: 1 },
        { type: 'kind-count', slot: 'plate-3', kind: 'snack', equals: 1 }
      ],
      voice: voice(4, 1)
    }
  ];

  return { LEVELS: LEVELS };
});
