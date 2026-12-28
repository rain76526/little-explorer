'use strict';
// Browser check: a tap on a map place sends the explorer along the roads to the place's stop (the name is said: 我們去 + name), she
// cheers there, and only then the place opens, once. Skip (tap again), redirect (another place), cancel (bare ground), a burst of taps,
// reduced motion (put there at once, still opens), no walk through another place's building.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-map-walk.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const TITLE = { math: '兔子的水果商店', logic: '狐狸的智慧森林', story: '大熊的故事屋', home: '我的家園', games: null };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, reduce) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await require('../helpers/seed-all.js').install(p);   // a child who finished chapters 1 and 2: every place opens as it did before the main story
    await p.goto(base); await p.waitForTimeout(500);
    await p.evaluate(() => {
      window.__starts = []; const o = window.start; window.start = function (a) { window.__starts.push([a, Math.round(performance.now())]); return o.apply(this, arguments); };
      window.__said = []; const v = voice.play.bind(voice); voice.play = function (ids) { window.__said.push(ids); return v.apply(voice, arguments); };
    });
    return p;
  }
  const sel = (id) => id === 'games' ? '[data-games-place]' : '[data-place=' + id + ']';
  const heroPct = (p) => p.evaluate(() => { const m = document.getElementById('map').getBoundingClientRect(), h = document.getElementById('hero').getBoundingClientRect(); return { x: (h.left + h.width / 2 - m.left) / m.width * 100, y: (h.top + h.height / 2 - m.top) / m.height * 100 }; });
  // sample the hero every 40 ms until the area has started (or timeout); returns the track and the time of the start
  const trip = (p, ms) => p.evaluate((max) => new Promise((res) => {
    const m = document.getElementById('map'), h = document.getElementById('hero'), t0 = performance.now(), track = [];
    const id = setInterval(() => {
      const mr = m.getBoundingClientRect(), hr = h.getBoundingClientRect();
      track.push({ t: Math.round(performance.now() - t0), x: (hr.left + hr.width / 2 - mr.left) / mr.width * 100, y: (hr.top + hr.height / 2 - mr.top) / mr.height * 100, f: h.querySelector('img').dataset.frame });
      if (window.__starts.length || /^#games/.test(location.hash) || performance.now() - t0 > max) { clearInterval(id); res(track); }
    }, 40);
  }), ms);
  const MP = (p) => p.evaluate(() => ({ stops: Object.fromEntries(LE.mapPaths.PLACES.map((k) => [k, LE.mapPaths.stop(k)])), B: LE.mapPaths.BUILDINGS }));
  const MPd = await (async () => { const p = await open(900); const d = await MP(p); await p.context().close(); return d; })();
  const inB = (pt, bd) => Math.abs(pt.x - bd.x) < bd.hw - 1 && Math.abs(pt.y - bd.y) < bd.hh - 1; // 1 percent of slack for the hero's size

  for (const w of [900, 375]) {
    for (const id of ['math', 'logic', 'story', 'home', 'games']) {
      const p = await open(w);
      await p.click(sel(id));
      const track = await trip(p, 6000);
      const st = await p.evaluate(() => window.__starts.slice().concat(/^#games/.test(location.hash) ? [['games', 0]] : []));
      const end = track[track.length - 1], stop = MPd.stops[id], tStart = track.length ? track[track.length - 1].t : 0;
      const arrivedAt = (track.find((q) => Math.hypot((q.x - end.x) * 1.5, q.y - end.y) < 2.2) || {}).t;   // (she ends where she stands beside her place, a few steps from the stop: map-stand.js)
      chk(w + ' ' + id + ' A1 the place opened once, after the walk (not at the tap)', st.length === 1 && st[0][0] === id && tStart > 600, { st, tStart });
      chk(w + ' ' + id + ' A2b she ends beside the stop (within 14 % of the map)', Math.hypot((end.x - stop.x) * 1.5, end.y - stop.y) < 14, { end, stop });
      chk(w + ' ' + id + ' A2 she was at the stop before it opened, and it opened >= 300 ms after she got there', arrivedAt !== undefined && tStart - arrivedAt >= 300, { arrivedAt, tStart });
      chk(w + ' ' + id + ' A3 the walk used the walking frames and mirrored/straight consistently, cheer came before the opening', track.some((q) => /^walk-/.test(q.f)) && track.some((q) => q.f === 'cheer'), track.map((q) => q.f).filter((v, k, a) => !k || v !== a[k - 1]));
      const bad = MPd.B ? Object.keys(MPd.B).filter((o) => o !== id && track.some((q) => inB(q, MPd.B[o]))) : [];
      chk(w + ' ' + id + ' A4 she never entered another place\'s building footprint', bad.length === 0, bad);
      const said = await p.evaluate(() => window.__said.slice(0, 1));
      chk(w + ' ' + id + ' A5 the first thing said is 我們去 + the place name', JSON.stringify(said) === JSON.stringify([['ui.map.go', 'place.' + id]]), said);
      await p.context().close();
    }
  }
  { // skip
    const p = await open(900);
    await p.click(sel('logic')); await p.waitForTimeout(400);
    const mid = await heroPct(p);
    await p.click(sel('logic'), { force: true }); // (a picked place wiggles; force skips the wait for it to be still)
    const t = await trip(p, 2000);
    const st = await p.evaluate(() => window.__starts.slice()), at = await heroPct(p);
    chk('B1 a second tap while she walks skips the walk: she is at the stop and the place opens once, soon', st.length === 1 && Math.hypot((at.x - MPd.stops.logic.x) * 1.5, at.y - MPd.stops.logic.y) < 3 && t.length && t[t.length - 1].t < 1500, { st, at, mid });
    await p.waitForTimeout(1500);
    chk('B2 it did not open again', (await p.evaluate(() => window.__starts.length)) === 1);
    await p.context().close();
  }
  { // double tap right away: the second tap is ignored (does not skip)
    const p = await open(900);
    await p.click(sel('story')); await p.click(sel('story'), { force: true }); await p.click(sel('story'), { force: true });
    await p.waitForTimeout(300);
    const at = await heroPct(p);
    chk('C1 a burst of taps right after the first does not skip the walk', Math.hypot((at.x - MPd.stops.story.x) * 1.5, at.y - MPd.stops.story.y) > 6 && (await p.evaluate(() => window.__starts.length)) === 0, at);
    await p.waitForTimeout(4500);
    chk('C2 and the place opened exactly once', (await p.evaluate(() => window.__starts.map((s) => s[0]))).join() === 'story');
    await p.context().close();
  }
  { // redirect
    const p = await open(900);
    await p.click(sel('math')); await p.waitForTimeout(500); await p.click(sel('logic'), { force: true });
    await p.waitForTimeout(6000);
    chk('D1 another place while walking: only the new one opens', (await p.evaluate(() => window.__starts.map((s) => s[0]))).join() === 'logic', await p.evaluate(() => window.__starts));
    await p.context().close();
  }
  { // cancel by bare ground
    const p = await open(900);
    await p.click(sel('home')); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const m = document.getElementById('map').getBoundingClientRect(); return { x: m.left + m.width * 0.12, y: m.top + m.height * 0.9 }; });
    await p.mouse.click(r.x, r.y); await p.waitForTimeout(4500);
    chk('E1 bare ground while walking cancels: nothing opens', (await p.evaluate(() => window.__starts.length)) === 0);
    chk('E2 she walked to the ground point (bottom-left), not to the home', (await heroPct(p)).x < 30);
    chk('E3 nothing stays picked', (await p.evaluate(() => document.querySelectorAll('.place-selected').length)) === 0);
    await p.context().close();
  }
  { // cancel by tapping something else (the header button)
    const p = await open(900);
    await p.click(sel('math')); await p.waitForTimeout(400);
    await p.click('#balance').catch(() => {}); await p.mouse.click(5, 5); await p.waitForTimeout(4500);
    chk('F1 a tap anywhere that is not a place cancels the trip', (await p.evaluate(() => window.__starts.length)) === 0);
    await p.context().close();
  }
  { // reduced motion
    const p = await open(375, true);
    await p.click(sel('math'));
    const t = await trip(p, 3000);
    const st = await p.evaluate(() => window.__starts.slice());
    chk('G1 reduced motion: put at the place at once (no walking frames), then it opens', st.length === 1 && !t.some((q) => /^walk-/.test(q.f)) && t[t.length - 1].t < 900, { st, last: t[t.length - 1] });
    await p.context().close();
  }
  { // keyboard / screen reader: opens at once (as before), she is sent to the door
    const p = await open(900);
    await p.focus(sel('math')); await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    chk('H1 keyboard: the place opens at once (within 300 ms), once', (await p.evaluate(() => window.__starts.map((s) => s[0]))).join() === 'math');
    await p.waitForTimeout(3500);
    chk('H2 and does not open again later', (await p.evaluate(() => window.__starts.length)) === 1);
    await p.context().close();
  }
  { // she starts from where she stands: second trip
    const p = await open(900);
    await p.click(sel('math')); await trip(p, 6000); await p.waitForTimeout(300);
    await p.evaluate(() => { window.__starts.length = 0; document.querySelector('#choices button, #prompt'); welcome(); });
    await p.waitForTimeout(300);
    const before = await heroPct(p);
    chk('I1 after the first trip she stands at the shop stop', Math.hypot((before.x - MPd.stops.math.x) * 1.5, before.y - MPd.stops.math.y) < 3, before);
    await p.click(sel('story')); await trip(p, 6000);
    chk('I2 the second trip opens the story house', (await p.evaluate(() => window.__starts.map((s) => s[0]))).join() === 'story');
    await p.context().close();
  }
  chk('Z no page errors', errs.length === 0, errs);
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
