'use strict';
// Browser check: the bird of chapter 4 sits hurt (level 1) and cries (level 3) while she tells her trouble, then talks; after a win she is happy.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ch04-poses.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const { SAVE: SAVE12 } = require('../helpers/seed-ch12.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const F = 'math.count.fruit', G = 'story.garden.help-friends.';
const SAVE = (won) => (() => { const v = JSON.parse(SAVE12), D = '2026-12-20T00:00:00.000Z';
  [1, 2, 3, 4].forEach((n) => { v.levels[F + '.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  v.certificates.push({ taskId: F, date: D }); v.gems.math = { date: D, source: 'task:' + F };
  won.forEach((n) => { v.levels[G + 'L' + n] = { bestStars: 3, coinsEarned: 1 }; }); return JSON.stringify(v); })();
async function run(won, lv, solve, name) {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const p = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await p.addInitScript((seed) => { window.__LE_NO_OPENING = true;
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 120); } } });
    if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', seed); } }, SAVE(won));
  await p.goto(base); await p.waitForTimeout(900);
  await p.evaluate(() => { window.__poses = []; new MutationObserver(() => { const n = document.querySelector('.scene-npc'); if (n && n.dataset.art) { const l = window.__poses; if (l[l.length - 1] !== n.dataset.art) l.push(n.dataset.art); } }).observe(document.body, { subtree: true, attributes: true, childList: true }); });
  await p.click('[data-place=garden]', { force: true });
  await p.waitForFunction((l) => typeof round !== 'undefined' && round && lvl.levelId === l, G + lv, { timeout: 40000 });
  const poses = await p.evaluate(() => window.__poses.slice());
  chk(name + ': the first picture is ' + (lv === 'L1' ? 'hurt' : 'crying') + ' while she tells her trouble, then she talks', poses[0] === (lv === 'L1' ? 'npc.bird.hurt' : 'npc.bird.sad') && poses.includes('npc.bird.talk'), poses);
  await p.evaluate(solve);
  await p.waitForSelector('.story-pic', { timeout: 15000 }); await p.waitForTimeout(400);
  const after = await p.evaluate(() => window.__poses.slice());
  chk(name + ' won: she does not go on ' + (lv === 'L1' ? 'hurting' : 'crying') + ' (happy or talk last)', /happy|talk/.test(after[after.length - 1] || ''), after);
  await b.close();
}
(async () => {
  await run([], 'L1', () => { round.place('stay-with', 'step1'); round.place('adult-help', 'step2'); renderRound(); onDone(); }, 'level 1');
  await run([1, 2], 'L3', () => { round.place('sad-company', 'feeling'); renderRound(); onDone(); }, 'level 3');
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
