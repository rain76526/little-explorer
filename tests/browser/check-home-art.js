// Browser check: my home with the empty living-room picture: five pieces on their spots (>= 48 px, no overlap, inside the picture),
// the three wall frame pictures behind the certificates, fall-back to the old row when the picture fails, file://.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-home-art.js <port>
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const path = require('path');
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const fileUrl = 'file:///' + path.resolve(__dirname, '..', '..', 'index.html').replace(/\\/g, '/');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SPOT = { rug: [0.50, 0.84], table: [0.44, 0.60], chair: [0.24, 0.60], lamp: [0.91, 0.27], plant: [0.75, 0.12] };
const D = '2026-01-01';
const save = (extra) => JSON.stringify(Object.assign({ schemaVersion: 4, coins: 99, levels: {}, certificates: [], placements: {}, owned: [] }, extra || {}));

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(url, w, h, opts) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !(opts && opts.block)) errs.push(m.text()); });
    if (opts && opts.block) await p.route(opts.block, (r) => r.abort());
    await p.goto(url + (url.includes('?') ? '&' : '?') + 'scene=off');   // these checks are about the old page's room (edge to edge); check-home-scene covers the scene
    await p.evaluate(() => { state.coins = 99; });
    await p.evaluate(() => document.querySelector('[data-place=home]').click());
    await p.waitForTimeout(250);
    return p;
  }
  for (const [w, h] of [[320, 568], [375, 667], [768, 1024], [1280, 800]]) {
    const p = await open(base, w, h);
    const g = await p.evaluate(() => {
      const f = document.querySelector('.floor').getBoundingClientRect();
      const pieces = {};
      document.querySelectorAll('.roompiece').forEach((e) => { const r = e.getBoundingClientRect(); pieces[e.dataset.room] = { x: r.left - f.left, y: r.top - f.top, w: r.width, h: r.height, cx: r.left - f.left + r.width / 2, cy: r.top - f.top + r.height / 2 }; });
      return { floor: { w: f.width, h: f.height, left: f.left }, pieces, sw: document.documentElement.scrollWidth, iw: innerWidth, bg: getComputedStyle(document.querySelector('.floor')).backgroundImage, cls: document.documentElement.className };
    });
    const ids = Object.keys(g.pieces);
    chk(w + ' the scene is the empty living-room picture, 3:2, edge to edge (' + Math.round(g.floor.w) + ' px)', /home-living-room-empty/.test(g.bg) && Math.abs(g.floor.w / g.floor.h - 1.5) < 0.02 && (w > 900 || g.floor.w >= w - 1) && g.floor.left <= (w > 900 ? 400 : 1), { bg: g.bg.slice(-50), r: g.floor.w / g.floor.h, left: g.floor.left });
    const off = ids.filter((id) => Math.abs(g.pieces[id].cx / g.floor.w - SPOT[id][0]) > 0.012 || Math.abs(g.pieces[id].cy / g.floor.h - SPOT[id][1]) > 0.012);
    chk(w + ' five pieces, each centred on its spot', ids.length === 5 && off.length === 0, off);
    chk(w + ' each piece box >= 48 x 48 and wholly inside the picture', ids.every((id) => { const c = g.pieces[id]; return c.w >= 48 && c.h >= 48 && c.x >= -0.5 && c.y >= -0.5 && c.x + c.w <= g.floor.w + 0.5 && c.y + c.h <= g.floor.h + 0.5; }), g.pieces);
    let over = [], minD = 1e9;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = g.pieces[ids[i]], c = g.pieces[ids[j]]; minD = Math.min(minD, Math.hypot(a.cx - c.cx, a.cy - c.cy)); if (a.x < c.x + c.w - 0.5 && a.x + a.w > c.x + 0.5 && a.y < c.y + c.h - 0.5 && a.y + a.h > c.y + 0.5) over.push([ids[i], ids[j]]); }
    chk(w + ' boxes do not overlap (nearest centres ' + Math.round(minD) + ' px)', over.length === 0, over);
    chk(w + ' no sideways scroll', g.sw <= g.iw, g);
    await p.locator('.room').screenshot({ path: 'C:/temp/ws/room-' + w + '.png' });
    await p.context().close();
  }
  // wall frames: each style, 3:1, certificates inside
  const styles = ['wood', 'rainbow', 'star'];
  for (const st of styles) {
    const p = await open(base, 375, 667);
    await p.click('[data-furniture="wall.' + st + '"]');
    await p.waitForTimeout(250);
    const madeN = await p.evaluate(() => ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'].filter((t) => [1, 2, 3, 4].every((k) => LE.levels.has(t + '.L' + k))).length);   // one place on the wall for every chapter that is made
    const hid = await p.evaluate(() => LE.tasks.LEGACY_DEFINITIONS.filter((d) => LE.storyFlow.legacyHidden(d.id) && !(state.certificates || []).some((c) => c.taskId === d.id)).length);
    const g = await p.evaluate(() => { const w = document.querySelector('.wall').getBoundingClientRect(); const cs = [...document.querySelectorAll('.cert')].map((e) => e.getBoundingClientRect()); return { w: w.width, h: w.height, bg: getComputedStyle(document.querySelector('.wall')).backgroundImage, inside: cs.every((r) => r.left >= w.left - 0.5 && r.right <= w.right + 0.5 && r.top >= w.top - 0.5 && r.bottom <= w.bottom + 0.5), n: cs.length, wall: document.querySelector('.wall').dataset.wall }; });
    chk('wall ' + st + ': frame picture, 3:1, the certificate places (the old ones that can still be earned and one per chapter made) inside it', new RegExp('wall\\.' + st + '\\.webp').test(g.bg) && Math.abs(g.w / g.h - 3) < 0.1 && g.inside && g.n === 5 - hid + madeN && g.wall === 'wall.' + st, g);
    await p.locator('.room').screenshot({ path: 'C:/temp/ws/wall-' + st + '.png' });
    await p.context().close();
  }
  // picture blocked: old row, still usable
  const q = await open(base, 375, 667, { block: /home-living-room-empty\.webp$/ });
  await q.waitForTimeout(300);
  const gq = await q.evaluate(() => ({ cls: document.documentElement.className, pos: getComputedStyle(document.querySelector('.roompiece')).position, ids: [...document.querySelectorAll('.roompiece')].map((e) => e.dataset.room), disp: getComputedStyle(document.querySelector('.floor')).display, bg: getComputedStyle(document.querySelector('.floor')).backgroundImage }));
  chk('blocked picture: class art-home gone, pieces back in the old row (not absolute), five of them', !/art-home/.test(gq.cls) && gq.pos !== 'absolute' && gq.ids.length === 5 && gq.bg === 'none', gq);
  await q.screenshot({ path: 'C:/temp/ws/room-blocked.png', fullPage: true });
  await q.click('[data-furniture="rug.cloud"]');
  chk('blocked picture: buying a piece still works', await q.evaluate(() => state.coins) < 99);
  await q.context().close();
  // placing a piece on the new scene
  const r = await open(base, 375, 667);
  await r.click('[data-furniture="rug.cloud"]');
  chk('placing a piece: the rug shows on its spot, not vacant, coins went down', await r.evaluate(() => { const e = document.querySelector('.roompiece[data-room=rug]'); return !e.classList.contains('vacant') && !!e.querySelector('.g') && state.coins < 99; }));
  await r.locator('.room').screenshot({ path: 'C:/temp/ws/room-placed.png' });
  await r.waitForTimeout(500);
  await r.click('.roompiece[data-room=rug]');
  await r.waitForTimeout(300);
  chk('tapping a placed piece takes it back (free)', await r.evaluate(() => document.querySelector('.roompiece[data-room=rug]').classList.contains('vacant')));
  await r.context().close();
  const f = await open(fileUrl, 375, 667);
  chk('file:// shows the living-room picture', await f.evaluate(() => /home-living-room-empty/.test(getComputedStyle(document.querySelector('.floor')).backgroundImage)));
  await f.context().close();
  // leaving home restores the normal padding
  const l = await open(base, 375, 667);
  await l.evaluate(() => document.querySelector('[data-place=math]').click());
  chk('leaving home: in-home class gone, the panel has its normal padding again', await l.evaluate(() => !document.body.classList.contains('in-home') && parseFloat(getComputedStyle(document.getElementById('panel')).paddingLeft) >= 20));
  await l.context().close();
  chk('no page errors or console errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
