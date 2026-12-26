/* What the puzzle remembers: which picture was finished with which piece count. Its own small key; the main save, the coins, the stars and the
   mini-game store of the water game are never touched. A broken or unknown text reads as "nothing done" (and is not overwritten until the next
   finished puzzle); a storage that cannot write keeps the answers in memory for this visit.
   { v: 1, done: { '<pictureId>': [4, 9] } }
   Classic script: window.LE.minigame.puzzleProgress and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzleProgress = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var KEY = 'le-puzzle-v1', COUNTS = [4, 6, 9, 12], ID = /^[a-z0-9]{1,12}$/;
  function parse(text) {
    var out = {}, v;
    try { v = JSON.parse(text); } catch (e) { return out; }
    if (!v || typeof v !== 'object' || v.v !== 1 || !v.done || typeof v.done !== 'object' || Array.isArray(v.done)) return out;
    Object.keys(v.done).forEach(function (id) {
      var a = v.done[id];
      if (!ID.test(id) || !Array.isArray(a)) return;
      var ok = a.filter(function (n, i) { return COUNTS.indexOf(n) >= 0 && a.indexOf(n) === i; });
      if (ok.length) out[id] = ok.sort(function (x, y) { return x - y; });
    });
    return out;
  }
  function create(storage) {
    var done = {}, writable = true;
    try { done = parse(storage && storage.getItem(KEY)); } catch (e) { done = {}; }
    function mark(id, n) {
      if (!ID.test(String(id)) || COUNTS.indexOf(n) < 0) return false;
      var a = done[id] || (done[id] = []);
      if (a.indexOf(n) < 0) a.push(n);
      a.sort(function (x, y) { return x - y; });
      try { storage.setItem(KEY, JSON.stringify({ v: 1, done: done })); writable = true; } catch (e) { writable = false; }
      return true;
    }
    function doneOf(id) { return (done[id] || []).slice(); }
    return { mark: mark, doneOf: doneOf, saves: function () { return writable; } };
  }
  return { KEY: KEY, parse: parse, create: create };
});
