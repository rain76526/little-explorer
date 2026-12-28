// Browser check: touching a picture does not say its name (tap into a slot, tap out, hold-and-place, drag), while the question, the
// "hold it, pick a space" line, the feedback and the small speaker beside a candidate still speak; a level with speakItems keeps the names.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-tap-silent.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?scene=off';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open() {
    const ctx = await b.newContext({ viewport: { width: 900, height: 800 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await p.goto(base); await p.waitForTimeout(900);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const clear = (p) => p.evaluate(() => { window.__said.length = 0; });
  const NAMES = ['蘋果', '香蕉', '葉子', '紅蘋果'];
  const hasName = (a) => a.some((t) => NAMES.some((n) => t === n));

  // fruit level 1: tap in, tap out
  let p = await open();
  await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(500);
  const q = await said(p);
  chk('the level still says its question when it starts', q.length > 0 && !hasName(q), q);
  await clear(p);
  await p.click('#choices .opt .item'); await p.waitForTimeout(250);
  chk('tap a picture into the basket: nothing is said', (await said(p)).length === 0, await said(p));
  await p.click('#visual [data-slot] .item:not(.fixed)'); await p.waitForTimeout(250);
  chk('tap it out again: nothing is said', (await said(p)).length === 0, await said(p));
  // the small speaker still says the name (asked for by the child)
  await p.click('#choices .opt .replay'); await p.waitForTimeout(250);
  const sp = await said(p);
  chk('the small speaker beside a candidate still says its name', sp.length === 1 && hasName(sp), sp);
  // the feedback still speaks: full basket
  await p.click('#choices .opt .item'); await p.waitForTimeout(250); await clear(p);
  await p.click('#done'); await p.waitForTimeout(400);
  chk('pressing done still gets a spoken answer (feedback is not touched)', (await said(p)).length > 0, await said(p));
  await p.context().close();

  // a level whose picture could go to several slots: hold, then place; the instruction is said, the name is not
  p = await open();
  let held = null;
  for (const id of ['logic.pattern.abab.L2', 'logic.pattern.abab.L4']) {
    await p.evaluate((i) => { ['logic.pattern.abab.L1', 'logic.pattern.abab.L2', 'logic.pattern.abab.L3'].forEach((l) => { state.levels[l] = { bestStars: 1, coinsEarned: 0 }; }); play(i); }, id); await p.waitForTimeout(400); await clear(p);
    const n = await p.$$eval('#choices [data-item]', (a) => a.length);
    for (let i = 0; i < n && !held; i++) {
      await p.evaluate((k) => { const e = [...document.querySelectorAll('#choices [data-item]')][k]; if (e) e.click(); }, i); await p.waitForTimeout(250);
      const s = await said(p);
      if (s.length) { held = { id, s }; }
    }
    if (held) break;
  }
  chk('hold-and-place: the line that says what to do is spoken, the picture\'s name is not', !!held && !hasName(held.s) && held.s.length === 1, held);
  await p.context().close();

  // story cards are sentences: a touched card still reads itself
  p = await open();
  await p.evaluate(() => play('story.social.help-friend.L1')); await p.waitForTimeout(500); await clear(p);
  await p.click('.traygroup [data-item]'); await p.waitForTimeout(300);
  const card = await said(p);
  chk('a story card (a sentence) still says itself when touched', card.length === 1 && card[0].length >= 2, card);
  await p.context().close();

  // speakItems: the names stay
  p = await open();
  await p.evaluate(() => { const o = LE.levels.get; LE.levels.get = (id) => Object.assign({}, o(id), { speakItems: true }); window.__og = o; play('math.count.fruit.L1'); }); await p.waitForTimeout(500); await clear(p);
  await p.click('#choices .opt .item'); await p.waitForTimeout(250);
  const k = await said(p);
  chk('a level with speakItems says the name of the picture it is given', k.length === 1 && hasName(k), k);
  await p.evaluate(() => { LE.levels.get = window.__og; });
  await p.context().close();

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
