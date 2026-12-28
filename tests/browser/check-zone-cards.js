'use strict';
// Browser check: the cards of the mini-game house at six window sizes. Two cards (the colour water sort and the puzzle; the tangram has none until it is
// ready, and there is no "coming soon" place): side by side in the middle part of the stage, each at least 100 px wide and 48 px high, inside the stage, clear
// of the dialog (8 px or more above its name and buttons), nothing scrolls, and the screenshot files are written when SHOTS is set.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<folder>] node tests/browser/check-zone-cards.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of SIZES) {
    const T = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((raw) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); } }, seed.SAVE);
    await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('[data-games-place]').click()); await p.waitForTimeout(2000);
    await p.evaluate(() => document.getAnimations().forEach((a) => a.cancel()));
    const m = await p.evaluate(() => {
      const r = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
      const st = document.getElementById('scene-stage'), dlg = document.querySelector('.scene-dialog'), cards = [...document.querySelectorAll('#scene-stage .gamecard')].map(r);
      const others = [...document.querySelectorAll('.dlg-name, .dlg-ctl, .scene-dialog button')].map(r);
      return { stage: st ? r(st) : null, cards, others, dlg: dlg ? r(dlg) : null, over: st ? st.scrollHeight - st.clientHeight : null, ids: [...document.querySelectorAll('#scene-stage .gamecard')].map((x) => x.dataset.game), soon: document.querySelectorAll('.gamecard[data-status="coming-soon"]').length, sw: document.documentElement.scrollWidth - window.innerWidth };
    });
    chk(T + 'two cards: water sort and puzzle, no coming-soon place', m.ids.join() === 'watersort,puzzle' && m.soon === 0, m.ids);
    const [a, c] = m.cards;
    chk(T + 'side by side on one row, close together, in the middle part of the stage', a && c && Math.abs(a.t - c.t) < 2 && c.l >= a.r && c.l - a.r <= 24 && Math.abs(((a.l + c.r) / 2) - ((m.stage.l + m.stage.r) / 2)) <= m.stage.w * 0.2, m);   // (the friend stands at one side of the stage, so the pair is a little off the exact middle on a wide window)
    chk(T + 'each card is 100 px wide and 48 px high or more, inside the stage and the window', m.cards.every((k) => k.w >= 100 && k.h >= 48 && k.l >= Math.max(0, m.stage.l - 1) && k.r <= Math.min(w, m.stage.r + 1)), m.cards);
    chk(T + 'the cards stand 8 px or more above the dialog\'s name and buttons', m.others.filter((o) => o.t >= a.t).every((o) => o.l >= c.r || o.r <= a.l || o.t - Math.max(a.b, c.b) >= 8), { cards: m.cards, others: m.others });
    chk(T + 'nothing scrolls', m.over <= 0 && m.sw <= 0, { over: m.over, sw: m.sw });
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/zone-' + w + 'x' + h + '.png' });
    chk(T + 'no page error', errs.length === 0, errs);
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
