'use strict';
// Browser check: in the gem ceremony the little explorer faces the villager (the pictures of all six sets look to the right; she stands at the right edge and
// the villager at the left, so her picture is mirrored). Every set (the plain girl and boy, two princess and two prince outfits), three window sizes, in the
// first beat (she waits with the gem) and in the second (she cheers). The picture shown is the set's own (not another).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-hero-face.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };
const errs = [];
const SETS = [['girl', 'girl', null], ['boy', 'boy', null], ['girl', 'princess-a', 'princess-a'], ['girl', 'princess-b', 'princess-b'], ['boy', 'prince-a', 'prince-a'], ['boy', 'prince-b', 'prince-b']];
const SIZES = [[390, 664], [844, 390], [1280, 800], [2000, 1022]];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of SIZES) for (const [gender, set, worn] of SETS) {
    const T = w + 'x' + h + ' set ' + set + ': ';
    const v = JSON.parse(seed.SAVE);
    v.hero = { gender, outfits: worn ? [worn] : [], worn };
    v.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: null };   // the ceremony of chapter 6 is owed
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 900); } }, configurable: true }); });
    await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v9', JSON.stringify(Object.assign(JSON.parse(s), { schemaVersion: 9, song: null }))); } }, JSON.stringify(v));
    await p.goto(base); await p.waitForTimeout(1000);
    await p.evaluate(() => { window.__res = null; LE.gemsUi.runCeremony('ch06').then((r) => { window.__res = r; }); });
    const seen = {};
    for (let t = 0; t < 60 && !(await p.evaluate(() => window.__res)); t++) {
      const s = await p.evaluate(() => {
        const e = document.querySelector('#gem-ceremony'), hero = e && e.querySelector('.cer-hero'), vil = e && e.querySelector('.cer-villager'), im = hero && hero.querySelector('img');
        if (!im || !vil || hero.hidden) return null;
        const hq = hero.getBoundingClientRect(), vq = vil.getBoundingClientRect(), m = getComputedStyle(im).transform;
        return { beat: e.dataset.beat, flipped: /^matrix\(-/.test(m), hx: hq.left + hq.width / 2, vx: vq.left + vq.width / 2, shown: hq.width > 0 && getComputedStyle(hero).visibility !== 'hidden', src: im.getAttribute('src') };
      });
      if (s && s.shown && !seen[s.beat]) { seen[s.beat] = s; if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/hero-' + set + '-' + w + 'x' + h + '-' + s.beat + '.png' }); }
      await p.waitForTimeout(250);
    }
    const beats = Object.keys(seen);
    chk(T + 'the hero was seen in the ceremony', beats.length >= 1, beats);
    beats.forEach((k) => {
      const s = seen[k];
      chk(T + 'beat ' + k + ': she stands to the right of the villager and her picture is mirrored (she faces him)', s.hx > s.vx && s.flipped, s);
      chk(T + 'beat ' + k + ': the picture is the set\'s own (' + set + ')', set === 'girl' ? /hero\.(stand|cheer)\./.test(s.src) : s.src.indexOf('hero.' + set + '.') !== -1, s.src);
    });
    await ctx.close();
  }
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
