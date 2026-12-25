/* The sounds of chapter 3 (the story house): what the round's speaker button (story-ui.js addReplay) plays after it has said the level's
   sentences again. 'ch03-call' plays the call of the animal at the door (the level's replay.call: an owl; Web Audio, never a name),
   'ch03-train' plays the little train. `done()` is called when the sound is over (its length is known, no event comes back from Web Audio).
   Loaded only when the chapter goes live (index.html); until then nothing asks for these keys.
   Classic script: window.LE.ch03Ui and require() in node (with the three collaborators handed in). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.LE = root.LE || {}; root.LE.ch03Ui = api;
    if (root.LE.storyUi && root.LE.sfx) api.install(root.LE.storyUi, root.LE.sfx, root.setTimeout.bind(root));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LENGTH_MS = { call: 1100, train: 1900 };   // how long the call / the train sound lasts (sfx.js notes), plus a breath

  function install(storyUi, sfx, later) {
    storyUi.registerReplay('ch03-call', function (o) {
      sfx.playCall((o.level.replay && o.level.replay.call) || 'owl');
      later(o.done, LENGTH_MS.call);
    });
    storyUi.registerReplay('ch03-train', function (o) {
      sfx.playTrain();
      later(o.done, LENGTH_MS.train);
    });
  }
  return { install: install, LENGTH_MS: LENGTH_MS };
});
