/* The song a child makes in chapter 6, level 3 (6 cells), kept in the save's `song` field (save v9: the field is never judged, so a wrong or missing song can never make
   a save look damaged). A song is a list of six instrument names from KINDS, e.g. ["bell","bell","drum","shaker","clap","drum"]. Anything else (not a list, not six, a name
   that is not an instrument) is "no song": read() gives null and level 4 plays the default song instead.
   withSong(state, song) returns a copy of the state whose only difference is the `song` field (nothing else is touched, not even copied deeply: the other fields are the very
   same values); a song that is not valid leaves the state as it was. saveSong(store, state, song) writes it through the store's own save() (the same write every win uses).
   Classic script: window.LE.song and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.song = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var KINDS = ['bell', 'shaker', 'drum', 'clap'];
  var CELLS = 6;
  var DEFAULT = ['bell', 'shaker', 'drum', 'clap', 'drum', 'clap'];   // the song 波波 has ready (spec: bell, shaker, drum, clap, drum, clap)

  function valid(song) {
    return Array.isArray(song) && song.length === CELLS && song.every(function (k) { return typeof k === 'string' && KINDS.indexOf(k) !== -1; });
  }
  // the child's song, or null when there is none (missing field, null, or any wrong shape: never an error)
  function read(state) {
    try { return state && valid(state.song) ? state.song.slice() : null; } catch (e) { return null; }
  }
  function defaultSong() { return DEFAULT.slice(); }
  // the song to play: the child's, or the default
  function current(state) { return read(state) || defaultSong(); }
  // which instruments a song uses (in the order they first come)
  function kinds(song) { var out = []; (valid(song) ? song : []).forEach(function (k) { if (out.indexOf(k) === -1) out.push(k); }); return out; }
  function withSong(state, song) {
    if (!state || typeof state !== 'object' || !valid(song)) return state;
    var next = {};
    Object.keys(state).forEach(function (k) { next[k] = state[k]; });
    next.song = song.slice();
    return next;
  }
  // returns { state, saved } ('saved' as the store says it: 'saved' | 'skipped' | 'blocked' | 'failed'; null when there was nothing to write)
  function saveSong(store, state, song) {
    if (!valid(song)) return { state: state, saved: null };
    var next = withSong(state, song), saved = null;
    try { saved = store && store.save ? store.save(next) : null; } catch (e) { saved = 'failed'; }
    return { state: saved === 'failed' || saved === 'blocked' ? state : next, saved: saved };
  }

  return { KINDS: KINDS, CELLS: CELLS, valid: valid, read: read, defaultSong: defaultSong, current: current, kinds: kinds, withSong: withSong, saveSong: saveSong };
});
