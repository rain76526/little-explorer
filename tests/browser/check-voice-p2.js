'use strict';
// Browser check: after a while of quiet the page says again what to do (src/ui/coach.js), once, then once more, never over speech,
// and it starts again from nothing after any touch or on a new screen. The quiet time is made short (400 ms) for the check;
// the real value (8 s, at most 2 times) is checked in tests/unit/coach.test.js.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-voice-p2.js <port>   (a static server on the repo folder must run)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?scene=off';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const IDLE = 400;

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    // a voice that takes `talk` ms to say an utterance and then says it has ended; it records when an utterance starts and whether another was still running
    await p.addInitScript((talk) => {
      window.__said = []; window.__overlap = 0; window.__t0 = performance.now(); let running = 0;
      const fake = { cancel() { running = 0; }, speak(u) { if (running > 0) window.__overlap++; running++; window.__said.push([Math.round(performance.now() - window.__t0), u.text]); setTimeout(() => { if (running > 0) running--; if (u.onend) u.onend(); }, talk); } };
      Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    }, opts.talk || 30);
    await p.goto(base);
    await p.waitForTimeout(150);
    await p.evaluate((ms) => LE.coach.setIdleMs(ms), IDLE);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.map((x) => x[1]));
  const reset = (p) => p.evaluate(() => { window.__said.length = 0; window.__overlap = 0; });
  const T = (p, id) => p.evaluate((i) => LE.voiceLines.textOf(i), id);
  const wait = (p, ms) => p.waitForTimeout(ms);
  const touch = (p) => p.mouse.click(2, 2);   // a real pointer press on bare ground: what a child's finger does (the clicks done by script below are not touches)

  // ---- the map
  {
    const p = await open();
    await p.evaluate(() => document.querySelector('[data-place=home]').click()); await wait(p, 100);
    await p.evaluate(() => welcome()); await wait(p, 100);   // back on the map screen: its own entry sentence, then the quiet time starts
    await reset(p);
    // the village map is a choosing screen: calm, it never reminds (check-calm-voice waits 31 s on it and on the other choosing screens)
    await wait(p, IDLE * 3);
    chk('A0 the map is calm: 3 quiet periods and nothing is said again', (await said(p)).length === 0, await said(p));
    // the rule of the reminder itself is checked on a screen that has one: the same screen armed the ordinary way
    await p.evaluate(() => LE.coach.arm(() => spoken)); await reset(p);
    await wait(p, IDLE * 2 + 300);
    const welcome = await T(p, 'common.welcome');
    chk('A1 on the map, 2 quiet periods give exactly 2 reminders, the map sentence', JSON.stringify(await said(p)) === JSON.stringify([welcome, welcome]), await said(p));
    await wait(p, IDLE * 3);
    chk('A2 after 2 reminders it stays quiet', (await said(p)).length === 2, await said(p));
    await reset(p);
    await p.mouse.click(5, 5); await wait(p, IDLE - 150);
    chk('A3 a touch starts the quiet time again: nothing before it ends', (await said(p)).length === 0, await said(p));
    await wait(p, 400);
    chk('A4 ...and then the reminder comes (the count started again)', (await said(p)).length >= 1, await said(p));
    await p.context().close();
  }

  // ---- a level: the reminder follows what the child still has to do
  {
    const p = await open();
    await p.evaluate(() => play('math.count.fruit.L1')); await wait(p, 150);
    await touch(p); await reset(p);
    await wait(p, IDLE + 250);
    chk('B1 in a level, with the box not used yet, the reminder is "pick a picture, put it in the space above"', JSON.stringify(await said(p)) === JSON.stringify([await T(p, 'ui.round.tray')]), await said(p));
    await p.evaluate(() => { const v = round.view(); v.tray.filter((t) => /apple/.test(t.id)).slice(0, 3).forEach((t) => document.querySelector('[data-item="' + t.id + '"]').click()); });
    await touch(p); await reset(p);
    await wait(p, IDLE + 250);
    chk('B2 when the places are filled the reminder is the "done" sentence of the level, in colour and shape (green tick)', JSON.stringify(await said(p)) === JSON.stringify([await T(p, 'math.count.fruit.L1.complete')]) && JSON.stringify(await said(p)) === JSON.stringify(['選好了嗎？按綠色的勾勾。']), await said(p));
    await p.evaluate(() => document.querySelector('#done').click()); await wait(p, 2300);
    await touch(p); await reset(p);
    await wait(p, IDLE + 250);
    chk('B3 after a win the reminder says which button to press', JSON.stringify(await said(p)) === JSON.stringify([await T(p, 'ui.win.next')]), await said(p));
    chk('B3b ...in colour and shape (the next-level button is the green arrow), not by the word on the button', JSON.stringify(await said(p)) === JSON.stringify(['好棒！碰綠色箭頭，玩下一關吧。']), await said(p));
    await p.evaluate(() => play('math.count.fruit.L1')); await wait(p, 150);
    await p.evaluate(() => fail()); await wait(p, 200);
    await touch(p); await reset(p);
    await wait(p, IDLE + 250);
    chk('B3c on the "try again" page the reminder is the colour-and-shape sentence (yellow turning arrow)', JSON.stringify(await said(p)) === JSON.stringify(['再試一次，碰黃色轉圈圈的箭頭吧。']), await said(p));
    await p.context().close();
  }

  // ---- a picture in the hand: the reminder says where to put it
  {
    const p = await open();
    const multi = await p.evaluate(() => {
      for (const id of LE.levels.ids().filter((x) => /L1$/.test(x))) {
        const l = LE.levels.get(id), r = LE.round.createRound(l, { seed: 1 });
        const it = r.view().tray.find((t) => r.targetsFor(t.id).length > 1);
        if (it) return { id, item: it.id };
      }
      return null;
    });
    await p.evaluate((m) => play(m.id), multi); await wait(p, 150);
    await p.evaluate((m) => document.querySelector('[data-item="' + m.item + '"]').click(), multi);
    await touch(p); await reset(p);
    await wait(p, IDLE + 250);
    chk('B4 with a picture in the hand the reminder is "tap a place to put it down"', JSON.stringify(await said(p)) === JSON.stringify([await T(p, 'ui.round.held')]), await said(p));
    await p.context().close();
  }

  // ---- a new screen cancels the old wait and never leaves the old sentence behind
  {
    const p = await open();
    await p.evaluate(() => LE.coach.arm(() => spoken));   // (an ordinary wait is running when the new screen comes)
    await wait(p, IDLE - 150);
    await p.evaluate(() => start('math')); await wait(p, 100);   // the level list: its own sentence is said at once
    await reset(p);
    await wait(p, IDLE + 250);
    chk('C1 on a new screen (a choosing one: calm) the old wait is gone and the old sentence is not said', (await said(p)).length === 0, await said(p));
    await p.context().close();
  }

  // ---- it never talks over speech: a long sentence (talk time longer than the quiet time) is waited for, and the quiet time starts when it ENDS
  {
    const p = await open({ talk: 1000 });
    await p.evaluate(() => LE.coach.setIdleMs(700));
    await p.evaluate(() => { welcome(); LE.coach.arm(() => spoken); });   // (the map is calm: armed the ordinary way for this check of the timing)
    await wait(p, 4200);
    const raw = await p.evaluate(() => window.__said.slice());
    const starts = raw.filter((x) => x[1] === '碰一碰地圖上的居民，開始探險吧！').map((x) => x[0]);
    chk('D1 the entry sentence and the reminders are never started while the previous one is still being said (starts are at least one speaking time apart)', starts.length >= 2 && starts.every((t, i) => i === 0 || t - starts[i - 1] >= 950), starts);
    chk('D2 the quiet time starts when the speech ENDS: the first reminder comes at least 1.5 s after the entry sentence started (1 s talk + 0.7 s quiet)', starts.length >= 2 && starts[1] - starts[0] >= 1550, starts);
    chk('D3 and there are never more than 2 reminders', starts.length <= 3, starts);
    await p.context().close();
  }

  chk('no page errors or console errors', errs.length === 0, errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
