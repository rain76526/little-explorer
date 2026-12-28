/* Chapter 1 hands its question maker (ch1-gen.js) to the shared entry (level-instances.js) and registers the sentences of the questions (every id of
   ch1Gen.catalog(); an id the story files already have is left as it is). The story of a question is the static story of the level with the
   question's own sentences in place of the ones that depend on the numbers (storyOf); everything else (the trouble, the thanks, the helper) stays.
   Classic script: window.LE.ch1Instances and require() in node. */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var deps = node ? { gen: require('./ch1-gen.js'), voiceLines: require('./voice-lines.js'), stories: require('./stories.js'), inst: require('./level-instances.js'), ch01: require('./story-ch01.js') } : { gen: root.LE.ch1Gen, voiceLines: root.LE.voiceLines, stories: root.LE.stories, inst: root.LE.levelInstances, ch01: root.LE.storyCh01 };
  var api = factory(deps);
  if (node) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.ch1Instances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (d) {
  'use strict';

  var P = 'math.count.fruit.';
  var NAME = d.ch01.VILLAGERS['math.market.order'];   // {villagerName} of level 1

  // the sentences: id -> text (the names filled in), registered once
  var cat = d.gen.catalog(), fresh = {};
  Object.keys(cat).forEach(function (id) { if (!d.voiceLines.has(id)) fresh[id] = cat[id].replace('{villagerName}', NAME); });
  for (var k = 1; k <= 6; k++) { var cid = 'npc.rabbit.m03.place.count.' + k; if (!d.voiceLines.has(cid) && !fresh[cid]) fresh[cid] = '架上有' + d.gen.numWord(k) + '顆了！'; }
  d.voiceLines.register(fresh);
  Object.keys(cat).forEach(function (id) { if (/\.v\.hint\./.test(id) && d.stories.registerSpeaker) d.stories.registerSpeaker(id, 'butter'); });

  function beats(list, pose, role) { return (list || []).map(function (l) { var b = { ids: [l.id], pose: pose }; if (role) b.role = role; return Object.freeze(b); }); }
  function helperBeat(l) { return Object.freeze({ ids: [l.id], pose: 'wonder', speaker: 'butter' }); }
  function placeRules(q) {   // level 3: "找到紅蘋果了！架上有N顆了！" for every number the shelf passes on its way to full
    var out = [];
    for (var k = q.counts.fixed + 1; k < q.counts.total; k++) {
      out.push(Object.freeze({ when: Object.freeze([Object.freeze({ slot: 'shelf', kind: 'apple', op: 'eq', n: k })]),
        beats: Object.freeze([Object.freeze({ ids: ['npc.rabbit.m03.place.found'], pose: 'happy' }), Object.freeze({ ids: ['npc.rabbit.m03.place.count.' + k], pose: 'happy' })]) }));
    }
    return Object.freeze(out);
  }
  function storyOf(st, q) {
    var n = +st.levelId.slice(-1), say = q.say, keep = function (role) { return st.entry.filter(function (b) { return b.role === role; }); };
    var problem = say.problem ? (n === 4 ? keep('problem').slice(0, 2).concat(beats(say.problem, 'wonder', 'problem')) : beats(say.problem, 'wonder', 'problem')) : keep('problem');
    var request = beats(say.request, 'talk', 'request'), point = beats(say.point, 'talk', 'point'), finish = beats(say.finish, 'talk', 'finish');
    var entry = [].concat(problem, request, point, finish);
    var complete = say.complete ? beats(say.complete, 'happy', 'result') : st.complete;
    var hints = say.hints ? Object.freeze({ idle: helperBeat(say.hints[0]), kind: helperBeat(say.hints[1]), wrong: st.hints.wrong }) : st.hints;
    return Object.freeze(Object.assign({}, st, {
      entry: Object.freeze(entry),
      replay: Object.freeze([].concat(request, finish).map(function (b) { return Object.freeze({ ids: b.ids, pose: b.pose }); })),
      complete: Object.freeze(complete), hints: hints, place: n === 3 ? placeRules(q) : st.place
    }));
  }

  [1, 2, 3, 4].forEach(function (n) {
    d.inst.register(P + 'L' + n, { make: function (tier, seed, last) { return d.gen.gen(n, tier, seed, last); }, story: storyOf });
  });

  return { storyOf: storyOf, placeRules: placeRules };
});
