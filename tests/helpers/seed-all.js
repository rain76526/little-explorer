'use strict';
// A save of a child who has played to the end of EVERY chapter that is released in this build (a chapter is released when its story file is
// there and registered): the map is free, every released place opens a main story and every other place opens as it always did.
// It is built from what LE.stories has registered, so the next chapter that goes in does not turn the checks that use it red.
//   const { install, SAVE, RELEASED } = require('../helpers/seed-all.js');   await install(page);   (before page.goto)
// Chapter 1 left no star or certificate (the fruit shop keeps its old levels); every later chapter has all four levels at three stars, a certificate and its gem.
// A place that has no chapter is not in the save: a check about that uses a made-up place (see check-place-pick).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..', 'src', 'content');
const D = '2026-12-20T00:00:00.000Z';
const stories = require(path.join(root, 'stories.js'));
const tasks = require(path.join(__dirname, '..', '..', 'src', 'domain', 'tasks.js'));
require(path.join(root, 'levels.js'));   // loads the chapter level files (and their voice lines)
fs.readdirSync(root).filter((f) => /^story-ch\d\d(sea)?\.js$/.test(f) && f !== 'story-ch06.js').sort()   // chapter 6 is the sea chapter (the page loads story-ch06sea.js, not the old home story)
  .forEach((f) => require(path.join(root, f)));
const RELEASED = stories.mainline().filter((m) => m.chapterId !== 'final' && stories.chapter(m.chapterId));
const levels = {}, certificates = [], gems = {}, chapters = {};
RELEASED.forEach((m) => {
  if (m.chapterId === 'ch01') { chapters.ch01 = { ceremonyDone: D, mainlineCeremonyDone: null }; return; }   // as in seed-ch12: no star, no certificate, no gem record of its own
  tasks.levelIdsOf(m.taskId).forEach((id) => { levels[id] = { bestStars: 3, coinsEarned: 1 }; });
  certificates.push({ taskId: m.taskId, date: D });
  gems[m.gemId] = { date: D, source: 'chapter:' + m.taskId };
  chapters[m.chapterId] = { ceremonyDone: null, mainlineCeremonyDone: D };
});
const SAVE = JSON.stringify({
  schemaVersion: 8, coins: 10, stars: 24, records: [], furniture: [], placements: {},
  levels, certificates, hero: { gender: 'girl', outfits: [], worn: null }, gems, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters }, migration: null
});
// sets the save once per browser session, before the page's own scripts run
function install(page) {
  return page.addInitScript((raw) => { if (!sessionStorage.getItem('__seed')) { sessionStorage.setItem('__seed', '1'); localStorage.setItem('explorer-v8', raw); } }, SAVE);
}
// A save of a child who has finished every released chapter BEFORE the given one (chapter 1 with its fruit-shop stars, certificate and gem, so
// that the next chapter is the one of the day): for the checks that play a chapter from its first level. before('ch04') -> the garden is next.
function before(chapterId) {
  const lv = {}, certs = [], gm = {}, ch = {}, order = stories.mainline().map((m) => m.chapterId);
  RELEASED.filter((m) => order.indexOf(m.chapterId) < order.indexOf(chapterId)).forEach((m) => {
    if (m.chapterId === 'ch01') {
      tasks.levelIdsOf(m.taskId).forEach((id) => { lv[id] = { bestStars: 3, coinsEarned: 1 }; });
      certs.push({ taskId: m.taskId, date: D }); gm[m.gemId] = { date: D, source: 'task:' + m.taskId };
      ch.ch01 = { ceremonyDone: D, mainlineCeremonyDone: null }; return;
    }
    tasks.levelIdsOf(m.taskId).forEach((id) => { lv[id] = { bestStars: 3, coinsEarned: 1 }; });
    certs.push({ taskId: m.taskId, date: D }); gm[m.gemId] = { date: D, source: 'chapter:' + m.taskId };
    ch[m.chapterId] = { ceremonyDone: null, mainlineCeremonyDone: D };
  });
  return JSON.stringify({
    schemaVersion: 8, coins: 10, stars: 24, records: [], furniture: [], placements: {},
    levels: lv, certificates: certs, hero: { gender: 'girl', outfits: [], worn: null }, gems: gm, tree: { restoredOn: null },
    story: { prologueSeen: true, chapters: ch }, migration: null
  });
}
module.exports = { SAVE, before, install, D, RELEASED: RELEASED.map((m) => m.chapterId) };
