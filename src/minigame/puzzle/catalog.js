/* The puzzle's pictures and piece counts. Pure data and lookups (no page, no save).
   A picture is unlocked by its chapter: the chapter's own four main-story levels all won (LE.storyFlow.chapterDone, asked by the caller, never a
   saved flag read here). The village picture has no chapter and is always open. A chapter that is not released is not listed at all.
   The pictures are the artists' 4:3 ones (1200 x 900, puzzle.<id>.webp); the board crops a picture that is not 4:3 from the middle (`nat`).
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
  // chapterId: null = always open. src: the 4:3 picture (1200 x 900), loaded only when the child has chosen it. thumb: 300 x 225, 25 KB at most, for the list
  // and the piece counts. nat: width / height of the file at `src`. girl: the picture for a girl explorer where the picture shows the explorer (the
  // village, puzzle.village-girl.webp); the two are one puzzle (one set of done marks).
  function entry(id, chapterId, o) { return Object.freeze({ id: id, chapterId: chapterId, src: o.src || DIR + 'puzzle.' + id + '.webp', thumb: o.thumb || DIR + 'thumb/puzzle.' + id + '.thumb.webp', nat: o.nat || 4 / 3, girl: o.girl ? Object.freeze({ src: DIR + 'puzzle.' + id + '-girl.webp', thumb: DIR + 'thumb/puzzle.' + id + '-girl.thumb.webp' }) : null, standIn: !!o.standIn }); }
  var PICTURES = Object.freeze([
    entry('village', null, { girl: true }),
    entry('ch01', 'ch01', {}), entry('ch02', 'ch02', {}), entry('ch03', 'ch03', {}), entry('ch04', 'ch04', {}), entry('ch05', 'ch05', {}), entry('ch06', 'ch06', {}),
    entry('final', 'final', {})
  ]);
  function srcFor(p, gender) { return gender === 'girl' && p.girl ? p.girl.src : p.src; }
  function thumbFor(p, gender) { return gender === 'girl' && p.girl ? p.girl.thumb : p.thumb; }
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
  return { ASPECT: ASPECT, DIR: DIR, PICTURES: PICTURES, srcFor: srcFor, thumbFor: thumbFor, COUNTS: COUNTS, picture: picture, count: count, list: list };
});
