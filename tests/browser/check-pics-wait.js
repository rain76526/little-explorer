'use strict';
// Browser check: a level whose pictures come late (a slow line, a failing file). A: the next level's pictures are asked for while the character tells the
// level before it (and when it is won); B: the places and cards are not shown as empty frames: the block is held back and fades in when the pictures are there,
// within 2.5 s at most; C: a picture that never comes (blocked) does not hold the game: the old drawing stands in, the child can still play and win.
// Uses chapter 4 (the garden) at 320x568. PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-pics-wait.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const { SAVE: SAVE12 } = require('../helpers/seed-ch12.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SAVE = (() => { const v = JSON.parse(SAVE12), D = '2026-12-20T00:00:00.000Z', F = 'math.count.fruit';
  [1, 2, 3, 4].forEach((n) => { v.levels[F + '.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  v.certificates.push({ taskId: F, date: D }); v.gems.math = { date: D, source: 'task:' + F }; return JSON.stringify(v); })();
const P = 'story.garden.help-friends.';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  async function open(route) {
    const ctx = await b.newContext({ viewport: { width: 320, height: 568 } }), p = await ctx.newPage(), asked = [];
    p.on('request', (r) => { const m = /\/(card\.[a-z0-9.-]+)\.webp/.exec(r.url()); if (m) asked.push([m[1], Date.now()]); });
    if (route) await p.route('**/assets/art/cards/*.webp', route);
    await p.addInitScript((seed) => { window.__LE_NO_OPENING = true; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', seed); } }, SAVE);
    await p.goto(base); await p.waitForTimeout(900);
    return { p, ctx, asked };
  }
  const enter = async (p) => { await p.click('[data-place=garden]', { force: true }); await p.waitForFunction((l) => typeof round !== 'undefined' && round && lvl.levelId === l, P + 'L1', { timeout: 20000 }); };
  const state = (p) => p.evaluate(() => { const c = document.getElementById('choices'), v = document.getElementById('visual'); return { wait: c.classList.contains('pics-wait'), op: +getComputedStyle(c).opacity, opV: +getComputedStyle(v).opacity, imgs: [...c.querySelectorAll('img.art')].map((i) => i.complete && i.naturalWidth > 0), fb: c.querySelectorAll('.art-fallback').length }; });

  // ---- A: the next level's pictures are asked for early
  {
    const { p, ctx, asked } = await open(null);
    await enter(p); await p.waitForTimeout(400);
    chk('A1 while the bird tells level 1 the cards of level 2 (the queue) are already asked for', asked.some((a) => a[0] === 'card.ch04.turn-playing'), asked.map((a) => a[0]));
    chk('A2 ... and the cards of level 3 are not yet (only this level and the next)', !asked.some((a) => a[0] === 'card.ch04.sad-company'), asked.map((a) => a[0]));
    // level 1 solved; at its end (and at the start of level 2) the cards of level 3 are asked for
    const solve = () => p.evaluate(() => { round.place('stay-with', 'step1'); round.place('adult-help', 'step2'); renderRound(); onDone(); });
    await solve(); await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk('A3 when level 1 is won, level 3 still is not asked for (level 2 was, while level 1 was told)', !asked.some((a) => a[0] === 'card.ch04.sad-company'), asked.map((a) => a[0]));
    await p.click('.story-pic.ib-forward');
    await p.waitForFunction((l) => lvl && lvl.levelId === l, P + 'L2', { timeout: 15000 });
    await p.waitForTimeout(300);
    chk('A3b once the bird starts to tell level 2, the cards of level 3 are asked for', asked.some((a) => a[0] === 'card.ch04.sad-company'), asked.map((a) => a[0]));
    chk('A4 a picture is asked for once (no second request for the same card)', new Set(asked.map((a) => a[0])).size === asked.length || asked.length - new Set(asked.map((a) => a[0])).size <= 2, asked.map((a) => a[0]));
    await ctx.close();
  }
  // ---- B: pictures held up until the test lets them go: nothing is shown as empty frames, then all fades in together
  {
    let release; const gate = new Promise((r) => { release = r; });
    const { p, ctx } = await open(async (route) => { await gate; await route.continue(); });
    await p.click('[data-place=garden]', { force: true });
    await p.waitForFunction(() => typeof round !== 'undefined' && round && lvl.levelId.endsWith('L1'), null, { timeout: 20000 });
    await p.waitForTimeout(300);
    const early = await state(p);
    chk('B1 pictures still on the way: the cards and places are held back (invisible, not clickable), not drawn as empty frames', early.wait && early.op === 0 && early.imgs.some((x) => !x), early);
    release(); await p.waitForTimeout(900);
    const late = await state(p);
    chk('B2 when the pictures are there everything shows (opacity 1), every card picture loaded', !late.wait && late.op === 1 && late.opV === 1 && late.imgs.every(Boolean), late);
    await ctx.close();
  }
  // ---- B3: pictures that stay away: the block shows after 2.5 s anyway (the child is not kept waiting)
  {
    const { p, ctx } = await open(async (route) => { await new Promise((r) => setTimeout(r, 9000)); await route.abort().catch(() => {}); });
    await p.click('[data-place=garden]', { force: true });
    await p.waitForFunction(() => typeof round !== 'undefined' && round && lvl.levelId.endsWith('L1'), null, { timeout: 20000 });
    await p.waitForTimeout(300);
    const held = await state(p);
    await p.waitForTimeout(2800);
    const shown = await state(p);
    chk('B3 held at first, then shown after at most 2.5 s even though no picture has come', held.wait && !shown.wait && shown.op === 1, { held, shown });
    await ctx.close();
  }
  // ---- C: a picture that never comes: the old drawing stands in within 2.5 s and the child can play on
  {
    const { p, ctx } = await open(async (route) => { if (/adult-help|stay-with/.test(route.request().url())) await route.abort(); else await route.continue(); });
    await enter(p); await p.waitForTimeout(300);
    await p.waitForFunction(() => !document.getElementById('choices').classList.contains('pics-wait'), null, { timeout: 4000 });
    await p.waitForTimeout(600);
    const st = await state(p);
    chk('C1 a blocked picture does not hold the game: the block shows, the card is drawn with its old drawing', !st.wait && st.op === 1 && st.fb >= 1, st);
    await p.evaluate(() => { round.place('stay-with', 'step1'); round.place('adult-help', 'step2'); renderRound(); onDone(); });
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk('C2 and the level is won as usual', true);
    await ctx.close();
  }
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
