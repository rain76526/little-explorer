// Browser check: the pick of a map place (one tap: she walks, "我們去" + the name is said, the visible pick; the place opens by itself
// after the walk; a second tap skips the walk), picking another place, bare ground, double tap guard, keyboard, reduced motion,
// all pictures blocked, leaving the map. (The walk itself: check-map-walk.js.)
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-place-pick.js <port>   (static server on the repo folder running)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';
const GO = '我們去';   // every tap says this and then the name (a child who cannot read does not see the bubble)
const NAMES = { games: '小遊戲屋', logic: '智慧森林', story: '故事屋', math: '水果商店', home: '我的家' };
const sel = (id) => id === 'games' ? '[data-games-place]' : '[data-place=' + id + ']';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: w || 375, height: h || 667 }, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !opts.block) errs.push(m.text()); });
    await p.addInitScript(() => { window.__said = []; const fake = { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }; Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    if (opts.block) await p.route(opts.block, (r) => r.abort());
    await require('../helpers/seed-all.js').install(p);   // a child who finished chapters 1 and 2: every place opens as it did before the main story
    await p.goto(base);
    return p;
  }
  const title = (p) => p.textContent('#title');
  const said = (p) => p.evaluate(() => window.__said.slice());
  const picked = (p) => p.$$eval('.place.place-selected', (a) => a.map((e) => e.dataset.place || 'games'));
  // the hero stops beside the picked place (level with it, on the side with more room), not on top of it
  const heroBeside = async (p, id) => { await p.waitForTimeout(1000); return p.evaluate((s) => { const h = document.getElementById('hero').getBoundingClientRect(), b = document.querySelector(s).getBoundingClientRect(); const d = Math.hypot(h.x + h.width / 2 - b.x - b.width / 2, h.y + h.height / 2 - b.y - b.height / 2); return d < 110 && !(h.left < b.left + b.width / 2 && h.right > b.left + b.width / 2 && h.top < b.top + b.height / 2 && h.bottom > b.top + b.height / 2); }, sel(id)); };
  const hero = (p) => p.evaluate(() => { const h = document.getElementById('hero'); return [h.style.left, h.style.top]; });
  const shot = async (p, name) => { if (OUT) await p.locator('#map').screenshot({ path: OUT + '/' + name + '.png' }); };

  // ---- the four plain places and the games place: pick, then go in
  for (const id of ['logic', 'story', 'math', 'home', 'games']) {
    const p = await open();
    await p.click(sel(id));
    chk(id + ' a tap picks at once: the welcome screen stays while she walks, the place is picked, "我們去" and the name are said', (await title(p)) === '歡迎來到星光島' && (await picked(p)).join() === id && (await said(p)).join() === [GO, NAMES[id]].join(), { t: await title(p), picked: await picked(p), said: await said(p) });
    await p.waitForTimeout(4800);
    chk(id + ' after the walk it opens by itself (the screen changes) and the pick is let go', (await title(p)) !== '歡迎來到星光島' && (await picked(p)).length === 0, await title(p));
    await p.context().close();
  }

  // ---- the visible pick: bigger, a ring, a name bubble, a wiggle; not colour alone
  const p = await open(375, 667);
  await p.click(sel('logic'));
  const look = await p.evaluate(() => {
    const e = document.querySelector('[data-place=logic]'), cs = getComputedStyle(e), bub = e.querySelector('.place-bubble');
    const m = new DOMMatrix(cs.transform);
    return { scale: Math.round(Math.hypot(m.a, m.b) * 100) / 100, ring: cs.boxShadow, bubble: bub ? bub.textContent : null, bubbleHidden: bub && bub.getAttribute('aria-hidden'), anim: cs.animationName, label: e.textContent.trim() };
  });
  chk('visual: scaled up by 1.12 or so, a heavy ring, a bubble with the name, the bubble is hidden from screen readers (the button already has the name)', look.scale > 1.05 && look.ring !== 'none' && look.bubble === '智慧森林' && look.bubbleHidden === 'true', look);
  chk('visual: wiggle runs when motion is allowed', look.anim === 'placewiggle', look);
  await shot(p, 'placepick-picked');
  await p.context().close();

  const r = await open(375, 667, { reduce: true });
  await r.click(sel('logic'));
  await r.waitForTimeout(80);
  const calm = await r.evaluate(() => { const e = document.querySelector('[data-place=logic]'), cs = getComputedStyle(e); const m = new DOMMatrix(cs.transform); return { anim: cs.animationName, scale: Math.round(Math.hypot(m.a, m.b) * 100) / 100, bubble: !!e.querySelector('.place-bubble'), ring: cs.boxShadow !== 'none' }; });
  chk('reduced motion: no wiggle, but the ring, the size and the bubble stay', calm.anim === 'none' && calm.scale > 1.05 && calm.bubble && calm.ring, calm);
  await r.context().close();

  // ---- double tap guard, mid-walk second tap, picking another, bare ground
  const g = await open();
  await g.click(sel('story')); await g.click(sel('story'), { force: true });
  chk('a second tap inside 250 ms is ignored: still picked, nothing opened', (await picked(g)).join() === 'story' && (await title(g)) === '歡迎來到星光島');
  await g.waitForTimeout(300);
  await g.click(sel('story'), { force: true });
  await g.waitForTimeout(800);
  chk('then a tap after the guard skips the walk and it opens', (await title(g)).includes('故事屋'), await title(g));
  await g.context().close();

  const w = await open();
  await w.addStyleTag({ content: '#hero{transition:left 6s linear,top 6s linear!important}' });
  await w.click(sel('math'));
  await w.waitForTimeout(300);
  const mid = await w.evaluate(() => { const h = document.getElementById('hero').getBoundingClientRect(), t = document.querySelector('[data-place=math]').getBoundingClientRect(); return Math.hypot(h.x + h.width / 2 - (t.x + t.width / 2), h.y + h.height / 2 - (t.y + t.height / 2)); });
  await w.click(sel('math'), { force: true });
  await w.waitForTimeout(800);
  chk('the second tap skips the walk while the hero is still walking (hero is ' + Math.round(mid) + ' px from the place)', mid > 40 && (await title(w)).includes('水果商店'), { mid, t: await title(w) });
  await w.context().close();

  const o = await open();
  await o.click(sel('math')); await o.waitForTimeout(300);
  await o.click(sel('home'));
  chk('tapping another place picks that one: the old pick is gone, one bubble, its name is said, nothing opened', (await picked(o)).join() === 'home' && (await o.$$('.place-bubble')).length === 1 && (await said(o)).join() === [GO, NAMES.math, GO, NAMES.home].join() && (await title(o)) === '歡迎來到星光島', { p: await picked(o), s: await said(o) });
  await o.waitForTimeout(300);
  await o.click(sel('math'));
  chk('after re-picking, the first place starts its own new trip (the earlier trip did not open it)', (await title(o)) === '歡迎來到星光島' && (await picked(o)).join() === 'math');
  const before = await hero(o);
  const box = await o.locator('#map').boundingBox();
  await o.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.85);
  chk('bare ground: the hero walks there, nothing stays picked, no name is said', (await picked(o)).length === 0 && (await hero(o)).join() !== before.join() && (await said(o)).length === 6 && (await title(o)) === '歡迎來到星光島', { h: await hero(o), s: await said(o) });
  await o.click(sel('logic')); await o.click('#speak');
  chk('a tap outside the map (the listen button) lets go of a pick', (await picked(o)).length === 0);
  await o.context().close();

  // ---- keyboard / screen reader: straight in, no second tap, the name is not read out again
  const k = await open();
  await k.focus(sel('story'));
  chk('a focused place has its name as the button text (read out when focused)', (await k.textContent(sel('story'))).includes('故事屋'));
  await k.keyboard.press('Enter');
  await k.waitForTimeout(100);
  chk('Enter on a focused place goes straight in, no pick, the name is not said as a pick', (await title(k)).includes('故事屋') && (await picked(k)).length === 0 && !(await said(k)).includes('故事屋'), { t: await title(k), s: await said(k) });
  await k.context().close();
  const k2 = await open();
  await k2.focus(sel('home')); await k2.keyboard.press('Space'); await k2.waitForTimeout(100);
  chk('Space too', (await title(k2)) === '我的家園');
  await k2.context().close();

  // ---- leaving the map clears the pick (back from a place shows the map without a pick)
  const l = await open();
  await l.click(sel('logic')); await l.waitForTimeout(300); await l.click(sel('logic'), { force: true }); await l.waitForTimeout(900);
  await l.click('button:text-is("回村莊")');
  await l.waitForTimeout(100);
  chk('back on the map after a place: nothing is picked, no bubble', (await picked(l)).length === 0 && (await l.$$('.place-bubble')).length === 0 && (await title(l)) === '歡迎來到星光島');
  await l.context().close();

  // ---- all pictures blocked: same rule
  const x = await open(375, 667, { block: '**/assets/art/**' });
  await x.click(sel('logic')); await x.waitForTimeout(300);
  chk('pictures blocked: first tap picks (bubble, name)', (await picked(x)).join() === 'logic' && (await x.textContent('.place-bubble')) === '智慧森林');
  await x.click(sel('logic'), { force: true }); await x.waitForTimeout(900);
  chk('pictures blocked: a second tap skips the walk and it opens', (await title(x)).includes('智慧森林'));
  await x.context().close();

  // ---- the tap boxes stay big enough while picked, at 320 and 768
  for (const [pw, ph] of [[320, 568], [768, 1024]]) {
    const z = await open(pw, ph);
    const sizes = await (async () => { const out = []; for (const id of ['logic', 'story', 'math', 'home', 'games']) { await z.click(sel(id)); out.push(await z.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }, sel(id))); await z.waitForTimeout(30); } return out; })();
    chk(pw + ' every place keeps a tap box of at least 48 px while picked', sizes.every(([sw, sh]) => sw >= 48 && sh >= 48), sizes);
    if (pw === 768) await shot(z, 'placepick-768');
    await z.context().close();
  }

  chk('no console errors or page errors', errs.length === 0, errs);
  await b.close();
  console.log('pass', pass, 'fail', fail);
  process.exit(fail ? 1 : 0);
})();
