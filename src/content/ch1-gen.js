/* Chapter 1 (the fruit shop), a new question every time a level begins: "look closely, then count to just right".
   gen(n, tier, seed, lastKey) -> a level INSTANCE: the same shape as an entry of levels-fruit.js (items, slots, answer, goal ...) plus
     tier (1..3), key (a string that names the question; never the same as lastKey), counts (the numbers the words say), and say:
     the sentences of this question, each a { id, text } with a fixed id (the list is finite: catalog() enumerates every one, for recording).
   The numbers are said 兩顆 / 兩根, not 二 (numWord); apples are counted with 顆, bananas with 根.
   Pure: no DOM, no save, no clock. The seed makes a question repeatable (tests make 300 for each level and tier).
   The tier comes from how many times the child has passed the level (tierFor): 0 -> 1, 1 -> 2, more -> 2 or 3 by the seed.
   Classic script: window.LE.ch1Gen and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.ch1Gen = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var P = 'math.count.fruit.';
  var WORDS = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九', '十'];
  function w(n) { return WORDS[n]; }
  var FRUIT = {
    apple: { name: '蘋果', red: '紅蘋果', m: '顆', glyph: '🍎', color: '紅紅', voice: 'item.fruit.apple' },
    banana: { name: '香蕉', red: '香蕉', m: '根', glyph: '🍌', color: '黃黃', voice: 'item.fruit.banana' },
    leaf: { name: '葉子', red: '葉子', m: '片', glyph: '🍃', color: '綠綠', voice: 'item.fruit.leaf' }
  };
  var CATS = {   // chapter 2's cards: two different pictures in each kind
    animal: { name: '動物', cards: [['animal-1', '兔', '兔子', 'item.ch02.rabbit'], ['animal-2', '松', '松鼠', 'item.ch02.squirrel']], basket: '動物籃' },
    food: { name: '食物', cards: [['food-1', '🍎', '蘋果', 'item.fruit.apple'], ['food-2', '🍌', '香蕉', 'item.fruit.banana']], basket: '食物籃' },
    tool: { name: '工具', cards: [['tool-1', '槌', '槌子', 'item.ch02.hammer'], ['tool-2', '鏟', '鏟子', 'item.ch02.shovel']], basket: '工具籃' }
  };
  var CAT_IDS = ['animal', 'food', 'tool'];

  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function pick(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }   // an integer a..b
  function shuffle(r, list) { var o = list.slice(); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = o[i]; o[i] = o[j]; o[j] = t; } return o; }
  function oneOf(r, list) { return list[Math.floor(r() * list.length)]; }

  function tierFor(passes, r) { return passes <= 0 ? 1 : passes === 1 ? 2 : (r() < 0.5 ? 2 : 3); }

  function pieces(kind, n, idPrefix, extra, label) {
    var out = [], f = FRUIT[kind];
    for (var i = 1; i <= n; i++) out.push(Object.assign({ id: (idPrefix || kind + '-') + i, kind: kind, glyph: f.glyph, label: label || f.name, voice: f.voice }, extra || {}));
    return out;
  }
  function redApples(prefix, n, extra) {
    var out = [];
    for (var i = 1; i <= n; i++) out.push(Object.assign({ id: prefix + i, kind: 'apple', glyph: FRUIT.apple.glyph, label: '紅蘋果', voice: 'item.apple' }, extra || {}));
    return out;
  }
  function line(id, text) { return { id: id, text: text }; }
  var V = 'npc.rabbit.m0';

  // ---- the sentences (one place; catalog() runs the same functions over every number) ----
  var S = {
    // level 1
    l1request: function (k, n) { var f = FRUIT[k]; return line(V + '1.v.request.' + k + '.' + n, '{villagerName}需要' + w(n) + f.m + f.red + '，可以請你幫我找出來嗎？'); },
    l1total: function (k, n) { var f = FRUIT[k]; return line(V + '1.v.request.total.' + k + '.' + n, '{villagerName}一共需要' + w(n) + f.m + f.red + '，可以請你幫我補齊嗎？'); },
    l1touch: function (k) { var f = FRUIT[k]; return line(V + '1.v.point.touch.' + k, '碰一碰' + f.red + '，再碰一碰籃子，' + f.red + '就會跳進去唷。'); },
    l1have: function (k, n) { var f = FRUIT[k]; return line(V + '1.v.point.have.' + k + '.' + n, '籃子裡已經有' + w(n) + f.m + f.red + '了。'); },
    l1more: function (k) { var f = FRUIT[k]; return line(V + '1.v.point.more.' + k, '再數數看，還差幾' + f.m + '？'); },
    sure: function (n) { return line(V + n + '.v.finish.sure', '覺得剛剛好了，就碰一碰綠色勾勾吧。'); },   // tier 3 of levels 1, 3, 4: the places are more than the number asked for, so the last sentence does not say it is done
    l1finish: function (k) { var f = FRUIT[k]; return line(V + '1.v.finish.' + k, f.red + '放好了，就碰一碰綠色勾勾吧。'); },
    l1idle: function (k) { var f = FRUIT[k]; return line(V + '1.v.hint.idle.' + k, '慢慢看喔，' + f.color + '的' + f.name + '就在這裡。'); },
    l1kind: function (k) { var f = FRUIT[k]; return line(V + '1.v.hint.kind.' + k, '嗯……客人要的是' + f.red + '喔。你看看桌上，哪些是' + f.red + '呀？'); },
    // level 2 (level 2 of the tiers: fruit; the others: cards of animals, food and tools - no word 水果 there)
    l2baskets: function (a, b) { return line(V + '2.v.request.' + a + '.' + b, '我有兩個籃子，一個裝' + (FRUIT[a] || CATS[a]).name + '，一個裝' + (FRUIT[b] || CATS[b]).name + '。'); },
    l2baskets3: function () { return line(V + '2.v.request.three', '我有三個籃子，分別裝動物、食物和工具。'); },
    l2askFruit: function () { return line(V + '2.v.request.ask', '可以請你幫我把水果分到籃子裡嗎？'); },
    l2askCards: function () { return line(V + '2.v.request.ask.cards', '可以請你幫我把圖卡分到籃子裡嗎？'); },
    l2pointFruit: function () { return line(V + '2.v.point.sort', '你看籃子上的水果圖案，找和它一樣的水果。'); },
    l2pointCards: function () { return line(V + '2.v.point.sort.cards', '你看籃子上的圖案，想一想，每張圖卡是哪一個籃子的？'); },
    l2problemCards: function () { return line(V + '2.v.problem.cards', '風把圖卡吹得亂七八糟，全都混在一起了。'); },
    l2finish: function (kind) { return line(V + '2.v.finish.' + kind, (kind === 'fruit' ? '水果' : '圖卡') + '分好了，就碰一碰綠色勾勾吧。'); },
    l2idleCards: function () { return line(V + '2.v.hint.idle.cards', '我們一起看看籃子上的圖案，好不好呀？'); },
    l2leftCards: function () { return line(V + '2.v.hint.left.cards', '還有圖卡沒有回家耶。看看籃子上的圖案，把它放進去吧。'); },   // some cards are still on the table
    l2leftFruit: function () { return line(V + '2.v.hint.left.fruit', '還有水果沒有回家耶。看看籃子上的圖案，把它放進去吧。'); },
    l4leaf: function () { return line(V + '4.v.hint.leaf', '咦，籃子裡有葉子耶。葉子不是水果，要拿出來喔。'); },   // a leaf in the basket, whatever the numbers
    l2kindCards: function () { return line(V + '2.v.hint.kind.cards', '啊，再看看籃子上的圖案嘛。不急喔，慢慢想。'); },
    l2done1Cards: function () { return line(V + '2.v.complete.cards.01', '圖卡都分好了，現在一眼就能找到。'); },
    // level 3
    l3need: function (n) { return line(V + '3.v.request.need.' + n, '可以請你先數一數，再陪我把' + w(n) + '顆紅蘋果放回空的位置嗎？'); },
    l3total: function (n) { return line(V + '3.v.request.total.' + n, '架子上要有' + w(n) + '顆紅蘋果，可以請你幫我補齊嗎？'); },
    l3have: function (n) { return line(V + '3.v.point.have.' + n, '架上已經有' + w(n) + '顆了。數數看，還差幾顆？'); },
    l3look: function () { return line(V + '3.v.point.look', '你看，水果架上還有空空的位置。'); },
    l3short: function () { return line(V + '3.v.hint.short', '咦，架子上好像還不夠耶。我們再數數看嘛。'); },   // the shelf has more places than the answer: "where is it empty" would send a child to fill them all
    l3over: function () { return line(V + '3.v.hint.extra', '咦，架子上好像太多了耶。多的可以拿下來喔。'); },
    l3kind: function () { return line(V + '3.v.hint.kind', '嗯……這裡要放的是紅蘋果喔。你看看桌上，哪些是紅蘋果呀？'); },
    l3put: function () { return line(V + '3.v.point.put', '把紅蘋果放回去吧。'); },
    // level 4
    l4problem: function (t) { return line(V + '4.v.problem.' + t, '我們要準備' + w(t) + '個水果，大家才有東西一起分享。'); },
    l4ask: function (a, b, t) { return line(V + '4.v.request.' + a + '.' + b, '野餐籃要放' + w(a) + '顆蘋果和' + w(b) + '根香蕉，剛好' + w(t) + '個水果。'); },
    l4pick: function () { return line(V + '4.v.request.pick', '你看桌上的水果，把野餐籃裝得剛剛好吧。'); },
    l4has: function (a, b) { return line(V + '4.v.point.has.' + a + '.' + b, '籃子裡已經有' + (a ? w(a) + '顆蘋果' : '') + (a && b ? '和' : '') + (b ? w(b) + '根香蕉' : '') + '了。'); },
    l4check: function () { return line(V + '4.v.point.check', '再數數看，每一種都剛剛好嗎？'); },
    l4idle: function () { return line(V + '4.v.hint.idle', '我們一起數數看嘛，每一種各要幾個呀？'); },
    l4over: function () { return line(V + '4.v.hint.kind.over', '咦，籃子裡好像太多了耶。多的可以拿出來喔。'); },
    l4short: function () { return line(V + '4.v.hint.kind.short', '咦，籃子裡好像還不夠耶。少的再放進去就好啦。'); },
    l4finish: function (t) { return line(V + '4.v.finish.' + t, w(t) + '個水果放好了，就碰一碰綠色勾勾吧。'); }
  };

  // ---- the four levels ----
  function level1(tier, r) {
    var k = oneOf(r, ['apple', 'banana']), f = FRUIT[k], n, items, slotCap, fixed = 0, total, say = {}, goalN;
    if (tier === 1) { n = pick(r, 2, 4); items = pieces(k, n + pick(r, 1, 2), k + '-').concat(otherThings(r, pick(r, 2, 3), k)); total = n; }
    else if (tier === 2) { n = pick(r, 4, 6); items = pieces(k, n + 1, k + '-').concat(otherThings(r, pick(r, 3, 4), k)); total = n; }
    else { total = pick(r, 3, 5); fixed = pick(r, 1, Math.min(2, total - 1)); n = total - fixed; items = pieces(k, fixed, 'fixed-' + k + '-', { fixedIn: 'basket' }).concat(pieces(k, n + pick(r, 1, 2), k + '-'), otherThings(r, pick(r, 2, 3), k)); }
    slotCap = tier === 3 ? total + pick(r, 1, 2) : total;
    goalN = total;
    var glyphs = []; for (var i = 0; i < goalN; i++) glyphs.push(f.glyph);
    if (tier === 3) say = { request: [S.l1total(k, total)], point: [S.l1have(k, fixed), S.l1more(k)] };
    else say = { request: [S.l1request(k, n)], point: [S.l1touch(k)] };
    say.finish = [tier === 3 ? S.sure(1) : S.l1finish(k)]; say.hints = [S.l1idle(k), S.l1kind(k)];
    return {
      items: items, goal: { glyphs: glyphs, label: '兔子要的' + f.name },
      slots: [{ id: 'basket', capacity: slotCap, min: 0, glyph: 'svg:basket', label: '籃子' }], minPlaced: 1,
      answer: [{ type: 'count', slot: 'basket', equals: total, kind: k }],
      prompt: '兔子要' + w(total) + f.m + f.name + '。請從桌上挑出' + f.name + '放進籃子。',
      counts: { kind: k, total: total, need: n, fixed: fixed }, say: say, keyParts: [k, total, fixed]
    };
  }
  function otherThings(r, count, avoid) {
    var kinds = ['apple', 'banana', 'leaf'].filter(function (k) { return k !== avoid; }), out = [];
    for (var i = 0; i < count; i++) { var k = kinds[(i + pick(r, 0, 1)) % kinds.length]; out = out.concat(pieces(k, 1, k + '-o' + (i + 1) + '-')); }
    return out;
  }

  function level2(tier, r) {
    var say, items = [], slots = [], answer = [], a, b, na, nb, parts;
    if (tier === 1) {
      na = pick(r, 2, 4); nb = pick(r, 2, 4); if (nb === na) nb = na === 4 ? 3 : na + 1;
      var order = r() < 0.5 ? ['apple', 'banana'] : ['banana', 'apple'];
      items = pieces('apple', na).concat(pieces('banana', nb));
      slots = order.map(function (k) { return { id: 'basket-' + k, capacity: k === 'apple' ? na : nb, min: 0, glyph: FRUIT[k].glyph, label: FRUIT[k].name + '籃' }; });
      answer = [{ type: 'count', slot: 'basket-apple', equals: na, kind: 'apple' }, { type: 'count', slot: 'basket-banana', equals: nb, kind: 'banana' }];
      say = { request: [S.l2baskets(order[0], order[1]), S.l2askFruit()], point: [S.l2pointFruit()], finish: [S.l2finish('fruit')] };
      parts = [order.join(''), na, nb];
    } else {
      var cats = tier === 2 ? shuffle(r, CAT_IDS).slice(0, 2) : shuffle(r, CAT_IDS);
      cats.forEach(function (c) {
        CATS[c].cards.forEach(function (cd) { items.push({ id: cd[0], kind: c, glyph: cd[1], label: cd[2], voice: cd[3] }); });
        slots.push({ id: 'basket-' + c, capacity: 2, min: 0, glyph: 'svg:basket', label: CATS[c].basket });
        answer.push({ type: 'count', slot: 'basket-' + c, equals: 2, kind: c });
      });
      say = { problem: [S.l2problemCards()], request: [tier === 2 ? S.l2baskets(cats[0], cats[1]) : S.l2baskets3(), S.l2askCards()], point: [S.l2pointCards()], finish: [S.l2finish('cards')], hints: [S.l2idleCards(), S.l2kindCards()], complete: [S.l2done1Cards(), line('npc.rabbit.m02.complete.02', '真是太感謝你了。')] };
      parts = cats;
    }
    return { items: shuffle(r, items), slots: slots, minPlaced: 1, answer: answer, slotLook: 'rows', prompt: '把水果分到相同圖案的籃子裡。', counts: { baskets: slots.length }, say: say, keyParts: parts };
  }

  function level3(tier, r) {
    var total, fixed, need, extra, cap, say;
    if (tier === 1) { total = pick(r, 4, 6); fixed = pick(r, 1, Math.min(3, total - 2)); extra = pick(r, 0, 1); }
    else if (tier === 2) { total = pick(r, 5, 7); fixed = pick(r, 1, 3); extra = pick(r, 1, 2); }
    else { total = pick(r, 5, 6); fixed = pick(r, 1, 3); extra = pick(r, 1, 2); }
    need = total - fixed;
    cap = tier === 3 ? total + pick(r, 1, 2) : total;
    var bananas = Math.min(pick(r, 2, 3), 11 - (fixed + need + extra));
    var items = redApples('shelf-apple-', fixed, { fixedIn: 'shelf' }).concat(redApples('apple-', need + extra), pieces('banana', bananas));
    say = tier === 1 ? { request: [S.l3need(need)], point: [S.l3look(), S.l3put()] } : { request: [S.l3total(total)], point: (cap > total ? [S.l3have(fixed)] : [S.l3look(), S.l3have(fixed)]) };   // (a shelf with more places than the answer is not "empty places to fill")
    say.finish = [tier === 3 ? S.sure(3) : line(V + '3.v.finish', '蘋果架補好了，就碰一碰綠色勾勾吧。')];
    return { items: items, slots: [{ id: 'shelf', capacity: cap, min: 0, glyph: '🗄️', label: '架子' }], minPlaced: 1, slotLook: 'rows',
      answer: [{ type: 'count', slot: 'shelf', equals: total, kind: 'apple' }], prompt: '架上已經有' + w(fixed) + '顆紅蘋果，請補到' + w(total) + '顆。',
      counts: { total: total, fixed: fixed, need: need }, say: say, keyParts: [total, fixed, cap] };
  }

  // how many times the child must touch a card to make the basket right: put in what is missing, take out what is too much
  function moves(a, b, sa, sb) { return Math.max(0, a - sa) + Math.max(0, b - sb) + Math.max(0, sa - a) + Math.max(0, sb - b); }
  function level4(tier, r) {
    var t = tier === 1 ? pick(r, 4, 5) : tier === 2 ? pick(r, 6, 7) : pick(r, 5, 7);
    var a = pick(r, 1, t - 1), b = t - a, say, startA = 0, startB = 0, startIn = {};
    var items = pieces('apple', a + 1).concat(pieces('banana', b + 1), pieces('leaf', pick(r, 2, 3)));
    var cap = t;
    if (tier === 3) {
      do {
        startA = pick(r, 0, a); startB = pick(r, 0, b);
        if (r() < 0.5) { if (r() < 0.5) startA = a + 1; else startB = b + 1; }
      } while ((startA === a && startB === b) || startA + startB < 2 || startA + startB > 4 || moves(a, b, startA, startB) < 2);
      cap = t + 2;
      var ia = 0, ib = 0;   // level.startIn { itemId: slotId } (round.js): these cards start in the basket and can be taken out
      items.forEach(function (it) { if (it.kind === 'apple' && ia < startA) { ia++; startIn[it.id] = 'basket'; } else if (it.kind === 'banana' && ib < startB) { ib++; startIn[it.id] = 'basket'; } });
    }
    var glyphs = []; for (var i = 0; i < a; i++) glyphs.push('🍎'); for (i = 0; i < b; i++) glyphs.push('🍌');
    say = { problem: [S.l4problem(t)], request: [S.l4ask(a, b, t), S.l4pick()], point: [], finish: [tier === 3 ? S.sure(4) : S.l4finish(t)] };
    if (tier === 3) { say.point = [S.l4has(startA, startB), S.l4check()]; say.hints = [S.l4idle(), startA > a || startB > b ? S.l4over() : S.l4short()]; }
    return { items: items, startIn: startIn, slots: [{ id: 'basket', capacity: cap, min: 0, glyph: 'svg:basket', label: '籃子' }], minPlaced: 1, slotLook: 'rows', goal: { glyphs: glyphs, label: '籃子要裝的水果' },
      answer: [{ type: 'count', slot: 'basket', equals: t }, { type: 'kind-count', slot: 'basket', kind: 'apple', equals: a }, { type: 'kind-count', slot: 'basket', kind: 'banana', equals: b }],
      prompt: '籃子要' + w(t) + '個水果：' + w(a) + '顆蘋果、' + w(b) + '根香蕉。', counts: { total: t, apples: a, bananas: b, startApples: startA, startBananas: startB }, say: say, keyParts: [a, b, startA, startB] };
  }

  var BUILD = { 1: level1, 2: level2, 3: level3, 4: level4 };
  var MAX_CARDS = 11;

  // gen(n, tier, seed, lastKey): a question of level n (1..4), never the one named lastKey. A repeat is re-rolled from the same stream (still a pure function of the seed).
  function gen(n, tier, seed, lastKey) {
    var r = rng(seed), q = null;
    for (var tries = 0; tries < 60; tries++) {
      q = BUILD[n](tier, r);
      q.key = n + '.' + tier + ':' + q.keyParts.join('/');
      if (q.key !== lastKey && q.items.length <= MAX_CARDS) break;
    }
    q.levelId = P + 'L' + n; q.tier = tier; q.seed = seed >>> 0; q.vars = varsOf(n, q.counts);
    q.voice = { hintsBy: hintsBy(n, q) };
    return q;
  }
  // The helper's line for a wrong answer, by where it went wrong (round.js: kind = something of the wrong kind is there, extra = too many, short = not enough).
  // A question never says a sentence of the old fixed levels (math.count.fruit.Ln.hint.*: "exactly three apples"): every id here is this question's own, a
  // line of the finished script that has no number or fruit in it, or the question's own instruction. Both mistakes at once: the wrong kind comes first (round.js).
  function hintsBy(n, q) {
    var instr = P + 'L' + n + '.instruction';
    if (n === 1) return { kind: S.l1kind(q.counts.kind).id, extra: S.l4over().id, short: S.l4short().id };
    if (n === 2) return { kind: S.l2kindCards().id, extra: instr, short: (q.tier === 1 ? S.l2leftFruit() : S.l2leftCards()).id };
    if (n === 3) return { kind: S.l3kind().id, extra: S.l3over().id, short: q.slots[0].capacity > q.counts.total ? S.l3short().id : 'npc.rabbit.m03.hint.kind' };   // short with places to spare: count again; the shelf exactly full: where is it empty
    return { kind: instr, extra: S.l4over().id, short: S.l4short().id, foreign: S.l4leaf().id };
  }
  function varsOf(n, c) {
    var v = {};
    if (n === 1) { v.appleCount = c.kind === 'apple' ? w(c.total) : undefined; }
    if (n === 2) v.basketCount = w(c.baskets);
    if (n === 3) { v.needCount = w(c.need); v.fixedCount = w(c.fixed); v.shelfTotal = w(c.total); }
    if (n === 4) { v.basketTotal = w(c.total); v.applesInBasket = w(c.apples); v.bananasInBasket = w(c.bananas); }
    Object.keys(v).forEach(function (k) { if (v[k] === undefined) delete v[k]; });
    return v;
  }

  // every sentence any question can say (id -> text), by running the sentence functions over every number the generator uses
  function catalog() {
    var out = {};
    function put(l) { out[l.id] = l.text; }
    var n, a, b, t;
    ['apple', 'banana'].forEach(function (kk) { for (n = 1; n <= 6; n++) { put(S.l1request(kk, n)); put(S.l1total(kk, n)); put(S.l1have(kk, n)); } put(S.l1touch(kk)); put(S.l1more(kk)); put(S.l1finish(kk)); put(S.l1idle(kk)); put(S.l1kind(kk)); });
    var all = ['apple', 'banana'].concat(CAT_IDS);
    all.forEach(function (x) { all.forEach(function (y) { if (x !== y) put(S.l2baskets(x, y)); }); });
    put(S.l2baskets3()); put(S.l2askFruit()); put(S.l2askCards()); put(S.l2pointFruit()); put(S.l2pointCards()); put(S.l2problemCards());
    put(S.l2finish('fruit')); put(S.l2finish('cards')); put(S.l2idleCards()); put(S.l2kindCards()); put(S.l2leftCards()); put(S.l2leftFruit()); put(S.l4leaf()); put(S.l2done1Cards()); put(line('npc.rabbit.m02.complete.02', '真是太感謝你了。'));
    for (n = 1; n <= 7; n++) { put(S.l3need(n)); put(S.l3total(n)); put(S.l3have(n)); }
    put(S.sure(1)); put(S.sure(3)); put(S.sure(4)); put(S.l3look()); put(S.l3put()); put(S.l3short()); put(S.l3over()); put(S.l3kind()); put(line(V + '3.v.finish', '蘋果架補好了，就碰一碰綠色勾勾吧。'));
    for (t = 4; t <= 7; t++) { put(S.l4problem(t)); put(S.l4finish(t)); for (a = 1; a < t; a++) { b = t - a; put(S.l4ask(a, b, t)); } }
    for (a = 0; a <= 5; a++) for (b = 0; b <= 5; b++) if (a + b >= 2 && a + b <= 4) put(S.l4has(a, b));
    put(S.l4pick()); put(S.l4check()); put(S.l4idle()); put(S.l4over()); put(S.l4short());
    return out;
  }

  return { gen: gen, tierFor: tierFor, catalog: catalog, numWord: w, MAX_CARDS: MAX_CARDS, rng: rng };
});
