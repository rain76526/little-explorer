/* Chapter 6, my home: 奶油和冒險家的新家 (the purple gem). The words are Ryder's final script, word for word (the same words are in
   tests/unit/story-ch06.test.js, which compares them). Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？). None is
   recorded yet (speech synthesis). 奶油 tells every level herself and is also the helper who says the one wrong-answer line (level 1 has none: nothing can
   be wrong there). {shapeCount} = 五 (the chime's parts). {doorColor} is what the child chose, so the first sentence of the end of level 1 comes in
   three versions (`completeBy`, keyed by the colour card: door-red, door-blue, door-yellow); `complete` holds the red one as the fallback of a screen
   that does not know `completeBy`. Levels 1-3 happen at the door (scene 'homedoor'), level 4 inside (scene 'homeroom').
   Registers the chapter and the two scenes when loaded (index.html loads it when the chapter goes live). Classic script: window.LE.storyCh06 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), levels: require('./levels-ch06.js'), scenes: require('./scenes.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, levels: root.LE.levelsCh06, scenes: root.LE.scenes };
  var api = factory(deps.voiceLines, deps.stories, deps.levels, deps.scenes);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh06 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, levels, scenes) {
  'use strict';

  var P = 'home.make-together.';
  var COLOR_NAME = { 'door-red': '紅色', 'door-blue': '藍色', 'door-yellow': '黃色' }, COLOR_KEY = { 'door-red': 'red', 'door-blue': 'blue', 'door-yellow': 'yellow' };

  function part(n, name, role, pose, texts) {
    return texts.map(function (t, i) {
      var l = { id: 'npc.butter.c6m0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose };
      if (role) l.role = role;
      return l;
    });
  }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  // the picture of each level's card (the list of levels has none in my home; the cards are made from it all the same): the blue star door, the chime's three pieces, the small drum, the table and the chair
  var CARDS = ['card.ch06.door-blue', ['card.ch06.windchime-circle', 'card.ch06.windchime-line', 'card.ch06.windchime-triangle'], 'card.rhythm.drum', ['furn.table.wood', 'furn.chair.red']];
  function story(n, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    var s = {
      id: id, levelId: P + 'L' + n, card: CARDS[n - 1], vars: def.vars || {}, sceneArea: def.sceneArea, pages: !!def.pages,
      entry: entry, replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: def.wrong ? { wrong: { id: 'npc.butter.c6m0' + n + '.hint.wrong', text: def.wrong, pose: 'wonder' } } : {},
      place: []
    };
    return s;
  }

  var s1 = story(1, 'home.door', {
    sceneArea: 'homedoor',
    problem: ['這是你和我的家。', '回到家門口，我才發現門上的顏色和圖案都不見了，我都快認不出我們的家了。'],
    request: ['可以請你陪我替家門找回喜歡的樣子嗎？', '選一個顏色，再配一個圖案，家門就會變得亮亮的。'],
    point: ['請看看這些顏色和圖案，把你喜歡的兩張放到家門上。'],
    finish: '選好了，就碰一碰畫面上的綠色勾勾吧。',
    complete: ['家門變成{doorColor}了！', '現在一看就知道這是我們的家。', '真是感謝你。']
  });
  // the end of level 1 in the three colours: only the first sentence differs; the other two keep their ids (same words, one recording)
  s1.completeBy = {};
  Object.keys(COLOR_NAME).forEach(function (k) {
    var lines = part(1, 'complete', 'result', 'happy', ['家門變成{doorColor}了！', '現在一看就知道這是我們的家。', '真是感謝你。']);
    lines[0] = { id: 'npc.butter.c6m01.complete.01.' + COLOR_KEY[k], text: lines[0].text, pose: 'happy', role: 'result', vars: { doorColor: COLOR_NAME[k] } };
    s1.completeBy[k] = lines;
  });
  s1.complete = s1.completeBy['door-red'];

  var DEF = {
    id: 'ch06', area: 'home', npcId: 'butter', gemId: 'creative', helper: 'butter',
    stories: [
      s1,
      story(2, 'home.windchime', {
        sceneArea: 'homedoor', vars: { shapeCount: '五' },
        problem: ['家門的風鈴被風吹散了，圓形、三角形和線條都跑到地上，門口聽不到熟悉的聲音。'],
        request: ['可以請你陪我把風鈴組回來嗎？', '把零件放回對的地方，風一吹，家門就會唱歌了。'],
        point: ['請看風鈴上的形狀，把{shapeCount}個零件放回相同形狀的地方。'],
        finish: '放好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先看看輪廓，再找一樣的形狀放進去。',
        complete: ['風鈴組好了！', '叮叮的聲音回來了。', '真是感謝你。']
      }),
      story(3, 'home.rhythm', {
        sceneArea: 'homedoor', pages: true,
        problem: ['風鈴回來了，可是門口還少一段歡迎大家回家的聲音。', '我想用小鼓、小鈴和拍手，做一段彩虹節奏。'],
        request: ['可以請你聽聽看，再陪我把這段聲音做出來嗎？', '聽清楚，就知道下一個聲音是誰。'],
        point: ['請聽這段節奏，再把小鼓、小鈴和拍手圖卡排成一樣的聲音。'],
        finish: '排好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先聽一遍，再跟著聲音慢慢做。',
        complete: ['彩虹節奏做好了！', '家門聽起來好熱鬧。', '真是感謝你。']
      }),
      story(4, 'home.safe-room', {
        sceneArea: 'homeroom',
        problem: ['家具被風吹到一起，桌子擋在門口，椅子也擋住走路的地方。', '我想讓家裡好看，也讓大家走得安全。'],
        request: ['可以請你陪我把家具放回適合的地方，再選一件你喜歡的裝飾嗎？'],
        point: ['請看門口和走道，把家具放到不會擋路的地方；最後找一件裝飾，放在你喜歡的位置。'],
        finish: '放好了，就碰一碰畫面上的綠色勾勾吧。',
        wrong: '先留出走路的地方，再把家具和裝飾放好。',
        complete: ['家裡整理好了，門口好看，走路也安全。', '每個角落都有我們的想法。', '真是感謝你。']
      })
    ],
    transitions: {
      start: [], problem: [],
      reward: [
        { id: 'npc.butter.ch06.reward.01', text: '謝謝你，家門、風鈴和屋裡的家具都變成我們喜歡的樣子了。', pose: 'happy' },
        { id: 'npc.butter.ch06.reward.02', text: '這顆紫寶石送給你吧。', pose: 'talk' },
        { id: 'npc.butter.ch06.reward.03', text: '紫色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor' },
        { id: 'npc.butter.ch06.reward.04', text: '遠方傳來一個小小的聲音。', pose: 'talk', speaker: 'mayor' }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);
  // the two places of the chapter: the door of the house, and inside (a scene with 奶油; the pictures are the artists'; a missing one is a plain colour)
  if (!scenes.get('homedoor')) scenes.register(scenes.make('homedoor', 'home-door', 'butter', '奶油', 'right', 'npc.butter.head.talk', null, 'npc.logic.pick'));   // no greeting of its own (the script has none): the generic 'which level' line, said once, as in the garden and the farm
  if (!scenes.get('homeroom')) scenes.register(scenes.make('homeroom', 'home-room', 'butter', '奶油', 'right', 'npc.butter.head.talk', null, 'npc.logic.pick'));

  return { DEF: DEF, LINES: built.lines, chapter: chapter, COLOR_NAME: COLOR_NAME };
});
