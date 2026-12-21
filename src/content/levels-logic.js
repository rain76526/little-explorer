/* Level content: 狐狸的智慧森林 (logic.pattern.abab), levels 1 to 4. Content only: the rules live in
   src/game/round.js. `sequence` is the row the child looks at: fixed jewels and the gaps to fill, in order.
   Classic script: window.LE.levelsLogic and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsLogic = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var COLOR = { red: ['svg:dot-red', '紅色'], blue: ['svg:dot-blue', '藍色'], yellow: ['svg:dot-yellow', '黃色'], green: ['svg:dot-green', '綠色'] };
  var P = 'logic.pattern.abab.';

  function cell(color) { return { glyph: COLOR[color][0], label: COLOR[color][1] }; }
  function gem(id, color, kind, noun, voice) {
    return { id: id, kind: kind || color, glyph: COLOR[color][0], label: COLOR[color][1] + noun, voice: voice };
  }
  function gems(noun, voicePrefix) {
    return ['red', 'blue', 'yellow', 'green'].map(function (c) { return gem('gem-' + c, c, c, noun, voicePrefix + c); });
  }
  function voice(n) {
    return { instruction: P + 'L' + n + '.instruction', complete: 'common.complete-choice', correct: P + 'L' + n + '.correct', hints: [P + 'L' + n + '.hint.1', P + 'L' + n + '.hint.2'] };
  }

  var LEVELS = [
    {
      levelId: P + 'L1',
      title: '狐狸的智慧森林',
      prompt: '寶石火車要照規律走。紅、藍、紅、藍，下一顆是什麼？',
      sequence: [cell('red'), cell('blue'), cell('red'), cell('blue'), { slot: 'gap' }],
      items: gems('寶石', 'item.gem.'),
      slots: [{ id: 'gap', capacity: 1, min: 1, glyph: '❓' }],
      answer: [{ type: 'one-of', slot: 'gap', kinds: ['red'] }],
      voice: Object.assign(voice(1), { complete: P + 'L1.complete' })
    },
    {
      levelId: P + 'L2',
      title: '森林小路的石頭',
      prompt: '兩個黃色，兩個綠色，兩個黃色，接下來要放兩個什麼？',
      sequence: [cell('yellow'), cell('yellow'), cell('green'), cell('green'), cell('yellow'), cell('yellow'), { slot: 'gap1' }, { slot: 'gap2' }],
      // two green stones that are the same thing, one blue, one red
      items: [gem('gem-green-1', 'green', 'green', '寶石', 'item.gem.green'), gem('gem-green-2', 'green', 'green', '寶石', 'item.gem.green'), gem('gem-blue', 'blue', 'blue', '寶石', 'item.gem.blue'), gem('gem-red', 'red', 'red', '寶石', 'item.gem.red')],
      slots: [{ id: 'gap1', capacity: 1, min: 1, glyph: '❓' }, { id: 'gap2', capacity: 1, min: 1, glyph: '❓' }],
      answer: [{ type: 'sequence', slots: ['gap1', 'gap2'], expect: ['green', 'green'] }],
      voice: voice(2)
    },
    {
      levelId: P + 'L3',
      title: '狐狸收集三色果實',
      prompt: '紅、黃、藍，紅、黃，下一顆要讓三色循環繼續。',
      sequence: [cell('red'), cell('yellow'), cell('blue'), cell('red'), cell('yellow'), { slot: 'gap' }],
      items: [gem('berry-blue', 'blue', 'blue', '果實', 'item.berry.blue'), gem('berry-red', 'red', 'red', '果實', 'item.berry.red'), gem('berry-yellow', 'yellow', 'yellow', '果實', 'item.berry.yellow'), gem('berry-green', 'green', 'green', '果實', 'item.berry.green')],
      slots: [{ id: 'gap', capacity: 1, min: 1, glyph: '❓' }],
      answer: [{ type: 'one-of', slot: 'gap', kinds: ['blue'] }],
      voice: voice(3)
    },
    {
      levelId: P + 'L4',
      title: '寶石橋',
      prompt: '橋上有兩個洞。請把紅、藍、空、空、紅、藍補成 ABAB 規律。',
      sequence: [cell('red'), cell('blue'), { slot: 'gap1' }, { slot: 'gap2' }, cell('red'), cell('blue')],
      items: gems('寶石', 'item.gem.'),
      slots: [{ id: 'gap1', capacity: 1, min: 1, glyph: '❓' }, { id: 'gap2', capacity: 1, min: 1, glyph: '❓' }],
      answer: [{ type: 'sequence', slots: ['gap1', 'gap2'], expect: ['red', 'blue'] }],
      voice: voice(4)
    }
  ];

  return { LEVELS: LEVELS };
});
