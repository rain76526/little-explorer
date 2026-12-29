/* The opening: 16 scenes after the child has chosen who she or he is, told by the mayor (栗栗鎮長); the dog 奶油 speaks in one of them.
   The words are Ryder's final script, word for word (tests/unit/story-opening.test.js holds the same words and compares). When the script
   changes, this file and that test change and nothing else (the pictures change by being replaced under the same file name).
   The mayor's sentences are recorded (voice-lines.js AUDIO, assets/audio/zh-TW/story-opening/); the dog's three are still spoken by the device.
   A scene: { n, art, seconds, speaker, pose, id (the scene's voice id), lines: [sentence, ...] }. Every sentence is a voice line of its own:
   the scene's id when it has one sentence, else the id + '.1', '.2', '.3' (one recording per sentence). The adventurer says nothing.
   Pictures: storyboard.opening.<art>.landscape / .portrait (assets/art/story/opening), one for each way the screen is held.
   beats() gives the story player its input: [{ id, image: { landscape, portrait }, speaker, pose, holdMs, lines: [{ id, text }] }].
   speaker: 'mayor' | 'butter' (奶油, the dog). pose: talk | happy | wonder.
   Classic script: window.LE.storyOpening and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyOpening = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  // n = the place in the story (1..16); art = the number of its picture file (storyboard.opening.<art>.landscape|portrait).
  // seconds = the least stay (the voice still decides when the scene changes: it waits for the last sentence).
  var ACTS = [
    { n: 1, art: '01', seconds: 10, speaker: 'mayor', pose: 'happy', id: 'story.prologue.01.mayor.welcome', lines: ['小冒險家，歡迎你。', '你現在來到星光島，這是一座漂在藍藍海上的小島。'] },
    { n: 2, art: '02', seconds: 10, speaker: 'mayor', pose: 'happy', id: 'story.prologue.12.mayor.town', lines: ['早上的陽光照著小鎮。', '朋友們在街上打招呼，嬉鬧的笑聲一路飄到海邊。'] },
    { n: 3, art: '03', seconds: 10, speaker: 'mayor', pose: 'talk', id: 'story.prologue.13.mayor.fruit', lines: ['你看，水果店的兔子跳跳剛開店。', '她會把水果們準備好，準備送給客人。'] },
    { n: 4, art: '04', seconds: 11, speaker: 'mayor', pose: 'talk', id: 'story.prologue.14.mayor.forest-story', lines: ['再往前看，森林裡的狐狸橘尾帶朋友找路。', '故事屋裡，熊熊棕棕正翻開一本故事書。'] },
    { n: 5, art: '05', seconds: 10, speaker: 'mayor', pose: 'happy', id: 'story.prologue.15.mayor.garden-farm', lines: ['花園裡，朋友替花朵澆水。', '農場裡，小種子安安靜靜躺在土裡，等著長大。'] },
    { n: 6, art: '06', seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.08.mayor.paths', lines: ['你看這裡有許多道路，每條路都會通往村民的家。'] },
    { n: 7, art: '07', seconds: 10, speaker: 'mayor', pose: 'talk', id: 'story.prologue.01.mayor.tree', lines: ['小鎮中央有一棵智慧之樹。', '智慧之樹每天都會把光送到島上的每個角落。'] },
    { n: 8, art: '08', seconds: 10, speaker: 'mayor', pose: 'happy', id: 'story.prologue.16.mayor.gems', lines: ['樹上有六顆彩色寶石。', '每一顆都有自己的智慧力量，讓星光島每天亮晶晶。'] },
    { n: 9, art: '08a', seconds: 11, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.08a.mayor.wind', lines: ['有一天，天空忽然吹來一陣奇怪的風。', '風吹得智慧之樹沙沙響，寶石也跟著搖晃。'] },
    { n: 10, art: '08b', seconds: 8, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.08b.mayor.forget-wind', lines: ['這陣怪風，聽說叫做忘記風，他把樹上的所有寶石都吹走了。'] },
    { n: 11, art: '09', seconds: 8, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.02.mayor.problem', lines: ['風停下來時，六個凹槽空了。', '寶石沿著六條小路飛走了！'] },
    { n: 12, art: '10', seconds: 8, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.17.mayor.mist', lines: ['寶石不見以後，小鎮失去了色彩。', '村民們，也開始遇到困難。'] },
    { n: 13, art: '11', seconds: 6, speaker: 'mayor', pose: 'talk', id: 'story.prologue.06.mayor.ask', lines: ['請你幫幫他們，讓寶石回到智慧樹上吧。'] },
    { n: 14, art: '12', seconds: 6, speaker: 'mayor', pose: 'talk', id: 'story.prologue.08.mayor.route', lines: ['你看每條路都通往一位村民唷。'] },
    { n: 15, art: '13', seconds: 15, speaker: 'butter', pose: 'happy', id: 'story.prologue.09.cream.scarf', lines: ['嘿，冒險家！我是奶油，我也是冒險家喔！', '我陪你一起去幫忙村民，好不好呀？', '來，這條紅圍巾送給你。戴好了，我們就出發囉！'] },
    { n: 16, art: '14', seconds: 12, speaker: 'mayor', pose: 'happy', id: 'story.prologue.07.mayor.home', lines: ['冒險家，你有看到那個黃色屋頂的小屋嗎，那是你的家。', '你先回家以後再出發幫助村民們吧。'] }
  ];



  var POSES = ['talk', 'happy', 'wonder'], SPEAKERS = ['mayor', 'butter'];
  var artId = function (a, dir) { return 'storyboard.opening.' + a.art + '.' + dir; };
  var lineIds = function (a) { return a.lines.map(function (t, i) { return a.lines.length === 1 ? a.id : a.id + '.' + (i + 1); }); };

  // voice id -> words, for every sentence
  var LINES = {};
  ACTS.forEach(function (a) { lineIds(a).forEach(function (id, i) { LINES[id] = a.lines[i]; }); });
  if (voiceLines && voiceLines.register) voiceLines.register(LINES);

  function beats() {
    return ACTS.map(function (a) {
      var ids = lineIds(a);
      return {
        id: a.id, speaker: a.speaker, pose: a.pose, holdMs: a.seconds * 1000,
        image: { landscape: artId(a, 'landscape'), portrait: artId(a, 'portrait') },
        lines: a.lines.map(function (t, i) { return { id: ids[i], text: t }; })
      };
    });
  }
  function artIds() { var seen = {}; return ACTS.reduce(function (o, a) { return o.concat([artId(a, 'landscape'), artId(a, 'portrait')]); }, []).filter(function (id) { return seen[id] ? false : (seen[id] = true); }); }
  function totalSeconds() { return ACTS.reduce(function (s, a) { return s + a.seconds; }, 0); }

  return { ACTS: ACTS, LINES: LINES, POSES: POSES, SPEAKERS: SPEAKERS, beats: beats, artIds: artIds, totalSeconds: totalSeconds, lineIds: lineIds };
});
