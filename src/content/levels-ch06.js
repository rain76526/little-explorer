/* Level content of chapter 6, my home (home.make-together), levels 1 to 4 (PLAN-CH2-FINALE.md section 2, with the changes of PM-DECISIONS):
     L1 the colour of the door: one colour card and one pattern card go on the door (3 colours x 3 patterns, every pair is right);
     L2 the wind chime: five parts (two circles, two triangles, a line) go to the five shadows of the same shape (same shapes swap);
     L3 the rainbow rhythm: a 4-beat sound (drum, bell, clap, bell) is heard first and the three picture cards are put in the same order;
     L4 a home that is nice and safe to walk in: the table and the chair go into the room (not on the door mat or the path), and at least
        one decoration with them. Done with the clauses round.js already has: the mat and the path must hold nothing (count 0).
   The pictures of the screen are the clue: the door of level 1 is the empty place (a faded door; the colour card tints it, the pattern card hangs
   on it), the chime of level 2 is the empty place (a bar with five shadows), level 4's mat and path are drawn as footprints (the places
   where people walk). `stage` names which of these a level has (src/ui/ch06-ui.js draws it). `slot.silhouette` = the empty place shows the
   picture of its card as a shadow. `stackSame` = cards of the same kind are shown as one stack (the shared component takes this).
   Content only; the rules live in src/game/round.js. Classic script: window.LE.levelsCh06 and require() in node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) require('./voice-lines-ch06.js');   // the level's sentences are known wherever the levels are
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelsCh06 = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'home.make-together.';
  var BEATS = ['drum', 'bell', 'clap', 'bell'];
  var COLORS = ['door-red', 'door-blue', 'door-yellow'], PATTERNS = ['pattern-star', 'pattern-rainbow', 'pattern-wood'];
  // an item: id (the card), kind (what it counts as: two circles are both 'circle'), group (which place takes it), the sentence that names it
  function item(id, kind, glyph, label, group) { var o = { id: id, kind: kind, glyph: glyph, label: label, voice: 'item.ch06.' + kind }; if (group) o.group = group; return o; }
  function voice(n, hint) {
    var v = { instruction: P + 'L' + n + '.instruction', complete: 'common.complete-choice', correct: P + 'L' + n + '.correct' };
    if (hint) v.hints = [P + 'L' + n + '.hint.1'];   // 奶油's one line of the script
    return v;
  }
  var DOTS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣'];

  var LEVELS = [
    {
      levelId: P + 'L1',
      title: '家門的顏色',
      unit: '張',
      cardLook: 'big',
      stage: 'door',
      prompt: '請看看這些顏色和圖案，把你喜歡的兩張放到家門上。選好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('door-red', 'door-red', '🏡', '紅色', 'color'), item('door-blue', 'door-blue', '🏡', '藍色', 'color'), item('door-yellow', 'door-yellow', '🏡', '黃色', 'color'),
        item('pattern-star', 'pattern-star', '⭐', '星星圖案', 'pattern'), item('pattern-rainbow', 'pattern-rainbow', '🌈', '彩虹圖案', 'pattern'), item('pattern-wood', 'pattern-wood', '🌿', '木紋圖案', 'pattern')],
      slots: [{ id: 'color', capacity: 1, min: 1, accepts: ['color'], glyph: '🏡', caption: '家門的顏色', silhouette: true }, { id: 'pattern', capacity: 1, min: 1, accepts: ['pattern'], glyph: '🌿', caption: '家門的圖案', silhouette: true }],
      answer: [{ type: 'one-of', slot: 'color', kinds: COLORS }, { type: 'one-of', slot: 'pattern', kinds: PATTERNS }],
      beforeResult: 'ch06-hold',   // the finished door stays 1.5 s before 奶油 speaks (src/ui/ch06-ui.js; round-ui win)
      noWrong: true,   // a colour only goes in the colour place and a pattern in the pattern place: no wrong answer exists, so none is needed in the script
      result: { slot: 'color' },   // the colour the child chose says which `completeBy` sentence 奶油 says
      voice: voice(1, false)
    },
    {
      levelId: P + 'L2',
      title: '風鈴缺零件',
      unit: '個',
      cardLook: 'big',
      stage: 'chime',
      prompt: '請看風鈴上的形狀，把五個零件放回相同形狀的地方。放好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('circle-1', 'circle', '⚪', '圓形'), item('triangle-1', 'triangle', '⭐', '三角形'), item('line-1', 'line', '▫', '線條'), item('circle-2', 'circle', '⚪', '圓形'), item('triangle-2', 'triangle', '⭐', '三角形')],
      slots: [{ id: 'circle-a', capacity: 1, min: 1, glyph: '⚪', caption: '圓形', silhouette: true }, { id: 'triangle-a', capacity: 1, min: 1, glyph: '⭐', caption: '三角形', silhouette: true },
        { id: 'line-a', capacity: 1, min: 1, glyph: '▫', caption: '線條', silhouette: true, minTap: 64 }, { id: 'circle-b', capacity: 1, min: 1, glyph: '⚪', caption: '圓形', silhouette: true },
        { id: 'triangle-b', capacity: 1, min: 1, glyph: '⭐', caption: '三角形', silhouette: true }],
      answer: [{ type: 'match', pairs: [{ slot: 'circle-a', kind: 'circle' }, { slot: 'triangle-a', kind: 'triangle' }, { slot: 'line-a', kind: 'line' }, { slot: 'circle-b', kind: 'circle' }, { slot: 'triangle-b', kind: 'triangle' }] }],
      afterWin: 'ch06-chime',   // the chime sways and rings (src/ui/ch06-ui.js)
      voice: voice(2, true)
    },
    {
      levelId: P + 'L3',
      title: '彩虹節奏',
      unit: '張',
      cardLook: 'big',
      prompt: '請聽這段節奏，再把小鼓、小鈴和拍手圖卡排成一樣的聲音。排好了，就碰一碰畫面上的綠色勾勾吧。',
      stackSame: true,
      items: [item('drum-1', 'drum', '⚪', '小鼓'), item('drum-2', 'drum', '⚪', '小鼓'), item('bell-1', 'bell', '🔈', '小鈴'), item('bell-2', 'bell', '🔈', '小鈴'), item('clap-1', 'clap', '🙌', '拍手'), item('clap-2', 'clap', '🙌', '拍手')],
      slots: [1, 2, 3, 4].map(function (n) { return { id: 'step-' + n, capacity: 1, min: 1, glyph: DOTS[n - 1], dots: n, label: '第 ' + n + ' 個聲音' }; }),   // dots on the screen, no words (the label is for a reader)
      answer: [{ type: 'sequence', slots: ['step-1', 'step-2', 'step-3', 'step-4'], expect: BEATS }],
      // the rhythm is heard when the level opens and again after a wrong answer; the speaker plays it again (src/ui/ch06-ui.js lights the cards with the beats)
      replay: { key: 'ch06-rhythm', kind: 'listen', pattern: BEATS, auto: true, afterWrong: true },
      voice: voice(3, true)
    },
    {
      levelId: P + 'L4',
      title: '讓家好看也好走',
      unit: '件',
      cardLook: 'big',
      stage: 'room',
      prompt: '請看門口和走道，把家具放到不會擋路的地方；最後找一件裝飾，放在你喜歡的位置。放好了，就碰一碰畫面上的綠色勾勾吧。',
      items: [item('table', 'table', '🖼', '桌子'), item('chair', 'chair', '▫', '椅子'), item('decor-1', 'decor', '🌸', '裝飾'), item('decor-2', 'decor', '🌻', '裝飾')],
      startIn: { table: 'doorway', chair: 'walkway' },   // the room opens as the story says: the table stands in the doorway, the chair in the path (round.js startIn)
      ready: { moved: 1, kind: 'decor', atLeast: 1 },   // done is ready once something was moved and a decoration was put somewhere (a wrong arrangement still gets its hint)
      // the mat at the door and the path are where people walk: nothing may stand there; the room is where the furniture and the decoration go
      slots: [{ id: 'doorway', capacity: 4, min: 0, glyph: '👣', caption: '門口' }, { id: 'walkway', capacity: 4, min: 0, glyph: '👣', caption: '走道' }, { id: 'room', capacity: 4, min: 0, glyph: '🌿', caption: '屋裡' }],
      answer: [{ type: 'count', slot: 'doorway', equals: 0 }, { type: 'count', slot: 'walkway', equals: 0 },
        { type: 'kind-count', slot: 'room', kind: 'table', equals: 1 }, { type: 'kind-count', slot: 'room', kind: 'chair', equals: 1 }, { type: 'min-kind', slot: 'room', kind: 'decor', atLeast: 1 }],
      voice: voice(4, true)
    }
  ];

  return { LEVELS: LEVELS, BEATS: BEATS, COLORS: COLORS, PATTERNS: PATTERNS };
});
