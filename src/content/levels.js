/* Level content for the round engine (phase 1). Content only: ids, candidates, slots, the answer rule and
   the voice ids; no rules (src/game/round.js) and no save knowledge (src/domain). A level id must be a
   valid <taskId>.L1..L4 id (src/domain/tasks.js); what a level contains may change, its id may not.
   Phase 1 has three kinds of content:
     - math.count.fruit.L1 and logic.pattern.abab.L1: the first levels, written from the 20-level spec.
     - three story levels marked provisional: the three V0.1 questions, only so the story area stays
       playable until the real story levels exist.
   Classic script: window.LE.levels and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levels = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function apples(n) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push({ id: 'apple-' + i, kind: 'apple', glyph: '🍎', label: '紅蘋果', voice: 'item.apple' });
    return out;
  }

  function gem(color, glyph, label) {
    return { id: 'gem-' + color, kind: color, glyph: glyph, label: label, voice: 'item.gem.' + color };
  }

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

  add({
    levelId: 'math.count.fruit.L1',
    title: '兔子的水果商店',
    prompt: '兔子要三顆蘋果。把蘋果放進籃子，排好後按完成。',
    items: apples(6),
    slots: [{ id: 'basket', capacity: 3, min: 3, glyph: '🧺' }],
    answer: { type: 'count', slot: 'basket', equals: 3, kind: 'apple' },
    voice: {
      instruction: 'math.count.fruit.L1.instruction',
      complete: 'math.count.fruit.L1.complete',
      correct: 'math.count.fruit.L1.correct',
      hints: ['math.count.fruit.L1.hint.1', 'math.count.fruit.L1.hint.2']
    }
  });

  add({
    levelId: 'logic.pattern.abab.L1',
    title: '狐狸的智慧森林',
    prompt: '寶石火車要照規律走。紅、藍、紅、藍，下一顆是什麼？',
    sequence: ['🔴', '🔵', '🔴', '🔵'],
    items: [gem('red', '🔴', '紅色寶石'), gem('blue', '🔵', '藍色寶石'), gem('yellow', '🟡', '黃色寶石'), gem('green', '🟢', '綠色寶石')],
    slots: [{ id: 'gap', capacity: 1, min: 1, glyph: '❓' }],
    answer: { type: 'one-of', slot: 'gap', kinds: ['red'] },
    voice: {
      instruction: 'logic.pattern.abab.L1.instruction',
      complete: 'logic.pattern.abab.L1.complete',
      correct: 'logic.pattern.abab.L1.correct',
      hints: ['logic.pattern.abab.L1.hint.1', 'logic.pattern.abab.L1.hint.2']
    }
  });

  add(story('story.sequence.wash-hands.L1', '小熊故事屋', '小熊先洗手，再拿盤子，最後吃蛋糕。第一件事是什麼？', ['吃蛋糕', '洗手', '拿盤子'], 1));
  add(story('story.social.help-friend.L1', '小熊故事屋', '小兔看到朋友跌倒了。牠可以怎麼做？', ['笑牠', '走開', '問牠還好嗎'], 2));
  add(story('story.cause-effect.grow-plant.L1', '小熊故事屋', '小狐狸種下種子，每天澆水。後來長出了什麼？', ['小植物', '石頭', '鞋子'], 0));

  var STORY_LEVELS = ['story.sequence.wash-hands.L1', 'story.social.help-friend.L1', 'story.cause-effect.grow-plant.L1'];
  var FIRST = { math: 'math.count.fruit.L1', logic: 'logic.pattern.abab.L1' };

  function get(levelId) { return typeof levelId === 'string' && Object.prototype.hasOwnProperty.call(LEVELS, levelId) ? LEVELS[levelId] : null; }
  function ids() { return Object.keys(LEVELS); }

  // The level a visit to an area starts: the first level of the only task (math, logic), or a random
  // story level (rng() in [0,1)). There is no level choice screen yet.
  function startLevelFor(area, rng) {
    if (FIRST[area]) return FIRST[area];
    if (area === 'story') return STORY_LEVELS[Math.floor((rng || Math.random)() * STORY_LEVELS.length) % STORY_LEVELS.length];
    return null;
  }

  return { get: get, ids: ids, startLevelFor: startLevelFor, STORY_LEVELS: STORY_LEVELS };
});
