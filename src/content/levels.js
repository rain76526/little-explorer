/* Level content for the round engine (phase 1). Content only: ids, candidates, slots, the answer rule and
   the voice ids; no rules (src/game/round.js) and no save knowledge (src/domain). A level id must be a
   valid <taskId>.L1..L4 id (src/domain/tasks.js); what a level contains may change, its id may not.
   Content: math.count.fruit.L1 to L4 (levels-fruit.js), logic.pattern.abab.L1 to L4 (levels-logic.js), and
   three story levels marked provisional: the three V0.1 questions, only so the story area stays
       playable until the real story levels exist.
   Classic script: window.LE.levels and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { logic: require('./levels-logic.js'), fruit: require('./levels-fruit.js') } : { logic: root.LE.levelsLogic, fruit: root.LE.levelsFruit };
  var api = factory(deps.logic, deps.fruit);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levels = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (logic, fruit) {
  'use strict';

  function story(levelId, title, question, options, correct) {
    return {
      levelId: levelId,
      title: title,
      provisional: true,
      prompt: question,
      items: options.map(function (label, i) { return { id: 'o' + i, kind: i === correct ? 'right' : 'wrong-' + i, glyph: '', label: label, voice: levelId + '.option.' + i }; }),
      slots: [{ id: 'answer', capacity: 1, min: 1, glyph: '❓' }],
      answer: { type: 'one-of', slot: 'answer', kinds: ['right'] },
      voice: {
        instruction: levelId + '.instruction',
        complete: 'common.complete-choice',
        correct: 'common.correct',
        hints: ['common.hint.think-1', 'common.hint.think-2']
      }
    };
  }

  var LEVELS = {};
  function add(level) { LEVELS[level.levelId] = Object.freeze(level); }

  add(story('story.sequence.wash-hands.L1', '小熊故事屋', '小熊先洗手，再拿盤子，最後吃蛋糕。第一件事是什麼？', ['吃蛋糕', '洗手', '拿盤子'], 1));
  add(story('story.social.help-friend.L1', '小熊故事屋', '小兔看到朋友跌倒了。牠可以怎麼做？', ['笑牠', '走開', '問牠還好嗎'], 2));
  add(story('story.cause-effect.grow-plant.L1', '小熊故事屋', '小狐狸種下種子，每天澆水。後來長出了什麼？', ['小植物', '石頭', '鞋子'], 0));

  fruit.LEVELS.forEach(add);
  logic.LEVELS.forEach(add);

  function get(levelId) { return typeof levelId === 'string' && Object.prototype.hasOwnProperty.call(LEVELS, levelId) ? LEVELS[levelId] : null; }
  function has(levelId) { return get(levelId) !== null; }
  function ids() { return Object.keys(LEVELS); }

  return { get: get, has: has, ids: ids };
});
