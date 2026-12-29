'use strict';
// Browser check: "go on" after a win in a chapter the child has played before. In a replay the button goes to the next level of the same chapter
// (level 1 to 2, 2 to 3, 3 to 4), whether or not that level was won before; after level 4 it goes back to the place's list of levels, not to the
// village. A first play (nothing done yet) is unchanged: the next level, and after level 4 the village (the ceremony and the guide come from there).
// The win itself is not played: the two buttons are asked for the story that was just left (LE.storyUi.showChoices), which is all a win does.
// Every chapter 1 to 6 (chapter 6 is my home: its replay starts from the button in the room, and after level 4 the child is back in the room), with a save of everything done, and with a save where only level 1 of the chapter is done.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-replay-forward.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const stories = require('../../src/content/stories.js');
require('../../src/content/story-finale.js');   // (the finale's chapter is registered here too)
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const CHAPTERS = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'].filter((c) => seed.RELEASED.indexOf(c) >= 0).concat(['final']);   // (the finale is the cloud house on the map: its four levels, then the ending)
const entry = (c) => stories.mainline().filter((e) => e.chapterId === c)[0];
const levelsOf = (c) => stories.chapter(c).stories.map((s) => s.levelId);
const nextOf = (c) => { const i = seed.RELEASED.indexOf(c); return seed.RELEASED[i + 1] || null; };
// everything of the chapter and before it done (the next chapter and later: not)
const finaleDone = () => { const v = JSON.parse(seed.before('final')); [1, 2, 3, 4].forEach((n) => { v.levels['cloudhouse.restore-star.L' + n] = { bestStars: 3, coinsEarned: 1 }; }); v.tree = { restoredOn: seed.D }; v.story.chapters.ch07 = { ceremonyDone: null, mainlineCeremonyDone: seed.D }; return JSON.stringify(v); };   // (the whole story played, the tree restored and the ending seen: the ending is not owed any more)
const fullSave = (c) => { if (c === 'final') return finaleDone(); const n = nextOf(c); return n ? seed.before(n) : seed.SAVE; };
// before the chapter: done; of the chapter itself: level 1 only
const partSave = (c) => { const v = JSON.parse(seed.before(c)); v.levels[levelsOf(c)[0]] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); };

(async () => {
  let b = null;   // (a fresh browser for each chapter: the pictures of five chapters in one headless browser end it)
  const errs = [];
  async function open(save) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, save);
    await p.goto(base); await p.waitForTimeout(900);
    return p;
  }
  const levelNow = (p) => p.evaluate(() => (typeof lvl !== 'undefined' && lvl ? lvl.levelId : null));
  const onLevel = (p, id) => p.waitForFunction((x) => typeof lvl !== 'undefined' && lvl && lvl.levelId === x, id, { timeout: 15000 }).then(() => true, () => false);
  // the buttons after the story of `levelId`, then press "go on"
  async function forward(p, levelId) {
    await p.evaluate((id) => { LE.storyUi.showChoices(LE.storyUi.storyOf(id)); }, levelId);
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 10000 });
    await p.click('#choices .ib-forward');
  }
  const atList = (p) => p.waitForFunction(() => document.querySelectorAll('#visual .node').length >= 4, null, { timeout: 15000 }).then(() => true, () => false);
  const atHome = (p) => p.waitForFunction(() => !!(window.LE && LE.scene && LE.scene.active() && LE.scene.area() === 'home') && document.body.innerText.indexOf('我的家園') >= 0, null, { timeout: 15000 }).then(() => true, () => false);
  const atVillage = (p) => p.evaluate(() => document.body.innerText.indexOf('歡迎來到星光島') >= 0);

  for (const c of CHAPTERS) {
    if (b) await b.close();
    b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
    const L = levelsOf(c), place = entry(c).placeId;
    // a save of everything done: from the list, level 1, then "go on" all the way to level 4, then the list
    for (const kind of (c === 'final' ? ['full', 'first'] : ['full', 'part', 'first'])) {
      const T = c + ' ' + (kind === 'full' ? 'all done' : kind === 'part' ? 'only level 1 done' : 'first time through') + ': ';
      const p = await open(kind === 'full' ? fullSave(c) : kind === 'part' ? partSave(c) : seed.before(c));
      await p.click('[data-place=' + place + ']', { force: true });
      if (kind === 'first') {   // nothing of the chapter is done: its story opens by itself; each win is written into the save (the win itself is not played), then "go on"
        chk(T + 'the chapter opens on its first level', await onLevel(p, L[0]), await levelNow(p));
        for (let i = 0; i < 4; i++) {
          await p.evaluate((id) => { state.levels[id] = { bestStars: 3, coinsEarned: 1 }; }, L[i]);
          await forward(p, L[i]);
          if (i < 3) chk(T + '"go on" after level ' + (i + 1) + ' is level ' + (i + 2), await onLevel(p, L[i + 1]), await levelNow(p));
          else if (c === 'final') { const end = await p.waitForSelector('#finale-ceremony', { timeout: 40000 }).catch(() => null); chk(T + '"go on" after level 4 the ending of the game plays (the first time only)', !!end, await levelNow(p)); }
          else { await p.waitForTimeout(1500); chk(T + '"go on" after level 4 is still the village (the ceremony and the guide start from there)', await atVillage(p), await levelNow(p)); }
        }
        await p.context().close();
        continue;
      }
      if (false) {   // (chapter 6 was my home's door and room; it is the sea now and plays like the other chapters)   // my home: the room opens; the replay button starts the story from the door; level 1 to 4 by "go on"; after level 4 the room again
        chk(T + 'the room opens (not a story)', await atHome(p));
        await p.click('#ch06-replay-btn');
        chk(T + 'level 1 opens (a replay)', await onLevel(p, L[0]), await levelNow(p));
        for (let i = 0; i < 3; i++) { await forward(p, L[i]); chk(T + '"go on" after level ' + (i + 1) + ' is level ' + (i + 2), await onLevel(p, L[i + 1]), await levelNow(p)); }
        await forward(p, L[3]);
        chk(T + '"go on" after level 4 is my home\'s room (not the village, not a list)', await atHome(p) && !(await atVillage(p)), { village: await atVillage(p), now: await levelNow(p), info: await p.evaluate(() => ({ a: LE.scene.active() && LE.scene.area(), t: document.body.innerText.slice(0, 120) })) });
        await p.context().close();
        continue;
      }
      if (kind === 'full') {
        await p.waitForSelector('#visual .node', { timeout: 15000 }).catch(() => {});
        chk(T + 'the place opens on its list of levels', (await p.$$('#visual .node')).length >= 4);
        const rows = await p.$$eval('#visual .taskrow', (a) => a.map((r) => [r.dataset.task, [...r.querySelectorAll('.node')].map((n) => n.dataset.level)]));
        chk(T + 'the list starts with the chapter\'s four levels, in order 1 to 4, each with its stars', rows.length > 0 && rows[0][0] === entry(c).taskId && rows[0][1].join() === L.join() && await p.$$eval('#visual .taskrow:first-child .node small img', (a) => a.length === 12), rows);
        await p.click('#visual .node[data-level="' + L[0] + '"]');   // from the screen, as a child does
      } else {   // a half played chapter opens on its next level; the child goes back to level 1 by the game's own call for a level
        await p.waitForTimeout(1500);
        await p.evaluate((id) => { play(id); }, L[0]);
      }
      chk(T + 'level 1 opens (a replay)', await onLevel(p, L[0]), await levelNow(p));
      const steps = kind === 'full' ? 3 : 1;
      for (let i = 0; i < steps; i++) {
        await forward(p, L[i]);
        chk(T + '"go on" after level ' + (i + 1) + ' is level ' + (i + 2), await onLevel(p, L[i + 1]), await levelNow(p));
      }
      if (kind === 'full') {
        await forward(p, L[3]);
        chk(T + '"go on" after level 4 is the list of levels of the place (not the village)', await atList(p) && !(await atVillage(p)), { village: await atVillage(p), now: await levelNow(p) });
      }
      await p.context().close();
    }
  }
  chk('no page errors (' + errs.slice(0, 2).join(' | ') + ')', errs.length === 0);
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
