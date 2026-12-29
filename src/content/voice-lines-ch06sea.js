/* The sentences of chapter 6, the sea concert (波波 the sea otter, 奶油 the helper): the script's words, word for word (tests/unit/story-ch06sea.test.js compares them
   with the script). WORDS holds them in one place: the story file (story-ch06sea.js) takes the sentences of the entry, the result and the end from here, and the levels
   take the lines a level says while it is played (what 波波 says about a try, 奶油's hint). Each line is one voice line; none is recorded yet (speech synthesis).
   Also registers what a level says by itself on the pages that are not the story (the instruction, the result, the hint) and the lines said while playing.
   Classic script: window.LE.voiceLinesCh06Sea and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { voiceLines: require('./voice-lines.js') } : root.LE;
  var api = factory(deps.voiceLines);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.voiceLinesCh06Sea = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (voiceLines) {
  'use strict';

  var P = 'sea.concert.';
  var THANKS = '真是感謝你。';
  var WORDS = Object.freeze({
    start: Object.freeze(['哇，你來啦！我是海獺波波，歡迎來海邊！', '我想辦一場音樂會，讓大家一起唱歌。可是舞台還沒弄好，樂器也壞了。', '我們一起想辦法嘛！先試試看，不行就換一個方法，好不好呀？']),
    s1: Object.freeze({
      problem: Object.freeze(['我站在這裡唱歌，小青蛙坐在台下看。']),
      request: Object.freeze(['可以請你幫我把舞台佈置好嗎？']),
      point: Object.freeze(['想一想，高高的東西要放哪裡，小青蛙才看得到我呢？', '放好了，就拉開布幕試試看。']),
      ready: '舞台佈置好了，就碰一碰綠色勾勾吧。',
      complete: Object.freeze(['舞台變得好漂亮！', THANKS]),
      wrong: '你從小青蛙那邊看過去嘛。是什麼東西擋住波波了呀？',
      react: Object.freeze({ blocked: '咦，小青蛙看不到我耶。', seen: '看到了，看到了！小青蛙在跟我揮手耶！' })
    }),
    s2: Object.freeze({
      problem: Object.freeze(['糟糕，沙鈴裡的沙子漏光了，搖起來都沒有聲音。']),
      request: Object.freeze(['可以請你幫我找找看，什麼東西可以放進去嗎？']),
      point: Object.freeze(['選一個放進去，搖一搖，聽聽看有沒有聲音。']),
      pointBy: Object.freeze({ any: '選一個放進去，搖一搖，聽聽看有沒有聲音。', soft: '我想要小小聲的沙鈴，像海浪輕輕的。你搖搖看，哪一個比較像？', loud: '我想要大聲的沙鈴，讓大家都聽得到。你搖搖看，哪一個比較大聲？', two: '這裡有兩支沙鈴，一支要小小聲，一支要大聲。你來試試看。' }),
      ready: '沙鈴修好了，就碰一碰綠色勾勾吧。',
      complete: Object.freeze(['原來不一定要用沙子，別的東西也可以耶！', THANKS]),
      wrong: '倒出來，再換一個試試看嘛。這次仔細聽喔。',
      react: Object.freeze({ none: '咦，怎麼沒有聲音呀？', off: '這個聲音也很好聽，可是不是我要的耶。', ok: '有聲音了！就是這個！' })
    }),
    s3: Object.freeze({
      problem: Object.freeze(['我想唱一首只有我們才有的歌。']),
      request: Object.freeze(['可以請你陪我一起編嗎？']),
      point: Object.freeze(['先碰碰樂器，聽聽看是什麼聲音。', '有小月亮的地方要小小聲，有大太陽的地方要大聲，其他的你自己想。', '編好了，就放出來聽聽看。']),
      pointBy: Object.freeze({ moon: '有小月亮的地方要小小聲，其他的你自己想。' }),   // tier 1 (only the moon is on the cells): the script's second sentence without the sun part
      ready: '歌編好了，就碰一碰綠色勾勾吧。',
      complete: Object.freeze(['等一下的音樂會，我們就唱這首！', THANKS]),
      wrong: '看看格子上的圖嘛。月亮要小小聲，太陽要大聲喔。',
      react: Object.freeze({ off: '這裡好像不太對耶，我們改改看。', ok: '哇，好好聽喔！這是你編的歌耶！' })
    }),
    s4: Object.freeze({
      problem: Object.freeze(['小青蛙都坐好了，音樂會開始囉！']),
      request: Object.freeze(['這是我們編的歌，大家一起聽。']),
      requestDefault: '我準備了一首歌，大家一起聽。',   // when the child has made no song: the default song is played
      point: Object.freeze(['聽聽看，哪裡沒有聲音了？', '換別的樂器試試看，讓歌接回來。']),
      ready: '歌接好了，就碰一碰綠色勾勾吧。',
      complete: Object.freeze(['海風來搗蛋也沒關係，我們有想到新方法耶！', THANKS]),
      wrong: '看看空空的格子旁邊嘛。還有哪個樂器可以幫忙呀？',
      react: Object.freeze({ wind: '啊！海風把我的樂器吹走了！', gapOne: '歌裡面空了一格，可以請你幫我想辦法嗎？', gapMany: '歌裡面空了好幾格，可以請你幫我想辦法嗎？', off: '好像還差一點點，我們再換換看。', ok: '接回來了！歌又可以唱下去了！' })
    }),
    // the end of the chapter: 波波 three times, 栗栗 (the mayor) last; a child who already holds the gem hears the first two only
    end: Object.freeze(['音樂會好好玩喔！大家都聽到你編的歌了。', '第一次沒成功，你也沒有放棄，還陪我再試一次。真是感謝你。', '這顆紫寶石送給你吧。', '紫色的寶石回到樹上了。'])
  });

  var LINES = {};
  [1, 2, 3, 4].forEach(function (n) {
    var w = WORDS['s' + n];
    LINES[P + 'L' + n + '.instruction'] = w.point.join('') + w.ready;
    LINES[P + 'L' + n + '.correct'] = w.complete[0];
    LINES[P + 'L' + n + '.hint.1'] = w.wrong;
    Object.keys(w.react).forEach(function (k) { LINES[P + 'L' + n + '.react.' + k] = w.react[k]; });
  });
  LINES[P + 'L2.point.soft'] = WORDS.s2.pointBy.soft; LINES[P + 'L2.point.loud'] = WORDS.s2.pointBy.loud; LINES[P + 'L2.point.two'] = WORDS.s2.pointBy.two;
  LINES[P + 'L3.point.moon'] = WORDS.s3.pointBy.moon;
  LINES[P + 'L4.request.default'] = WORDS.s4.requestDefault;
  var PENDING = Object.freeze(Object.keys(LINES));
  Object.freeze(LINES);
  voiceLines.register(LINES);

  return { WORDS: WORDS, LINES: LINES, PENDING: PENDING, P: P };
});
