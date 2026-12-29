/* Chapter 6, level 3: the song's questions are made new each time (level-instances.js), by song-gen.js. The how-to-play sentences of the story follow the question: where only the
   little moon is on the cells (tier 1) the second sentence of the script is said without its sun part (voice-lines-ch06sea.js, WORDS.s3.pointBy.moon: the script's own sentence
   cut short, no new words); tiers 2 and 3 say it whole. Nothing else changes. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { inst: require('./level-instances.js'), gen: require('./song-gen.js') } : root.LE;
  if (!deps.inst) deps = { inst: root.LE.levelInstances, gen: root.LE.songGen };
  var api = factory(deps.inst, deps.gen);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.songInstances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (inst, gen) {
  'use strict';
  var LEVEL = 'sea.concert.L3';
  var MOON_ID = 'sea.concert.L3.point.moon';
  // 'moon' when only soft cells ask (tier 1), else 'both'
  function pointKey(song) {
    var w = (song && song.wants) || [];
    return w.some(function (x) { return x === 'loud'; }) ? 'both' : 'moon';
  }
  function story(st, question) {
    if (pointKey(question && question.song) !== 'moon') return st;
    var n = 0, entry = st.entry.map(function (b) {
      if (b.role !== 'point') return b;
      n += 1;
      return n === 2 ? Object.assign({}, b, { ids: [MOON_ID] }) : b;   // the second sentence of the script
    });
    return Object.assign({}, st, { entry: entry });
  }
  inst.register(LEVEL, { make: function (tier, seed, last) { return gen.make(tier, seed, last); }, story: story });
  return { LEVEL: LEVEL, pointKey: pointKey, story: story };
});
