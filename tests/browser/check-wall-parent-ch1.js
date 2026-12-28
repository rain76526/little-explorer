'use strict';
// Browser check: while only chapter 1 is released, the home wall is the five places it always was and the parent page lists only the three
// first areas; a certificate or a record of a later chapter shows its place anyway (a child never loses sight of what she earned).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wall-parent-ch1.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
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
    const made = await p.evaluate(() => ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'].filter((t) => [1, 2, 3, 4].every((k) => LE.levels.has(t + '.L' + k))));
    const oldIds = await p.evaluate(() => LE.tasks.LEGACY_DEFINITIONS.filter(d=>!LE.storyFlow.legacyHidden(d.id)).map((d) => d.id)), oldN = oldIds.length;   // old places that can still be earned (help-friend is replaced by chapter 4, grow-plant by chapter 5)
    chk(tag + 'A1 the home wall has the old places that can still be earned and only the new places whose chapter is made', certs.length === oldN + made.length && certs.slice(0, oldN).join() === oldIds.join() && certs.slice(oldN).join() === made.join(), { certs, made });
    chk(tag + 'A2 no sideways scroll at home', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.evaluate(() => document.getElementById('parent').click()); await p.waitForTimeout(300);
    const txt = await p.evaluate(() => document.getElementById('visual').innerText);
    const NAME = { 'story.forest.return-home': '森林', 'story.storyhouse.complete-stories': '故事屋', 'story.garden.help-friends': '花園', 'story.farm.care-life': '農場', 'home.make-together': '我的家', 'cloudhouse.restore-star': '雲屋' };
    const shown = made.map((t) => NAME[t]), hidden = Object.keys(NAME).filter((t) => !made.includes(t)).map((t) => NAME[t]);
    chk(tag + 'B1 the parent page lists math, logic and story, the places of the chapters that are made, and none of the others', /數學：/.test(txt) && /邏輯：/.test(txt) && /語文與社交：/.test(txt) && shown.every((n) => txt.includes(n + '：')) && hidden.every((n) => !txt.includes(n + '：')), txt.slice(0, 200));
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
  const oldN2 = await p.evaluate(() => LE.tasks.LEGACY_DEFINITIONS.filter(d=>!LE.storyFlow.legacyHidden(d.id)).length);
  const made2 = await p.evaluate(() => ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'].filter((t) => [1, 2, 3, 4].every((k) => LE.levels.has(t + '.L' + k))));
  chk('C1 a held certificate of a later chapter shows its place, filled, after the five (one place for each chapter made, and one for this held certificate if its chapter is not made)', c2.length === oldN2 + new Set(made2.concat(['story.garden.help-friends'])).size && c2.filter((t) => t.endsWith('*')).join() === 'story.garden.help-friends*' && c2.slice(oldN2).includes('story.garden.help-friends*'), c2);
  await p.evaluate(() => document.getElementById('parent').click()); await p.waitForTimeout(300);
  const txt2 = await p.evaluate(() => document.getElementById('visual').innerText);
  chk('C2 a record in the garden area makes the parent page list it', /花園：完成 1 次/.test(txt2), txt2.slice(0, 200));
  chk('Z no page errors or console errors', errs.length === 0, errs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
