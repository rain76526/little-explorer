'use strict';
// "Play again" (the same level told again in one visit): the cards are there at once (touchable within 1 s, however long the character's sentence is) and the character says only the
// last sentence of what to do - chapter 1 says its request (different every time: how many this time). A level that is heard or watched first (level.replay.auto) is not hurried:
// one sentence, then the level (its call or lights are played as before). The first time in (from the map or the list) is told in full as before.
// The voice is slowed to 1.2 s a sentence (like a real one) so that a level that waits for the words shows it.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-again-fast.js <port>      CHAPTERS=ch01,ch02  SIZE=1706x756
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const stories = require('../../src/content/stories.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const [W, H] = (process.env.SIZE || '1706x756').split('x').map(Number);
const CHAPTERS = (process.env.CHAPTERS || 'ch01,ch02,ch03,ch04,ch05').split(',');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const c of CHAPTERS) {
    const e = stories.mainline().filter((m) => m.chapterId === c)[0], S = stories.chapter(c).stories;
    const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.setDefaultTimeout(40000);
    const errs = []; p.on('pageerror', (er) => errs.push(er.message));
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; window.__said = []; window.__ms = 40; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push([performance.now(), u.text]); setTimeout(() => u.onend && u.onend(), window.__ms); } } }); if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, seed.before(c));
    await p.goto(base); await p.waitForTimeout(800);
    await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), e.placeId);
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && document.querySelector('#choices [data-item],#visual [data-slot]'), null, { timeout: 40000 });
    await p.waitForTimeout(500);
    for (let n = 1; n <= 4; n++) {
      const s = S[n - 1], T = c + ' L' + n + ': ';
      await p.evaluate(([prev]) => { if (prev) state.levels[prev] = { bestStars: 3, coinsEarned: 1 }; window.__ms = 40; }, [n > 1 ? S[n - 2].levelId : null]);
      // the first time: told in full
      await p.evaluate((id) => { LE.storyUi.tell(id); }, s.id);
      const okFirst = await p.waitForFunction((id) => lvl && lvl.levelId === id && document.querySelector('#choices [data-item]') && !document.getElementById('choices').inert, s.levelId, { timeout: 40000 }).then(() => true, () => false);
      chk(T + 'the first time opens', okFirst);
      await p.waitForTimeout(600);
      // again, with a slow voice
      const r = await p.evaluate(async ([id, levelId]) => {
        window.__ms = 1200; window.__said.length = 0;
        const t0 = performance.now(), listens = !!(LE.levels.get(levelId).replay && LE.levels.get(levelId).replay.auto);
        LE.storyUi.tell(id);
        let dt = -1;
        for (let k = 0; k < 400; k++) { await new Promise((x) => setTimeout(x, 25)); const ch = document.getElementById('choices'); if (document.querySelector('#choices [data-item]') && ch && !ch.inert && lvl.levelId === levelId) { dt = Math.round(performance.now() - t0); break; } }
        await new Promise((x) => setTimeout(x, 300));
        const said = window.__said.map((a) => a[1]);
        window.__ms = 40;
        return { dt, said, listens };
      }, [s.id, s.levelId]);
      if (r.listens) chk(T + 'a level that is heard or watched first says one sentence, then plays (the cards come after it)', r.said.length >= 1 && r.said.length <= 2, r);
      else chk(T + 'the cards can be touched within 1 s of "play again" (' + r.dt + ' ms)', r.dt >= 0 && r.dt <= 1000, r);
      chk(T + 'the character says one sentence' + (c === 'ch01' ? ' or two (the request of this time)' : ''), r.said.length >= 1 && r.said.length <= (c === 'ch01' ? 3 : 2), r.said);
      await p.waitForTimeout(500);
    }
    chk(c + ': no page errors', errs.length === 0, errs.slice(0, 2));
    await p.context().close();
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
