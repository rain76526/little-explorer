'use strict';
// Browser check: the buttons a child has to find are drawn as big pictures with a small word under them (done, next level, play again,
// try again, back to the levels, back to the map); the words stay (readers, parents, test selectors), the pictures carry the meaning.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-icon-buttons.js <port>   (SHOTS=<folder> keeps screenshots)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?scene=off';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
// how much of its 192 px canvas the drawing of each icon covers across (measured on the files: left..right of the solid pixels)
const FRAC = { 'icon.ui-check': 132 / 192, 'icon.ui-next': 156 / 192, 'icon.ui-retry': 145 / 192, 'icon.ui-levels': 160 / 192, 'icon.ui-map': 156 / 192 };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: w, height: w >= 768 ? 900 : 667 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !opts.block) errs.push(m.text()); });
    if (opts.block) await p.route(opts.block, (r) => r.abort());
    await p.goto(base);
    await p.waitForTimeout(150);
    return p;
  }
  const shot = async (p, name) => { if (OUT) await p.screenshot({ path: OUT + '/' + name + '.png', fullPage: true }); };
  const info = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((b) => {
    const img = b.querySelector('img.art'), svg = b.querySelector('svg'), r = b.getBoundingClientRect();
    const ir = (img || svg) ? (img || svg).getBoundingClientRect() : null;
    return { id: b.id || '', art: img ? img.dataset.art : null, svg: !!svg, word: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), iw: ir ? Math.round(ir.width) : 0, cls: b.className };
  }), sel);
  const solveL1 = (p) => p.evaluate(() => { const v = round.view(); v.tray.filter((t) => /apple/.test(t.id)).slice(0, 3).forEach((t) => document.querySelector('[data-item="' + t.id + '"]').click()); });
  const noSideways = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  for (const w of [320, 375, 768]) {
    const p = await open(w);
    await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(200);
    const d = (await info(p, '#done'))[0];
    chk(w + ' A1 "done" is the green tick picture with the word under it', d && d.art === 'icon.ui-check' && d.word === '完成', d);
    chk(w + ' A2 "done" is at least 64 px wide and 64 px high, the picture at least 48 px', d && d.w >= 64 && d.h >= 64 && d.iw >= 48, d);
    await shot(p, 'level-' + w);
    await solveL1(p);
    await p.evaluate(() => document.querySelector('#done').click()); await p.waitForTimeout(2300);
    const bs = await info(p, '#choices > button');
    chk(w + ' B1 after a win: next level (green arrow), play again (yellow turn), levels (blue grid), map (folded map), in that order', bs.map((x) => x.art).join() === 'icon.ui-next,icon.ui-retry,icon.ui-levels,icon.ui-map', bs);
    chk(w + ' B2 the words are still there: 下一關, 再玩一次, 回關卡, 回村莊', bs.map((x) => x.word).join() === '下一關,再玩一次,回關卡,回村莊', bs);
    chk(w + ' B3 every button is at least 72 wide and 88 high; the drawn part of every picture is at least 44 px (measured: picture width x the share of it the drawing covers)', bs.every((x) => x.w >= 72 && x.h >= 88 && x.iw * FRAC[x.art] >= 44), bs.map((x) => [x.art, x.w, x.h, x.iw, Math.round(x.iw * FRAC[x.art])]));
    chk(w + ' B4 no sideways scroll', await noSideways(p));
    chk(w + ' B5 all buttons are inside the screen', await p.evaluate(() => [...document.querySelectorAll('#choices > button')].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; })));
    await shot(p, 'win-' + w);
    await p.context().close();
  }
  {
    const p = await open(375);
    await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(150);
    await p.evaluate(() => fail()); await p.waitForTimeout(2200);
    const bs = await info(p, '#choices > button');
    chk('C1 the "try again" page: turn arrow, levels, map; words 再試一次, 回關卡, 回村莊', bs.map((x) => x.art).join() === 'icon.ui-retry,icon.ui-levels,icon.ui-map' && bs.map((x) => x.word).join() === '再試一次,回關卡,回村莊', bs);
    await shot(p, 'fail-375');
    await p.context().close();
  }
  {
    const p = await open(375);
    await p.evaluate(() => start('math')); await p.waitForTimeout(200);
    const bs = await info(p, '#choices > button');
    chk('D1 the level list ends with the map button (folded map picture + 回村莊)', bs.length === 1 && bs[0].art === 'icon.ui-map' && bs[0].word === '回村莊', bs);
    await shot(p, 'list-375');
    await p.context().close();
  }
  {
    // a picture that cannot load: the button still shows a drawing and its word
    const p = await open(375, { block: '**/icon.ui-*.webp' });
    await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(300);
    const d = (await info(p, '#done'))[0];
    chk('E1 with the icon file missing, "done" still has a drawn picture (svg) and its word', d && d.svg && d.word === '完成' && d.w >= 64, d);
    await shot(p, 'missing-375');
    await p.context().close();
  }
  chk('no page errors or console errors', errs.length === 0, errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
