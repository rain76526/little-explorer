'use strict';
// Browser check: when a sentence of the gem ceremony appears, the one who says it can be seen already. The pictures of the figures are held back
// (1.5 s late) and the first sentence must wait for them; when a picture never comes (aborted) the show still goes on after 2 s at most.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ceremony-pictures.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const SIZES = [[390, 664], [844, 390], [1280, 800], [2000, 1022]];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of SIZES) for (const mode of ['late', 'never']) {
    const T = w + 'x' + h + ' pictures ' + mode + ': ';
    const v = JSON.parse(seed.SAVE);
    v.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: null };
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await (await ctx.newCDPSession(p)).send('Network.setCacheDisabled', { cacheDisabled: true });   // (a picture the page has seen already must come from the network again, or the delay would not touch it)
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 900); } }, configurable: true }); });
    await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, JSON.stringify(v));
    await p.goto(base); await p.waitForTimeout(1000);
    // from now on the pictures of the npc and hero figures come late or never
    await p.route(/assets\/art\/(scenes|hero|story|tree|bg)\//, async (r) => { if (mode === 'never') return r.abort(); await new Promise((x) => setTimeout(x, 1500)); return r.continue(); });
    const t0 = Date.now();
    await p.evaluate(() => { window.__bad = []; const fr = () => { const e = document.querySelector('#gem-ceremony'); if (e && getComputedStyle(e).visibility !== 'hidden') { ['.cer-villager', '.cer-hero'].forEach((q) => { const f = e.querySelector(q), r = f && f.getBoundingClientRect(); if (r && f.offsetParent && (r.width === 0 || (r.left < 1 && r.top < 1))) window.__bad.push(q + ' ' + Math.round(r.left) + ',' + Math.round(r.top) + ' ' + Math.round(r.width)); }); } requestAnimationFrame(fr); }; fr(); });
    await p.evaluate(() => { window.__res = null; window.__first = null; LE.gemsUi.runCeremony('ch06').then((r) => { window.__res = r; });
      const iv = setInterval(() => { const e = document.querySelector('#gem-ceremony .cer-text'), vil = document.querySelector('#gem-ceremony .cer-villager img'); if (e && e.textContent && !window.__first) { window.__first = { at: Date.now(), complete: !!vil && vil.complete && vil.naturalWidth > 0, hasImg: !!vil }; clearInterval(iv); } }, 20); });
    await p.waitForFunction(() => window.__first, null, { timeout: 8000 }).catch(() => {});
    const f = await p.evaluate(() => window.__first);
    chk(T + 'the first sentence appears', !!f, f);
    if (f && mode === 'late') chk(T + 'the villager is loaded and drawn at the moment the first sentence appears', f.complete, f);
    if (f) chk(T + 'it never waits more than 2.6 s for the pictures', f.at - t0 <= 2600, f.at - t0);
    const bad = await p.evaluate(() => window.__bad);
    chk(T + 'nobody is seen unplaced (width 0 or in the top left corner) in any frame', bad.length === 0, bad.slice(0, 4));
    chk(T + 'no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
