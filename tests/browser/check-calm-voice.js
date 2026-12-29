'use strict';
// Browser check: the screens where a child only chooses (the village map, the lists of levels, the games house, the home) say their sentence once,
// when they open or when a place is touched, and never again by themselves: no 8 s reminder. The speaker button is the way to hear it again.
// The levels keep their reminder. Each screen waits 31 s with nothing touched (the pages wait side by side).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-calm-voice.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const WAIT = 31000;
// the fruit shop done too, so its place shows the list of levels
const FULL = (() => { const v = JSON.parse(seed.SAVE); for (let k = 1; k <= 4; k++) v.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); })();

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(save) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      try { Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); } catch (e) { /* the page's own */ }
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); }
    }, save);
    await p.goto(base); await p.waitForTimeout(1200);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const settle = async (p) => { await p.waitForTimeout(2500); await p.evaluate(() => { window.__said.length = 0; }); };
  const dup = (a) => a.filter((t, i) => a.indexOf(t) !== i);

  // every page is set up first, then they all wait together
  const cases = [];
  { const p = await open(FULL); cases.push({ name: 'the village map: after arriving, 31 s of quiet', p, act: async () => { await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the village map: a place touched (what it says on arriving is not counted), then 31 s of quiet', p, act: async () => { await settle(p); await p.click('[data-place=farm]', { force: true }); await p.waitForTimeout(1500); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the village map: a touch on the bare ground, then 31 s of quiet', p, act: async () => { await settle(p); await p.mouse.click(195, 700); await p.waitForTimeout(500); } }); }
  { const p = await open(FULL); cases.push({ name: 'a place\'s list of levels (the garden, all done): 31 s of quiet', p, act: async () => { await p.click('[data-place=garden]', { force: true }); await p.waitForSelector('#visual .node', { timeout: 15000 }); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the village map, reached again from a list by the way back: 31 s of quiet', p, act: async () => { await p.click('[data-place=garden]', { force: true }); await p.waitForSelector('#visual .node', { timeout: 15000 }); await p.waitForTimeout(1500); await p.click('.ib-map', { force: true }); await p.waitForTimeout(500); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the games house: 31 s of quiet', p, act: async () => { await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard', { timeout: 15000 }); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the water sort\'s list of levels: 31 s of quiet', p, act: async () => { await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=watersort]'); await p.click('.gamecard[data-game=watersort]'); await p.waitForTimeout(500); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the puzzle\'s pictures: 31 s of quiet', p, act: async () => { await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=puzzle]'); await p.click('.gamecard[data-game=puzzle]'); await p.waitForSelector('.pz-thumb'); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'the puzzle\'s piece counts: 31 s of quiet', p, act: async () => { await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=puzzle]'); await p.click('.gamecard[data-game=puzzle]'); await p.waitForSelector('.pz-thumb'); await p.click('.pz-thumb[data-pic=village]'); await p.waitForSelector('.pz-count'); await settle(p); } }); }
  { const p = await open(FULL); cases.push({ name: 'my home: 31 s of quiet', p, act: async () => { await p.evaluate(() => { showHome(); }); await settle(p); } }); }
  await Promise.all(cases.map(async (c) => { await c.act(); }));
  await Promise.all(cases.map((c) => c.p.waitForTimeout(WAIT)));
  for (const c of cases) {
    const s = await said(c.p);
    chk(c.name + ': nothing said again (' + JSON.stringify(s) + ')', s.length === 0, s);
    chk(c.name + ': no sentence twice', dup(s).length === 0, s);
    await c.p.context().close();
  }

  // a level keeps its reminder: after its story is told and nothing is touched, it says what to do again
  {
    const p = await open(seed.before('ch05'));
    await p.click('[data-place=farm]', { force: true });
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && lvl.levelId, null, { timeout: 20000 });
    await settle(p);
    await p.waitForTimeout(20000);
    const s = await said(p);
    chk('a level: after 20 s without a touch the reminder still speaks (' + s.length + ' sentence(s))', s.length >= 1, s);
    await p.context().close();
  }
  // chapter 6 (the sea): the same, a level keeps its reminder
  {
    const p = await open(seed.before('ch06'));
    await p.click('[data-place=sea]', { force: true });
    await p.waitForTimeout(700); await p.click('[data-place=sea]', { force: true }).catch(() => {});
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && lvl.levelId, null, { timeout: 30000 });
    await settle(p);
    await p.waitForTimeout(20000);
    const s = await said(p);
    chk('chapter 6, a level: after 20 s without a touch the reminder still speaks (' + s.length + ' sentence(s))', s.length >= 1, s);
    await p.context().close();
  }
  // the finale (not on the map yet: its scripts are added by the route and the place is opened by name): a level keeps its reminder, level 1 is told once
  {
    const F = require('../helpers/finale-wire.js');
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await F.route(p);
    await p.addInitScript((s) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      try { Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); } catch (e) { /* the page's own */ }
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); }
    }, F.save());
    await p.goto(base); await p.waitForFunction(() => typeof showArea === 'function' && window.LE && LE.finaleLevels); await p.waitForTimeout(1200);
    await p.evaluate(() => showArea('cloudhouse'));
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && lvl.levelId, null, { timeout: 30000 });
    await settle(p);
    await p.waitForTimeout(20000);
    const s = await said(p);
    chk('the finale, a level: after 20 s without a touch the reminder still speaks (' + s.length + ' sentence(s))', s.length >= 1, s);
    chk('the finale, a level: the reminder is not the same sentence twice in a row', dup(s).length === 0 || s.length < 2 || s.every((t, i) => i === 0 || t !== s[i - 1]), s);
    await p.context().close();
  }
  chk('no page errors (' + errs.slice(0, 2).join(' | ') + ')', errs.length === 0);
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
