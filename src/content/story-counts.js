/* The numbers a story says about the fruit shop, taken from the LEVELS (never typed in): how many apples the order wants, how many
   baskets, how many apples are still to be put on the shelf, what the picnic basket must hold. A sentence of the story that says a number
   asks this file; when a level's data changes, the sentence changes with it (tests/unit/story-counts.test.js checks that every number the
   child hears for a fruit level is one the level's data gives).
   numWord(n): the word a voice says for a count in front of a measure word (顆 個 根 樣): 2 is 兩, not 二.
   countsOf(levelId) -> { appleCount, basketCount, needCount, fixedCount, shelfTotal, basketTotal, applesInBasket, bananasInBasket } (numbers; only those the level has).
   varsOf(levelId) -> the same, as the words for {appleCount}, {needCount} ... (numWord). currentCount(levelId, placedApples) -> number on the shelf now.
   Classic script: window.LE.storyCounts and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { fruit: require('./levels-fruit.js') } : root.LE;
  var api = factory(deps.levelsFruit || deps.fruit);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.storyCounts = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (fruit) {
  'use strict';

  var WORDS = ['零', '一', '兩', '三', '四', '五', '六', '七', '八', '九', '十'];
  function numWord(n) {
    if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error('numWord: only 0..10 are said as one word, got ' + n);
    return WORDS[n];
  }

  function level(id) {
    var list = fruit.LEVELS, i;
    for (i = 0; i < list.length; i++) if (list[i].levelId === id) return list[i];
    return null;
  }
  function clause(l, type, kind, slot) {
    return l.answer.filter(function (c) { return c.type === type && (kind === undefined || c.kind === kind) && (slot === undefined || c.slot === slot); })[0] || null;
  }
  function fixedOf(l, kind) { return l.items.filter(function (it) { return it.fixedIn !== undefined && (kind === undefined || it.kind === kind); }).length; }

  function countsOf(levelId) {
    var l = level(levelId), out = {};
    if (!l) return null;
    var apples = clause(l, 'count', 'apple');
    if (levelId.slice(-2) === 'L1') out.appleCount = apples.equals;
    if (levelId.slice(-2) === 'L2') out.basketCount = l.slots.length;
    if (levelId.slice(-2) === 'L3') {
      out.shelfTotal = apples.equals;
      out.fixedCount = fixedOf(l, 'apple');
      out.needCount = apples.equals - out.fixedCount;
    }
    if (levelId.slice(-2) === 'L4') {
      out.basketTotal = clause(l, 'count').equals;
      out.applesInBasket = clause(l, 'kind-count', 'apple').equals;
      out.bananasInBasket = clause(l, 'kind-count', 'banana').equals;
    }
    return out;
  }
  function varsOf(levelId) {
    var c = countsOf(levelId), v = {};
    Object.keys(c).forEach(function (k) { v[k] = numWord(c[k]); });
    return v;
  }
  // the shelf of level 3 holds the fixed apples plus the ones the child has put there
  function currentCount(levelId, placedApples) { return countsOf(levelId).fixedCount + placedApples; }

  return { numWord: numWord, countsOf: countsOf, varsOf: varsOf, currentCount: currentCount };
});
