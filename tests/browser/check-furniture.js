// Browser check: the 15 pieces of furniture show their pictures in the living room (5 places x 3 styles, 4 widths) and on their buttons;
// lamps on the lower shelf, plants on the upper shelf, rug flat on the floor, table and chair on the floor and not inside the sofa;
// every picture that cannot load goes back to its old drawing on the old spot; one missing file only changes its own piece.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-furniture.js <port>   (SHOTS=<folder> keeps room screenshots)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';
const SETS = [['rug.rainbow', 'table.wood', 'chair.red', 'lamp.sun', 'plant.sprout'], ['rug.star', 'table.round', 'chair.blue', 'lamp.moon', 'plant.sunflower'], ['rug.cloud', 'table.picnic', 'chair.yellow', 'lamp.star', 'plant.flower']];
const OLD = { rug: [50, 84], table: [44, 60], chair: [24, 60], lamp: [91, 27], plant: [75, 12] };   // the spots of the old drawings (percent)
const SOFA = [0.57, 0.395, 0.90, 0.70];                                                           // the sofa in the room picture (fractions)

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, set, opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: w, height: w > 900 ? 800 : 700 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !opts.block) errs.push(m.text()); });
    if (opts.block) await p.route(opts.block, (r) => r.abort());
    await p.goto(base);
    await p.evaluate(() => { state.coins = 99; });
    await p.evaluate(() => document.querySelector('[data-place=home]').click());
    await p.waitForTimeout(250);
    for (const id of set) { await p.click('.style[data-furniture="' + id + '"]'); await p.waitForTimeout(100); }
    await p.waitForTimeout(150);
    return p;
  }
  const geo = (p) => p.evaluate(() => {
    const f = document.querySelector('.floor').getBoundingClientRect(), out = {};
    document.querySelectorAll('.roompiece').forEach((e) => {
      const img = e.querySelector('img.art'), r = (img || e).getBoundingClientRect(), a = getComputedStyle(e, '::after');
      out[e.dataset.room] = { art: img ? img.dataset.art : null, l: (r.left - f.left) / f.width, t: (r.top - f.top) / f.height, r: (r.right - f.left) / f.width, b: (r.bottom - f.top) / f.height, px: [r.width, r.height], tap: [Math.max(e.getBoundingClientRect().width, parseFloat(a.width) || 0), Math.max(e.getBoundingClientRect().height, parseFloat(a.height) || 0)], pic: e.classList.contains('pic'), emoji: !!e.querySelector('.gicon, svg, span:not(.g)'), ok: !!(img && img.complete && img.naturalWidth > 0) };
    });
    return { f: { w: f.width, h: f.height }, pieces: out, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  const hit = (a, c) => a.l < c[2] && a.r > c[0] && a.t < c[3] && a.b > c[1];

  for (const w of [320, 375, 768, 1280]) {
    for (let k = 0; k < 3; k++) {
      const p = await open(w, SETS[k]);
      const g = await geo(p), P = g.pieces;
      const ids = ['rug', 'table', 'chair', 'lamp', 'plant'];
      chk(w + ' set ' + k + ': each piece shows its own picture (' + SETS[k].join(', ') + ')', ids.every((s, i) => P[s] && P[s].art === 'furn.' + SETS[k][i] && P[s].ok), ids.map((s) => P[s] && P[s].art));
      chk(w + ' set ' + k + ': every picture is wholly inside the room', ids.every((s) => P[s].l >= -0.002 && P[s].t >= -0.002 && P[s].r <= 1.002 && P[s].b <= 1.002), ids.map((s) => [s, P[s].l, P[s].t, P[s].r, P[s].b].join(' ')));
      chk(w + ' set ' + k + ': lamp stands on the lower shelf (right side, feet at 30-36% down)', P.lamp.b > 0.30 && P.lamp.b < 0.36 && P.lamp.l > 0.74 && P.lamp.r < 0.97, P.lamp);
      chk(w + ' set ' + k + ': plant stands on the upper shelf, left of the books (feet at 14-18% down)', P.plant.b > 0.14 && P.plant.b < 0.18 && P.plant.l > 0.72 && P.plant.r < 0.84 && P.plant.t >= 0, P.plant);
      chk(w + ' set ' + k + ': the lamp is above nothing but shelf: it does not reach the upper shelf', P.lamp.t > P.plant.b + 0.02, [P.lamp.t, P.plant.b]);
      chk(w + ' set ' + k + ': rug lies on the floor (below the wall line, centred, wider than tall)', P.rug.t > 0.62 && P.rug.b <= 1.002 && P.rug.px[0] > P.rug.px[1] * 1.3, P.rug);
      chk(w + ' set ' + k + ': table and chair stand on the floor and are not inside the sofa', ['table', 'chair'].every((s) => P[s].b > 0.8 && P[s].b < 0.98 && !hit(P[s], SOFA)), [P.table, P.chair]);
      chk(w + ' set ' + k + ': table and chair do not cover each other', !hit(P.table, [P.chair.l, P.chair.t, P.chair.r, P.chair.b]), [P.table, P.chair]);
      chk(w + ' set ' + k + ': every piece can be tapped with a >= 48 x 48 px area', ids.every((s) => P[s].tap[0] >= 47.5 && P[s].tap[1] >= 47.5), ids.map((s) => [s, P[s].tap]));
      chk(w + ' set ' + k + ': no sideways scroll', g.sw <= g.iw, g);
      if (OUT) await p.locator('.room').screenshot({ path: OUT + '/room-' + w + '-set' + k + '.png' });
      await p.close();
    }
  }

  // the buttons below the room: all 15 pieces as pictures
  let p = await open(375, SETS[0]);
  const th = await p.$$eval('.style[data-furniture]:not([data-furniture^=wall])', (a) => a.map((e) => { const i = e.querySelector('.g img.art'); return [e.dataset.furniture, i ? i.dataset.art : null, !!i && i.naturalWidth > 0, Math.round(e.getBoundingClientRect().height)]; }));
  chk('T all 15 style buttons show their picture', th.length === 15 && th.every((x) => x[1] === 'furn.' + x[0] && x[2]), th.filter((x) => x[1] !== 'furn.' + x[0] || !x[2]));
  chk('T2 each style button is still at least 72 px high (tap size)', th.every((x) => x[3] >= 70), th.map((x) => x[3]));
  // tapping a piece in the room puts it away: the empty place label is back
  await p.click('.roompiece[data-room=lamp]');
  await p.waitForTimeout(200);
  const vac = await p.evaluate(() => { const e = document.querySelector('.roompiece[data-room=lamp]'); return [e.classList.contains('vacant'), e.classList.contains('pic'), e.disabled]; });
  chk('R tapping a placed piece takes it away: the empty-place label returns (not a picture)', vac[0] && !vac[1] && vac[2], vac);
  await p.close();

  // every furniture picture blocked: old drawings on the old spots, size and tap box as before, the room still works
  p = await open(375, SETS[1], { block: '**/assets/art/furniture/**' });
  const gb = await geo(p), B = gb.pieces;
  chk('X furniture pictures blocked: every piece is its old drawing again, none empty or broken', Object.keys(B).length === 5 && Object.keys(B).every((s) => !B[s].pic && !B[s].art && B[s].tap[0] >= 47.5 && B[s].tap[1] >= 47.5), B);
  const off = Object.keys(B).filter((s) => { const c = [(B[s].l + B[s].r) / 2, (B[s].t + B[s].b) / 2]; return Math.abs(c[0] * 100 - OLD[s][0]) > 1.5 || Math.abs(c[1] * 100 - OLD[s][1]) > 1.5; });
  chk('X2 blocked: the old drawings are back on the old spots', off.length === 0, off);
  const tb = await p.$$eval('.style[data-furniture]:not([data-furniture^=wall])', (a) => a.map((e) => [e.querySelectorAll('.g img.art').length, e.querySelector('.g').textContent.length + e.querySelectorAll('.g svg, .g img').length]));
  chk('X3 blocked: the style buttons show their old drawings (15 of them, no picture left)', tb.length === 15 && tb.every((x) => x[0] === 0 && x[1] > 0), tb);
  if (OUT) await p.locator('.room').screenshot({ path: OUT + '/room-blocked-375.png' });
  await p.close();

  // one file missing: only that piece goes back
  p = await open(375, SETS[0], { block: '**/furn.lamp.sun.webp' });
  const g1 = await geo(p), Q = g1.pieces;
  chk('Y one lamp file blocked: the lamp is its old drawing, the other four are still pictures', !Q.lamp.pic && !Q.lamp.art && Q.rug.pic && Q.table.pic && Q.chair.pic && Q.plant.pic, Object.keys(Q).map((s) => [s, Q[s].pic, Q[s].art]));
  await p.close();

  chk('Z no console errors or page errors', errs.length === 0, errs);
  console.log('pass', pass, 'fail', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
