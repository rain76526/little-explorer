/* The opening story: when it plays, and what is written when it has been seen.
   It plays once for each save (state.story.prologueSeen is false): after a new player has chosen who she or he is, and when a player
   who has chosen already opens the game for the first time since this came (they see it once; it can be skipped). It waits for the
   voice of the screen before it (at most 6 s, the voice gate), plays the 14 scenes with the story player, and when it ends OR is
   skipped writes the one flag (store.markPrologueSeen). A page that is closed or reloaded half way writes nothing, so it plays again
   from the start next time. Afterwards the child is where she was: on the map. A save that cannot be written (damaged, or "play
   without saving") still plays the opening, but once for each page load only.
   LE.opening.maybePlay() - play it if it is owed. LE.opening.replay() - play it again (the tree page's picture button); writes nothing.
   Classic script: shares the page's top-level names (state, store, voice ...). */
(function () {
  'use strict';
  let playing = false, shownThisLoad = false;

  // window.__LE_NO_OPENING is a switch for the browser checks that are about something else (tests/helpers/answer-pick.js)
  const owed = () => !!(state && state.story && state.story.prologueSeen === false) && !shownThisLoad && !window.__LE_NO_OPENING;
  const quiet = (fn) => (LE.gate ? LE.gate.whenQuiet(fn) : fn());

  function run(first) {
    if (playing) return Promise.resolve(null);
    playing = true;
    return new Promise((resolve) => {
      quiet(() => {
        LE.storyPlayer.play({ beats: LE.storyOpening.beats(), canSkip: true }).then((res) => {
          playing = false;
          if (first) {
            shownThisLoad = true;
            const r = store.markPrologueSeen(state);   // one write of one flag; a failed write leaves it owed (it plays again next time)
            if (r && r.ok && r.state) state = r.state;
          }
          resolve(res);
        });
      });
    });
  }

  // The picture button on the map (bottom-left corner, clear of the places and the hero): watch the opening again. Nothing is written.
  function mapButton() {
    const map = document.getElementById('map');
    if (!map || document.getElementById('mapopening') || !LE.storyOpening) return;
    const first = LE.storyOpening.beats()[0], files = (LE.art && LE.art.files) || {};
    const b = document.createElement('button');
    b.id = 'mapopening'; b.className = 'openingbtn onmap';
    b.setAttribute('aria-label', '看開場');
    b.innerHTML = '<img alt="" draggable="false"><span class="playmark" aria-hidden="true"></span>';
    const img = b.firstChild;
    const pick = () => {
      const f = files[first.image[window.innerHeight >= window.innerWidth ? 'portrait' : 'landscape']];
      if (f && img.getAttribute('src') !== f.file) img.src = f.file;
    };
    pick(); window.addEventListener('resize', pick);
    b.onclick = () => { LE.opening.replay(); };
    map.appendChild(b);
  }
  mapButton();

  LE.opening = {
    owed,
    maybePlay() { return owed() ? run(true) : Promise.resolve(null); },
    replay() { return run(false); },
    playing: () => playing
  };
})();
