/* A small seeded random number generator for the mini-games. The same seed and the same generator version always give
   the same numbers, on every device, which is what makes a level the same level every time. Never use the browser random function
   for anything that decides a level (a test checks the source for it).
   Algorithm "mulberry32", generator version 1: it is fixed. If it ever has to change, the version number goes up and
   old levels keep their old numbers (see catalog.js). Classic script: window.LE.minigame.prng and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.prng = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var GENERATOR_VERSION = 1;

  // returns a function that gives the next number in [0, 1)
  function create(seed) {
    var a = seed >>> 0;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // integer in [0, n)
  function int(rng, n) { return Math.floor(rng() * n); }
  function pick(rng, list) { return list[int(rng, list.length)]; }
  // Fisher-Yates, returns a new array
  function shuffled(rng, list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = int(rng, i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  // 32-bit FNV-1a of a string, as 8 hex digits (used for board hashes and for seeds from names)
  function fnv1a(text) {
    var h = 0x811C9DC5;
    for (var i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function seedFrom(text) { return parseInt(fnv1a(text), 16) >>> 0; }

  return { GENERATOR_VERSION: GENERATOR_VERSION, create: create, int: int, pick: pick, shuffled: shuffled, fnv1a: fnv1a, seedFrom: seedFrom };
});
