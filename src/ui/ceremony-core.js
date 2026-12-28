/* The gem ceremony of a finished chapter, in three beats, without any drawing (gems-ui.js draws it):
     1 give  the villager thanks the child and brings out the gem (the chapter's reward lines said by the villager);
     2 take  the child takes it and the gem flies to the tree (no words, about 3.5 s, can be shortened with skipFly());
     3 set   the gem is set in the tree and the mayor says the next line (the reward lines said by the mayor).
   Each beat waits for its voice to end before the next begins (story-player's core does that). Only a ceremony that ran to
   the end counts: completed is true only then, and only then does the page write the ceremony flag (a page closed half way
   writes nothing, so the whole ceremony is played again next time). Nothing here gives a gem, a star or a coin.
   run(chapter, env, hooks) -> { skipFly(), stop(), state(), done: Promise<{ completed, reason }> }
     chapter: a registered chapter (transitions.reward = [{ ids, speaker?, pose? }]); env: what story-player's createCore needs;
     hooks: { give(beat), take(beat), set(beat), line(i, line) } (all optional, a throwing hook never stops the show).
   Classic script: window.LE.ceremonyCore and require() in node. */
(function (root, factory) {
  var deps = (typeof module === 'object' && module.exports) ? { storyPlayer: require('./story-player.js') } : root.LE;
  var api = factory(deps.storyPlayer);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.ceremonyCore = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (storyPlayer) {
  'use strict';

  var FLY_MS = 3500;

  // the reward lines of a chapter split in two: the villager's (up to the first line of the mayor) and the mayor's
  function split(chapter) {
    var list = (chapter && chapter.transitions && chapter.transitions.reward) || [];
    var at = list.findIndex(function (b) { return b.speaker === 'mayor'; });
    if (at === -1) at = list.length;
    function lines(part) { return part.map(function (b) { return { ids: b.ids, pose: b.pose, speaker: b.speaker }; }); }
    return { villager: lines(list.slice(0, at)), mayor: lines(list.slice(at)) };
  }

  // `next`: the ids of the sentences the mayor says last, about where to go now (src/content/story-next.js: they follow the save, not the chapter)
  function plan(chapter, next) {
    var s = split(chapter);
    if (next && next.length) s.mayor = s.mayor.concat(next.map(function (id) { return { ids: [id], pose: 'talk', speaker: 'mayor' }; }));
    return [
      { id: 'give', pose: 'happy', lines: s.villager },
      { id: 'take', lines: [], holdMs: FLY_MS },
      { id: 'set', pose: 'talk', speaker: 'mayor', lines: s.mayor }
    ];
  }

  function run(chapter, env, hooks, opts) {
    hooks = hooks || {};
    var core = storyPlayer.createCore(env), finish, settled = false;
    var done = new Promise(function (res) { finish = res; });
    function call(name, a, b) { try { if (typeof hooks[name] === 'function') hooks[name](a, b); } catch (e) { /* the picture must not stop the show */ } }
    var beats = plan(chapter, opts && opts.next), flying = false, restarting = false;
    function begin() {
      core.start(beats, { holdAfterVoice: false }, {
        onAct: function (i, b) { flying = i === 1; call(['give', 'take', 'set'][i], b); },
        onLine: function (i, li, line) { call('line', i, line); },
        onEnd: function (res) {
          if (settled || restarting) return; settled = true;
          // skipped by the child: the show is over for her (the gem is hers already), so it counts as seen and does not come again
          finish({ completed: (res.reason === 'end' && res.index === beats.length - 1) || res.reason === 'skip', reason: res.reason });
        }
      });
    }
    begin();
    return {
      // the whole show again from its first beat (the voice of the beat that was on is cut)
      restart: function () { if (settled) return; restarting = true; try { begin(); } finally { restarting = false; } },
      // the whole show is skipped: it ends now, as seen
      skipAll: function () { if (!settled) core.skip(); },
      // shortens the flight only: the voice of beat 1 is already over, beat 3 follows at once
      skipFly: function () { if (flying) core.next(); },
      stop: function () { core.stop(); },
      state: function () { return core.state(); },
      done: done
    };
  }

  return { run: run, plan: plan, split: split, FLY_MS: FLY_MS };
});
