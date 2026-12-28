// Browser check: the last sentence of a level ("touch the green tick") is said and shown only once everything is placed - not on the way in.
// Chapter 1 level 1 (three red apples to the basket) and chapter 3 level 4 (the story pictures). Speech is mocked.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-finish-line.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const P1 = '客人想要三顆紅蘋果。', P2 = '碰一碰紅蘋果，再碰一碰籃子，蘋果就會跳進去唷。', FIN1 = '蘋果放好了，就碰一碰綠色勾勾吧。', FIN_C3L4 = '小火車的故事排好了，就碰一碰綠色勾勾吧。';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const vp of [{ width: 375, height: 667 }, { width: 844, height: 390 }, { width: 1280, height: 800 }]) {
    const tag = vp.width + 'x' + vp.height + ' ';
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 40); } }, configurable: true }); });
    await p.goto(base); await p.waitForTimeout(900);
    const said = () => p.evaluate(() => window.__said.slice());
    const box = () => p.evaluate(() => (document.querySelector('.dlg-text') || {}).textContent || '');
    await p.click('[data-place=math]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await p.waitForFunction(() => !!round && lvl.levelId === 'math.count.fruit.L1', null, { timeout: 15000 }); await p.waitForTimeout(1200);
    let s = await said();
    chk(tag + 'F1 coming in: problem, request, pointer are said, the last sentence is not', s.includes(P1) && s.includes(P2) && !s.includes(FIN1), s);
    chk(tag + 'F2 the box rests on the pointer, not on the last sentence', (await box()) === P2 || (await box()) === P1 + P2, await box());
    // the replay button before all is placed: the task, not the last sentence
    let n = s.length; await p.click('.dlg-replay'); await p.waitForTimeout(2500); let t = (await said()).slice(n);
    chk(tag + 'F3 replay before it is done says the request and the pointer, not the last sentence', t.includes(P1) && t.includes(P2) && !t.includes(FIN1), t);
    await p.click('#choices [data-item="apple-1"]'); await p.waitForTimeout(500);
    await p.click('#choices [data-item="apple-2"]'); await p.waitForTimeout(500);
    chk(tag + 'F4 with two of three placed the last sentence is not said', !(await said()).includes(FIN1), await said());
    n = (await said()).length; await p.click('#choices [data-item="apple-3"]'); await p.waitForTimeout(2500);
    t = (await said()).slice(n);
    chk(tag + 'F5 when the last card is placed the last sentence is said (once)', t.filter((x) => x === FIN1).length === 1, t);
    chk(tag + 'F6 and the box shows it', (await box()) === FIN1, await box());
    n = (await said()).length; await p.click('.dlg-replay'); await p.waitForTimeout(2500); t = (await said()).slice(n);
    chk(tag + 'F7 replay when all is placed says the last sentence', t.includes(FIN1) && !t.includes(P1), t);
    // take one out: back to the task
    await p.click('#visual [data-item="apple-3"]'); await p.waitForTimeout(600);
    chk(tag + 'F8 one card out again: the box shows the pointer again', (await box()) === P1 + P2 || (await box()) === P2, await box());
    await ctx.close();
  }
  chk('no page errors', errs.length === 0, errs);
  console.log('PASS ' + pass + '  FAIL ' + fail);
  await b.close(); process.exit(fail ? 1 : 0);
})();
