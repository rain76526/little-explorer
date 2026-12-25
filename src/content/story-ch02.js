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
        problem: ['我是狐狸橘尾。', '森林的朋友{friendName}和朋友們還坐在小火車上，可是回家的路斷掉了。'],
        request: ['軌道上的圖紋缺了一塊，火車不知道下一站往哪裡走。', '可以請你幫我找下一個圖紋，讓大家回家嗎？'],
        point: ['請看火車前面的圖紋。', '紅色、藍色、紅色、藍色輪流出現，請找出下一個該接的圖紋，放到軌道上。'],
        finish: '接好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '慢慢看，紅色、藍色要輪流走，下一張要換另一種顏色。',
        complete: ['接好了！', '火車找到回家的路了，村民們可以出發了。', '謝謝你。']
      }),
      story(2, P + 'L2', 'forest.bridge', {
        thumb: 'card.ch02.bridge',
        vars: { bridgeGapCount: counts.numWord(BRIDGE_HOLES) },
        problem: ['森林的朋友{friendName}走到橋邊，卻過不了河。', '橋中間有{bridgeGapCount}個洞，回家的藍色小路就在另一邊。'],
        request: ['可以請你幫我把橋洞補好嗎？', '橋接起來，大家就能走回自己的家了。'],
        point: ['請看每個橋洞兩邊的圖紋，把和洞邊圖紋接得上的卡放進去。'],
        finish: '補好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先看看洞旁邊的圖案，再找能和兩邊接起來的那張卡。',
        complete: ['橋接起來了！', '他可以走回家了。', '謝謝你。']
      }),
      story(3, P + 'L3', 'forest.entrance', {
        thumb: 'card.ch02.basket-food',
        problem: ['森林的朋友{friendName}找不到回家的地圖，因為動物、食物和工具全都混在一起。'],
        request: ['如果圖卡不分開，大家就找不到自己的路。', '可以請你幫我把每張圖送回自己的家嗎？'],
        point: ['請看三個圖案籃子，把動物、食物和工具放到相同圖案的籃子裡。'],
        finish: '分好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '看清楚圖案，再把它送回同一家的籃子。',
        complete: ['地圖露出來了！', '他找到回家的路了。', '謝謝你。']
      }),
      story(4, P + 'L4', 'forest.fireflies', {
        thumb: 'card.ch02.firefly',
        vars: { fireflyCount: counts.numWord(LIGHTS) },
        problem: ['天黑了，{fireflyCount}隻螢火蟲找不到回家的路，只能停在路口等著。'],
        request: ['我剛才看過幾道光，可是方向記混了。', '可以請你幫我記住光路，再帶螢火蟲回家嗎？'],
        point: ['請看螢火蟲和箭頭，記住光亮過的方向，再把螢火蟲送到那條路。'],
        finish: '找到了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先看光往哪裡走，再陪螢火蟲一起走。',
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
        { id: 'npc.fox.ch02.reward.03', text: '藍色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor', hold: 6 },
        { id: 'npc.fox.ch02.reward.04', text: '下一道黃色的光，從故事屋傳來。', pose: 'talk', speaker: 'mayor', hold: 6 }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);

  return { DEF: DEF, LINES: built.lines, chapter: chapter, FRIENDS: FRIENDS, PENDING: PENDING };
});
