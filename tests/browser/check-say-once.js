'use strict';
// Browser check: no sentence is said twice when a place opens. From the touch on a place to 30 s later, the same sentence is never said a second time
// (neither whole twice in a row - the greeting that was the same as the question - nor again by the 8 s reminder), in every place (fruit shop, forest,
// story house, garden, farm, my home, the games house, the water sort's list), with a save of everything done, half done and a new child.
// The voice is a fake that records every sentence with its time. A place that opens straight into a level (a half-done chapter, a new child's fruit shop) is
// counted up to the start of the level: the level's own 8 s reminder is meant.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-say-once.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const FULL = (() => { const v = JSON.parse(seed.SAVE); for (let k = 1; k <= 4; k++) v.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); })();
const HALF = seed.before('ch04');   // the chapters before the garden done, the garden and the farm not started
const SAVES = [['all done', FULL], ['half done', HALF], ['chapter 6 is next', seed.before('ch06')], ['new child', null]];   // (chapter 6 is my home: its story opens at the door)
const PLACES = [['math', '[data-place=math]'], ['logic', '[data-place=logic]'], ['story', '[data-place=story]'], ['garden', '[data-place=garden]'], ['farm', '[data-place=farm]'], ['home', '[data-place=home]'], ['games', '[data-games-place]']];
const WAIT = 30000;

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(save) {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => {
      window.__LE_NO_OPENING = true; window.__ev = []; const t0 = performance.now(); const T = () => Math.round(performance.now() - t0); window.__lvlAt = 0; setInterval(() => { if (!window.__lvlAt && typeof lvl !== 'undefined' && lvl) window.__lvlAt = T(); }, 100);
      const fake = { cancel() {}, speak(u) { window.__ev.push([T(), 'SAY', u.text]); setTimeout(() => { if (u.onend) u.onend(); }, 1500); } };   // (the real voice queues what it is given: two sentences given together are said one after the other)
      try { Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); } catch (e) { /* the page's own */ }
      if (s && !sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); }
    }, save);
    await p.goto(base); await p.waitForTimeout(1500);
    return p;
  }
  const cases = [];
  for (const [sn, save] of SAVES) for (const [pn, sel] of PLACES.concat([['watersort list', null]])) cases.push({ sn, pn, sel, save });
  // four at a time (eight crashed a page on a busy machine)
  for (let i = 0; i < cases.length; i += 4) {
    const batch = cases.slice(i, i + 4);
    await Promise.all(batch.map(async (c) => {
      c.p = await open(c.save);
      await c.p.waitForTimeout(2500);
      const sel = c.sel || '[data-games-place]';
      c.found = await c.p.$(sel);
      if (!c.found || !(await c.p.isVisible(sel))) { c.skip = true; return; }
      await c.p.evaluate(() => { window.__ev.length = 0; });
      await c.p.click(sel, { force: true });
      if (!c.sel) { await c.p.waitForSelector('.gamecard[data-game=watersort]', { timeout: 15000 }).catch(() => {}); await c.p.click('.gamecard[data-game=watersort]').catch(() => {}); }
    }));
    await Promise.all(batch.map((c) => c.p.waitForTimeout(WAIT)));
    for (const c of batch) {
      const T = c.sn + ', ' + c.pn + ': ';
      if (c.skip) { console.log('SKIP', T + 'the place is not on this child\'s map'); await c.p.context().close(); continue; }
      // a place that opens straight into a level keeps its 8 s reminder there (that is the level's, by design): only what was said up to the level's start counts
      const [ev, lvlAt] = await c.p.evaluate(() => [window.__ev.slice(), window.__lvlAt]);
      const said = ev.filter((e) => e[1] === 'SAY' && (!lvlAt || e[0] <= lvlAt + 300)).map((e) => e[2]);
      const dups = said.filter((t, k) => said.indexOf(t) !== k);
      chk(T + 'no sentence twice in 30 s (' + said.length + ' said)', dups.length === 0 && said.length > 0, { dups, said });
      await c.p.context().close();
    }
  }
  // the three-button explanation: once on a device (its own key, not the save). A reload does not say it again; a device that cannot keep the key says it once for every load.
  for (const [blocked, label] of [[false, 'a device that keeps it'], [true, 'a device that cannot write it']]) {
    const p = await open(FULL);
    if (blocked) await p.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'explorer-controls-told-v1') throw new Error('full'); return set.call(this, k, v); }; });
    if (blocked) { await p.reload(); await p.waitForTimeout(1500); }
    const told = async () => (await p.evaluate(() => window.__ev.filter((e) => e[1] === 'SAY' && /綠圓箭頭/.test(e[2])).length));
    await p.evaluate(() => { window.__ev.length = 0; });
    await p.click('[data-place=math]', { force: true }); await p.waitForTimeout(6000);
    chk('controls once: ' + label + ': said at the first place', (await told()) === 1, await told());
    await p.evaluate(() => { welcome(); window.__ev.length = 0; }); await p.waitForTimeout(800);
    await p.evaluate(() => showArea('logic')); await p.waitForTimeout(5000);
    chk('controls once: ' + label + ': not said again at the next place', (await told()) === 0, await told());
    await p.reload(); await p.waitForTimeout(1500); await p.evaluate(() => { window.__ev.length = 0; });
    await p.evaluate(() => showArea('story')); await p.waitForTimeout(5000);
    chk('controls once: ' + label + ': after a reload ' + (blocked ? 'said again (it could not be kept)' : 'not said again'), (await told()) === (blocked ? 1 : 0), await told());
    await p.context().close();
  }
  // the finale (not on the map yet: scripts added by the route, place opened by name): the first level's greeting and story, 30 s, no sentence twice up to the level's start
  {
    const F = require('../helpers/finale-wire.js');
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await F.route(p);
    await p.addInitScript((s) => {
      window.__LE_NO_OPENING = true; window.__ev = []; const t0 = performance.now(); const T = () => Math.round(performance.now() - t0); window.__lvlAt = 0; setInterval(() => { if (!window.__lvlAt && typeof lvl !== 'undefined' && lvl) window.__lvlAt = T(); }, 100);
      const fake = { cancel() {}, speak(u) { window.__ev.push([T(), 'SAY', u.text]); setTimeout(() => { if (u.onend) u.onend(); }, 1500); } };
      try { Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); } catch (e) { /* the page's own */ }
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); }
    }, F.save());
    await p.goto(base); await p.waitForFunction(() => typeof showArea === 'function' && window.LE && LE.finaleLevels); await p.waitForTimeout(2500);
    await p.evaluate(() => { window.__ev.length = 0; showArea('cloudhouse'); });
    await p.waitForTimeout(WAIT);
    const [ev, lvlAt] = await p.evaluate(() => [window.__ev.slice(), window.__lvlAt]);
    const said = ev.filter((e) => e[1] === 'SAY' && (!lvlAt || e[0] <= lvlAt + 300)).map((e) => e[2]);
    const dups = said.filter((t, k) => said.indexOf(t) !== k);
    chk('the finale, the cloud house opening: no sentence twice in 30 s (' + said.length + ' said)', dups.length === 0 && said.length > 0, { dups, said });
    await p.context().close();
  }
  chk('no page errors (' + errs.slice(0, 2).join(' | ') + ')', errs.length === 0);
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
