'use strict';
// Browser check: in the puzzle every button a child must press can really be pressed - the pictures of the picker, the piece counts, and the two
// buttons after the picture is whole. As in check-next-visible.js: no auto-scrolling click; document.elementFromPoint at the middle and four points
// near the corners must hit the button, the press is a mouse press at those coordinates. Six window sizes (390x664 is a phone's browser with its
// address bar). The puzzle is solved by touching a piece and then its cell, like a child.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-puzzle-next-visible.js <port> [WxH]
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seedAll = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]].filter(([w, h]) => !process.argv[3] || process.argv[3] === w + 'x' + h);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const FULL = (() => { const v = JSON.parse(seedAll.SAVE); for (let k = 1; k <= 4; k++) v.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); })();

async function probe(p, sel) {
  return p.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null;
    const q = e.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const hits = [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]].map(([fx, fy]) => { const x = q.left + q.width * fx, y = q.top + q.height * fy; if (x < 0 || y < 0 || x > W || y > H) return false; const t = document.elementFromPoint(x, y); return !!t && e.contains(t); });
    return { w: Math.round(q.width), h: Math.round(q.height), cx: q.left + q.width / 2, cy: q.top + q.height / 2, hits: hits, inside: q.left >= 0 && q.top >= 0 && q.right <= W && q.bottom <= H };
  }, sel);
}
const judge = (T, r, min) => { chk(T + ': the button exists', !!r); if (!r) return; chk(T + ': inside the window and every probe point reaches it (' + r.hits.join(',') + ')', r.inside && r.hits.every(Boolean), r); chk(T + ': at least ' + min + ' px (' + r.w + 'x' + r.h + ')', r.w >= min && r.h >= min, r); };

async function run(b, w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(10000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((s) => { window.__LE_NO_OPENING = true; window.__pzSeed = 7; window.__pzIdle = 600000; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, FULL);
  await p.goto(base); await p.waitForTimeout(800);
  const W = w + 'x' + h + ' puzzle';
  await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=puzzle]'); await p.click('.gamecard[data-game=puzzle]'); await p.waitForSelector('.pz-thumb');
  await p.waitForTimeout(400);
  // the picker: every picture can be touched
  const pics = await p.evaluate(() => [...document.querySelectorAll('.pz-thumb')].map((e) => e.dataset.pic));
  for (const id of pics) judge(W + ' picker ' + id, await probe(p, '.pz-thumb[data-pic=' + id + ']'), 60);
  for (const pic of ['village', pics.filter((x) => x !== 'village')[0]].filter(Boolean)) {
    const open = await p.evaluate((i) => document.querySelector('.pz-thumb[data-pic=' + i + ']').dataset.state === 'open', pic);
    if (!open) continue;
    for (const n of [4, 6, 9, 12].filter((q) => w >= 340 || q <= 6)) {   // (below 340 px wide only 4 and 6 pieces are offered)
      const T = W + ' ' + pic + ' ' + n;
      let r = await probe(p, '.pz-thumb[data-pic=' + pic + ']'); await p.mouse.click(r.cx, r.cy); await p.waitForSelector('.pz-count'); await p.waitForTimeout(300);
      if (n === 4) for (const k of [4, 6, 9, 12].filter((q) => w >= 340 || q <= 6)) judge(W + ' ' + pic + ' count ' + k, await probe(p, '.pz-count[data-count="' + k + '"]'), 60);
      r = await probe(p, '.pz-count[data-count="' + n + '"]'); await p.mouse.click(r.cx, r.cy); await p.waitForSelector('.pz-piece'); await p.waitForTimeout(300);
      // solve it with real mouse touches: a piece, then its own cell
      for (let q = 0; q < n; q++) {
        const done = await p.evaluate(() => !!document.querySelector('#pzagain'));
        if (done) break;
        const s = await p.evaluate(() => { const g = LE.minigame.puzzleUI._state().game; return { board: g.board.slice() }; });
        if (s.board[q] !== null) continue;
        const a = await probe(p, '.pz-piece[data-piece="' + q + '"]'), c = await probe(p, '.pz-cell[data-cell="' + q + '"]');
        if (!a || !c) continue;
        await p.mouse.click(a.cx, a.cy); await p.waitForTimeout(80); await p.mouse.click(c.cx, c.cy); await p.waitForTimeout(260);
      }
      await p.waitForSelector('#pzagain', { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(1600);
      const a = await probe(p, '#pzagain'), f = await probe(p, '#pzpics');
      judge(T + ' done: other picture', f, h <= 400 ? 48 : 64); judge(T + ' done: again', a, 48);
      {   // the same pictures and order as after a story level: again before on (left of it, or above it when they stand in a column), each picture centred in its button and filling 70 % or more
        const L = await p.evaluate(() => { document.getAnimations().forEach((x) => x.cancel()); const box = (e) => e.getBoundingClientRect(), f = document.getElementById('pzpics'), a = document.getElementById('pzagain'); if (!f || !a) return null; const inner = (btn) => { const im = btn.querySelector('.ib img.art, .ib svg') || btn.querySelector('.ib'), q = box(im), b = box(btn); return { fill: Math.min(q.width / b.width, q.height / b.height), dx: Math.abs(q.left + q.width / 2 - (b.left + b.width / 2)), dy: Math.abs(q.top + q.height / 2 - (b.top + b.height / 2)) }; }; return { before: box(a).left < box(f).left || box(a).top < box(f).top, f: inner(f), a: inner(a) }; });
        chk(T + ' done: again comes before on', !!L && L.before, L); if (L) chk(T + ' done: each picture is centred in its button (3 px) and fills 70 % or more', [L.f, L.a].every((x) => x.fill >= 0.7 && x.dx <= 3 && x.dy <= 3), L);
      }
      if (f && n === 4 && pic === 'village') { await p.screenshot({ path: (process.env.SHOTS || 'C:/temp') + '/pznv-' + w + 'x' + h + '.png' }); }
      if (n < 12 && a && f) { const over = await p.evaluate(() => { const n2 = document.querySelector('.scene-npc'); if (!n2 || getComputedStyle(n2).display === 'none') return null; const nr = n2.getBoundingClientRect(); return ['#pzagain', '#pzpics'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return !(r.right <= nr.left || r.left >= nr.right || r.bottom <= nr.top || r.top >= nr.bottom); }); }); chk(T + ' done: neither button is over the character (his face stays clear)', over === null || !over.some(Boolean), over); }
      if (n < 12 && a) { await p.mouse.click(a.cx, a.cy); await p.waitForSelector('.pz-piece', { timeout: 8000 }).catch(() => {}); chk(T + ': a press on "again" starts the picture again', !!(await p.$('.pz-piece')) && !(await p.$('#pzagain'))); await p.evaluate(() => document.querySelector('#pzpics, .pz-nav-back') && 0); }
      const f2 = await probe(p, '#pzpics');
      if (f2) { await p.mouse.click(f2.cx, f2.cy); await p.waitForSelector('.pz-thumb', { timeout: 8000 }).catch(() => {}); chk(T + ': a press on "other picture" shows the pictures', !!(await p.$('.pz-thumb'))); }
      else { await p.goto(base); await p.waitForTimeout(500); await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=puzzle]'); await p.click('.gamecard[data-game=puzzle]'); await p.waitForSelector('.pz-thumb'); }
    }
  }
  chk(W + ': no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(([w, h]) => run(b, w, h).catch((e) => chk(w + 'x' + h + ' ran (' + e.message.slice(0, 160) + ')', false))));
  console.log(pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
