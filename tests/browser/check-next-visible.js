'use strict';
// Browser check: after a win the way on can really be pressed. For every case the buttons' real positions are looked at (no scrolling, no
// auto-scrolling click): the point at the middle and four points near the corners of the button must be inside the window and must hit the button
// itself (document.elementFromPoint, so a box or a name plate laid over it counts as covering), and the press is made with the mouse at those
// coordinates. A button must be at least 64 px (48 px on a short window); the "again" picture at least 48 px.
//  - colour water sort: the first and the last level of the four difficulties, first win and after "again" (a second win)
//  - the main story: every level of chapters 1-5, first end and after "again"
//  - six window sizes, including 390x664 (a phone's browser with its address bar)
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-next-visible.js <port> [water|story] [WxH]
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const seed = require('../helpers/seed-all.js');
const stories = require('../../src/content/stories.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const only = process.argv[3] || '';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SAVE = (() => { const v = JSON.parse(seed.SAVE); [1, 2, 3, 4].forEach((n) => { v.levels['math.count.fruit.L' + n] = { bestStars: 3, coinsEarned: 1 }; }); return JSON.stringify(v); })();

// where a button is and whether a finger there would reach it
async function probe(p, sel) {
  return p.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null;
    const q = e.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const pts = [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]].map(([fx, fy]) => [q.left + q.width * fx, q.top + q.height * fy]);
    const hits = pts.map(([x, y]) => { if (x < 0 || y < 0 || x > W || y > H) return false; const t = document.elementFromPoint(x, y); return !!t && e.contains(t); });
    return { w: Math.round(q.width), h: Math.round(q.height), cx: q.left + q.width / 2, cy: q.top + q.height / 2, hits: hits, inside: q.left >= 0 && q.top >= 0 && q.right <= W && q.bottom <= H };
  }, sel);
}
function judge(T, r, min) {
  chk(T + ': the button exists', !!r);
  if (!r) return false;
  chk(T + ': inside the window and every probe point reaches it (' + r.hits.join(',') + ')', r.inside && r.hits.every(Boolean), r);
  chk(T + ': at least ' + min + ' px (' + r.w + 'x' + r.h + ')', r.w >= min && r.h >= min, r);
  return r.inside && r.hits.every(Boolean);
}
const minFwd = (h) => (h <= 400 ? 48 : 64);

async function water(b, w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((v) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', v); } }, SAVE);
  await p.goto(base); await p.waitForTimeout(700);
  const picks = await p.evaluate(() => {
    const C = LE.minigame.watersort.catalog, all = C.levels(), lv = {}; all.forEach((l) => { lv[l.id] = { completed: true }; });
    localStorage.setItem('explorer-minigames-v1', JSON.stringify({ schemaVersion: 1, catalogVersion: C.catalogVersion, watersort: { levels: lv } }));
    const out = []; C.TIERS.forEach((t) => { const a = C.levels(t); out.push(a[0].id, a[a.length - 1].id); }); return out;
  });
  const solve = async () => {
    const id = await p.evaluate(() => LE.minigame.watersortUI._state().id || null).catch(() => null);
    await p.evaluate((i) => {
      const W = LE.minigame.watersort, st0 = LE.minigame.watersortUI._state();
      const lvlId = i || (location.hash.split('/').pop());
      const l = W.catalog.toLevel(lvlId), r = W.solver.astar(l.bottles, l.capacity, {}), ms = W.solver.traceOnBoard(l.bottles, l.capacity, r.keys, W.engine);
      const st = () => LE.minigame.watersortUI._state(), tap = (k) => document.querySelector('.wsbottle[data-index="' + k + '"]').click();
      if (st0.status === 'complete') return;
      for (const m of ms) { if (st().selected !== null && st().selected !== m.from) tap(st().selected); if (st().selected === null) tap(m.from); tap(m.to); }
    }, id);
    await p.waitForTimeout(700);
  };
  for (const id of picks) {
    const T0 = w + 'x' + h + ' water ' + id;
    try {
      await p.goto(base + '#games/watersort/' + id); await p.waitForTimeout(900);
      if (!(await p.$('.wsbottle'))) { await p.evaluate(() => document.querySelector('[data-games-place]').click()); await p.waitForTimeout(400); await p.click('.gamecard[data-game=watersort]'); await p.click('.tierbtn[data-tier="' + id.replace(/-\d+$/, '') + '"]'); await p.click('.levelcard[data-level="' + id + '"]'); await p.waitForSelector('.wsbottle'); }
      for (const round of ['first win', 'after again']) {
        const T = T0 + ' ' + round;
        await solve();
        chk(T + ': the level is complete', (await p.evaluate(() => LE.minigame.watersortUI._state().status)) === 'complete');
        const f = await probe(p, '#wsnext'), a = await probe(p, '#wsagain');
        judge(T + ' forward', f, minFwd(h)); judge(T + ' again', a, 48);
        if (round === 'first win') { if (a) { await p.mouse.click(a.cx, a.cy); await p.waitForTimeout(500); chk(T + ': a press on "again" starts the level again', (await p.evaluate(() => LE.minigame.watersortUI._state().status)) !== 'complete'); } }
        else if (f) { const before = await p.evaluate(() => location.hash); await p.mouse.click(f.cx, f.cy); await p.waitForTimeout(700); const after = await p.evaluate(() => location.hash); chk(T + ': a press on the big one goes on (' + before + ' -> ' + after + ')', after !== before); }
      }
    } catch (e) { chk(T0 + ': ran (' + e.message.slice(0, 120) + ')', false); }
  }
  chk(w + 'x' + h + ' water: no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

async function story(b, w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(25000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((v) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', v); } }, SAVE);
  for (const c of ['ch01', 'ch02', 'ch03', 'ch04', 'ch05']) {
    const place = stories.mainline().filter((x) => x.chapterId === c)[0].placeId;
    for (const id of stories.chapter(c).stories.map((s) => s.levelId)) {
      const T = w + 'x' + h + ' ' + id;
      try {
        await p.goto(base, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-place=' + place + ']', { state: 'attached' }); await p.waitForTimeout(500);
        await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), place);
        await p.waitForSelector('#visual .node'); await p.evaluate((i) => document.querySelector('#visual .node[data-level="' + i + '"]').click(), id);
        await p.waitForFunction((i) => typeof lvl !== 'undefined' && lvl && lvl.levelId === i, id); await p.waitForTimeout(1000);
        for (const round of ['first end', 'after again']) {
          await p.evaluate((i) => LE.storyUi.showChoices(LE.storyUi.storyOf(i)), id); await p.waitForSelector('#choices .ib-forward:not([disabled])'); await p.waitForTimeout(600);
          const f = await probe(p, '#choices .ib-forward'), a = await probe(p, '#choices .ib-again');
          judge(T + ' ' + round + ' forward', f, minFwd(h)); judge(T + ' ' + round + ' again', a, 48);
          if (round === 'first end' && a) { await p.mouse.click(a.cx, a.cy); await p.waitForFunction(() => !document.querySelector('#choices .ib-forward'), null, { timeout: 8000 }).then(() => chk(T + ': a press on "again" takes the two pictures away (the level is told again)', true), () => chk(T + ': a press on "again" takes the two pictures away (the level is told again)', false)); await p.waitForFunction((i) => typeof lvl !== 'undefined' && lvl && lvl.levelId === i, id); await p.waitForTimeout(6000); }
          else if (f) { const before = await p.evaluate(() => [typeof lvl !== 'undefined' && lvl ? lvl.levelId : '', active, !!document.querySelector('#choices .ib-forward')]); await p.mouse.click(f.cx, f.cy); await p.waitForTimeout(3500); const after = await p.evaluate(() => [typeof lvl !== 'undefined' && lvl ? lvl.levelId : '', active, !!document.querySelector('#choices .ib-forward')]); chk(T + ': a press on the big one goes on', JSON.stringify(before) !== JSON.stringify(after), { before, after }); }
        }
      } catch (e) { chk(T + ': ran (' + e.message.slice(0, 120) + ')', false); }
    }
  }
  chk(w + 'x' + h + ' story: no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const jobs = [];
  SIZES.filter(([w, h]) => !process.argv[4] || process.argv[4] === w + 'x' + h).forEach(([w, h]) => { if (only !== 'story') jobs.push(() => water(b, w, h)); if (only !== 'water') jobs.push(() => story(b, w, h)); });
  for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => j()));
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
