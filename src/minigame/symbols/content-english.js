/* The English letters content table: 26 letters, their words (exactly Ryder's recording script), their pictures and the eight groups.
   One letter = one recording of its NAME (en-a.mp3) and one of its word (en-a-word.mp3), in assets/audio/zh-TW/english/.
   Recordings come in two files: English 1 is A-M, English 2 is N-Z, so the first four groups need only the first and the last four only the second.
   id     the lower case letter (also the file name part)
   glyph  the capital letter, lower  the small one (the questions use the capital; the pair cards use a capital with its small one)
   word   the word of the recording script; head: the picture belongs to the letter (the "which picture" round asks only these: Fox ends with its X)
   art    the picture of the word: card.en.<id> drawn by the artists, or an existing picture of the same thing; while it is not in the art list the picture round is not offered.
   Classic script: window.LE.minigame.english and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.english = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // [letter, word, head]
  var ROWS = [
    ['a', 'Apple', 1], ['b', 'Ball', 1], ['c', 'Cat', 1], ['d', 'Dog', 1], ['e', 'Egg', 1], ['f', 'Fish', 1], ['g', 'Goat', 1],
    ['h', 'Hat', 1], ['i', 'Igloo', 1], ['j', 'Juice', 1], ['k', 'Kite', 1], ['l', 'Lion', 1], ['m', 'Moon', 1],
    ['n', 'Nose', 1], ['o', 'Octopus', 1], ['p', 'Pig', 1], ['q', 'Queen', 1], ['r', 'Rabbit', 1], ['s', 'Sun', 1], ['t', 'Tree', 1],
    ['u', 'Umbrella', 1], ['v', 'Van', 1], ['w', 'Water', 1], ['x', 'Fox', 0], ['y', 'Yo-yo', 1], ['z', 'Zebra', 1]
  ];
  // pictures that already exist for the same word (the artists draw the others as card.en.<letter>)
  var ART = {
    a: 'card.fruit.apple', c: 'card.ch04.guest-cat', d: 'card.ch03.dog', e: 'card.zy.j', f: 'card.zy.yu', h: 'card.ch05.sun-hat',
    l: 'card.zy.sh', r: 'card.ch02.animal-rabbit', w: 'card.grow-plant.water-drop'
  };
  var symbols = ROWS.map(function (r) {
    return { id: r[0], glyph: r[0].toUpperCase(), lower: r[0], word: r[1], head: !!r[2], art: ART[r[0]] || 'card.en.' + r[0] };
  });
  // eight groups of three or four, in the order of the alphabet as far as the letters that look alike allow (see conflicts); a group holds at most two of the
  // letters that SOUND alike (see alike), since a five-year-old hears B C D E G P T V Z as nearly one sound
  var groups = [
    ['a', 'b', 'f'], ['c', 'd', 'h', 'i'], ['e', 'j', 'k'], ['g', 'l', 'm'],
    ['n', 'o', 'p'], ['q', 'r', 's'], ['t', 'u', 'w', 'x'], ['v', 'y', 'z']
  ];
  // letters that are easy to mix up: never in one group and never two choices of one question
  var conflicts = [['b', 'd'], ['p', 'q'], ['m', 'n'], ['i', 'l'], ['u', 'v'], ['v', 'w'], ['o', 'q'], ['e', 'f'], ['c', 'g']];

  // the names that all end in the same "ee": hard to tell apart by ear. Never more than two in a group, and a question avoids two of them as choices when it can.
  var alike = ['b', 'c', 'd', 'e', 'g', 'p', 't', 'v', 'z'];

  return { id: 'english', alike: alike, prefix: 'en', dir: 'assets/audio/zh-TW/english/', cases: true, symbols: symbols, groups: groups, conflicts: conflicts };
});
