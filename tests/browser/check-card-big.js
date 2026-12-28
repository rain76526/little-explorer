'use strict';
// Browser check: the shared pieces of the big picture cards, on stand-in levels made from the first level of chapter 2 (check-ch02 covers the real levels):
//  A: three cards in a row are at least 72 px wide on a 320 phone, 96 px on a 390, 150 px on a 1024 tablet, 60 px on a 568x320 phone; the speaker is under
//     the picture; nothing scrolls; a place for a card is as big as a card, the '?' is the only box of its place
//  B: level.itemSpeakers === false draws no small speaker on the cards (and true / unset draws them)
//  C: level.stackSame: one pile for each kind, a tap takes one card, the dots count what is left, an empty pile fades and cannot be pressed, a card taken
//     back from a place raises the count again; a level without it is unchanged
//  D: level.afterWin: after a win the registered action runs once the story has said its thanks; the buttons come only when it is done; an action that
//     throws lets them come
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-card-big.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const seed = require('../helpers/seed-all.js');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const L1 = 'story.forest.return-home.L1';
const D0 = '2026-12-20T00:00:00.000Z', FRUIT = 'math.count.fruit';
// a child who has finished chapter 1 (the fruit shop) and not yet chapter 2: the forest is its turn and tells the story
const CH1_DONE = JSON.stringify({
  schemaVersion: 8, coins: 10, stars: 12, records: [], furniture: [], placements: {},
  levels: [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [FRUIT + '.L' + n]: { bestStars: 3, coinsEarned: 1 } }), {}), certificates: [{ taskId: FRUIT, date: D0 }],
  hero: { gender: 'girl', outfits: [], worn: null }, gems: { math: { date: D0, source: 'task:' + FRUIT } }, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D0, mainlineCeremonyDone: null } } }, migration: null
});
const GEM = (id, kind, label) => ({ id, kind, glyph: 'svg:dot-' + kind, label, voice: 'item.gem.' + kind });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, url, raw) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } } }); });
    if (raw) await p.addInitScript((s) => { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, raw);
    else await seed.install(p);
    await p.goto(base + (url || '?story=off')); await p.waitForTimeout(800);
    return p;
  }
  async function playStandIn(p, patch) {   // the level of chapter 2 level 1 with changes, played in the scene
    await p.click('[data-place=story]', { force: true });
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await p.evaluate(([id, src]) => {
      const orig = LE.levels.get.bind(LE.levels), fn = new Function('l', src);
      LE.levels.get = (x) => { const l = orig(x); if (x !== id) return l; const c = JSON.parse(JSON.stringify(l)); fn(c); return c; };   // a changed copy of the level, for this page only
      play(id);
    }, [L1, patch]);
    await p.waitForFunction((id) => typeof round !== 'undefined' && round && lvl.levelId === id, L1, { timeout: 15000 });
    await p.waitForTimeout(700);
  }

  // ---- A: three cards
  for (const [w, h, need] of [[320, 568, 72], [390, 844, 96], [1024, 768, 150], [568, 320, 60]]) {
    const p = await open(w, h);
    await playStandIn(p, 'l.items = l.items.slice(0, 3);');
    const m = await p.evaluate(() => {
      const R = (e) => e.getBoundingClientRect(), hit = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1;
      const cards = [...document.querySelectorAll('#choices .opt .item img.art')].map(R);
      const over = [...document.querySelectorAll('#choices .opt')].filter((o) => hit(R(o.querySelector('.item img.art')), R(o.querySelector('.replay')))).length;
      const q = document.querySelector('#visual .slot'), g = q && q.querySelector(':scope > .g'), em = q && q.querySelector(':scope > .empty');
      const st = document.getElementById('scene-stage');
      return { n: cards.length, min: Math.round(Math.min(...cards.map((c) => c.width))), over, qShown: !!g && R(g).width > 40, emptyShown: !!em && getComputedStyle(em).display !== 'none', qW: g ? Math.round(R(g).width) : 0, scroll: st.scrollHeight - st.clientHeight, rowTops: [...new Set(cards.map((c) => Math.round(c.top)))].length };
    });
    const tag = w + 'x' + h + ' ';
    chk(tag + 'A three cards in one row, each picture at least ' + need + ' px wide as drawn (' + m.min + ')', m.n === 3 && m.rowTops === 1 && m.min >= need - 0.5, m);
    chk(tag + 'A the speakers are under the pictures, the middle does not scroll', m.over === 0 && m.scroll <= 1, m);
    chk(tag + 'A the place has one box: the ? (as big as a card), no second empty box', m.qShown && !m.emptyShown && m.qW >= (need > 100 ? 100 : 56), m);
    await p.context().close();
  }

  // ---- B: itemSpeakers
  {
    let p = await open(375, 667); await playStandIn(p, "l.itemSpeakers = false;");
    chk('B itemSpeakers:false: no small speaker on the cards', (await p.$$('#choices .opt .replay')).length === 0 && (await p.$$('#choices .opt .item')).length === 4);
    await p.context().close();
    p = await open(375, 667); await playStandIn(p, "l.itemSpeakers = true;");
    chk('B itemSpeakers:true: a small speaker on every card', (await p.$$('#choices .opt .replay')).length === 4);
    await p.context().close();
    p = await open(375, 667); await playStandIn(p, "delete l.itemSpeakers;");
    chk('B not set: a small speaker on every card (unchanged)', (await p.$$('#choices .opt .replay')).length === 4);
    await p.context().close();
  }

  // ---- E: slot.silhouette
  {
    const p = await open(375, 667);
    await playStandIn(p, "l.slots[0].glyph = 'svg:dot-red'; l.slots[0].silhouette = true;");
    const sh = await p.evaluate(() => { const g = document.querySelector('#visual .slot > .g'), im = g && (g.querySelector('img.art') || g.querySelector('svg')); return g && im ? { f: getComputedStyle(im).filter, o: +getComputedStyle(im).opacity, w: im.getBoundingClientRect().width, empty: getComputedStyle(document.querySelector('#visual .slot > .empty')).display } : null; });
    chk('E silhouette: the empty place shows the card as a faint dark shadow, as big as a card, and no second box', !!sh && /brightness\(0\)/.test(sh.f) && sh.o < 0.4 && sh.w >= 56 && sh.empty === 'none', sh);
    await p.click('#choices [data-item="gem-red"]'); await p.waitForTimeout(300);
    chk('E silhouette: when a card is in, the shadow is gone', await p.evaluate(() => getComputedStyle(document.querySelector('#visual .slot > .g')).display === 'none'));
    await p.context().close();
  }

  // ---- C: stackSame
  {
    const p = await open(375, 667);
    await playStandIn(p, "l.stackSame = true; l.items = [{id:'r1',kind:'red',glyph:'svg:dot-red',label:'紅色寶石',voice:'item.gem.red'},{id:'r2',kind:'red',glyph:'svg:dot-red',label:'紅色寶石',voice:'item.gem.red'},{id:'b1',kind:'blue',glyph:'svg:dot-blue',label:'藍色寶石',voice:'item.gem.blue'},{id:'g1',kind:'green',glyph:'svg:dot-green',label:'綠色寶石',voice:'item.gem.green'}]; l.slots[0].capacity = 3; l.slots[0].min = 1;");
    const piles = () => p.evaluate(() => [...document.querySelectorAll('#choices .opt.stack')].map((o) => ({ item: o.querySelector('.item').dataset.item, dots: o.querySelector('.stackdots').textContent.length, spent: o.classList.contains('spent'), disabled: o.querySelector('.item').disabled, fade: +getComputedStyle(o).opacity })));
    let s = await piles();
    chk('C stackSame: three piles for four cards of three kinds, with 2, 1, 1 dots', s.length === 3 && s.map((x) => x.dots).join() === '2,1,1' && s.every((x) => !x.spent), s);
    await p.locator('#choices .opt.stack').nth(0).locator('.item').click(); await p.waitForTimeout(300);
    s = await piles();
    const placed = await p.evaluate(() => [...document.querySelectorAll('#visual .slot .item')].map((e) => e.dataset.item));
    chk('C a tap takes one card of the pile (one red is in the place, one dot is left)', placed.length === 1 && /^r/.test(placed[0]) && s[0].dots === 1 && s.length === 3, { placed, s });
    await p.locator('#choices .opt.stack').nth(2).locator('.item').click(); await p.waitForTimeout(300);
    s = await piles();
    chk('C the last card of a pile: the pile fades, shows no dot, and cannot be pressed', s[2].spent && s[2].dots === 0 && s[2].disabled && s[2].fade < 0.6 && s.length === 3, s);
    await p.click('#visual .slot .item[data-item="g1"]'); await p.waitForTimeout(300);
    s = await piles();
    chk('C a card taken back from the place raises the count and the pile is whole again', !s[2].spent && s[2].dots === 1 && !s[2].disabled, s);
    await p.context().close();
    const q = await open(375, 667); await playStandIn(q, "");
    chk('C a level without stackSame: every card has its own place in the box, no piles, no dots', (await q.$$('#choices .opt')).length === 4 && (await q.$$('#choices .opt.stack')).length === 0 && (await q.$$('#choices .stackdots')).length === 0);
    await q.context().close();
  }

  // ---- D: afterWin (the real story flow: the forest after chapter 2 lists its levels; the first one is played as a story)
  for (const mode of ['slow', 'throws']) {
    const p = await open(375, 667, '?', CH1_DONE);
    await p.evaluate(([id, md]) => {
      const orig = LE.levels.get.bind(LE.levels);
      LE.levels.get = (x) => { const l = orig(x); return x === id ? Object.assign({}, l, { afterWin: 'k.test' }) : l; };
      window.__aw = [];
      LE.storyUi.registerAfterWin('k.test', (box, done) => {
        window.__aw.push('start:' + (box && box.id));
        if (md === 'throws') throw new Error('on purpose');
        setTimeout(() => { window.__aw.push('end'); done(); }, 1800);
      });
    }, [L1, mode]);
    await p.click('[data-place=logic]', { force: true });
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await p.waitForFunction((id) => typeof round !== 'undefined' && round && lvl.levelId === id, L1, { timeout: 15000 });
    await p.waitForTimeout(1500);
    await p.click('#choices [data-item="gem-red"]'); await p.waitForTimeout(250);
    if (!(await p.$('#visual [data-slot="gap"] [data-item="gem-red"]'))) { await p.click('#visual [data-slot="gap"]'); await p.waitForTimeout(250); }
    await p.click('#done');
    await p.waitForFunction(() => window.__aw.length > 0, null, { timeout: 20000 });
    const early = await p.evaluate(() => ({ aw: window.__aw.slice(), pics: document.querySelectorAll('.story-pic').length }));
    chk('D ' + mode + ': the action starts after the win (with the picture area as its container)', early.aw[0] === 'start:visual', early);
    if (mode === 'slow') {
      chk('D slow: the buttons are there at 1.6 s although the action still runs (a press cuts it: check-win-fast)', early.pics === 2 && !early.aw.includes('end'), early);
      await p.waitForSelector('.story-pic', { timeout: 15000 });
      await p.waitForFunction(() => window.__aw.includes('end'), null, { timeout: 15000 });
      chk('D slow: the action ends by itself and the two buttons stay, once each', (await p.evaluate(() => window.__aw.join())) === 'start:visual,end' && (await p.evaluate(() => document.querySelectorAll('.story-pic').length)) === 2, await p.evaluate(() => window.__aw));
    } else {
      await p.waitForSelector('.story-pic', { timeout: 15000 });
      chk('D throws: an action that fails lets the buttons come', true);
    }
    await p.context().close();
  }

  chk('Z no page errors or console errors', errs.length === 0, errs);
  console.log('\nPASS ' + pass + '  FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
