'use strict';
// Browser check: while only chapter 1 is released, the home wall is the five places it always was and the parent page lists only the three
// first areas; a certificate or a record of a later chapter shows its place anyway (a child never loses sight of what she earned).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wall-parent-ch1.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.goto(base); await p.waitForTimeout(400);
    return p;
  }
  for (const [w, h] of [[320, 568], [375, 667], [768, 1024]]) {
    const p = await open(w, h), tag = w + ' ';
    await p.evaluate(() => document.querySelector('[data-place=home]').click()); await p.waitForTimeout(400);
    const certs = await p.evaluate(() => [...document.querySelectorAll('.certs .cert')].map((c) => c.dataset.cert));
    chk(tag + 'A1 the home wall has the five old places only', certs.length === 5 && certs[0] === 'math.count.fruit' && certs[4] === 'story.cause-effect.grow-plant', certs);
    chk(tag + 'A2 no sideways scroll at home', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.evaluate(() => document.getElementById('parent').click()); await p.waitForTimeout(300);
    const txt = await p.evaluate(() => document.getElementById('visual').innerText);
    chk(tag + 'B1 the parent page lists math, logic and story, and none of the new places', /數學：/.test(txt) && /邏輯：/.test(txt) && /語文與社交：/.test(txt) && !/(森林|故事屋|花園|農場|我的家|雲屋)：/.test(txt), txt.slice(0, 160));
    await p.context().close();
  }
  // a child who already holds a later certificate / record keeps seeing it
  const p = await open(375, 667);
  await p.evaluate(() => {
    const st = JSON.parse(JSON.stringify(state));
    const lv = {}; ['story.garden.help-friends'].forEach((t) => [1, 2, 3, 4].forEach((n) => { lv[t + '.L' + n] = { bestStars: 3, coinsEarned: 5 }; }));
    st.levels = lv; st.certificates = [{ taskId: 'story.garden.help-friends', date: '2026-12-25T00:00:00.000Z' }];
    st.records = [{ area: 'garden', taskId: 'story.garden.help-friends', levelId: 'story.garden.help-friends.L1', instanceId: 'story.garden.help-friends.L1@t-1-aaaaaa', attempts: 1, date: '2026-12-25T00:00:00.000Z' }];
    state = st;
  });
  await p.evaluate(() => document.querySelector('[data-place=home]').click()); await p.waitForTimeout(400);
  const c2 = await p.evaluate(() => [...document.querySelectorAll('.certs .cert')].map((c) => c.dataset.cert + (c.classList.contains('filled') ? '*' : '')));
  chk('C1 a held certificate of a later chapter shows its place, filled, after the five', c2.length === 6 && c2[5] === 'story.garden.help-friends*', c2);
  await p.evaluate(() => document.getElementById('parent').click()); await p.waitForTimeout(300);
  const txt2 = await p.evaluate(() => document.getElementById('visual').innerText);
  chk('C2 a record in the garden area makes the parent page list it', /花園：完成 1 次/.test(txt2), txt2.slice(0, 200));
  chk('Z no page errors or console errors', errs.length === 0, errs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
