'use strict';
// Browser check: the parent page has one summary line "智慧寶石：n / 6（names）；智慧之樹：已復甦／還沒復甦".
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-parent-gems.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  const p = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(base); await p.waitForTimeout(400);
  const line = () => p.evaluate(() => [...document.querySelectorAll('#visual p')].map((x) => x.textContent).find((t) => t.startsWith('智慧寶石')) || null);
  await p.click('#parent'); await p.waitForTimeout(200);
  chk('A new save: 0 / 6, tree not restored', (await line()) === '智慧寶石：0 / 6；智慧之樹：還沒復甦', await line());
  await p.evaluate(() => { welcome(); state = Object.assign({}, state, { gems: { creative: { date: 'x', source: 'home' } } }); });
  await p.click('#parent'); await p.waitForTimeout(200);
  chk('B one gem: named', (await line()) === '智慧寶石：1 / 6（創作寶石）；智慧之樹：還沒復甦', await line());
  await p.evaluate(() => { welcome(); const six = {}; LE.gems.GEM_IDS.forEach((id) => { six[id] = { date: 'x', source: LE.gems.sourceOfGem(id) }; }); state = Object.assign({}, state, { gems: six, tree: { restoredOn: 'x' } }); });
  await p.click('#parent'); await p.waitForTimeout(200);
  chk('C six gems and a restored tree', (await line()) === '智慧寶石：6 / 6（數學寶石、認知寶石、語文寶石、社交寶石、自然寶石、創作寶石）；智慧之樹：已復甦', await line());
  chk('D no page errors', errs.length === 0, errs);
  await b.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
