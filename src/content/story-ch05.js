/* Chapter 5, the nature farm: 山羊阿禾的自然農場 (the green gem). The words are Ryder's final script, word for word (the same words are in
   tests/unit/story-ch05.test.js, which compares them). Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？). None is
   recorded yet (speech synthesis). {seedName} = 小種子 and {weatherName} = 大晴天 (the level's data: the sky of level 4 is the sunny one).
   奶油's one line per level is the story's `hints.wrong`. Registers the chapter and the farm scene when loaded (index.html loads it when the
   chapter goes live). Classic script: window.LE.storyCh05 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), levels: require('./levels-ch05.js'), scenes: require('./scenes.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, levels: root.LE.levelsCh05, scenes: root.LE.scenes };
  var api = factory(deps.voiceLines, deps.stories, deps.levels, deps.scenes);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh05 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, levels, scenes) {
  'use strict';

  var P = 'story.farm.care-life.';
  var SEED = '小種子', WEATHER = '大晴天';

  function part(n, name, role, pose, texts) {
    return texts.map(function (t, i) {
      var l = { id: 'npc.goat.c5m0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose };
      if (role) l.role = role;
      return l;
    });
  }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  var CARDS = ['card.ch05.watering-can', 'card.grow-plant.flower', 'card.ch05.care-leaf', 'card.ch05.sun-hat'];   // the picture of each level's card in the list
  function story(n, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    return {
      id: id, levelId: P + 'L' + n, vars: def.vars || {}, holdPose: def.holdPose, card: CARDS[n - 1],
      entry: entry, replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: { wrong: { id: 'npc.goat.c5m0' + n + '.hint.wrong', text: def.wrong, pose: 'wonder' } },
      place: []
    };
  }

  var DEF = {
    id: 'ch05', area: 'farm', npcId: 'goat', gemId: 'nature', helper: 'butter',
    stories: [
      story(1, 'farm.thirsty-seed', {
        holdPose: 'wonder',   // the goat looks puzzled at the dry seed until the level is won (the sad faces are the bird's)
        vars: { seedName: SEED },
        problem: ['我是山羊阿禾。', '農場的風把水壺吹到一邊，{seedName}躺在乾乾的土裡。'],
        request: ['土一直乾著，{seedName}就長不大。', '可以請你幫我找到水壺，陪我替它澆水嗎？'],
        point: ['你看{seedName}旁邊乾乾的土，找找水壺在哪裡。'],
        finish: '水澆好了，就碰一碰綠色勾勾吧。',
        wrong: '慢慢看喔，乾乾的土，小種子是不是想喝水呀？',
        complete: ['土變濕了，{seedName}可以在土裡長大了。', '真是感謝你。']
      }),
      story(2, 'farm.seed-to-flower', {
        holdPose: 'wonder',
        vars: { seedName: SEED },
        problem: ['風把{seedName}長大的圖卡吹散了，我記不起來它先喝水，還是先長出花。'],
        request: ['可以請你陪我把{seedName}長大的圖排回去嗎？', '排好以後，我們就知道它怎麼慢慢長大了。'],
        point: ['你看五張{seedName}長大的圖，想一想，哪一張最先發生？'],
        finish: '{seedName}的故事排好了，就碰一碰綠色勾勾吧。',
        wrong: '想一想喔，哪一張最先發生呀？再一張一張往後排。',
        complete: ['小花開了！', '我們看見{seedName}一步一步長大了。', '真是感謝你。']
      }),
      story(3, 'farm.plant-needs', {
        problem: ['農場裡有三株植物需要幫忙。', '有的土乾了，有的地方太暗，還有一片葉子被小蟲咬了。'],
        request: ['可以請你幫我看看每株植物需要什麼嗎？', '找到對的方法，植物才會慢慢變好。'],
        point: ['你看每株植物的樣子，找出它需要的水、陽光或照顧葉子的圖。'],
        finish: '植物的幫忙找好了，就碰一碰綠色勾勾吧。',
        wrong: '咦，這株植物哪裡不舒服呀？我們找找能幫助它的圖。',
        complete: ['你找對方法了！', '植物喝到水、看見陽光，葉子也有人照顧了。', '真是感謝你。']
      }),
      story(4, 'farm.safe-day', {
        vars: { weatherName: WEATHER },
        problem: ['今天是{weatherName}，農場的衣服被風吹混了，小動物也在等大家準備好一起回家。'],
        request: ['可以請你幫我挑一件適合今天的衣服嗎？', '穿好以後，我們就沿著安全腳印走回家。'],
        point: ['你看看天空，今天太陽好大。', '小動物出門要戴什麼，才不會曬傷？'],
        finish: '適合的衣服找到了，就碰一碰綠色勾勾吧。',
        wrong: '你看看今天的天氣嘛。出門要穿戴什麼，身體才不會不舒服呀？',
        complete: ['小動物戴好帽子了，可以安心回家了。', '真是感謝你。']
      })
    ],
    transitions: {
      start: [], problem: [],
      reward: [
        { id: 'npc.goat.ch05.reward.01', text: '謝謝你，農場的種子、植物和小動物都得到照顧了。', pose: 'happy' },
        { id: 'npc.goat.ch05.reward.02', text: '這顆綠寶石送給你吧。', pose: 'talk' },
        { id: 'npc.goat.ch05.reward.03', text: '綠色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor' }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);
  // the place of the chapter: the farm (the goat 阿禾; her head picture stands in for the map portrait, which the map does not need)
  if (!scenes.get('farm')) scenes.register(scenes.make('farm', 'farm', 'goat', '山羊阿禾', 'right', 'npc.goat.head.talk', null, 'npc.logic.pick'));   // no greeting of its own: the script has none, so the generic 'which level' line is used (as in the garden)

  return { DEF: DEF, LINES: built.lines, chapter: chapter, SEED: SEED, WEATHER: WEATHER };
});
