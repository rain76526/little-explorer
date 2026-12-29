'use strict';
// Browser check: the English letters book, beside the zhuyin book. A pretend set of recordings is served by the browser context (tests/helpers/zhuyin-fake.js),
// never from the folders of the game.
//  - no recordings of either: no entry; only the zhuyin ones: only the zhuyin book; only the letters: only the letters book; both: two books side by side,
//    each 52 px or more high, 8 px or more above the dialog, none over the other, both reached
//  - the list of groups (only those with every file: English 1 opens A-M groups alone), the ways to play each group (no pictures: sound and pairs)
//  - a round of sound with the three steps of a wrong answer, the recordings asked for (name then word), the pairs of a capital and its small letter, the end screen
//  - the picture round with pictures (never Fox), the letters' font set in one place, what is remembered (the zhuyin entry untouched)
// Six window sizes (320x568, 390x664, 390x844, 568x320, 844x390, 1024x768), one browser each, three at a time.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-english.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fake = require('../helpers/zhuyin-fake.js');
const C = require('../../src/minigame/symbols/content-english.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
const FIRST = [0, 1, 2, 3], SECOND = [4, 5, 6, 7], ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const HEADS = C.symbols.filter((s) => s.head).map((s) => s.id);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const KEY = 'explorer-symbols-v1';
const ZH_SAVE = JSON.stringify({ v: 1, done: { zhuyin: { 0: ['sound', 'picture'], 3: ['pairs'] } } });

// opts: zh (groups of the zhuyin recordings), en (groups of the letters' recordings), art, seedZh (put a zhuyin save in first)
async function open(b, w, h, opts) {
  opts = opts || {};
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const fz = opts.zh ? await fake.install(c, opts.zh, { book: 'zhuyin' }) : null;
  const fe = opts.en ? await fake.install(c, opts.en, { book: 'english', art: opts.art, skip: opts.skipEn, broken: opts.brokenEn }) : null;
  const p = await c.newPage(); p.setDefaultTimeout(15000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript((a) => { window.__LE_NO_OPENING = true; window.__zySeed = 11; window.__said = []; const sp = { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); } };
    try { Object.defineProperty(window, 'speechSynthesis', { value: sp, configurable: true }); } catch (e) { /* none */ }
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    if (a.seed && !sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); localStorage.setItem(a.key, a.seed); } }, { seed: opts.seedZh ? ZH_SAVE : null, key: KEY });
  await require('../helpers/seed-all.js').install(p);
  await p.goto(base); await p.waitForSelector('[data-place=story]', { state: 'attached' }); await p.waitForTimeout(600);
  return { c, p, fz, fe, errs };
}
async function toHouse(p) { await p.evaluate(() => { if (LE.scene && LE.scene.active()) LE.scene.leave(); showArea('story'); }); await p.waitForSelector('.taskrow.cards .node.card'); await p.waitForTimeout(700); }
const reach = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1) return false; const pts = [[.5, .5], [.15, .15], [.85, .15], [.15, .85], [.85, .85]]; return pts.every(([a, b]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); return t === e || (t && e.contains(t)); }); }, sel);
const box = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
const state = (p) => p.evaluate(() => LE.minigame.lettersUI._state());
const inside = (r, w, h) => !!r && r.l >= -0.5 && r.t >= -0.5 && r.r <= w + 0.5 && r.b <= h + 0.5;
const said = (p) => p.evaluate(() => window.__said.slice());
const clearSaid = (p) => p.evaluate(() => { window.__said.length = 0; });
const tiles = (p) => p.evaluate(() => [...document.querySelectorAll('.zy-tile')].map((e) => e.dataset.group));
const saveOf = (p) => p.evaluate((k) => localStorage.getItem(k), KEY);

async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  // ---- which books show ----
  { const o = await open(b, w, h, {}); await toHouse(o.p);
    chk(T + 'no recordings of either: no entry at all', (await o.p.$('#zybook')) === null && (await o.p.$('#enbook')) === null && await o.p.evaluate(() => !/字母小書|注音小書/.test(document.body.innerHTML)));
    chk(T + 'no recordings: no page error', o.errs.length === 0, o.errs); await o.c.close(); }
  { const o = await open(b, w, h, { zh: [0] }); await toHouse(o.p);
    chk(T + 'only zhuyin recordings: the zhuyin book alone', (await o.p.$('#zybook')) !== null && (await o.p.$('#enbook')) === null); await o.c.close(); }
  { const o = await open(b, w, h, { en: [0] }); await toHouse(o.p);
    chk(T + 'only letter recordings: the letters book alone', (await o.p.$('#enbook')) !== null && (await o.p.$('#zybook')) === null); await o.c.close(); }
  { const o = await open(b, w, h, { zh: [0], en: [0] }); await toHouse(o.p); await o.p.waitForTimeout(400);
    const z = await box(o.p, '#zybook'), e = await box(o.p, '#enbook');
    const others = await o.p.evaluate(() => ['.scene-npc', '.scene-dialog', '.dlg-name', '.dlg-ctl'].map((s) => document.querySelector(s)).filter(Boolean).map((x) => { const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
    const cards = await o.p.evaluate(() => [...document.querySelectorAll('.taskrow.cards .node.card')].map((x) => x.getBoundingClientRect().bottom));
    chk(T + 'two books side by side, inside the window, each 52 px or more high, under the four cards', !!z && !!e && inside(z, w, h) && inside(e, w, h) && z.h >= 52 && e.h >= 52 && z.r <= e.l + 1 && Math.abs(z.t - e.t) < 2 && cards.every((cb) => z.t >= cb - 1), { z, e });
    chk(T + 'each book stands 10 px or more above the dialog\'s name and buttons', [z, e].every((k) => others.filter((x) => x.t >= k.t && x.l < k.r && x.r > k.l).every((x) => x.t - k.b >= 10)), { z, e, others });
    chk(T + 'both books are reached by a touch and neither is over the character', (await reach(o.p, '#zybook')) && (await reach(o.p, '#enbook')) && [z, e].every((k) => others.every((x) => k.r <= x.l || k.l >= x.r || k.b <= x.t || k.t >= x.b)));
    chk(T + 'the letters book shows the artists\' book picture (40 px or more) and is named 字母小書', await o.p.evaluate(() => { const im = document.querySelector('#enbook img.zyb-img'); return !!im && im.getBoundingClientRect().width >= 40 && /icon\.en-book/.test(im.src) && document.querySelector('#enbook').getAttribute('aria-label') === '字母小書'; }));
    await o.c.close(); }

  // ---- English 1 only: the four groups A-M ----
  const o = await open(b, w, h, { zh: [0, 1], en: FIRST, seedZh: true }); const p = o.p, f = o.fe;
  await toHouse(p); const mainBefore = await p.evaluate(() => localStorage.getItem('explorer-v9'));
  await p.click('#enbook'); await p.waitForSelector('.zy-tile'); await p.waitForTimeout(800);
  const sc = await p.evaluate(() => ({ area: LE.scene.area(), npc: document.querySelector('.dlg-name').textContent, title: document.getElementById('title') && document.getElementById('title').textContent }));
  chk(T + 'the letters book stands in the games room with 奶油', sc.area === 'games' && sc.npc === '奶油', sc);
  const tl = await p.evaluate(() => [...document.querySelectorAll('.zy-tile')].map((e) => ({ g: e.dataset.group, t: e.querySelector('.zy-glyphs').textContent, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'English 1 opens the four groups A-M alone (ABF, CDHI, EJK, GLM), tiles 56 px or more; only letters, no zhuyin on the screen', tl.length === 4 && tl.map((x) => x.t).join() === 'ABF,CDHI,EJK,GLM' && tl.every((x) => x.w >= 55.5 && x.h >= 55.5) && await p.evaluate(() => !/[ㄅ-ㄩ]/.test(document.getElementById('zy').innerText)), tl);
  chk(T + 'the way back is reached', await reach(p, '#zyback'));
  chk(T + 'the letters are drawn in the font named in one place (--letter-font)', await p.evaluate(() => { const v = getComputedStyle(document.documentElement).getPropertyValue('--letter-font').trim(), g = getComputedStyle(document.querySelector('.zy-glyphs')).fontFamily; return v.length > 10 && g.replace(/["'\s]/g, '') === v.replace(/["'\s]/g, ''); }));
  await p.click('.zy-tile[data-group="0"]'); await p.waitForSelector('.zy-round');
  const ks = await p.evaluate(() => [...document.querySelectorAll('.zy-round')].map((e) => ({ k: e.dataset.kind, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, t: e.textContent })));
  chk(T + 'group 1: sound, picture and pairs (every letter has its picture), each 72 px or more, the pair icon is a capital and a small letter', ks.map((x) => x.k).join() === 'sound,picture,pairs' && ks.every((x) => x.w >= 71.5 && x.h >= 71.5) && ks[2].t === 'Aa', ks);
  chk(T + 'group 1: both ways to play are reached', (await reach(p, '.zy-round[data-kind=sound]')) && (await reach(p, '.zy-round[data-kind=picture]')) && (await reach(p, '.zy-round[data-kind=pairs]')));
  // ---- sound ----
  await p.click('.zy-round[data-kind=sound]'); await p.waitForSelector('.zy-choice'); await p.waitForTimeout(600);
  const cs = await p.evaluate(() => [...document.querySelectorAll('.zy-choice')].map((e) => ({ s: e.dataset.symbol, t: e.textContent, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'sound: three capital letters, each 72 px or more, all reached', cs.length === 3 && cs.every((x) => x.t === x.s.toUpperCase() && x.w >= 71.5 && x.h >= 71.5) && (await Promise.all(cs.map((x) => reach(p, '.zy-choice[data-symbol="' + x.s + '"]')))).every(Boolean), cs);
  let n = 0;
  for (let qn = 0; qn < 4; qn++) {
    const st0 = await state(p); if (st0.view !== 'play') break;
    const wrongs = await p.evaluate((a) => [...document.querySelectorAll('.zy-choice')].map((e) => e.dataset.symbol).filter((x) => x !== a), st0.answer);
    if (qn === 0) {
      await clearSaid(p); await p.click('.zy-choice[data-symbol="' + wrongs[0] + '"]'); await p.waitForTimeout(500);
      chk(T + 'sound: the first wrong touch says "again" and nothing else changes', (await state(p)).q === 0 && (await said(p)).some((t) => /再聽一次/.test(t)));
      await clearSaid(p); await p.click('.zy-choice[data-symbol="' + wrongs[0] + '"]'); await p.waitForTimeout(900);
      chk(T + 'sound: the second says the slow sentence and nothing is pale', (await said(p)).some((t) => /一個一個看/.test(t)) && (await p.evaluate(() => document.querySelectorAll('.zy-choice.faded').length)) === 0);
      await p.waitForTimeout(2500); await p.click('.zy-choice[data-symbol="' + wrongs[0] + '"]'); await p.waitForTimeout(300);
      chk(T + 'sound: the third makes that choice pale', (await p.evaluate(() => [...document.querySelectorAll('.zy-choice.faded')].map((e) => e.dataset.symbol))).join() === wrongs[0]);
      await p.click('.zy-choice[data-symbol="' + wrongs[1] + '"]'); await p.waitForTimeout(300); await p.click('.zy-choice[data-symbol="' + wrongs[1] + '"]'); await p.waitForTimeout(300);
      chk(T + 'sound: two choices always stay', (await p.evaluate(() => document.querySelectorAll('.zy-choice:not(.faded)').length)) === 2);
    }
    const a0 = f.asked.length;
    await p.click('.zy-choice[data-symbol="' + st0.answer + '"]', { force: true }); await p.waitForTimeout(250);
    chk(T + 'sound q' + qn + ': the right one shows the capital', await p.evaluate((a) => document.querySelector('.zy-reveal .zy-glyph').textContent === a.toUpperCase(), st0.answer));
    await p.waitForFunction((q0) => { const s = LE.minigame.lettersUI._state(); return s.view !== 'play' || s.q > q0; }, qn, { timeout: 12000 }).catch(() => {});
    const got = f.asked.slice(a0);
    chk(T + 'sound q' + qn + ': the name of the letter and then its word are played', got.includes('en-' + st0.answer + '.mp3') && got.includes('en-' + st0.answer + '-word.mp3') && got.indexOf('en-' + st0.answer + '.mp3') < got.indexOf('en-' + st0.answer + '-word.mp3'), got);
    n++;
  }
  await p.waitForSelector('#zynext', { timeout: 10000 }); await p.waitForTimeout(1200);
  chk(T + 'sound: four questions (three letters in the group), then the end screen', n === 4);
  const lc = await p.evaluate(() => [...document.querySelectorAll('.zy-lcard')].map((e) => ({ s: e.dataset.symbol, t: e.textContent, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'end: a card "Aa" for each letter of the group, 60 px or more, reached', lc.length === 3 && lc.every((x) => x.t === x.s.toUpperCase() + x.s && x.w >= 59.5 && x.h >= 59.5) && (await Promise.all(lc.map((x) => reach(p, '.zy-lcard[data-symbol="' + x.s + '"]')))).every(Boolean), lc);
  const n0 = f.asked.length; await p.click('.zy-lcard[data-symbol="' + lc[0].s + '"]'); await p.waitForTimeout(500);
  chk(T + 'end: a card plays the name and the word', f.asked.slice(n0).includes('en-' + lc[0].s + '.mp3') && f.asked.slice(n0).includes('en-' + lc[0].s + '-word.mp3'));
  chk(T + 'end: both buttons in the window, reached, not over the character', (await reach(p, '#zyagain')) && (await reach(p, '#zynext')) && await p.evaluate(() => { const nn = document.querySelector('.scene-npc'); if (!nn || getComputedStyle(nn).display === 'none') return true; const nr = nn.getBoundingClientRect(); return ['#zyagain', '#zynext'].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.right <= nr.left + nr.width * 0.5 || r.left >= nr.right - nr.width * 0.15 || r.top >= nr.bottom - nr.height * 0.2 || r.bottom <= nr.top + 1; }); }));
  const sv1 = JSON.parse(await saveOf(p)).done;
  chk(T + 'what is remembered: the letters have "sound" for group 1; the zhuyin entry is word for word what it was', JSON.stringify(sv1.english) === JSON.stringify({ 0: ['sound'] }) && JSON.stringify(sv1.zhuyin) === JSON.stringify({ 0: ['sound', 'picture'], 3: ['pairs'] }), sv1);
  // ---- picture (the pictures of A B F are the artists' own) ----
  await p.click('#zynext'); await p.waitForSelector('.zy-choice'); await p.waitForTimeout(600);
  for (let i = 0; i < 4; i++) { const st = await state(p); if (st.view !== 'play') break;
    const pc = await p.evaluate(() => ({ pic: document.querySelectorAll('.zy-choice .zy-pic img').length, prompt: document.querySelector('#zyprompt .zy-glyph').textContent, words: document.querySelectorAll('.zy-wordcard').length }));
    chk(T + 'picture q' + i + ' (A B F): a capital letter and three pictures, none with a word on it', pc.pic === 3 && pc.prompt === st.answer.toUpperCase() && pc.words === 0, pc);
    await p.click('.zy-choice[data-symbol="' + st.answer + '"]', { force: true });
    await p.waitForFunction((q0) => { const s2 = LE.minigame.lettersUI._state(); return s2.view !== 'play' || s2.q > q0; }, i, { timeout: 12000 }).catch(() => {}); }
  await p.waitForSelector('#zynext', { timeout: 10000 }); await p.waitForTimeout(800);
  // ---- pairs ----
  await p.click('#zynext'); await p.waitForSelector('.zy-card'); await p.waitForTimeout(700);
  const cards = await p.evaluate(() => [...document.querySelectorAll('.zy-card')].map((e) => ({ u: e.dataset.uid, s: e.dataset.symbol, face: e.dataset.face, t: e.querySelector('.zy-glyph').textContent, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  chk(T + 'pairs: six cards, 64 px or more; each letter once as a capital and once as a small letter', cards.length === 6 && cards.every((x) => x.w >= 63.5 && x.h >= 63.5 && (x.face === 'upper' ? x.t === x.s.toUpperCase() : x.t === x.s)) && [...new Set(cards.map((x) => x.s))].every((s) => cards.filter((x) => x.s === s).map((x) => x.face).sort().join() === 'lower,upper'), cards);
  chk(T + 'pairs: every card is reached', (await Promise.all(cards.map((x) => reach(p, '.zy-card[data-uid="' + x.u + '"]')))).every(Boolean));
  // a capital with a different small letter: they turn back after 1.2 s or more
  const s0 = cards[0].s, other = cards.find((x) => x.s !== s0 && x.face !== cards[0].face);
  await p.click('.zy-card[data-uid="' + cards[0].u + '"]'); await p.click('.zy-card[data-uid="' + other.u + '"]'); const tOpen = Date.now(); await p.waitForTimeout(500);
  chk(T + 'pairs: two different cards stay open at first', (await p.evaluate(() => document.querySelectorAll('.zy-card.open').length)) === 2);
  await p.waitForFunction(() => document.querySelectorAll('.zy-card.open').length === 0, null, { timeout: 5000 }); const shown = Date.now() - tOpen;
  chk(T + 'pairs: they turned back after at least 1.2 s (' + shown + ' ms)', shown >= 1150);
  for (const s of [...new Set(cards.map((x) => x.s))]) {
    const two = cards.filter((x) => x.s === s); const a1 = f.asked.length;
    await p.click('.zy-card[data-uid="' + two[0].u + '"]'); await p.click('.zy-card[data-uid="' + two[1].u + '"]'); await p.waitForTimeout(300);
    chk(T + 'pairs: ' + s.toUpperCase() + ' and ' + s + ' match and are told', await p.evaluate((u) => document.querySelector('.zy-card[data-uid="' + u + '"]').classList.contains('matched'), two[0].u));
    await p.waitForTimeout(1800);
    chk(T + 'pairs: the name and the word of ' + s.toUpperCase() + ' were played', f.asked.slice(a1).includes('en-' + s + '.mp3') && f.asked.slice(a1).includes('en-' + s + '-word.mp3'), f.asked.slice(a1));
  }
  await p.waitForSelector('#zynext', { timeout: 10000 }); await p.waitForTimeout(800);
  chk(T + 'pairs: all matched, the end screen says the group is done (奶油\'s sentence)', (await said(p)).some((t) => /這一組字母，你都認識了/.test(t)));
  const sv2 = JSON.parse(await saveOf(p)).done;
  chk(T + 'remembered: the letters group 1 has all three; the zhuyin entry is still word for word what it was', JSON.stringify(sv2.english) === JSON.stringify({ 0: ['sound', 'picture', 'pairs'] }) && JSON.stringify(sv2.zhuyin) === JSON.stringify({ 0: ['sound', 'picture'], 3: ['pairs'] }), sv2);
  chk(T + 'the main save, coins, stars and gems are not touched', (await p.evaluate(() => localStorage.getItem('explorer-v9'))) === mainBefore);
  chk(T + 'no page error in a whole visit', o.errs.length === 0, o.errs);
  // the way back from the list goes to the story house, with both books
  await p.click('#zyback'); await p.waitForSelector('.zy-round'); await p.click('#zyback'); await p.waitForSelector('.zy-tile'); await p.click('#zyback'); await p.waitForSelector('.taskrow.cards .node.card'); await p.waitForTimeout(800);
  chk(T + 'the way back is the story house with the two books', await p.evaluate(() => LE.scene.area() === 'story' && !!document.getElementById('zybook') && !!document.getElementById('enbook') && !document.getElementById('zy')));
  await o.c.close();

  // ---- English 2 only: N-Z; the picture round; Fox is never asked ----
  { const q = await open(b, w, h, { en: SECOND, art: HEADS }); await toHouse(q.p); await q.p.click('#enbook'); await q.p.waitForSelector('.zy-tile'); await q.p.waitForTimeout(500);
    chk(T + 'English 2 opens the four groups N-Z alone', (await tiles(q.p)).join() === '4,5,6,7' && (await q.p.evaluate(() => [...document.querySelectorAll('.zy-glyphs')].map((e) => e.textContent).join())) === 'NOP,QRS,TUWX,VYZ');
    await q.p.evaluate(() => document.querySelector('.zy-tile[data-group="6"]').scrollIntoView({ block: 'center' })); await q.p.click('.zy-tile[data-group="6"]'); await q.p.waitForSelector('.zy-round');
    chk(T + 'with pictures, the group T U W X offers sound, picture and pairs', (await q.p.evaluate(() => [...document.querySelectorAll('.zy-round')].map((e) => e.dataset.kind))).join() === 'sound,picture,pairs');
    await q.p.click('.zy-round[data-kind=picture]'); await q.p.waitForSelector('.zy-choice'); await q.p.waitForTimeout(600);
    const asked = [];
    for (let i = 0; i < 3; i++) { const st = await state(q.p); if (st.view !== 'play') break; asked.push(st.answer);
      const pc = await q.p.evaluate(() => ({ pic: document.querySelectorAll('.zy-choice .zy-pic img').length, prompt: document.querySelector('#zyprompt .zy-glyph').textContent }));
      chk(T + 'picture q' + i + ': a capital letter to listen to and three pictures to choose (no word written on a card)', pc.pic === 3 && pc.prompt === st.answer.toUpperCase() && (await q.p.evaluate(() => document.querySelectorAll('.zy-wordcard').length)) === 0, pc);
      await q.p.click('.zy-choice[data-symbol="' + st.answer + '"]', { force: true });
      await q.p.waitForFunction((q0) => { const s = LE.minigame.lettersUI._state(); return s.view !== 'play' || s.q > q0; }, i, { timeout: 12000 }).catch(() => {}); }
    chk(T + 'picture: Fox (X) is never asked', !asked.includes('x'), asked);
    chk(T + 'no page error with the second file', q.errs.length === 0, q.errs); await q.c.close(); }

  // ---- every time a round is entered, its sentence is in the dialog and is said (the second visit too) ----
  { const q = await open(b, w, h, { en: ALL }); await toHouse(q.p); await q.p.click('#enbook'); await q.p.waitForSelector('.zy-tile'); await q.p.waitForTimeout(500);
    const SENT = { sound: /碰出你聽到的字母/, picture: /它的圖是哪一張/, pairs: /大字母和小字母是一家人/ };
    for (const g of [0, 6]) for (let visit = 1; visit <= 2; visit++) for (const k of ['sound', 'picture', 'pairs']) {
      await q.p.evaluate((i) => document.querySelector('.zy-tile[data-group="' + i + '"]').scrollIntoView({ block: 'center' }), g);
      await q.p.click('.zy-tile[data-group="' + g + '"]'); await q.p.waitForSelector('.zy-round'); await clearSaid(q.p);
      await q.p.click('.zy-round[data-kind=' + k + ']'); await q.p.waitForSelector(k === 'pairs' ? '.zy-card' : '.zy-choice'); await q.p.waitForTimeout(700);
      const t = await q.p.evaluate(() => document.querySelector('.dlg-text').textContent), sd = await said(q.p);
      chk(T + 'group ' + (g + 1) + ' ' + k + ', visit ' + visit + ': the dialog shows the sentence of the round and it is said', SENT[k].test(t) && sd.some((x) => SENT[k].test(x)), { t, sd });
      await q.p.click('#zyback'); await q.p.waitForSelector('.zy-round'); await q.p.click('#zyback'); await q.p.waitForSelector('.zy-tile'); await q.p.waitForTimeout(200);
    }
    await q.c.close(); }

  // ---- a missing file takes its group away; a file that will not load takes it for the visit; no picture, no picture round ----
  { const q = await open(b, w, h, { en: [0, 1, 2], skipEn: ['en-e-word.mp3'] }); await toHouse(q.p); await q.p.click('#enbook'); await q.p.waitForSelector('.zy-tile');
    chk(T + 'one word recording missing: its whole group (E J K) is not in the list', (await tiles(q.p)).join() === '0,1', await tiles(q.p)); await q.c.close(); }
  { const q = await open(b, w, h, { en: [0, 1, 2], brokenEn: ['en-d.mp3'] }); await toHouse(q.p); await q.p.click('#enbook'); await q.p.waitForSelector('.zy-tile');
    await clearSaid(q.p); await q.p.click('.zy-tile[data-group="1"]'); await q.p.waitForSelector('.zy-round'); await q.p.click('.zy-round[data-kind=sound]');
    await q.p.waitForSelector('.zy-tile', { timeout: 10000 }); await q.p.waitForTimeout(500);
    chk(T + 'a file that will not load: back at the list, that group gone for the visit, the others stay, no machine voice says a letter or word', (await tiles(q.p)).join() === '0,2' && !(await said(q.p)).some((t) => /^[A-Z]$|Dog|Egg|Goat/.test(t)), [await tiles(q.p), await said(q.p)]); await q.c.close(); }
}

(async () => {
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(async ([w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran', false, String(e).slice(0, 300)); } await b.close(); }));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
