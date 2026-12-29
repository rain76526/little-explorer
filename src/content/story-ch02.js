/* Chapter 2, the forest: 狐狸橘尾帶村民回家 (the blue gem). The words are Ryder's final script, word for word (the same words are in
   tests/unit/story-ch02.test.js, which compares them); when the script changes, this file and that test change and nothing else.
   Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？). None is recorded yet: every line is pending (speech synthesis).
   {names} are filled in when the chapter is built: {bridgeGapCount} and {fireflyCount} from the LEVELS (never typed in here), {friendName}
   from the FRIENDS table below. The helper's line (奶油) for a wrong answer is the story's `hints.wrong`: the one sentence said for any mistake.
   What a level says by itself (its instruction, complete and correct lines) is NOT said in a story: the story's lines replace them.
   The chapter is played at the map place `logic` (the fox's forest); its four levels are the task story.forest.return-home.
   Classic script: window.LE.storyCh02 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), counts: require('./story-counts.js'), levels: require('./levels-ch02.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, counts: root.LE.storyCounts, levels: root.LE.levelsCh02 };
  var api = factory(deps.voiceLines, deps.stories, deps.counts, deps.levels);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh02 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, counts, levels) {
  'use strict';

  var P = 'story.forest.return-home.';
  // The forest friend who is helped in a story ({friendName}), always the animal and the name together. This is the ONE place for the names.
  // A name that says 待定 (PENDING) makes tests/unit/story-ch02.test.js fail, so a placeholder cannot go live by accident.
  var PENDING = '待定';
  var FRIENDS = {
    'forest.train': '浣熊啵啵',
    'forest.bridge': '梅花鹿亮亮',
    'forest.entrance': '青蛙呱呱'
  };

  // the numbers of the script are the LEVELS' (the holes of the bridge, the lights of the path)
  function level(id) { return levels.LEVELS.filter(function (l) { return l.levelId === id; })[0]; }
  var BRIDGE_HOLES = level(P + 'L2').slots.length;
  var LIGHTS = level(P + 'L4').memoryPreview.steps.length;

  // lines of one part: ids are npc.fox.m0<n>.<part>.<01..>
  function part(n, name, role, pose, texts) {
    return texts.map(function (t, i) {
      return { id: 'npc.fox.m0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose, role: role };
    });
  }
  function helper(n, text) { return { id: 'npc.fox.m0' + n + '.hint.wrong', text: text, pose: 'wonder', speaker: 'butter' }; }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  // one story: the sentences said on coming in (problem, request, point, finish), after a win, and the helper's line for a wrong answer
  function story(n, levelId, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    var vars = Object.assign({}, FRIENDS[id] ? { friendName: FRIENDS[id] } : {}, def.vars || {});
    return {
      id: id, levelId: levelId, vars: vars, thumb: def.thumb,
      entry: entry,
      replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: { wrong: helper(n, def.wrong) },
      place: []
    };
  }

  var DEF = {
    id: 'ch02', area: 'logic', npcId: 'fox', gemId: 'cognition', helper: 'butter',
    stories: [
      story(1, P + 'L1', 'forest.train', {
        thumb: 'card.ch02.train',
        problem: ['我是狐狸橘尾。', '{friendName}和朋友們還坐在小火車上，可是回家的路斷掉了。'],
        request: ['軌道上的圖紋缺了一塊，火車不知道下一站往哪裡走。', '可以請你幫我找下一個圖紋，讓大家回家嗎？'],
        point: ['請看火車前面的圖紋。', '你看，小火車前面的圓圈，顏色是輪流排的。', '想一想，下一個會是什麼顏色？'],
        finish: '圖紋接好了，就碰一碰綠色勾勾吧。',
        wrong: '慢慢看喔，紅色、藍色要輪流。那下一張，要換什麼顏色呀？',
        complete: ['接好了！', '火車找到回家的路了，村民們可以出發了。', '謝謝你。']
      }),
      story(2, P + 'L2', 'forest.bridge', {
        thumb: 'card.ch02.bridge',
        vars: { bridgeGapCount: counts.numWord(BRIDGE_HOLES) },
        problem: ['{friendName}走到橋邊，卻過不了河。', '橋中間有{bridgeGapCount}個洞，回家的藍色小路就在另一邊。'],
        request: ['可以請你幫我把橋洞補好嗎？', '橋接起來，大家就能走回自己的家了。'],
        point: ['橋上破了{bridgeGapCount}個洞。', '看看洞旁邊的顏色，想一想，洞裡原本是什麼顏色？'],
        finish: '橋洞補好了，就碰一碰綠色勾勾吧。',
        wrong: '你先看看洞的兩邊嘛。哪一張卡，兩邊都接得起來呀？',
        complete: ['橋接起來了！', '{friendName}可以走回家了。', '謝謝你。']
      }),
      story(3, P + 'L3', 'forest.entrance', {
        thumb: 'card.ch02.basket-food',
        problem: ['{friendName}找不到回家的地圖。', '地圖被這些圖卡蓋住了。'],
        request: ['可以請你幫我把圖卡分一分嗎？'],
        point: ['你看，三個籃子上的圖案不一樣。', '想一想，每張圖卡是哪一個籃子的？'],
        finish: '圖卡分好了，就碰一碰綠色勾勾吧。',
        wrong: '看清楚圖案喔。它要回到哪一家的籃子呀？',
        complete: ['我發現地圖了！', '{friendName}找到回家的路了。', '謝謝你。']
      }),
      story(4, P + 'L4', 'forest.fireflies', {
        thumb: 'card.ch02.firefly',
        vars: { fireflyCount: counts.numWord(LIGHTS) },
        problem: ['天黑了，{fireflyCount}隻螢火蟲找不到回家的路，只能停在路口等著。'],
        request: ['箭頭會一個一個亮起來，你要記住它們指哪一邊唷。', '可以請你幫我記住螢火蟲要走的路，再帶牠回家嗎？'],
        point: ['記住了嗎？', '讓每隻螢火蟲都走到對的路上吧。'],
        finish: '螢火蟲回家了，就碰一碰綠色勾勾吧。',
        wrong: '你看，箭頭指著哪個方向呀？我們陪螢火蟲一起走嘛。',
        complete: ['螢火蟲回家了，森林小路也亮起來了。', '謝謝你。']
      })
    ],
    // the end of the chapter: the thanks and the gem handed over, then the mayor: the blue light is back on the tree and where the next one waits
    // hold = seconds at least. There are no pictures of its own: the ceremony draws the forest, the fox, the gem and the tree.
    transitions: {
      start: [],
      problem: [],
      reward: [
        { id: 'npc.fox.ch02.reward.01', text: '謝謝你，村民們都找到回家的路了。', pose: 'happy', hold: 6 },
        { id: 'npc.fox.ch02.reward.02', text: '這顆藍寶石送給你吧。', pose: 'talk', hold: 6 },
        { id: 'npc.fox.ch02.reward.03', text: '藍色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor', hold: 6 }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);

  return { DEF: DEF, LINES: built.lines, chapter: chapter, FRIENDS: FRIENDS, PENDING: PENDING };
});
