/* Level content: chapter 2, 狐狸橘尾帶村民回家 (story.forest.return-home), levels 1 to 4. Content only: the rules live in src/game/round.js,
   the words in story-ch02.js (the fox's script, word for word) and the pictures in art-map.js.
     L1 接回小火車的路   one gap: red, blue, red, blue, ?        -> red
     L2 補好寶石橋       two gaps: red, blue, ? ?, red, blue      -> red, blue
     L3 整理森林入口     six cards, three baskets of two each      -> animals / food / tools, each in its own basket
     L4 帶螢火蟲回家     three lights light up in turn (up, right, left); the child sends the three fireflies the way they went
   Every wrong answer is judged when the green check is pressed (round.js); the one line said for it is the story's own (hints.wrong, the helper).
   Classic script: window.LE.levelsCh02 and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh02 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'story.forest.return-home.';
  var FOX = 'npc.fox.m0';
  var COLOR = { red: ['svg:dot-red', '紅色'], blue: ['svg:dot-blue', '藍色'], yellow: ['svg:dot-yellow', '黃色'], green: ['svg:dot-green', '綠色'] };

  function cell(color) { return { glyph: COLOR[color][0], label: COLOR[color][1] }; }
  function gem(color) { return { id: 'gem-' + color, kind: color, glyph: COLOR[color][0], label: COLOR[color][1] + '寶石', voice: 'item.gem.' + color }; }
  function gems() { return ['red', 'blue', 'yellow', 'green'].map(gem); }

  // the sentences of story n: what it says to point at the work, and the one it ends on (ids of story-ch02.js: entry.point.NN, entry.finish.01)
  function pointOf(n, count) {
    var out = [];
    for (var i = 1; i <= count; i++) out.push(FOX + n + '.entry.point.0' + i);
    return out.concat(FOX + n + '.entry.finish.01');
  }
  function voice(n, points) {
    return { instruction: pointOf(n, points), complete: 'common.complete-choice', correct: 'common.correct', hints: [FOX + n + '.hint.wrong'] };
  }
  function card(id, kind, glyph, label, voiceId) { return { id: id, kind: kind, glyph: glyph, label: label, voice: voiceId }; }

  var LEVELS = [
    {
      levelId: P + 'L1', cardLook: 'big',
      title: '接回小火車的路',
      prompt: '軌道上的圖紋缺了一塊。紅、藍、紅、藍，下一張是什麼？',
      goal: { glyphs: ['🚂'], label: '小火車' },
      sequence: [cell('red'), cell('blue'), cell('red'), cell('blue'), { slot: 'gap' }],
      items: gems(),
      slots: [{ id: 'gap', capacity: 1, min: 1, glyph: '❓' }],
      answer: [{ type: 'one-of', slot: 'gap', kinds: ['red'] }],
      voice: voice(1, 3)
    },
    {
      levelId: P + 'L2', cardLook: 'big',
      title: '補好寶石橋',
      prompt: '橋上有兩個洞。請照紅、藍、紅、藍的樣子，把洞補起來。',
      goal: { glyphs: ['橋'], label: '寶石橋' },
      // the two holes sit between "red, blue" and "red, blue": the card that joins both sides is red then blue
      sequence: [cell('red'), cell('blue'), { slot: 'gap1' }, { slot: 'gap2' }, cell('red'), cell('blue')],
      items: gems(),
      slots: [{ id: 'gap1', capacity: 1, min: 1, glyph: '❓' }, { id: 'gap2', capacity: 1, min: 1, glyph: '❓' }],
      answer: [{ type: 'sequence', slots: ['gap1', 'gap2'], expect: ['red', 'blue'] }],
      voice: voice(2, 2)
    },
    {
      levelId: P + 'L3', cardLook: 'big',
      title: '整理森林入口',
      prompt: '動物、食物和工具混在一起。把每一張圖送回有相同圖案的籃子。',
      // six cards, three baskets that each take two; a card of one kind is as good as the other of its kind
      items: [
        card('animal-1', 'animal', '兔', '兔子', 'item.ch02.rabbit'),
        card('animal-2', 'animal', '松', '松鼠', 'item.ch02.squirrel'),
        card('food-1', 'food', '🍎', '蘋果', 'item.fruit.apple'),
        card('food-2', 'food', '🍌', '香蕉', 'item.fruit.banana'),
        card('tool-1', 'tool', '槌', '槌子', 'item.ch02.hammer'),
        card('tool-2', 'tool', '鏟', '鏟子', 'item.ch02.shovel')
      ],
      slots: [
        { id: 'basket-animal', capacity: 2, min: 0, glyph: 'svg:basket', label: '動物籃' },
        { id: 'basket-food', capacity: 2, min: 0, glyph: 'svg:basket', label: '食物籃' },
        { id: 'basket-tool', capacity: 2, min: 0, glyph: 'svg:basket', label: '工具籃' }
      ],
      minPlaced: 1,
      slotLook: 'baskets',
      answer: [
        { type: 'count', slot: 'basket-animal', equals: 2, kind: 'animal' },
        { type: 'count', slot: 'basket-food', equals: 2, kind: 'food' },
        { type: 'count', slot: 'basket-tool', equals: 2, kind: 'tool' }
      ],
      voice: voice(3, 2)
    },
    {
      levelId: P + 'L4', cardLook: 'big',
      title: '帶螢火蟲回家',
      prompt: '三個箭頭依序亮起。記住箭頭指的方向，再把螢火蟲送到那條路。',
      items: [
        card('arrow-up', 'up', '↑', '往上', 'item.ch02.up'),
        card('arrow-right', 'right', '→', '往右', 'item.ch02.right'),
        card('arrow-left', 'left', '←', '往左', 'item.ch02.left'),
        card('arrow-down', 'down', '↓', '往下', 'item.ch02.down')
      ],
      slots: [
        { id: 'gap1', capacity: 1, min: 1, glyph: '❓', label: '第一個箭頭' },
        { id: 'gap2', capacity: 1, min: 1, glyph: '❓', label: '第二個箭頭' },
        { id: 'gap3', capacity: 1, min: 1, glyph: '❓', label: '第三個箭頭' }
      ],
      answer: [{ type: 'sequence', slots: ['gap1', 'gap2', 'gap3'], expect: ['up', 'right', 'left'] }],
      // the three lights, shown in turn before the direction cards appear (src/ui/ch02-lights.js); the speaker button shows them again
      memoryPreview: { steps: [{ slot: 'gap1', kind: 'up' }, { slot: 'gap2', kind: 'right' }, { slot: 'gap3', kind: 'left' }] },
      replay: { key: 'ch02.lights', kind: 'look', auto: true, afterWrong: true },
      voice: voice(4, 2)
    }
  ];

  return { LEVELS: LEVELS };
});
