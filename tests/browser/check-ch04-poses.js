'use strict';
// Browser check: the bird of chapter 4 keeps her face while the child works: hurt (level 1) and crying (level 3) from the moment the level can be played,
// through the helper's hint, a wrong answer and the filled places before the check, until the win (then happy). Her small face in the box is never a smile.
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
async function run(won, lv, wrong, right, name, mood) {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const p = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await p.addInitScript((seed) => { window.__LE_NO_OPENING = true; window.__said = [];
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 120); } } });
    if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', seed); } }, SAVE(won));
  await p.goto(base); await p.waitForTimeout(900);
  const look = () => p.evaluate(() => ({ body: (document.querySelector('.scene-npc') || {}).dataset && document.querySelector('.scene-npc').dataset.art, face: (document.querySelector('.dlg-face [data-art]') || {}).dataset && document.querySelector('.dlg-face [data-art]').dataset.art }));
  await p.click('[data-place=garden]', { force: true });
  await p.waitForFunction((l) => typeof round !== 'undefined' && round && lvl.levelId === l, G + lv, { timeout: 40000 });
  await p.waitForTimeout(400);
  const body = 'npc.bird.' + mood, ok = (x) => x.body === body && !/head\.(talk|happy)$/.test(x.face || '');
  const t1 = await look();
  chk(name + ' 1 just playable: her picture is ' + mood + ', her small face is not a smile', ok(t1), t1);
  await p.evaluate(wrong); await p.waitForTimeout(150);
  await p.evaluate(() => { window.__said.length = 0; onDone(); });
  await p.waitForFunction(() => window.__said.some((t) => /./.test(t)), null, { timeout: 8000 }); await p.waitForTimeout(2500);
  const t2 = await look();
  chk(name + ' 2 after a wrong answer and the helper\'s hint: still ' + mood, ok(t2), t2);
  await p.evaluate(right); await p.waitForTimeout(400);
  const t3 = await look();
  chk(name + ' 3 right answer placed, check not yet pressed: still ' + mood, ok(t3), t3);
  await p.evaluate(() => onDone());
  await p.waitForSelector('.story-pic', { timeout: 15000 }); await p.waitForTimeout(600);
  const t4 = await look();
  chk(name + ' 4 after the win: happy or talk, no longer ' + mood, /npc\.bird\.(happy|talk)$/.test(t4.body || ''), t4);
  await b.close();
}
(async () => {
  await run([], 'L1', () => { round.place('adult-help', 'step1'); round.place('stay-with', 'step2'); renderRound(); }, () => { round.tap('adult-help'); round.tap('stay-with'); round.place('stay-with', 'step1'); round.place('adult-help', 'step2'); renderRound(); }, 'level 1', 'hurt');
  await run([1, 2], 'L3', () => { round.place('happy-company', 'feeling'); renderRound(); }, () => { round.tap('happy-company'); round.place('sad-company', 'feeling'); renderRound(); }, 'level 3', 'sad');
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
