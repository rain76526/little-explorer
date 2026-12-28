'use strict';
// Browser check: in the home shop the three walls (wood, rainbow, star) show their own wall picture (assets/art/wall) as the card
// thumbnail, cropped with object-fit, inside the card, no sideways scroll; the free white wall card keeps its glyph; a blocked
// picture falls back to the old emoji.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wall-thumbs.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, block) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !block) errs.push(m.text()); });
    if (block) await p.route(block, (r) => r.abort());
    await p.goto(base); await p.waitForTimeout(300);
    await p.evaluate(() => { state.coins = 99; });
    await p.evaluate(() => document.querySelector('[data-place=home]').click()); await p.waitForTimeout(300);
    return p;
  }
  const cards = (p) => p.evaluate(() => [...document.querySelectorAll('[data-furniture^="wall."]')].map((c) => {
    const i = c.querySelector('.g img.art'), r = c.getBoundingClientRect(), q = i && i.getBoundingClientRect();
    return { id: c.dataset.furniture, art: i ? i.dataset.art : null, loaded: i ? i.complete && i.naturalWidth > 0 : false, fit: i ? getComputedStyle(i).objectFit : null, inside: !!q && q.left >= r.left - 1 && q.right <= r.right + 1, iw: q ? Math.round(q.width) : 0, ih: q ? Math.round(q.height) : 0, text: c.textContent };
  }));
  for (const w of [320, 375, 768]) {
    const p = await open(w), cs = await cards(p);
    chk(w + ' A1 three wall cards in the shop', cs.length === 3, cs.map((c) => c.id));
    chk(w + ' A2 each shows its own wall picture, loaded, object-fit cover, inside the card', cs.every((c) => c.art === c.id && c.loaded && c.fit === 'cover' && c.inside), cs);
    chk(w + ' A3 thumbnail is wide (3:1-ish), not square', cs.every((c) => c.iw / c.ih > 2.5), cs.map((c) => [c.iw, c.ih]));
    chk(w + ' A4 no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    chk(w + ' A5 the other furniture cards still show furniture pictures', await p.evaluate(() => [...document.querySelectorAll('[data-furniture^="chair."] .g img.art')].every((i) => /^furn\./.test(i.dataset.art))));
    await p.context().close();
  }
  const p = await open(375, '**/wall.rainbow.webp'), cs = await cards(p);
  const rb = cs.find((c) => c.id === 'wall.rainbow');
  chk('B1 rainbow wall picture blocked: that card shows the old emoji, the others keep pictures', rb && rb.art === null && /🌈/.test(rb.text) && rb.text.indexOf('🌈') < rb.text.indexOf('彩虹') && cs.filter((c) => c.art).length === 2, cs);
  await p.context().close();
  chk('C no page errors', errs.length === 0, errs);
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
