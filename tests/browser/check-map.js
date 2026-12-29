// Browser check: the village map picture and where the five places sit on it (buttons do not overlap, are at least 48 px apart,
// stay inside the picture, the picture falls back to the old drawing when the file fails).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-map.js <port>
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const path = require('path');
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const fileUrl = 'file:///' + path.resolve(__dirname, '..', '..', 'index.html').replace(/\\/g, '/');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
// where each place should sit on the 1536 x 1024 picture (centre, as a fraction of the picture): the landmark it stands on
const SPOT = { logic: [0.16, 0.20, '森林'], story: [0.67, 0.25, '黃色田野左邊（農場開了，故事屋往左讓位）'], math: [0.66, 0.60, '水果攤旁'], home: [0.88, 0.64, '河邊'], games: [0.45, 0.44, '村莊中心'], sea: [0.095, 0.53, '左邊沙灘（海邊）'], garden: [0.263, 0.50, '粉紅屋頂小屋'], farm: [0.85, 0.19, '紅穀倉與風車'], cloudhouse: [0.50, 0.18, '天空（雲屋：六章完成、六顆寶石、終章開放後才出現）'] };   // (the garden: its chapter 4 is released, so its place is on the map)

async function geometry(p) {
  return p.evaluate(() => {
    const m = document.getElementById('map').getBoundingClientRect();
    const btn = (e) => { const r = e.getBoundingClientRect(); return { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height, cx: r.left - m.left + r.width / 2, cy: r.top - m.top + r.height / 2 }; };
    const places = {};
    const hidden = [];   // the cloud house is in the page from the start but hidden until the finale is reachable: it is not a place to touch yet
    document.querySelectorAll('#map .place').forEach((e) => { const id = e.dataset.place || 'games', r = e.getBoundingClientRect(); if (e.hidden || r.width < 1 || getComputedStyle(e).display === 'none') hidden.push(id); else places[id] = btn(e); });
    const h = document.getElementById('hero').getBoundingClientRect();
    return { map: { w: m.width, h: m.height }, places, hidden, hero: { x: h.left - m.left, y: h.top - m.top, w: h.width, h: h.height }, sw: document.documentElement.scrollWidth, iw: innerWidth,
      bg: getComputedStyle(document.getElementById('map')).backgroundImage };
  });
}

// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // second tap skips the walk (force: the picked place wiggles, so it is never "stable"); then it opens after a short cheer
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(url, w, h, block) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !block) errs.push(m.text()); });
    if (block) await p.route(block, (r) => r.abort());
    await p.goto(url);
    await p.waitForTimeout(150);
    return p;
  }
  for (const [w, h] of [[320, 568], [375, 667], [768, 1024], [1280, 800]]) {
    const p = await open(base, w, h);
    const g = await geometry(p);
    const ids = Object.keys(g.places);
    chk(w + ' the five places, the garden and the farm on the map (the cloud house is hidden for a new player), picture is the new one, map is 3:2', ids.length === 8 && ids.includes('sea') && ids.includes('garden') && ids.includes('farm') && !ids.includes('cloudhouse') && g.hidden.join() === 'cloudhouse' && /map-village\.webp/.test(g.bg) && Math.abs(g.map.w / g.map.h - 1.5) < 0.02, { ids, bg: g.bg.slice(-60), r: g.map.w / g.map.h });
    const off = ids.filter((id) => { const s = SPOT[id], c = g.places[id]; return Math.abs(c.cx / g.map.w - s[0]) > 0.012 || Math.abs(c.cy / g.map.h - s[1]) > 0.012; });
    chk(w + ' each place is centred on its landmark spot (within 1.2 % of the picture)', off.length === 0, off);
    const inside = ids.filter((id) => { const c = g.places[id]; return c.x < 0 || c.y < 0 || c.x + c.w > g.map.w + 0.5 || c.y + c.h > g.map.h + 0.5; });
    chk(w + ' every button is wholly inside the map', inside.length === 0, inside.map((id) => [id, g.places[id]]));
    let minD = 1e9, over = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = g.places[ids[i]], c = g.places[ids[j]];
      minD = Math.min(minD, Math.hypot(a.cx - c.cx, a.cy - c.cy));
      if (a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y) over.push([ids[i], ids[j]]);
    }
    chk(w + ' buttons do not overlap (nearest centres ' + Math.round(minD) + ' px apart, need >= 48)', over.length === 0 && minD >= 48, { over, minD });
    chk(w + ' each button is >= 44 x 44 px', ids.every((id) => g.places[id].w >= 44 && g.places[id].h >= 44), ids.map((id) => [id, Math.round(g.places[id].w), Math.round(g.places[id].h)]));
    chk(w + ' the hero starts where it covers no button; no sideways scroll', ids.every((id) => { const c = g.places[id], e = g.hero; return !(c.x < e.x + e.w && c.x + c.w > e.x && c.y < e.y + e.h && c.y + c.h > e.y); }) && g.sw <= g.iw);
    // draw the spots and the button boxes over the map for the eye
    await p.evaluate((SPOT) => {
      const m = document.getElementById('map');
      Object.keys(SPOT).forEach((id) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;z-index:9;width:10px;height:10px;margin:-5px;border-radius:50%;background:#e00;border:2px solid #fff;pointer-events:none;left:' + SPOT[id][0] * 100 + '%;top:' + SPOT[id][1] * 100 + '%'; m.append(d); });
      document.querySelectorAll('#map .place').forEach((e) => { e.style.outline = '2px dashed #00f'; });
    }, SPOT);
    await p.locator('#map').screenshot({ path: 'C:/temp/ws/map-' + w + '.png' });
    // each button still opens its screen
    await p.reload(); await p.waitForTimeout(100);
    const titles = {};
    for (const id of ['math', 'logic', 'story', 'home']) { await enterPlace(p, '[data-place=' + id + ']'); titles[id] = await p.textContent('#title'); await p.reload(); await p.waitForTimeout(80); }
    await enterPlace(p, '[data-games-place]'); titles.games = await p.textContent('#title');
    chk(w + ' every button opens its own screen', titles.math !== titles.logic && titles.home === '我的家園' && titles.games === '小遊戲專區' && Object.values(titles).every((t) => t.length > 0), titles);
    await p.context().close();
  }
  // the cloud house: not there until six chapters are done and the finale can be played; then it sits in the sky, whole inside the map, touching nothing
  const seed = require('../helpers/seed-all.js');
  for (const [w, h] of [[320, 568], [375, 667], [768, 1024], [1280, 800]]) for (const when of ['ch06', 'final']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    const save = seed.before(when);
    await p.addInitScript((raw) => { if (!sessionStorage.getItem('__seed')) { sessionStorage.setItem('__seed', '1'); localStorage.setItem('explorer-v8', raw); } }, save);
    await p.goto(base); await p.waitForTimeout(500);
    await p.evaluate(() => document.getAnimations().forEach((x) => x.cancel()));   // (the places bob and glow: measure them at rest)
    const g = await geometry(p);
    if (when === 'ch06') {
      chk(w + ' five chapters done: the cloud house is hidden and nothing of it can be touched', g.hidden.includes('cloudhouse') && !g.places.cloudhouse && await p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'); return !!e && (e.hidden || getComputedStyle(e).display === 'none'); }));
    } else {
      // the part that answers a touch (elementFromPoint down the middle): the plate may have an invisible strip above it, never below
      const touch = await p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'), r = e.getBoundingClientRect(), x = r.left + r.width / 2; let top = null, bot = null; for (let y = r.top - 24; y <= r.bottom + 24; y += 0.5) { const t = document.elementFromPoint(x, y); if (t === e || (t && e.contains(t))) { if (top === null) top = y; bot = y; } } return top === null ? 0 : bot - top; });
      const ids = Object.keys(g.places), c = g.places.cloudhouse, s0 = SPOT.cloudhouse;
      chk(w + ' six chapters done, six gems: the cloud house is on the map (9 places)', !!c && ids.length === 9 && g.hidden.length === 0, { ids, hidden: g.hidden });
      chk(w + ' the cloud house is centred on its spot in the sky (within 1.2 %)', !!c && Math.abs(c.cx / g.map.w - s0[0]) <= 0.012 && Math.abs(c.cy / g.map.h - s0[1]) <= 0.012, c);
      chk(w + ' the cloud house is wholly inside the map, the part that answers a touch is 44 px or more each way, and no other button touches the plate', !!c && c.x >= 0 && c.y >= 0 && c.x + c.w <= g.map.w + 0.5 && c.w >= 44 && touch >= 43.5 && ids.filter((id) => id !== 'cloudhouse').every((id) => { const a = g.places[id]; return a.x + a.w <= c.x || a.x >= c.x + c.w || a.y + a.h <= c.y || a.y >= c.y + c.h; }), { c, near: ids.filter((id) => { const a = g.places[id]; return id !== 'cloudhouse' && !(a.x + a.w <= c.x || a.x >= c.x + c.w || a.y + a.h <= c.y || a.y >= c.y + c.h); }).map((id) => [id, g.places[id]]) });
    }
    await ctx.close();
  }
  // the picture fails: the old drawing and old positions' look come back
  const q = await open(base, 375, 667, /map-village\.webp$/);
  await q.waitForTimeout(300);
  const gq = await geometry(q);
  chk('blocked picture: map falls back to the old drawing (village.svg), five places still there and clickable', /village\.svg/.test(gq.bg) && Object.keys(gq.places).length === 8 && !/map-village/.test(gq.bg), gq.bg.slice(-60));
  await enterPlace(q, '[data-place=home]');
  chk('blocked picture: a place still opens', (await q.textContent('#title')) === '我的家園');
  await q.context().close();
  const f = await open(fileUrl, 375, 667);
  const gf = await geometry(f);
  chk('file:// loads the map picture', /map-village\.webp/.test(gf.bg) && Object.keys(gf.places).length === 7, gf.bg.slice(-60));
  await f.context().close();
  chk('no page errors or console errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
