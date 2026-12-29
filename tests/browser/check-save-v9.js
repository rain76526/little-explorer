'use strict';
// Browser check: a child's v8 save (everything the game had, a furnished home and no purple gem) opens in the v9 build, loses nothing, and the first real
// save writes explorer-v9 only; then the live (v8) build is opened on the same two keys: it does not touch either, plays on in v8 only; and the v9 build,
// opened again, keeps the v9 progress (nothing is merged) and says that the old key changed.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-save-v9.js <port of this build> <port of the live v8 build>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const NEW = 'http://127.0.0.1:' + process.argv[2] + '/index.html', OLD = 'http://127.0.0.1:' + process.argv[3] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const lv = (t, s) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: s, coinsEarned: { 1: 1, 2: 3, 3: 5 }[s] } }), {});
const v8 = {
  schemaVersion: 8, coins: 77, stars: 91, records: [], furniture: ['rug.rainbow', 'table.wood', 'chair.red', 'lamp.sun', 'plant.sprout'],
  placements: { rug: 'rug.rainbow', table: 'table.wood', chair: 'chair.red', lamp: 'lamp.sun', plant: 'plant.sprout' },
  levels: Object.assign({}, lv(FRUIT, 3), lv('logic.pattern.abab', 2)),
  certificates: [{ taskId: FRUIT, date: D }],
  hero: { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' },
  gems: { math: { date: D, source: 'task:' + FRUIT }, cognition: { date: D, source: 'task:logic.pattern.abab' } }, tree: { restoredOn: null },
  story: { prologueSeen: false, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: null } } },
  migration: null
};
const RAW8 = JSON.stringify(v8);
const KEYS = ['explorer-v8', 'explorer-v9'];

const open = async (b, url, seed) => {
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 } });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 100); } } }); });
  await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); Object.keys(s).forEach((k) => localStorage.setItem(k, s[k])); } }, seed);
  await p.goto(url); await p.waitForTimeout(800);
  return { ctx, p, errs };
};
const keys = (p) => p.evaluate((ks) => ks.reduce((o, k) => Object.assign(o, { [k]: localStorage.getItem(k) }), {}), KEYS);

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const allErrs = [];

  // ---- A: the v9 build reads the v8 save ----
  let { ctx, p, errs } = await open(b, NEW, { 'explorer-v8': RAW8 });
  const st = await p.evaluate(() => ({ coins: state.coins, stars: state.stars, v: state.schemaVersion, gems: Object.keys(state.gems).sort(), creative: state.gems.creative || null, certs: state.certificates.length, furn: state.furniture, mode: store.mode }));
  chk('A1 the v8 save is read in the v9 build: version 9 in memory, coins, stars, certificate, furniture all there', st.v === 9 && st.coins === 77 && st.stars === 91 && st.certs === 1 && st.furn.length === 5, st);
  chk('A2 the home was furnished before the update and had no purple gem: it has it now, once, with the source home', st.gems.join() === 'cognition,creative,math' && st.creative && st.creative.source === 'home', st);
  let k = await keys(p);
  chk('A3 reading wrote nothing: no explorer-v9 yet, the v8 text is byte for byte the same', k['explorer-v9'] === null && k['explorer-v8'] === RAW8);
  // the opening is owed (prologueSeen false): skip it, which writes the one flag = the first real save
  await p.waitForSelector('.sp', { timeout: 9000 });
  const r = await p.evaluate(() => { const r = document.querySelector('.sp-skip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.waitForTimeout(950); await p.mouse.up();
  await p.waitForSelector('.sp', { state: 'detached', timeout: 4000 });
  await p.waitForTimeout(300);
  k = await keys(p);
  const s9 = k['explorer-v9'] ? JSON.parse(k['explorer-v9']) : null;
  chk('B1 the first real save wrote explorer-v9 (schemaVersion 9, song null) and left the v8 text byte for byte', !!s9 && s9.schemaVersion === 9 && s9.song === null && k['explorer-v8'] === RAW8, s9 && s9.schemaVersion);
  chk('B2 every earned field is the same in v9 as in v8', ['coins', 'stars', 'furniture', 'placements', 'levels', 'certificates', 'hero', 'tree'].every((f) => JSON.stringify(s9[f]) === JSON.stringify(v8[f])) && JSON.stringify(s9.gems.math) === JSON.stringify(v8.gems.math));
  chk('B3 the migration note names the v8 text; the opening is now seen; the chapter flags are as they were', !!s9.migration && s9.migration.v8Fingerprint.length > 3 && s9.story.prologueSeen === true && JSON.stringify(s9.story.chapters) === JSON.stringify(v8.story.chapters), s9.migration);
  await p.reload(); await p.waitForTimeout(800);
  const back = await p.evaluate(() => ({ v: state.schemaVersion, coins: state.coins, gemDate: state.gems.creative && state.gems.creative.date, info: { v8Changed: info.v8Changed } }));
  chk('C1 reload: the v9 save is used, v8 is not reported as changed, the gem is the same one (same date) - given once', back.v === 9 && back.coins === 77 && back.info.v8Changed === false && back.gemDate === s9.gems.creative.date, back);
  allErrs.push(...errs); await ctx.close();
  const AFTER_A = k;

  // ---- D: the live v8 build is opened on the same two keys ----
  ({ ctx, p, errs } = await open(b, OLD, AFTER_A));
  const oldSt = await p.evaluate(() => ({ coins: state.coins, v: state.schemaVersion }));
  await p.waitForTimeout(600);
  k = await keys(p);
  chk('D1 the live build opened on both keys: it reads its own v8 (coins 77) and both keys are word for word what they were', oldSt.v === 8 && oldSt.coins === 77 && k['explorer-v8'] === AFTER_A['explorer-v8'] && k['explorer-v9'] === AFTER_A['explorer-v9'], oldSt);
  await p.evaluate(() => { state.coins += 5; save(); });
  await p.waitForTimeout(300);
  k = await keys(p);
  chk('D2 it plays on: explorer-v8 now holds 82 coins, explorer-v9 is word for word what it was', JSON.parse(k['explorer-v8']).coins === 82 && k['explorer-v9'] === AFTER_A['explorer-v9'], JSON.parse(k['explorer-v8']).coins);
  allErrs.push(...errs); await ctx.close();
  const AFTER_D = k;

  // ---- E: the v9 build is opened again ----
  ({ ctx, p, errs } = await open(b, NEW, AFTER_D));
  const again = await p.evaluate(() => ({ v: state.schemaVersion, coins: state.coins, v8Changed: info.v8Changed }));
  await p.waitForTimeout(400);
  k = await keys(p);
  chk('E1 the new build shows the v9 progress (77 coins, not 82: nothing is merged) and v8Changed is true', again.v === 9 && again.coins === 77 && again.v8Changed === true, again);
  chk('E2 opening changed no byte of either key', k['explorer-v8'] === AFTER_D['explorer-v8'] && k['explorer-v9'] === AFTER_D['explorer-v9']);
  await p.evaluate(() => document.getElementById('parent').click()); await p.waitForTimeout(300);
  const txt = await p.evaluate(() => document.getElementById('visual').innerText);
  chk('E3 the parent page says that the old save changed after the upgrade, and shows the gems (3 / 6)', /偵測到舊版存檔/.test(txt) && /智慧寶石：3 \/ 6/.test(txt), txt.slice(0, 160));
  allErrs.push(...errs); await ctx.close();

  chk('Z no page errors or console errors', allErrs.length === 0, allErrs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
