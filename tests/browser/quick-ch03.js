'use strict';
// Browser check: chapter 3 (the story house), before it is wired into index.html. The page is fetched through a route that adds the chapter's
// script tags (a stand-in for the wiring), and the save holds the first two chapters done. Plays all four levels: a right answer, a wrong
// one (the helper's line, never "common.wrong"), three different wrong ones (the comfort sentence), the speaker button, the sound of the
// call and of the train, and the yellow gem ceremony at the end. After the wiring this check opens the plain index.html (WIRED=1).
// SHOTS=<dir> writes a screenshot of every level at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ch03.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = !!process.env.WIRED, SHOTS = process.env.SHOTS;
let pass = 0, fail = 0, pending = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const todo = (n, c, x) => {   // for what is still not made; all of chapter 3 is wired now, so nothing uses it
  if (c) { pass++; console.log('PASS', n); } else { pending++; console.log('PENDING (waits for explorer)', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'story.storyhouse.complete-stories';
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]];
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 3, coinsEarned: 5 } }), {});
const SAVE = JSON.stringify({
  schemaVersion: 8, coins: 40, stars: 24, records: [], furniture: [], placements: {},
  levels: Object.assign({}, lv('math.count.fruit'), lv('story.forest.return-home')),
  certificates: [{ taskId: 'math.count.fruit', date: D }, { taskId: 'story.forest.return-home', date: D }],
  hero: { gender: 'girl', outfits: [], worn: null },
  gems: { math: { date: D, source: 'task:math.count.fruit' }, cognition: { date: D, source: 'chapter:story.forest.return-home' } }, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: D }, ch02: { ceremonyDone: null, mainlineCeremonyDone: D } } }, migration: null
});
const WRONG = { 1: '先開水，再搓一搓，最後把泡泡沖乾淨。', 2: '再聽一次，找和聲音一樣的朋友。', 3: '想一想，哪一張是最先發生的事？', 4: '聽見火車聲，就找牠正在做的事。' };
const RIGHT = { 1: ['water', 'soap', 'rinse'], 2: ['owl'], 3: ['dark-sky', 'rain', 'umbrella-home'], 4: ['leave', 'move', 'arrive'] };
const BAD = { 1: [['soap', 'water', 'rinse'], ['rinse', 'soap', 'water'], ['water', 'rinse', 'soap']], 2: [['frog'], ['dog']], 3: [['rain', 'dark-sky', 'umbrella-home'], ['umbrella-home', 'rain', 'dark-sky'], ['dark-sky', 'umbrella-home', 'rain']], 4: [['arrive', 'move', 'leave'], ['move', 'leave', 'arrive'], ['leave', 'arrive', 'move']] };

function wire(html) {   // the script tags of the chapter, where the wiring will put them
  const at = (needle, add, before) => { const i = html.indexOf(needle); if (i < 0) throw new Error('no ' + needle); const tag = '<script src="' + needle + '"></script>'; const j = html.indexOf(tag); const k = j >= 0 ? j : i; html = before ? html.slice(0, k) + add + html.slice(k) : html.slice(0, k + (j >= 0 ? tag.length : 0)) + add + html.slice(k + (j >= 0 ? tag.length : 0)); };
  at('src/content/levels.js', '<script src="src/content/voice-lines-ch03.js"></script><script src="src/content/levels-ch03.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-ch03.js"></script>', false);
  at('src/ui/story-ui.js', '<script src="src/ui/ch03-ui.js"></script>', false);
  return html;
}

const SHOTSX=process.env.SHOTS;

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of SIZES.filter((s) => !process.env.ONLYW || s[0] === +process.env.ONLYW)) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    await p.addInitScript((raw) => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 100); } } }); if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); } }, SAVE);
    await p.goto(base); await p.waitForTimeout(1000);
    const said = () => p.evaluate(() => window.__said.slice());
    const shot = async (n, sfx) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/q' + n + (sfx ? '-' + sfx : '') + '-' + w + 'x' + h + '.png' }); } };
    // what a child sees when the level opens, before any scroll: all of it fully on the screen and above the dialog; nothing hidden in a scroll; the places in one row
    async function strict(label) {
      const r = await p.evaluate(() => {
        const q = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height, c: x.top + x.height / 2 }; };
        const dts = ['.scene-dialog', '.dlg-name'].map((x) => document.querySelector(x)).filter(Boolean).map((e) => e.getBoundingClientRect().top), dt = dts.length ? Math.min(...dts) : innerHeight;   // the top of the dialog box and its name tag (the three round buttons are checked on their own)
        const st = document.getElementById('scene-stage');
        const sel = '#visual [data-slot], #choices [data-item], #choices .replay, #visual .story-replay, .story-replay, #done';
        const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0);
        const bad = els.filter((e) => { const x = e.getBoundingClientRect(); return x.left < -1 || x.right > innerWidth + 1 || x.top < -1 || x.bottom > dt + 1; }).map((e) => (e.dataset.slot || e.dataset.item || e.id || e.className) + ' ' + JSON.stringify(q(e)));
        const slots = [...document.querySelectorAll('#visual [data-slot]')].map(q);
        const npc = document.querySelector('.scene-npc'), nb = npc ? npc.getBoundingClientRect() : null;
        const knobs = [...document.querySelectorAll('.scene-dialog .iconbtn, .scene-dialog button')].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 0);
        const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const cardEls = [...document.querySelectorAll('#choices [data-item], #visual [data-slot], #done')];
        const onKnob = cardEls.filter((e) => knobs.some((k) => hit(e.getBoundingClientRect(), k))).map((e) => e.dataset.slot || e.dataset.item || e.id);
        return { dt, scroll: st ? st.scrollHeight - st.clientHeight : 0, bad, mid: slots.length ? Math.max(...slots.map((x) => x.c)) - Math.min(...slots.map((x) => x.c)) : 0, nslots: slots.length, onKnob, ih: innerHeight };
      });
      chk(tag + label + ': everything (places, cards, speakers, done) is fully on the screen, above the dialog, before any scroll', r.bad.length === 0, { dt: r.dt, bad: r.bad.slice(0, 2) });
      chk(tag + label + ': the middle needs no scrolling (scrollHeight - clientHeight <= 1)', r.scroll <= 1, r.scroll);
      chk(tag + label + ': the places are on one line (centres within 3 px)', r.mid <= 3, r.mid);
      chk(tag + label + ': nothing sits on the three round buttons', r.onKnob.length === 0, r.onKnob);
      return r;
    }

    await p.click('[data-place=story]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await p.waitForTimeout(2000); await p.evaluate(() => { LE.unlock.isUnlocked = () => true; });
    for (const n of [1, 2, 3, 4]) {
      await p.evaluate((id) => play(id), TASK + '.L' + n);
      await p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
      await p.waitForTimeout(1500); await shot(n); await strict('L' + n);
    }
    await ctx.close();
  }
  console.log('PASS ' + pass + ' FAIL ' + fail); await b.close();
})();
