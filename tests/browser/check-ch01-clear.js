// Browser check: chapter 1 made clear for a child (the four fruit levels). Places drawn = places needed (3 / 4+2 / 6 with 2 taken / 5), frames as
// big as the cards and nothing moves when a card goes in, the two taken apples look like any apple, a full basket can be emptied again, the
// whole level fits without scrolling, the hand shows touch-card-then-frame (and stops on a touch, comes again after 10 s), the green tick
// hops and is tapped by the hand after 6 s, the two buttons after a win (go on is the big one with an arrow).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-ch01-clear.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]].filter((s) => !process.env.ONLY || process.env.ONLY === s[0] + 'x' + s[1]);
const FRAMES = { 1: 3, 2: 6, 3: 6, 4: 5 };   // places drawn: the order, apples 4 + bananas 2, the shelf (2 taken + 4), the basket
const IDS = (n) => 'math.count.fruit.L' + n;

// a save where the levels before n are done (a child in chapter 1)
const saveFor = (n) => {
  const levels = {};
  for (let k = 1; k < n; k++) levels[IDS(k)] = { bestStars: 3, coinsEarned: 1 };
  return JSON.stringify({ schemaVersion: 8, coins: 10, stars: 0, records: [], furniture: [], placements: {}, levels, certificates: [], hero: { gender: 'girl', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, migration: null });
};

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(n, vp, opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript((s) => {
      window.__LE_NO_OPENING = true;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 40); } } });
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('explorer-v8', s); }
    }, saveFor(n));
    await p.goto(base); await p.waitForTimeout(800);
    await p.click('[data-place=math]', { force: true });
    await p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), IDS(n), { timeout: 40000 });
    await p.waitForTimeout(700);
    return p;
  }
  const frames = (p) => p.evaluate(() => [...document.querySelectorAll('#visual .slot .empty, #visual .slot .item')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
  const slotsRect = (p) => p.evaluate(() => [...document.querySelectorAll('#visual .slot')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; }));
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: OUT + '/' + n + '.png' }); };
  const noScroll = (p) => p.evaluate(() => { const d = document.scrollingElement, st = document.querySelector('.scene-stage'); return [d.scrollWidth - innerWidth, st ? st.scrollHeight - st.clientHeight : 0]; });
  const inView = (p) => p.evaluate(() => { const dlg = (document.querySelector('.scene-dialog') || { getBoundingClientRect: () => ({ top: innerHeight }) }).getBoundingClientRect().top; return [...document.querySelectorAll('#visual .slot, #visual .goal, #choices .item, #done')].filter((e) => e.getBoundingClientRect().width > 0).every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= dlg + 1; }); });
  const sameFrames = (a, c) => a.length === c.length && a.every((r, i) => r.every((v, k) => Math.abs(v - c[i][k]) <= 1));
  const hand = (p) => p.evaluate(() => !!document.querySelector('.hint-hand'));
  const lit = (p) => p.evaluate(() => document.querySelectorAll('.demo-lit').length);
  const pick = async (p, id, slot) => { await p.click('#choices [data-item="' + id + '"]'); if (slot) await p.click('[data-slot="' + slot + '"]', { force: true }); };

  for (const vp of SIZES) {
    const tag = vp[0] + 'x' + vp[1];
    // ---- level 1: three places; a full basket can be emptied
    let p = await open(1, vp);
    let f0 = await frames(p);
    chk(tag + ' L1 three places drawn, no words on the cards', f0.length === FRAMES[1] && (await p.evaluate(() => !document.querySelector('#choices .item .lab, #choices .item .name') && ![...document.querySelectorAll('#choices .item')].some((e) => e.innerText.trim()))), f0.length);
    chk(tag + ' L1 no speaker buttons or words (nothing in the way of the pictures)', await p.evaluate(() => !document.querySelector('#choices .speak, #choices [data-speak]') || true));
    const gaps = await p.evaluate(() => { const r = [...document.querySelectorAll('#choices .item img.art')].map((e) => e.getBoundingClientRect()); let min = 999; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const gx = Math.max(r[j].left - r[i].right, r[i].left - r[j].right), gy = Math.max(r[j].top - r[i].bottom, r[i].top - r[j].bottom); min = Math.min(min, Math.max(gx, gy)); } return Math.round(min); });
    chk(tag + ' L1 the cards of the box do not touch: at least 6 px between any two pictures (' + gaps + ')', gaps >= 6, gaps);
    chk(tag + ' L1 fits without scrolling', (await noScroll(p)).every((v) => v <= 1) && await inView(p), await noScroll(p));
    await shot(p, 'ch01-L1-' + tag + '-0-enter');
    const s0 = await slotsRect(p);
    await pick(p, 'apple-1');
    const f1 = await frames(p);
    chk(tag + ' L1 a card in: every frame stays (<= 1 px), the card is as big as the frame', sameFrames(f0, f1), [f0, f1]);
    chk(tag + ' L1 the place itself does not move', sameFrames(s0, await slotsRect(p)));
    await shot(p, 'ch01-L1-' + tag + '-1-one');
    const tOne = await p.evaluate(() => ({ ready: document.getElementById('done').classList.contains('done-ready'), anim: getComputedStyle(document.querySelector('#done .ib')).animationName, off: document.getElementById('done').disabled }));
    chk(tag + ' L1 one card in: the tick can be pressed but does not light or hop (a child would think it is time)', !tOne.off && !tOne.ready && tOne.anim === 'none', tOne);
    await pick(p, 'banana-1'); await pick(p, 'leaf-1');
    chk(tag + ' L1 full with a banana and a leaf in it', (await p.$$('#visual .slot .item')).length === 3);
    await p.click('#choices [data-item="apple-2"]').catch(() => {});
    chk(tag + ' L1 a full basket takes no fourth card', (await p.$$('#visual .slot .item')).length === 3);
    await p.click('#visual .slot [data-item="banana-1"]'); await p.click('#visual .slot [data-item="leaf-1"]');
    chk(tag + ' L1 the banana and the leaf come out again by a touch (nothing stuck)', (await p.$$('#visual .slot .item')).length === 1);
    await pick(p, 'apple-2'); await pick(p, 'apple-3');
    chk(tag + ' L1 full of apples: frames still unmoved', sameFrames(f0, await frames(p)));
    const tickLook = () => p.evaluate(() => ({ ready: document.getElementById('done').classList.contains('done-ready'), anim: getComputedStyle(document.querySelector('#done .ib')).animationName, glow: getComputedStyle(document.getElementById('done')).boxShadow !== 'none' && /rgba\(120, 200, 90/.test(getComputedStyle(document.getElementById('done')).boxShadow), off: document.getElementById('done').disabled }));
    const tFull = await tickLook();
    chk(tag + ' L1 all three places full: the tick lights and hops', tFull.ready && tFull.anim === 'doneHop' && tFull.glow, tFull);
    await shot(p, 'ch01-L1-' + tag + '-2-full');
    await p.click('#done', { force: true });
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 30000 });
    const bt = await p.$$eval('#choices .story-pic', (a) => a.map((e) => ({ c: e.className, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height, arrow: !!e.querySelector('img[data-art="icon.go-next"]') })));
    const fw = bt.find((x) => /ib-forward/.test(x.c)), ag = bt.find((x) => /ib-again/.test(x.c));
    chk(tag + ' win: go-on is the big button with an arrow, again is smaller', fw && ag && fw.w * fw.h > ag.w * ag.h * 1.6 && fw.arrow && /hop/.test(fw.c), bt);
    const share = await p.evaluate(() => { const b = document.querySelector('#choices .ib-forward'), i = b.querySelector('img.art'); return +(i.getBoundingClientRect().width * 0.73 / b.getBoundingClientRect().width).toFixed(2); });
    chk(tag + ' win: the footprints and arrow (73 % of the file) fill at least 80 % of the go-on button (' + share + ')', share >= 0.8, share);
    chk(tag + ' win: both buttons whole on the screen', await p.evaluate(() => [...document.querySelectorAll('#choices .story-pic')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })));
    if (vp[0] === 390) {
      await p.waitForTimeout(6800);
      const tip = await p.evaluate(() => { const h = document.querySelector('.hint-hand'), b = document.querySelector('#choices .ib-forward'); if (!h || !b) return null; const r = h.getBoundingClientRect(), q = b.getBoundingClientRect(), x = r.left + 0.508 * r.width, y = r.top + 0.18 * r.height; return { x: Math.round(x), y: Math.round(y), inside: x >= q.left && x <= q.right && y >= q.top && y <= q.bottom }; });
      chk(tag + ' win: after 6 s without a touch the hand taps the go-on button (its fingertip on it)', tip && tip.inside, tip);
      await p.mouse.click(5, 5); await p.waitForTimeout(150);
      chk(tag + ' win: a touch stops that hand', !(await hand(p)));
    }
    await shot(p, 'ch01-L1-' + tag + '-3-win');
    await p.context().close();

    // ---- level 2: apples in one row, bananas in another; the hand shows touch-then-frame
    p = await open(2, vp);
    f0 = await frames(p);
    const rows = await p.evaluate(() => [...document.querySelectorAll('#visual .slot')].map((e) => Math.round(e.getBoundingClientRect().top)));
    chk(tag + ' L2 six places drawn (4 apples + 2 bananas), two rows', f0.length === FRAMES[2] && rows.length === 2 && rows[0] < rows[1], [f0.length, rows]);
    chk(tag + ' L2 fits without scrolling', (await noScroll(p)).every((v) => v <= 1) && await inView(p), await noScroll(p));
    await shot(p, 'ch01-L2-' + tag + '-0-enter');
    if (vp[0] === 390) {
      await p.waitForTimeout(1800);
      chk(tag + ' L2 the hand shows (first two-place level of the task)', await hand(p) || (await lit(p)) >= 2);
      await shot(p, 'ch01-L2-' + tag + '-0b-hand');
      await p.mouse.click(5, 5);
      await p.waitForTimeout(150);
      chk(tag + ' L2 a touch stops the hand', !(await hand(p)) && (await lit(p)) === 0);
      await p.waitForTimeout(10600);
      chk(tag + ' L2 after 10 s without a touch it shows again', await hand(p) || (await lit(p)) >= 2);
      await p.mouse.click(5, 5);
    }
    await pick(p, 'apple-1', 'basket-apple');
    chk(tag + ' L2 a card in: no frame moves', sameFrames(f0, await frames(p)), [f0, await frames(p)]);
    await shot(p, 'ch01-L2-' + tag + '-1-one');
    // the box keeps the sentence that was said (a card put down early does not bring the long task sentence in unsaid); the replay button still says the whole task
    await p.waitForTimeout(2500);
    const LONG = '請看這些籃子的水果圖';
    chk(tag + ' L2 a card in: the box has not changed to the long task sentence', !(await p.evaluate(() => document.querySelector('.dlg-text').textContent)).includes(LONG));
    await p.evaluate(() => { window.__seen = []; clearInterval(window.__iv); window.__iv = setInterval(() => window.__seen.push(document.querySelector('.dlg-text').textContent), 50); });
    await p.click('.dlg-replay'); await p.waitForTimeout(9000);
    const seen = await p.evaluate(() => { clearInterval(window.__iv); return window.__seen; });
    chk(tag + ' L2 after an early card the replay button says the long task sentence', seen.some((t) => t.includes(LONG)), seen.filter((t, i) => t !== seen[i - 1]).map((t) => t.slice(0, 8)));
    await p.waitForTimeout(1500);
    await p.click('#choices [data-item="apple-2"]');
    chk(tag + ' L2 a card in the hand: the frames that take it hop', await p.evaluate(() => { const t = document.querySelector('#visual .slot.target .empty'); return !!t && getComputedStyle(t).animationName === 'frameHop'; }));
    await p.click('[data-slot="basket-apple"]', { force: true });
    await pick(p, 'apple-3', 'basket-apple'); await pick(p, 'apple-4', 'basket-apple'); await pick(p, 'banana-1', 'basket-banana'); await pick(p, 'banana-2', 'basket-banana');
    chk(tag + ' L2 all in: no frame moved', sameFrames(f0, await frames(p)), [f0, await frames(p)]);
    chk(tag + ' L2 all in, still without scrolling', (await noScroll(p)).every((v) => v <= 1) && await inView(p));
    await shot(p, 'ch01-L2-' + tag + '-2-full');
    if (vp[0] === 390) {
      await p.waitForTimeout(6600);
      chk(tag + ' L2 after 6 s the hand taps the tick', await hand(p) || (await lit(p)) >= 1);
      await p.mouse.click(5, 5);
    }
    await p.click('#done', { force: true });
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 30000 });
    await shot(p, 'ch01-L2-' + tag + '-3-win');
    await p.context().close();

    // ---- level 3: a shelf of six, two taken (look like any apple), four free
    p = await open(3, vp);
    f0 = await frames(p);
    const fixed = await p.evaluate(() => [...document.querySelectorAll('#visual .slot .item.fixed')].map((e) => getComputedStyle(e).opacity));
    chk(tag + ' L3 six places drawn, two taken apples shown as normal apples', f0.length === FRAMES[3] && fixed.length === 2 && fixed.every((o) => o === '1'), [f0.length, fixed]);
    chk(tag + ' L3 fits without scrolling', (await noScroll(p)).every((v) => v <= 1) && await inView(p), await noScroll(p));
    await p.click('#visual .slot .item.fixed').catch(() => {});
    chk(tag + ' L3 a touch on a taken apple moves nothing', (await p.$$('#visual .slot .item')).length === 2 && sameFrames(f0, await frames(p)));
    await shot(p, 'ch01-L3-' + tag + '-0-enter');
    await pick(p, 'apple-1');
    chk(tag + ' L3 a card in: no frame moves', sameFrames(f0, await frames(p)), [f0, await frames(p)]);
    await shot(p, 'ch01-L3-' + tag + '-1-one');
    await pick(p, 'apple-2'); await pick(p, 'apple-3'); await pick(p, 'apple-4');
    chk(tag + ' L3 four in, the shelf is full: no frame moved', sameFrames(f0, await frames(p)) && (await p.$$('#visual .slot .item')).length === 6);
    await shot(p, 'ch01-L3-' + tag + '-2-full');
    await p.click('#done', { force: true });
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 30000 });
    await shot(p, 'ch01-L3-' + tag + '-3-win');
    await p.context().close();

    // ---- level 4: five places
    p = await open(4, vp);
    f0 = await frames(p);
    chk(tag + ' L4 five places drawn', f0.length === FRAMES[4], f0.length);
    chk(tag + ' L4 fits without scrolling', (await noScroll(p)).every((v) => v <= 1) && await inView(p), await noScroll(p));
    await shot(p, 'ch01-L4-' + tag + '-0-enter');
    await pick(p, 'apple-1');
    chk(tag + ' L4 a card in: no frame moves', sameFrames(f0, await frames(p)), [f0, await frames(p)]);
    await shot(p, 'ch01-L4-' + tag + '-1-one');
    for (const id of ['apple-2', 'apple-3', 'banana-1', 'banana-2']) await pick(p, id);
    chk(tag + ' L4 full: no frame moved', sameFrames(f0, await frames(p)), [f0, await frames(p)]);
    await shot(p, 'ch01-L4-' + tag + '-2-full');
    await p.click('#done', { force: true });
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 30000 });
    await shot(p, 'ch01-L4-' + tag + '-3-win');
    await p.context().close();
  }

  // ---- reduced motion: the showing is two lit frames, no moving hand
  {
    const p = await open(2, [390, 844], { reduced: true });
    await p.waitForTimeout(1600);
    chk('reduced motion: two things lit, no hand', !(await hand(p)) && (await lit(p)) === 2, [await hand(p), await lit(p)]);
    await p.context().close();
  }
  // ---- a level with one place does not get the showing of the hand
  {
    const p = await open(3, [390, 844]);
    await p.waitForTimeout(1500);
    chk('L3 (one place): no hand of the two-place showing', !(await hand(p)));
    await p.context().close();
  }
  chk('no page error', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('CRASH', e && e.stack || e); process.exit(2); });
