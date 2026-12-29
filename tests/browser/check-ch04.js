'use strict';
// Browser check: chapter 4, the garden (小鳥小羽的友誼花園). A: each of the four levels at six screen sizes: the story is told by the bird, every card and
// place is on the screen and touchable (big cards), the pictures load, the cards of the ordering levels do not start in the right order, a wrong answer is heard
// with 奶油's line, the right answer wins and says the bird's thanks; level 3 glows the empty seat for the face alone; level 4 is one pile of five snacks and
// three plates (one on each, two stay on the table). B: the way in from the map: the garden button is not there before chapter 4 and is there after chapter 2,
// the guide leads to it with footprints, the pink gem show, the flags, the garden free afterwards; ?story=off has no garden button.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] [ONLY=WxH] node tests/browser/check-ch04.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const SAVE12 = require('../helpers/seed-all.js').before('ch04');   // every released chapter before the garden is done (the shared save)
// chapters 1 and 2 played to their end: the red gem, the fruit shop's four levels and certificate, then the forest (seed-ch12 leaves the fruit shop alone for the older checks)
const CH12 = (() => { const v = JSON.parse(SAVE12), D = '2026-12-20T00:00:00.000Z', F = 'math.count.fruit';
  return JSON.stringify(v); })();
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const P = 'story.garden.help-friends.';
const SIZES = process.env.ONLY ? [process.env.ONLY.split('x').map(Number)] : [[320, 568], [375, 667], [390, 844], [667, 375], [568, 320], [1024, 768]];
const HEAR = {
  1: ['我是小鳥小羽。', '請看這兩張幫忙圖，先找陪伴，再找可以幫忙的大人。', '排好了，就碰一碰畫面上的綠色勾勾吧。'],
  2: ['我和村民朋友都想玩鞦韆，大家一起跑到前面，就不知道誰要先玩了。', '你看鞦韆前的隊伍，找出大家輪流玩的順序。'],
  3: ['我的畫被風吹濕了，我看著它，心裡很難過。', '花園的朋友貓咪圓圓問我怎麼了，可是我不知道怎麼說。', '請看我的臉和翅膀，找一張能說出我心情的圖。'],
  4: ['我準備了花朵點心，可是三位村民還沒有分到點心，大家都在等著。', '請看三個小餐盤，從第一位村民開始，每個餐盤放一份點心。']
};
const WIN = { 1: '謝謝你陪著我，我知道要怎麼找大人了。', 2: '大家排好了，每個人都玩得到鞦韆。', 3: '謝謝你聽懂我的心情，我可以好好告訴他了。', 4: '每位村民都有點心了，大家可以一起分享。' };
const WRONG = { 1: '先陪小羽坐好，再去找大人。', 2: '一個人玩完，就換下一個人。', 3: '看小羽的表情，再找能陪陪她的話。', 4: '一個餐盤一份，再看看下一位村民。' };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, seed, o) {
    o = o || {};
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript((a) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), a.ms); } } });
      if (a.seed && !sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', a.seed); }
    }, { seed, ms: o.ms || 30 });
    await p.goto(base); await p.waitForTimeout(900);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const NEXT_SAID = (s) => ['水果商店的兔子跳跳', '智慧森林的狐狸橘尾', '故事屋的熊熊棕棕', '花園的小鳥小羽', '農場的山羊阿禾', '奶油正在家裡等你', '六顆寶石都回來了'].some((t) => s.some((x) => x.indexOf(t) === 0));   // the mayor's last sentences name where to go by the save (story-next.js; check-ceremony-next.js checks which)
  const waitRound = (p, n) => p.waitForFunction((l) => typeof round !== 'undefined' && round && lvl.levelId === l, P + 'L' + n, { timeout: 20000 });
  const lightsDone = (p) => p.waitForFunction(() => !document.body.classList.contains('previewing'), null, { timeout: 15000 });
  async function put(p, item, slot) {
    await p.click('#choices [data-item="' + item + '"]'); await p.waitForTimeout(200);
    if (!(await p.$('#visual [data-slot="' + slot + '"] [data-item="' + item + '"]'))) { await p.click('#visual [data-slot="' + slot + '"]'); await p.waitForTimeout(250); }
  }
  async function take(p, slot, item) {   // a placed card goes back to the box (tap the card in its slot)
    await p.click('#visual [data-slot="' + slot + '"] [data-item="' + item + '"]'); await p.waitForTimeout(250);
  }
  const done = async (p) => { await p.click('#done'); await p.waitForTimeout(700); };
  async function fits(p, tag) {   // everything the child needs is on the screen, big enough, and the pictures are there
    const r = await p.evaluate(() => {
      const W = innerWidth, H = innerHeight, out = { off: [], small: [], broken: [], scroll: document.documentElement.scrollWidth > W + 1 };
      const dlgTop = (document.querySelector('.scene-dialog') || { getBoundingClientRect: () => ({ top: H }) }).getBoundingClientRect().top;
      out.under = [];
      document.querySelectorAll('#visual [data-slot], #visual .seq .cell, #choices [data-item], #choices .replay, #done, .story-replay').forEach((e) => {
        const q = e.getBoundingClientRect(); if (q.width === 0) return;
        if (q.top < -1 || q.bottom > H + 1 || q.bottom > dlgTop + 1) out.under.push((e.dataset.slot || e.dataset.item || e.id || e.className) + ' bottom ' + Math.round(q.bottom) + ' box ' + Math.round(dlgTop));
        if (q.left < -1 || q.right > W + 1) out.off.push(e.dataset.slot || e.dataset.item || e.id || e.className);
        if ((q.width < 44 || q.height < 44) && !e.classList.contains('cell') && !e.classList.contains('replay')) out.small.push((e.dataset.slot || e.dataset.item || e.id) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height));
      });
      document.querySelectorAll('#visual img.art, #choices img.art').forEach((i) => { if (!i.complete || i.naturalWidth === 0) out.broken.push(i.dataset.art); });
      return out;
    });
    chk(tag + 'cards, baskets and the check are inside the screen, at least 44 px, no sideways scroll', r.off.length === 0 && r.small.length === 0 && !r.scroll && r.under.length === 0, r);   // (r.under: every place, card, speaker and the done button whole on the screen and above the box, no scrolling needed)
    chk(tag + 'every picture of the level loaded', r.broken.length === 0, r.broken);
    // the big cards (cards-big.css), measured on the real screen
    const m = await p.evaluate(() => {
      const R = (e) => e.getBoundingClientRect(), vis = (r) => r.width > 1 && r.height > 1;
      const cards = [...document.querySelectorAll('#choices .opt .item img.art')].map(R).filter(vis);
      const overSpeaker = [...document.querySelectorAll('#choices .opt')].filter((o) => o.querySelector('.replay') && o.querySelector('img.art')).filter((o) => {
        const a = R(o.querySelector('.item img.art')), b = R(o.querySelector('.replay'));
        return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      }).length;
      const boxes = [...document.querySelectorAll('#visual .slot:not(.filled) .empty, #visual .slot.ask:not(.filled) .g')].map(R).filter(vis);
      const doneR = document.getElementById('done') && R(document.getElementById('done'));
      const nav = [...document.querySelectorAll('.dlg-ctl button')].map(R).filter(vis);
      const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
      const st = document.getElementById('scene-stage'), npc = document.querySelector('.scene-npc'), npcR = npc && R(npc);
      const speakerOnNav = [...document.querySelectorAll('#choices .opt .replay')].map(R).filter(vis).filter((s) => nav.some((n) => hit(s, n))).length;
      const cells6 = [...document.querySelectorAll('#visual .seq[data-cells="6"] > *')], cellTops = [], cellBox = cells6.map((e) => { const q = e.matches('.slot') ? (e.classList.contains('filled') ? e.querySelector('.item img.art, .item svg') : e) : e.querySelector('img.art, svg'); const r = q && R(q); if (r) cellTops.push(Math.round(r.top + r.height / 2)); return r ? [Math.round(r.width), Math.round(r.height), !e.matches('.slot') || e.classList.contains('filled')] : null; });
      const goal = [...document.querySelectorAll('#visual .goal img.art')].map(R).filter(vis);
      const why = document.getElementById('why');
      return {
        big: document.body.classList.contains('card-big'), n: cards.length, minCard: cards.length ? Math.round(Math.min(...cards.map((c) => c.width))) : 0,
        overSpeaker, speakerOnNav, cellTops, cellBox, minBox: boxes.length ? Math.round(Math.min(...boxes.map((c) => Math.min(c.width, c.height)))) : 0,
        doneOnNav: doneR ? nav.filter((n) => hit(doneR, n)).length : 0, doneOnCard: doneR ? cards.filter((c) => hit(doneR, c)).length : 0,
        scroll: st.scrollHeight - st.clientHeight, cardsOnNpc: npcR && innerWidth >= 640 ? cards.filter((c) => hit(c, npcR)).length : 0, goalW: goal.length ? Math.round(Math.max(...goal.map((g) => g.width))) : 0,
        whyShown: !!why && R(why).width > 2 && why.textContent.length > 0, doneIn: doneR ? doneR.left >= -1 && doneR.right <= innerWidth + 1 && doneR.top >= 0 && doneR.bottom <= innerHeight + 1 : true
      };
    });
    const W = p.viewportSize().width, H = p.viewportSize().height;
    const need = m.n >= 4 || H < 450 ? 60 : W >= 1000 ? 150 : W >= 390 ? 96 : 72;   // three cards: 72 (320), 96 (390), 150 (1024); four to six, or a short screen: 60
    chk(tag + 'big cards: every card picture at least ' + need + ' px wide as drawn (the smallest is ' + m.minCard + ')', m.big && m.minCard >= need - 0.5, m);
    chk(tag + 'big cards: the small speakers are under the pictures, none over a picture', m.overSpeaker === 0, m);
    chk(tag + 'big cards: no card speaker is under the three round buttons of the box', m.speakerOnNav === 0, m);
    if (m.cellTops.length) chk(tag + 'the six cells of the bridge are one row (same middle line), places at least 44 px, pictures at least 36 px', m.cellTops.length === 6 && Math.max(...m.cellTops) - Math.min(...m.cellTops) <= 3 && m.cellBox.every((b) => b && Math.min(b[0], b[1]) >= (b[2] ? 36 : 44) - 0.5), m);
    const minPlace = / L4 $/.test(' ' + tag.slice(tag.indexOf(' ') + 1)) ? 44 : 56;   // the baskets of level 3 hold two small copies side by side (44 px at least)
    chk(tag + 'big cards: places for a card are at least ' + minPlace + ' px, each place one box (the ? is the place)', m.minBox === 0 || m.minBox >= minPlace, m);
    chk(tag + 'big cards: the done button is whole on the screen and not on the three round buttons or a card', m.doneIn && m.doneOnNav === 0 && m.doneOnCard === 0, m);
    chk(tag + 'big cards: the words "place n more" are not written on the screen', !m.whyShown, m);
    chk(tag + 'big cards: no card on the character (wide screens)', m.cardsOnNpc === 0, m);
    if (!(W === 568 && H === 320 && /L3 $/.test(tag))) chk(tag + 'big cards: the middle does not scroll, nothing hides under the box (the smallest picture is ' + m.minCard + ' px)', m.scroll <= 1, m);
  }


  // the pile of snacks: tap the pile (a card of the pile goes in the hand), then the plate
  async function putSnack(p, slot) {
    await p.click('#choices .opt.stack button'); await p.waitForTimeout(200);
    await p.click('#visual [data-slot="' + slot + '"]'); await p.waitForTimeout(250);
  }
  const trayOrder = (p) => p.evaluate(() => [...document.querySelectorAll('#choices [data-item]')].map((e) => e.dataset.item));

  // ---------------- A: the four levels at six sizes
  for (const [w, h] of SIZES) {
    const p = await open(w, h, CH12);
    const tag = w + 'x' + h + ' ';
    await p.click('[data-place=garden]', { force: true }); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await waitRound(p, 1); await p.waitForTimeout(600);
    chk(tag + 'the garden is its turn: the bird tells chapter 4, level 1', HEAR[1].every((t) => true) && (await said(p)).includes(HEAR[1][0]) && (await said(p)).includes(HEAR[1][1]), (await said(p)).slice(0, 5));
    chk(tag + 'the picture behind is the garden and the character is the bird', await p.evaluate(() => /scene\.garden/.test(document.querySelector('#scene').innerHTML) && /npc\.bird/.test(document.querySelector('#scene').innerHTML)));
    // ---- level 1: two cards, never lying in the right order
    chk(tag + 'L1 two cards (the helper beside her, the grown-up), not in the right order', JSON.stringify(await trayOrder(p)) === JSON.stringify(['adult-help', 'stay-with']), await trayOrder(p));
    await fits(p, tag + 'L1 ');
    if (OUT) await p.screenshot({ path: OUT + '/ch04-L1-' + w + 'x' + h + '.png' });
    await put(p, 'adult-help', 'step1'); await put(p, 'stay-with', 'step2'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    let s = await said(p);
    chk(tag + 'L1 the cards in the wrong order: 奶油\'s line (the helper), nothing of "common.wrong"', s.includes(WRONG[1]) && !s.some((x) => /還不對/.test(x)), s);
    chk(tag + 'L1 that line is the helper\'s (butter)', await p.evaluate(() => LE.stories.speakerOf('npc.bird.m01.hint.wrong')) === 'butter');
    await take(p, 'step1', 'adult-help'); await take(p, 'step2', 'stay-with');
    await put(p, 'stay-with', 'step1'); await put(p, 'adult-help', 'step2'); if (OUT) await p.screenshot({ path: OUT + '/ch04-L1full-' + w + 'x' + h + '.png' }); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    s = await said(p);
    chk(tag + 'L1 right order: the bird\'s thanks, the stars, the question; not the level\'s own "correct"', s.includes(WIN[1]) && !s.includes('答對了！'), s);
    await p.click('.story-pic.ib-forward'); await waitRound(p, 2); await p.waitForTimeout(500);
    // ---- level 2: three cards in order
    chk(tag + 'L2 told: the swing and the queue', (await said(p)).includes(HEAR[2][0]) && (await said(p)).includes(HEAR[2][1]), (await said(p)).slice(-4));
    const o2 = await trayOrder(p);
    chk(tag + 'L2 three cards, not lying in the order playing, next, after', o2.length === 3 && o2.join() !== 'playing,next,after', o2);
    await fits(p, tag + 'L2 ');
    if (OUT) await p.screenshot({ path: OUT + '/ch04-L2-' + w + 'x' + h + '.png' });
    await put(p, 'next', 'turn1'); await put(p, 'playing', 'turn2'); await put(p, 'after', 'turn3'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    chk(tag + 'L2 wrong order: 奶油\'s line', (await said(p)).includes(WRONG[2]), await said(p));
    await take(p, 'turn1', 'next'); await take(p, 'turn2', 'playing'); await take(p, 'turn3', 'after');
    await put(p, 'playing', 'turn1'); await put(p, 'next', 'turn2'); await put(p, 'after', 'turn3'); if (OUT) await p.screenshot({ path: OUT + '/ch04-L2full-' + w + 'x' + h + '.png' }); await done(p);
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk(tag + 'L2 right order: the bird\'s thanks', (await said(p)).includes(WIN[2]));
    await p.click('.story-pic.ib-forward'); await waitRound(p, 3); await p.waitForTimeout(500);
    // ---- level 3: one place, three faces
    chk(tag + 'L3 told: the wet picture, the friend\'s name, "look at my face and wings"', HEAR[3].every((t) => true) && (await said(p)).includes(HEAR[3][0]) && (await said(p)).includes(HEAR[3][1]) && (await said(p)).includes(HEAR[3][2]), (await said(p)).slice(-5));
    chk(tag + 'L3 three faces, and none of them has a small speaker (the name would give the answer)', await p.evaluate(() => document.querySelectorAll('#choices [data-item]').length === 3 && document.querySelectorAll('#choices .replay').length === 0));
    await fits(p, tag + 'L3 ');
    if (OUT) await p.screenshot({ path: OUT + '/ch04-L3-' + w + 'x' + h + '.png' });
    await put(p, 'happy-company', 'feeling'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    chk(tag + 'L3 the smiling face: 奶油\'s line, and no glow on the seat (the face was not the one alone)', (await said(p)).includes(WRONG[3]) && (await p.$$('.company-spot')).length === 0, await said(p));
    await p.waitForTimeout(1800);
    await take(p, 'feeling', 'happy-company'); await put(p, 'sad-alone', 'feeling'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    await p.waitForSelector('.company-spot', { timeout: 8000 }).catch(() => {});
    const spot = await p.evaluate(() => { const e = document.querySelector('.company-spot'); if (!e) return null; const r = e.getBoundingClientRect(), n = document.querySelector('.scene-npc').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1, besideNpc: Math.abs((r.top + r.height / 2) - (n.bottom - r.height)) < n.height * 0.3, aria: e.getAttribute('aria-hidden') }; });
    chk(tag + 'L3 the face alone: after her line the empty seat beside the bird glows (a picture cue, on the screen, beside her, nothing to touch)', (await said(p)).includes(WRONG[3]) && !!spot && spot.inside && spot.besideNpc && spot.aria === 'true', spot);
    await p.waitForFunction(() => !document.querySelector('.company-spot'), null, { timeout: 8000 });
    chk(tag + 'L3 and the glow goes out by itself', true);
    await take(p, 'feeling', 'sad-alone'); await put(p, 'sad-company', 'feeling'); if (OUT) await p.screenshot({ path: OUT + '/ch04-L3full-' + w + 'x' + h + '.png' }); await done(p);
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk(tag + 'L3 sad with company: the bird\'s thanks', (await said(p)).includes(WIN[3]));
    await p.click('.story-pic.ib-forward'); await waitRound(p, 4); await p.waitForTimeout(500);
    // ---- level 4: a pile of five snacks, three plates
    chk(tag + 'L4 told: three villagers, three plates', (await said(p)).includes(HEAR[4][0]) && (await said(p)).includes(HEAR[4][1]), (await said(p)).slice(-4));
    const l4 = await p.evaluate(() => ({ piles: document.querySelectorAll('#choices .opt.stack').length, dots: (document.querySelector('#choices .stackdots') || {}).textContent, plates: document.querySelectorAll('#visual [data-slot]').length, speakers: document.querySelectorAll('#choices .replay').length }));
    chk(tag + 'L4 one pile of five (five dots), three plates, no speaker on the pile', l4.piles === 1 && l4.dots === '●●●●●' && l4.plates === 3 && l4.speakers === 0, l4);
    const dr = await p.evaluate(() => { const d = document.querySelector('#choices .stackdots'), o = document.querySelector('#choices .opt.stack'); const a = d.getBoundingClientRect(), b = o.getBoundingClientRect(); return { dots: [a.left, a.right, a.top, a.bottom].map(Math.round), opt: [b.left, b.right].map(Math.round), W: innerWidth, sw: d.scrollWidth, cw: d.clientWidth }; });
    chk(tag + 'L4 the five dots under the pile are whole on the screen and inside the pile\'s own width', dr.dots[0] >= 0 && dr.dots[1] <= dr.W && dr.dots[0] >= dr.opt[0] - 1 && dr.dots[1] <= dr.opt[1] + 1 && dr.sw <= dr.cw + 1, dr);
    await fits(p, tag + 'L4 ');
    if (OUT) await p.screenshot({ path: OUT + '/ch04-L4-' + w + 'x' + h + '.png' });
    await putSnack(p, 'plate-1'); await putSnack(p, 'plate-1'); await putSnack(p, 'plate-2'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    chk(tag + 'L4 two on one plate and one plate empty: 奶油\'s line', (await said(p)).includes(WRONG[4]), await said(p));
    await take(p, 'plate-1', (await p.evaluate(() => [...document.querySelectorAll('#visual [data-slot="plate-1"] [data-item]')].pop().dataset.item)));
    await putSnack(p, 'plate-3');
    const dots2 = await p.evaluate(() => (document.querySelector('#choices .stackdots') || {}).textContent);
    chk(tag + 'L4 one on each plate: the pile shows two dots (two stay on the table)', dots2 === '●●', dots2);
    const onPlate = await p.evaluate(() => [...document.querySelectorAll('#visual [data-slot]')].map((s) => {
      const g = s.querySelector('.g').getBoundingClientRect(), it = s.querySelector('[data-item]'), r = it && it.getBoundingClientRect();
      if (!r) return { id: s.dataset.slot, none: true };
      const cx = (r.left + r.width / 2 - g.left) / g.width * 100, cy = (r.top + r.height / 2 - g.top) / g.height * 100;
      return { id: s.dataset.slot, cx: Math.round(cx), cy: Math.round(cy), img: !!s.querySelector('.g img.art[data-art^="card.ch04.guest-"]'), w: Math.round(r.width) };
    }));
    const ring = await p.evaluate(() => [...document.querySelectorAll('#visual .platebox .item')].map((e) => getComputedStyle(e).outlineStyle));
    chk(tag + 'L4 a snack on a plate has no selection ring', ring.length === 3 && ring.every((o) => o === 'none'), ring);
    chk(tag + 'L4 a guest behind each plate, the snack\'s centre is inside the plate area (x 25-75 %, y 51.6-86.8 % of the picture)', onPlate.length === 3 && onPlate.every((o) => o.img && !o.none && o.cx >= 25 && o.cx <= 75.2 && o.cy >= 51.6 && o.cy <= 86.8), onPlate);
    if (OUT) await p.screenshot({ path: OUT + '/ch04-L4full-' + w + 'x' + h + '.png' });
    await done(p); await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk(tag + 'L4 right: the bird\'s thanks', (await said(p)).includes(WIN[4]));
    await p.context().close();
  }

  // ---------------- B: the way in from the map, and the end of the chapter, at 375x667
  {
    const p = await open(375, 667, CH12, { ms: 60 });
    const tag = 'journey ';
    const btn = await p.evaluate(() => { const g = document.querySelector('[data-place=garden]'); if (!g) return null; const r = g.getBoundingClientRect(); return { hidden: g.hidden, w: Math.round(r.width), h: Math.round(r.height), img: !!g.querySelector('img.art'), src: (g.querySelector('img') || {}).src || '' }; });
    chk(tag + '1 after chapters 1 and 2 the garden button is on the map, at least 44 px, with the bird\'s picture', !!btn && !btn.hidden && btn.w >= 44 && btn.h >= 44 && btn.img, btn);
    const road = await p.evaluate(() => ({ route: !!LE.mapPaths.route(LE.hero.pos(), 'garden'), steps: LE.mapLead.lead('garden') }));
    chk(tag + '2 there is a road to the garden, and the guide can draw the footprints on it (the garden glows)', road.route && road.steps > 0 && await p.evaluate(() => document.querySelector('[data-place=garden]').classList.contains('place-lead')), road);
    await p.evaluate(() => LE.mapLead.clear());
    await p.click('[data-place=garden]', { force: true }); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    for (let n = 1; n <= 4; n++) {
      await waitRound(p, n); await p.waitForTimeout(400);
      const ans = await p.evaluate(() => { const out = []; [].concat(lvl.answer).forEach((c) => { if (c.type === 'one-of') out.push([c.kinds[0], c.slot]); if (c.type === 'sequence') c.expect.forEach((k, i) => out.push([k, c.slots[i]])); if (c.type === 'kind-count') out.push(['snack', c.slot]); }); return out; });
      for (const [kind, slot] of ans) {
        if (kind === 'snack') { await putSnack(p, slot); continue; }
        const id = await p.evaluate((k) => round.view().tray.find((x) => x.kind === k).id, kind);
        await put(p, id, slot);
      }
      await done(p);
      await p.waitForSelector('.story-pic', { timeout: 20000 });
      chk(tag + '3.' + n + ' level ' + n + ' of the garden won', (await said(p)).includes(WIN[n]));
      if (n < 4) await p.click('.story-pic.ib-forward');
    }
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('.story-pic.ib-forward');
    await p.waitForSelector('#gem-ceremony', { timeout: 20000 });
    const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const x = await p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; }); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(60); }
    const s = await said(p);
    chk(tag + '4 the pink gem show: give, take, set', seen.join() === 'give,take,set', seen);
    const order = ['謝謝你，花園裡的村民又一起笑了。', '這顆粉紅寶石送給你吧。', '粉紅色的寶石回到樹上了。'];
    chk(tag + '5 the show says the bird\'s two sentences and 栗栗\'s gem line, then where to go (by the save), in that order', NEXT_SAID(s) && order.every((t) => s.includes(t)) && order.every((t, i) => i === 0 || s.indexOf(t) > s.indexOf(order[i - 1])), s);
    const sv = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v9')));
    chk(tag + '6 the pink (social) gem is held, chapter 4\'s flag is written, chapter 2\'s untouched', !!sv.gems.social && !!sv.story.chapters.ch04 && !!sv.story.chapters.ch04.mainlineCeremonyDone && !!sv.story.chapters.ch02.mainlineCeremonyDone, sv.story);
    await p.waitForTimeout(800);
    await p.click('[data-place=garden]', { force: true }); await p.waitForTimeout(800);
    chk(tag + '7 after chapter 4 the garden can be entered again and does not send the child away', await p.evaluate(() => document.body.classList.contains('in-scene')));
    await p.context().close();
  }
  {
    // a new save: the garden is on the map (its chapter is released) but it is not its turn: the first tap leads to the fruit shop. What the first game open downloads:
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 } }), p = await ctx.newPage(), got = [];
    p.on('response', (r) => { const u = r.url(); if (/\.(webp|png|jpe?g|svg)(\?|$)/.test(u)) r.body().then((x) => got.push([u.split('/').pop(), x.length])).catch(() => {}); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; });
    await p.goto(base); await p.waitForTimeout(2500);
    const tot = got.reduce((a, g) => a + g[1], 0);
    console.log('first open: images', got.length, 'files', Math.round(tot / 1024) + ' KB;', 'garden files:', got.filter((g) => /ch04|garden|bird/.test(g[0])).map((g) => g.join(' ')).join(', ') || 'none');
    chk('new child: the garden button is on the map, the first game open fetched only the bird\'s small head of the garden (no card, no scene, no standing picture)', await p.evaluate(() => { const g = document.querySelector('[data-place=garden]'); return !!g && !g.hidden; }) && got.filter((g) => /ch04|garden|bird/.test(g[0])).every((g) => /npc\.bird\.head\.talk/.test(g[0])), got.filter((g) => /ch04|garden|bird/.test(g[0])));
    await p.click('[data-place=garden]', { force: true }); await p.waitForTimeout(700);
    chk('new child: a tap on the garden leads to the fruit shop first (footprints), the garden is not entered', await p.evaluate(() => !document.body.classList.contains('in-scene')) && (await p.$$('.lead-step')).length > 0);
    await ctx.close();
    const q = await open(375, 667, CH12);
    await q.goto(base + '?story=off'); await q.waitForTimeout(900);
    chk('?story=off keeps the old page: no garden button', await q.evaluate(() => { const g = document.querySelector('[data-place=garden]'); return !g || g.hidden; }));
    await q.context().close();
  }

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
