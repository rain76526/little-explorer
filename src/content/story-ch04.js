/* Chapter 4, the garden: 小鳥小羽的友誼花園 (the pink gem). The words are Ryder's final script, word for word (the same words are in
   tests/unit/story-ch04.test.js, which compares them); when the script changes, this file and that test change and nothing else.
   Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？). None is recorded yet: every line is pending (speech synthesis).
   {names} are filled in when the chapter is built: {guestCount} from the LEVELS (never typed in here), {friendName} from the FRIENDS table
   below. The helper's line (奶油) for a wrong answer is the story's `hints.wrong`: the one sentence said for any mistake.
   What a level says by itself (its instruction, complete and correct lines) is NOT said in a story: the story's lines replace them.
   The chapter is played at the map place `garden` (the bird's garden); its four levels are the task story.garden.help-friends.
   Classic script: window.LE.storyCh04 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), counts: require('./story-counts.js'), levels: require('./levels-ch04.js'), scenes: require('./scenes.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, counts: root.LE.storyCounts, levels: root.LE.levelsCh04, scenes: root.LE.scenes };
  var api = factory(deps.voiceLines, deps.stories, deps.counts, deps.levels, deps.scenes);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh04 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, counts, levels, scenes) {
  'use strict';

  var P = 'story.garden.help-friends.';
  // The garden friend who is asked in story 3 ({friendName}), always the animal and the name together. This is the ONE place for the names.
  // A name that says 待定 (PENDING) makes tests/unit/story-ch04.test.js fail, so a placeholder cannot go live by accident.
  var PENDING = '待定';
  var FRIENDS = {
    'garden.feeling': '貓咪圓圓'
  };

  // the number of the script is the LEVEL's (the plates of the last level)
  function level(id) { return levels.LEVELS.filter(function (l) { return l.levelId === id; })[0]; }
  var GUESTS = level(P + 'L4').slots.length;

  // lines of one part: ids are npc.bird.m0<n>.<part>.<01..>
  function part(n, name, role, pose, texts) {
    return texts.map(function (t, i) {
      return { id: 'npc.bird.m0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose, role: role };
    });
  }
  function helper(n, text) { return { id: 'npc.bird.m0' + n + '.hint.wrong', text: text, pose: 'wonder', speaker: 'butter' }; }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  // one story: the sentences said on coming in (problem, request, point, finish), after a win, and the helper's line for a wrong answer
  function story(n, levelId, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', def.problemPose || 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    var vars = Object.assign({}, FRIENDS[id] ? { friendName: FRIENDS[id] } : {}, def.vars || {});
    return {
      id: id, levelId: levelId, vars: vars, thumb: def.thumb, holdPose: def.holdPose,
      entry: entry,
      replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: { wrong: helper(n, def.wrong) },
      place: []
    };
  }

  var DEF = {
    id: 'ch04', area: 'garden', npcId: 'bird', gemId: 'social', helper: 'butter',
    stories: [
      story(1, P + 'L1', 'garden.help', {
        thumb: 'card.help-friend.adult-help',
        holdPose: 'hurt',   // the bird sits holding her knee until the level is won
        problem: ['我是小鳥小羽。', '我剛剛跌倒了，膝蓋碰到地上，現在痛痛的。', '我有點害怕，不知道該先請誰來幫我。'],
        request: ['可以請你陪我找出先後順序嗎？', '先有人陪著我，再請大人來看看膝蓋，我就安心了。'],
        point: ['請看這兩張幫忙圖，先找陪伴，再找可以幫忙的大人。'],
        finish: '排好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先陪小羽坐好，再去找大人。',
        complete: ['謝謝你陪著我，我知道要怎麼找大人了。']
      }),
      story(2, P + 'L2', 'garden.swing', {
        thumb: 'card.ch04.turn-playing',
        problem: ['我和村民朋友都想玩鞦韆，大家一起跑到前面，就不知道誰要先玩了。'],
        request: ['如果大家一起擠過去，就會撞在一起。', '可以請你幫我們排好隊，讓大家一個一個輪流玩嗎？'],
        point: ['請看鞦韆前的隊伍圖，先找正在玩的人，再排下一位村民。'],
        finish: '排好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '一個人玩完，就換下一個人。',
        complete: ['大家排好了，每個人都等得到自己玩鞦韆的時候。', '謝謝你。']
      }),
      story(3, P + 'L3', 'garden.feeling', {
        thumb: 'card.ch04.sad-company',
        holdPose: 'sad',   // crying over the wet painting: her face is the clue, so it does not change until the level is won
        problem: ['我的畫被風吹濕了，我看著它，心裡很難過。', '花園的朋友{friendName}問我怎麼了，可是我不知道怎麼說。'],
        request: ['可以請你看看我的表情，幫我找一張說出難過心情、也能陪陪我的圖嗎？'],
        point: ['請看我的臉和翅膀，找一張能說出我心情的圖。'],
        finish: '選好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '看小羽的表情，再找能陪陪她的話。',
        complete: ['謝謝你聽懂我的心情，我可以好好告訴他了。']
      }),
      story(4, P + 'L4', 'garden.snacks', {
        thumb: 'card.ch04.flower-snack',
        vars: { guestCount: counts.numWord(GUESTS) },
        problem: ['我準備了花朵點心，可是{guestCount}位村民還沒有分到點心，大家都在等著。'],
        request: ['可以請你幫我把點心一樣一樣分到每個餐盤嗎？', '這樣大家就能坐在一起吃。'],
        point: ['請看{guestCount}個小餐盤，從第一位村民開始，每個餐盤放一份點心。'],
        finish: '分好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '一個餐盤一份，再看看下一位村民。',
        complete: ['每位村民都有點心了，大家可以一起分享。', '謝謝你。']
      })
    ],
    // the end of the chapter: the thanks and the gem handed over, then the mayor: the pink light is back on the tree and where the next one waits
    // hold = seconds at least. There are no pictures of its own: the ceremony draws the garden, the bird, the gem and the tree.
    transitions: {
      start: [],
      problem: [],
      reward: [
        { id: 'npc.bird.ch04.reward.01', text: '謝謝你，花園裡的村民又一起笑了。', pose: 'happy', hold: 6 },
        { id: 'npc.bird.ch04.reward.02', text: '這顆粉紅寶石送給你吧。', pose: 'talk', hold: 6 },
        { id: 'npc.bird.ch04.reward.03', text: '粉紅色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor', hold: 6 },
        { id: 'npc.bird.ch04.reward.04', text: '還有兩道光，正等著我們去幫忙。', pose: 'talk', speaker: 'mayor', hold: 6 },
        { id: 'npc.bird.ch04.reward.05', text: '下一站是農場的綠色小路。', pose: 'talk', speaker: 'mayor', hold: 6 }
      ],
      end: []
    }
  };

  // the place: the garden, the bird standing on the right (the garden picture has the swing at the right and the table at the left of its middle;
  // the cards use the side away from her). The chapter's own lines are said by the story, so the place has no greeting of its own (intro is null:
  // the 'which level' sentence is said once, as the question; scene.js only says it when a child comes to the list of levels).
  var made = scenes.make('garden', 'garden', 'bird', '小鳥小羽', 'right', 'npc.bird.head.talk', null, 'npc.logic.pick');
  var scene = scenes.register(Object.freeze(Object.assign({}, made, { npc: Object.freeze(Object.assign({}, made.npc, { poses: Object.freeze(Object.assign({}, made.npc.poses, { hurt: 'npc.bird.hurt', sad: 'npc.bird.sad' })), heads: Object.freeze(Object.assign({}, made.npc.heads, { hurt: 'npc.bird.head.puzzled', sad: 'npc.bird.head.puzzled' })) })) })));

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);

  return { DEF: DEF, LINES: built.lines, chapter: chapter, scene: scene, FRIENDS: FRIENDS, PENDING: PENDING };
});
