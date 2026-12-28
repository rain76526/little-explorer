'use strict';
// Browser check: a child who cannot read is told by voice what to do next, at the moments the screen only used to show words
// (map first tap, level list, tray, held picture, locked "done", win/fail buttons, home, mini-game level list).
// The voice is faked: every utterance the page asks for is recorded, in order, so the check can say WHAT was spoken and in which order.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-voice-p1.js <port>   (a static server on the repo folder must run)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?scene=off';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => {
      window.__said = [];
      const fake = { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } };
      Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    if (opts.seed) await p.addInitScript((s) => { if (!localStorage.getItem('explorer-v4')) localStorage.setItem('explorer-v4', s); }, JSON.stringify(opts.seed));
    await p.goto(base);
    await p.waitForTimeout(200);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const reset = (p) => p.evaluate(() => { window.__said.length = 0; });
  const T = (p, id) => p.evaluate((i) => LE.voiceLines.textOf(i), id);
  const tail = async (p, n) => (await said(p)).slice(-n);
  const wait = (p, ms) => p.waitForTimeout(ms);

  // ---- A. the map: the first tap says the name AND that one more tap goes in
  {
    const p = await open();
    await reset(p);
    await p.click('[data-place=math]');
    await wait(p, 150);
    const nm = await T(p, 'place.math'), go = await T(p, 'ui.map.go');
    chk('A1 a tap on a place says "我們去" and then its name', go !== null && JSON.stringify(await said(p)) === JSON.stringify([go, nm]), { said: await said(p), go });
    await wait(p, 4500);
    chk('A2 after the walk (and a short cheer) the place opens by itself', (await p.textContent('#title')) === '兔子的水果商店');
    // ---- B. the level list: it says what to do; a locked level answers a tap with a voice
    chk('B1 the level list says "tap a number to play" when it opens', (await tail(p, 1))[0] === await T(p, 'ui.area.pick') && (await T(p, 'ui.area.pick')) !== null, await said(p));
    await reset(p);
    await p.click('#speak');
    chk('B2 the listen button says the same sentence again', (await said(p)).join() === (await T(p, 'ui.area.pick')), await said(p));
    await reset(p);
    const box = await p.evaluate(() => { const n = document.querySelectorAll('.node.off')[0]; n.scrollIntoView({ block: 'center' }); const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.mouse.click(box.x, box.y);
    await wait(p, 150);
    chk('B3 tapping a locked level says it is not open yet, and does not start it', (await said(p)).join() === (await T(p, 'ui.area.locked')) && (await p.textContent('#title')) === '兔子的水果商店', await said(p));
    await p.context().close();
  }

  // ---- C. inside a level
  {
    const p = await open();
    await p.evaluate(() => play('math.count.fruit.L1'));
    await wait(p, 200);
    const s = await said(p);
    chk('C1 a level says its task, then what to do with the pictures in the box', s.length === 2 && s[1] === await T(p, 'ui.round.tray') && s[1] !== null, s);
    await reset(p);
    await p.mouse.click(...(await p.evaluate(() => { const d = document.querySelector('#done'); d.scrollIntoView({ block: 'center' }); const r = d.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })));
    await wait(p, 150);
    chk('C2 tapping "done" before it can be pressed says what is missing', (await said(p)).join() === (await T(p, 'ui.round.need-more')) && (await T(p, 'ui.round.need-more')) !== null, await said(p));
    // a level where one picture can go to several places
    const multi = await p.evaluate(() => {
      for (const id of LE.levels.ids().filter((x) => /L1$/.test(x))) {   // level 1 of every task is always open
        const l = LE.levels.get(id), r = LE.round.createRound(l, { seed: 1 });
        const it = r.view().tray.find((t) => r.targetsFor(t.id).length > 1);
        if (it) return { id, item: it.id };
      }
      return null;
    });
    chk('C3 there is a level where one picture can go to several places (test setup)', !!multi, multi);
    if (multi) {
      await p.evaluate((m) => play(m.id), multi);
      await wait(p, 150);
      await reset(p);
      await p.evaluate((m) => document.querySelector('[data-item="' + m.item + '"]').click(), multi);
      await wait(p, 150);
      const tl = await said(p);
      chk('C4 picking up such a picture says to tap a place to put it down', tl.length >= 1 && tl[tl.length - 1] === await T(p, 'ui.round.held') && tl[tl.length - 1] !== null, tl);
    }
    // win: three apples, then done; the praise is followed by what to press next
    await p.evaluate(() => play('math.count.fruit.L1'));
    await wait(p, 150);
    await p.evaluate(() => { const v = round.view(); v.tray.filter((t) => /apple/.test(t.id)).slice(0, 3).forEach((t) => document.querySelector('[data-item="' + t.id + '"]').click()); });
    await reset(p);
    await p.evaluate(() => document.querySelector('#done').click());
    await wait(p, 2300);
    const w = await said(p);
    chk('C5 after a win the voice ends with what to press next (next level)', w.length >= 2 && w[w.length - 1] === await T(p, 'ui.win.next') && w[w.length - 1] !== null, w);
    chk('C6 the praise is not cut: it comes before the next-step line in one go (no second speak call in between)', w.length >= 2 && w.indexOf(await T(p, 'ui.win.next')) === w.length - 1, w);
    // fail
    await p.evaluate(() => play('math.count.fruit.L1'));
    await wait(p, 150);
    await reset(p);
    await p.evaluate(() => fail());
    await wait(p, 150);
    const f = await said(p);
    chk('C7 the "try again" page says what to press', f.length === 2 && f[0] === await T(p, 'common.fail') && f[1] === await T(p, 'ui.fail.again') && f[1] !== null, f);
    // the last level of a task has no next level: the voice says to play it again instead
    await p.evaluate(() => { const L = (n) => 'math.count.fruit.L' + n; state.levels = { [L(1)]: { bestStars: 1 }, [L(2)]: { bestStars: 1 }, [L(3)]: { bestStars: 1 } }; play(L(4)); });
    await wait(p, 150);
    await p.evaluate(() => { const v = round.view(); v.tray.filter((t) => /apple/.test(t.id)).slice(0, 3).concat(v.tray.filter((t) => /banana/.test(t.id)).slice(0, 2)).forEach((t) => document.querySelector('[data-item="' + t.id + '"]').click()); });
    await reset(p);
    await p.evaluate(() => document.querySelector('#done').click());
    await wait(p, 2300);
    const w4 = await said(p);
    chk('C8 after winning the last level of a task the voice ends with "play again", not "next level"', w4.length >= 2 && w4[w4.length - 1] === await T(p, 'ui.win.again') && w4[w4.length - 1] !== null, w4);
    await p.context().close();
  }

  // ---- D. my home
  {
    const p = await open();
    await reset(p);
    await p.evaluate(() => document.querySelector('[data-place=home]').click());
    await wait(p, 250);
    chk('D1 the home says what to do (tap a piece of furniture), not what it is', (await tail(p, 1))[0] === '點一個家具，放進房間。', await said(p));
    await reset(p);
    await p.evaluate(() => { const b = [...document.querySelectorAll('[data-furniture]')].find((x) => LE.home.get(x.dataset.furniture).price > 0); b.click(); });
    await wait(p, 200);
    chk('D2 with too few coins the voice says to go and earn some (no number)', (await said(p)).join() === (await T(p, 'ui.home.earn')) && (await T(p, 'ui.home.earn')) !== null && !/[0-9０-９]/.test(await T(p, 'ui.home.earn')), await said(p));
    await p.context().close();
  }

  // ---- E. mini-game: the level list says "pick a level", not the goal of the game; a locked level answers
  {
    const p = await open();
    await p.evaluate(() => { LE.minigame.zone.show({ view: 'zone' }, 'none'); });
    await wait(p, 150);
    await reset(p);
    await p.evaluate(() => { LE.minigame.zone.show({ view: 'game', game: 'watersort' }, 'none'); });
    await wait(p, 200);
    chk('E1 the water-sort level list says "pick a level to play", not the goal of the game', (await said(p)).join() === (await T(p, 'ui.ws.pick')) && (await T(p, 'ui.ws.pick')) !== null, await said(p));
    await reset(p);
    await p.evaluate(() => document.querySelector('.levelcard[data-state=locked]').click());
    await wait(p, 150);
    chk('E2 a locked water-sort level says it is not open yet', (await said(p)).join() === (await T(p, 'ui.ws.locked')) && (await T(p, 'ui.ws.locked')) !== null, await said(p));
    await p.context().close();
  }

  chk('no page errors or console errors', errs.length === 0, errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
