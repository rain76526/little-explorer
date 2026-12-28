// Browser check: the explorer walks with her four picture frames, mirrors when going left, cheers only on reaching a place,
// stands when the walk is cut short or goes to bare ground, keeps her feet on one line, is still (but cheers) under reduced motion,
// and one missing frame sends the whole set back to the old single drawing.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-hero.js <port>   (static server on the repo folder running)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?scene=off';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';
const sel = (id) => '[data-place=' + id + ']';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: 667 }, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !opts.block) errs.push(m.text()); });
    if (opts.block) await p.route(opts.block, (r) => r.abort());
    await p.goto(base);
    await p.waitForTimeout(500);
    return p;
  }
  // record every change of the hero picture (frame name, mirrored?) with the time, inside the page
  const watch = (p) => p.evaluate(() => {
    window.__seen = []; const i = document.querySelector('#hero img'), t0 = performance.now();
    const rec = () => window.__seen.push([Math.round(performance.now() - t0), i.dataset.frame || 'old', i.classList.contains('flip')]);
    rec(); new MutationObserver(rec).observe(i, { attributes: true, attributeFilter: ['src', 'class', 'data-frame'] });
  });
  const seen = (p) => p.evaluate(() => window.__seen);
  const names = (s) => s.map((x) => x[1]).filter((v, k, a) => k === 0 || v !== a[k - 1]);
  const bottom = (p) => p.evaluate(() => { const i = document.querySelector('#hero img').getBoundingClientRect(); return [Math.round(i.bottom * 10) / 10, Math.round((i.left + i.width / 2) * 10) / 10, Math.round(i.height)]; });

  // A at rest: stand frame, pictures not mirrored, shadow, size fits
  let p = await open();
  const rest = await p.evaluate(() => { const h = document.getElementById('hero'), i = h.querySelector('img'), a = getComputedStyle(h, '::after'); return { src: i.getAttribute('src'), cls: i.className, shadow: a.content !== 'none' && a.width !== 'auto', alt: i.getAttribute('alt'), complete: i.complete && i.naturalWidth > 0, old: h.classList.contains('hero-old') }; });
  chk('A at rest she shows the stand picture, with a shadow, not in the old-drawing mode', /hero\.stand\.webp$/.test(rest.src) && rest.cls.indexOf('hero-img') >= 0 && rest.shadow && rest.complete && !rest.old, rest);

  // B first tap on a far place at the left: frames walk-1..4 in order, 120 ms apart, mirrored, then cheer, then stand
  await watch(p);
  await p.click(sel('logic'));
  await p.waitForTimeout(400);
  // measured while the place is still the picked one (the walk is short: she goes in about 1.8 s after the tap)
  const zs = await p.evaluate(() => ({ hero: +getComputedStyle(document.getElementById('hero')).zIndex, place: +getComputedStyle(document.querySelector('.place.place-selected')).zIndex }));
  await p.waitForTimeout(1800);
  const s1 = await seen(p), n1 = names(s1);
  chk('B walking frames come in order walk-1 → walk-2 → walk-3 → walk-4 (repeating), then cheer, then stand', JSON.stringify(n1.slice(0, 6)) === JSON.stringify(['stand', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'walk-1']) && n1.includes('cheer') && n1[n1.length - 1] === 'stand' && n1.indexOf('cheer') > n1.lastIndexOf('walk-4'), n1);
  // (a change of direction on a bend of the road changes the mirroring too: look at changes of the frame only)
  const wk = s1.filter((x, k) => x[1].indexOf('walk') === 0 && (k === 0 || s1[k - 1][1] !== x[1])), gaps = wk.slice(1).map((x, k) => x[0] - wk[k][0]).filter((g) => g > 20);
  chk('B2 a frame lasts about 120 ms (the middle ones between 90 and 160)', gaps.length >= 3 && gaps.slice(0, -1).every((g) => g >= 90 && g <= 160), gaps);
  chk('B3 the road to the fox forest ends going left: she is mirrored on the last walking frames and the picture stays mirrored on arrival; she also went the other way (not mirrored) on the first bit', s1.filter((x) => x[1].indexOf('walk') === 0).slice(-3).every((x) => x[2]) && s1[s1.length - 1][2], s1.slice(0, 3));
  const cheerLen = (() => { const a = s1.find((x) => x[1] === 'cheer'), z = s1.find((x) => x[1] === 'stand' && x[0] > (a ? a[0] : 0)); return a && z ? z[0] - a[0] : -1; })();
  chk('B4 the cheer lasts about 600 ms', cheerLen >= 520 && cheerLen <= 760, cheerLen);

  chk('B5 she is drawn above the picked place, so her cheer is seen', zs.hero > zs.place, zs);

  // C walking to the right: not mirrored; feet on one line the whole way (every frame shares the bottom edge when she is in place)
  await watch(p);
  await p.click(sel('math'));
  await p.waitForTimeout(2200);
  const s2 = await seen(p);
  chk('C walking to the right: not mirrored in any frame', s2.slice(1).every((x) => !x[2]), s2.slice(0, 4));
  const bots = [];
  for (const f of ['stand', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'cheer']) {
    await p.evaluate((fr) => { const i = document.querySelector('#hero img'); i.dataset.frame = fr; i.src = (window.LE.art.files['hero.' + fr] || {}).file; }, f);
    await p.waitForFunction(() => document.querySelector('#hero img').complete);
    bots.push(await bottom(p));
  }
  chk('C2 all six pictures have the same size and the same feet line (no hopping when frames swap)', bots.every((x) => x[0] === bots[0][0] && x[2] === bots[0][2]), bots);
  chk('C3 the picture is a sensible size: 50..70 px high, and wholly inside the map', bots[0][2] >= 50 && bots[0][2] <= 70, bots[0]);
  await p.close();

  // D interrupt: a second tap on bare ground while walking to a place; she stands at the end, never cheers for the first place
  p = await open();
  await watch(p);
  await p.click(sel('logic'));
  await p.waitForTimeout(250);
  const box = await p.locator('#map').boundingBox();
  await p.mouse.click(box.x + box.width * 0.85, box.y + box.height * 0.9);
  await p.waitForTimeout(2200);
  const n3 = names(await seen(p));
  chk('D interrupted by a tap on bare ground: she turns, ends standing, no cheer', !n3.includes('cheer') && n3[n3.length - 1] === 'stand', n3);
  chk('D2 the picked place is let go of after the interruption', (await p.$$('.place-selected')).length === 0);
  await p.close();

  // E interrupt by another place: cheers once, at the second place
  p = await open();
  await watch(p);
  await p.click(sel('logic'));
  await p.waitForTimeout(250);
  await p.click(sel('math'), { force: true });
  await p.waitForTimeout(2400);
  const n4 = names(await seen(p));
  chk('E picking another place on the way: she cheers once, after the second walk', n4.filter((x) => x === 'cheer').length === 1 && n4[n4.length - 1] === 'stand', n4);
  await p.close();

  // F reduced motion: no walking frames, a short move, still cheers on arrival at a place
  p = await open({ reduce: true });
  await watch(p);
  await p.click(sel('logic'));
  await p.waitForTimeout(1600);
  const n5 = names(await seen(p));
  chk('F reduced motion: no walking frames; she cheers at the place and stands', !n5.some((x) => x.indexOf('walk') === 0) && n5.includes('cheer') && n5[n5.length - 1] === 'stand', n5);
  const there = await p.evaluate(() => { const h = document.getElementById('hero').getBoundingClientRect(), b = document.querySelector('[data-place=logic]').getBoundingClientRect(); return { d: Math.hypot(h.x + h.width / 2 - b.x - b.width / 2, h.y + h.height / 2 - b.y - b.height / 2), covers: h.left < b.left + b.width / 2 && h.right > b.left + b.width / 2 && h.top < b.top + b.height / 2 && h.bottom > b.top + b.height / 2 }; });
  chk('F2 reduced motion: she is put right beside the place, not on top of it', there.d < 110 && !there.covers, there);
  await p.close();

  // G one frame cannot load: the whole set is dropped, the old single drawing is shown and still moves
  for (const [name, pat] of [['walk-3', '**/hero.walk-3.webp'], ['stand', '**/hero.stand.webp'], ['every hero picture', '**/assets/art/hero/**']]) {
    p = await open({ block: pat });
    const idle = await p.evaluate(() => document.querySelector('#hero img').getAttribute('src'));
    chk('G0 ' + name + ' blocked: the old drawing is already there at load, before she moves (no half set)', /assets\/hero\.svg$/.test(idle), idle);
    await p.click(sel('logic'));
    await p.waitForTimeout(1600);
    const o = await p.evaluate(() => { const h = document.getElementById('hero'), i = h.querySelector('img'), hr = h.getBoundingClientRect(), br = document.querySelector('[data-place=logic]').getBoundingClientRect(); return { src: i.getAttribute('src'), cls: i.className, shown: i.complete && i.naturalWidth > 0, d: Math.hypot(hr.x + hr.width / 2 - br.x - br.width / 2, hr.y + hr.height / 2 - br.y - br.height / 2), frame: i.dataset.frame }; });
    chk('G ' + name + ' blocked: the old single drawing is shown (not broken) and she still reaches the place', /assets\/hero\.svg$/.test(o.src) && o.cls.indexOf('hero-img') < 0 && o.shown && o.d < 110, o);
    await p.close();
  }

  // H the second tap enters after the walk-in (two-tap flow unchanged), the map has no horizontal scroll, size fits narrow screens
  p = await open({ w: 320 });
  const t0 = await p.textContent('#title');
  await p.click(sel('math'));
  await p.waitForTimeout(1800);
  await p.click(sel('math'), { force: true });
  await p.waitForTimeout(500);
  chk('H second tap still goes in: the welcome title changes', (await p.textContent('#title')) !== t0, [t0, await p.textContent('#title')]);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  chk('H2 no sideways scroll at 320 px', sw);
  await p.close();

  if (OUT) {
    p = await open();
    await p.evaluate(() => { const h = document.getElementById('hero'); h.style.transition = 'none'; });
    for (const [k, f] of ['stand', 'walk-1', 'walk-2', 'walk-3', 'walk-4', 'cheer'].entries()) {
      await p.evaluate((fr) => { const i = document.querySelector('#hero img'); i.dataset.frame = fr; i.src = window.LE.art.files['hero.' + fr].file; }, f);
      await p.waitForTimeout(150);
      await p.locator('#map').screenshot({ path: OUT + '/hero-frame-' + k + '-' + f + '.png' });
    }
    await p.close();
  }

  chk('Z no console errors or page errors', errs.length === 0, errs);
  console.log('pass', pass, 'fail', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
