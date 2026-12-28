/* The ending of the game, in five beats, without any drawing (finale-ui.js draws it). The six sentences of the finale's `transitions.reward` are said:
     0 return   霧絨 gives the star seed back (her sentence, then 奶油's);
     1 fly      the seed flies into the heart of the wisdom tree (no words, about 3.5 s, can be shortened with skipFly());
     2 light    the six gems light up together (栗栗: "the star seed is back in the heart");
     3 badge    栗栗 gives the explorer badge;
     4 friends  霧絨 and 栗栗 say goodbye (the ring in front of the tree).
   Each beat waits for its voice to end before the next begins (story-player's core does that). Only an ending that ran to its last beat counts:
   completed is true only then, and only then does the page restore the tree (state.tree.restoredOn); a page closed half way writes nothing, so the
   whole ending is played again from its first beat next time. Nothing here gives a gem, a star or a coin.
   run(chapter, env, hooks) -> { skipFly(), stop(), state(), done: Promise<{ completed, reason }> }
     hooks: { return(beat), fly(beat), light(beat), badge(beat), friends(beat), line(i, line) } (all optional, a throwing hook never stops the show).
   Classic script: window.LE.finaleCore and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { storyPlayer: require('./story-player.js') } : root.LE;
  var api = factory(deps.storyPlayer);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.finaleCore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (storyPlayer) {
  'use strict';

  var FLY_MS = 3500;
  var NAMES = ['return', 'fly', 'light', 'badge', 'friends'];
  var SPLIT = [[0, 2], [2, 2], [2, 3], [3, 4], [4, 6]];   // which sentences of the reward belong to which beat (the fly beat has none)

  function plan(chapter) {
    var list = (chapter && chapter.transitions && chapter.transitions.reward) || [];
    function lines(a, b) { return list.slice(a, b).map(function (x) { return { ids: x.ids, pose: x.pose, speaker: x.speaker }; }); }
    return NAMES.map(function (id, i) {
      var b = { id: id, lines: lines(SPLIT[i][0], SPLIT[i][1]) };
      if (id === 'fly') b.holdMs = FLY_MS;
      return b;
    });
  }

  function run(chapter, env, hooks) {
    hooks = hooks || {};
    var core = storyPlayer.createCore(env), finish, settled = false;
    var done = new Promise(function (res) { finish = res; });
    function call(name, a, b) { try { if (typeof hooks[name] === 'function') hooks[name](a, b); } catch (e) { /* the picture must not stop the show */ } }
    var beats = plan(chapter), flying = false, restarting = false;
    function begin() {
      core.start(beats, { holdAfterVoice: false }, {
        onAct: function (i, b) { flying = i === 1; call(NAMES[i], b); },
        onLine: function (i, li, line) { call('line', i, line); },
        onEnd: function (res) {
          if (restarting) return;
          if (settled) { call('again', res); return; }   // seen again after it was over (the replay button): the page puts its end state back
          settled = true;
          // skipped by the child: the ending is over for her, so it counts as seen (it does not come again and again)
          finish({ completed: (res.reason === 'end' && res.index === beats.length - 1) || res.reason === 'skip', reason: res.reason });
        }
      });
    }
    begin();
    return {
      // the whole ending again from its first beat
      restart: function () { restarting = true; try { begin(); } finally { restarting = false; } },
      // the whole ending skipped: it ends now, as seen
      skipAll: function () { core.skip(); },
      skipFly: function () { if (flying) core.next(); },
      stop: function () { core.stop(); },
      state: function () { return core.state(); },
      done: done
    };
  }

  return { run: run, plan: plan, FLY_MS: FLY_MS, NAMES: NAMES };
});
