// Browser check: a level's replay flags (story-ui.js). replay.auto: as the round begins, after the story has been told, the registered action runs by itself,
// once, and only if the child has not touched anything; replay.afterWrong: after the hint of a wrong answer has been said. They never overlap each other or
// the speaker button, and a level without the flags behaves as before. The stand-in story uses the levels of the old forest.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-replay-auto.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[375, 667], [667, 375], [1024, 768]];
const WRONG = '測試用的提示句', ENTRY = ['測試問題一。', '測試請求二。', '測試操作三。'];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__said = []; window.__ev = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 40); } }, configurable: true }); });
    await require('../helpers/seed-all.js').install(p);   // every released chapter is done, so the test chapter below (on the story house) is the one told
    await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate(([entry, wrong]) => {
      const mk = (id, t, role) => ({ id: 'ra.' + id, text: t, pose: 'talk', role });
      const raw = { id: 'ch08', area: 'story', npcId: 'bear', gemId: 'language', helper: 'butter', stories: [1, 2].map((n) => ({
        id: 'ch08.s' + n, levelId: 'logic.pattern.abab.L' + n,
        entry: [mk('e' + n + '.1', entry[0], 'problem'), mk('e' + n + '.2', entry[1], 'request'), mk('e' + n + '.3', entry[2], 'point')],
        replay: [mk('e' + n + '.3', entry[2])], complete: [mk('c' + n, '測試完成。', 'thanks'), mk('r' + n, '測試結果。', 'result')],
        hints: { wrong: { id: 'ra.w' + n, text: wrong, pose: 'wonder' } } })), transitions: {} };
      const built = LE.stories.build(raw); LE.voiceLines.register(built.lines); LE.stories.register(built.chapter);
      ['1', '2', '3', '4'].forEach((n) => { state.levels['math.count.fruit.L' + n] = { bestStars: 1, coinsEarned: 0 }; });
      // level 1 has both flags, level 2 has none (a copy of each level with the replay field; the registry's own objects are frozen)
      const orig = LE.levels.get.bind(LE.levels);
      LE.levels.get = (id) => { const l = orig(id); if (id === 'logic.pattern.abab.L1') return Object.assign({}, l, { replay: { key: 'ra', kind: 'look', auto: true, afterWrong: true } }); return l; };
      window.__busyMs = 400;
      LE.storyUi.registerReplay('ra', (c) => { window.__ev.push({ t: Date.now(), said: window.__said.length, auto: !!c.auto }); setTimeout(c.done, window.__busyMs); });
    }, [ENTRY, WRONG]);
    await p.click('[data-place=story]'); await p.waitForFunction(() => document.body.classList.contains('in-scene') && !!document.querySelector('#choices [data-item]'), null, { timeout: 20000 });
    await p.waitForTimeout(700);
    let ev = await p.evaluate(() => window.__ev.slice());
    const told = await p.evaluate(() => window.__said.indexOf('測試操作三。'));
    chk(tag + 'level 1 (replay.auto): the action ran by itself once, after the story was told', ev.length === 1 && ev[0].auto === true && ev[0].said > told && told >= 0, { ev, told });
    await p.waitForTimeout(500);
    chk(tag + 'and not again while the child waits', (await p.evaluate(() => window.__ev.length)) === 1);
    // a wrong answer: the hint, then the action again (afterWrong), never at the same time as another run
    const items = await p.$$eval('#choices [data-item]', (e) => e.map((x) => x.dataset.item));
    await p.waitForTimeout(500);   // the first run is over
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('#choices [data-item="' + (items.find((i) => !/red/.test(i)) || items[0]) + '"]'); await p.waitForTimeout(250);
    if (!(await p.$('#visual [data-slot] [data-item]'))) { await p.click('#visual [data-slot]'); await p.waitForTimeout(250); }
    await p.click('#done'); await p.waitForTimeout(1500);
    ev = await p.evaluate(() => window.__ev.slice());
    const hintAt = await p.evaluate(() => window.__said.indexOf('測試用的提示句'));
    chk(tag + 'a wrong answer: the hint is said, then the action runs (replay.afterWrong)', ev.length === 2 && hintAt >= 0 && ev[1].said > hintAt, { ev, hintAt });
    // overlap: a second wrong answer while the action still runs (busy 3 s): no second run starts
    await p.evaluate(() => { window.__busyMs = 3000; });
    await p.waitForTimeout(600);
    await p.evaluate(() => { document.querySelector('#visual [data-slot] [data-item]') && round.view(); });
    const before = (await p.evaluate(() => window.__ev.length));
    await p.evaluate(() => { LE.storyUi.afterWrong(lvl, round); });   // starts a long one
    await p.evaluate(() => { LE.storyUi.afterWrong(lvl, round); LE.storyUi.afterWrong(lvl, round); });   // while it runs: skipped
    const after = await p.evaluate(() => window.__ev.length);
    chk(tag + 'while a run is going no other starts (afterWrong asked three times, one ran)', after - before === 1, { before, after });
    chk(tag + 'the speaker button is ignored while a run is going', await p.evaluate(() => { const b = document.querySelector('.story-replay'); if (!b) return false; const n = window.__ev.length; b.click(); return window.__ev.length === n; }));
    await p.evaluate(() => { window.__busyMs = 50; });
    await p.waitForTimeout(3300);
    // a level without the flags: nothing runs by itself
    await p.evaluate(() => { window.__ev.length = 0; state.levels['logic.pattern.abab.L1'] = { bestStars: 1, coinsEarned: 0 }; play('logic.pattern.abab.L2'); });
    await p.waitForTimeout(1200);
    const l2 = await p.evaluate(() => ({ ev: window.__ev.length, lvl: lvl.levelId, btn: !!document.querySelector('.story-replay') }));
    chk(tag + 'level 2 (no flags): nothing ran, and it has no replay button', l2.ev === 0 && l2.lvl.endsWith('L2') && !l2.btn, l2);
    // the child touches first: a new round of level 1, a card placed at once, the automatic run does not start
    await p.evaluate(() => { window.__ev.length = 0; play('logic.pattern.abab.L1'); });
    await p.waitForSelector('#choices [data-item]', { timeout: 10000 });
    const ok = await p.evaluate(() => { round.place(round.view().tray[0].id, round.view().slots[0].id); return window.__ev.length; });
    await p.waitForTimeout(900);
    chk(tag + 'the child acted before it could run: no automatic run', (await p.evaluate(() => window.__ev.length)) === ok, ok);
    await p.context().close();
  }
  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
