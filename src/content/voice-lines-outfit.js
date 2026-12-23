/* The lines of the choosing screen and the wardrobe. None of these is recorded yet, so every line below is "pending" and
   falls back to speech synthesis; they are added to the main voice list with register().
   Classic script: window.LE.voiceLinesOutfit and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesOutfit = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'outfit.pick.title': '選一位探險家',
    'outfit.pick.hint': '再點一下，就是這一位。',
    'outfit.pick.done': '好，我們出發吧！',
    'outfit.girl': '女孩探險家',
    'outfit.boy': '男孩探險家',
    'outfit.explorer': '探險家',
    'outfit.princess-a': '公主服 A',
    'outfit.princess-b': '公主服 B',
    'outfit.prince-a': '王子服 A',
    'outfit.prince-b': '王子服 B',
    'common.wardrobe': '衣櫃',
    'outfit.wardrobe.hint': '點一件衣服，穿上它。想換成另一位探險家，就按藍色框、有小人的那顆。',
    'outfit.swap.title': '想換成哪一位探險家？',
    'outfit.swap.now.girl': '你現在是女孩探險家。',
    'outfit.swap.now.boy': '你現在是男孩探險家。',
    'outfit.swap.current': '你現在就是這一位。',
    'outfit.swap.cancel': '不想換，就按藍色、往左的箭頭。',
    'outfit.swap.stay': '好，不換了。',
    'outfit.swap.done': '換好了！',
    'ui.outfit.bought': '買好了，已經換上！',
    'ui.outfit.worn': '換好了。',
    'ui.outfit.removed': '換回探險家的衣服了。',
    'ui.outfit.short': '金幣還不夠，還差 {n} 枚。',
    'ui.outfit.nosave': '目前存檔無法使用，暫時不能買或換衣服。'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
