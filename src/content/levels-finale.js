/* Level content of the finale, the cloud house (cloudhouse.restore-star), levels 1 to 4 (PLAN-CH2-FINALE.md section 2, PM-DECISIONS 9-12):
     L1 six clues: the six villagers' troubles (one picture of each chapter's helper; a tap says the villager's own first words) go beside the
        light of their chapter (red fruit shop, blue forest, yellow story house, pink garden, green farm, purple home);
     L2 the mood of 霧絨: two places, a face for how she feels and a picture of what to do with her (lonely + play);
     L3 six lights: six lights, each with a colour AND a sign (star, wave, leaf, heart, seed, cloud), go to the branch with the same colour and sign;
     L4 the rainbow wind: a rhythm of six beats (drum, bell, clap, drum, clap, bell); three of each instrument lie on the table, the beats light
        up the six places when the rhythm is played (src/ui/finale-ui.js, the speaker button plays it again).
   L1, L3, L4 are under the wisdom tree, L2 in the cloud house. The finale has no gem: the tree is restored when the ending has been played
   (src/ui/finale-ui.js). Content only; the rules live in src/game/round.js.
   Classic script: window.LE.levelsFinale and require() in node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) require('./voice-lines-finale.js');   // the level's sentences are known wherever the levels are
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsFinale = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'cloudhouse.restore-star.';
  var COLORS = ['red', 'blue', 'yellow', 'pink', 'green', 'purple'];
  var COLOR_NAME = { red: '紅', blue: '藍', yellow: '黃', pink: '粉', green: '綠', purple: '紫' };
  var SIGNS = { red: 'star', blue: 'wave', yellow: 'leaf', pink: 'heart', green: 'seed', purple: 'cloud' };
  var CHAPTERS = ['fruit', 'forest', 'story', 'garden', 'farm', 'home'];
  var CHAPTER_NAME = { fruit: '水果商店', forest: '森林', story: '故事屋', garden: '花園', farm: '農場', home: '我的家' };
  var BEATS = ['drum', 'bell', 'clap', 'drum', 'clap', 'bell'];

  function tok(name) { return 'svg:' + name; }   // a drawn picture (glyphs.js)
  function voice(n) {
    // 奶油's line is the hint; level 2 has no hint of its own: its hint is the operation sentence again (said by the story, not marked as a hint)
    return { instruction: P + 'L' + n + '.instruction', complete: 'common.complete-choice', correct: P + 'L' + n + '.correct', hints: [n === 2 ? P + 'L2.instruction' : P + 'L' + n + '.hint.1'] };
  }
  function it(id, kind, glyph, label, voiceId, group) { var o = { id: id, kind: kind, glyph: glyph, label: label, voice: voiceId }; if (group) o.group = group; return o; }

  var LEVELS = [
    {
      levelId: P + 'L1',
      title: '六道光的線索',
      unit: '張',
      cardLook: 'big',   // the big picture cards of the main story (cards-big.css)
      speakItems: true,   // a tap on a picture says the villager's own words first
      prompt: '請聽村民說的話，再把事情圖放到相同顏色的光旁邊。每一道光，都有自己的故事。接好了，就碰一碰畫面上的綠色勾勾吧。',
      items: CHAPTERS.map(function (c) { return it(c, c, '🙂', CHAPTER_NAME[c] + '的村民', 'finale.f1.' + c); }),
      slots: COLORS.map(function (c) { return { id: c, capacity: 1, min: 1, glyph: tok('branch-' + c), label: COLOR_NAME[c] + '色的光' }; }),   // the place shows its colour and its sign (the villager's card carries the same two: src/ui/finale-levels.js); the words are for a reader
      answer: [{ type: 'match', pairs: COLORS.map(function (c, i) { return { slot: c, kind: CHAPTERS[i] }; }) }],
      voice: voice(1)
    },
    {
      levelId: P + 'L2',
      title: '霧絨的心情',
      unit: '張',
      cardLook: 'big',
      prompt: '請看看我的表情和動作，找出我現在的心情，再找一個可以一起做的事情。找好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [
        it('happy', 'happy', '🙂', '開心', 'finale.f2.happy', 'feeling'), it('lonely', 'lonely', '😢', '孤單', 'finale.f2.lonely', 'feeling'),
        it('run-away', 'run-away', '🏃', '跑開', 'finale.f2.run-away', 'company'), it('play', 'play', '🤝', '一起玩', 'finale.f2.play', 'company')
      ],
      slots: [
        { id: 'feeling', capacity: 1, min: 1, glyph: '❓', label: '霧絨的心情', accepts: ['feeling'] },
        { id: 'company', capacity: 1, min: 1, glyph: '❓', label: '一起做的事', accepts: ['company'] }
      ],
      answer: [{ type: 'one-of', slot: 'feeling', kinds: ['lonely'] }, { type: 'one-of', slot: 'company', kinds: ['play'] }],
      voice: voice(2)
    },
    {
      levelId: P + 'L3',
      title: '接好六道光',
      unit: '道',
      cardLook: 'big',
      prompt: '請把六道彩色光接到相同顏色的樹枝。接好了，就碰一碰畫面上的綠色勾勾吧。',
      speakItems: true,   // a tap says the colour and the sign ("紅色的星星"): the colour is never the only way to tell the lights apart
      items: COLORS.map(function (c) { return it(c + '-' + SIGNS[c], c + '-' + SIGNS[c], tok('light-' + c), COLOR_NAME[c] + '色光', 'finale.f3.' + c + '-' + SIGNS[c]); }),
      slots: COLORS.map(function (c) { return { id: 'branch-' + c + '-' + SIGNS[c], capacity: 1, min: 1, glyph: tok('branch-' + c), label: COLOR_NAME[c] + '色樹枝' }; }),
      answer: [{ type: 'match', pairs: COLORS.map(function (c) { return { slot: 'branch-' + c + '-' + SIGNS[c], kind: c + '-' + SIGNS[c] }; }) }],
      voice: voice(3)
    },
    {
      levelId: P + 'L4',
      title: '一起吹彩虹風',
      unit: '拍',
      cardLook: 'big',
      stackSame: true,   // one pile for each instrument, a tap takes one, the dots tell how many are left
      prompt: '請聽鼓、鈴鐺和拍手的聲音，再把彩色圖卡排成一樣的節奏。排好了，就碰一碰畫面上的綠色勾勾吧。',
      speakItems: false,
      // three of each: the same instrument is interchangeable (PM-DECISIONS 9)
      items: [1, 2, 3].reduce(function (a, n) { return a.concat([it('drum-' + n, 'drum', 'svg:drum', '鼓', 'finale.f4.drum'), it('bell-' + n, 'bell', 'svg:bell', '鈴鐺', 'finale.f4.bell'), it('clap-' + n, 'clap', 'svg:clap', '拍手', 'finale.f4.clap')]); }, []),
      slots: COLORS.map(function (c, i) { return { id: 'beat-' + (i + 1), capacity: 1, min: 1, glyph: tok('branch-' + c), dots: i + 1, label: '第 ' + (i + 1) + ' 拍' }; }),   // one to six dots on the places, no words and no sign (the sign would say a colour, not a sound)
      answer: [{ type: 'sequence', slots: BEATS.map(function (b, i) { return 'beat-' + (i + 1); }), expect: BEATS }],
      replay: { key: 'finale-rhythm', kind: 'listen', auto: true, afterWrong: true, pattern: BEATS },
      voice: voice(4)
    }
  ];

  return { LEVELS: LEVELS, COLORS: COLORS, CHAPTERS: CHAPTERS, BEATS: BEATS, SIGNS: SIGNS };
});
