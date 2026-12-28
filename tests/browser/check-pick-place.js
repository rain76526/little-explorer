// Browser check: a level with two baskets (fruit shop level 2): pick a fruit up, then the basket. While a fruit is in the hand every basket
// that could take it glows (both, so it does not give the answer) and the fruit in the hand is plainly lifted; picking up another fruit
// instead swaps what is in the hand and says the same sentence again; the fruit that was not put down stays on the tray. Two bananas,
// pick-basket-pick-basket, at 0 / 150 / 600 ms between taps: both end in the banana basket.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-pick-place.js <port>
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

  for (const gap of [0, 150, 600]) {
    const p = await atL2({ width: 375, height: 667 });
    await tap(p, 'banana-1'); await p.waitForTimeout(gap); await basket(p, 'basket-banana'); await p.waitForTimeout(gap);
    await tap(p, 'banana-2'); await p.waitForTimeout(gap); await basket(p, 'basket-banana'); await p.waitForTimeout(300);
    const st = await p.evaluate(() => round.view().slots.map((x) => x.id + ':' + x.items.map((i) => i.id).join('+')).join(' '));
    chk('P1 two bananas, pick-basket-pick-basket, ' + gap + ' ms apart: both are in the banana basket', st === 'basket-apple: basket-banana:banana-1+banana-2', st);
    await p.context().close();
  }

  const p = await atL2({ width: 375, height: 667 });
  const css = (sel) => p.$$eval(sel, (a) => a.map((e) => { const c = getComputedStyle(e); return { b: c.borderTopWidth, anim: c.animationName }; }));
  chk('P2 nothing in the hand: no basket glows', (await p.$$('#visual .slot.target')).length === 0);
  await tap(p, 'apple-1'); await p.waitForTimeout(300);
  chk('P3 an apple in the hand: BOTH baskets glow (not only the right one) and the apple is marked as held', (await p.$$('#visual .slot.target')).length === 2 && (await p.$$('#choices .item.held')).length === 1, await where(p));
  const g = await css('#visual .slot.target');
  chk('P4 the glow is plain: thick border (4px) and a moving glow unless the child asked for calm', g.every((x) => x.b === '4px') && g.every((x) => x.anim === 'slotask'), g);
  if (OUT) await p.screenshot({ path: OUT + '/pick-375x667.png' });
  const m = await p.evaluate(() => window.__said.length);
  await tap(p, 'banana-1'); await p.waitForTimeout(300);
  const said = await p.evaluate((n) => window.__said.slice(n), m);
  chk('P5 another fruit picked instead: it is in the hand now, the first stays on the tray, the sentence is said again', (await p.evaluate(() => held)) === 'banana-1' && said[said.length - 1] === HELD && (await where(p)).includes('apple-1'), said);
  await tap(p, 'banana-1'); await p.waitForTimeout(200);
  chk('P6 the same fruit again: nothing in the hand, nothing glows', (await p.$$('#visual .slot.target')).length === 0, await where(p));
  await tap(p, 'apple-1'); await basket(p, 'basket-apple'); await p.waitForTimeout(300);
  chk('P7 put down: the glow is gone, the apple is in its basket', (await p.$$('#visual .slot.target')).length === 0 && (await where(p)).includes('basket-apple:apple-1'), await where(p));
  await p.context().close();
  const q = await atL2({ width: 667, height: 375 }); await tap(q, 'apple-1'); await q.waitForTimeout(300);
  chk('P8 667x375: both baskets glow too', (await q.$$('#visual .slot.target')).length === 2);
  if (OUT) await q.screenshot({ path: OUT + '/pick-667x375.png' });
  await q.context().close();
  chk('P9 no page error', errs.length === 0, errs);
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close(); process.exit(fail ? 1 : 0);
})();
