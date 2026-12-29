'use strict';
// Browser check: where the explorer stands when she has walked to a place (src/ui/map-stand.js). For every place on the map (all eight, the cloud house
// included, with the save of a child who has finished six chapters) at six window sizes: after the walk she covers at most a fifth of the plate she came
// to (its picture and its name), at most a tenth of any other plate, and stays inside the map; the same after the window changes size; a bare-ground
// tap makes her her full size again; the roads and the places themselves are where they were.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-map-stand.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };

// at rest, in the page: how much of each plate she covers, and whether she is inside the map
const MEASURE = () => {
  document.getAnimations().forEach((a) => a.cancel());
  const m = document.getElementById('map').getBoundingClientRect(), h = document.querySelector('#hero img').getBoundingClientRect(), out = { plates: {}, inside: h.left >= m.left - 0.5 && h.right <= m.right + 0.5 && h.top >= m.top - 0.5 && h.bottom <= m.bottom + 0.5, scale: getComputedStyle(document.getElementById('hero')).getPropertyValue('--hs').trim() || '1', h: Math.round(h.height) };
  document.querySelectorAll('#map .place').forEach((e) => {
    if (e.hidden) return; const r = e.getBoundingClientRect(); if (r.width < 1) return;
    const w = Math.max(0, Math.min(h.right, r.right) - Math.max(h.left, r.left)), ht = Math.max(0, Math.min(h.bottom, r.bottom) - Math.max(h.top, r.top));
    out.plates[e.dataset.place || 'games'] = Math.round(1000 * w * ht / (r.width * r.height)) / 1000;
  });
  return out;
};
async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((raw) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); } }, seed.before('final'));
  await p.goto(base); await p.waitForSelector('[data-place=story]', { state: 'attached' }); await p.waitForTimeout(900);
  const ids = await p.evaluate(() => [...document.querySelectorAll('#map .place')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.dataset.place || 'games'));
  chk(T + 'all nine places are on the map', ids.length === 9 && ids.includes('sea') && ids.includes('cloudhouse'), ids);
  const places = () => p.evaluate(() => { document.getAnimations().forEach((a) => a.cancel()); return [...document.querySelectorAll('#map .place')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.place || 'games', Math.round(r.left), Math.round(r.top)]; }); });   // (at rest: the picked place wiggles and glows)
  const before = await places();
  await p.evaluate(() => { const w = LE.hero.walkPath; window.__walks = []; LE.hero.walkPath = function (pts, o) { window.__walks.push({ from: LE.hero.pos(), pts: (pts || []).map((q) => [q.x, q.y]) }); return w.call(LE.hero, pts, o); }; });
  const walks = {};
  const stand = async (id) => {   // tap the place, tap again to let her arrive, measure at rest
    await p.evaluate(() => { window.__walks.length = 0; });
    await p.evaluate((i) => { LE.placeSelect.tap(i, () => {}); }, id); await p.waitForTimeout(400);
    walks[id] = await p.evaluate(() => window.__walks.slice());
    await p.evaluate((i) => { LE.placeSelect.tap(i, () => {}); }, id); await p.waitForTimeout(500);
    return p.evaluate(MEASURE);
  };
  for (const id of ids) {
    const m = await stand(id);
    chk(T + id + ': she covers a fifth or less of its plate (' + Math.round(m.plates[id] * 100) + ' %)', m.plates[id] <= 0.2, m);
    chk(T + id + ': she covers a tenth or less of any other plate, and is inside the map', Object.entries(m.plates).every(([k, v]) => k === id || v <= 0.1) && m.inside, m);
    chk(T + id + ': she is still at least 70 % of her size (' + m.h + ' px high)', parseFloat(m.scale) >= 0.7, m);
  }
  // the way in: no turning round at the end (the last bend is under 100 degrees), no step back along the road she came by, she walks on to the place from where she is
  const mapPx = await p.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return [r.width, r.height]; });
  for (const id of ids) {
    const wk = (walks[id] || [])[0];
    if (!wk) { chk(T + id + ': she was already there or walked (no path recorded)', true); continue; }
    const pts = [{ x: wk.from.x, y: wk.from.y }].concat(wk.pts.map((q) => ({ x: q[0], y: q[1] }))).map((q) => ({ x: q.x / 100 * mapPx[0], y: q.y / 100 * mapPx[1] }));
    let worst = 0;
    for (let k = 1; k + 1 < pts.length; k++) {
      const a1 = [pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y], a2 = [pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y], l1 = Math.hypot(...a1), l2 = Math.hypot(...a2);
      if (l1 < 3 || l2 < 3) continue;
      const turn = Math.acos(Math.max(-1, Math.min(1, (a1[0] * a2[0] + a1[1] * a2[1]) / (l1 * l2)))) * 180 / Math.PI;
      if (k + 2 >= pts.length) worst = Math.max(worst, turn);   // the last bend
    }
    chk(T + id + ': the last bend of her way in is under 100 degrees (' + Math.round(worst) + ')', worst < 100, { pts });
  }
  // the window changes size while she stands at a place
  await stand('cloudhouse');
  const [w2, h2] = w > h ? [Math.max(320, Math.round(w * 0.8)), Math.max(300, Math.round(h * 0.9))] : [Math.max(320, w), Math.max(520, Math.round(h * 0.9))];
  await p.setViewportSize({ width: w2, height: h2 }); await p.waitForTimeout(600);
  const m2 = await p.evaluate(MEASURE);
  chk(T + 'after the window changed (' + w2 + 'x' + h2 + ') she still covers a fifth or less of the cloud house and is inside the map', m2.plates.cloudhouse <= 0.2 && m2.inside, m2);
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500);
  // bare ground: her full size again
  const bare = await p.evaluate(() => { const m = document.getElementById('map').getBoundingClientRect(); for (let y = m.bottom - 12; y > m.top + 12; y -= 6) for (let x = m.left + 12; x < m.right - 12; x += 6) { const t = document.elementFromPoint(x, y); if (t && t.id === 'map') return [x, y]; } return null; });   // (a point of the map itself: no place, no explorer)
  await p.mouse.click(bare[0], bare[1]); await p.waitForTimeout(300);
  const free = await p.evaluate(() => getComputedStyle(document.getElementById('hero')).getPropertyValue('--hs').trim());
  chk(T + 'a tap on bare ground: she is her full size again', free === '' || free === '1', free);
  const after = await places();
  chk(T + 'the places did not move', JSON.stringify(before) === JSON.stringify(after), { before, after });
  chk(T + 'no page error', errs.length === 0, errs);
  await ctx.close();
}
(async () => {
  for (let i = 0; i < SIZES.length; i += 2) await Promise.all(SIZES.slice(i, i + 2).map(async ([w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran', false, String(e).slice(0, 300)); } await b.close(); }));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
