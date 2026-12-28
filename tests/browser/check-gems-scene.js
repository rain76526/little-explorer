'use strict';
// Browser check: gems inside a scene (the scene is full screen and covers the header): the scene's HUD shows the six gems, the gem
// earned by the last level of a task appears in #scene-reward (via LE.sceneHooks.onTaskComplete), flies into the HUD row (the
// slot she can see), the result buttons wait for it (<= 4 s), and nothing is shown twice. 375 / 768 / 1024.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-gems-scene.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html?story=off';   // these checks are about the gem shown at the win (the old path); the ceremony has check-ceremony
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const FRUIT = 'math.count.fruit';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of [[320, 568], [375, 667], [768, 1024], [1024, 768]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(base); await p.waitForTimeout(500);
    // three of the four levels already won (the first one is left)
    await p.evaluate((F) => {
      let s = state, n = 0;
      LE.tasks.levelIdsOf(F).slice(1).forEach((id) => { const L = LE.tasks.getLevel(id); s = LE.rewards.settleLevelWin(s, { instanceId: id + '@t-' + (++n) + '-seed00', levelId: id, taskId: F, area: L.area, params: {} }, 2, new Date().toISOString()).state; });
      state = s; save(); balance();
    }, FRUIT);
    await p.evaluate(() => document.querySelector('[data-place=math]').click()); await p.waitForTimeout(900);
    const tag = w + 'x' + h;
    const hud = await p.evaluate(() => { const g = document.querySelector('#scene-hud .scene-gems'); const r = g && g.getBoundingClientRect(); const t = document.getElementById('scene-top').getBoundingClientRect(); const slots = g ? [...g.querySelectorAll('.gem')].map((x) => [x.dataset.gem, x.classList.contains('got')]) : []; return { has: !!g, n: slots.length, owned: slots.filter((x) => x[1]).length, inView: !!r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, overBtn: (() => { if (!r) return null; const b = document.querySelector('#scene-top .iconbtn'); if (!b) return false; const q = b.getBoundingClientRect(); return !(r.right < q.left || r.left > q.right || r.bottom < q.top || r.top > q.bottom); })() }; });
    if (w < 360) {
      const nar = await p.evaluate(() => { const g = document.querySelector('#scene-hud .scene-gems'), hd = document.getElementById('scene-hud').getBoundingClientRect(); return { hidden: !g || g.offsetWidth === 0, hudRight: hd.right, w: innerWidth, topH: document.getElementById('scene-top').getBoundingClientRect().height }; });
      chk(tag + ' A on a very narrow screen the scene HUD leaves the gem row out (no room), stays inside the screen and one line high', nar.hidden && nar.hudRight <= nar.w && nar.topH < 90, nar);
    } else chk(tag + ' A scene HUD shows six gem slots, none owned yet, inside the screen, not on the map button', hud.has && hud.n === 6 && hud.owned === 0 && hud.inView && hud.overBtn === false, hud);
    if (OUT) await p.screenshot({ path: OUT + '/gems-scene-' + tag + '-a.png' });
    await p.evaluate((F) => play(F + '.L1'), FRUIT); await p.waitForTimeout(600);
    // answer: three apples
    const ids = await p.evaluate(() => [...document.querySelectorAll('button.item')].map((x) => x.dataset.item));
    for (const it of ids.filter((x) => x.startsWith('apple')).slice(0, 3)) { await p.evaluate((x) => document.querySelector('button.item[data-item="' + x + '"]').click(), it); await p.waitForTimeout(100); await p.evaluate(() => { const s = document.querySelector('.empty'); if (s) (s.closest('button') || s).click(); }); await p.waitForTimeout(160); }
    await p.evaluate(() => { window.__seenBig = 0; window.__t0 = performance.now(); window.__big = null; const iv = setInterval(() => { const g = document.querySelector('#scene-reward .gembig'); if (g && !window.__big) { const r = g.getBoundingClientRect(); window.__big = { t: Math.round(performance.now() - window.__t0), cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width }; } if (document.querySelector('.resultbtns, #choices button')) window.__btnAt = window.__btnAt || Math.round(performance.now() - window.__t0); }, 50); window.__iv = iv; });
    await p.evaluate(() => document.getElementById('done').click());
    await p.waitForTimeout(700);
    const mid = await p.evaluate(() => ({ big: !!document.querySelector('#scene-reward .gembig'), gembigCount: document.querySelectorAll('.gembig').length, loose: !!document.getElementById('gem-reward'), at: window.__big }));
    chk(tag + ' B the gem shows in the scene\'s reward box, once (no second copy on the page)', mid.big && mid.gembigCount === 1 && !mid.loose, mid);
    await p.waitForTimeout(4600);
    const end = await p.evaluate(() => { clearInterval(window.__iv); const m = document.querySelector('.scene-gems [data-gem=math]'); return { got: m.classList.contains('got'), arriving: m.classList.contains('arriving') && m.offsetWidth > 0, headerGot: document.querySelector('#gemrow [data-gem=math]').classList.contains('got'), big: document.querySelectorAll('.gembig').length, rewardBox: !!document.getElementById('scene-reward'), btnAt: window.__btnAt || null, btns: document.querySelectorAll('#choices button').length, stored: !!JSON.parse(localStorage.getItem('explorer-v8')).gems.math }; });
    chk(tag + ' C afterwards the scene HUD slot is coloured and visible, the gem picture is gone, the result buttons are there, saved', end.got && !end.arriving && end.headerGot && end.big === 0 && end.btns >= 1 && end.stored, end);
    chk(tag + ' D the result buttons did not come before the gem was shown (waited for the hook)', end.btnAt === null || (mid.at && end.btnAt >= mid.at.t), { btnAt: end.btnAt, big: mid.at });
    if (OUT) await p.screenshot({ path: OUT + '/gems-scene-' + tag + '-b.png' });
    await ctx.close();
  }
  chk('E no page errors', errs.length === 0, errs);
  await b.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
