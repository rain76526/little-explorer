/* The finale: 雲屋裡的霧絨 (no gem: the tree is restored when the ending has been played, src/ui/finale-ui.js). The words are Ryder's final script,
   word for word (the same words are in tests/unit/story-finale.test.js, which compares them). Every sentence is a voice line of its own (a
   sentence ends at 。 ！ or ？). None is recorded yet (speech synthesis). {lightCount} = 六.
   Who says what: 栗栗 (mayor) tells levels 1, 3 and 4 under the wisdom tree, 霧絨 (mist) level 2 in the cloud house, 奶油 (butter) helps; every line
   carries its speaker. `sceneArea` of a story = the place it happens in ('wisdomtree' for levels 1, 3, 4; the chapter's own area 'cloudhouse'
   for level 2); the chapter registers both places as scenes. The ending (transitions.reward, six sentences) is played by finale-ui.js.
   Registers the chapter and the two scenes when loaded (index.html loads it when the finale goes live).
   Classic script: window.LE.storyFinale and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), levels: require('./levels-finale.js'), scenes: require('./scenes.js') } : { voiceLines: root.LE.voiceLines, stories: root.LE.stories, levels: root.LE.levelsFinale, scenes: root.LE.scenes };
  var api = factory(deps.voiceLines, deps.stories, deps.levels, deps.scenes);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyFinale = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines, stories, levels, scenes) {
  'use strict';

  var P = 'cloudhouse.restore-star.';
  var M = 'mayor', B = 'butter', S = 'mist';

  // a list of [speaker, text] -> lines of one part
  function part(n, name, role, pose, list) {
    return list.map(function (x, i) {
      var l = { id: 'final.f' + n + '.' + name + '.' + (i + 1 < 10 ? '0' : '') + (i + 1), text: x[1], pose: x[2] || pose, speaker: x[0] };
      if (role) l.role = role;
      return l;
    });
  }
  function replayOf(entry) { return entry.filter(function (l) { return l.role === 'request' || l.role === 'finish'; }).map(function (l) { return { id: l.id, text: l.text, pose: l.pose, speaker: l.speaker }; }); }

  // the picture of each level's card (the list of levels): three villagers, 霧絨's happy face, a rainbow of six colours (big, one picture), the drum
  var CARDS = [['npc.rabbit.head.talk', 'npc.fox.head.talk', 'npc.bear.head.talk'], 'card.final.happy', 'fx.rainbow-arc', 'card.rhythm.drum'];
  function story(n, id, def) {
    var entry = [].concat(part(n, 'entry.problem', 'problem', 'wonder', def.problem), part(n, 'entry.request', 'request', 'talk', def.request),
      part(n, 'entry.point', 'point', 'talk', def.point), part(n, 'entry.finish', 'finish', 'talk', def.finish));
    var o = {
      id: id, levelId: P + 'L' + n, card: CARDS[n - 1], vars: def.vars || {}, sceneArea: def.sceneArea,
      entry: entry, replay: replayOf(entry),
      complete: part(n, 'complete', 'result', 'happy', def.complete),
      hints: {}, place: []
    };
    if (def.wrong) o.hints.wrong = { id: 'final.f' + n + '.hint.wrong', text: def.wrong, pose: 'wonder', speaker: B };
    return o;
  }

  var DEF = {
    id: 'final', area: 'cloudhouse', npcId: 'mayor', gemId: null, helper: 'butter',
    stories: [
      story(1, 'final.clues', {
        sceneArea: 'wisdomtree',
        problem: [[M, '六顆寶石回來了，可是樹心裡原本有一顆星光種子，現在不見了。'], [M, '星光種子會讓智慧之樹長出星光葉。灰霧從雲屋那邊飄來，我們去找找看吧。']],
        request: [[M, '六位村民都帶來自己遇到的事情。可以請你陪我把每件事情和它需要的幫忙放在一起嗎？']],
        point: [[M, '請聽村民說的話，再把事情圖放到相同顏色的光旁邊。每一道光，都有自己的故事。']],
        finish: [[M, '接好了，就碰一碰畫面上的綠色勾勾吧。']],
        wrong: '想一想喔，你幫了他什麼忙呀？他送你什麼顏色的寶石呢？',
        complete: [[M, '六道光的故事都接起來了！'], [M, '雲屋就在那片灰霧後面。'], [M, '真是感謝你。']]
      }),
      story(2, 'final.mood', {
        sceneArea: 'cloudhouse',
        problem: [[S, '我是霧絨，我住在這間雲屋裡。'], [S, '我把星光種子帶來了，因為我不想一個人待在這裡。'], [S, '大家都在忙著幫忙，我一直等不到有人來陪我。'], [S, '我把種子抱在懷裡，想讓大家來找我，可是小鎮變得暗暗的。']],
        request: [[B, '霧絨不是想讓大家難過啦，她只是很想有人陪。'], [B, '你幫我找兩張圖卡，好不好呀？一張說出霧絨的心情，一張陪她一起玩。']],
        point: [[S, '你看我的表情和動作，找出我現在的心情，再找一件可以和我一起做的事。']],
        finish: [[S, '心情和想做的事都找到了，就碰一碰綠色勾勾吧。']],
        wrong: null,
        complete: [[B, '哇，你聽懂霧絨的心情了耶！'], [B, '霧絨，我們一起玩嘛！也一起照顧智慧之樹，好不好呀？'], [S, '真的嗎？有人願意陪我一起做，我心裡暖暖的。'], [S, '謝謝你。']]
      }),
      story(3, 'final.lights', {
        sceneArea: 'wisdomtree', vars: { lightCount: '六' },
        problem: [[M, '霧絨帶著星光種子回到樹旁了，可是你聽，忘記風還在樹葉間吹耶。']],
        request: [[M, '可以請你和我們一起把六道光接好嗎？']],
        point: [[M, '你看{lightCount}道彩色的光和樹枝，找出每道光要回去的樹枝。']],
        finish: [[M, '{lightCount}道光都接好了，就碰一碰綠色勾勾吧。']],
        wrong: '看看每一顆寶石是什麼顏色呀？再把它放回一樣顏色的樹枝喔。',
        complete: [[S, '我也想一起做。'], [S, '每道光都接好了，樹葉就不會亂飛了。'], [M, '六道光都接好了，謝謝你。'], [M, '接下來，我們一起做出一陣溫柔的彩虹風。']]
      }),
      story(4, 'final.wind', {
        sceneArea: 'wisdomtree',
        problem: [[B, '你聽，忘記風還在樹葉間吹耶。']],
        request: [[B, '我們一起跟著節奏做嘛，讓它變成溫柔的彩虹風，好不好呀？']],
        point: [[S, '你聽聽鼓、鈴鐺和拍手的節奏，做出一樣的彩虹風。']],
        finish: [[S, '彩虹風做好了，就碰一碰綠色勾勾吧。']],
        wrong: '沒關係啦，先聽一遍喔。再跟著鼓、鈴鐺和拍手一起做。',
        complete: [[M, '彩虹風吹起來了！'], [M, '樹葉不再亂飛，大家又可以一起做事了。'], [M, '真是感謝你。']]
      })
    ],
    // the ending, in the order of the script: 霧絨 gives the seed back (and 奶油 speaks), the seed flies into the heart of the tree, the six gems
    // light up and 栗栗 says so, 栗栗 gives the badge, then 霧絨 and 栗栗 say goodbye (the ring in front of the tree)
    transitions: {
      start: [], problem: [], end: [],
      reward: [
        { id: 'final.end.01', text: '謝謝你願意來找我，也願意陪我一起做。以後我想用小雲朵替智慧之樹澆水，讓它每天都亮晶晶。', pose: 'happy', speaker: S },
        { id: 'final.end.02', text: '我也學會了喔。想幫忙以前，要先問朋友想怎麼做，再陪朋友一起試。', pose: 'happy', speaker: B },
        { id: 'final.end.03', text: '星光種子回到樹心了。現在，星光島的每一盞光都亮起來了。', pose: 'happy', speaker: M },
        { id: 'final.end.04', text: '小冒險家，謝謝你一路陪著村民。這枚探險家徽章送給你吧。', pose: 'happy', speaker: M },
        { id: 'final.end.05', text: '下次你來雲屋，我們一起玩。', pose: 'happy', speaker: S },
        { id: 'final.end.06', text: '請碰一碰樹前的光圈，看看六顆寶石和星光葉一起發光吧。', pose: 'talk', speaker: M }
      ]
    }
  };

  var built = stories.build(DEF);
  voiceLines.register(built.lines);
  var chapter = stories.register(built.chapter);
  // the two places of the chapter (the cloud house; the wisdom tree with the mayor); a scene is the same shape as every other place
  if (!scenes.get('cloudhouse')) scenes.register(scenes.make('cloudhouse', 'cloud-house', 'mist', '霧絨', 'right', 'npc.mist.head.talk', 'npc.cloud.intro', 'npc.cloud.pick'));
  if (!scenes.get('wisdomtree')) scenes.register(scenes.make('wisdomtree', 'wisdom-tree', 'mayor', '栗栗', 'left', 'npc.mayor.head.talk', 'npc.tree.intro', 'npc.tree.pick'));

  return { DEF: DEF, LINES: built.lines, chapter: chapter };
});
