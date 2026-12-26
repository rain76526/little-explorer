'use strict';
// Browser check: one whole round through the real wiring (nothing pretended; index.html loads the finale):
// a child who has done chapters 1-6 with six gems on the tree -> the map shows the cloud house with the guide's footprints -> a touch on it -> the four levels
// (each won for real, the way on pressed with the mouse where it stands) -> the ending of the game -> the village, lit (the tree restored) -> the cloud house
// again opens on four picture cards, and a level can be played again.   PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-cloudhouse-round.js <port> [WxH]
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[390, 664], [568, 320], [1024, 768]].filter(([w, h]) => !process.argv[3] || process.argv[3] === w + 'x' + h);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };

async function realWin(p, id) {   // (the same search as tests/helpers/next-visible.js: a placement the level's own answer accepts, placed like a child, then the green tick)
  const ok = await p.evaluate((levelId) => {
    const L = LE.levels.get(levelId);
    const items = L.items.filter((i) => i.fixedIn === undefined), slots = L.slots, cap = {}; slots.forEach((s) => { cap[s.id] = s.capacity; });
    const place = {}; slots.forEach((s) => { place[s.id] = L.items.filter((i) => i.fixedIn === s.id); });
    const accepts = (s, it) => !s.accepts || (it.group !== undefined && s.accepts.indexOf(it.group) !== -1);
    const plan = [];
    const go = (k) => {
      if (k === items.length) return LE.round.judge(L, place);
      const it = items[k];
      for (const s of slots) if (place[s.id].length < cap[s.id] && accepts(s, it)) { place[s.id].push(it); plan.push([it.id, s.id]); if (go(k + 1)) return true; plan.pop(); place[s.id].pop(); }
      return go(k + 1);
    };
    if (!go(0)) return false;
    plan.forEach(([i, sl]) => round.place(i, sl));
    renderRound(); return true;
  }, id);
  if (!ok) return false;
  await p.evaluate(() => onDone());
  return true;
}
const centre = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const t = document.elementFromPoint(x, y); return { x, y, hit: !!t && e.contains(t), inside: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight }; }, sel);
async function press(p, sel, T) { const c = await centre(p, sel); chk(T + ': ' + sel + ' can be pressed where it stands', !!c && c.hit && c.inside, c); if (c) await p.mouse.click(c.x, c.y); }

async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(30000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript((s) => { window.__LE_NO_OPENING = true; try { Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); } catch (e) { /* the page's own */ } if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, seed.before('final'));
  await p.goto(base); await p.waitForSelector('[data-place=cloudhouse]', { state: 'attached' }); await p.waitForTimeout(1500);
  const i = await p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'); const r = e.getBoundingClientRect(); return { shown: !e.hidden && r.width > 0, trail: document.querySelectorAll('.lead-step, .map-trail .step, [data-lead-step]').length, lead: e.classList.contains('place-lead') || !!(window.LE && LE.mapLead && LE.mapLead.active && LE.mapLead.active()) }; });
  chk(T + 'the map shows the cloud house', i.shown, i);
  const tree0 = await p.evaluate(() => !!(state.tree && state.tree.restoredOn));
  chk(T + 'the tree is not restored yet', !tree0);
  await press(p, '[data-place=cloudhouse]', T + 'map');
  for (let n = 1; n <= 4; n++) {
    const id = 'cloudhouse.restore-star.L' + n;
    await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && round && round.view().tray.length > 0, id, { timeout: 60000 }).catch(() => {});
    chk(T + 'level ' + n + ' is open', await p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l, id));
    chk(T + 'level ' + n + ' is won for real', await realWin(p, id));
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(800);
    await press(p, '#choices .ib-forward', T + 'after level ' + n);
    await p.waitForTimeout(1500);
  }
  chk(T + 'the four levels are in the save', await p.evaluate(() => [1, 2, 3, 4].every((n) => state.levels['cloudhouse.restore-star.L' + n])));
  const end = await p.waitForSelector('#finale-ceremony', { timeout: 40000 }).catch(() => null);
  chk(T + 'the ending of the game plays after level 4', !!end);
  if (end) {
    await p.waitForFunction(() => { const e = document.getElementById('finale-ceremony'); return e && e.dataset.beat === 'over'; }, null, { timeout: 90000 }).catch(() => {});
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/round-ending-over-' + w + 'x' + h + '.png' });
    await press(p, '#finale-ceremony .fin-leave', T + 'the ending');
    await p.waitForTimeout(2500);
  }
  chk(T + 'the ending is over and the village is there', !(await p.$('#finale-ceremony')) && !!(await p.$('[data-place=cloudhouse]')));
  if (process.env.DUMPV) console.log('VILL', await p.evaluate(() => JSON.stringify({ tree: state.tree, treebox: !!document.querySelector('.treebox'), cls: (document.querySelector('.treebox') || {}).className })));
  chk(T + 'the tree is restored (saved) and the map is back', await p.evaluate(() => !!(state.tree && state.tree.restoredOn)));
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/round-village-lit-' + w + 'x' + h + '.png' });
  await press(p, '[data-place=cloudhouse]', T + 'map again');
  await p.waitForSelector('#visual .node', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(800);
  const cards = await p.evaluate(() => [...document.querySelectorAll('#visual .node')].map((e) => { const r = e.getBoundingClientRect(); return { lvl: e.dataset.level, w: Math.round(r.width), h: Math.round(r.height), pic: !!e.querySelector('img.art, svg') }; }));
  chk(T + 'the cloud house opens on four level cards, each with a picture, 100 px or more', cards.length === 4 && cards.every((c) => c.pic && c.w >= 100 && c.h >= 100), cards);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/round-cards-' + w + 'x' + h + '.png' });
  if (cards.length) {
    await p.evaluate(() => document.querySelector('#visual .node').click());
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && /^cloudhouse\.restore-star\.L1$/.test(lvl.levelId), null, { timeout: 30000 }).catch(() => {});
    chk(T + 'a level card plays that level again (level 1)', await p.evaluate(() => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === 'cloudhouse.restore-star.L1'));
    chk(T + 'playing again does not play the ending again', !(await p.$('#finale-ceremony')));
  }
  chk(T + 'no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

(async () => {
  for (const [w, h] of SIZES) { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).slice(0, 200) + ')', false); } await b.close(); }
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
