/* Chapter 1, the fruit shop: 兔子跳跳的水果日 (the red gem). The words are the script's (SCRIPT-OPENING-CH1.md, 2–6): when the
   script changes, this file changes and nothing else. Numbers in a sentence are{names}filled from the story's own vars (written
   as the words a voice says: 三, not 3); the play lines of the levels themselves (the instructions, hints, answers) are still the
   existing ones of the level (levels-fruit.js). None is recorded yet: every line here is pending (speech synthesis).
   Pictures: stories' `thumb` and the scenes' `image` are ids of assets/art (not drawn yet; a missing one is only a plain scene).
   Classic script: window.LE.storyCh01 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js') } : root.LE;
  var api = factory(deps.voiceLines, deps.stories);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh01 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories) {
  'use strict';

  var P = 'math.count.fruit.';
  var FINISH = '做好了，可以請你按綠色勾勾嗎？';

  // a story's lines: ids are npc.rabbit.<m01..m04>.<part>
  function story(n, levelId, id, vars, thumbs, e, replay, c) {
    var k = 'npc.rabbit.m0' + n + '.';
    return {
      id: id, levelId: levelId, vars: vars, thumb: 'thumb.ch01.m0' + n,
      entry: [
        { id: k + 'entry.problem.01', text: e[0], pose: 'wonder', role: 'problem' },
        { id: k + 'entry.problem.02', text: e[1], pose: 'wonder', role: 'problem' },
        { id: k + 'entry.request', text: e[2], pose: 'talk', role: 'request' },
        { id: k + 'entry.point', text: e[3], pose: 'talk', role: 'point' }
      ],
      replay: [{ id: k + 'replay', text: replay, pose: 'happy' }],
      complete: [
        { id: k + 'complete.thanks', text: c[0], pose: 'happy', role: 'thanks' },
        { id: k + 'complete.result', text: c[1], pose: 'happy', role: 'result' },
        { id: k + 'complete.finish', text: FINISH, pose: 'talk', role: 'finish' }
      ]
    };
  }

  var DEF = {
    id: 'ch01', area: 'math', npcId: 'rabbit', gemId: 'math',
    stories: [
      story(1, P + 'L1', 'math.market.order', { appleCount: '三' }, null,
        ['有客人在等蘋果。', '我們需要{appleCount}顆蘋果。', '可以請你幫我挑出{appleCount}顆嗎？', '你可以看看桌上的蘋果圖。'],
        '可以再幫我送{appleCount}顆嗎？', ['謝謝你，客人收到蘋果了！', '訂單籃裝好了！']),
      story(2, P + 'L2', 'math.market.sort', { basketCount: '兩' }, null,
        ['蘋果和香蕉混在一起。', '我們需要{basketCount}籃水果。', '可以請你幫我分好嗎？', '你可以看看籃子上的水果圖。'],
        '可以再幫我分好水果嗎？', ['謝謝你，大家找到了！', '{basketCount}個水果籃排好了。']),
      story(3, P + 'L3', 'math.market.restock', { targetCount: '六' }, null,
        ['架上的水果還沒排滿。', '我們需要{targetCount}顆蘋果。', '可以請你幫我補滿嗎？', '你可以看看架上的蘋果圖。'],
        '可以再幫我把蘋果排滿嗎？', ['謝謝你，水果架滿了！', '紅蘋果整齊排好了。']),
      story(4, P + 'L4', 'math.market.picnic', { guestCount: '三' }, null,
        ['{guestCount}位朋友準備野餐。', '我們需要{guestCount}份水果。', '可以請你幫我公平分好嗎？', '你可以看看餐盤和水果圖。'],
        '可以再幫大家分好水果嗎？', ['謝謝你，大家能吃飯了！', '大家坐下吃水果了！'])
    ],
    // the scenes between (script 2.1). image = assets/art id (landscape and portrait are told apart by the art manifest); hold = seconds at least
    transitions: {
      start: [
        { id: 'npc.rabbit.ch01.start.01', text: '我的水果被風吹散了。', pose: 'wonder', image: 'transition.ch01.start.01', hold: 5 },
        { id: 'npc.rabbit.ch01.start.02', text: '我找不到要送的水果。', pose: 'wonder', image: 'transition.ch01.start.02', hold: 5 },
        { id: 'npc.rabbit.ch01.start.03', text: '可以請你幫我找嗎？', pose: 'talk', image: 'transition.ch01.start.03', hold: 5 }
      ],
      problem: [
        { id: 'npc.rabbit.ch01.problem.01', text: '水果都混在一起了。', pose: 'wonder', image: 'transition.ch01.problem.01', hold: 5 },
        { id: 'npc.rabbit.ch01.problem.02', text: '可以請你幫我分好嗎？', pose: 'talk', image: 'transition.ch01.problem.02', hold: 5 }
      ],
      // the end of the last story: the result, then the gem handed over, glowing, into the tree
      reward: [
        { id: 'npc.rabbit.ch01.result.thanks', text: '謝謝你，大家都有水果了！', pose: 'happy', image: 'transition.ch01.reward.01', hold: 7 },
        { id: 'npc.rabbit.ch01.reward.take', text: '我有一份禮物要送你。', pose: 'happy', image: 'transition.ch01.reward.02', hold: 5 },
        { id: 'npc.rabbit.ch01.reward.offer', text: '這顆紅寶石送給你。', pose: 'talk', image: 'transition.ch01.reward.03', hold: 6 },
        { id: 'npc.rabbit.ch01.reward.receive', text: '你真的幫上忙了！', pose: 'happy', speaker: 'butter', image: 'transition.ch01.reward.04', hold: 5 },
        { id: 'npc.rabbit.ch01.reward.glow', text: '紅光要回智慧之樹了。', pose: 'happy', image: 'transition.ch01.reward.05', hold: 6 },
        { id: 'npc.rabbit.ch01.reward.tree', text: '紅寶石回到樹上了。', pose: 'talk', speaker: 'mayor', image: 'transition.ch01.reward.06', hold: 7 }
      ],
      end: [
        { id: 'npc.rabbit.ch01.end.01', text: '橘尾正在森林等你。', pose: 'happy', image: 'transition.ch01.end.01', hold: 6 },
        { id: 'npc.rabbit.ch01.end.02', text: '我們沿著藍光走吧。', pose: 'talk', speaker: 'butter', image: 'transition.ch01.end.02', hold: 5 }
      ]
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);

  return { DEF: DEF, LINES: built.lines, chapter: chapter };
});
