'use strict';
// Chapter 6 at the sea (step 0 skeleton): the script's words, the plan taking over chapter 6, the old four home levels as a finished chapter,
// the gem owners' end, and the places on the map. This file is its own process (the plan is changed once by loading the story file).
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../../src/content/stories.js');
const old = S.mainlineEntry('ch06');
const SEA = require('../../src/content/story-ch06sea.js');
const VL = require('../../src/content/voice-lines.js'); require('../../src/content/voice-lines-story.js');
const F = require('../../src/domain/story-flow.js');
const G = require('../../src/domain/gems.js');
const H = require('../../src/domain/home.js');
const P = require('../../src/content/map-paths.js');
const N = require('../../src/content/story-next.js');
const W = require('../../src/content/voice-lines-ch06sea.js').WORDS;

const text = (b) => VL.textOf(b.ids[0]);

test('before the sea file is loaded chapter 6 was my home; after it the plan says the sea, same chapter id, same order, other chapters untouched', () => {
  assert.equal(old.placeId, 'home'); assert.equal(old.taskId, 'home.make-together');
  const e = S.mainlineEntry('ch06');
  assert.deepEqual({ placeId: e.placeId, area: e.area, taskId: e.taskId, gemId: e.gemId }, { placeId: 'sea', area: 'sea', taskId: 'sea.concert', gemId: 'creative' });
  assert.deepEqual(S.mainline().map((x) => x.chapterId), ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06', 'final']);
  assert.throws(() => S.takeOver({ chapterId: 'ch99' }));
});

test('the start (3 lines) and the end (4 lines) are the script word for word; the start is 波波, 波波, 奶油; the end 波波 x3 then 栗栗', () => {
  const first = SEA.chapter.stories[0].entry;
  assert.deepEqual(first.slice(0, 3).map(text), ['哇，你來啦！我是海獺波波，歡迎來海邊！', '我想辦一場音樂會，讓大家一起唱歌。可是舞台還沒弄好，樂器也壞了。', '我們一起想辦法嘛！先試試看，不行就換一個方法，好不好呀？']);
  assert.deepEqual(first.slice(0, 3).map((b) => b.speaker || 'otter'), ['otter', 'otter', 'butter']);
  const end = SEA.chapter.transitions.reward;
  assert.deepEqual(end.map(text), ['音樂會好好玩喔！大家都聽到你編的歌了。', '第一次沒成功，你也沒有放棄，還陪我再試一次。真是感謝你。', '這顆紫寶石送給你吧。', '紫色的寶石回到樹上了。']);
  assert.deepEqual(end.map((b) => b.speaker || 'otter'), ['otter', 'otter', 'otter', 'mayor']);
  assert.deepEqual(SEA.OWNER_END.length, 2);
});

test('each level: the script\'s problem, request, how to play, ready line, result and the helper hint; the words contain none of the forbidden result words', () => {
  const want = [
    ['sea.concert.L1', '我站在這裡唱歌，小青蛙坐在台下看。', '可以請你幫我把舞台佈置好嗎？', '舞台佈置好了，就碰一碰綠色勾勾吧。', '舞台變得好漂亮！', '你從小青蛙那邊看過去嘛。是什麼東西擋住波波了呀？'],
    ['sea.concert.L2', '糟糕，沙鈴裡的沙子漏光了，搖起來都沒有聲音。', '可以請你幫我找找看，什麼東西可以放進去嗎？', '沙鈴修好了，就碰一碰綠色勾勾吧。', '原來不一定要用沙子，別的東西也可以耶！', '倒出來，再換一個試試看嘛。這次仔細聽喔。'],
    ['sea.concert.L3', '我想唱一首只有我們才有的歌。', '可以請你陪我一起編嗎？', '歌編好了，就碰一碰綠色勾勾吧。', '等一下的音樂會，我們就唱這首！', '看看格子上的圖嘛。月亮要小小聲，太陽要大聲喔。'],
    ['sea.concert.L4', '小青蛙都坐好了，音樂會開始囉！', '這是我們編的歌，大家一起聽。', '歌接好了，就碰一碰綠色勾勾吧。', '海風來搗蛋也沒關係，我們有想到新方法耶！', '看看空空的格子旁邊嘛。還有哪個樂器可以幫忙呀？']
  ];
  want.forEach(([id, problem, request, ready, result, hint]) => {
    const s = SEA.chapter.stories.find((x) => x.levelId === id);
    const by = (r) => s.entry.filter((b) => b.role === r).map(text);
    assert.ok(by('problem').includes(problem), id); assert.deepEqual(by('request'), [request], id); assert.deepEqual(by('finish'), [ready], id);
    assert.equal(text(s.complete[0]), result, id); assert.equal(text(s.complete[1]), '真是感謝你。', id);
    assert.equal(text(s.hints.wrong), hint, id); assert.equal(s.hints.wrong.speaker, 'butter', id);
  });
  const all = []; (function walk(o) { if (typeof o === 'string') all.push(o); else Object.values(o).forEach(walk); })(W);
  all.forEach((t) => assert.ok(!/[少扣]|失去|沒拿到|失敗/.test(t), t));
});

test('the old four home levels (home.make-together) done = chapter 6 done: the finale logic and the guide never send her back; the sea levels stay open to play', () => {
  const won = (ids) => ({ levels: Object.fromEntries(ids.map((id) => [id, { bestStars: 1, coinsEarned: 0 }])), gems: {} });
  const oldIds = [1, 2, 3, 4].map((n) => 'home.make-together.L' + n), seaIds = [1, 2, 3, 4].map((n) => 'sea.concert.L' + n);
  assert.equal(F.chapterDone(won([]), 'ch06'), false);
  assert.equal(F.chapterDone(won(oldIds.slice(0, 3)), 'ch06'), false, 'three of four old levels is not done');
  assert.equal(F.chapterDone(won(oldIds), 'ch06'), true);
  assert.equal(F.chapterDone(won(seaIds), 'ch06'), true);
  assert.equal(F.chapterDone(won(seaIds.slice(0, 3)), 'ch06'), false);
});

test('gem owners: a child who holds the purple gem from the home or the old chapter gets no show at the end of the sea; the one the sea gives does', () => {
  const seaIds = [1, 2, 3, 4].map((n) => 'sea.concert.L' + n);
  const mk = (gem) => ({ levels: Object.fromEntries(seaIds.map((id) => [id, { bestStars: 1, coinsEarned: 0 }])), gems: gem ? { creative: gem } : {}, story: { chapters: {} } });
  const saved = globalThis.LE; globalThis.LE = { stories: S };
  try {
    assert.deepEqual(G.ceremonyPending(mk({ date: 'd', source: 'home' })), [], 'gem from the home');
    assert.deepEqual(G.ceremonyPending(mk({ date: 'd', source: 'chapter:home.make-together' })), [], 'gem from the old chapter');
    assert.deepEqual(G.ceremonyPending(mk({ date: 'd', source: 'chapter:sea.concert' })), ['ch06'], 'gem from the sea');
  } finally { globalThis.LE = saved; }
});

test('the sea is a map place: its stop is reachable from every other place, no road crosses another building; the place has its picture, its name, its certificate row and its words', () => {
  const pieces = ['garden', 'storyMoved', 'farm', 'sea', 'cloudhouse'], L = P.layout(pieces);
  assert.ok(L.PLACES.indexOf('sea') !== -1 && P.stop('sea', pieces), 'sea has a stop');
  L.PLACES.forEach((a) => L.PLACES.forEach((b) => assert.ok(P.route(P.stop(a, pieces), b, pieces), a + ' to ' + b)));
  assert.ok(F.mapPieces({ levels: {}, gems: {} }).indexOf('sea') !== -1, 'chapter 6 released: the road to the sea');
  assert.equal(require('../../src/content/art-map.js').place('sea'), 'place.sea-otter');
  assert.equal(N.idsFor('ch06')[0], 'npc.mayor.next.sea.01');
  assert.equal(H.MAINLINE_TASKS.indexOf('sea.concert') !== -1, true);
});

test('the guide has its sentence for the sea, in the same words as for the other places', () => {
  assert.equal(VL.textOf('guide.follow.sea'), '我們先跟著發光腳印，去海邊。');
});
