'use strict';
// Browser check: the last sentences of the gem ceremony (the mayor says where to go now) follow the SAVE, not the chapter that was just finished:
// the child may take the gems in any order. The first chapter that is not finished yet is named (its own sentences); with every chapter done the wisdom tree is.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ceremony-next.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const tasks = require('../../src/domain/tasks.js');
const stories = require('../../src/content/stories.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const errs = [];
const ALL = ['ch01', 'ch02', 'ch03', 'ch04', 'ch05', 'ch06'];
// [the chapter whose ceremony plays, the chapters that are NOT finished, the sentences the mayor must end with (a text each)]
const CASES = [
  ['ch01', ['ch02', 'ch03', 'ch04', 'ch05', 'ch06'], '智慧森林的狐狸橘尾'],
  ['ch04', ['ch02', 'ch03', 'ch05', 'ch06'], '智慧森林的狐狸橘尾'],        // she took the garden first: the forest is still open
  ['ch05', ['ch01', 'ch03', 'ch04', 'ch06'], '水果商店的兔子跳跳'],        // the shop is still open
  ['ch06', ['ch05'], '農場的山羊阿禾'],
  ['ch03', ['ch01', 'ch02', 'ch04', 'ch05', 'ch06'], '水果商店的兔子跳跳'],
  ['ch06', [], '六顆寶石都回來了']                                          // every chapter finished: the tree
];
function saveFor(target, open) {
  const v = JSON.parse(seed.SAVE);
  open.forEach((c) => {
    const m = stories.mainlineEntry(c);
    tasks.levelIdsOf(m.taskId).forEach((id) => { delete v.levels[id]; });
    v.certificates = v.certificates.filter((x) => x.taskId !== m.taskId);
    delete v.gems[m.gemId]; delete v.story.chapters[c];
  });
  if (open.indexOf('ch01') === -1) {   // the fruit shop of a child who finished it: its four levels, a certificate and its gem (the seed leaves chapter 1 without them)
    tasks.levelIdsOf('math.count.fruit').forEach((id) => { v.levels[id] = { bestStars: 3, coinsEarned: 1 }; });
    v.gems.math = { date: '2026-12-20T00:00:00.000Z', source: 'task:math.count.fruit' };
  }
  v.story.chapters[target] = { ceremonyDone: null, mainlineCeremonyDone: null };   // the ceremony of this one is owed
  return JSON.stringify(v);
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [target, open, mark] of CASES) {
    const T = 'ceremony of ' + target + ' with ' + (open.length ? open.join(',') + ' still open' : 'every chapter finished') + ': ';
    const ctx = await b.newContext({ viewport: { width: 390, height: 664 } }), p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__says = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__says.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); });
    await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, saveFor(target, open));
    await p.goto(base); await p.waitForTimeout(1200);
    await p.evaluate((t) => { window.__says.length = 0; window.__run = LE.gemsUi.runCeremony(t).then((r) => { window.__res = r; }); }, target);
    await p.waitForFunction(() => window.__res, null, { timeout: 40000 }).catch(() => {});
    // the take beat's flying gem can be shortened by its button
    const res = await p.evaluate(() => window.__res || null), says = await p.evaluate(() => window.__says.slice());
    chk(T + 'the ceremony played to the end', !!res && res.completed === true, res);
    const tail = says.slice(-2).join('');
    chk(T + 'the mayor ends with the sentences of the destination (' + mark + ')', tail.indexOf(mark) !== -1, says.slice(-3));
    chk(T + 'the old fixed sentence of the chapter is not said', !says.some((t) => /下一顆藍寶石|下一道黃色的光|下一道粉紅色的光|還有兩道光|下一站是農場|最後一道紫色的光|遠方傳來/.test(t)), says);
    await ctx.close();
  }
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
