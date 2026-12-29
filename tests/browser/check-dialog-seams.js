'use strict';
// Browser check: on a short window (a phone on its side) every sentence of the game, put into the real dialogue box of the wisdom-tree scene, lies between
// the two stitched seams of the box (17 px in from its top and its bottom; the box of a character is 1.5 px tolerant: the em box of a glyph is a little taller than its ink) and inside its sides - one line and several, with the buttons over the box
// (the corner of the first line is kept free) and without. Prints how many sentences are outside (the number must be 0).
// The scene is the one of finale level 3 (a saved child who has won levels 1 and 2); the sentences are the ones the voice list has at that time.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SIZES=568x320,667x375] node tests/browser/check-dialog-seams.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = (process.env.SIZES || '568x320,667x375,844x390').split(',').map((x) => x.split('x').map(Number));
const D = '2026-12-20T00:00:00.000Z';
const SAVE = (() => {
  const seed = JSON.parse(require('../helpers/seed-all.js').SAVE), tasks = require('../../src/domain/tasks.js');
  tasks.levelIdsOf('math.count.fruit').forEach((id) => { seed.levels[id] = { bestStars: 1, coinsEarned: 1 }; });
  seed.gems.math = seed.gems.math || { date: D, source: 'task:math.count.fruit' };
  tasks.levelIdsOf('story.cause-effect.grow-plant').forEach((id) => { seed.levels[id] = { bestStars: 3, coinsEarned: 1 }; });
  seed.certificates.push({ taskId: 'story.cause-effect.grow-plant', date: D });
  seed.gems.creative = { date: D, source: 'home' };
  seed.story.chapters.ch01 = { ceremonyDone: D, mainlineCeremonyDone: D };
  [1, 2, 3, 4].forEach((n) => { seed.levels['home.make-together.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  seed.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: D };
  [1, 2].forEach((n) => { seed.levels['cloudhouse.restore-star.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  return JSON.stringify(seed);
})();
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const errs = [];
  for (const [w, h] of SIZES) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((raw) => {
      window.__LE_NO_OPENING = true;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); }
    }, SAVE);
    await p.goto(base); await p.waitForTimeout(1200);
    const c = await p.evaluate(() => { const r = document.querySelector('[data-place=cloudhouse]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.click(c[0], c[1]);
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && lvl.levelId === 'cloudhouse.restore-star.L3' && !!document.querySelector('#choices [data-item]'), null, { timeout: 30000 });
    await p.waitForTimeout(9000);
    for (const mode of ['free', 'buttons over the corner']) {
      if (mode !== 'free') await p.evaluate(() => {   // something to touch under the place of the round buttons: they cannot go above the words, the first line leaves them their corner
        const ch = document.getElementById('choices'); ch.style.position = 'relative';
        const d = document.createElement('div'); d.className = 'opt'; d.id = 'seam-probe';
        d.style.cssText = 'position:absolute;left:' + Math.round(innerWidth * 0.3) + 'px;top:-' + innerHeight + 'px;width:' + Math.round(innerWidth * 0.7) + 'px;height:' + (innerHeight * 2) + 'px;opacity:.01;pointer-events:none';
        ch.appendChild(d);
      });
      const res = await p.evaluate(async () => {
        const ids = Object.keys(LE.voiceLines.LINES).filter((id) => !/^(furniture|ui\.home)\./.test(id));
        const bad = [], lines = {};
        for (const id of ids) {
          LE.scene.showAfter([id]);
          const t = document.querySelector('.dlg-text'), box = document.querySelector('.scene-dialog');
          if (!t || !box || t.textContent !== LE.voiceLines.textOf(id)) { bad.push([id, 'not shown']); continue; }
          const rg = document.createRange(); rg.selectNodeContents(t);
          const rs = [...rg.getClientRects()]; if (!rs.length) continue;
          const br = box.getBoundingClientRect(), top = Math.min(...rs.map((r) => r.top)), bot = Math.max(...rs.map((r) => r.bottom)), left = Math.min(...rs.map((r) => r.left)), right = Math.max(...rs.map((r) => r.right));
          const n = new Set(rs.map((r) => Math.round(r.top))).size; lines[n] = (lines[n] || 0) + 1;
          if (top < br.top + 15.5 || bot > br.bottom - 15.5 || left < br.left || right > br.right - 8 || parseFloat(getComputedStyle(t).fontSize) < 12) bad.push([id, n, Math.round(top - br.top), Math.round(br.bottom - bot), Math.round(left - br.left), Math.round(br.right - right), parseFloat(getComputedStyle(t).fontSize)]);
        }
        return { total: ids.length, bad, lines };
      });
      chk(w + 'x' + h + ' (' + mode + '): every sentence (' + res.total + '; lines ' + JSON.stringify(res.lines) + ') lies between the seams of the box, in its sides, in 12 px or more', res.bad.length === 0, res.bad.slice(0, 12));
      console.log('   outside:', res.bad.length);
    }
    await p.close();
  }
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
