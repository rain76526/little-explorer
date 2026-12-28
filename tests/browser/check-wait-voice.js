// Browser check: a change of screen waits for the sentence being said. Tapping a place says "我們去…名稱"; the place (its scene) opens only
// after that has ended (never cutting it), at the latest MAX seconds after she arrived when the device never says "ended"; a second tap
// opens at once; the way back from a scene waits for the sentence being said (3 s at most), a second tap leaves at once.
// The fake speech takes SPEECH_MS to end (or never ends), and counts the utterances that were cut off (cancel while still in flight).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wait-voice.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const sel = (id) => id === 'games' ? '[data-games-place]' : '[data-place=' + id + ']';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(speechMs, opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript((ms) => {
      window.__cut = 0; window.__said = []; window.__log = []; let live = null;
      const fake = {
        cancel() { if (live && !live.ended) { window.__cut += 1; window.__log.push('cut:' + live.text); } if (live) clearTimeout(live.t); live = null; },
        speak(u) { window.__said.push(u.text); const me = { text: u.text, ended: false }; live = me; if (ms >= 0) me.t = setTimeout(() => { me.ended = true; if (live === me) live = null; u.onend && u.onend(); }, ms); }
      };
      Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    }, speechMs);
    await require('../helpers/seed-all.js').install(p);   // a child who finished chapters 1 and 2: every place opens as it did before the main story
    await p.goto(base);
    return p;
  }
  const title = (p) => p.textContent('#title');
  const inScene = (p) => p.evaluate(() => document.body.classList.contains('in-scene'));
  const WELCOME = '歡迎來到星光島';

  // the walk takes a few seconds; the speech takes 4 s, so it is still being said when she arrives at the nearest places
  for (const id of ['math', 'logic', 'story', 'home', 'games']) {
    const p = await open(4500);
    await p.waitForTimeout(4800);   // what the welcome screen was saying has ended
    await p.evaluate(() => { window.__cut = 0; window.__log = []; });
    const t0 = Date.now(); await p.click(sel(id));
    await p.waitForFunction((w) => document.getElementById('title').textContent !== w, WELCOME, { timeout: 15000 });
    const dt = Date.now() - t0, cut = await p.evaluate(() => window.__cut), log = await p.evaluate(() => window.__log);
    chk(id + ': the place opens only after "我們去…" was said (no sentence cut off at the change of screen), opened after ' + dt + ' ms', cut === 0 && dt >= 4400, { cut, log, dt });
    await p.context().close();
  }

  // a device that never sends "ended": the place still opens (not stuck); at the latest ~6 s after she arrived
  { const p = await open(-1);
    const t0 = Date.now(); await p.click(sel('math'));
    await p.waitForFunction((w) => document.getElementById('title').textContent !== w, WELCOME, { timeout: 20000 });
    const dt = Date.now() - t0;
    chk('no "ended" event ever: the place opens anyway (the wait has an upper limit), after ' + dt + ' ms', dt < 14000, dt);
    await p.context().close(); }

  // a second tap on the same place while it waits opens it at once
  { const p = await open(-1);
    await p.click(sel('math'));
    await p.waitForTimeout(6500);   // she has arrived (the walk is done) and it waits for the voice
    const stillWelcome = (await title(p)) === WELCOME;
    const t0 = Date.now(); await p.click(sel('math'), { force: true });
    await p.waitForFunction((w) => document.getElementById('title').textContent !== w, WELCOME, { timeout: 5000 });
    chk('a second tap while it waits opens the place at once (' + (Date.now() - t0) + ' ms)', Date.now() - t0 < 1500 || !stillWelcome, { stillWelcome });
    await p.context().close(); }

  // nothing is said (no speech in the browser): the place opens as before (no waiting)
  { const ctx = await b.newContext({ viewport: { width: 375, height: 667 } }); const p = await ctx.newPage();
    await p.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); });
    await require('../helpers/seed-all.js').install(p);   // a child who finished chapters 1 and 2: every place opens as it did before the main story
    await p.goto(base);
    const t0 = Date.now(); await p.click(sel('logic'));
    await p.waitForFunction((w) => document.getElementById('title').textContent !== w, WELCOME, { timeout: 15000 });
    chk('no speech at all: the place opens right after the walk (' + (Date.now() - t0) + ' ms)', Date.now() - t0 < 6500);
    await ctx.close(); }

  // the way back from a scene waits for the sentence being said (3 s at most); a second tap leaves at once
  { const p = await open(2500);
    await p.click(sel('math'));
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 20000 });
    await p.waitForTimeout(300);   // the greeting is being said now
    const cut0 = await p.evaluate(() => window.__cut);
    const t0 = Date.now(); await p.click('#scene-top .ib-map');
    await p.waitForTimeout(150);
    const early = await inScene(p);
    await p.waitForFunction(() => !document.body.classList.contains('in-scene'), null, { timeout: 6000 });
    const dt = Date.now() - t0, cut1 = await p.evaluate(() => window.__cut);
    chk('the way back waits for the sentence being said: still in the scene right after the tap, left after ~2 s, no new cut (' + dt + ' ms)', early === true && dt > 1000 && dt <= 3500 && cut1 === cut0, { early, dt, cut0, cut1 });
    await p.context().close(); }
  { const p = await open(-1);
    await p.click(sel('math'));
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 20000 });
    await p.waitForTimeout(300);
    await p.click('#scene-top .ib-map'); await p.waitForTimeout(400);
    const stay = await inScene(p);
    const t0 = Date.now(); await p.click('#scene-top .ib-map');
    await p.waitForFunction(() => !document.body.classList.contains('in-scene'), null, { timeout: 3000 });
    chk('a voice that never ends: the way back still works (second tap leaves at once, ' + (Date.now() - t0) + ' ms)', stay === true && Date.now() - t0 < 800, { stay });
    await p.context().close(); }
  { const p = await open(-1);
    await p.click(sel('math'));
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 20000 });
    await p.waitForTimeout(300);
    const t0 = Date.now(); await p.click('#scene-top .ib-map');
    await p.waitForFunction(() => !document.body.classList.contains('in-scene'), null, { timeout: 6000 });
    const dt = Date.now() - t0;
    chk('a voice that never ends: one tap leaves by itself after the limit (' + dt + ' ms)', dt >= 2500 && dt < 4500, dt);
    await p.context().close(); }

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
