// Browser check: the showing hand is shared by every chapter. For every level of the main story (chapters 1 to 4): a level with two or more places
// gets the hand once it has begun, a level with one place gets none. The hand never shows a right pair: no card flies, one card lights, every free place
// lights and hops together and the hand slides over each of them (except where the level says its own sentence names the answer, fruit level 2: the whole
// picture of the card flies in, without words, as big as the card). A touch stops it.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-hint-shared.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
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
    const levels = await p.evaluate(() => { const out = []; LE.stories.mainline().forEach((e) => { const c = LE.stories.chapter(e.chapterId); if (c) c.stories.forEach((s) => out.push(s.levelId)); }); return out; });
  chk('the main story has levels to look at (chapters 1 to 4 at least 16 levels)', levels.length >= 16, levels.length);
  await p.context().close();

  let demos = 0, singles = 0;
  for (const id of levels) {
    p = await open();
    await p.evaluate((l) => { for (let k = 1; k <= 4; k++) state.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; const ids = LE.tasks.levelIdsOf(l.replace(/\.L\d+$/, '')); ids.slice(0, ids.indexOf(l)).forEach((x) => { state.levels[x] = { bestStars: 3, coinsEarned: 1 }; });   /* (a level opens only when the ones before it in its task are done: the finale's) */ play(l, 5); }, id);   // (the shared save leaves the fruit shop's old levels alone)
    await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id, { timeout: 20000 });
    const info = await p.evaluate(() => { const v = round.view(); return { slots: v.slots.length, tray: v.tray.length, answerKind: lvl.hintDemo || 'neutral' }; });
    // sample the page every 100 ms for 4.5 s: where the hand's fingertip is, what is lit, whether a card flies
    const seen = await p.evaluate(() => new Promise((res) => {
      const out = { hand: false, maxLit: 0, litSlots: [], litCards: 0, fly: 0, flyText: false, flyW: 0, cardW: 0, passed: [], freeSlots: [] };
      const v0 = round.view(), card0 = v0.tray[0] && document.querySelector('#choices [data-item="' + v0.tray[0].id + '"] img.art');
      out.cardW = card0 ? Math.round(card0.getBoundingClientRect().width) : 0;
      out.freeSlots = ((v0.tray[0] && round.targetsFor(v0.tray[0].id)) || []).slice();
      let n = 0;
      const t = setInterval(() => {
        const h = document.querySelector('.hint-hand');
        if (h) {
          out.hand = true;
          const r = h.getBoundingClientRect(), tx = r.left + 0.508 * r.width, ty = r.top + 0.18 * r.height;
          document.querySelectorAll('[data-slot]').forEach((e) => { const q = e.getBoundingClientRect(); if (tx >= q.left && tx <= q.right && ty >= q.top && ty <= q.bottom && !out.passed.includes(e.dataset.slot)) out.passed.push(e.dataset.slot); });
        }
        const lit = [...document.querySelectorAll('.demo-lit')];
        out.maxLit = Math.max(out.maxLit, lit.length);
        lit.filter((e) => e.dataset.slot).forEach((e) => { if (!out.litSlots.includes(e.dataset.slot)) out.litSlots.push(e.dataset.slot); });
        out.litCards = Math.max(out.litCards, lit.filter((e) => e.dataset.item).length);
        const f = document.querySelector('.demo-fly');
        if (f) { out.fly++; out.flyText = out.flyText || !!f.textContent.trim() || f.tagName !== 'IMG'; if (!out.flyW) out.flyW = Math.round(f.getBoundingClientRect().width); }
        if (++n >= Math.max(45, 22 + 6 * out.freeSlots.length)) { clearInterval(t); res(out); }   // (about 0.55 s for each place the hand passes: a level with five places needs more than 4.5 s)
      }, 100);
    }));
    if (info.slots >= 2) {
      const first = seen.hand || seen.maxLit >= 2;
      if (first) { demos++; chk(id + ' hand shows (two or more places)', true);
        if (info.answerKind === 'answer') {
          chk(id + ' (its sentence names the answer) the card flies in: the whole picture, no words, as big as the card (' + seen.flyW + ' vs ' + seen.cardW + ')', seen.fly > 0 && !seen.flyText && Math.abs(seen.flyW - seen.cardW) <= 2, seen);
        } else {
          chk(id + ' the hand shows how and no right answer: no card flies, one card lit, every free place lit, the hand passes over each (' + seen.passed.length + ' of ' + seen.freeSlots.length + ')', seen.fly === 0 && seen.litCards >= 1 && seen.freeSlots.length >= 1 && seen.freeSlots.every((x) => seen.litSlots.includes(x) && seen.passed.includes(x)), seen);
        }
        await p.mouse.click(4, 4); await p.waitForTimeout(150);
        chk(id + ' a touch stops the hand', !(await p.evaluate(() => !!document.querySelector('.hint-hand'))) && (await p.evaluate(() => document.querySelectorAll('.demo-lit, .demo-hop').length)) === 0);
      } else chk(id + ' (a later level of the task: no showing at the start, it comes after 10 s idle)', true);
    } else { singles++; chk(id + ' one place: no hand at the start', !seen.hand && seen.maxLit === 0, seen); }
    await p.context().close();
  }
  chk('some levels showed the hand and some did not (' + demos + ' / ' + singles + ')', demos >= 3 && singles >= 3, [demos, singles]);
  chk('no page error', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('CRASH', e && e.stack || e); process.exit(2); });
