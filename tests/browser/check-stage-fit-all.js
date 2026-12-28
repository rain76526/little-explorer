// Browser check: EVERY level of the three places with a character (fruit shop 4, forest 4, story house 12) at its opening state, in four
// window sizes: the middle does not scroll, every picture to pick, every place to put it, the target and the done button are on the
// screen above the box, touch >= 48 px. Prints the list of levels that do not fit (and the reason) at the end.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-stage-fit-all.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?story=off';
const OUT = process.env.SHOTS || '', TAG = process.env.TAG || 'after', ONLY = process.env.ONLY || '';
let pass = 0, fail = 0;
const bad = [];
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[1280, 632], [1024, 768], [375, 667], [667, 375]];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await p.goto(base); await p.waitForTimeout(900);
    const levels = await p.evaluate(() => { const out = []; LE.levels.ids().forEach((id) => { const a = id.split('.')[0]; if (['math', 'logic', 'story'].includes(a)) out.push({ id: id, area: a }); }); return out; });
    for (const area of ['math', 'logic', 'story']) {
      await p.click('[data-place=' + area + ']'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
      await p.waitForTimeout(400);
      for (const lv of levels.filter((l) => l.area === area && (!ONLY || l.id.includes(ONLY)))) {
        await p.evaluate((id) => { LE.levels.ids().forEach((x) => { state.levels[x] = { bestStars: 1, coinsEarned: 0 }; }); play(id); }, lv.id);
        await p.waitForFunction((id) => !!round && lvl && lvl.levelId === id, lv.id, { timeout: 8000 }); await p.waitForTimeout(450);
        // a level of a chapter first tells its story (the done button comes when the telling is over); measure once it is there, if it comes at all
        await p.waitForFunction(() => { const d = document.getElementById('done'); return !!d && d.getBoundingClientRect().width > 0; }, null, { timeout: 8000 }).catch(() => {});
        const m = await p.evaluate(() => {
          const s = document.getElementById('scene-stage'), sr = s.getBoundingClientRect(), d = document.querySelector('.scene-dialog').getBoundingClientRect();
          const q = (sel) => [...document.querySelectorAll(sel)];
          const inside = (r) => r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1 && r.left >= -1 && r.right <= innerWidth + 1;
          const all = q('#visual *, #choices *').filter((e) => !e.closest('#done')).map((e) => ({ e, r: e.getBoundingClientRect() })).filter((x) => x.r.width > 0 && x.r.height > 0 && getComputedStyle(x.e).visibility !== 'hidden');
          const cut = all.filter((x) => !inside(x.r) && !x.e.closest('#done')).length;
          const tap = q('.opt .item, #visual .slot button, #visual .seq button').map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
          const dn = document.getElementById('done') && document.getElementById('done').getBoundingClientRect();
          const label = q('.opt .item').filter((e) => e.getBoundingClientRect().width > 0).filter((e) => { const ir = e.getBoundingClientRect(); return [...e.querySelectorAll('small')].some((sm) => sm.getBoundingClientRect().bottom > ir.bottom + 1) || e.scrollHeight > e.clientHeight + 1; }).length;   // a label that runs out of its card
          const heads = q('#visual .parthead, #visual .block > strong').filter((e) => e.getBoundingClientRect().width > 0), bare = heads.filter((e) => /rgba?\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(e).backgroundColor)).length;   // a heading straight on the background
          return { doneRect: dn ? [dn.left, dn.top, dn.right, dn.bottom].map(Math.round) : null, boxTop: Math.round(d.top), boxText: document.querySelector('.scene-dialog').innerText.replace(/\n+/g, ' / ').slice(0, 90), label, bare, scrolls: s.scrollHeight > s.clientHeight + 1, over: s.scrollHeight - s.clientHeight, fit: +(s.style.getPropertyValue('--fit') || 1), cut, belowBox: Math.max(...all.map((x) => x.r.bottom)) <= d.top + 2, minTap: tap.length ? Math.min(...tap.map((r) => Math.min(r.width, r.height))) : 99, done: !dn || (dn.right > 0 && dn.left < innerWidth && dn.top >= 0 && dn.bottom <= d.top + 2) };   // on the screen and above the dialogue box
        });
        const ok = !m.scrolls && m.label === 0 && m.bare === 0 && m.cut === 0 && m.belowBox && m.done && m.minTap >= 47.5;
        const reasons = [m.label && m.label + ' labels out of their card', m.bare && m.bare + ' headings on the bare background', m.scrolls && 'scrolls +' + m.over + 'px', m.cut && m.cut + ' parts cut', !m.belowBox && 'under the box', !m.done && 'done button off', m.minTap < 47.5 && 'touch ' + Math.round(m.minTap) + 'px'].filter(Boolean).join(', ');
        chk(w + 'x' + h + ' ' + lv.id + ' opens whole (size ' + m.fit.toFixed(2) + ')' + (ok ? '' : ' - ' + reasons), ok, m);
        if (!ok) bad.push(w + 'x' + h + '  ' + lv.id + '  ' + reasons);
        if (OUT && (!ok || ONLY)) await p.screenshot({ path: OUT + '/all-' + w + 'x' + h + '-' + lv.id + '-' + TAG + '.png' });
      }
      await p.evaluate(() => welcome()); await p.waitForTimeout(400);
    }
    await ctx.close();
  }
  console.log('\nDOES NOT FIT (' + bad.length + '):'); bad.forEach((x) => console.log('  ' + x));
  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
