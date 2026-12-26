/* The zhuyin content table: the 37 symbols, their words (exactly Ryder's recording script), their pictures and the ten groups.
   One symbol = one recording of the symbol (zy-<id>.mp3) and one of its word (zy-<id>-word.mp3), in assets/audio/zh-TW/zhuyin/.
   id    the ASCII name used in the file names (b p m f ... yu a o e eh ai ei ao ou an en ang eng er)
   word  the word of the recording script; head: the word BEGINS with this sound (the "which picture" round asks only these)
   art   the picture of the word: card.zy.<id> drawn by the artists, or an existing picture of the same thing; while it is not in the art list the picture round is not offered.
   Classic script: window.LE.minigame.zhuyin and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.zhuyin = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // [id, glyph, word, head]
  var ROWS = [
    ['b', 'ㄅ', '杯子', 1], ['p', 'ㄆ', '蘋果', 1], ['m', 'ㄇ', '帽子', 1], ['f', 'ㄈ', '飛機', 1],
    ['d', 'ㄉ', '蛋糕', 1], ['t', 'ㄊ', '兔子', 1], ['n', 'ㄋ', '牛奶', 1], ['l', 'ㄌ', '老虎', 1],
    ['g', 'ㄍ', '狗狗', 1], ['k', 'ㄎ', '恐龍', 1], ['h', 'ㄏ', '河馬', 1],
    ['j', 'ㄐ', '雞蛋', 1], ['q', 'ㄑ', '汽車', 1], ['x', 'ㄒ', '西瓜', 1],
    ['zh', 'ㄓ', '蜘蛛', 1], ['ch', 'ㄔ', '車子', 1], ['sh', 'ㄕ', '獅子', 1], ['r', 'ㄖ', '熱狗', 1],
    ['z', 'ㄗ', '嘴巴', 1], ['c', 'ㄘ', '草莓', 1], ['s', 'ㄙ', '松鼠', 1],
    ['i', 'ㄧ', '衣服', 1], ['u', 'ㄨ', '烏龜', 1], ['yu', 'ㄩ', '魚', 1], ['er', 'ㄦ', '耳朵', 1],
    ['a', 'ㄚ', '阿姨', 1], ['o', 'ㄛ', '喔喔叫', 1], ['e', 'ㄜ', '鵝', 1], ['eh', 'ㄝ', '鞋子', 0],
    ['ai', 'ㄞ', '愛心', 1], ['ei', 'ㄟ', '杯子', 0], ['ao', 'ㄠ', '貓咪', 0], ['ou', 'ㄡ', '海鷗', 0],
    ['an', 'ㄢ', '安全帽', 1], ['en', 'ㄣ', '門', 0], ['ang', 'ㄤ', '糖果', 0], ['eng', 'ㄥ', '燈', 0]
  ];
  // pictures that already exist for the same word (the artists draw the others as card.zy.<id>); the cup is one picture for both ㄅ and ㄟ
  var ART = { p: 'card.fruit.apple', t: 'card.ch02.animal-rabbit', g: 'card.ch03.dog', s: 'card.ch02.animal-squirrel', ao: 'card.ch04.guest-cat', ei: 'card.zy.b' };
  var symbols = ROWS.map(function (r) { return { id: r[0], glyph: r[1], word: r[2], head: !!r[3], art: ART[r[0]] || 'card.zy.' + r[0] }; });
  // the ten groups: a small family of sounds is never split (three to a group is fine)
  var groups = [
    ['b', 'p', 'm', 'f'], ['d', 't', 'n', 'l'], ['g', 'k', 'h'], ['j', 'q', 'x'], ['zh', 'ch', 'sh', 'r'], ['z', 'c', 's'],
    ['i', 'u', 'yu', 'er'], ['a', 'o', 'e', 'eh'], ['ai', 'ei', 'ao', 'ou'], ['an', 'en', 'ang', 'eng']
  ];
  // the same picture twice (a cup; a car), so never two choices of one question
  var conflicts = [['b', 'ei'], ['q', 'ch']];

  return { id: 'zhuyin', prefix: 'zy', dir: 'assets/audio/zh-TW/zhuyin/', symbols: symbols, groups: groups, conflicts: conflicts };
});
