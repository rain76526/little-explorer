'use strict';
// Browser check: the cloud house on the map (place `cloudhouse`).
//  - it is not there (hidden, nothing to touch) until all six chapters are done, all six gems are on the tree, and the finale is released
//  - when it is there: its picture, 44 px or more, inside the window, every point reaches it, no nameplate meets another, a tap picks it and says its name
//  - it has just come: the guide leads the way (glowing footprints, the place glows) once, while the first story is still to be told
//  - after the tree is restored it stays; no lead then
// The finale itself (levels, story) is loaded by index.html, for real (nothing is pretended): the place comes when the story flow says so.
// Six window sizes, one browser each, three at a time.   PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-cloudhouse.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) pass++; else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

async function open(b, w, h, save, pretend) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const p = await c.newPage(); p.setDefaultTimeout(15000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript((s) => { window.__LE_NO_OPENING = true; const sp = { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 20); } }; try { Object.defineProperty(window, 'speechSynthesis', { value: sp, configurable: true }); } catch (e) {} try { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } } catch (e) {} }, save);
  // a script that did not arrive because the machine is busy: load once more, and say so (a second failure is a failure: the page errors below stay)
  const ready = () => p.evaluate(() => !!(window.LE && LE.levels && LE.stories && LE.mapLead && LE.storyFlow));
  await p.goto(base); await p.waitForSelector('[data-place=story]', { state: 'attached' }).catch(() => {}); await p.waitForTimeout(700);
  if (!(await ready())) {
    console.log('RETRY ' + w + 'x' + h + ': the page did not finish loading (errors: ' + JSON.stringify(errs.slice(0, 2)).slice(0, 160) + '); loading it once more');
    errs.length = 0;
    await p.goto(base); await p.waitForSelector('[data-place=story]', { state: 'attached' }).catch(() => {}); await p.waitForTimeout(700);
  }
  return { c, p, errs };
}
const still = (p) => p.evaluate(() => { document.getAnimations().forEach((x) => x.cancel()); });   // (the glow pulses: measure the card at rest)
const info = (p) => p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'); if (!e) return null; const r = e.getBoundingClientRect(); return { hidden: e.hidden, shown: e.offsetParent !== null && r.width > 0, l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, art: !!e.querySelector('img.art'), lead: e.classList.contains('place-lead'), trail: document.querySelectorAll('.lead-step').length }; });
const reach = (p) => p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'), r = e.getBoundingClientRect(); return [[.5, .5], [.25, .25], [.75, .25], [.25, .75], [.75, .75]].every(([a, b]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); return t === e || (t && e.contains(t)); }); });
const overlaps = (p) => p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'), q = e.getBoundingClientRect(), out = []; document.querySelectorAll('.place:not([hidden]), [data-games-place]:not([hidden])').forEach((x) => { if (x === e) return; const r = x.getBoundingClientRect(); if (r.width < 1) return; const ix = Math.min(q.right, r.right) - Math.max(q.left, r.left), iy = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top); if (ix > 0 && iy > 0) out.push(x.dataset.place || 'games'); }); return out; });
const withoutGem = (g) => { const s = JSON.parse(seed.before('final')); delete s.gems[g]; return JSON.stringify(s); };
// the whole story played: the four levels won, the ending seen (story.chapters.ch07), the tree lit
const restored = () => { const s = JSON.parse(seed.before('final')); [1, 2, 3, 4].forEach((n) => { s.levels['cloudhouse.restore-star.L' + n] = { bestStars: 3, coinsEarned: 1 }; }); s.story.chapters.ch07 = { ceremonyDone: null, mainlineCeremonyDone: seed.D }; s.tree = { restoredOn: seed.D }; return JSON.stringify(s); };
// a tree lit by the old button, the four levels never played: the story is not done, the guide still leads to the cloud house
const litOnly = () => { const s = JSON.parse(seed.before('final')); s.tree = { restoredOn: seed.D }; return JSON.stringify(s); };

async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  { const o = await open(b, w, h, seed.before('ch06'), false); const i = await info(o.p);
    chk(T + 'chapter 6 is not done yet: five chapters and five gems are not enough, the place is hidden and there is nothing to touch', !!i && i.hidden && !i.shown, i);
    chk(T + 'nothing at the place answers a touch', await o.p.evaluate(() => { const m = document.getElementById('map').getBoundingClientRect(); const x = m.left + m.width * 0.5, y = m.top + m.height * 0.1; const t = document.elementFromPoint(x, y); return !t || !t.closest || !t.closest('[data-place=cloudhouse]'); }));
    chk(T + 'no page errors', o.errs.length === 0, o.errs.slice(0, 2)); await o.c.close(); }
  { const o = await open(b, w, h, seed.SAVE, true); const i = await info(o.p);
    chk(T + 'the finale is released but the chapters are not all done: hidden', !!i && i.hidden && !i.shown, i); await o.c.close(); }
  for (const g of ['math', 'cognition', 'language', 'social', 'nature', 'creative']) {
    const o = await open(b, w, h, withoutGem(g), true); const i = await info(o.p);
    chk(T + 'the ' + g + ' gem is not on the tree: hidden', !!i && i.hidden && !i.shown, i); await o.c.close(); }
  { const o = await open(b, w, h, seed.before('final'), true); const i = await info(o.p);
    chk(T + 'six chapters done, six gems, finale released: the place is there', !!i && !i.hidden && i.shown, i);
    if (i && i.shown) {
      await still(o.p);
      chk(T + 'it has its picture', i.art, i);
      // the part that answers a touch: measured with elementFromPoint down the middle (the plate may have an invisible strip above it, never below)
      const hit = await o.p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'), r = e.getBoundingClientRect(), x = r.left + r.width / 2; let top = null, bot = null;
        for (let y = r.top - 24; y <= r.bottom + 24; y += 0.5) { const t = document.elementFromPoint(x, y); if (t === e || (t && e.contains(t))) { if (top === null) top = y; bot = y; } }
        const xs = []; for (let xx = r.left - 24; xx <= r.right + 24; xx += 0.5) { const t = document.elementFromPoint(xx, r.top + r.height / 2); if (t === e || (t && e.contains(t))) xs.push(xx); }
        return { top, bot, h: top === null ? 0 : bot - top, w: xs.length ? xs[xs.length - 1] - xs[0] : 0, plateTop: r.top, plateBottom: r.bottom }; });
      chk(T + 'the part that answers a touch is 44 px or more each way, reaches no lower than the plate, and the plate is inside the window', hit.w >= 43.5 && hit.h >= 43.5 && hit.bot <= hit.plateBottom + 0.5 && i.l >= -0.5 && i.t >= -0.5 && i.r <= w + 0.5 && i.b <= h + 0.5, { hit, i });
      chk(T + 'every point of it reaches it (nothing lies over it)', await reach(o.p));
      const frame = await o.p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'), m = document.getElementById('map'), r = e.getBoundingClientRect(), mr = m.getBoundingClientRect(); const inner = { t: mr.top + mr.height * 0.065, l: mr.left + mr.width * 0.04, r: mr.right - mr.width * 0.04 };   // (the wooden frame of the picture is about 6 % of its height thick)
        const clipped = []; for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.overflowY !== 'visible') { const q = a.getBoundingClientRect(); if (r.top < q.top - 0.5 || r.bottom > q.bottom + 0.5 || r.left < q.left - 0.5 || r.right > q.right + 0.5) clipped.push(a.id || a.className || a.tagName); } }
        const corners = [[.5, .02], [.1, .1], [.9, .1]].every(([a, b]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); return t === e || (t && e.contains(t)); });
        return { top: r.top, innerTop: inner.t, left: r.left, innerLeft: inner.l, right: r.right, innerRight: inner.r, clipped, corners }; });
      chk(T + 'the whole card is under the top of the wooden frame and between its sides (top ' + Math.round(frame.top) + ' >= ' + Math.round(frame.innerTop) + ')', frame.top >= frame.innerTop - 0.5 && frame.left >= frame.innerLeft - 0.5 && frame.right <= frame.innerRight + 0.5, frame);
      chk(T + 'no outer box cuts the card (its rounded top corners show and answer a touch)', frame.clipped.length === 0 && frame.corners, frame);
      const ov = await overlaps(o.p); chk(T + 'its nameplate does not meet another place', ov.length === 0, ov);
      chk(T + 'the guide leads there: footprints on the road and the place glows', i.lead && i.trail > 0, i);
      const route = await o.p.evaluate(() => { const r = LE.mapPaths.route({ x: 50, y: 80 }, 'cloudhouse'), s = LE.mapPaths.stop('cloudhouse'); return r && r.length ? { last: r[r.length - 1], stop: s } : null; });
      chk(T + 'the road from the bridge ends at the place\'s stop', !!route && Math.abs(route.last.x - route.stop.x) < 0.01 && Math.abs(route.last.y - route.stop.y) < 0.01, route);
      let clickErr = null; await o.p.mouse.click(i.l + i.w / 2, i.t + i.h / 2).catch((e) => { clickErr = String(e.message).slice(0, 200); });   // (a real touch at its middle: the glow keeps moving, so a click that waits for it to be still would never come) await o.p.waitForTimeout(400);
      const sel = await o.p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'); const bub = e.querySelector('.place-bubble'); return { selected: e.classList.contains('place-selected'), name: bub ? bub.textContent : null, active: typeof active === 'string' ? active : null }; });
      chk(T + 'a tap on it picks it (or goes in) and says 雲屋', (sel.selected && sel.name === '雲屋') || sel.active === 'cloudhouse', [sel, clickErr]);
    }
    chk(T + 'no page errors', o.errs.length === 0, o.errs.slice(0, 2)); await o.c.close(); }
  { const o = await open(b, w, h, restored(), true); const i = await info(o.p);
    chk(T + 'after the whole story is played (levels, ending, tree) the place stays and nobody leads there any more', !!i && i.shown && !i.lead && i.trail === 0, i); await o.c.close(); }
  { const o = await open(b, w, h, litOnly(), true); const i = await info(o.p);
    chk(T + 'a tree lit by the old button with the four levels not played: the place is there and the guide still leads to it', !!i && i.shown && i.lead && i.trail > 0, i); await o.c.close(); }
  // the lead is once per visit: after the child lets the footprints go, the map does not lead again by itself
  { const o = await open(b, w, h, seed.before('final'), true);
    chk(T + 'the lead is there at first', (await info(o.p)).trail > 0);
    await o.p.evaluate(() => { LE.mapLead.clear(); LE.mapLead.sync(); });
    const i = await info(o.p); chk(T + 'once the footprints are gone the map does not lead again by itself', !!i && i.trail === 0 && !i.lead, i);
    await o.c.close(); }
}

(async () => {
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(async ([w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).replace(/\s+/g, ' ').slice(0, 300) + ')', false); } await b.close(); }));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
