/* One entry for levels whose question changes every time (chapter 1 now; chapters register their own question makers, the rules here are shared).
   register(levelId, { make(tier, seed, lastKey) -> question, story(staticStory, question) -> story that says this question }) - a chapter does this once.
   begin(levelId, state, { seed, tier, keep }) -> the level of a NEW question (the static level with the question's cards, slots, answer and goal on it);
     never the same question as the last one of this level in this page (the memory is only here, nothing is saved); `keep` (the retry after three
     failures) gives the question that is being played again.
   current(levelId) -> the level being played (the same one for the hints, the replay and the win words, also after the win); storyOf(story) -> the story
     of the question being played (or the static story when there is none).
   take(levelId, state) -> what play() uses: the question the story has just begun (begin) once, else a new one.
   passesOf(state, levelId) -> how many times the level was passed (records of that level; a level won in an old save without a record counts once).
   The tier comes from the passes: 0 -> 1, 1 -> 2, more -> 2 or 3 by the seed. No field is added to the save.
   Classic script: window.LE.levelInstances and require() in node. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.levelInstances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var makers = {}, lastKey = {}, now = {}, armed = {}, overlays = new Map();

  // Test setting (never on screen or in the address): window.__LE_QUESTION = 'static' plays the fixed levels as they were before the questions changed;
  // { tier, seed } fixes the tier and the seed of every question. Absent in the game.
  function cfg() { return root.__LE_QUESTION; }
  function register(levelId, spec) { makers[levelId] = spec; }
  function has(levelId) { return Object.prototype.hasOwnProperty.call(makers, levelId); }

  function passesOf(state, levelId) {
    var n = 0;
    ((state && state.records) || []).forEach(function (r) { if (r && r.levelId === levelId) n += 1; });
    if (n === 0 && state && state.levels && state.levels[levelId] && state.levels[levelId].bestStars >= 1) n = 1;
    return n;
  }
  function tierOf(passes, seed) { return passes <= 0 ? 1 : passes === 1 ? 2 : ((seed >>> 0) % 2 === 0 ? 2 : 3); }

  function baseOf(levelId) {
    var levels = root.LE && root.LE.levels;
    if (!levels && typeof module === 'object' && module.exports) levels = require('./levels.js');
    return (levels && levels.get(levelId)) || null;
  }
  function begin(levelId, state, opts) {
    opts = opts || {};
    if (!has(levelId) || cfg() === 'static') return null;
    if (opts.keep && now[levelId]) { armed[levelId] = true; return now[levelId].level; }
    var fixed = cfg() && typeof cfg() === 'object' ? cfg() : {};
    var seed = Number.isInteger(opts.seed) ? opts.seed >>> 0 : Number.isInteger(fixed.seed) ? fixed.seed >>> 0 : Math.floor(Math.random() * 4294967296);
    var tier = opts.tier || fixed.tier || tierOf(passesOf(state, levelId), seed);
    var q = makers[levelId].make(tier, seed, lastKey[levelId] || null, state);
    var base = baseOf(levelId);
    if (!base || !q) return null;
    var level = Object.assign({}, base, q);
    level.voice = q.voice ? Object.assign({}, base.voice, q.voice) : base.voice;   // (a question may say its own hint lines: voice.hintsBy)
    level.instance = { key: q.key, tier: q.tier, seed: q.seed };
    lastKey[levelId] = q.key;
    now[levelId] = { level: level, question: q };
    armed[levelId] = true;
    return level;
  }
  function current(levelId) { return now[levelId] ? now[levelId].level : null; }
  function take(levelId, state) {
    if (!has(levelId) || cfg() === 'static') return null;
    if (armed[levelId] && now[levelId]) { armed[levelId] = false; return now[levelId].level; }
    return begin(levelId, state);
  }
  // the story that says the question being played (cached per question)
  function storyOf(story) {
    if (!story || cfg() === 'static' || !has(story.levelId) || !now[story.levelId]) return story;
    var cur = now[story.levelId], hit = overlays.get(cur);
    if (hit && hit.base === story) return hit.story;
    var s = makers[story.levelId].story ? makers[story.levelId].story(story, cur.question) : story;
    overlays.set(cur, { base: story, story: s });
    return s;
  }
  function forget() { now = {}; lastKey = {}; armed = {}; }

  return { register: register, has: has, begin: begin, current: current, take: take, storyOf: storyOf, passesOf: passesOf, tierOf: tierOf, forget: forget };
});
