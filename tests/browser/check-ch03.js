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

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(tag + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(tag + m.text()); });
    if (!WIRED) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); });
    await p.addInitScript((raw) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 120); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); }
    }, SAVE);
    await p.goto(base); await p.waitForTimeout(1200);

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
    const said = () => p.evaluate(() => window.__said.slice());
    const clear = () => p.evaluate(() => { window.__said.length = 0; LE.sfx.log.length = 0; });
    const shot = async (n, sfx) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/ch03-L' + n + (sfx ? '-' + sfx : '') + '-' + w + 'x' + h + '.png' }); } };
    const startedLevel = (n) => p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
    async function fill(order) {   // put the pictures in the slots in this order (a single slot: the picture goes in at once)
      for (let k = 0; k < order.length; k++) {
        await p.click('#choices [data-item="' + order[k] + '"]'); await p.waitForTimeout(120);
        const slots = await p.$$('#visual [data-slot]');
        if (!(await p.$('#visual [data-slot] [data-item="' + order[k] + '"]'))) { await slots[k].click(); await p.waitForTimeout(200); }
      }
    }
    async function clearSlots() {
      for (let i = 0; i < 6; i++) { const el = await p.$('#visual [data-slot] [data-item]'); if (!el) break; await el.click(); await p.waitForTimeout(200); }
    }
    async function attempt(order) { await clear(); await fill(order); await p.click('#done'); await p.waitForTimeout(900); return said(); }

    // enter the story house
    chk(tag + 'the chapter is registered with its four levels', await p.evaluate(() => !!(LE.stories && LE.stories.story('storyhouse.wash') && LE.levels.has('story.storyhouse.complete-stories.L4'))));
    const place = await p.evaluate(() => (window.LE.storyFlow || LE.storyFlow) ? JSON.stringify(LE.storyFlow.currentMainline(state)) : null);
    chk(tag + 'the next place of the story is the story house (chapter 3)', /ch03/.test(place || ''), place);
    // the wiring (explorer's, round-ui / place-select) will send the place 'story' to the area 'storyhouse' when chapter 3 is next; until then the stand-in opens the area
    if (WIRED) { await p.click('[data-place=story]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 }); await p.screenshot({ path: 'C:/temp/le-polish/ch03r3-scene.png' }); } else await p.evaluate(() => showArea('story'));
    for (let n = 1; n <= 4; n++) {
      await startedLevel(n);
      const entry = await said();
      if (n === 1) chk(tag + 'L1: 棕棕 tells the story first (' + entry.length + ' lines said)', entry.some((t) => /我是熊熊棕棕/.test(t)), entry.slice(0, 3));
      await p.waitForTimeout(400); await shot(n);
      const geo = await p.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
        return { iw: innerWidth, ih: innerHeight, items: [...document.querySelectorAll('#choices [data-item]')].map(r), slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')) }; });
      const inside = (g) => g.l >= -1 && g.r <= geo.iw + 1;   // the page may scroll down (the big cards); never sideways
      chk(tag + 'L' + n + ': every picture, slot and the done button is 44 px or more, none sideways out', geo.items.concat(geo.slots, [geo.done]).every((g) => inside(g) && g.w >= 44 && g.h >= 44), geo);
      await strict('L' + n + ' before');
      const need = w >= 1000 ? 150 : (h < 400 ? 60 : (w >= 380 ? 96 : 72));
      const wid = await p.evaluate(() => [...document.querySelectorAll('#choices [data-item] img.art')].map((i) => Math.round(i.getBoundingClientRect().width)));
      chk(tag + 'L' + n + ': the card pictures are big (at least ' + need + ' px wide here)', wid.length === 3 && wid.every((x) => x >= need), wid);
      const stepText = await p.evaluate(() => [...document.querySelectorAll('#visual [data-slot]')].filter((e) => /第\s*\d\s*步/.test(e.innerText)).length);
      chk(tag + 'L' + n + ': no word "第 N 步" on the screen (the places show dots)', stepText === 0, stepText);
      const covered = await p.evaluate(() => { const d = document.getElementById('done').getBoundingClientRect(); return [...document.querySelectorAll('#choices [data-item]')].filter((e) => { const q = e.getBoundingClientRect(); return q.left < d.right && q.right > d.left && q.top < d.bottom && q.bottom > d.top; }).length; });
      chk(tag + 'L' + n + ': the done button does not cover a card', covered === 0, covered);
      chk(tag + 'L' + n + ': the cards are ' + (n === 2 ? 'three animals' : 'three pictures'), geo.items.length === 3, geo.items.length);
      if (n === 2 || n === 4) {
        const rb = await p.$('.story-replay');
        const bb = rb ? await rb.boundingBox() : null;
        chk(tag + 'L' + n + ': the speaker button is there, 48 px or more', !!bb && bb.width >= 48 && bb.height >= 48, bb);
        const log0 = await p.evaluate(() => LE.sfx.log.slice());
        chk(tag + 'L' + n + ': the sound played once by itself after the entry lines (replay.auto)', log0.some((x) => (n === 2 ? /sfx\.call\./ : /sfx\.train/).test(x)), log0);
        await p.waitForTimeout(n === 2 ? 3000 : 4000);   // the automatic sound runs first; one replay at a time
        await clear();
        await rb.click(); await p.waitForTimeout(n === 2 ? 2600 : 3300);
        const s = await said(), lg = await p.evaluate(() => LE.sfx.log.slice());
        chk(tag + 'L' + n + ': the speaker button says the sentences, then plays ' + (n === 2 ? 'the owl call' : 'the train'), lg.includes(n === 2 ? 'sfx.call.owl' : 'sfx.train.chug') && s.length >= 1, { s, lg });
        if (n === 2) chk(tag + 'L2: the call is the owl\'s and nobody says an animal name', lg.filter((x) => /sfx\.call\./.test(x)).every((x) => x === 'sfx.call.owl') && !s.some((t) => /貓頭鷹|青蛙|小狗/.test(t)), { lg, s });
      }
      if (n === 2) {   // a tap on an animal says nothing, and the animals have no little speaker
        chk(tag + 'L2: no animal card has a little speaker (level.itemSpeakers:false)', (await p.locator('#choices [data-replay], #choices .replay').count()) === 0);
        await clear(); await p.click('#choices [data-item="frog"]'); await p.waitForTimeout(400);
        chk(tag + 'L2: touching an animal says nothing and plays nothing', (await said()).length === 0, await said());
        await clearSlots();
        const placed = await p.$('#visual [data-slot] [data-item]'); if (placed) await placed.click();
      }
      // a wrong answer: the helper's line, not the old one; no gem, level goes on
      const s1 = await attempt(BAD[n][0]);
      chk(tag + 'L' + n + ': a wrong answer says the helper\'s line "' + WRONG[n] + '"', s1.includes(WRONG[n]) && !s1.some((t) => /再試試看|還不對/.test(t)), s1);
      if (n === 2 || n === 4) {
        const lg = await p.evaluate(() => LE.sfx.log.slice());
        chk(tag + 'L' + n + ': after 奶油\'s line the sound plays again (replay.afterWrong)', lg.some((x) => (n === 2 ? /sfx\.call\./ : /sfx\.train/).test(x)), lg);
      }
      await clearSlots();
      // a second, different wrong answer and the third: the comfort sentence
      const s2 = await attempt(BAD[n][1]);
      chk(tag + 'L' + n + ': another wrong answer: the same helper line', s2.includes(WRONG[n]), s2);
      await clearSlots();
      if (BAD[n][2]) {
        const s3 = await attempt(BAD[n][2]);
        chk(tag + 'L' + n + ': the third different mistake: 沒關係，我們再試一次。', s3.includes('沒關係，我們再試一次。'), s3);
      } else {
        const s3 = await attempt(BAD[n][0]);
        chk(tag + 'L' + n + ': a wrong answer repeated still has audible feedback', s3.length > 0, s3);
      }
      await p.waitForTimeout(600);
      if (BAD[n][2]) {   // three different mistakes end the round: the yellow retry button, the story is told again, the level starts anew
        const rt = await p.$('.ib-retry');
        chk(tag + 'L' + n + ': after the comfort sentence the retry button is there, 48 px or more', !!rt && (await rt.boundingBox()).width >= 48, !!rt);
        if (rt) { await rt.click(); await startedLevel(n); await p.waitForTimeout(500); }
      } else await clearSlots();
      // the right answer
      const lvNow = await p.evaluate(() => lvl.levelId);
      chk(tag + 'L' + n + ': still on the same level after the mistakes', lvNow === TASK + '.L' + n, lvNow);
      await clear(); await fill(RIGHT[n]); await p.waitForTimeout(500); await shot(n, 'full'); await strict('L' + n + ' full'); await p.click('#done'); await p.waitForTimeout(1200);
      const sr = await said();
      const st = await p.evaluate((t) => ({ lv: state.levels[t] || null, stars: state.stars }), TASK + '.L' + n);
      chk(tag + 'L' + n + ': the right answer is recorded and the story says its ending', !!st.lv && sr.length > 0, { st, sr });
      const fw = await p.waitForSelector('.ib-forward', { timeout: 30000 }).catch(() => null);
      chk(tag + 'L' + n + ': after the win the two picture buttons are there (again / forward), 48 px or more', !!fw && (await fw.boundingBox()).width >= 48, !!fw);
      if (n === 4) {   // the end of the chapter: the ceremony may come before or after the choice
        const early = await p.waitForSelector('#gem-ceremony', { timeout: 6000 }).catch(() => null);
        if (!early && fw) await fw.click();
      } else if (fw) await fw.click();
      if (n < 4) {
        const ok = await p.waitForFunction((id) => lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + (n + 1), { timeout: 40000 }).then(() => true, () => false);
        if (!ok) { const bt = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className)); chk(tag + 'L' + n + ' -> L' + (n + 1) + ': the story goes on', false, bt); break; }
      }
    }
    // the end of the chapter: the ceremony of the yellow gem (give, take, set)
    const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const x = await p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; }); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(80); }
    chk(tag + 'the yellow gem ceremony plays: give, take, set', seen.join() === 'give,take,set', seen);
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + 'the language gem is held; the ceremony is marked done', !!(fin.gems && fin.gems.language) && !!(fin.story.chapters.ch03 && fin.story.chapters.ch03.mainlineCeremonyDone), { gems: Object.keys(fin.gems || {}), ch: fin.story.chapters });
    await ctx.close();
  }
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail + ' PENDING ' + pending);
  process.exit(fail ? 1 : 0);
})();
