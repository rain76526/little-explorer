/* What the shopkeeper, the fox and the bear say when a child comes in (the scene of each place): who they are and what to
   pick. The level texts themselves (the question, the right-answer line, the hints, the fail line) are the existing ones and
   are said by the same character; only these two sentences per place are new. Short, spoken, no numbers.
   None is recorded yet, so every line is "pending" and falls back to speech synthesis; they are added to the main voice
   list with register(). Classic script: window.LE.voiceLinesNpc and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesNpc = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var LINES = Object.freeze({
    'npc.math.intro': '歡迎光臨！我是兔子商人。',
    'npc.math.pick': '想做哪一關？點一個。',
    'npc.logic.intro': '歡迎來到智慧森林！我是狐狸。',
    'npc.logic.pick': '想做哪一關？點一個。',
    'npc.story.intro': '歡迎來到故事屋！我是小熊老師。',
    'npc.story.pick': '今天聽哪個故事？點一個。'
  });
  var PENDING = Object.freeze(Object.keys(LINES));

  voiceLines.register(LINES);

  return { LINES: LINES, PENDING: PENDING };
});
