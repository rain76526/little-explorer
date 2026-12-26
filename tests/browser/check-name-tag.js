'use strict';
// Browser check: the speaker's name tag (the plate on the dialogue box) never covers a card, a small speaker under a card, a button or a place.
// Every level of the main story (chapters 1 to 6, whatever is released), at four window sizes, when the level has just opened and again after the
// first line has been said and the buttons are drawn.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-name-tag.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]].filter((s) => !process.env.ONLY || process.env.ONLY === s[0] + 'x' + s[1]);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const MEASURE = () => {
  const tag = document.querySelector('.dlg-name');
  if (!tag || !tag.offsetWidth) return { tag: null };
  const t = tag.getBoundingClientRect(), hit = [];
  const sel = '#choices .item, #choices button, #choices [data-item], #visual [data-slot], #visual .slot, #done, .ib, .ib-forward, .ib-again, .story-choices button, #dlg button, .dlg button, .item-speaker';
  document.querySelectorAll(sel).forEach((e) => {
    if (tag.contains(e) || e.contains(tag)) return;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') return;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const w = Math.min(t.right, r.right) - Math.max(t.left, r.left), h = Math.min(t.bottom, r.bottom) - Math.max(t.top, r.top);
    if (w > 1 && h > 1) hit.push((e.id || e.className || e.tagName).toString().slice(0, 30) + ' ' + Math.round(w) + 'x' + Math.round(h));
  });
  return { tag: [Math.round(t.left), Math.round(t.top), Math.round(t.width), Math.round(t.height)], hit, inside: t.left >= -0.5 && t.right <= innerWidth + 0.5 && t.top >= -0.5 };
};
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  const open = async (w, h) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } } }); });
    await require('../helpers/seed-all.js').install(p);
    await p.goto(base); await p.waitForTimeout(700);
    return p;
  };
  let p = await open(390, 844);
  const levels = await p.evaluate(() => { const out = []; LE.stories.MAINLINE.forEach((e) => { const c = LE.stories.chapter(e.chapterId); if (c) c.stories.forEach((s) => out.push(s.levelId)); }); return out; });
  chk('the main story has levels (chapters 1 to 6, at least 24)', levels.length >= 24, levels.length);
  await p.context().close();
  for (const [w, h] of SIZES) {
    for (const id of levels) {
      p = await open(w, h);
      const tag = w + 'x' + h + ' ' + id + ' ';
      await p.evaluate((l) => { for (let k = 1; k <= 4; k++) state.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; const ids = LE.tasks.levelIdsOf(l.replace(/\.L\d+$/, '')); ids.slice(0, ids.indexOf(l)).forEach((x) => { state.levels[x] = { bestStars: 3, coinsEarned: 1 }; });   /* (a level opens only when the ones before it in its task are done: the finale's) */ const s = LE.stories.storyOfLevel(l); LE.scene.ensure(LE.stories.chapter(s.chapterId).area, null); LE.storyUi.tell(s.id); }, id);
      await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id, { timeout: 20000 });
      for (const [when, wait] of [['at entry', 150], ['a moment later', 1800]]) {
        await p.waitForTimeout(wait);
        const m = await p.evaluate(MEASURE);
        if (!m.tag) { chk(tag + when + ': (no name tag on the screen)', true); continue; }
        chk(tag + when + ': the name tag covers no card, speaker, button or place, and is on the screen', m.hit.length === 0 && m.inside, m);
        if (OUT && m.hit.length) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: OUT + '/nametag-' + id.replace(/\./g, '_') + '-' + w + 'x' + h + '.png' }); }
      }
      await p.context().close();
    }
  }
  chk('no page errors', errs.length === 0, errs);
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
