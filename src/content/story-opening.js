/* The opening: 14 scenes after the child has chosen who she or he is, told by the mayor (栗栗鎮長). The words and the seconds are the
   script's (SCRIPT-OPENING-CH1.md, section 1); when the script changes, this file changes and nothing else (the pictures change by
   being replaced under the same file name). None of the lines is recorded yet: every one is pending (speech synthesis).
   A scene: { n, seconds, speaker, pose, id (the script's id), lines: [sentence, ...] }. Every sentence is a voice line of its own:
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

  var ACTS = [
    { n: 1, seconds: 6, speaker: 'mayor', pose: 'happy', id: 'story.prologue.01.mayor.welcome', lines: ['這裡是星光島。'] },
    { n: 2, seconds: 7, speaker: 'mayor', pose: 'happy', id: 'story.prologue.12.mayor.town', lines: ['這裡住著好多朋友。', '每天都有笑聲和陽光。'] },
    { n: 3, seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.13.mayor.fruit', lines: ['水果店裡，跳跳忙著招呼客人。'] },
    { n: 4, seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.14.mayor.forest-story', lines: ['森林裡，狐狸帶大家找路。', '故事屋裡，小熊說溫暖故事。'] },
    { n: 5, seconds: 7, speaker: 'mayor', pose: 'happy', id: 'story.prologue.15.mayor.garden-farm', lines: ['花園裡，花朵和蝴蝶一起玩。', '農場裡，小種子等著長大。'] },
    { n: 6, seconds: 6, speaker: 'mayor', pose: 'talk', id: 'story.prologue.08.mayor.paths', lines: ['六條小路通往六種智慧。'] },
    { n: 7, seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.01.mayor.tree', lines: ['小鎮中央，有一棵智慧之樹。', '它守護大家每天的光。'] },
    { n: 8, seconds: 7, speaker: 'mayor', pose: 'happy', id: 'story.prologue.16.mayor.gems', lines: ['六顆寶石照亮整座小鎮。', '它們代表大家的力量。'] },
    { n: 9, seconds: 7, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.02.mayor.problem', lines: ['六顆寶石不見了。', '樹上的凹槽空空的。'] },
    { n: 10, seconds: 6, speaker: 'mayor', pose: 'wonder', id: 'story.prologue.17.mayor.mist', lines: ['小鎮的顏色變淡了。', '忘記風把寶石吹向六條小路。'] },
    { n: 11, seconds: 7, speaker: 'mayor', pose: 'talk', id: 'story.prologue.06.mayor.ask', lines: ['朋友們遇到了困難。', '幫幫他們，寶石會回來。'] },
    { n: 12, seconds: 6, speaker: 'mayor', pose: 'talk', id: 'story.prologue.08.mayor.route', lines: ['每道光都通往一位朋友。', '紅光通往水果店。'] },
    { n: 13, seconds: 6, speaker: 'butter', pose: 'happy', id: 'story.prologue.09.cream.scarf', lines: ['這條圍巾送給你！', '我會陪你一起走。'] },
    { n: 14, seconds: 6, speaker: 'mayor', pose: 'happy', id: 'story.prologue.07.mayor.home', lines: ['黃色屋頂的小屋，在小河邊。', '先回家，再出發幫忙。'] }
  ];

  var POSES = ['talk', 'happy', 'wonder'], SPEAKERS = ['mayor', 'butter'];
  var two = function (n) { return n < 10 ? '0' + n : String(n); };
  var artId = function (a, dir) { return 'storyboard.opening.' + two(a.n) + '.' + dir; };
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
  function artIds() { return ACTS.reduce(function (o, a) { return o.concat([artId(a, 'landscape'), artId(a, 'portrait')]); }, []); }
  function totalSeconds() { return ACTS.reduce(function (s, a) { return s + a.seconds; }, 0); }

  return { ACTS: ACTS, LINES: LINES, POSES: POSES, SPEAKERS: SPEAKERS, beats: beats, artIds: artIds, totalSeconds: totalSeconds, lineIds: lineIds };
});
