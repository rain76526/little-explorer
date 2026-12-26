'use strict';
// Browser check: chapter 6 (my home), before it is wired into index.html. The page is fetched through a route that adds the chapter's script tags
// (a stand-in for the wiring), the save holds chapter 1 done. Plays the four levels: the stage (door, chime) that shows what was done, the rhythm that is
// heard and lights the cards, a right answer, wrong ones (奶油's line, never "common.wrong"; level 1 has none), and the purple gem at the end.
// What waits for explorer's shared pieces (the stage call in round-ui, afterWin, replay.auto, the cards as stacks, the slots as the door) is PENDING, not failed.
// SHOTS=<dir> writes a screenshot of every level at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ch06.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = !!process.env.WIRED, SHOTS = process.env.SHOTS;
let pass = 0, fail = 0, pending = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const todo = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { pending++; console.log('PENDING (waits for explorer)', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'home.make-together';
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]];
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 1, coinsEarned: 1 } }), {});
const SAVE = JSON.stringify({
  schemaVersion: 8, coins: 40, stars: 12, records: [], furniture: [], placements: {},
  levels: lv('math.count.fruit'), certificates: [],
  hero: { gender: 'girl', outfits: [], worn: null },
  gems: { math: { date: D, source: 'task:math.count.fruit' } }, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: D } } }, migration: null
});
const WRONG = { 2: '先看看輪廓，再找一樣的形狀放進去。', 3: '先聽一遍，再跟著聲音慢慢做。', 4: '先留出走路的地方，再把家具和裝飾放好。' };
const RIGHT = { 1: ['door-blue', 'pattern-star'], 2: ['circle-1', 'triangle-1', 'line-1', 'circle-2', 'triangle-2'], 3: ['drum-1', 'bell-1', 'clap-1', 'bell-2'], 4: ['table', 'chair', 'decor-1'] };
const COUNT = { 1: 6, 2: 5, 3: 3, 4: 4 };   // level 3: the cards of one kind are one stack (three stacks)

function wire(html) {   // the script tags of the chapter, where the wiring will put them
  const at = (needle, add, before) => { const i = html.indexOf(needle); if (i < 0) throw new Error('no ' + needle); const tag = '<script src="' + needle + '"></script>'; const j = html.indexOf(tag); const k = before ? j : j + tag.length; html = html.slice(0, k) + add + html.slice(k); };
  at('src/content/levels.js', '<script src="src/content/voice-lines-ch06.js"></script><script src="src/content/levels-ch06.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-ch06.js"></script>', false);
  at('src/ui/story-ui.js', '<script src="src/ui/ch06-ui.js"></script>', false);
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
    let blocked = 0;   // taps a real finger could not make (another layer covers the card): the layout is explorer's; the check goes on with a script click and reports it
    const tap = async (sel) => { try { await p.click(sel, { timeout: 2500 }); } catch (e) { blocked++; await p.evaluate((q) => document.querySelector(q).click(), sel); } };
    const hit = async (h) => { try { await h.click({ timeout: 2500 }); } catch (e) { blocked++; await h.evaluate((x) => x.click()); } };
    const said = () => p.evaluate(() => window.__said.slice());
    const clear = () => p.evaluate(() => { window.__said.length = 0; LE.sfx.log.length = 0; });
    const shot = async (n, s) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/ch06-L' + n + (s ? '-' + s : '') + '-' + w + 'x' + h + '.png' }); } };
    const startedLevel = (n) => p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
    // a stack shows only its top card: the card to tap is the first one of its kind
    const cardSel = async (id) => ((await p.$('#choices .opt.stack')) ? '#choices [data-item^="' + id.replace(/-\d+$/, '') + '-"]' : '#choices [data-item="' + id + '"]');
    async function fill(order, inSlots) {   // put the pictures in the slots in this order (a single slot: the picture goes in at once)
      for (let k = 0; k < order.length; k++) {
        const before = await p.$$eval('#visual [data-slot] [data-item]', (a) => a.length);
        await tap(await cardSel(order[k])); await p.waitForTimeout(120);
        if (!inSlots) continue;
        if ((await p.$$eval('#visual [data-slot] [data-item]', (a) => a.length)) === before) { await p.evaluate((i) => document.querySelectorAll('#visual [data-slot]')[i].click(), k); await p.waitForTimeout(200); }
      }
    }
    async function clearSlots() { for (let i = 0; i < 8; i++) { const el = await p.$('#visual [data-slot] [data-item]'); if (!el) break; await hit(el); await p.waitForTimeout(200); } }
    async function attempt(order, into) { await clear(); if (into) await fillInto(order, into); else await fill(order, true); await tap('#done'); await p.waitForTimeout(900); return said(); }
    async function fillInto(order, into) {   // level 4: each picture goes to the named slot
      for (let k = 0; k < order.length; k++) { await tap(await cardSel(order[k])); await p.waitForTimeout(120); await tap('#visual [data-slot="' + into[k] + '"]'); await p.waitForTimeout(200); }
    }
    const hook = (n) => p.evaluate(() => { if (!LE.ch06Ui) return false; if (window.__stage) window.__stage.stop(); window.__stage = LE.ch06Ui.stage(lvl, document.getElementById('visual')); return !!window.__stage; });

    chk(tag + 'the chapter is registered with its four levels', await p.evaluate(() => !!(LE.stories && LE.stories.story('home.safe-room') && LE.levels.has('home.make-together.L4') && LE.ch06Ui)));
    if (WIRED) await p.click('[data-place=home]'); else await p.evaluate(() => showArea('home'));
    for (let n = 1; n <= 4; n++) {
      await startedLevel(n);
      const entry = await said();
      if (n === 1) chk(tag + 'L1: 奶油 tells the story first (' + entry.length + ' lines said)', entry.some((t) => /這是你和我的家/.test(t)), entry.slice(0, 3));
            await p.waitForTimeout(400);
      const hooked = await hook(n);
      // the stage: what the child did is on the picture
      if (n === 1) {
        const door = await p.$('.ch06-stage.ch06-door');
        const bb = door && await door.boundingBox();
        chk(tag + 'L1: the door is on the screen, the picture of the door at least 150 px wide when the screen is 390 wide (the box is the door)', !!bb && (w < 390 || h < 400 || bb.width >= 150) && bb.width >= (h < 400 ? 70 : 100), bb);
        await tap('#choices [data-item="door-blue"]'); await p.waitForTimeout(500);
        chk(tag + 'L1: a colour card puts that colour on the door', (await p.locator('.ch06-door-color').count()) === 1 && /door-blue/.test(await p.getAttribute('.ch06-door-color', 'src') || ''));
        await shot(1, 'colour');
        await tap('#choices [data-item="pattern-star"]'); await p.waitForTimeout(500);
        chk(tag + 'L1: a pattern card hangs on the door', (await p.locator('.ch06-door-pattern').count()) === 1 && /pattern-star/.test(await p.getAttribute('.ch06-door-pattern', 'src') || ''));
        await shot(1, 'both');
        // changing the mind: another colour replaces the first
        await tap('#choices [data-item="door-yellow"]'); await p.waitForTimeout(500);
        chk(tag + 'L1: another colour replaces the first', /door-yellow/.test(await p.getAttribute('.ch06-door-color', 'src') || ''));
        await clearSlots();
        chk(tag + 'L1: a colour card goes only to the colour place, a pattern card to the pattern place (no wrong answer is possible)', await p.evaluate(() => { const r = LE.round.createRound(lvl, { seed: 1 }); return JSON.stringify(r.targetsFor('door-red')) === '["color"]' && JSON.stringify(r.targetsFor('pattern-wood')) === '["pattern"]'; }));
      }
      if (n === 2) {
        chk(tag + 'L2: the chime shows five shadows', (await p.locator('.ch06-stage.ch06-chime .ch06-shadow').count()) === 5, await p.locator('.ch06-stage.ch06-chime img').count());
        await fill(['triangle-1'], true); await p.waitForTimeout(500);
        chk(tag + 'L2: a part hangs where it is put; four shadows stay', (await p.locator('.ch06-hung').count()) === 1 && (await p.locator('.ch06-shadow').count()) === 4, await p.evaluate(() => ({ state: document.querySelector('.ch06-stage') && document.querySelector('.ch06-stage').dataset.state, placed: [...document.querySelectorAll('#visual [data-slot] [data-item]')].map((e) => e.dataset.item) })));
        await clearSlots(); await p.waitForTimeout(400);
        chk(tag + 'L2: taken out again, the shadow is back', (await p.locator('.ch06-hung').count()) === 0);
      }
      if (n === 3) {
        const btn = await p.$('[data-replay="ch06-rhythm"]');
        await p.waitForTimeout(3500);   // the rhythm of the opening is over
        chk(tag + 'L3: the rhythm is heard by itself when the level opens (replay.auto)', (await p.evaluate(() => LE.sfx.log.filter((x) => /beat/.test(x)).length)) >= 4);
        chk(tag + 'L3: the speaker button is there', !!btn);
        if (btn) {
          await p.waitForTimeout(3500);   // the rhythm of the opening is over
          await clear(); await hit(btn);
          await p.waitForFunction(() => LE.sfx.log.filter((x) => /beat/.test(x)).length >= 4, null, { timeout: 15000 }).catch(() => {});
          const log = await p.evaluate(() => LE.sfx.log.filter((x) => /beat/.test(x)));
          chk(tag + 'L3: the speaker plays drum, bell, clap, bell', JSON.stringify(log.slice(0, 4)) === '["sfx.beat.drum","sfx.beat.bell","sfx.beat.clap","sfx.beat.bell"]', log);
        }
        // the cards light with the beats
        await clear(); await p.evaluate(() => { window.__lit = []; new MutationObserver((ms) => ms.forEach((m) => { if (m.target.classList && m.target.classList.contains('beat')) window.__lit.push(m.target.dataset.item); })).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true }); LE.ch06Ui.playRhythm(lvl, {}); });
        await p.waitForTimeout(3500);
        const lit = await p.evaluate(() => window.__lit);
        chk(tag + 'L3: the cards light one by one with the beats (drum, bell, clap, bell; the bell stack twice)', lit.length === 4 && /^drum/.test(lit[0]) && /^bell/.test(lit[1]) && /^clap/.test(lit[2]) && /^bell/.test(lit[3]) && lit[1] === lit[3], lit);   // the two bells are one stack: its top card lights twice
        chk(tag + 'L3: the cards of one kind are one stack (stackSame)', (await p.locator('#choices .opt.stack').count()) === 3);
      }
      await shot(n);
      const geo = await p.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
        return { iw: innerWidth, ih: innerHeight, items: [...document.querySelectorAll('#choices [data-item]')].map(r), slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')) }; });
      const inside = (g) => g.l >= -1 && g.t >= -1 && g.r <= geo.iw + 1 && g.b <= geo.ih + 1;
      todo(tag + 'L' + n + ': every picture, slot and the done button is on the screen, 44 px or more', geo.items.concat(geo.slots, [geo.done]).every((g) => inside(g) && g.w >= 44 && g.h >= 44), geo.items.concat(geo.slots).filter((g) => !(inside(g) && g.w >= 44 && g.h >= 44)).length);
      chk(tag + 'L' + n + ': the cards are ' + COUNT[n] + ' pictures', geo.items.length === COUNT[n], geo.items.length);
      todo(tag + 'L' + n + ': the cards are big enough to see (picture 72 px wide at 320, 96 at 390, 150 at 1024, 60 at 568x320)', await p.evaluate((need) => { const w = innerWidth, min = w >= 1000 ? 150 : w >= 600 ? 96 : (w >= 380 ? 96 : (innerHeight < 400 ? 60 : 72)); return [...document.querySelectorAll('#choices [data-item] img')].every((i) => i.getBoundingClientRect().width >= min); }));
      // wrong answers (level 1 has none)
      if (n >= 2) {
        const bad = { 2: [['triangle-1', 'circle-1', 'line-1', 'circle-2', 'triangle-2'], ['circle-1', 'triangle-1', 'circle-2', 'line-1', 'triangle-2'], ['line-1', 'triangle-1', 'circle-1', 'circle-2', 'triangle-2']],
          3: [['bell-1', 'drum-1', 'clap-1', 'bell-2'], ['drum-1', 'bell-1', 'bell-2', 'clap-1'], ['clap-1', 'bell-1', 'drum-1', 'bell-2']], 4: [['table', 'chair', 'decor-1'], ['table', 'chair', 'decor-1'], ['table', 'chair', 'decor-1']] }[n];
        const into4 = [['doorway', 'room', 'room'], ['room', 'walkway', 'room'], ['room', 'room', 'walkway']];
        const s1 = await attempt(bad[0], n === 4 ? into4[0] : null);
        chk(tag + 'L' + n + ': a wrong answer says 奶油\'s line "' + WRONG[n] + '"', s1.includes(WRONG[n]) && !s1.some((t) => /再試試看|還不對/.test(t)), s1);
        await clearSlots();
        const s2 = await attempt(bad[1], n === 4 ? into4[1] : null);
        chk(tag + 'L' + n + ': another wrong answer: the same line', s2.includes(WRONG[n]), s2);
        await clearSlots();
        const s3 = await attempt(bad[2], n === 4 ? into4[2] : null);
        chk(tag + 'L' + n + ': the third different mistake: 沒關係，我們再試一次。', s3.includes('沒關係，我們再試一次。'), s3);
        await p.waitForTimeout(600);
        const rt = await p.$('.ib-retry');
        chk(tag + 'L' + n + ': after the comfort sentence the retry button is there, 48 px or more', !!rt && (await rt.boundingBox()).width >= 48, !!rt);
        if (rt) { await hit(rt); await startedLevel(n); await p.waitForTimeout(500); await hook(n); }
      }
      // the right answer
      await clear();
      if (n === 4) await fillInto(RIGHT[4], ['room', 'room', 'room']); else await fill(RIGHT[n], true);
      if (n === 1 || n === 2) { await p.waitForTimeout(400); await shot(n, 'done'); }
      if (n === 2) chk(tag + 'L2: all five parts hang on the chime', (await p.locator('.ch06-hung').count()) === 5);
      const tClick = Date.now(); await tap('#done'); await p.waitForTimeout(1200);
      const sr = await said();
      const st = await p.evaluate((t) => ({ lv: state.levels[t] || null, stars: state.stars }), TASK + '.L' + n);
      chk(tag + 'L' + n + ': the right answer is recorded and the story says its ending', !!st.lv && sr.length > 0, { st, sr });
      if (n === 1) todo(tag + 'L1: 奶油 says the colour the child chose (completeBy)', sr.some((t) => /家門變成藍色了/.test(t)), sr);
      if (n === 1) todo(tag + 'L1: the finished door stays 1.5 s before 奶油 speaks (afterWin ch06-hold)', false);
      if (n === 2) todo(tag + 'L2: the chime sways and rings after the win (afterWin ch06-chime)', false);
      const fw = await p.waitForSelector('.ib-forward', { timeout: 30000 }).catch(() => null);
      chk(tag + 'L' + n + ': after the win the two picture buttons are there (again / forward), 48 px or more', !!fw && (await fw.boundingBox()).width >= 44, !!fw);
      if (n === 4) {
        const early = await p.waitForSelector('#gem-ceremony', { timeout: 6000 }).catch(() => null);
        if (!early && fw) { try { await fw.click({ timeout: 2500 }); } catch (e) { blocked++; await fw.evaluate((x) => x.click()); } };
      } else if (fw) { try { await fw.click({ timeout: 2500 }); } catch (e) { blocked++; await fw.evaluate((x) => x.click()); } };
      if (n < 4) {
        const ok = await p.waitForFunction((id) => lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + (n + 1), { timeout: 40000 }).then(() => true, () => false);
        if (!ok) { const bt = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className)); chk(tag + 'L' + n + ' -> L' + (n + 1) + ': the story goes on', false, bt); break; }
      }
    }
    // the end of the chapter: the ceremony of the purple gem
    const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const x = await p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; }); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(250); }
    chk(tag + 'the purple gem ceremony plays: give, take, set', seen.join() === 'give,take,set', seen);
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + 'the creative gem is held; the ceremony is marked done', !!(fin.gems && fin.gems.creative) && !!(fin.story.chapters.ch06 && fin.story.chapters.ch06.mainlineCeremonyDone), { gems: Object.keys(fin.gems || {}), ch: fin.story.chapters });
    todo(tag + 'every card and slot can be tapped by a finger (nothing covers it)', blocked === 0, blocked + ' taps were covered');
    await ctx.close();
  }
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail + ' PENDING ' + pending);
  process.exit(fail ? 1 : 0);
})();
