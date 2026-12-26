'use strict';
// Browser check: chapter 5 (the nature farm), before it is wired into index.html. The page is fetched through a route that adds the chapter's
// script tags (a stand-in for the wiring), and the save holds chapter 1 done. Plays all four levels: a right answer, a wrong
// one (the helper's line, never "common.wrong"), three different wrong ones (the comfort sentence), the footprints home, and the green gem ceremony at the end. After the wiring this check opens the plain index.html (WIRED=1).
// SHOTS=<dir> writes a screenshot of every level at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ch05.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = !!process.env.WIRED, SHOTS = process.env.SHOTS;
let pass = 0, fail = 0, pending = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const todo = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { pending++; console.log('PENDING (waits for explorer)', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'story.farm.care-life';
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]];
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 3, coinsEarned: 5 } }), {});
// chapter 1, 2 and 4 are done (chapter 3 is not released in this branch), so the farm is the chapter of the day
const SAVE = (() => {
  const v = JSON.parse(require('../helpers/seed-ch12.js').SAVE), F = 'math.count.fruit', G = 'story.garden.help-friends';
  [1, 2, 3, 4].forEach((n) => { v.levels[F + '.L' + n] = { bestStars: 3, coinsEarned: 1 }; v.levels[G + '.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  v.certificates.push({ taskId: F, date: D }, { taskId: G, date: D });
  v.gems.math = { date: D, source: 'task:' + F }; v.gems.social = { date: D, source: 'chapter:' + G };
  v.story.chapters.ch04 = { ceremonyDone: D, mainlineCeremonyDone: D };
  return JSON.stringify(v);
})();
const WRONG = { 1: '慢慢看，乾乾的土需要水唷。', 2: '先看看哪一張是最早發生的事，再往後排。', 3: '先看植物哪裡不舒服，再找能幫忙的圖。', 4: '先看今天的天氣，再找能保護身體的衣物。' };
const RIGHT = { 1: ['watering-can'], 2: ['seed', 'water', 'wet-soil', 'sprout', 'flower'], 3: ['water', 'sun', 'adult'], 4: ['sun-hat'] };
const BAD = { 1: [['stone'], ['sun-hat']], 2: [['water', 'seed', 'wet-soil', 'sprout', 'flower'], ['seed', 'water', 'wet-soil', 'flower', 'sprout'], ['flower', 'sprout', 'wet-soil', 'water', 'seed']],
  3: [['sun', 'water', 'adult'], ['water', 'adult', 'sun'], ['adult', 'sun', 'water']], 4: [['thick-coat'], ['rain-boots']] };
const COUNT = { 1: 3, 2: 5, 3: 3, 4: 3 };

function wire(html) {   // the script tags of the chapter, where the wiring will put them
  const at = (needle, add, before) => { const i = html.indexOf(needle); if (i < 0) throw new Error('no ' + needle); const tag = '<script src="' + needle + '"></script>'; const j = html.indexOf(tag); const k = j >= 0 ? j : i; html = before ? html.slice(0, k) + add + html.slice(k) : html.slice(0, k + (j >= 0 ? tag.length : 0)) + add + html.slice(k + (j >= 0 ? tag.length : 0)); };
  at('src/content/levels.js', '<script src="src/content/voice-lines-ch05.js"></script><script src="src/content/levels-ch05.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-ch05.js"></script>', false);
  at('src/ui/story-ui.js', '<script src="src/ui/ch05-ui.js"></script>', false);
  return html;
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(tag + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(tag + m.text()); });
    if (!WIRED) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); });
    await p.addInitScript((raw) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 120); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); }
    }, SAVE);
    await p.goto(base); await p.waitForTimeout(1200);
    const said = () => p.evaluate(() => window.__said.slice());
    const clear = () => p.evaluate(() => { window.__said.length = 0; LE.sfx.log.length = 0; });
    const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/ch05-L' + n + '-' + w + 'x' + h + '.png' }); } };
    const startedLevel = (n) => p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
    async function fill(order) {   // put the pictures in the slots in this order (a single slot: the picture goes in at once)
      for (let k = 0; k < order.length; k++) {
        await p.click('#choices [data-item="' + order[k] + '"]'); await p.waitForTimeout(120);
        const slots = await p.$$('#visual [data-slot]');
        if (!(await p.$('#visual [data-slot] [data-item="' + order[k] + '"]'))) { await slots[k].click(); await p.waitForTimeout(200); }
      }
    }
    async function clearSlots() {
      for (let i = 0; i < 6; i++) { const el = await p.$('#visual [data-slot] [data-item]'); if (!el) break; await el.click(); await p.waitForTimeout(200); }
    }
    async function attempt(order) { await clear(); await fill(order); await p.click('#done'); await p.waitForTimeout(900); return said(); }

    // enter the story house
    chk(tag + 'the chapter is registered with its four levels', await p.evaluate(() => !!(LE.stories && LE.stories.story('farm.safe-day') && LE.levels.has('story.farm.care-life.L4'))));
    const place = await p.evaluate(() => (window.LE.storyFlow || LE.storyFlow) ? JSON.stringify(LE.storyFlow.currentMainline(state)) : null);
    chk(tag + 'the next place of the story is the farm (chapter 5)', /ch05/.test(place || ''), place);
    // the wiring (explorer's, round-ui / place-select) will send the place 'farm' to the area 'farm' when chapter 3 is next; until then the stand-in opens the area
    if (WIRED) await p.click('[data-place=farm]'); else await p.evaluate(() => showArea('farm'));
    for (let n = 1; n <= 4; n++) {
      await startedLevel(n);
      const entry = await said();
      if (n === 1) chk(tag + 'L1: 阿禾 tells the story first (' + entry.length + ' lines said)', entry.some((t) => /我是山羊阿禾/.test(t)), entry.slice(0, 3));
      await p.waitForTimeout(400); await shot(n);
      const geo = await p.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
        return { iw: innerWidth, ih: innerHeight, items: [...document.querySelectorAll('#choices [data-item]')].map(r), slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')) }; });
      const inside = (g) => g.l >= -1 && g.t >= -1 && g.r <= geo.iw + 1 && g.b <= geo.ih + 1;
      chk(tag + 'L' + n + ': every picture, slot and the done button is on the screen, 44 px or more', geo.items.concat(geo.slots, [geo.done]).every((g) => inside(g) && g.w >= 44 && g.h >= 44), geo);
      chk(tag + 'L' + n + ': the cards are ' + COUNT[n] + ' pictures', geo.items.length === COUNT[n], geo.items.length);
      // a wrong answer: the helper's line, not the old one; no gem, level goes on
      const s1 = await attempt(BAD[n][0]);
      chk(tag + 'L' + n + ': a wrong answer says the helper\'s line "' + WRONG[n] + '"', s1.includes(WRONG[n]) && !s1.some((t) => /再試試看|還不對/.test(t)), s1);
      await clearSlots();
      // a second, different wrong answer and the third: the comfort sentence
      const s2 = await attempt(BAD[n][1]);
      chk(tag + 'L' + n + ': another wrong answer: the same helper line', s2.includes(WRONG[n]), s2);
      await clearSlots();
      if (BAD[n][2]) {
        const s3 = await attempt(BAD[n][2]);
        chk(tag + 'L' + n + ': the third different mistake: 沒關係，我們再試一次。', s3.includes('沒關係，我們再試一次。'), s3);
      } else {
        const s3 = await attempt(BAD[n][0]);
        chk(tag + 'L' + n + ': a wrong answer repeated still has audible feedback', s3.length > 0, s3);
      }
      await p.waitForTimeout(600);
      if (BAD[n][2]) {   // three different mistakes end the round: the yellow retry button, the story is told again, the level starts anew
        const rt = await p.$('.ib-retry');
        chk(tag + 'L' + n + ': after the comfort sentence the retry button is there, 48 px or more', !!rt && (await rt.boundingBox()).width >= 48, !!rt);
        if (rt) { await rt.click(); await startedLevel(n); await p.waitForTimeout(500); }
      } else await clearSlots();
      // the right answer
      const lvNow = await p.evaluate(() => lvl.levelId);
      chk(tag + 'L' + n + ': still on the same level after the mistakes', lvNow === TASK + '.L' + n, lvNow);
      await clear(); await fill(RIGHT[n]); await p.click('#done'); await p.waitForTimeout(1200);
      const sr = await said();
      const st = await p.evaluate((t) => ({ lv: state.levels[t] || null, stars: state.stars }), TASK + '.L' + n);
      chk(tag + 'L' + n + ': the right answer is recorded and the story says its ending', !!st.lv && sr.length > 0, { st, sr });
      if (n === 4) todo(tag + 'L4: the safe footprints walk home after the win (afterWin: ch05-footprints, LE.ch05Ui.footprints)', (await p.locator('.ch05-footprints').count()) > 0);
      const fw = await p.waitForSelector('.ib-forward', { timeout: 30000 }).catch(() => null);
      chk(tag + 'L' + n + ': after the win the two picture buttons are there (again / forward), 48 px or more', !!fw && (await fw.boundingBox()).width >= 48, !!fw);
      if (n === 4) {   // the end of the chapter: the ceremony may come before or after the choice
        const early = await p.waitForSelector('#gem-ceremony', { timeout: 6000 }).catch(() => null);
        if (!early && fw) await fw.click();
      } else if (fw) await fw.click();
      if (n < 4) {
        const ok = await p.waitForFunction((id) => lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + (n + 1), { timeout: 40000 }).then(() => true, () => false);
        if (!ok) { const bt = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className)); chk(tag + 'L' + n + ' -> L' + (n + 1) + ': the story goes on', false, bt); break; }
      }
    }
    // the end of the chapter: the ceremony of the yellow gem (give, take, set)
    const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const x = await p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; }); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(80); }
    chk(tag + 'the green gem ceremony plays: give, take, set', seen.join() === 'give,take,set', seen);
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + 'the nature gem is held; the ceremony is marked done', !!(fin.gems && fin.gems.nature) && !!(fin.story.chapters.ch05 && fin.story.chapters.ch05.mainlineCeremonyDone), { gems: Object.keys(fin.gems || {}), ch: fin.story.chapters });
    await ctx.close();
  }
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail + ' PENDING ' + pending);
  process.exit(fail ? 1 : 0);
})();
