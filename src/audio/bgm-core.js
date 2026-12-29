/* Background music: the rules, with no sound and no page in it (so they are tested in node).
   - TRACKS: the music files, their exact length (seconds) and loudness (LUFS, measured on the files as they are served).
   - LEVELS: how loud the music is next to the voice. The voice recordings measure about SPEECH_LUFS; the music sits NORMAL_BELOW_DB under it
     in quiet moments and SPEAKING_BELOW_DB under it while someone speaks. All of these numbers are here, in one place, to be tuned by ear.
   - A model of what should be playing now: music on/off, the first tap (a phone only lets sound start after one), the page being hidden,
     the place, a "quiet" level (animal calls, train, rhythm: the child must hear the sound, so no music at all), holds (a sound that
     is playing right now asks for quiet), and whether someone is speaking.
   - decide(now) says: which track, how loud (a linear gain for that track's chain), and how fast to get there.
   Files are made to loop: the served file has 0.5 s of the tail of the song in front and 0.5 s of its beginning behind, so the loop runs from
   LOOP_START to LOOP_START + length, wherever a browser's mp3 decoder puts the first sample (it differs by a few tens of milliseconds).
   Classic script: window.LE.bgmCore and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.bgmCore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CONF = {
    SPEECH_LUFS: -19,          // the mayor's recordings, measured (integrated loudness per clip: -17.5 .. -22.4, middle about -19)
    NORMAL_BELOW_DB: 14,       // music this much quieter than the voice when nobody speaks
    SPEAKING_BELOW_DB: 24,     // and this much while somebody speaks
    DUCK_S: 0.25,              // time to go down when speech starts
    RECOVER_DELAY_S: 1.2,      // wait this long after speech ends ...
    RECOVER_S: 2,              // ... then come back up over this long
    FADE_OUT_S: 1.2, FADE_IN_S: 1.5,   // change of place
    MUTE_S: 0.3,               // quick fade to nothing (a quiet level, a sound playing, the music switched off)
    POLL_MS: 100,              // how often the page asks "is somebody speaking?" (only while music is playing)
    RETRY_AFTER_MS: 60000,     // a file that failed to load is not tried again for this long
    PAD_S: 0.5, LOOP_START_S: 0.25
  };

  // file: the served mp3 = PAD_S of the tail + the song (exact seconds) + PAD_S of the head, mono. lufs: measured on that file.
  var TRACKS = {
    village: { id: 'village', file: 'assets/audio/bgm/village.mp3', seconds: 118.793288, lufs: -23.7 },
    fruitShop: { id: 'fruitShop', file: 'assets/audio/bgm/fruit-shop.mp3', seconds: 80.433923, lufs: -23.8 },
    forest: { id: 'forest', file: 'assets/audio/bgm/forest.mp3', seconds: 67.755828, lufs: -23.8 },
    storyHouse: { id: 'storyHouse', file: 'assets/audio/bgm/story-house.mp3', seconds: 89.303946, lufs: -23.8 },
    garden: { id: 'garden', file: 'assets/audio/bgm/garden.mp3', seconds: 87.26059, lufs: -23.8 },
    farm: { id: 'farm', file: 'assets/audio/bgm/farm.mp3', seconds: 85.820952, lufs: -23.8 },
    home: { id: 'home', file: 'assets/audio/bgm/home.mp3', seconds: 89.582585, lufs: -23.8 },
    cloudHouse: { id: 'cloudHouse', file: 'assets/audio/bgm/cloud-house.mp3', seconds: 82.430839, lufs: -23.8 },
    // the ending: a loop with no natural end, so it leaves with a 2 s fade
    ending: { id: 'ending', file: 'assets/audio/bgm/ending.mp3', seconds: 104.350476, lufs: -23.8, fadeOutS: 2 },
    // the gem song is played once (no loop, no padding in the file: its last seconds fade out by themselves)
    gem: { id: 'gem', file: 'assets/audio/bgm/gem.mp3', seconds: 26, lufs: -23.8, once: true }
  };
  // place (what the page tells us) -> track. A place that is not here has no music: it fades out to quiet (the last song does not carry on).
  var PLACES = { map: 'village', 'area:math': 'fruitShop', 'area:logic': 'forest', 'area:story': 'storyHouse', 'area:garden': 'garden', 'area:farm': 'farm', 'area:home': 'home', 'area:sea': 'home', 'area:homedoor': 'home', 'area:homeroom': 'home', 'area:cloudhouse': 'cloudHouse', ending: 'ending', ceremony: 'gem' };

  function dbToLin(db) { return Math.pow(10, db / 20); }
  // linear gain that puts this track `below` dB under the voice
  function trackGain(track, belowDb) { return dbToLin(CONF.SPEECH_LUFS - belowDb - track.lufs); }
  function trackFor(place) { var id = Object.prototype.hasOwnProperty.call(PLACES, place) ? PLACES[place] : null; return id ? TRACKS[id] : null; }
  // where the loop runs inside the decoded buffer, and where the first play starts (the true beginning of the song)
  function loopPoints(track) { if (track.once) return { start: 0, end: track.seconds, offset: 0, fileSeconds: track.seconds, once: true }; return { start: CONF.LOOP_START_S, end: CONF.LOOP_START_S + track.seconds, offset: CONF.PAD_S, fileSeconds: track.seconds + 2 * CONF.PAD_S }; }

  function create(opts) {
    opts = opts || {};
    var s = { on: opts.on !== false, started: false, hidden: false, place: null, quiet: false, holds: {}, speaking: false, speechEndedAt: -1e12, failed: {} };
    function held() { return Object.keys(s.holds).length > 0; }
    return {
      state: s,
      setOn: function (v) { s.on = !!v; },
      isOn: function () { return s.on; },
      start: function () { s.started = true; },            // the first tap happened
      setHidden: function (v) { s.hidden = !!v; },
      screen: function (info) { info = info || {}; s.place = info.place || null; s.quiet = !!info.quiet; },
      hold: function (tag) { s.holds[tag || 'x'] = true; },
      release: function (tag) { delete s.holds[tag || 'x']; },
      // busy: is somebody speaking right now (LE.voice.busy())
      voice: function (busy, now) { busy = !!busy; if (s.speaking && !busy) s.speechEndedAt = now; s.speaking = busy; },
      failed: function (id, now) { s.failed[id] = now; },
      canLoad: function (id, now) { return !(id in s.failed) || now - s.failed[id] >= CONF.RETRY_AFTER_MS; },
      // what should be happening at `now` (ms). level: 'off' | 'quiet' | 'speaking' | 'normal'
      decide: function (now) {
        var track = trackFor(s.place);
        var playing = s.on && s.started && !s.hidden && !!track;
        if (!playing) return { track: track && s.on ? track.id : null, play: false, level: 'off', gain: 0, seconds: CONF.MUTE_S };
        if (s.quiet || held()) return { track: track.id, play: true, level: 'quiet', gain: 0, seconds: CONF.MUTE_S };
        if (s.speaking) return { track: track.id, play: true, level: 'speaking', gain: trackGain(track, CONF.SPEAKING_BELOW_DB), seconds: CONF.DUCK_S };
        var since = (now - s.speechEndedAt) / 1000;
        if (since < CONF.RECOVER_DELAY_S) return { track: track.id, play: true, level: 'speaking', gain: trackGain(track, CONF.SPEAKING_BELOW_DB), seconds: CONF.DUCK_S };
        // from here the music is at its normal level: after speech it rises over RECOVER_S, at the very start it fades in over FADE_IN_S
        return { track: track.id, play: true, level: 'normal', gain: trackGain(track, CONF.NORMAL_BELOW_DB), seconds: s.speechEndedAt > -1e11 ? CONF.RECOVER_S : CONF.FADE_IN_S };
      }
    };
  }

  // Reads "explorer-bgm" ({"on":false}); anything unreadable means on (the default).
  var KEY = 'explorer-bgm';
  function readOn(storage) { try { var v = JSON.parse(storage.getItem(KEY)); return !(v && v.on === false); } catch (e) { return true; } }
  function writeOn(storage, on) { try { storage.setItem(KEY, JSON.stringify({ on: !!on })); return true; } catch (e) { return false; } }

  // The edges of a decoded buffer's loop, as a check: the end of the loop must sound like it leads into the start.
  // samples: a Float32Array of the loop's channel; returns the biggest step between the last and the first sample against the usual step.
  function seamJump(samples, loopStartIdx, loopEndIdx, win) {
    win = win || 441;
    function avgStep(from, to) { var sum = 0, n = 0; for (var i = from + 1; i < to; i++) { sum += Math.abs(samples[i] - samples[i - 1]); n++; } return n ? sum / n : 0; }
    var usual = (avgStep(loopStartIdx, loopStartIdx + win) + avgStep(loopEndIdx - win, loopEndIdx)) / 2;
    var jump = Math.abs(samples[loopStartIdx] - samples[loopEndIdx - 1]);
    return { jump: jump, usual: usual, ratio: usual > 0 ? jump / usual : (jump > 0 ? Infinity : 0) };
  }

  return { CONF: CONF, TRACKS: TRACKS, PLACES: PLACES, KEY: KEY, create: create, dbToLin: dbToLin, trackGain: trackGain, trackFor: trackFor, loopPoints: loopPoints, readOn: readOn, writeOn: writeOn, seamJump: seamJump };
});
