'use strict';
// The map's picture button "see the opening again": 375x667 and 1024x768.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-home-opening-btn.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const seed = JSON.stringify({ schemaVersion: 8, coins: 3, stars: 2, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: 'boy', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, migration: null });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of [[375, 667], [1024, 768]]) {
    const tag = w + 'x' + h;
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } window.speechSynthesis && 0; }, seed);
    await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 200); } } }); });
    await p.goto(base); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => {
      const bt = document.getElementById('mapopening'); if (!bt) return null;
      const g = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const a = g(bt), m = g(document.getElementById('map'));
      const hit = (o) => !(a.r <= o.l || o.r <= a.l || a.b <= o.t || o.b <= a.t);
      const others = [...document.querySelectorAll('#map .place, #hero')].map(g);
      return { w: a.r - a.l, h: a.b - a.t, text: bt.innerText.trim(), label: bt.getAttribute('aria-label'), inMap: a.l >= m.l && a.r <= m.r && a.t >= m.t && a.b <= m.b, inView: a.l >= 0 && a.r <= innerWidth && a.t >= 0 && a.b <= innerHeight, overlap: others.some(hit), imgOk: !!document.querySelector('#mapopening img').naturalWidth };
    });
    chk(tag + ' 1 button exists on the map: >=48x48, no text, aria-label 看開場', !!r && r.w >= 48 && r.h >= 48 && r.text === '' && r.label === '看開場', r);
    chk(tag + ' 2 inside the map and inside the screen, touches no place and not the hero', !!r && r.inMap && r.inView && !r.overlap, r);
    chk(tag + ' 3 thumbnail loaded', !!r && r.imgOk, r);
    if (OUT) await p.screenshot({ path: OUT + '/home-btn-' + tag + '.png' });
    const before = await p.evaluate(() => localStorage.getItem('explorer-v8'));
    await p.click('#mapopening'); await p.waitForSelector('.sp', { timeout: 6000 }).catch(() => {});
    const on = await p.evaluate(() => !!document.querySelector('.sp') && document.querySelector('.sp-img').getAttribute('data-art'));
    chk(tag + ' 4 a tap plays it from scene 1 at once', on === 'storyboard.opening.01.' + (h > w ? 'portrait' : 'landscape'), on);
    await p.evaluate(() => document.querySelector('.sp-skip').click()); await p.waitForTimeout(600);
    const after = await p.evaluate(() => ({ ls: localStorage.getItem('explorer-v8'), sp: !!document.querySelector('.sp'), map: !!document.getElementById('mapopening') && document.getElementById('map').offsetWidth > 0 }));
    chk(tag + ' 5 after it the player is gone, the child is on the map, the save is byte-equal (nothing written)', !after.sp && after.map && after.ls === before, after);
    // an opening already playing is not started twice
    await p.click('#mapopening'); await p.waitForSelector('.sp', { timeout: 6000 }).catch(() => {});
    chk(tag + ' 6 only one player at a time', (await p.evaluate(() => document.querySelectorAll('.sp').length)) === 1);
    chk(tag + ' 7 no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  await b.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
