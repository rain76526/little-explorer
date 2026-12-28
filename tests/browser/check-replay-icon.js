'use strict';
// Browser check: the small "listen again" buttons (button.replay) draw the real speaker picture (icon.ui-speaker); the old speaker
// emoji comes back if the picture cannot load; the button still says the name when tapped and keeps its size and label.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-replay-icon.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(block) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !block) errs.push(m.text()); });
    if (block) await p.route(block, (r) => r.abort());
    await p.goto(base); await p.waitForTimeout(300);
    await p.evaluate(() => play('logic.pattern.abab.L1')); await p.waitForTimeout(400);
    return p;
  }
  const info = (p) => p.evaluate(() => [...document.querySelectorAll('button.replay')].map((r) => { const i = r.querySelector('img.art'), q = r.getBoundingClientRect(); return { art: i ? i.dataset.art : null, loaded: i ? i.complete && i.naturalWidth > 0 : false, text: r.textContent.trim(), aria: r.getAttribute('aria-label'), w: Math.round(q.width), h: Math.round(q.height) }; }));
  let p = await open();
  let rs = await info(p);
  chk('A1 there are replay buttons on a level screen', rs.length >= 2, rs.length);
  chk('A2 every one draws icon.ui-speaker, loaded, and no emoji text', rs.every((r) => r.art === 'icon.ui-speaker' && r.loaded && r.text === ''), rs);
  chk('A3 every one keeps its spoken label (再聽一次：...) and is at least 48x48', rs.every((r) => /^再聽一次：/.test(r.aria) && r.w >= 48 && r.h >= 48), rs);
  const said = await p.evaluate(() => { let n = 0; const o = voice.play; voice.play = (...a) => { n++; return o.apply(voice, a); }; document.querySelector('button.replay').click(); voice.play = o; return n; });
  chk('A4 tapping it still asks for the voice once', said === 1, said);
  await p.context().close();
  p = await open('**/icon.ui-speaker.webp');
  rs = await info(p);
  chk('B1 picture blocked: every button falls back to the speaker emoji', rs.length >= 2 && rs.every((r) => r.art === null && /🔈/.test(r.text)), rs);
  await p.context().close();
  chk('C no page errors', errs.length === 0, errs);
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
