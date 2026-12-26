/* Chapter 1, the fruit shop: 兔子跳跳的水果日 (the red gem). The words are Ryder's final script, word for word (the same words are in
   tests/unit/story-ch01.test.js, which compares them); when the script changes, this file and that test change and nothing else.
   Every sentence is a voice line of its own (a sentence ends at 。 ！ or ？). None is recorded yet: every line is pending (speech synthesis).
   {names} are filled in when the chapter is built: the numbers from the LEVELS (src/content/story-counts.js; never typed in here),
   {villagerName} from the VILLAGERS table below. A line that is true only for one number carries its own vars.
   What a level says by itself (its instruction, complete and correct lines) is NOT said in a story: the story's lines replace them
   (non-story pages keep them). Pictures: stories' `thumb` and the scenes' `image` are ids of assets/art (not drawn yet; a missing one
   is only a plain scene).
   Classic script: window.LE.storyCh01 and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), counts: require('./story-counts.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, counts: root.LE.storyCounts };
  var api = factory(deps.voiceLines, deps.stories, deps.counts);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCh01 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, counts) {
  'use strict';

  var P = 'math.count.fruit.';
  // The villager who is helped in a story ({villagerName}), always the animal and the name together. This is the ONE place for the names. A name that
  // says 待定 (PENDING) makes tests/unit/story-ch01.test.js fail, so a placeholder cannot go live by accident.
  var PENDING = '待定';
  var VILLAGERS = {
    'math.market.order': '松鼠果果',
    'math.market.sort': '刺蝟球球'
  };

  // lines of one part: ids are npc.rabbit.m0<n>.<part>.<01..>
  function part(n, name, role, pose, texts, extra) {
    return texts.map(function (t, i) {
      var l = { id: 'npc.rabbit.m0' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: t, pose: pose };
      if (role) l.role = role;
      if (extra) Object.keys(extra).forEach(function (k) { l[k] = extra[k]; });
      return l;
    });
  }
  function helper(n, name, text) { return { id: 'npc.rabbit.m0' + n + '.hint.' + name, text: text, pose: 'wonder', speaker: 'butter' }; }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose }; }); }

  // one story: the sentences said on coming in (problem, request, point, finish), after a win, the helper's two lines, and what is said when
  // a placement makes something true
  // the picture of each level's card in the list (three apples / an apple and a banana the same size / two apples on the shelf and an empty dashed place / an apple and a banana in the basket)
  var CARDS = [['card.fruit.apple', 'card.fruit.apple', 'card.fruit.apple'], ['card.fruit.apple', 'card.fruit.banana'], { base: 'card.fruit.shelf', on: ['card.fruit.apple', 'card.fruit.apple'], slot: true }, { base: 'card.fruit.basket', on: ['card.fruit.apple', 'card.fruit.banana'] }];
  function story(n, levelId, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', [def.finish]));
    var vars = Object.assign({}, counts.varsOf(levelId), VILLAGERS[id] ? { villagerName: VILLAGERS[id] } : {});
    return {
      id: id, levelId: levelId, vars: vars, thumb: 'thumb.ch01.m0' + n, card: CARDS[n - 1],
      entry: entry,
      replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: def.hints ? { idle: helper(n, 'idle', def.hints[0]), kind: helper(n, 'kind', def.hints[1]) } : {},
      place: def.place || []
    };
  }

  // two sentences added after the first play-test (a child did not know to touch a fruit first, then the frame; or how a red apple gets to the shelf).
  // They are the one place to change the words.
  var HOW_TO = {
    sort: '先碰一顆蘋果，再碰上面的蘋果框框。',
    restock: '碰一顆紅蘋果，它就會跳到空的位置。'
  };

  var c3 = counts.countsOf(P + 'L3');
  // level 3: "找到紅蘋果了！架上有{currentCount}顆了！" for every number the shelf passes on its way to full
  var L3PLACE = [];
  for (var k = c3.fixedCount + 1; k < c3.shelfTotal; k++) {
    L3PLACE.push({
      when: { slot: 'shelf', kind: 'apple', op: 'eq', n: k },
      lines: [{ id: 'npc.rabbit.m03.place.found', text: '找到紅蘋果了！', pose: 'happy' },
        { id: 'npc.rabbit.m03.place.count.' + k, text: '架上有{currentCount}顆了！', pose: 'happy', vars: { currentCount: counts.numWord(k) } }]
    });
  }

  var DEF = {
    id: 'ch01', area: 'math', npcId: 'rabbit', gemId: 'math', helper: 'butter',
    stories: [
      story(1, P + 'L1', 'math.market.order', {
        problem: ['風把水果吹得到處都是，有客人在等著我的水果，我一時找不到它們，如果沒辦法拿水果給他們，他們可是會餓肚子的。'],
        request: ['{villagerName}需要{appleCount}顆紅蘋果，可以請你幫我挑出{appleCount}顆紅蘋果嗎？'],
        point: ['請幫我看桌上的水果，幫我把{appleCount}顆紅蘋果送進前面的籃子。', '找到了，就跟我一起數一數。'],
        finish: '放好了，就碰一碰畫面上的綠色勾勾吧。',
        hints: ['慢慢看，紅紅的蘋果在這裡。', '再看看桌上的圖片，跟著紅色的蘋果找。'],
        place: [{ when: { slot: 'basket', kind: 'apple', op: 'eq', n: 1 }, lines: [{ id: 'npc.rabbit.m01.place.found', text: '找到一顆了！', pose: 'happy' }, { id: 'npc.rabbit.m01.place.more', text: '再看看，還需要幾顆？', pose: 'talk' }] }],
        complete: ['水果準備好了，{villagerName}可以來拿了。', '訂單籃裝好了，我可以把它交給{villagerName}了。', '太棒了，謝謝你的幫忙。']
      }),
      story(2, P + 'L2', 'math.market.sort', {
        problem: ['風把水果牌吹歪了，蘋果和香蕉混在一起，{villagerName}找不到自己的水果。'],
        request: ['我有{basketCount}個籃子，可是每個籃子的水果圖案都看不清楚。', '可以請你先看籃子上的圖案，再陪我把水果送回自己的家嗎？'],
        point: ['請看這些籃子的水果圖，水果要回到相同圖案旁。', '蘋果請放到蘋果的圖案旁邊，香蕉請放到香蕉的圖案旁邊。', HOW_TO.sort],
        finish: '分好了，就碰一碰畫面上的綠色勾勾吧。',
        hints: ['我們一起看看籃子上的水果圖，好嗎？', '再看看籃子的圖案，慢慢想，跟著圖片。'],
        place: [{ when: { slot: 'basket-apple', kind: 'apple', op: 'gte', n: 1 }, lines: [{ id: 'npc.rabbit.m02.place.apple', text: '蘋果放進籃子了！', pose: 'happy' }] },
          { when: { slot: 'basket-banana', kind: 'banana', op: 'gte', n: 1 }, lines: [{ id: 'npc.rabbit.m02.place.banana', text: '香蕉也放進籃子了！', pose: 'happy' }] }],
        complete: ['客人的水果都分好了，現在一眼就能找到。', '真是太感謝你了。']
      }),
      story(3, P + 'L3', 'math.market.restock', {
        problem: ['風把架上的水果吹散了，原本整齊的一排蘋果空了幾個位置。'],
        request: ['客人走進店裡時，看不見完整的蘋果架，也不知道要挑哪一顆。', '可以請你先數一數，再陪我把{needCount}顆紅蘋果放回空的位置嗎？'],
        point: ['請看架上的蘋果和空位置，紅蘋果要回到空的地方。', HOW_TO.restock, '每放一顆，就和我看看架子變完整了嗎？'],
        finish: '排好了，就碰一碰畫面上的綠色勾勾吧。',
        hints: ['我們一起數架上的水果，好嗎？', '再看看哪裡是空的，紅蘋果要回到那裡。'],
        place: L3PLACE,
        complete: ['紅蘋果整齊排好，客人可以清楚看到每一顆。', '你真棒！！']
      }),
      // the picnic as it is on the screen now: one basket (the plates come with a later level)
      story(4, P + 'L4', 'math.market.picnic', {
        problem: ['風把野餐桌吹得亂七八糟，朋友們坐好了，籃子卻還是空的。', '我們要準備{basketTotal}樣水果，大家才有東西一起分享。'],
        request: ['這一籃要{applesInBasket}顆蘋果和{bananasInBasket}根香蕉，剛好裝滿。', '可以請你陪我把這些水果裝進野餐籃嗎？'],
        point: [],
        finish: '放好了，就碰一碰畫面上的綠色勾勾吧。',
        complete: ['謝謝你，野餐水果準備好了！', '野餐籃剛好裝滿了。']
      })
    ],
    // the end of the chapter: the thanks and the gem handed over (the red light flies back to the tree when the child has taken it),
    // then the mayor. image = assets/art id (not drawn yet); hold = seconds at least
    transitions: {
      start: [],
      problem: [],
      reward: [
        { id: 'npc.rabbit.ch01.reward.01', text: '謝謝你，大家都有水果可以一起吃了。', pose: 'happy', image: 'transition.ch01.reward.01', hold: 6 },
        { id: 'npc.rabbit.ch01.reward.02', text: '這顆紅寶石是從智慧之樹上掉下來的，就送給你吧。', pose: 'talk', image: 'transition.ch01.reward.02', hold: 7 },
        { id: 'npc.rabbit.ch01.reward.03', text: '紅色的寶石回到樹上了。', pose: 'talk', speaker: 'mayor', image: 'transition.ch01.reward.03', hold: 6 },
        { id: 'npc.rabbit.ch01.reward.04', text: '下一顆藍寶石，正在森林小路等你。', pose: 'talk', speaker: 'mayor', image: 'transition.ch01.reward.04', hold: 6 }
      ],
      end: []
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);

  return { HOW_TO: HOW_TO, DEF: DEF, LINES: built.lines, chapter: chapter, VILLAGERS: VILLAGERS, PENDING: PENDING };
});
