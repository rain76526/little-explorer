'use strict';
// A save of a child who has played chapters 1 and 2 to their end (the chapter flags say both gem shows were seen; chapter 1 left no star or certificate so that the fruit shop stays as the older checks expect it): the map is free, every place opens as it did before the
// main story, and the forest and the fruit shop show their old levels. For the checks that are about something else than the story.
//   const { install, SAVE } = require('../helpers/seed-ch12.js');   await install(page);   (before page.goto)
const D = '2026-12-20T00:00:00.000Z';
const lv = (t, s) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: s, coinsEarned: 1 } }), {});
const SAVE = JSON.stringify({
  schemaVersion: 8, coins: 10, stars: 24, records: [], furniture: [], placements: {},
  levels: lv('story.forest.return-home', 3),
  certificates: [{ taskId: 'story.forest.return-home', date: D }],
  hero: { gender: 'girl', outfits: [], worn: null },
  gems: { cognition: { date: D, source: 'chapter:story.forest.return-home' } },
  tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: null }, ch02: { ceremonyDone: null, mainlineCeremonyDone: D } } },
  migration: null
});
// sets the save once per browser session, before the page's own scripts run
function install(page) {
  return page.addInitScript((raw) => { if (!sessionStorage.getItem('__seed')) { sessionStorage.setItem('__seed', '1'); localStorage.setItem('explorer-v8', raw); } }, SAVE);
}
module.exports = { SAVE, install, D };
