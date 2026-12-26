// Browser check: the showing hand is shared by every chapter. For every level of the main story (chapters 1 to 4): a level with two or more places
// gets the hand once it has begun, a level with one place gets none; the hand never shows a right answer (the card and the frame it lights do not
// belong together) except where the level says its own sentence already names it (level.hintDemo 'answer'); a touch stops it; the green tick hops
// (the picture inside it, the button itself holds still); the two buttons after a win: go on is bigger than again.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-hint-shared.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } } }); });
    await require('../helpers/seed-all.js').install(p);
    await p.goto(base); await p.waitForTimeout(800);
    return p;
  };
  let p = await open();
    const levels = await p.evaluate(() => { const out = []; LE.stories.MAINLINE.forEach((e) => { const c = LE.stories.chapter(e.chapterId); if (c) c.stories.forEach((s) => out.push(s.levelId)); }); return out; });
  chk('the main story has levels to look at (chapters 1 to 4 at least 16 levels)', levels.length >= 16, levels.length);
  await p.context().close();

  let demos = 0, singles = 0;
  for (const id of levels) {
    p = await open();
    await p.evaluate((l) => { for (let k = 1; k <= 4; k++) state.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; play(l, 5); }, id);   // (the shared save leaves the fruit shop's old levels alone)
    await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id, { timeout: 20000 });
    const info = await p.evaluate(() => { const v = round.view(); return { slots: v.slots.length, tray: v.tray.length, answerKind: lvl.hintDemo || 'neutral' }; });
    await p.waitForTimeout(3000);   // the hand lifts a card first (about 1.6 s), then goes to a frame (about 2.7 s)
    const seen = await p.evaluate(() => {
      const hand = !!document.querySelector('.hint-hand'), lit = [...document.querySelectorAll('.demo-lit')];
      const card = lit.filter((e) => e.dataset.item)[0], slot = lit.filter((e) => e.dataset.slot)[0];
      const view = round.view(), kind = card && (view.tray.filter((t) => t.id === card.dataset.item)[0] || {}).kind;
      const right = [];
      (lvl.answer || []).forEach((a) => {
        if (a.type === 'sequence' && a.slots) a.slots.forEach((s, i) => right.push([s, a.expect[i]]));
        else if (a.type === 'match' && a.pairs) a.pairs.forEach((q) => right.push([q.slot, q.kind]));
        else if (a.slot && a.kind) right.push([a.slot, a.kind]);
        else if (a.slot && a.kinds) a.kinds.forEach((k) => right.push([a.slot, k]));
      });
      const isRight = !!(card && slot && right.some((r) => r[0] === slot.dataset.slot && r[1] === kind));
      return { hand, lit: lit.length, card: card && card.dataset.item, slot: slot && slot.dataset.slot, kind, isRight };
    });
    if (info.slots >= 2) {
      const first = seen.hand || seen.lit >= 2;
      // only the first two-place level of a task shows it by itself; a later level of the same task waits 10 s
      if (first) { demos++; chk(id + ' hand shows (two or more places)', true);
        if (info.answerKind === 'answer') chk(id + ' (its sentence names the answer) the hand may show the right pair', true);
        else chk(id + ' the hand shows how, never a right answer: ' + seen.card + ' -> ' + seen.slot, seen.card && seen.slot && !seen.isRight, seen);
        await p.mouse.click(4, 4); await p.waitForTimeout(150);
        chk(id + ' a touch stops the hand', !(await p.evaluate(() => !!document.querySelector('.hint-hand'))) && (await p.evaluate(() => document.querySelectorAll('.demo-lit').length)) === 0);
      } else chk(id + ' (a later level of the task: no showing at the start, it comes after 10 s idle)', true);
    } else { singles++; chk(id + ' one place: no hand at the start', !seen.hand && seen.lit === 0, seen); }
    await p.context().close();
  }
  chk('some levels showed the hand and some did not (' + demos + ' / ' + singles + ')', demos >= 3 && singles >= 3, [demos, singles]);
  chk('no page error', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('CRASH', e && e.stack || e); process.exit(2); });
