/* The puzzle's pictures and piece counts. Pure data and lookups (no page, no save).
   A picture is unlocked by its chapter: the chapter's own four main-story levels all won (LE.storyFlow.chapterDone, asked by the caller, never a
   saved flag read here). The village picture has no chapter and is always open. A chapter that is not released is not listed at all.
   The artists' pictures are 4:3 (1200 x 900, puzzle.<id>.webp); until they are in, each entry points at a stand-in scene picture and says so in
   `nat` (its real width / height), so the board crops it to 4:3 from the middle. When the real file arrives: change `src` and `nat` of that entry.
   The counts are fixed grids for every window (2x2, 3x2, 3x3, 4x3).
   Classic script: window.LE.minigame.puzzleCatalog and require() in node. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.LE = root.LE || {}; root.LE.minigame = root.LE.minigame || {}; root.LE.minigame.puzzleCatalog = api; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var ASPECT = 4 / 3;
  var DIR = 'assets/art/story/puzzle/';
  var SCENES = 'assets/art/scenes/';
  // chapterId: null = always open. nat: the real width / height of the file at `src`.
  var PICTURES = Object.freeze([
    { id: 'village', chapterId: null,  src: 'assets/art/bg/map-village.webp',          nat: 1536 / 1024, standIn: true },
    { id: 'ch01',    chapterId: 'ch01', src: SCENES + 'scene.fruit-shop.land.webp',    nat: 1536 / 1024, standIn: true },
    { id: 'ch02',    chapterId: 'ch02', src: SCENES + 'scene.forest.land.webp',        nat: 1536 / 1024, standIn: true },
    { id: 'ch03',    chapterId: 'ch03', src: SCENES + 'scene.story-house.land.webp',   nat: 1536 / 1024, standIn: true },
    { id: 'ch04',    chapterId: 'ch04', src: SCENES + 'scene.garden.land.webp',        nat: 1536 / 1024, standIn: true },
    { id: 'ch05',    chapterId: 'ch05', src: SCENES + 'scene.farm.land.webp',          nat: 1536 / 1024, standIn: true },
    { id: 'ch06',    chapterId: 'ch06', src: 'assets/art/bg/home-living-room-empty.webp', nat: 1536 / 1024, standIn: true },
    { id: 'final',   chapterId: 'final', src: SCENES + 'scene.wisdom-tree.land.webp',  nat: 1536 / 1024, standIn: true }
  ].map(Object.freeze));
  var COUNTS = Object.freeze([
    Object.freeze({ n: 4, cols: 2, rows: 2 }), Object.freeze({ n: 6, cols: 3, rows: 2 }),
    Object.freeze({ n: 9, cols: 3, rows: 3 }), Object.freeze({ n: 12, cols: 4, rows: 3 })
  ]);
  function picture(id) { for (var i = 0; i < PICTURES.length; i++) if (PICTURES[i].id === id) return PICTURES[i]; return null; }
  function count(n) { for (var i = 0; i < COUNTS.length; i++) if (COUNTS[i].n === n) return COUNTS[i]; return null; }
  // pictures to show, in order: [{ id, picture, open }]. isReleased(chapterId) / isDone(chapterId) come from the caller (story-flow).
  function list(isReleased, isDone) {
    var out = [];
    PICTURES.forEach(function (p) {
      if (p.chapterId === null) { out.push({ id: p.id, picture: p, open: true }); return; }
      if (!isReleased(p.chapterId)) return;
      out.push({ id: p.id, picture: p, open: !!isDone(p.chapterId) });
    });
    return out;
  }
  return { ASPECT: ASPECT, DIR: DIR, PICTURES: PICTURES, COUNTS: COUNTS, picture: picture, count: count, list: list };
});
