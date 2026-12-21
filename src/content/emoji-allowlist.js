/* Emoji the game may use. Each entry is [character, Emoji version it first appeared in, meaning].
   Older devices (Windows 10 before 2019, iOS before 12, Android before 8) draw newer emoji as an empty box, so the
   unit test refuses anything newer than MAX_EMOJI_VERSION and anything that is not listed here. A picture that is not
   on this list goes in as an inline SVG instead (src/content/glyphs.js). The variation selector U+FE0F is ignored. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.emojiAllowlist = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var MAX_EMOJI_VERSION = 5.0;
  var LIST = [
    ['🍎', 1.0, '蘋果'],
    ['🍌', 1.0, '香蕉'],
    ['🍃', 1.0, '葉子'],
    ['🗄', 0.7, '檔案櫃'],
    ['❓', 1.0, '問號'],
    ['🚰', 1.0, '水龍頭'],
    ['💦', 1.0, '水花'],
    ['1️⃣', 0.6, '數字方塊 1'],
    ['2️⃣', 0.6, '數字方塊 2'],
    ['3️⃣', 0.6, '數字方塊 3'],
    ['4️⃣', 0.6, '數字方塊 4'],
    ['5️⃣', 0.6, '數字方塊 5'],
    ['6️⃣', 0.6, '數字方塊 6'],
    ['👕', 1.0, '衣服'],
    ['🙌', 1.0, '舉手'],
    ['🥖', 3.0, '麵包'],
    ['🚿', 1.0, '蓮蓬頭'],
    ['🚱', 1.0, '不可飲用'],
    ['😆', 1.0, '大笑'],
    ['🏃', 1.0, '跑'],
    ['💬', 1.0, '對話'],
    ['🚂', 1.0, '火車（玩具）'],
    ['👩‍🏫', 4.0, '老師'],
    ['💨', 1.0, '風'],
    ['👣', 1.0, '腳印'],
    ['🏁', 1.0, '終點旗'],
    ['💪', 1.0, '力氣'],
    ['🙈', 1.0, '摀眼'],
    ['🤝', 3.0, '握手'],
    ['😢', 1.0, '哭'],
    ['🤕', 1.0, '受傷'],
    ['🙂', 1.0, '微笑'],
    ['🤗', 1.0, '擁抱'],
    ['😭', 1.0, '大哭'],
    ['💧', 1.0, '水滴'],
    ['🌑', 1.0, '黑夜'],
    ['⛏', 5.0, '鏟子'],
    ['🌧', 0.7, '下雨'],
    ['🌰', 0.6, '種子'],
    ['👉', 0.6, '指向'],
    ['✨', 0.6, '閃亮'],
    ['🌱', 0.6, '小芽'],
    ['🌿', 1.0, '草'],
    ['🤚', 3.0, '手掌'],
    ['☀', 0.6, '太陽'],
    ['🏜', 0.7, '沙漠'],
    ['🐛', 0.6, '蟲'],
    ['🌸', 0.6, '花'],
    ['🌈', 0.6, '彩虹'],
    ['⭐', 0.6, '星星'],
    ['☁', 0.6, '雲'],
    ['⚪', 0.6, '白圓'],
    ['🌞', 1.0, '太陽臉'],
    ['🌙', 0.6, '月亮'],
    ['🌟', 0.6, '亮星'],
    ['🌻', 0.6, '向日葵'],
    ['💐', 1.0, '花束'],
    ['🖼', 0.7, '相框'],
    ['⬜', 5.0, '白方塊'],
    ['💰', 0.6, '錢袋'],
    ['★', 0.0, '黑星（文字符號）'],
    ['🏅', 1.0, '獎牌'],
    ['▫', 0.6, '小方塊'],
    ['✔', 0.6, '勾'],
    ['⚠', 0.6, '警告'],
    ['🔒', 0.6, '鎖'],
    ['🔈', 0.7, '小喇叭'],
    ['👇', 0.6, '向下'],
    ['🏡', 0.6, '房子'],
    ['🔊', 0.6, '大喇叭'],
    ['🏫', 0.6, '學校（老師組合內）']
  ];
  function strip(g) { return String(g).replace(/\uFE0F/g, ''); }
  function has(g) { var k = strip(g); return LIST.some(function (e) { return strip(e[0]) === k; }); }
  return { MAX_EMOJI_VERSION: MAX_EMOJI_VERSION, list: LIST, has: has, strip: strip };
});
