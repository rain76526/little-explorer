/* Chapter 6, level 2: the shaker's questions are made new each time (level-instances.js), by shaker-gen.js. The how-to-play sentence of the story follows the question:
   any sound (tier 1), soft or loud (tier 2), two shakers (tier 3) - the three sentences of the script (voice-lines-ch06sea.js, WORDS.s2.pointBy). Nothing else changes. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { inst: require('./level-instances.js'), gen: require('./shaker-gen.js') } : root.LE;
  if (!deps.inst) deps = { inst: root.LE.levelInstances, gen: root.LE.shakerGen };
  var api = factory(deps.inst, deps.gen);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.shakerInstances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (inst, gen) {
  'use strict';
  var LEVEL = 'sea.concert.L2';
  // which sentence says how to play this question
  function pointKey(shaker) {
    var w = shaker && shaker.wants || ['any'];
    return w.length === 2 ? 'two' : w[0] === 'soft' ? 'soft' : w[0] === 'loud' ? 'loud' : 'any';
  }
  function story(st, question) {
    var key = pointKey(question && question.shaker);
    if (key === 'any') return st;
    var id = 'sea.concert.L2.point.' + key;
    var entry = [], done = false;
    st.entry.forEach(function (b) {
      if (b.role !== 'point') { entry.push(b); return; }
      if (done) return;
      done = true;
      entry.push(Object.assign({}, b, { ids: [id] }));
    });
    return Object.assign({}, st, { entry: entry });
  }
  inst.register(LEVEL, { make: function (tier, seed, last) { return gen.make(tier, seed, last); }, story: story });
  return { LEVEL: LEVEL, pointKey: pointKey, story: story };
});
