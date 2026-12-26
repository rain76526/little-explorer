/* What the symbol practice remembers: which rounds of which group were finished. Its own small key; the main save, coins, stars and gems are never
   touched. A broken text reads as "nothing done"; a storage that cannot write keeps the answers in memory for this visit.
   { v: 1, done: { '<contentId>': { '<groupIndex>': ['sound', 'pairs'] } } }
   Classic script: window.LE.minigame.symbolProgress and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.symbolProgress = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var KEY = 'explorer-symbols-v1', KINDS = ['sound', 'picture', 'pairs'], NAME = /^[a-z]{2,12}$/;
  function parse(text) {
    var out = {}, v;
    try { v = JSON.parse(text); } catch (e) { return out; }
    if (!v || typeof v !== 'object' || v.v !== 1 || !v.done || typeof v.done !== 'object' || Array.isArray(v.done)) return out;
    Object.keys(v.done).forEach(function (name) {
      var g = v.done[name]; if (!NAME.test(name) || !g || typeof g !== 'object' || Array.isArray(g)) return;
      out[name] = {};
      Object.keys(g).forEach(function (i) { if (/^\d{1,3}$/.test(i) && Array.isArray(g[i])) { var k = g[i].filter(function (x, j) { return KINDS.indexOf(x) >= 0 && g[i].indexOf(x) === j; }); if (k.length) out[name][i] = k; } });
    });
    return out;
  }
  function create(storage) {
    var done = {}, writable = true;
    try { done = parse(storage && storage.getItem(KEY)); } catch (e) { done = {}; }
    function mark(name, group, kind) {
      if (!NAME.test(String(name)) || !(group >= 0 && group < 1000 && group % 1 === 0) || KINDS.indexOf(kind) < 0) return false;
      var g = done[name] || (done[name] = {}), a = g[group] || (g[group] = []);
      if (a.indexOf(kind) < 0) a.push(kind);
      try { storage.setItem(KEY, JSON.stringify({ v: 1, done: done })); writable = true; } catch (e) { writable = false; }
      return true;
    }
    function kindsDone(name, group) { return ((done[name] || {})[group] || []).slice(); }
    // a group is finished when every round it offers is done
    function groupDone(name, group, offered) { var k = kindsDone(name, group); return offered.length > 0 && offered.every(function (x) { return k.indexOf(x) >= 0; }); }
    return { mark: mark, kindsDone: kindsDone, groupDone: groupDone, saves: function () { return writable; } };
  }
  return { KEY: KEY, parse: parse, create: create };
});
