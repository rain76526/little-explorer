'use strict';
// Browser check: the home wall with six, eight and eleven places (the main story adds one place per chapter): every cell at least 44 px,
// inside the screen, at most two rows, no sideways scroll, nothing pushed off the room; five places stay one row.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wall-cells.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z';
const NEW = ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'];
const AREA = { 'story.forest.return-home': 'forest', 'story.storyhouse.complete-stories': 'storyhouse', 'story.garden.help-friends': 'garden', 'story.farm.care-life': 'farm', 'home.make-together': 'home', 'cloudhouse.restore-star': 'cloudhouse' };
function seed(n) {   // n = how many of the six new places the child holds a certificate of
  const ts = NEW.slice(0, n), levels = {};
  ts.forEach((t) => [1, 2, 3, 4].forEach((k) => { levels[t + '.L' + k] = { bestStars: 3, coinsEarned: 5 }; }));
  return JSON.stringify({ schemaVersion: 8, coins: 10, stars: 5, records: [], furniture: [], placements: {}, levels, certificates: ts.map((t) => ({ taskId: t, date: D })),
    hero: { gender: 'girl', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, migration: null });
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of [[320, 568], [375, 667], [568, 320], [1024, 768]]) {
    for (const n of [0, 1, 2, 3, 6]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h } });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
      await p.addInitScript((raw) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); } }, seed(n));
      await p.goto(base); await p.waitForTimeout(400);
      await p.evaluate(() => document.querySelector('[data-place=home]').click()); await p.waitForTimeout(600);
      // the wall shows the five old places and every new place that has content (a chapter that is made) or a certificate the child holds
      const content = await p.evaluate((all) => all.filter((t) => [1, 2, 3, 4].every((k) => LE.levels.has(t + '.L' + k))), NEW);
      const hid = await p.evaluate(() => LE.tasks.LEGACY_DEFINITIONS.filter((d) => LE.storyFlow.legacyHidden(d.id) && !(state.certificates || []).some((c) => c.taskId === d.id)).length);   // an old task a released chapter replaces shows no empty place (unless its certificate was earned)
      const exp = 5 - hid + new Set(NEW.slice(0, n).concat(content)).size;
      const g = await p.evaluate(() => {
        const cells = [...document.querySelectorAll('.certs .cert')].map((c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        const rows = new Set(cells.map((c) => Math.round(c.y / 4)));
        const st = document.getElementById('scene-stage'); if (st) st.scrollTop = 0;
        const reach = [...document.querySelectorAll('.certs .cert')].map((c) => { const r = c.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && !!e.closest('.cert'); });
        return { reach, n: cells.length, cells, rows: rows.size, noScroll: document.documentElement.scrollWidth <= innerWidth, W: innerWidth, H: innerHeight };
      });
      if (process.env.SHOTS && (n === 6 || n === 1)) { require('fs').mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: process.env.SHOTS + '/wall-' + exp + '-cells-' + w + 'x' + h + '.png' }); }
      const tag = w + 'x' + h + ' +' + n + ' ';
      chk(tag + 'A ' + exp + ' cells, each at least 48 x 48 (five to eight places; 44 beyond), all inside the screen, no sideways scroll', g.n === exp && g.cells.every((c) => c.w >= (exp <= 8 ? 47.5 : 43.5) && c.h >= (exp <= 8 ? 47.5 : 43.5) && c.x >= -0.5 && c.x + c.w <= g.W + 0.5 && c.y >= -0.5 && c.y + c.h <= g.H + 0.5) && g.noScroll, g);
      chk(tag + 'C every cell can be seen and touched at the top of the middle (nothing hides under the top bar)', g.reach.every(Boolean), g.reach);
      chk(tag + 'B rows: one row for five, at most two for eleven', exp === 5 ? g.rows === 1 : g.rows <= 2, g.rows);
      await ctx.close();
    }
  }
  chk('Z no page errors or console errors', errs.length === 0, errs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
