'use strict';
// Browser check: colour water sort, the keep-playing road (src/minigame/watersort/endless.js).
//  - the list has one more button: a picture and the level number, no words; the four difficulties are still there
//  - a level opens with colours + 2 bottles; it is solved with the proved fewest pours by touching bottles; the finished panel; the number goes on; the save is its own key
//  - the next level is on the screen at once (also with the phone 6 times slower), also past the offline file (level 121 on)
//  - two restarts and then finishing, or going back without finishing, twice in a row: the next level has one colour fewer, nothing on the screen says so; the number goes on
//  - the 57 catalog levels: their save is exactly as it was; a catalog level still opens from the list
//  - a damaged save of the road: still playable, the stored text is left as it was
// Six window sizes, one browser each, three at a time.   PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-water-endless.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
const EK = 'explorer-water-endless-v1', CK = 'explorer-minigames-v1';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.SHOW && /ms/.test(n)) console.log('ok', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

async function open(b, w, h, endlessSave, catalogSave) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const p = await c.newPage(); p.setDefaultTimeout(15000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(([s, es, cs]) => {
    window.__LE_NO_OPENING = true;
    const sp = { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 20); } }; try { Object.defineProperty(window, 'speechSynthesis', { value: sp, configurable: true }); } catch (e) {}
    try { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); if (es !== null) localStorage.setItem('explorer-water-endless-v1', es); if (cs !== null) localStorage.setItem('explorer-minigames-v1', cs); } } catch (e) {}
  }, [seed.SAVE, endlessSave === undefined ? null : endlessSave, catalogSave === undefined ? null : catalogSave]);
  await p.goto(base); await p.waitForSelector('[data-games-place]', { state: 'attached' }); await p.waitForTimeout(600);
  return { c, p, errs };
}
async function toList(p) { await p.evaluate(() => document.querySelector('[data-games-place]').click()); await p.waitForSelector('.gamecard[data-game=watersort]'); await p.click('.gamecard[data-game=watersort]'); await p.waitForSelector('#endlessbtn'); await p.waitForTimeout(300); }
const ls = (p, k) => p.evaluate((x) => localStorage.getItem(x), k);
const box = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const reach = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1) return false; const pts = [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]]; return pts.every(([a, b]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); return t === e || (t && e.contains(t)); }); }, sel);
const inside = (r, w, h) => !!r && r.l >= -0.5 && r.t >= -0.5 && r.r <= w + 0.5 && r.b <= h + 0.5;
const title = (p) => p.evaluate(() => { const m = /第 (\d+) 關/.exec(document.body.innerText); return m ? +m[1] : null; });
const nb = (p) => p.evaluate(() => document.querySelectorAll('.wsbottle').length);
// the source stays picked up after a pour: tap it only when it is not the picked one (put another down first)
async function playMoves(p, moves) {
  for (const [a, c] of moves) {
    const sel = await p.evaluate(() => LE.minigame.watersortUI._state().selected);
    if (sel !== a) { if (sel !== null) await p.click('.wsbottle[data-index="' + sel + '"]'); await p.click('.wsbottle[data-index="' + a + '"]'); }
    await p.click('.wsbottle[data-index="' + c + '"]'); await p.waitForTimeout(40);
  }
}
// solve the level on the screen: the proved fewest pours, found in the page with the game's own solver, each pour by touching two bottles
async function solve(p) {
  const moves = await p.evaluate(() => { const WS = LE.minigame.watersort, st = LE.minigame.watersortUI._state(); const r = WS.solver.astar(st.bottles.map((b) => b.slice()), st.capacity, { maxStates: 400000, maxMs: 20000 }); return r.status === 'optimal' ? WS.solver.traceOnBoard(st.bottles.map((b) => b.slice()), st.capacity, r.keys, WS.engine).map((m) => [m.from, m.to]) : null; });
  if (!moves) return null;
  await playMoves(p, moves);
  await p.waitForSelector('#wsnext', { timeout: 8000 }).catch(() => {});
  return moves.length;
}
async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  // --- the list and level 1 ---
  { const o = await open(b, w, h); await toList(o.p);
    const bt = await o.p.evaluate(() => { const e = document.querySelector('#endlessbtn'); return { text: e.textContent.trim(), label: e.getAttribute('aria-label'), tiers: document.querySelectorAll('.tierbtn').length }; });
    chk(T + 'list: the button shows the level number and nothing else (no words)', bt.text === '1', bt); chk(T + 'list: it has a name for screen readers', /一直玩/.test(bt.label) && /1/.test(bt.label), bt);
    chk(T + 'list: the four difficulties are still there', bt.tiers === 4, bt);
    const geo = await o.p.evaluate(() => { const e = document.querySelector('#endlessbtn'), t = document.querySelector('.tiers'), g = document.querySelector('.levelgrid'), im = e.querySelector('.gicon img, .gicon svg'), r = e.getBoundingClientRect(), ir = im.getBoundingClientRect(), tr = t.getBoundingClientRect(), gr = g.getBoundingClientRect(); return { w: r.width, iconH: ir.height, iconW: ir.width, between: r.top >= tr.bottom - 1 && r.bottom <= gr.top + 1, inTiers: t.contains(e), tiersKids: t.children.length, numRight: e.querySelector('.lnum').getBoundingClientRect().left >= ir.right - 1, h: r.height, left: r.left, right: r.right, top: r.top, bottom: r.bottom, tiersRight: tr.right, tiersTop: tr.top, tiersBottom: tr.bottom, lastTierRight: Math.max(...[...document.querySelectorAll('.tierbtn')].map((x) => x.getBoundingClientRect().right)), stageScroll: (() => { const s = document.querySelector('.scene-stage'); return s ? s.scrollHeight - s.clientHeight : 0; })(), gridBottom: gr.bottom }; });
    // a short window (480 px high or less): the endless card stands in the row of the difficulties, to the right of their four buttons, so that all 15 levels are in view
    // without scrolling (water sort list, since the short-window layout of the level list). Taller windows keep the card between the difficulties and the levels.
    const short = h <= 480;
    if (short) chk(T + 'list (short window): the card is whole in the window, at least 140 px wide and 48 px high, to the right of the four difficulty buttons without touching them, not inside the row, and the whole list needs no scrolling', geo.left >= geo.lastTierRight - 1 && !geo.inTiers && geo.tiersKids === 4 && geo.w >= 140 && geo.h >= 48 && geo.left >= 0 && geo.right <= w && geo.top >= 0 && geo.bottom <= h && geo.stageScroll <= 1 && geo.gridBottom <= h, geo);
    else chk(T + 'list: a big card between the difficulties and the levels (not inside the difficulty row; the row has its four)', geo.between && !geo.inTiers && geo.tiersKids === 4, geo);
    chk(T + 'list: its picture is ' + Math.round(geo.iconH) + ' px high (64 or more; 48 or more when the window is 360 high or less) and the number is beside it', geo.iconH >= (h <= 360 ? 48 : 64) && geo.iconW >= (h <= 360 ? 48 : 64) && geo.numRight, geo);
    if (!short) chk(T + 'list: the card is at least half the window wide, or 300 px on a wide window (' + Math.round(geo.w) + ' px)', geo.w >= Math.min(w / 2, 300), geo);
    chk(T + 'list: no scrolling is needed to touch it (the page has not been scrolled and it is in the window)', await o.p.evaluate(() => scrollY === 0 && document.querySelector('#choices').scrollTop === 0 && (() => { const s = document.querySelector('.scene-stage'); return !s || s.scrollTop === 0; })()));
    chk(T + 'list: the button is inside the window and every point of it reaches it', inside(await box(o.p, '#endlessbtn'), w, h) && await reach(o.p, '#endlessbtn'));
    await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle');
    chk(T + 'level 1: its title says 1 and it has 2 colours + 2 empty = 4 bottles', (await title(o.p)) === 1 && (await nb(o.p)) === 4);
    const catBefore = await ls(o.p, CK);
    const n = await solve(o.p);
    chk(T + 'level 1: solved by touching bottles (the proved fewest pours, ' + n + ')', n !== null && n <= 6 && !!(await o.p.$('#wsnext')), n);
    chk(T + 'level 1: the finished panel has the two pictures, inside the window and reachable', inside(await box(o.p, '#wsnext'), w, h) && inside(await box(o.p, '#wsagain'), w, h) && await reach(o.p, '#wsnext') && await reach(o.p, '#wsagain'));
    const sv = JSON.parse(await ls(o.p, EK) || 'null');
    chk(T + 'level 1 done: its own save says level 2, nothing else changed', !!sv && sv.v === 1 && sv.level === 2 && sv.stuck === 0 && sv.easy === 0 && sv.cur === null, sv);
    chk(T + 'the catalog save is not written by the road', (await ls(o.p, CK)) === catBefore);
    // play it again: the number does not move a second time
    await o.p.click('#wsagain'); await o.p.waitForSelector('.wsbottle'); await solve(o.p);
    chk(T + 'level 1 again: finishing it again does not count a second time', JSON.parse(await ls(o.p, EK)).level === 2);
    const t0 = Date.now(); await o.p.click('#wsnext'); await o.p.waitForFunction(() => /第 2 關/.test(document.body.innerText) && document.querySelectorAll('.wsbottle').length > 0); const dt = Date.now() - t0;
    chk(T + 'next: level 2 is on the screen at once (' + dt + ' ms)', dt < 1000 && (await nb(o.p)) === 4 && (await title(o.p)) === 2, dt);
    chk(T + 'no page errors', o.errs.length === 0, o.errs.slice(0, 2));
    await o.c.close(); }
  // --- levels with more colours, the sizes of the board ---
  for (const [lv, colors] of [[6, 3], [16, 4], [31, 5], [121, 8]]) {
    const o = await open(b, w, h, JSON.stringify({ v: 1, level: lv, stuck: 0, easy: 0, cur: null })); await toList(o.p);
    chk(T + 'list: the button shows ' + lv, (await o.p.textContent('#endlessbtn')).trim() === String(lv));
    await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle');
    const boardOk = await o.p.evaluate(() => [...document.querySelectorAll('.wsbottle')].every((e) => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 40 && r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5; }));
    chk(T + 'level ' + lv + ': ' + colors + ' colours + 2 empty = ' + (colors + 2) + ' bottles, all of them inside the window', (await nb(o.p)) === colors + 2 && boardOk, [await nb(o.p)]);
    if (lv !== 121 || w === 390) { const n = await solve(o.p); chk(T + 'level ' + lv + ': solved by touching bottles (' + n + ' pours)', n !== null && !!(await o.p.$('#wsnext')), n); }
    chk(T + 'level ' + lv + ': no page errors', o.errs.length === 0, o.errs.slice(0, 2));
    await o.c.close(); }
  // --- the next level with a phone six times slower ---
  if (w === 390 && h === 664) {
    for (const lv of [120, 123]) {
      const o = await open(b, w, h, JSON.stringify({ v: 1, level: lv, stuck: 0, easy: 0, cur: null })); await toList(o.p);
      await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle'); await solve(o.p);
      const cdp = await o.c.newCDPSession(o.p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
      const t0 = Date.now(); await o.p.click('#wsnext'); await o.p.waitForFunction((n) => new RegExp('第 ' + n + ' 關').test(document.body.innerText) && document.querySelectorAll('.wsbottle').length > 0, lv + 1); const dt = Date.now() - t0;
      chk(T + 'slow phone (6x): after level ' + lv + ' the next one is on the screen in ' + dt + ' ms (under 1000)', dt < 1000, dt);
      // and with nothing made ahead: the level is made when asked for, within its time limit
      const worst = await o.p.evaluate(() => { let m = 0; for (let n = 121; n <= 150; n++) { const t = performance.now(); LE.minigame.watersort.endless.levelFor(n, false, 300); m = Math.max(m, performance.now() - t); } return Math.round(m); });
      chk(T + 'slow phone (6x): the slowest of 30 levels made on the spot takes ' + worst + ' ms (under 1000)', worst < 1000, worst);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await o.c.close(); }
  }
  // --- the easier road ---
  { const o = await open(b, w, h, JSON.stringify({ v: 1, level: 31, stuck: 0, easy: 0, cur: null })); await toList(o.p);
    await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle');
    const base0 = await nb(o.p);
    // two restarts (each after a pour), then finish: stuck once
    const mv = await o.p.evaluate(() => { const WS = LE.minigame.watersort, st = LE.minigame.watersortUI._state(); const r = WS.solver.astar(st.bottles.map((b) => b.slice()), st.capacity, { maxStates: 400000, maxMs: 20000 }); return WS.solver.traceOnBoard(st.bottles.map((b) => b.slice()), st.capacity, r.keys, WS.engine).map((m) => [m.from, m.to]); });
    for (let i = 0; i < 2; i++) { await playMoves(o.p, [mv[0]]); await o.p.click('#wsrestart'); await o.p.waitForTimeout(150); }
    await solve(o.p);
    let sv = JSON.parse(await ls(o.p, EK));
    chk(T + 'easier road: two restarts then finish counts once (stuck 1, level 32)', sv.stuck === 1 && sv.level === 32 && sv.easy === 0, sv);
    await o.p.click('#wsnext'); await o.p.waitForSelector('.wsbottle');
    chk(T + 'easier road: the next level is still the usual one (' + base0 + ' bottles)', (await nb(o.p)) === base0 && (await title(o.p)) === 32);
    await o.p.click('#wsback'); await o.p.waitForSelector('#endlessbtn');
    sv = JSON.parse(await ls(o.p, EK)); chk(T + 'easier road: going back without finishing is the second stuck: easy 2', sv.easy === 2 && sv.stuck === 0 && sv.level === 32, sv);
    chk(T + 'easier road: the list shows the number 32 and no other sign', (await o.p.textContent('#endlessbtn')).trim() === '32');
    await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle');
    chk(T + 'easier road: level 32 again, one colour fewer (' + (base0 - 1) + ' bottles), the number is the same', (await nb(o.p)) === base0 - 1 && (await title(o.p)) === 32, [await nb(o.p)]);
    const texts = await o.p.evaluate(() => document.body.innerText);
    chk(T + 'easier road: nothing on the screen says it is easier', !/少一|變簡單|比較簡單|容易一點/.test(texts), texts.slice(0, 80));
    await solve(o.p); sv = JSON.parse(await ls(o.p, EK)); chk(T + 'easier road: finishing it: level 33, easy 1', sv.level === 33 && sv.easy === 1, sv);
    await o.p.click('#wsnext'); await o.p.waitForSelector('.wsbottle'); await solve(o.p); sv = JSON.parse(await ls(o.p, EK));
    chk(T + 'easier road: after the second easier level the usual road is back (easy 0, level 34)', sv.easy === 0 && sv.level === 34, sv);
    chk(T + 'no page errors', o.errs.length === 0, o.errs.slice(0, 2));
    await o.c.close(); }
  // --- the 57 levels and the damaged save ---
  { const catSave = JSON.stringify({ schemaVersion: 1, catalogVersion: 2, watersort: { levels: { 'beginner-01': { completed: true, bestMoves: 5 } } } });
    const o = await open(b, w, h, undefined, catSave); await toList(o.p);
    await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle'); await solve(o.p); await o.p.click('#wsnext'); await o.p.waitForSelector('.wsbottle'); await o.p.click('#wsback'); await o.p.waitForSelector('#endlessbtn');
    chk(T + '57 levels: their save is exactly as it was after the road was played', (await ls(o.p, CK)) === catSave);
    await o.p.click('.levelcard[data-level="beginner-02"]'); await o.p.waitForSelector('.wsbottle');
    chk(T + '57 levels: level 2 of the beginners still opens from the list (5 bottles) and is not the road', (await nb(o.p)) === 5 && (await o.p.evaluate(() => LE.minigame.watersortUI._endless())) === null);
    await o.c.close(); }
  { const o = await open(b, w, h, '{broken'); await toList(o.p);
    chk(T + 'damaged road save: the button is there with 1', (await o.p.textContent('#endlessbtn')).trim() === '1');
    await o.p.click('#endlessbtn'); await o.p.waitForSelector('.wsbottle'); await solve(o.p);
    chk(T + 'damaged road save: it is still played to the end and the stored text is left as it was', (await ls(o.p, EK)) === '{broken' && !!(await o.p.$('#wsnext')));
    await o.p.click('#wsnext'); await o.p.waitForSelector('.wsbottle');
    chk(T + 'damaged road save: the next level comes (number 2)', (await title(o.p)) === 2);
    chk(T + 'damaged road save: no page errors', o.errs.length === 0, o.errs.slice(0, 2));
    await o.c.close(); }
}

(async () => {
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(async ([w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).replace(/\s+/g, ' ').slice(0, 330) + ')', false); } await b.close(); }));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
