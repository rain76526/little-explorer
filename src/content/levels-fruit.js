/* Level content: 兔子的水果商店 (math.count.fruit), levels 1 to 4, from LEVEL-SPEC-20.md section 2.1.
   Counting levels: the child may press done with too few, wrong or too many things (only an empty table is
   "not ready", `minPlaced`), and nothing on screen shows a running number: the goal is shown as pictures
   (`goal`) and spoken. Content only; the rules live in src/game/round.js.
   Classic script: window.LE.levelsFruit and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsFruit = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'math.count.fruit.';
  var KIND = {
    apple: { glyph: '🍎', label: '蘋果', voice: 'item.fruit.apple' },
    banana: { glyph: '🍌', label: '香蕉', voice: 'item.fruit.banana' },
    leaf: { glyph: '🍃', label: '葉子', voice: 'item.fruit.leaf' }
  };

  // n pieces of a kind, ids like apple-1
  function pieces(kind, n, extra) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push(Object.assign({ id: kind + '-' + i, kind: kind, glyph: KIND[kind].glyph, label: KIND[kind].label, voice: KIND[kind].voice }, extra || {}));
    return out;
  }
  function redApples(idPrefix, n, extra) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push(Object.assign({ id: idPrefix + i, kind: 'apple', glyph: KIND.apple.glyph, label: '紅蘋果', voice: 'item.apple' }, extra || {}));
    return out;
  }
  // hintsBy: the hint line for each kind of mistake (round.js picks by where the answer went wrong): kind = something of the wrong kind
  // is there, extra = too many, short = not enough. Only the lines that exist; "the instruction again" where no hint fits.
  var BY = {
    1: { kind: 'hint.1', short: 'hint.2', extra: 'hint.2' },
    2: { kind: 'hint.2', short: 'instruction', extra: 'instruction' },
    3: { kind: 'hint.2', short: 'hint.2', extra: 'instruction' },
    4: { kind: 'hint.2', short: 'hint.2', extra: 'hint.2' }
  };
  function voice(n) {
    var by = {};
    Object.keys(BY[n]).forEach(function (k) { by[k] = P + 'L' + n + '.' + BY[n][k]; });
    return { instruction: P + 'L' + n + '.instruction', complete: n === 1 ? P + 'L1.complete' : 'common.complete-choice', correct: P + 'L' + n + '.correct', hints: [P + 'L' + n + '.hint.1', P + 'L' + n + '.hint.2'], hintsBy: by };
  }

  var LEVELS = [
    {
      levelId: P + 'L1', cardLook: 'big', slotLook: 'rows', itemSpeakers: false,
      title: '兔子的水果商店',
      unit: '個',
      prompt: '兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。',
      goal: { glyphs: ['🍎', '🍎', '🍎'], label: '兔子要的蘋果' },
      items: pieces('apple', 4).concat(pieces('banana', 2), pieces('leaf', 2)),
      slots: [{ id: 'basket', capacity: 3, min: 0, glyph: 'svg:basket', label: '籃子' }],   // as many places as the order needs (three), so a child sees how many
      minPlaced: 1,
      answer: [{ type: 'count', slot: 'basket', equals: 3, kind: 'apple' }],
      voice: voice(1)
    },
    {
      levelId: P + 'L2', cardLook: 'big', hintDemo: 'answer', slotLook: 'rows', itemSpeakers: false,
      title: '兩種水果',
      unit: '個',
      prompt: '蘋果放蘋果籃，香蕉放香蕉籃。蘋果四顆，香蕉兩根，放好了就按綠色的勾勾。',
      items: pieces('apple', 4).concat(pieces('banana', 2)),
      slots: [{ id: 'basket-apple', capacity: 4, min: 0, glyph: '🍎', label: '蘋果籃' }, { id: 'basket-banana', capacity: 2, min: 0, glyph: '🍌', label: '香蕉籃' }],
      minPlaced: 1,
      answer: [{ type: 'count', slot: 'basket-apple', equals: 4, kind: 'apple' }, { type: 'count', slot: 'basket-banana', equals: 2, kind: 'banana' }],
      voice: voice(2)
    },
    {
      levelId: P + 'L3', cardLook: 'big', slotLook: 'rows', itemSpeakers: false,
      title: '補貨',
      unit: '個',
      prompt: '架上已經有兩顆紅蘋果，請補到六顆。',
      // two red apples are already on the shelf and cannot be taken out; five more apples and three bananas wait in the box
      items: redApples('shelf-apple-', 2, { fixedIn: 'shelf' }).concat(redApples('apple-', 5), pieces('banana', 3)),
      slots: [{ id: 'shelf', capacity: 6, min: 0, glyph: '🗄️', label: '架子' }],   // six places on the shelf: two are taken, four are free
      minPlaced: 1,
      answer: [{ type: 'count', slot: 'shelf', equals: 6, kind: 'apple' }],
      voice: voice(3)
    },
    {
      levelId: P + 'L4', cardLook: 'big', slotLook: 'rows', itemSpeakers: false,
      title: '剛剛好的一籃',
      unit: '個',
      prompt: '籃子要五個水果：三顆蘋果、兩根香蕉。',
      goal: { glyphs: ['🍎', '🍎', '🍎', '🍌', '🍌'], label: '籃子要裝的水果' },
      items: pieces('apple', 5).concat(pieces('banana', 2), pieces('leaf', 3)),
      slots: [{ id: 'basket', capacity: 5, min: 0, glyph: 'svg:basket', label: '籃子' }],
      minPlaced: 1,
      answer: [{ type: 'count', slot: 'basket', equals: 5 }, { type: 'kind-count', slot: 'basket', kind: 'apple', equals: 3 }, { type: 'kind-count', slot: 'basket', kind: 'banana', equals: 2 }],
      voice: voice(4)
    }
  ];

  return { LEVELS: LEVELS };
});
