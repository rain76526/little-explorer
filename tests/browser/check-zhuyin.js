'use strict';
// Browser check: the zhuyin book. A pretend set of recordings is served by the browser context (tests/helpers/zhuyin-fake.js), never from the folders of the game.
//  - no recordings (the public folder): no entry at all, not even a "coming soon"
//  - with recordings: the entry under the four cards, the groups (only those with every file), the ways to play each group, a round of each kind played to
//    the end (wrong touches, the hand, a pale choice, the right one, the recordings asked for), the pair cards (turn back after at least 1.2 s), the end
//    screen (the learned cards can be touched, the two buttons), what is remembered, the way back to the story house
//  - a missing file takes its group away; a file that will not load takes the group away for the visit and nothing else speaks for it
//  - the picture round only with pictures; no card with a word written on it
// Six window sizes (320x568, 390x664, 390x844, 568x320, 844x390, 1024x768), one browser each, three at a time.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-zhuyin.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const fake = require('../helpers/zhuyin-fake.js');
const Z = require('../../src/minigame/symbols/content-zhuyin.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
const ALL = Z.groups.map((_, i) => i);
const HEADS = Z.symbols.filter((s) => s.head).map((s) => s.id);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

async function open(b, w, h, groups, opts) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const f = groups ? await fake.install(c, groups, opts) : null;
  if (opts && opts.abort) await c.route(opts.abort, (r) => r.abort());   // a picture that will not load
  const p = await c.newPage(); p.setDefaultTimeout(15000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript((s) => { window.__LE_NO_OPENING = true; window.__zySeed = 11; window.__said = []; const sp = { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); } }; try { Object.defineProperty(window, 'speechSynthesis', { value: sp, configurable: true }); } catch (e) { /* the page's own */ } try { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } } catch (e) { /* none */ } }, seed.SAVE);
  await p.goto(base); await p.waitForSelector('[data-place=story]', { state: 'attached' }); await p.waitForTimeout(600);
  return { c, p, f, errs };
}
async function toHouse(p) { await p.evaluate(() => { if (LE.scene && LE.scene.active()) LE.scene.leave(); showArea('story'); }); await p.waitForSelector('.taskrow.cards .node.card'); await p.waitForTimeout(700); }
// every touch point of an element lands on it (its middle and four points near its corners)
const reach = (p, sel) => p.evaluate((q) => { const e = typeof q === 'string' ? document.querySelector(q) : q; if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1) return false; const pts = [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]]; return pts.every(([a, b]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); return !!t && (e === t || e.contains(t)); }); }, sel);
const box = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const state = (p) => p.evaluate(() => LE.minigame.symbolsUI._state());
const inside = (r, w, h) => !!r && r.l >= -0.5 && r.t >= -0.5 && r.r <= w + 0.5 && r.b <= h + 0.5;
// the glyph in a card is at least 55 % of the card's height
const bigGlyph = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const g = e.querySelector('.zy-glyph'); return parseFloat(getComputedStyle(g).fontSize) / e.getBoundingClientRect().height; }, sel);

async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  // ---- no recordings: nothing to see ----
  { const { c, p, errs } = await open(b, w, h, null);
    await toHouse(p);
    chk(T + 'no recordings: no entry in the story house (not even a coming-soon)', (await p.$('#zybook')) === null && (await p.evaluate(() => !/注音/.test(document.body.innerText))));
    chk(T + 'no recordings: the games zone does not list it', await p.evaluate(() => { welcome(); return true; }) && !(await p.evaluate(() => /注音/.test(document.body.innerText))));
    chk(T + 'no recordings: no page error', errs.length === 0, errs); await c.close(); }

  // ---- the book's picture will not load: the plain cover stands in, and it keeps its room too ----
  { const o = await open(b, w, h, ALL, { art: HEADS, abort: '**/icon.zy-book.webp' }); await toHouse(o.p); await o.p.waitForTimeout(500);
    const bk0 = await box(o.p, '#zybook'), cv = await o.p.evaluate(() => !!document.querySelector('#zybook .zyb-cover') && !document.querySelector('#zybook img.zyb-img'));
    const oth = await o.p.evaluate(() => ['.scene-dialog', '.dlg-name', '.dlg-ctl'].map((s) => document.querySelector(s)).filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
    chk(T + 'the book picture fails to load: the plain cover shows, at least 52 px high, and 8 px or more above the dialog', cv && !!bk0 && bk0.h >= 52 && oth.filter((x) => x.t >= bk0.t && x.l < bk0.r && x.r > bk0.l).every((x) => x.t - bk0.b >= 8), [cv, bk0, await o.p.evaluate(() => document.querySelector('#zybook').innerHTML.slice(0, 160))]);
    await o.c.close(); }
  // ---- all ten groups, pictures for every word that begins with its sound ----
  const { c, p, f, errs } = await open(b, w, h, ALL, { art: HEADS });
  await toHouse(p);
  const mainBefore = await p.evaluate(() => localStorage.getItem('explorer-v8'));
  // the entry
  const bk = await box(p, '#zybook'), cards = await p.evaluate(() => [...document.querySelectorAll('.taskrow.cards .node.card')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
  const others = await p.evaluate(() => ['.scene-npc', '.scene-dialog', '.dlg-name', '.dlg-ctl'].map((s) => document.querySelector(s)).filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, s: e.className }; }));
  const hit = (a, z) => !(a.r <= z.l || a.l >= z.r || a.b <= z.t || a.t >= z.b);
  chk(T + 'the entry is under the four cards, inside the window, at least 52 px high', !!bk && inside(bk, w, h) && bk.h >= 52 && bk.w >= 56 && cards.every((cd) => bk.t >= cd.b - 1), { bk, cards });
  chk(T + 'the entry shows the artists\' book', await p.evaluate(() => !!document.querySelector('#zybook img.zyb-img') && document.querySelector('#zybook img.zyb-img').getBoundingClientRect().width >= 40));
  const gapBelow = (bkx, list) => list.filter((o) => o.t >= bkx.t && o.l < bkx.r && o.r > bkx.l).map((o) => o.t - bkx.b);
  chk(T + 'the entry stands 8 px or more above the dialog\'s name and buttons', gapBelow(bk, others).every((g) => g >= 8), [bk, others]);
  chk(T + 'the entry is not under the character, his name or the buttons, and a touch reaches it', !!bk && others.every((o) => !hit({ l: bk.l, t: bk.t, r: bk.r, b: bk.b }, o)) && (await reach(p, '#zybook')), { bk, others });
  await p.click('#zybook'); await p.waitForSelector('.zy-tile'); await p.waitForTimeout(900);
  // the scene is the games room with 奶油; the way back goes to the story house
  const sc = await p.evaluate(() => ({ area: LE.scene.area(), npc: document.querySelector('.dlg-name').textContent }));
  chk(T + 'the book stands in the games room with 奶油', sc.area === 'games' && sc.npc === '奶油', sc);
  // the list of groups
  const tiles = await p.evaluate(() => [...document.querySelectorAll('.zy-tile')].map((e) => ({ g: e.dataset.group, t: e.querySelector('.zy-glyphs').textContent, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'ten groups, the glyphs of each, tiles at least 56 px', tiles.length === 10 && tiles.every((t, i) => t.t === Z.groups[i].map((id) => Z.symbols.find((s) => s.id === id).glyph).join('') && t.w >= 55.5 && t.h >= 55.5), tiles);
  chk(T + 'every tile can be reached (scrolled to when the list is longer than the room)', await p.evaluate(async () => { for (const e of document.querySelectorAll('.zy-tile')) { e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!t || !(e === t || e.contains(t))) return false; } return true; }));
  chk(T + 'the way back is reached', await reach(p, '#zyback'));
  await p.click('#zyback'); await p.waitForSelector('.taskrow.cards .node.card'); await p.waitForTimeout(800);
  const back = await p.evaluate(() => ({ area: LE.scene.area(), cards: document.querySelectorAll('.taskrow.cards .node.card').length, book: !!document.getElementById('zybook'), title: document.getElementById('title').textContent, npc: document.querySelector('.dlg-name').textContent, zy: !!document.getElementById('zy'), cls: document.body.classList.contains('zy-on') || document.body.classList.contains('pz-on') }));
  chk(T + 'the way back from the list is the story house (his room, his four cards, the entry), not the games house', back.area === 'story' && back.cards === 4 && back.book && back.title === '小熊故事屋' && back.npc === '熊熊棕棕' && !back.zy && !back.cls, back);

  // group kinds
  await p.click('#zybook'); await p.waitForSelector('.zy-tile'); await p.waitForTimeout(500);
  for (const g of [0, 7, 8, 9]) {
    await p.evaluate((i) => document.querySelector('.zy-tile[data-group="' + i + '"]').scrollIntoView({ block: 'center' }), g);
    await p.click('.zy-tile[data-group="' + g + '"]'); await p.waitForSelector('.zy-round');
    const ks = await p.evaluate(() => [...document.querySelectorAll('.zy-round')].map((e) => ({ k: e.dataset.kind, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
    const want = g >= 8 ? 'sound,pairs' : 'sound,picture,pairs';
    chk(T + 'group ' + g + ' offers ' + want + ', each at least 72 px', ks.map((x) => x.k).join() === want && ks.every((x) => x.w >= 71.5 && x.h >= 71.5), ks);
    chk(T + 'group ' + g + ': the ways to play can be reached', (await Promise.all(ks.map((x) => reach(p, '.zy-round[data-kind=' + x.k + ']')))).every(Boolean));
    chk(T + 'group ' + g + ': the title is dark on a pale base', await p.evaluate(() => { const e = document.querySelector('.zy-title'), cs = getComputedStyle(e); const m = (x) => x.match(/\d+/g).map(Number); const col = m(cs.color), bg = m(cs.backgroundColor); return col[0] < 130 && bg[0] > 230 && bg[1] > 230; }));
    chk(T + 'group ' + g + ': the pair icon stays inside its button', await p.evaluate(() => { const b = document.querySelector('.zy-round[data-kind=pairs]'), i = b.querySelector('.zy-kpair'), r = b.getBoundingClientRect(), q = i.getBoundingClientRect(); return q.left >= r.left + 2 && q.right <= r.right - 2 && q.top >= r.top && q.bottom <= r.bottom; }));
    await p.click('#zyback'); await p.waitForSelector('.zy-tile'); await p.waitForTimeout(300);
  }

  // ---- a round of sound (group 0) ----
  await p.evaluate(() => document.querySelector('.zy-tile[data-group="0"]').scrollIntoView({ block: 'center' }));
  await p.click('.zy-tile[data-group="0"]'); await p.waitForSelector('.zy-round'); await p.click('.zy-round[data-kind=sound]'); await p.waitForSelector('.zy-choice'); await p.waitForTimeout(600);
  const cs = await p.evaluate(() => [...document.querySelectorAll('.zy-choice')].map((e) => ({ s: e.dataset.symbol, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'sound: three choices, each at least 72 px, the symbol at 55 % of the card or more, all reached, the speaker reached', cs.length === 3 && cs.every((x) => x.w >= 71.5 && x.h >= 71.5) && (await bigGlyph(p, '.zy-choice')) >= 0.55 && (await Promise.all(cs.map((x) => reach(p, '.zy-choice[data-symbol="' + x.s + '"]')))).every(Boolean) && (await reach(p, '#zyspeak')), cs);
  chk(T + 'sound: the room holds the choices (inside the window)', await p.evaluate(([w2, h2]) => [...document.querySelectorAll('.zy-choice,#zyspeak,#zyback')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= w2 && r.bottom <= h2; }), [w, h]));
  let rightCount = 0, firstDone = false;
  for (let qn = 0; qn < 5; qn++) {
    const st0 = await state(p); if (st0.view !== 'play') break;
    const wrongs = await p.evaluate((a) => [...document.querySelectorAll('.zy-choice')].map((e) => e.dataset.symbol).filter((x) => x !== a), st0.answer);
    if (qn === 0) {
      await p.evaluate(() => { window.__said.length = 0; });
      await p.click('.zy-choice[data-symbol="' + wrongs[0] + '"]'); await p.waitForTimeout(500);
      chk(T + 'sound: a wrong touch changes nothing about the question and says "again"', (await state(p)).q === 0 && (await p.evaluate(() => window.__said.some((t) => /再聽一次/.test(t)))));
      await p.evaluate(() => { window.__said.length = 0; });
      await p.click('.zy-choice[data-symbol="' + wrongs[0] + '"]'); await p.waitForTimeout(900);
      chk(T + 'sound: the second wrong touch says the hand sentence and nothing is pale yet', (await p.evaluate(() => window.__said.some((t) => /一個一個看/.test(t)))) && (await p.evaluate(() => document.querySelectorAll('.zy-choice.faded').length)) === 0);
      await p.waitForTimeout(2500);
      await p.click('.zy-choice[data-symbol="' + wrongs[0] + '"]'); await p.waitForTimeout(300);
      chk(T + 'sound: the third wrong touch makes that choice pale; it takes no more touches', (await p.evaluate(() => [...document.querySelectorAll('.zy-choice.faded')].map((e) => e.dataset.symbol))).join() === wrongs[0] && await p.evaluate((s) => document.querySelector('.zy-choice[data-symbol="' + s + '"]').disabled, wrongs[0]));
      await p.click('.zy-choice[data-symbol="' + wrongs[1] + '"]'); await p.waitForTimeout(300); await p.click('.zy-choice[data-symbol="' + wrongs[1] + '"]'); await p.waitForTimeout(300);
      chk(T + 'sound: two choices always stay (the right one and one more)', (await p.evaluate(() => document.querySelectorAll('.zy-choice:not(.faded)').length)) === 2);
    }
    const asked0 = f.asked.length;
    await p.click('.zy-choice[data-symbol="' + st0.answer + '"]', { force: true }); await p.waitForTimeout(250);
    chk(T + 'sound q' + qn + ': the right one shows the symbol and its picture', await p.evaluate(() => !!document.querySelector('.zy-reveal .zy-glyph') && !!document.querySelector('.zy-reveal .zy-pic img.art')));
    await p.waitForFunction((q0) => { const s = LE.minigame.symbolsUI._state(); return s.view !== 'play' || s.q > q0; }, qn, { timeout: 12000 }).catch(() => {});
    const askedNow = f.asked.slice(asked0);
    chk(T + 'sound q' + qn + ': the symbol and its word are played (two recordings)', askedNow.includes('zy-' + st0.answer + '.mp3') && askedNow.includes('zy-' + st0.answer + '-word.mp3'), askedNow);
    rightCount++;
  }
  await p.waitForSelector('#zynext', { timeout: 10000 }); await p.waitForTimeout(1500);
  chk(T + 'sound: five questions, then the end screen', rightCount === 5);
  // the end screen
  chk(T + 'end: neither button is over the character (his face stays clear)', await p.evaluate(() => { const n2 = document.querySelector('.scene-npc'); if (!n2 || getComputedStyle(n2).display === 'none') return true; const nr = n2.getBoundingClientRect(); return ['#zyagain', '#zynext'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.right <= nr.left || r.left >= nr.right || r.bottom <= nr.top || r.top >= nr.bottom; }); }));
  chk(T + 'the dots are dark enough to see on the orange cloth (ring and fill)', await p.evaluate(() => { const rgb = (x) => x.match(/\d+/g).slice(0, 3).map(Number); const d = document.querySelector('.zy-donemark .zy-dot'), cs = getComputedStyle(d); return rgb(cs.borderTopColor).reduce((a, b) => a + b, 0) < 400 && rgb(cs.backgroundColor).reduce((a, b) => a + b, 0) < 520; }));
  const lc = await p.evaluate(() => [...document.querySelectorAll('.zy-lcard')].map((e) => ({ s: e.dataset.symbol, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'end: the four learned cards are big (60 px or more, the symbol 55 % or more), reachable', lc.length === 4 && lc.every((x) => x.w >= 59.5 && x.h >= 59.5) && (await bigGlyph(p, '.zy-lcard')) >= 0.55 && (await Promise.all(lc.map((x) => reach(p, '.zy-lcard[data-symbol="' + x.s + '"]')))).every(Boolean), lc);
  const n0 = f.asked.length; await p.click('.zy-lcard[data-symbol="' + lc[1].s + '"]'); await p.waitForTimeout(500);
  chk(T + 'end: a learned card plays its sound and its word', f.asked.slice(n0).includes('zy-' + lc[1].s + '.mp3') && f.asked.slice(n0).includes('zy-' + lc[1].s + '-word.mp3'), f.asked.slice(n0));
  const eb = { a: await box(p, '#zyagain'), n: await box(p, '#zynext') };
  chk(T + 'end: again 56 px or more and the footprints biggest, both in the window, both reached, again first (above or left of)', eb.a.w >= 56 && eb.n.w >= 64 && eb.n.w > eb.a.w && inside(eb.a, w, h) && inside(eb.n, w, h) && (await reach(p, '#zyagain')) && (await reach(p, '#zynext')) && (eb.a.r <= eb.n.l + 1 || eb.a.b <= eb.n.t + 1), eb);
  chk(T + 'end: the learned cards are not under the buttons', await p.evaluate(() => { const bs = ['#zyagain', '#zynext'].map((s) => document.querySelector(s).getBoundingClientRect()); return [...document.querySelectorAll('.zy-lcard')].every((e) => { const r = e.getBoundingClientRect(); return bs.every((q) => r.right <= q.left + 1 || r.left >= q.right - 1 || r.bottom <= q.top + 1 || r.top >= q.bottom - 1); }); }));
  // forward goes to the next way (picture), again plays the same again
  await p.click('#zyagain'); await p.waitForSelector('.zy-choice'); chk(T + 'again plays the same kind again', (await state(p)).kind === 'sound' && (await state(p)).q === 0);
  await p.click('#zyback'); await p.waitForSelector('.zy-round');

  // ---- a round of pictures (group 0) ----
  await p.click('.zy-round[data-kind=picture]'); await p.waitForSelector('.zy-choice'); await p.waitForTimeout(600);
  const pc = await p.evaluate(() => ({ n: document.querySelectorAll('.zy-choice').length, imgs: document.querySelectorAll('.zy-choice img.art').length, word: document.querySelectorAll('.zy-wordcard').length, prompt: !!document.getElementById('zyprompt') }));
  chk(T + 'picture: three picture cards, a symbol on top, and no card with a word written on it anywhere', pc.n === 3 && pc.imgs === 3 && pc.word === 0 && pc.prompt, pc);
  chk(T + 'picture: the cards are at least 72 px and all reached; the prompt symbol is 55 % or more of its card', (await Promise.all((await p.evaluate(() => [...document.querySelectorAll('.zy-choice')].map((e) => e.dataset.symbol))).map((s) => reach(p, '.zy-choice[data-symbol="' + s + '"]')))).every(Boolean) && (await p.evaluate(() => [...document.querySelectorAll('.zy-choice')].every((e) => e.getBoundingClientRect().width >= 71.5))) && (await bigGlyph(p, '#zyprompt')) >= 0.55);
  chk(T + 'picture: each picture fills 70 % or more of its card (both ways)', await p.evaluate(() => [...document.querySelectorAll('.zy-choice')].every((c) => { const r = c.getBoundingClientRect(), i = c.querySelector('img.art').getBoundingClientRect(); return i.width / r.width >= 0.7 && i.height / r.height >= 0.7; })));
  const picAnswers = [];
  for (let qn = 0; qn < 5; qn++) {
    const st0 = await state(p); if (st0.view !== 'play') break; picAnswers.push(st0.answer);
    const sy = await p.evaluate(() => [...document.querySelectorAll('.zy-choice')].map((e) => e.dataset.symbol));
    if (qn === 0) chk(T + 'picture: no two choices show the same thing (the cup and the car)', !(sy.includes('b') && sy.includes('ei')) && !(sy.includes('q') && sy.includes('ch')) && sy.every((s) => HEADS.includes(s)), sy);
    await p.click('.zy-choice[data-symbol="' + st0.answer + '"]', { force: true });
    await p.waitForFunction((q0) => { const s = LE.minigame.symbolsUI._state(); return s.view !== 'play' || s.q > q0; }, qn, { timeout: 12000 }).catch(() => {});
  }
  await p.waitForSelector('#zynext', { timeout: 10000 }); chk(T + 'picture: five questions then the end screen', picAnswers.length === 5 && picAnswers.every((a) => Z.groups[0].includes(a)), picAnswers);
  await p.waitForTimeout(1500);
  // forward goes to the pairs
  await p.click('#zynext'); await p.waitForSelector('.zy-card'); await p.waitForTimeout(500);

  // ---- a round of pairs (group 0) ----
  const cd = await p.evaluate(() => [...document.querySelectorAll('.zy-card')].map((e) => ({ u: e.dataset.uid, s: e.dataset.symbol, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'pairs: six cards, three symbols twice, each at least 64 px, reached, inside the room', cd.length === 6 && new Set(cd.map((x) => x.s)).size === 3 && cd.every((x) => x.w >= 63.5 && x.h >= 63.5) && (await Promise.all(cd.map((x) => reach(p, '.zy-card[data-uid="' + x.u + '"]')))).every(Boolean) && (await p.evaluate(([w2, h2]) => [...document.querySelectorAll('.zy-card')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= w2 && r.bottom <= h2; }), [w, h])), cd);
  const A = cd[0], mate = cd.find((x, i) => i > 0 && x.s === A.s), diff = cd.find((x) => x.s !== A.s);
  const m0 = f.asked.length;
  await p.click('.zy-card[data-uid="' + A.u + '"]'); await p.waitForTimeout(150);
  chk(T + 'pairs: a flipped card shows its symbol at 55 % or more and plays its sound', (await p.evaluate((u) => { const e = document.querySelector('.zy-card[data-uid="' + u + '"]'), g = e.querySelector('.zy-glyph'); return e.classList.contains('open') && parseFloat(getComputedStyle(g).fontSize) / e.getBoundingClientRect().height >= 0.55; }, A.u)) && f.asked.slice(m0).includes('zy-' + A.s + '.mp3'));
  const tMis = Date.now();
  await p.click('.zy-card[data-uid="' + diff.u + '"]'); await p.waitForTimeout(900);
  const third = cd.find((x) => x.s !== A.s && x.u !== diff.u);
  chk(T + 'pairs: two different cards stay open for at least a second (and no third flips meanwhile)', await p.evaluate(([a, d, t]) => document.querySelector('.zy-card[data-uid="' + a + '"]').classList.contains('open') && document.querySelector('.zy-card[data-uid="' + d + '"]').classList.contains('open') && !document.querySelector('.zy-card[data-uid="' + t + '"]').classList.contains('open'), [A.u, diff.u, third.u]));
  await p.click('.zy-card[data-uid="' + third.u + '"]', { force: true }); await p.waitForTimeout(100);
  chk(T + 'pairs: a touch on a third card while two stand open does nothing', await p.evaluate((t) => !document.querySelector('.zy-card[data-uid="' + t + '"]').classList.contains('open'), third.u));
  await p.waitForFunction(([a]) => !document.querySelector('.zy-card[data-uid="' + a + '"]').classList.contains('open'), [A.u], { timeout: 4000 });
  const turned = Date.now() - tMis; chk(T + 'pairs: they turn back after 1.2 s or more', turned >= 1150, turned);
  await p.click('.zy-card[data-uid="' + A.u + '"]'); await p.waitForTimeout(150); const m1 = f.asked.length; await p.click('.zy-card[data-uid="' + mate.u + '"]'); await p.waitForTimeout(700);
  chk(T + 'pairs: two the same stay open and play the symbol and its word', await p.evaluate(([a, m]) => ['.zy-card[data-uid="' + a + '"]', '.zy-card[data-uid="' + m + '"]'].every((q) => { const e = document.querySelector(q); return e.classList.contains('matched') && e.classList.contains('open'); }), [A.u, mate.u]) && f.asked.slice(m1).includes('zy-' + A.s + '-word.mp3'), f.asked.slice(m1));
  const rest = cd.filter((x) => x.s !== A.s);
  for (const s of [...new Set(rest.map((x) => x.s))]) { const us = rest.filter((x) => x.s === s); await p.waitForTimeout(400); await p.click('.zy-card[data-uid="' + us[0].u + '"]', { force: true }); await p.waitForTimeout(150); await p.click('.zy-card[data-uid="' + us[1].u + '"]', { force: true }); await p.waitForTimeout(500); }
  await p.waitForSelector('#zynext', { timeout: 10000 }); await p.waitForTimeout(1200);
  chk(T + 'pairs: all matched then the end screen', true);
  const eb2 = { a: await box(p, '#zyagain'), n: await box(p, '#zynext') };
  chk(T + 'end of the last way: the two buttons in the window and reached', inside(eb2.a, w, h) && inside(eb2.n, w, h) && (await reach(p, '#zyagain')) && (await reach(p, '#zynext')), eb2);
  // remembered; the last way's forward goes to the list
  const kept = await p.evaluate(() => ({ s: localStorage.getItem('explorer-symbols-v1'), main: localStorage.getItem('explorer-v8') }));
  chk(T + 'what is remembered is in its own key and the main save is as it was', !!kept.s && JSON.parse(kept.s).done.zhuyin['0'].sort().join() === 'pairs,picture,sound' && kept.main === mainBefore, kept.s);
  await p.click('#zynext'); await p.waitForSelector('.zy-tile'); await p.waitForTimeout(400);
  chk(T + 'the last way\'s forward goes to the list, and the finished group has its dot', await p.evaluate(() => document.querySelector('.zy-tile[data-group="0"] .zy-dot.on') !== null && document.querySelector('.zy-tile[data-group="1"] .zy-dot.on') === null));
  // a deep way back: group -> list -> story house
  await p.click('.zy-tile[data-group="0"]'); await p.waitForSelector('.zy-round'); await p.click('#zyback'); await p.waitForSelector('.zy-tile'); await p.click('#zyback'); await p.waitForSelector('.taskrow.cards .node.card'); await p.waitForTimeout(500);
  chk(T + 'back, back: from a group to the list to the story house', await p.evaluate(() => LE.scene.area() === 'story' && !!document.getElementById('zybook')));
  chk(T + 'no page error in the whole visit', errs.length === 0, errs);
  await c.close();

  // ---- every time a round is entered, its sentence is in the dialog and is said (the second visit too) ----
  { const o2 = await open(b, w, h, ALL, { art: HEADS }); await toHouse(o2.p); await o2.p.click('#zybook'); await o2.p.waitForSelector('.zy-tile'); await o2.p.waitForTimeout(500);
    const SENT = { sound: /碰出你聽到的注音/, picture: /哪一張圖，開頭也是這個音/, pairs: /找出兩張一樣的注音/ };
    for (let visit = 1; visit <= 2; visit++) for (const k of ['sound', 'picture', 'pairs']) {
      await o2.p.click('.zy-tile[data-group="0"]'); await o2.p.waitForSelector('.zy-round'); await o2.p.evaluate(() => { window.__said.length = 0; });
      await o2.p.click('.zy-round[data-kind=' + k + ']'); await o2.p.waitForSelector(k === 'pairs' ? '.zy-card' : '.zy-choice'); await o2.p.waitForTimeout(700);
      const t = await o2.p.evaluate(() => document.querySelector('.dlg-text').textContent), sd = await o2.p.evaluate(() => window.__said.slice());
      chk(T + 'zhuyin ' + k + ', visit ' + visit + ': the dialog shows the sentence of the round and it is said', SENT[k].test(t) && sd.some((x) => SENT[k].test(x)), { t, sd });
      await o2.p.click('#zyback'); await o2.p.waitForSelector('.zy-round'); await o2.p.click('#zyback'); await o2.p.waitForSelector('.zy-tile'); await o2.p.waitForTimeout(200);
    }
    await o2.c.close(); }
  // ---- a missing file takes its group away; a file that will not load takes it away for the visit; no picture, no picture round ----
  { const o = await open(b, w, h, [0, 1, 2], { skip: ['zy-p-word.mp3'] }); await toHouse(o.p); await o.p.click('#zybook'); await o.p.waitForSelector('.zy-tile');
    chk(T + 'one word recording missing: its whole group is not in the list (two groups are)', (await o.p.evaluate(() => [...document.querySelectorAll('.zy-tile')].map((e) => e.dataset.group))).join() === '1,2');
    await o.c.close(); }
  { const o = await open(b, w, h, [0, 1, 2], { broken: ['zy-d.mp3'] }); await toHouse(o.p); await o.p.click('#zybook'); await o.p.waitForSelector('.zy-tile');
    chk(T + 'a file on the list that will not load: all three groups are listed first', (await o.p.$$('.zy-tile')).length === 3);
    await o.p.evaluate(() => { window.__said.length = 0; }); await o.p.click('.zy-tile[data-group="1"]'); await o.p.waitForSelector('.zy-round'); await o.p.click('.zy-round[data-kind=sound]');
    await o.p.waitForSelector('.zy-tile', { timeout: 10000 }); await o.p.waitForTimeout(500);
    chk(T + 'the round does not start: back at the list, that group is gone for the visit, the others stay, no round screen', (await o.p.evaluate(() => [...document.querySelectorAll('.zy-tile')].map((e) => e.dataset.group))).join() === '0,2' && (await o.p.$('.zy-choice')) === null && (await state(o.p)).failed.join() === '1');
    chk(T + 'nothing stands in for the missing recording (no machine voice says a symbol or a word)', await o.p.evaluate(() => !window.__said.some((t) => /ㄉ|ㄊ|ㄋ|ㄌ|蛋糕|兔子|牛奶|老虎/.test(t))), await o.p.evaluate(() => window.__said));
    await o.c.close(); }
  { const o = await open(b, w, h, [0, 1, 2], { noArt: true }); await toHouse(o.p); await o.p.click('#zybook'); await o.p.waitForSelector('.zy-tile'); await o.p.click('.zy-tile[data-group="0"]'); await o.p.waitForSelector('.zy-round');
    chk(T + 'no pictures: the picture round is not offered (sound and pairs only), and a round never shows a card with a word on it', (await o.p.evaluate(() => [...document.querySelectorAll('.zy-round')].map((e) => e.dataset.kind))).join() === 'sound,pairs');
    await o.p.click('.zy-round[data-kind=sound]'); await o.p.waitForSelector('.zy-choice'); await o.p.waitForTimeout(500);
    const st1 = await state(o.p); await o.p.click('.zy-choice[data-symbol="' + st1.answer + '"]', { force: true }); await o.p.waitForTimeout(300);
    chk(T + 'no pictures: the right answer shows the symbol alone (nothing with a word on it)', await o.p.evaluate(() => !!document.querySelector('.zy-reveal .zy-glyph') && document.querySelectorAll('.zy-wordcard, .zy-reveal .zy-pic').length === 0));
    await o.c.close(); }
}

(async () => {
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(async ([w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).slice(0, 240) + ')', false); } await b.close(); }));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
