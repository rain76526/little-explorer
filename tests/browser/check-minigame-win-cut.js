'use strict';
// Browser check: in the puzzle, the two buttons after the picture is whole can be pressed while the voice of the win is still speaking, and the press
// cuts that voice (speechSynthesis.cancel) - the old sentence does not go on over the next screen, and it is not said twice.
// The test voice is slow (8 s a sentence); the buttons are pressed 1.7 s after the last piece.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-minigame-win-cut.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seedAll = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const FULL = (() => { const v = JSON.parse(seedAll.SAVE); for (let k = 1; k <= 4; k++) v.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); })();
const SIZES = [[390, 664], [844, 390], [1280, 800]];
const ctr = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of SIZES) {
    for (const which of ['pzagain', 'pzpics']) {
      const T = w + 'x' + h + ' ' + which + ': ';
      const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(10000);
      const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.addInitScript((s) => {
        window.__LE_NO_OPENING = true; window.__pzSeed = 7; window.__pzIdle = 600000;
        window.__speaking = null; window.__cancels = 0; window.__said = [];
        Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() { window.__cancels++; window.__speaking = null; }, speak(u) { window.__said.push(u.text); window.__speaking = u.text; const me = u.text; setTimeout(() => { if (window.__speaking === me) { window.__speaking = null; u.onend && u.onend(); } }, 8000); } } });
        if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); }
      }, FULL);
      await p.goto(base); await p.waitForTimeout(800);
      await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=puzzle]'); await p.click('.gamecard[data-game=puzzle]'); await p.waitForSelector('.pz-thumb');
      await p.click('.pz-thumb[data-pic=village]'); await p.waitForSelector('.pz-count'); await p.click('.pz-count[data-count="4"]'); await p.waitForSelector('.pz-piece'); await p.waitForTimeout(300);
      for (let q = 0; q < 4; q++) {
        if (await p.evaluate(() => !!document.querySelector('#pzagain'))) break;
        const board = await p.evaluate(() => LE.minigame.puzzleUI._state().game.board.slice());
        if (board[q] !== null) continue;
        const a = await ctr(p, '.pz-piece[data-piece="' + q + '"]'), c = await ctr(p, '.pz-cell[data-cell="' + q + '"]');
        await p.mouse.click(a.x, a.y); await p.waitForTimeout(80); await p.mouse.click(c.x, c.y); await p.waitForTimeout(260);
      }
      await p.waitForSelector('#pzagain', { timeout: 10000 });
      const t0 = Date.now();
      await p.waitForTimeout(1700);
      const before = await p.evaluate(() => ({ speaking: window.__speaking, said: window.__said.slice(), cancels: window.__cancels }));
      const pos = await ctr(p, '#' + which);
      await p.mouse.click(pos.x, pos.y); await p.waitForTimeout(500);
      const after = await p.evaluate(() => ({ speaking: window.__speaking, said: window.__said.slice(), cancels: window.__cancels }));
      chk(T + 'the win sentence is still being spoken when the button is pressed (1.7 s)', !!before.speaking, before);
      chk(T + 'the press cut it (cancel was called, the win sentence is not the one speaking any more)', after.cancels > before.cancels && after.speaking !== before.speaking, { before, after });
      chk(T + 'the win sentence was not said a second time', after.said.filter((t) => t === before.speaking).length === 1, after.said);
      chk(T + 'no page errors', errs.length === 0, errs);
      await p.context().close();
    }
  }
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
