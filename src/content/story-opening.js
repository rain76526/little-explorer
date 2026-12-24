/* The opening: 14 scenes after the child has chosen who she or he is, told by the mayor (栗栗鎮長). The words and the seconds are the
   script's (SCRIPT-OPENING-CH1.md, section 1) as Ryder changed them (OPENING-BRIDGE-PROPOSAL.md, last section): 16 scenes; when the script changes, this file changes and nothing else (the pictures change by
   being replaced under the same file name). None of the lines is recorded yet: every one is pending (speech synthesis).
   A scene: { n, art, placeholder?, seconds, speaker, pose, id (the script's id), lines: [sentence, ...] }. Every sentence is a voice line of its own:
   the script's id when the scene has one sentence, else the id + '.1', '.2' (one recording per sentence). The adventurer says nothing.
   Pictures: storyboard.opening.NN.landscape / .portrait (assets/art/story/opening), one for each way the screen is held.
   beats() gives the story player its input: [{ id, image: { landscape, portrait }, speaker, pose, holdMs, lines: [{ id, text }] }].
   speaker: 'mayor' | 'butter' (奶油, the dog). pose: talk | happy | wonder (the script's "puzzled" is wonder, as in stories.js).
   Classic script: window.LE.storyOpening and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyOpening = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  // n = the place in the story (1..16); art = the number of its picture file (storyboard.opening.<art>.landscape|portrait).
  // placeholder: true = the picture is not drawn yet, a picture of another scene stands in (replace the file of that name when it is drawn).
  var ACTS = [
    { n: 1, art: '01', seconds: 6, speaker: 'mayor', pose: 'happy', id: 'story.prologue.01.mayor.welcome', lines: ['這裡是星光島。'] },
    { n: 2, art: '02', seconds: 7, speaker: 'mayor', pose: 'happy', id: 'story.prologue.12.mayor.town', lines: ['這裡住著好多朋友。', '每天都有笑聲和陽光。'] },
    { n: 3, art: '03', seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.13.mayor.fruit', lines: ['水果店裡，跳跳忙著招呼客人。'] },
    { n: 4, art: '04', seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.14.mayor.forest-story', lines: ['森林裡，狐狸帶大家找路。', '故事屋裡，小熊說溫暖故事。'] },
    { n: 5, art: '05', seconds: 7, speaker: 'mayor', pose: 'happy', id: 'story.prologue.15.mayor.garden-farm', lines: ['花園裡，花朵和蝴蝶一起玩。', '農場裡，小種子等著長大。'] },
    { n: 6, art: '06', seconds: 6, speaker: 'mayor', pose: 'talk', id: 'story.prologue.08.mayor.paths', lines: ['六條小路通往六種智慧。'] },
    { n: 7, art: '07', seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.01.mayor.tree', lines: ['小鎮中央，有一棵智慧之樹。', '它守護大家每天的光。'] },
    { n: 8, art: '08', seconds: 7, speaker: 'mayor', pose: 'happy', id: 'story.prologue.16.mayor.gems', lines: ['六顆寶石照亮整座小鎮。', '它們代表大家的力量。'] },
    { n: 9, art: '08', placeholder: true, seconds: 7, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.08a.mayor.wind', lines: ['有一天，天空忽然吹來一陣奇怪的風。', '風吹得智慧之樹沙沙響，寶石也跟著搖晃。'] },
    { n: 10, art: '08', placeholder: true, seconds: 8, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.08b.mayor.forget-wind', lines: ['這陣怪風，聽說叫做忘記風，他把寶石吹走了。'] },
    { n: 11, art: '09', seconds: 7, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.02.mayor.problem', lines: ['六顆寶石不見了。', '樹上的凹槽空空的。'] },
    { n: 12, art: '10', seconds: 6, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.17.mayor.mist', lines: ['小鎮的顏色變淡了。', '忘記風把寶石吹向六條小路。'] },
    { n: 13, art: '11', seconds: 8, speaker: 'mayor', pose: 'talk', id: 'story.prologue.06.mayor.ask', lines: ['寶石的消失，讓朋友們的生活遇到困難。', '請你幫幫他們，讓寶石回到智慧樹上吧。'] },
    { n: 14, art: '12', seconds: 5, speaker: 'mayor', pose: 'talk', id: 'story.prologue.08.mayor.route', lines: ['每道光都通往一位朋友。'] },
    { n: 15, art: '13', placeholder: true, seconds: 7, speaker: 'butter', pose: 'happy', id: 'story.prologue.09.cream.scarf', lines: ['冒險家，我是實習冒險家奶油，這次就讓我協助你吧。'] },
    { n: 16, art: '14', seconds: 9, speaker: 'mayor', pose: 'happy', id: 'story.prologue.07.mayor.home', lines: ['你有看到那個黃色屋頂的小屋嗎，那是你的家。', '你先回家以後再出發幫助村民們吧。'] }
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
