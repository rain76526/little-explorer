/* Chapter 6, level 1: the stage's questions are made new each time (level-instances.js), by sea-gen.js. The story's words do not change with the question. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { inst: require('./level-instances.js'), gen: require('./sea-gen.js') } : root.LE;
  if (!deps.inst) deps = { inst: root.LE.levelInstances, gen: root.LE.seaGen };
  var api = factory(deps.inst, deps.gen);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.seaInstances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (inst, gen) {
  'use strict';
  var LEVEL = 'sea.concert.L1';
  inst.register(LEVEL, { make: function (tier, seed, last) { return gen.make(tier, seed, last); }, story: function (st) { return st; } });
  return { LEVEL: LEVEL };
});
