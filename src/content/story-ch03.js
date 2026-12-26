/* Chapter 3, the story house: 熊熊棕棕的故事屋 (the yellow gem). The words are Ryder's final script, word for word (the same words are in
   tests/unit/story-ch03.test.js, which compares them); when the script changes, this file and that test change and nothing else.
   Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？). None is recorded yet: every line is pending (speech synthesis).
   {friendName} is each story's own friend (VILLAGERS below, the one place for the names); {storyCardCount} comes from the level's slots.
   奶油's one line per level is the story's `hints.wrong` (said for any wrong answer, by the chapter's helper, butter).
   The chapter is only data: it exists for the child once this file is loaded (it registers itself; index.html loads it after chapter 2 is live).
   Classic script: window.LE.storyCh03 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), counts: require('./story-counts.js'), levels: require('./levels-ch03.js'), scenes: require('./scenes.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, counts: root.LE.storyCounts, levels: root.LE.levelsCh03, scenes: root.LE.scenes };
  var api = factory(deps.voiceLines, deps.stories, deps.counts, deps.levels, deps.scenes);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh03 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, counts, levels, scenes) {
  'use strict';

  var P = 'story.storyhouse.complete-stories.';
  // the friend of each story ({friendName}), always the animal and the name together
  var VILLAGERS = { 'storyhouse.wash': '', 'storyhouse.door': '貓頭鷹咕咕', 'storyhouse.rain': '烏龜慢慢', 'storyhouse.train': '小豬嘟嘟' };
  var slotsOf = function (n) { return levels.LEVELS[n - 1].slots.length; };

  function part(n, name, role, pose, texts) {
    return texts.map(function (t, i) {
      var l = { id: 'npc.bear.c3m0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose };
      if (role) l.role = role;
      return l;
    });
  }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  var CARDS = ['card.wash-hands.wash', 'card.ch03.frog', 'card.ch03.umbrella-home', 'card.ch03.train-arrive'];   // the picture of each level's card in the list
  function story(n, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    var vars = VILLAGERS[id] ? { friendName: VILLAGERS[id] } : {};
    if (def.vars) Object.assign(vars, def.vars);
    return {
      id: id, levelId: P + 'L' + n, vars: vars, card: CARDS[n - 1],
      entry: entry,
      replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: { wrong: { id: 'npc.bear.c3m0' + n + '.hint.wrong', text: def.wrong, pose: 'wonder' } },
      place: []
    };
  }

  var DEF = {
    id: 'ch03', area: 'story', npcId: 'bear', gemId: 'language', helper: 'butter',
    stories: [
      story(1, 'storyhouse.wash', {
        problem: ['我是熊熊棕棕。', '我準備了香香的點心，可是我的手還沾著泥土，不能直接拿點心來吃。'],
        request: ['可以請你陪我把手洗乾淨嗎？', '請把洗手圖排好，讓我們知道先做什麼、再做什麼。'],
        point: ['請看洗手台旁的圖卡，先找水龍頭那一張，再把搓泡泡和沖乾淨接在後面。'],
        finish: '排好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先開水，再搓一搓，最後把泡泡沖乾淨。',
        complete: ['手洗乾淨了！', '現在可以安心吃點心。', '謝謝你。']
      }),
      story(2, 'storyhouse.door', {
        problem: ['門外的朋友在敲門，可是我還看不見他。', '門邊的聲音圖卡也混在一起了。'],
        request: ['可以請你陪我聽一聽，找出門外的村民嗎？', '找到他的圖，故事屋就能開門了。'],
        point: ['請聽門外的聲音，再把聲音放到相同的動物圖旁邊。'],
        finish: '找到後，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '再聽一次，找和聲音一樣的朋友。',
        complete: ['找到啦！', '原來是{friendName}，他可以進故事屋了。', '謝謝你。']
      }),
      story(3, 'storyhouse.rain', {
        vars: { storyCardCount: counts.numWord(slotsOf(3)) },
        problem: ['雨天故事的圖卡散開了，故事屋的朋友{friendName}找不到自己的小雨傘，也不知道接下來要往哪裡走。'],
        request: ['可以請你幫我把{storyCardCount}張故事圖排回去嗎？', '排好以後，我們就知道事情是怎麼發生的了。'],
        point: ['請看雨天圖卡，先找天空變黑的那一張，再看看下一張發生什麼事。'],
        finish: '排好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '想一想，哪一張是最先發生的事？',
        complete: ['故事接回來了！', '他找到小雨傘，也知道要怎麼回家了。', '謝謝你。']
      }),
      story(4, 'storyhouse.train', {
        problem: ['小火車的聲音和圖卡分開了，故事屋的朋友{friendName}只聽到火車聲，卻看不懂故事接下來發生什麼事。'],
        request: ['可以請你和我把火車故事接回來嗎？', '找到出發、行進和到站的圖，大家就能聽完整個故事。'],
        point: ['請看桌上的小火車圖，先找火車出發，再接上火車到站的畫面。'],
        finish: '接好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '聽見火車聲，就找牠正在做的事。',
        complete: ['火車到站了！', '他也聽懂故事了。', '謝謝你。']
      })
    ],
    // the end of the chapter: the thanks and the gem handed over, then the mayor (the three-beat ceremony, src/ui/ceremony-core.js)
    transitions: {
      start: [],
      problem: [],
      reward: [
        { id: 'npc.bear.ch03.reward.01', text: '謝謝你，故事屋又能把故事好好說完了。', pose: 'happy' },
        { id: 'npc.bear.ch03.reward.02', text: '這顆黃寶石送給你吧。', pose: 'talk' },
        { id: 'npc.bear.ch03.reward.03', text: '黃色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor' },
        { id: 'npc.bear.ch03.reward.04', text: '下一道粉紅色的光，在花園裡等大家。', pose: 'talk', speaker: 'mayor' }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  // registered when this file is loaded (like chapter 1); index.html loads it only when the chapter goes live, after chapter 2
  var chapter = stories.register(built.chapter);

  // the chapter is played at the map place `story` (the bear's story house): the scene of the first version, same pictures and same bear (like chapter 2 at `logic`)

  return { DEF: DEF, LINES: built.lines, chapter: chapter, VILLAGERS: VILLAGERS };
});
