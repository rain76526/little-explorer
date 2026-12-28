'use strict';
// Browser check: the result page (#feedback) shows the stars as pictures (icon.star-full / icon.star-empty) with the words
// "n 顆星" kept for screen readers; the star row is hidden from them (aria-hidden); a blocked picture falls back to ★ / ☆.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-result-stars.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function win(block) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !block) errs.push(m.text()); });
    if (block) await p.route(block, (r) => r.abort());
    await p.goto(base); await p.waitForTimeout(300);
    await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(300);
    await p.evaluate(() => { const v = round.view(); v.tray.filter((t) => /apple/.test(t.id)).slice(0, 3).forEach((t) => document.querySelector('[data-item="' + t.id + '"]').click()); });
    await p.evaluate(() => document.querySelector('#done').click()); await p.waitForTimeout(2300);
    return p;
  }
  const rows = (p) => p.evaluate(() => [...document.querySelectorAll('#feedback .starline')].map((r) => ({
    full: r.querySelectorAll('img.art[data-art="icon.star-full"]').length, empty: r.querySelectorAll('img.art[data-art="icon.star-empty"]').length,
    ok: [...r.querySelectorAll('img.art')].every((i) => i.complete && i.naturalWidth > 0), hidden: r.getAttribute('aria-hidden') === 'true',
    sr: r.nextElementSibling && r.nextElementSibling.className === 'sr-only' ? r.nextElementSibling.textContent : null, w: Math.round(r.getBoundingClientRect().width) })));
  let p = await win();
  let rs = await rows(p);
  chk('A1 two star rows (this round, best of the level)', rs.length === 2, rs);
  chk('A2 a clean win shows 3 full pictures, 0 empty, all loaded, row hidden from screen readers', rs.every((r) => r.full === 3 && r.empty === 0 && r.ok && r.hidden), rs);
  chk('A3 the words 3 顆星 are kept for screen readers (sr-only)', rs.every((r) => r.sr === '3 顆星'), rs);
  const txt = await p.evaluate(() => document.getElementById('feedback').textContent);
  chk('A4 the page text has no ★ characters and still reads 任務完成', !/[★☆]/.test(txt) && /任務完成/.test(txt) && /3 顆星/.test(txt), txt);
  const one = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = starsHtml(1) + starsHtml(0); return [...d.querySelectorAll('.starline')].map((r) => [r.querySelectorAll('[data-art="icon.star-full"]').length, r.querySelectorAll('[data-art="icon.star-empty"]').length]).concat([[...d.querySelectorAll('.sr-only')].map((x) => x.textContent)]); });
  chk('A5 1 star = 1 full + 2 empty; 0 star = 0 full + 3 empty; words 1 顆星 / 0 顆星', JSON.stringify(one) === JSON.stringify([[1, 2], [0, 3], ['1 顆星', '0 顆星']]), one);
  await p.context().close();
  p = await win('**/icon.star-full.webp');
  const t2 = await p.evaluate(() => ({ txt: document.getElementById('feedback').textContent, imgs: document.querySelectorAll('#feedback img.art').length }));
  chk('B1 star-full blocked: falls back to ★ (★★★), no broken picture', /★★★/.test(t2.txt) && t2.imgs === 0, t2);
  await p.context().close();
  chk('C no page errors', errs.length === 0, errs);
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
