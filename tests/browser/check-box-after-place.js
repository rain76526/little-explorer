'use strict';
// After a card is put down in a story level (chapters 1 to 5, every level), the box of words goes back to what this level asks (the point sentence of the story), it
// does not stay on "再碰要放的位置。" (what is said while a card is in the hand). The words only change; they are not said again. When every card is placed the box says the
// last sentence (touch the green tick) as before.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-box-after-place.js <port>      CHAPTERS=ch02,ch03  SIZE=1706x756
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const stories = require('../../src/content/stories.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const [W, H] = (process.env.SIZE || '1706x756').split('x').map(Number);
const CHAPTERS = (process.env.CHAPTERS || 'ch01,ch02,ch03,ch04,ch05').split(',');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const HELD = '再碰要放的位置。';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const c of CHAPTERS) {
    const e = stories.mainline().filter((m) => m.chapterId === c)[0], L = stories.chapter(c).stories.map((s) => s.levelId);
    for (let n = 1; n <= 4; n++) {
      const T = c + ' L' + n + ': ';
      const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.setDefaultTimeout(30000);
      await p.addInitScript((s) => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 400); } } }); if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, seed.before(c));
      try {
        await p.goto(base); await p.waitForTimeout(800);
        await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), e.placeId);
        await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && document.querySelector('#choices [data-item],#visual [data-slot]'), null, { timeout: 30000 });
        await p.waitForTimeout(500);
        await p.evaluate(([id, prev]) => { if (prev) state.levels[prev] = { bestStars: 3, coinsEarned: 1 }; play(id); }, [L[n - 1], n > 1 ? L[n - 2] : null]);
        await p.waitForFunction((id) => lvl && lvl.levelId === id && document.querySelector('#choices [data-item]') && !document.getElementById('choices').inert, L[n - 1], { timeout: 30000 });
        await p.waitForTimeout(1500);
        const r = await p.evaluate(async () => {
          const txt = () => (document.querySelector('.dlg-text') || {}).textContent || '';
          const v = round.view(), it = v.tray[0];
          if (!it) return { skip: 'no card on the tray' };
          const slots = round.acceptingSlots(it.id);
          onItem(it.id); await new Promise((r) => setTimeout(r, 300));
          const held = txt();
          if (!slots || !slots.length) return { skip: 'no slot takes the card' };
          const sty = LE.storyUi.storyOf(lvl.levelId), tx = (ids) => [].concat(ids || []).map((i) => LE.voiceLines.textOf(i)).join('');
          const ok = [tx(LE.storyUi.pointOf(sty)), tx(LE.storyUi.instructionOf(sty).slice(-1)), tx(((LE.storyUi.finishLines(sty) || [{}])[0] || {}).ids)].filter(Boolean);
          const wasHeld = held === '再碰要放的位置。';
          if (wasHeld) onSlot(slots[0]);
          await new Promise((r) => setTimeout(r, 300));
          const after = txt(), all = round.view().tray.length === 0, point = ok;
          return { held, after, wasHeld, point, all };
        });
        if (r.skip) { chk(T + 'a card can be put down (' + r.skip + ')', false, r); }
        else {
          chk(T + 'after the card is down the box is not "' + HELD + '"', r.after !== HELD && r.after.length > 0, r);
          chk(T + 'the box shows what the level asks or the last sentence', r.point.some((t) => r.after === t || r.after.indexOf(t.slice(0, 6)) >= 0), r);
        }
      } catch (err) { chk(T + 'runs', false, String(err.message).slice(0, 160)); }
      await p.context().close();
    }
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
