'use strict';
// "Go on" (the footprints) after a REAL win in a level the child has won before (a replay). Every way a level can begin is tried: from the list of levels, by "play again", and
// by the footprints of the level before. The levels are really played to the win (a solver puts the cards where the answer wants them, then the green tick is pressed).
//   level 1 to 3  -> the next level of the same chapter
//   level 4       -> the next chapter of the main line: finished -> its first level; not finished but its turn -> the way the map goes in (its story opens);
//                    no chapter after it, or the old chapter 6 ("my home") after it -> the list of this place's levels (never the village)
//   the finale's level 4 -> as before
//   the question after the win is story.choose when there is a next stop, story.choose.end when there is none (said by the character; the same answer as the place "go on" goes to)
// The first time through (nothing won before) is unchanged: after level 4 the village.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-replay-forward.js <port>      CHAPTERS=ch01,ch03  SIZE=1706x756
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const stories = require('../../src/content/stories.js');
require('../../src/content/story-finale.js');
const voice = require('../../src/content/voice-lines.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const [W, H] = (process.env.SIZE || '1706x756').split('x').map(Number);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const MAIN = stories.mainline().filter((e) => !e.needsAll && stories.chapter(e.chapterId) && seed.RELEASED.indexOf(e.chapterId) >= 0);
const CHAPTERS = (process.env.CHAPTERS || 'ch01,ch02,ch03,ch04,ch05').split(',');
const entry = (c) => stories.mainline().filter((e) => e.chapterId === c)[0];
const levelsOf = (c) => stories.chapter(c).stories.map((s) => s.levelId);
// where "go on" after level 4 of chapter c must go (the rule, written once more here from the same main line): the next chapter unless it is the old home
const nextChapter = (c) => { const i = MAIN.findIndex((e) => e.chapterId === c), e = MAIN[i + 1]; return e ? e.chapterId : null; };   // (chapter 6 is the sea now: a replay of chapter 5 goes on to it);
const errs = [];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  async function open(save) {
    const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); } } }); if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, save);
    await p.goto(base); await p.waitForTimeout(800);
    return p;
  }
  const onLevel = (p, id) => p.waitForFunction((x) => typeof lvl !== 'undefined' && lvl && lvl.levelId === x && typeof round !== 'undefined' && round && document.querySelector('#choices [data-item],#visual [data-slot]'), id, { timeout: 25000 }).then(() => true, () => false);
  const nowLevel = (p) => p.evaluate(() => (typeof lvl !== 'undefined' && lvl ? lvl.levelId : null));
  const atList = (p) => p.waitForFunction(() => document.querySelectorAll('#visual .node').length >= 4, null, { timeout: 15000 }).then(() => true, () => false);
  const atVillage = (p) => p.evaluate(() => document.body.innerText.indexOf('歡迎來到星光島') >= 0);
  // a real win: the cards to the places the answer wants (a solver), the tick
  const win = async (p, id) => {
    await p.waitForTimeout(1200);
    const ok = await p.evaluate(() => {
      const Q = lvl, items = Q.items.filter((i) => i.fixedIn === undefined), pl = {};
      Q.slots.forEach((s) => { pl[s.id] = Q.items.filter((i) => i.fixedIn === s.id); });
      const plan = [], go = (k) => {
        if (k === items.length) return LE.round.judge(Q, pl);
        const it = items[k];
        for (const s of Q.slots) if (pl[s.id].length < s.capacity && (!s.accepts || s.accepts.includes(it.group))) { pl[s.id].push(it); plan.push([it.id, s.id]); if (go(k + 1)) return true; plan.pop(); pl[s.id].pop(); }
        return go(k + 1);
      };
      if (!go(0)) return false;
      window.__said.length = 0; window.__hasNext = undefined; if (!window.__patched) { window.__patched = true; const o = LE.storyUi.sayResult; LE.storyUi.sayResult = function (st, stars, hasNext) { window.__hasNext = hasNext; return o.apply(this, arguments); }; }
      plan.forEach(([a, c]) => round.place(a, c)); renderRound(); onDone(); return true;
    });
    if (!ok) return false;
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 40000 }).catch(() => {});
    await p.waitForTimeout(400);
    return true;
  };
  // begin a level as the list of levels does (its card calls play(levelId)); the place's list is used when it shows, else the same call
  async function fromList(p, place, id) {
    await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), place);
    await p.waitForTimeout(1500);
    const node = await p.$('#visual .node[data-level="' + id + '"]');
    if (node) await node.click();
    else {   // (the place opens its story by itself: let its first level begin, then the card of the list is the same call as play())
      await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && document.querySelector('#choices [data-item],#visual [data-slot]'), null, { timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(800); await p.evaluate((x) => { play(x); }, id);
    }
  }
  const asked = (p) => p.evaluate(() => ({ choose: LE.voiceLines.textOf('story.choose'), end: LE.voiceLines.textOf('story.choose.end'), said: window.__said.slice() }));
  async function winThenForward(p, T, id, expect) {   // expect: { level } | { list } | { village }
    chk(T + 'wins', await win(p, id));
    const hn = await p.evaluate(() => window.__hasNext);
    chk(T + 'the question is ' + (expect.level ? 'story.choose' : 'story.choose.end') + ' (a next stop: ' + !!expect.level + ')', hn === !!expect.level, hn);
    await p.click('#choices .ib-forward'); await p.waitForTimeout(1500);
    if (expect.level) chk(T + 'go on is level ' + expect.level, await onLevel(p, expect.level), await nowLevel(p));
    else if (expect.list) chk(T + 'go on is the list of this place (not the village)', (await atList(p)) && !(await atVillage(p)), { village: await atVillage(p), now: await nowLevel(p) });
    else if (expect.village) chk(T + 'go on is the village', await atVillage(p));
  }

  for (const c of CHAPTERS) {
    const L = levelsOf(c), place = entry(c).placeId, nx = nextChapter(c);
    const nxFirst = nx ? levelsOf(nx)[0] : null;
    const fullSave = () => { if (!nx) return seed.SAVE; const v = JSON.parse(seed.before(nx)); Object.keys(v.story.chapters).forEach((k) => { v.story.chapters[k].mainlineCeremonyDone = v.story.chapters[k].mainlineCeremonyDone || '2026-12-20T00:00:00.000Z'; }); return JSON.stringify(v); };   // everything up to and including this chapter done (the next chapter not: it is its turn)
    // 1. everything done: each level from the list, then by "again", then by the footprints of the level before
    for (let n = 1; n <= 4; n++) {
      const expect = n < 4 ? { level: L[n] } : nx ? { level: nxFirst } : { list: true };
      let T = c + ' L' + n + ' from the list: ';
      let p = await open(fullSave());
      await fromList(p, place, L[n - 1]);
      chk(T + 'opens', await onLevel(p, L[n - 1]), await nowLevel(p));
      await winThenForward(p, T, L[n - 1], expect);
      // "play again" after that win, win again, go on
      T = c + ' L' + n + ' by play again: ';
      p = await open(fullSave());
      await fromList(p, place, L[n - 1]);
      chk(T + 'opens', await onLevel(p, L[n - 1]), await nowLevel(p));
      chk(T + 'first win', await win(p, L[n - 1]));
      await p.click('#choices .ib-again'); await p.waitForTimeout(1500);
      chk(T + 'the same level again', await onLevel(p, L[n - 1]), await nowLevel(p));
      await winThenForward(p, T, L[n - 1], expect);
      if (n > 1) {   // from the level before: its footprints, then this level (a replay), then go on
        T = c + ' L' + n + ' by the footprints of level ' + (n - 1) + ': ';
        p = await open(fullSave());
        await fromList(p, place, L[n - 2]);
        chk(T + 'level ' + (n - 1) + ' opens', await onLevel(p, L[n - 2]), await nowLevel(p));
        chk(T + 'level ' + (n - 1) + ' wins', await win(p, L[n - 2]));
        await p.click('#choices .ib-forward'); await p.waitForTimeout(1500);
        chk(T + 'level ' + n + ' opens', await onLevel(p, L[n - 1]), await nowLevel(p));
        await winThenForward(p, T, L[n - 1], expect);
      }
      await p.context().close();
    }
    // 2. everything done, the next chapter too (the list does not show: its card calls play(), so does this): level 4 goes to the next chapter's first level, or to the list
    {
      const T = c + ' L4 replay, everything done: ';
      const nx2 = nx ? nextChapter(nx) : null, allDone = JSON.parse(nx2 ? seed.before(nx2) : seed.SAVE);   // (the next chapter done too; the chapter after it not) Object.keys(allDone.story.chapters).forEach((k) => { allDone.story.chapters[k].mainlineCeremonyDone = allDone.story.chapters[k].mainlineCeremonyDone || '2026-12-20T00:00:00.000Z'; });
      const p = await open(JSON.stringify(allDone));
      await fromList(p, place, L[3]);
      chk(T + 'opens', await onLevel(p, L[3]), await nowLevel(p));
      await winThenForward(p, T, L[3], nx ? { level: nxFirst } : { list: true });
      await p.context().close();
    }
    // 3. the first time through is unchanged: nothing of the chapter won, after level 4 the village
    {
      const T = c + ' first time through, level 4: ';
      const p = await open(seed.before(c));
      await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), place);
      chk(T + 'the chapter opens on its first level', await onLevel(p, L[0]), await nowLevel(p));
      await p.evaluate((ids) => { ids.slice(0, 3).forEach((id) => { state.levels[id] = { bestStars: 3, coinsEarned: 1 }; }); play(ids[3]); }, L);
      chk(T + 'level 4 opens', await onLevel(p, L[3]), await nowLevel(p));
      chk(T + 'wins', await win(p, L[3]));
      await p.click('#choices .ib-forward'); await p.waitForTimeout(2500);
      chk(T + 'go on is still the village', await atVillage(p), await nowLevel(p));
      await p.context().close();
    }
  }
  chk('no page errors (' + errs.slice(0, 2).join(' | ') + ')', errs.length === 0);
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
