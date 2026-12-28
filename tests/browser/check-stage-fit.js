// Browser check: the middle of a place's scene (the pictures to pick, the basket, the target) fits the window without scrolling, in four
// window sizes and at every step of a round (start, one fruit placed, basket full, a wrong answer); touch targets stay >= 48 px; the
// size settles (it only shrinks inside a round, and stops changing).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-stage-fit.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?story=off';
const OUT = process.env.SHOTS || '', TAG = process.env.TAG || 'after';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[1280, 632], [1024, 768], [375, 667], [667, 375]];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, place, level) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await p.goto(base); await p.waitForTimeout(900);
    await p.click('[data-place=' + place + ']'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await p.click('.node[data-level="' + level + '"]'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
    await p.waitForTimeout(500);
    // the history of the size
    await p.evaluate(() => { window.__fit = []; const s = document.getElementById('scene-stage'); const rec = () => window.__fit.push(+(s.style.getPropertyValue('--fit') || 1)); rec(); new MutationObserver(rec).observe(s, { attributes: true, attributeFilter: ['style'] }); });
    return p;
  }
  const measure = (p) => p.evaluate(() => {
    const s = document.getElementById('scene-stage'), sr = s.getBoundingClientRect(), d = document.querySelector('.scene-dialog').getBoundingClientRect();
    const q = (sel) => [...document.querySelectorAll(sel)];
    const inside = (r) => r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1 && r.left >= -1 && r.right <= innerWidth + 1;
    const tap = q('.opt .item, #visual .slot button, #visual .seq button').map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0);
    const goal = document.querySelector('#visual .goal'), done = document.getElementById('done'), dn = done && done.getBoundingClientRect();
    const bottomMost = Math.max(...q('#visual *, #choices *').map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.bottom));
    return { scrolls: s.scrollHeight > s.clientHeight + 1, sh: s.scrollHeight, ch: s.clientHeight, fit: +(s.style.getPropertyValue('--fit') || 1), allInside: tap.every(inside), n: tap.length, goalOk: !goal || inside(goal.getBoundingClientRect()), minTap: tap.length ? Math.min(...tap.map((r) => Math.min(r.width, r.height))) : 99, belowBox: bottomMost <= d.top + 2, done: dn && dn.right > 0 && dn.left < innerWidth && dn.top >= 0 && dn.bottom <= d.top + 2,   // on the screen and above the dialogue box, as before the fit
 doneMin: dn ? Math.min(dn.width, dn.height) : 99 };
  });
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: OUT + '/' + n + '.png' }); };
  const place = async (p, ids) => { for (const id of ids) await p.click('#choices [data-item="' + id + '"]'); await p.waitForTimeout(400); };

  for (const [w, h] of SIZES) {
    const T = w + 'x' + h + ' ';
    const p = await open(w, h, 'math', 'math.count.fruit.L1');
    const states = [];
    states.push(['start', await measure(p)]); await shot(p, 'fruit-' + w + 'x' + h + '-1start-' + TAG);
    await place(p, ['apple-1']); states.push(['one placed', await measure(p)]); await shot(p, 'fruit-' + w + 'x' + h + '-2one-' + TAG);
    await place(p, ['apple-2', 'banana-1']); states.push(['three placed', await measure(p)]);   // (the basket has three places: two apples and a banana is a wrong answer)
    await p.click('#done', { force: true }); await p.waitForTimeout(1700);
    states.push(['after a wrong answer', await measure(p)]); await shot(p, 'fruit-' + w + 'x' + h + '-3wrong-' + TAG);
    for (const [name, m] of states) {
      chk(T + 'F1 [' + name + '] the middle does not scroll; target, basket and every fruit are inside it, above the box', !m.scrolls && m.allInside && m.goalOk && m.belowBox, m);
      chk(T + 'F2 [' + name + '] touch targets >= 48 px (the smallest ' + Math.round(m.minTap) + ') and the done button is on the screen', m.minTap >= 47.5 && m.done && m.doneMin >= 47.5, m);
    }
    // the size only shrinks inside the round and then stops changing
    const hist = await p.evaluate(() => window.__fit.slice());
    chk(T + 'F3 inside a round the size never grows (' + hist.map((x) => +x.toFixed(2)).join(' ') + ')', hist.every((x, i) => i === 0 || x <= hist[i - 1] + 1e-9), hist);
    const n0 = await p.evaluate(() => window.__fit.length); await p.waitForTimeout(900);
    chk(T + 'F4 it has settled: no change in the next 0.9 s', (await p.evaluate(() => window.__fit.length)) === n0);
    await p.context().close();
  }

  // a new level starts at full size again; a window too short for everything keeps the touch size (the middle scrolls then)
  {
    const p = await open(667, 375, 'math', 'math.count.fruit.L1');
    await place(p, ['apple-1']);
    const small = (await measure(p)).fit;
    await p.evaluate(() => { state.levels['math.count.fruit.L1'] = { bestStars: 1, coinsEarned: 0 }; play('math.count.fruit.L2'); }); await p.waitForTimeout(900);
    const hist = await p.evaluate(() => window.__fit.slice());
    chk('F5 a new level in the same scene starts at full size again (the size was ' + small.toFixed(2) + ', the history ' + hist.map((x) => +x.toFixed(2)).join(' ') + ')', small <= 1 && (small === 1 || hist.slice(hist.lastIndexOf(small) + 1).some((x) => x === 1)), hist);   // (the fruit level now fits at full size; the check keeps its meaning for a level that does shrink)
    await p.context().close();
    const q = await open(640, 300, 'math', 'math.count.fruit.L1');
    await place(q, ['apple-1']);
    const m = await measure(q);
    chk('F6 a window that is too short: the touch size stays >= 48 px (the middle scrolls instead) (' + Math.round(m.minTap) + ' px, size ' + m.fit.toFixed(2) + ')', m.minTap >= 47.5, m);
    await q.context().close();
  }

  // the forest and the story house: one level each, at the start and after one tap
  for (const [place, level, tag] of [['logic', 'logic.pattern.abab.L1', 'forest'], ['story', 'story.sequence.wash-hands.L1', 'house']]) {
    for (const [w, h] of SIZES) {
      const T = w + 'x' + h + ' ' + tag + ' ';
      const p = await open(w, h, place, level);
      const a = await measure(p); await shot(p, tag + '-' + w + 'x' + h + '-1start-' + TAG);
      await p.evaluate(() => { const e = document.querySelector('#choices .opt .item'); e && e.click(); }); await p.waitForTimeout(600);
      const c = await measure(p); await shot(p, tag + '-' + w + 'x' + h + '-2tap-' + TAG);
      for (const [name, m] of [['start', a], ['one tap', c]]) chk(T + 'G1 [' + name + '] no scrolling, everything inside, touch >= 48', !m.scrolls && m.allInside && m.goalOk && m.belowBox && m.minTap >= 47.5, m);
      await p.context().close();
    }
  }

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
