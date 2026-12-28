'use strict';
// Browser check: chapter 2, the forest (狐狸橘尾帶村民回家). A: each of the four levels at four screen sizes: the story is told, every card and basket is
// on the screen and touchable, the pictures load, a wrong answer is heard with 奶油's line, the right answer wins and says the fox's thanks; level 3 and
// level 4 behave as designed (two to a basket; the lights show first, the direction cards wait, the speaker shows them again).
// B: the whole way through at 375x667, from a new save: chapter 1 played to its end and its gem show, the forest is led to, the four levels, the blue
// gem show with the fox's and 栗栗's words, the flags written, the forest then free for the old levels.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-ch02.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', FRUIT = 'math.count.fruit', F = 'story.forest.return-home.';
const SIZES = process.env.ONLY ? [process.env.ONLY.split('x').map(Number)] : [[320, 568], [375, 667], [390, 844], [667, 375], [568, 320], [1024, 768]];
const lv = (t, s) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: s, coinsEarned: 1 } }), {});
const CH1_DONE = JSON.stringify({
  schemaVersion: 8, coins: 10, stars: 12, records: [], furniture: [], placements: {}, levels: lv(FRUIT, 3), certificates: [{ taskId: FRUIT, date: D }],
  hero: { gender: 'girl', outfits: [], worn: null }, gems: { math: { date: D, source: 'task:' + FRUIT } }, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: null } } }, migration: null
});
const HEAR = {
  1: ['我是狐狸橘尾。', '軌道上的圖紋缺了一塊，火車不知道下一站往哪裡走。', '圖紋接好了，就碰一碰綠色勾勾吧。'],
  2: ['梅花鹿亮亮走到橋邊，卻過不了河。', '橋中間有兩個洞，回家的藍色小路就在另一邊。', '橋洞補好了，就碰一碰綠色勾勾吧。'],
  3: ['青蛙呱呱找不到回家的地圖。', '地圖被這些圖卡蓋住了。', '你看，三個籃子上的圖案不一樣。'],
  4: ['天黑了，三隻螢火蟲找不到回家的路，只能停在路口等著。', '記住了嗎？', '讓每隻螢火蟲都走到對的路上吧。']
};
const WIN = { 1: '火車找到回家的路了，村民們可以出發了。', 2: '梅花鹿亮亮可以走回家了。', 3: '青蛙呱呱找到回家的路了。', 4: '螢火蟲回家了，森林小路也亮起來了。' };
const WRONG = { 1: '慢慢看，紅色、藍色要輪流走，下一張要換另一種顏色。', 2: '先看看洞旁邊的圖案，再找能和兩邊接起來的那張卡。', 3: '看清楚圖案，再把它送回同一家的籃子。', 4: '先看光往哪裡走，再陪螢火蟲一起走。' };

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
  const waitRound = (p, n) => p.waitForFunction((l) => typeof round !== 'undefined' && round && lvl.levelId === l, F + 'L' + n, { timeout: 20000 });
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
      document.querySelectorAll('#visual [data-slot], #visual .seq .cell, #choices [data-item], #done, .story-replay').forEach((e) => {
        const q = e.getBoundingClientRect(); if (q.width === 0) return;
        if (q.left < -1 || q.right > W + 1) out.off.push(e.dataset.slot || e.dataset.item || e.id || e.className);
        if ((q.width < 44 || q.height < 44) && !e.classList.contains('cell')) out.small.push((e.dataset.slot || e.dataset.item || e.id) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height));
      });
      document.querySelectorAll('#visual img.art, #choices img.art').forEach((i) => { if (!i.complete || i.naturalWidth === 0) out.broken.push(i.dataset.art); });
      return out;
    });
    chk(tag + 'cards, baskets and the check are inside the screen, at least 44 px, no sideways scroll', r.off.length === 0 && r.small.length === 0 && !r.scroll, r);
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
    const minPlace = / L3 $/.test(' ' + tag.slice(tag.indexOf(' ') + 1)) ? 44 : 56;   // the baskets of level 3 hold two small copies side by side (44 px at least)
    chk(tag + 'big cards: places for a card are at least ' + minPlace + ' px, each place one box (the ? is the place)', m.minBox === 0 || m.minBox >= minPlace, m);
    chk(tag + 'big cards: the done button is whole on the screen and not on the three round buttons or a card', m.doneIn && m.doneOnNav === 0 && m.doneOnCard === 0, m);
    chk(tag + 'big cards: the words "place n more" are not written on the screen', !m.whyShown, m);
    chk(tag + 'big cards: no card on the character (wide screens)', m.cardsOnNpc === 0, m);
    if (!(W === 568 && H === 320 && /L3 $/.test(tag))) chk(tag + 'big cards: the middle does not scroll, nothing hides under the box (the smallest picture is ' + m.minCard + ' px)', m.scroll <= 1, m);
  }

  // ---------------- A: the four levels at four sizes
  for (const [w, h] of SIZES) {
    const p = await open(w, h, CH1_DONE);
    const tag = w + 'x' + h + ' ';
    await p.click('[data-place=logic]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await waitRound(p, 1); await p.waitForTimeout(600);
    chk(tag + 'the forest is its turn: the fox tells chapter 2, level 1', (await said(p)).includes(HEAR[1][0]) && (await said(p)).includes(HEAR[1][1]), (await said(p)).slice(0, 4));
    // ---- level 1
    await fits(p, tag + 'L1 ');
    if (OUT) await p.screenshot({ path: OUT + '/ch02-L1-' + w + 'x' + h + '.png' });
    await put(p, 'gem-blue', 'gap'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    let s = await said(p);
    chk(tag + 'L1 wrong card: 奶油\'s line, said by the helper, nothing of "common.wrong"', s.includes(WRONG[1]) && !s.some((x) => /還不對/.test(x)), s);
    chk(tag + 'L1 that line is the helper\'s (butter)', await p.evaluate(() => LE.stories.speakerOf('npc.fox.m01.hint.wrong')) === 'butter');
    await take(p, 'gap', 'gem-blue'); await put(p, 'gem-red', 'gap'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    s = await said(p);
    chk(tag + 'L1 right card: the fox\'s thanks, the stars, the question; not the level\'s own "correct"', s.includes(WIN[1]) && s.includes('謝謝你。') && !s.includes('答對了！'), s);
    await p.click('.story-pic.ib-forward'); await waitRound(p, 2); await p.waitForTimeout(500);
    // ---- level 2
    chk(tag + 'L2 told: the bridge and the two holes', (await said(p)).includes(HEAR[2][1]));
    await fits(p, tag + 'L2 ');
    if (OUT) await p.screenshot({ path: OUT + '/ch02-L2-' + w + 'x' + h + '.png' });
    await put(p, 'gem-red', 'gap1'); await put(p, 'gem-green', 'gap2'); await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    chk(tag + 'L2 wrong (red, green): 奶油\'s line', (await said(p)).includes(WRONG[2]), await said(p));
    await take(p, 'gap2', 'gem-green'); await put(p, 'gem-blue', 'gap2'); await done(p);
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk(tag + 'L2 red, blue wins', (await said(p)).includes(WIN[2]));
    const pics = await p.evaluate(() => { const nav = [...document.querySelectorAll('.dlg-ctl button')].map((e) => e.getBoundingClientRect()), hit = (a, c) => Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1; return [...document.querySelectorAll('.story-pic')].map((e) => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), onNav: nav.filter((n) => hit(r, n)).length, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight }; }); });
    chk(tag + 'L2 the "again" and "go on" buttons are at least 48 px, whole on the screen, not on the three round buttons', pics.length === 2 && pics.every((x) => x.w >= 48 && x.h >= 48 && x.onNav === 0 && x.inside), pics);
    await p.click('.story-pic.ib-forward'); await waitRound(p, 3); await p.waitForTimeout(500);
    // ---- level 3
    chk(tag + 'L3 told', (await said(p)).includes(HEAR[3][1]));
    await fits(p, tag + 'L3 ');
    const l3 = await p.evaluate(() => ({ cards: document.querySelectorAll('#choices [data-item]').length, baskets: [...document.querySelectorAll('#visual [data-slot]')].map((e) => e.dataset.slot), art: [...document.querySelectorAll('#visual [data-slot] img.art')].map((i) => i.dataset.art) }));
    chk(tag + 'L3 six cards and three baskets with the basket pictures', l3.cards === 6 && l3.baskets.join() === 'basket-animal,basket-food,basket-tool' && ['basket-animal', 'basket-food', 'basket-tool'].every((k) => l3.art.includes('card.ch02.' + k)), l3);
    // the pictures of the baskets: only the hanging tag is shown, big enough to tell (the cut keeps 166 of the 512 px of the card; the picture on the tag is about 0.36 of its width)
    const tg = await p.evaluate(() => [...document.querySelectorAll('#visual .slot > .g img')].filter((e) => /basket-/.test(e.getAttribute('src') || '')).map((e) => { const r = e.getBoundingClientRect(); return { tag: Math.round(r.width * 166 / 512), clip: getComputedStyle(e).clipPath !== 'none' }; }));
    chk(tag + 'L3 the basket tags are shown big (' + tg.map((x) => x.tag).join('/') + ' px; the picture on a tag at least 24 px)', tg.length === 3 && tg.every((x) => x.clip && x.tag >= (w >= 1500 ? 72 : 66) && x.tag * 0.36 >= 23.5), tg);
    if (OUT) await p.screenshot({ path: OUT + '/ch02-L3-' + w + 'x' + h + '.png' });
    await put(p, 'animal-1', 'basket-food');
    await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    chk(tag + 'L3 a card in the wrong basket: 奶油\'s line', (await said(p)).includes(WRONG[3]), await said(p));
    await take(p, 'basket-food', 'animal-1');
    for (const [i, s2] of [['animal-1', 'basket-animal'], ['animal-2', 'basket-animal'], ['food-1', 'basket-food'], ['food-2', 'basket-food'], ['tool-1', 'basket-tool'], ['tool-2', 'basket-tool']]) await put(p, i, s2);
    chk(tag + 'L3 a basket holds two, not three', await p.evaluate(() => [...document.querySelectorAll('#visual [data-slot]')].every((e) => e.querySelectorAll('[data-item]').length === 2)));
    await p.waitForTimeout(600);
    const box3 = await p.evaluate(() => document.querySelector('.dlg-text').textContent);
    chk(tag + 'L3 everything is placed: the box says the last sentence (not "tap a place to put it down")', /圖卡分好了，就碰一碰綠色勾勾吧/.test(box3) && !/把它放下去/.test(box3), box3);
    if (OUT) await p.screenshot({ path: OUT + '/ch02-L3full-' + w + 'x' + h + '.png' });
    await done(p); await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk(tag + 'L3 sorted: the fox\'s thanks', (await said(p)).includes(WIN[3]));
    await p.click('.story-pic.ib-forward'); await waitRound(p, 4);
    // ---- level 4: the lights first
    await p.waitForFunction(() => document.body.classList.contains('previewing'), null, { timeout: 8000 });
    const during = await p.evaluate(() => ({ prev: document.body.classList.contains('previewing'), cards: getComputedStyle(document.getElementById('choices')).visibility, replay: !!document.querySelector('.story-replay') }));
    if (process.env.DBG) console.log('DBG', JSON.stringify(await p.evaluate(() => ({ cls: document.body.className, vis: getComputedStyle(document.getElementById('choices')).visibility, inl: document.getElementById('choices').getAttribute('style'), par: document.getElementById('choices').parentElement.id || document.getElementById('choices').parentElement.className }))));
    chk(tag + 'L4 the lights are playing: the direction cards are hidden, the replay button is there', during.prev && during.cards === 'hidden' && during.replay, during);
    const seq = [];
    for (let i = 0; i < 160 && seq.length < 3; i++) {
      const g = await p.evaluate(() => [...document.querySelectorAll('#visual .lights-on')].map((e) => e.dataset.slot + ':' + ((e.querySelector('.lights-ghost img.art') || {}).dataset || {}).art));
      if (g.length && seq[seq.length - 1] !== g[0]) seq.push(g[0]);
      await p.waitForTimeout(50);
    }
    chk(tag + 'L4 the three lights come one at a time: up, right, left (each with its arrow picture)', seq.join() === 'gap1:card.ch02.arrow-up,gap2:card.ch02.arrow-right,gap3:card.ch02.arrow-left', seq);
    await lightsDone(p); await p.waitForTimeout(200);
    const after = await p.evaluate(() => ({ cards: getComputedStyle(document.getElementById('choices')).visibility, ghosts: document.querySelectorAll('.lights-ghost').length, items: document.querySelectorAll('#choices [data-item]').length }));
    chk(tag + 'L4 after the lights: the four direction cards show, no arrow is left on the fireflies', after.cards === 'visible' && after.ghosts === 0 && after.items === 4, after);
    await fits(p, tag + 'L4 ');
    const rc = await p.evaluate(() => { const b = document.querySelector('.story-replay'), i = b && b.querySelector('img.art, svg'); if (!b || !i) return null; const a = b.getBoundingClientRect(), c = i.getBoundingClientRect(); return { dx: Math.abs((a.left + a.width / 2) - (c.left + c.width / 2)), dy: Math.abs((a.top + a.height / 2) - (c.top + c.height / 2)), w: a.width, h: a.height }; });
    chk(tag + 'L4 the picture (an eye) is in the middle of its round button (within 2 px), the button at least 64 px', !!rc && rc.dx <= 2 && rc.dy <= 2 && rc.w >= 63.5 && rc.h >= 63.5, rc);
    if (OUT) await p.screenshot({ path: OUT + '/ch02-L4-' + w + 'x' + h + '.png' });
    // a replay: shows the lights again at once (nothing said), changes nothing of the round
    await put(p, 'arrow-up', 'gap1');
    const wrongBefore = await p.evaluate(() => round.view().wrongCount);
    await p.evaluate(() => { window.__said.length = 0; }); await p.click('.story-replay'); await p.waitForTimeout(400);
    chk(tag + 'L4 "look again" hides the cards at once and says nothing (the lights are the clue)', await p.evaluate(() => document.body.classList.contains('previewing')) && (await said(p)).length === 0, await said(p));
    await lightsDone(p); await p.waitForTimeout(200);
    chk(tag + 'L4 after the replay the card put before is still there and no mistake was made', (await p.evaluate(() => round.view().wrongCount)) === wrongBefore && !!(await p.$('#visual [data-slot="gap1"] [data-item="arrow-up"]')));
    await put(p, 'arrow-left', 'gap2'); await put(p, 'arrow-right', 'gap3');
    await p.evaluate(() => { window.__said.length = 0; }); await done(p);
    chk(tag + 'L4 wrong order (up, left, right): 奶油\'s line', (await said(p)).includes(WRONG[4]), await said(p));
    await p.waitForFunction(() => document.body.classList.contains('previewing'), null, { timeout: 8000 }).then(() => chk(tag + 'L4 after the hint the lights play again by themselves (replay.afterWrong)', true), () => chk(tag + 'L4 after the hint the lights play again by themselves (replay.afterWrong)', false));
    await lightsDone(p); await p.waitForTimeout(200);
    await take(p, 'gap2', 'arrow-left'); await take(p, 'gap3', 'arrow-right');
    await put(p, 'arrow-right', 'gap2'); await put(p, 'arrow-left', 'gap3'); await done(p);
    await p.waitForSelector('.story-pic', { timeout: 15000 });
    chk(tag + 'L4 the right way: the fox\'s thanks', (await said(p)).includes(WIN[4]));
    await p.context().close();
  }

  // reduced motion: the lights still come one after another, and the glow does not animate
  {
    const p = await open(375, 667, CH1_DONE, { reduced: true });
    await p.click('[data-place=logic]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await waitRound(p, 1);
    await p.evaluate((id) => { state.levels[id.replace('L4', 'L1')] = { bestStars: 1, coinsEarned: 0 }; state.levels[id.replace('L4', 'L2')] = { bestStars: 1, coinsEarned: 0 }; state.levels[id.replace('L4', 'L3')] = { bestStars: 1, coinsEarned: 0 }; play(id); }, F + 'L4');
    await waitRound(p, 4);
    await p.waitForFunction(() => document.body.classList.contains('previewing'), null, { timeout: 8000 });
    let anim = null;
    for (let i = 0; i < 100 && anim === null; i++) { anim = await p.evaluate(() => { const e = document.querySelector('#visual .lights-on'); return e ? getComputedStyle(e).animationName : null; }); await p.waitForTimeout(50); }
    chk('reduced motion: a light shows and its glow is not animated', anim === 'none', anim);
    await p.context().close();
  }

  // ---------------- B: the whole way, from a new save, at 375x667
  {
    const p = await open(375, 667, null, { ms: 60 });
    const tag = 'journey ';
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('[data-place=logic]'); await p.waitForTimeout(600);
    chk(tag + '1 a new child taps the forest: the guide leads to the fruit shop, the forest is not entered', (await said(p)).includes('我們先跟著發光腳印，去水果商店。') && !(await p.evaluate(() => document.body.classList.contains('in-scene'))) && (await p.$$('.lead-step')).length > 0);
    await p.click('[data-place=math]', { force: true }); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    // chapter 1: each level solved from the level's own answer (the way a child would place the pieces)
    const solve = (levelId) => p.evaluate((id) => {
      const l = LE.levels.get(id), v = () => round.view();
      const tray = () => v().tray.filter((t) => true);
      const kindOf = (it) => it.kind;
      const clauses = [].concat(l.answer).sort((a, c) => (a.type === 'kind-count' ? -1 : 1) - (c.type === 'kind-count' ? -1 : 1));
      clauses.forEach((c) => {
        const have = () => v().slots.find((s) => s.id === c.slot).items.filter((i) => !c.kind || i.kind === c.kind).length;
        tray().filter((t) => !c.kind || t.kind === c.kind).forEach((t) => { if (have() < c.equals) round.place(t.id, c.slot); });
      });
      renderRound(); return true;
    }, levelId);
    for (let n = 1; n <= 4; n++) {
      await p.waitForFunction((l) => typeof round !== 'undefined' && round && lvl.levelId === l, FRUIT + '.L' + n, { timeout: 20000 });
      await p.waitForTimeout(400);
      await solve(FRUIT + '.L' + n); await p.evaluate(() => onDone());
      await p.waitForSelector('.story-pic', { timeout: 20000 });
      if (n < 4) await p.click('.story-pic.ib-forward');
    }
    chk(tag + '2 chapter 1 won to its end: the red gem is held', await p.evaluate(() => !!state.gems.math));
    await p.click('.story-pic.ib-forward');   // the last story: the way back to the map
    await p.waitForSelector('#gem-ceremony', { timeout: 20000 });
    chk(tag + '3 the red gem show plays', true);
    await p.waitForSelector('#gem-ceremony', { state: 'detached', timeout: 40000 });
    chk(tag + '4 the show is over and its flag written', !!(await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')).story.chapters.ch01.ceremonyDone)));
    await p.evaluate(() => { window.__said.length = 0; });
    await p.waitForTimeout(500);
    await p.click('[data-place=logic]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await waitRound(p, 1);
    chk(tag + '5 now the forest is its turn and the fox tells chapter 2', (await said(p)).includes(HEAR[1][0]));
    for (let n = 1; n <= 4; n++) {
      await waitRound(p, n); await p.waitForTimeout(400);
      if (n === 4) await lightsDone(p);
      const ans = await p.evaluate(() => { const l = lvl; const a = [].concat(l.answer); const out = []; a.forEach((c) => { if (c.type === 'one-of') out.push([c.kinds[0], c.slot]); if (c.type === 'sequence') c.expect.forEach((k, i) => out.push([k, c.slots[i]])); if (c.type === 'count') for (let i = 0; i < c.equals; i++) out.push([c.kind, c.slot]); }); return out; });
      const used = new Set();
      for (const [kind, slot] of ans) {
        const id = await p.evaluate(([k, u]) => { const t = round.view().tray.find((x) => x.kind === k && !u.includes(x.id)); return t ? t.id : null; }, [kind, [...used]]);
        used.add(id); await put(p, id, slot);
      }
      await done(p);
      await p.waitForSelector('.story-pic', { timeout: 20000 });
      chk(tag + '6.' + n + ' level ' + n + ' of the forest won', (await said(p)).includes(WIN[n]));
      if (n < 4) await p.click('.story-pic.ib-forward');
    }
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('.story-pic.ib-forward');
    await p.waitForSelector('#gem-ceremony', { timeout: 20000 });
    const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 45000) { const x = await p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; }); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(60); }
    const s = await said(p);
    chk(tag + '7 the blue gem show: give, take, set', seen.join() === 'give,take,set', seen);
    chk(tag + '8 the show says the fox\'s two sentences and 栗栗\'s gem line, then where to go (by the save), in that order', NEXT_SAID(s) && ['謝謝你，村民們都找到回家的路了。', '這顆藍寶石送給你吧。', '藍色的寶石回到樹上了。'].every((t) => s.includes(t)) && s.indexOf('這顆藍寶石送給你吧。') < s.indexOf('藍色的寶石回到樹上了。'), s);
    const sv = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + '9 the blue (cognition) gem is held, chapter 2\'s flag is written once, chapter 1\'s untouched', !!sv.gems.cognition && !!sv.story.chapters.ch02.mainlineCeremonyDone && sv.story.chapters.ch02.ceremonyDone === null && !!sv.story.chapters.ch01.ceremonyDone, sv.story);
    await p.waitForTimeout(800);
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('[data-place=logic]', { force: true }); await p.waitForTimeout(800);
    chk(tag + '10 after chapter 2 the forest is free: its list shows the four levels of chapter 2 (the old pattern levels are no longer listed) and the first one plays', await p.evaluate(() => [...document.querySelectorAll('#visual .node')].map((n) => n.dataset.level).join() === 'story.forest.return-home.L1,story.forest.return-home.L2,story.forest.return-home.L3,story.forest.return-home.L4') && !!(await p.click('#visual .node[data-level="story.forest.return-home.L1"]').then(() => 1)) && await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && lvl.levelId === 'story.forest.return-home.L1', null, { timeout: 15000 }).then(() => true, () => false) && !(await said(p)).includes('我們先跟著發光腳印，去水果商店。'));
    await p.context().close();
  }

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
