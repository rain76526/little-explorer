'use strict';
// Browser check: a child's v7 save (everything the game had) opens in the v8 build, loses nothing, and the first real save writes explorer-v8 only.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-save-v8.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z';
const FRUIT = 'math.count.fruit';
const lv = (t, s) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: s, coinsEarned: { 1: 1, 2: 3, 3: 5 }[s] } }), {});
const v7 = {
  schemaVersion: 7, coins: 77, stars: 91, records: [], furniture: ['rug.rainbow'], placements: { rug: 'rug.rainbow' },
  levels: Object.assign({}, lv(FRUIT, 3), lv('logic.pattern.abab', 2)),
  certificates: [{ taskId: FRUIT, date: D }],
  hero: { gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' },
  gems: { math: { date: D, source: 'task:' + FRUIT }, cognition: { date: D, source: 'task:logic.pattern.abab' } }, tree: { restoredOn: null },
  story: { prologueSeen: false, chapters: { ch01: { ceremonyDone: D } } },
  migration: null
};
const RAW7 = JSON.stringify(v7);

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 100); } } }); });
  await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v7', s); } }, RAW7);
  await p.goto(base); await p.waitForTimeout(800);
  const st = await p.evaluate(() => ({ coins: state.coins, stars: state.stars, v: state.schemaVersion, gems: Object.keys(state.gems), certs: state.certificates.length, furn: state.furniture, mode: store.mode() }));
  chk('A1 the v7 save is read in the v8 build: version 8 in memory, coins, stars, gems, certificate and furniture all there', st.v === 8 && st.coins === 77 && st.stars === 91 && st.gems.join() === 'math,cognition' && st.certs === 1 && st.furn.join() === 'rug.rainbow' && st.mode === 'rw', st);
  chk('A2 reading wrote nothing: no explorer-v8 yet, the v7 text is byte for byte the same', await p.evaluate((raw) => localStorage.getItem('explorer-v8') === null && localStorage.getItem('explorer-v7') === raw, RAW7));
  // the opening is owed (prologueSeen false): skip it, which writes the one flag = the first real save
  await p.waitForSelector('.sp', { timeout: 9000 });
  const r = await p.evaluate(() => { const r = document.querySelector('.sp-skip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.waitForTimeout(950); await p.mouse.up();
  await p.waitForSelector('.sp', { state: 'detached', timeout: 4000 });
  await p.waitForTimeout(300);
  const out = await p.evaluate(() => ({ v8: localStorage.getItem('explorer-v8'), v7: localStorage.getItem('explorer-v7') }));
  const s8 = out.v8 ? JSON.parse(out.v8) : null;
  chk('B1 the first real save wrote explorer-v8 (schemaVersion 8) and left the v7 text byte for byte', !!s8 && s8.schemaVersion === 8 && out.v7 === RAW7, s8 && s8.schemaVersion);
  const same = ['coins', 'stars', 'furniture', 'placements', 'levels', 'certificates', 'hero', 'gems', 'tree'].every((k) => JSON.stringify(s8[k]) === JSON.stringify(v7[k]));
  chk('B2 every earned field is the same in v8 as in v7', same);
  chk('B3 the chapter entry has both flags, the old one kept, the new one empty; the opening is now seen', JSON.stringify(s8.story) === JSON.stringify({ prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: null } } }), s8.story);
  chk('B4 the migration note names the v7 text', !!s8.migration && typeof s8.migration.v7Fingerprint === 'string' && s8.migration.v7Fingerprint.length > 3, s8.migration);
  // reload: v8 wins, no note about v7
  await p.reload(); await p.waitForTimeout(800);
  const back = await p.evaluate(() => ({ v: state.schemaVersion, coins: state.coins, info: { v7Changed: info.v7Changed } }));
  chk('C1 reload: the v8 save is used (coins 77), v7 is not reported as changed', back.v === 8 && back.coins === 77 && back.info.v7Changed === false, back);
  // the parent page
  await p.evaluate(() => document.getElementById('parent').click());
  await p.waitForTimeout(300);
  const txt = await p.evaluate(() => document.getElementById('visual').innerText);
  chk('D1 the parent page shows the gems (2 / 6) and the old areas, no error', /智慧寶石：2 \/ 6/.test(txt) && /數學：/.test(txt), txt.slice(0, 120));
  chk('Z no page errors or console errors', errs.length === 0, errs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
