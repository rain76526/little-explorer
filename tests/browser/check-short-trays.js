'use strict';
// Trays of the card levels in small and short windows, with real scroll bars:
//   * chapter 2 level 3 (six cards, three baskets): at 1366x640 (568x320 is still taller than its stage: not covered) - at the opening, with every card put in, and after a wrong answer - the stage does not scroll, nothing is under the
//     box of words, the green tick is above it;
//   * five cards are 3 + 2, never 4 + 1 (390x844: chapter 2 level 3 with one card put in, the farm's level 2 at the opening).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-short-trays.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const stories = require('../../src/content/stories.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const CASES = [[1366, 640, 'ch02', 3], [390, 844, 'ch02', 3], [390, 844, 'ch05', 2], [844, 390, 'ch02', 3]];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
  for (const [W, H, ch, n] of CASES) {
    const T = W + 'x' + H + ' ' + ch + ' L' + n + ': ';
    const e = stories.mainline().filter((m) => m.chapterId === ch)[0], L = stories.chapter(ch).stories.map((s) => s.levelId);
    const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.setDefaultTimeout(40000);
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } } }); if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, seed.before(ch));
    await p.goto(base); await p.waitForTimeout(800);
    await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), e.placeId);
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && document.querySelector('#choices [data-item],#visual [data-slot]'), null, { timeout: 40000 });
    await p.waitForTimeout(500);
    await p.evaluate(([id, prev]) => { if (prev) state.levels[prev] = { bestStars: 3, coinsEarned: 1 }; play(id); }, [L[n - 1], n > 1 ? L[n - 2] : null]);
    await p.waitForFunction((id) => lvl.levelId === id && document.querySelector('#choices [data-item]') && !document.getElementById('choices').inert, L[n - 1], { timeout: 40000 });
    await p.waitForTimeout(1500);
    const look = () => p.evaluate(() => {
      const R = (x) => x.getBoundingClientRect(), st = document.getElementById('scene-stage'), d = R(document.querySelector('.scene-dialog')), o = [];
      if (st.scrollHeight - st.clientHeight > 1) o.push('the stage scrolls by ' + (st.scrollHeight - st.clientHeight));
      [...document.querySelectorAll('#choices [data-item],#choices .replay,#visual [data-slot],#done')].filter((x) => R(x).width > 1).forEach((x) => { if (R(x).bottom > d.top + 1) o.push((x.id || x.className.toString().slice(0, 10)) + ' under the box by ' + Math.round(R(x).bottom - d.top)); });
      const rows = {}; [...document.querySelectorAll('#choices [data-item]')].forEach((x) => { const k = Math.round(R(x).top / 10); rows[k] = (rows[k] || 0) + 1; });
      return { o, rows: Object.keys(rows).sort((a, c) => a - c).map((k) => rows[k]) };
    });
    const tidy = (r) => r.rows.length < 2 || r.rows[r.rows.length - 1] >= r.rows[0] - 1;
    let r = await look();
    chk(T + 'the opening: no scroll, nothing under the box of words', r.o.length === 0, r.o);
    chk(T + 'the opening: tidy rows (' + r.rows.join('+') + ')', tidy(r), r.rows);
    // one card put in
    await p.evaluate(() => { const v = round.view(), it = v.tray[0], s = round.acceptingSlots(it.id); round.tap(it.id, s[0]); renderRound(); }); await p.waitForTimeout(500);
    r = await look();
    chk(T + 'one card in: tidy rows (' + r.rows.join('+') + '), no scroll, nothing under the box', tidy(r) && r.o.length === 0, r);
    // every card in, a wrong answer
    await p.evaluate(() => { const v = round.view(); v.tray.forEach((it, k) => { const s = round.acceptingSlots(it.id); if (s && s.length) round.tap(it.id, s[(k + 1) % s.length]); }); renderRound(); }); await p.waitForTimeout(500);
    r = await look(); chk(T + 'every card in: no scroll, nothing under the box', r.o.length === 0, r.o);
    await p.evaluate(() => { onDone(); }); await p.waitForTimeout(2500);
    r = await look(); chk(T + 'after a wrong answer: no scroll, nothing under the box', r.o.length === 0, r.o);
    await p.context().close();
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
