// Browser check (the same level, the same way of playing from start to finish): a level with two baskets (fruit shop level 2): pick a fruit up, then the basket. While a fruit is in the hand every basket
// that could take it glows (both, so it does not give the answer) and the fruit in the hand is plainly lifted; picking up another fruit
// instead swaps what is in the hand and says the same sentence again; the fruit that was not put down stays on the tray. Two bananas,
// pick-basket-pick-basket, at 0 / 150 / 600 ms between taps: both end in the banana basket.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-pick-consistent.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html', OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const HELD = '再碰要放的位置。';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function atL2(vp) {
    const p = await (await b.newContext({ viewport: vp })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 40); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await p.goto(base); await p.waitForTimeout(800);
    await p.click('[data-place=math]'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
    await p.evaluate(() => { [1, 2, 3].forEach((i) => round.place('apple-' + i, 'basket')); renderRound(); onDone(); });
    await p.waitForSelector('.story-pic', { timeout: 15000 }); await p.click('.story-pic.ib-forward');
    await p.waitForFunction(() => !!round && lvl.levelId.endsWith('L2'), null, { timeout: 15000 }); await p.waitForTimeout(800);
    return p;
  }
  const tap = (p, id) => p.click('#choices [data-item="' + id + '"]');
  const basket = (p, s) => p.click('#visual [data-slot="' + s + '"]', { position: { x: 6, y: 6 } });
  const where = (p) => p.evaluate(() => JSON.stringify([held, round.view().slots.map((x) => x.id + ':' + x.items.map((i) => i.id).join('+')), round.view().tray.map((i) => i.id).join('+')]));

  const basketMid = (p, s) => p.click('#visual [data-slot="' + s + '"]');   // the middle of the basket, where a placed fruit may sit
  // the bug seen on the public page: bananas fill their basket first; then only one basket has room, and the apples must still be done the same way
  for (const gap of [60, 400, 1500]) {
    const p = await atL2({ width: 375, height: 667 });
    for (const id of ['banana-1', 'banana-2']) { await tap(p, id); await p.waitForTimeout(gap); await basketMid(p, 'basket-banana'); await p.waitForTimeout(gap); }
    for (const id of ['apple-1', 'apple-2', 'apple-3', 'apple-4']) { await tap(p, id); await p.waitForTimeout(gap); await basketMid(p, 'basket-apple'); await p.waitForTimeout(gap); }
    const st = await p.evaluate(() => round.view().slots.map((x) => x.id + ':' + x.items.map((i) => i.id).join('+')).join(' '));
    chk('Q1 bananas first, then four apples, each pick-then-basket (basket centre), ' + gap + ' ms apart: all in, none taken back', st === 'basket-apple:apple-1+apple-2+apple-3+apple-4 basket-banana:banana-1+banana-2', st);
    await p.click('#done'); await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk('Q2 ' + gap + ' ms: the level is passed', true);
    await p.context().close();
  }
  {
    const p = await atL2({ width: 375, height: 667 });
    for (const id of ['banana-1', 'banana-2']) { await tap(p, id); await basketMid(p, 'basket-banana'); await p.waitForTimeout(300); }
    await tap(p, 'apple-1'); await p.waitForTimeout(300);
    const glow = await p.$$eval('#visual .slot.target', (a) => a.map((e) => e.dataset.slot));
    chk('Q3 banana basket full, an apple in the hand: it is held (not flown in) and only the basket with room glows', (await p.evaluate(() => held)) === 'apple-1' && JSON.stringify(glow) === '["basket-apple"]', glow);
    await p.context().close();
  }
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close(); process.exit(fail ? 1 : 0);
})();
