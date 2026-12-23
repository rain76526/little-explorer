/* Sentences for the six wisdom gems and the wisdom tree, for a child who cannot read: what she found, what the tree needs,
   what to press. Short, spoken, one idea each, no numbers. None is recorded yet, so every line is "pending" and falls back to
   speech synthesis; they are added to the main voice list with register().
   scene.reward.gem.<gem> is the sentence the NPC / the reward scene says when a gem is earned (the id is agreed with the
   scene screens); gem.name.<gem> is just the name. Classic script: window.LE.voiceLinesGems and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesGems = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'scene.reward.gem.math': '你得到了數學寶石！',
    'scene.reward.gem.cognition': '你得到了認知寶石！',
    'scene.reward.gem.language': '你得到了語文寶石！',
    'scene.reward.gem.social': '你得到了社交寶石！',
    'scene.reward.gem.nature': '你得到了自然寶石！',
    'scene.reward.gem.creative': '你得到了創作寶石！',
    'gem.name.math': '數學寶石',
    'gem.name.cognition': '認知寶石',
    'gem.name.language': '語文寶石',
    'gem.name.social': '社交寶石',
    'gem.name.nature': '自然寶石',
    'gem.name.creative': '創作寶石',
    'ui.gems.none': '還沒有寶石，去玩遊戲找找看。',
    'ui.gems.have': '你找到的寶石有',
    'ui.gems.tap': '點一下，去看智慧之樹。',
    'ui.tree.title': '智慧之樹',
    'ui.tree.locked': '寶石還沒找齊，繼續去玩。',
    'ui.tree.ready': '寶石都找到了！按發光的按鈕。',
    'ui.tree.done': '智慧之樹亮起來了！太棒了！',
    'ui.tree.again': '智慧之樹亮著，真漂亮。',
    'ui.tree.nosave': '現在不能存檔，先不能點。'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
