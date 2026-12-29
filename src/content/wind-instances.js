/* Chapter 6, level 4 (音樂會開始): the questions are made new each time (level-instances.js), by wind-gen.js, from the song the child made in level 3 (the save's `song` field, read
   by domain/song.js: a missing or damaged song is the default song, never an error; level 4 never writes it). The story's second sentence says "this is the song we made"; for the
   default song it says the script's own other sentence (「我準備了一首歌，大家一起聽。」, voice-lines-ch06sea.js). Nothing else of the story changes. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { inst: require('./level-instances.js'), gen: require('./wind-gen.js'), song: require('../domain/song.js') } : { inst: root.LE.levelInstances, gen: root.LE.windGen, song: root.LE.song };
  var api = factory(deps.inst, deps.gen, deps.song);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.windInstances = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (inst, gen, songs) {
  'use strict';
  var LEVEL = 'sea.concert.L4';
  var DEFAULT_ID = 'sea.concert.L4.request.default';
  function make(tier, seed, last, state) {
    var mine = songs.read(state), q = gen.make(tier, mine || songs.defaultSong(), seed, last);
    q.wind.custom = !!mine;
    return q;
  }
  // The how-to-play sentences ("listen, where is the sound gone? try another instrument") make no sense before the wind has blown: they are taken out of the start and said by the
  // stage after the wind (question.wind.pointIds); the replay button still says them (the story's own pointOf falls back to the request when there is no point beat).
  function story(st, question) {
    var w = question && question.wind, points = [];
    var entry = st.entry.filter(function (b) { if (b.role !== 'point') return true; points = points.concat(b.ids); return false; })
      .map(function (b) { return b.role === 'request' && w && !w.custom ? Object.assign({}, b, { ids: [DEFAULT_ID] }) : b; });
    if (w) w.pointIds = points;
    return Object.assign({}, st, { entry: entry });
  }
  inst.register(LEVEL, { make: make, story: story });
  return { LEVEL: LEVEL, make: make, story: story };
});
