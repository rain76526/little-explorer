// Browser check: the 14 symbol pictures on the water sort board (pixel difference between every pair at the size they are drawn,
// each colour keeps a different symbol, one failed picture falls back to the drawn pattern for that colour only, all blocked).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-watersort-patterns.js <port>
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const path = require('path');
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const fileUrl = 'file:///' + path.resolve(__dirname, '..', '..', 'index.html').replace(/\\/g, '/');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OPEN = (id) => { LE.minigame.zone.show({ view: 'zone' }, 'none'); LE.minigame.zone.show({ view: 'game', game: 'watersort' }, 'none'); LE.minigame.watersortUI.open(id, { back() {}, clear, progress: LE.minigame.zone.progress() }); };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function page(w, h, url, block) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !block) errs.push(m.text()); });
    if (block) await p.route(block, (r) => r.abort());
    await p.goto(url || base);
    return p;
  }
  let p = await page(375, 667);
  const sixteen = await p.evaluate(() => LE.minigame.watersort.catalog.levels().find((l) => l.board.split('|').length === 16).id);
  await p.evaluate(OPEN, sixteen); await p.waitForTimeout(400);
  const r = await p.evaluate(() => {
    const syms = [...document.querySelectorAll('.wsbottle:first-child .ws-symbol, .ws-symbol')];
    const loaded = syms.length > 0 && syms.every((i) => true);
    return { n: syms.length, colors: [...new Set(syms.map((s) => s.dataset.color))].length, layers: document.querySelectorAll('.ws-layer').length };
  });
  chk('A the board draws symbol pictures instead of drawn patterns (one per layer)', r.n > 0 && r.n === r.layers, r);
  const per = await p.evaluate(() => { const m = {}; document.querySelectorAll('.ws-symbol').forEach((s) => { m[s.dataset.color] = s.getAttribute('href'); }); return m; });
  chk('A each colour that is on this board has its own picture (no two colours share one)', new Set(Object.values(per)).size === Object.keys(per).length, per);
  // pixel difference between every pair of the 14 symbols, drawn at the size used on a 375 phone (about 18 px), black on white
  const diff = await p.evaluate(async () => {
    const A = LE.art.files, ids = Object.keys(A).filter((k) => /^pattern-/.test(k)).sort();
    const S = 19, data = {};
    for (const id of ids) {
      const im = new Image(); im.src = A[id].file; await im.decode();
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.drawImage(im, 0, 0, S, S);
      const d = x.getImageData(0, 0, S, S).data, ink = [];
      for (let i = 0; i < d.length; i += 4) ink.push(255 - (d[i] + d[i + 1] + d[i + 2]) / 3);
      data[id] = ink;
    }
    let min = 1, pair = null; const rows = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      let diffs = 0, union = 0;
      for (let k = 0; k < S * S; k++) { const a = data[ids[i]][k] > 60, c = data[ids[j]][k] > 60; if (a || c) union++; if (a !== c) diffs++; }
      const f = diffs / union; if (f < min) { min = f; pair = [ids[i], ids[j]]; }
    }
    const inkShare = ids.map((id) => +(data[id].filter((v) => v > 60).length / (S * S)).toFixed(2));
    return { n: ids.length, min: +min.toFixed(3), pair, inkShare };
  });
  chk('B 14 symbol pictures in the manifest, every pair differs by at least 30 % of the dark pixels at 19 px (measured minimum ' + diff.min + ' for ' + (diff.pair || []).join(' / ') + ')', diff.n === 14 && diff.min >= 0.30, diff);
  chk('B every symbol has visible ink at 19 px (at least 8 % of the box)', diff.inkShare.every((v) => v >= 0.08), diff.inkShare);
  await p.locator('#wsboard').screenshot({ path: 'C:/temp/ws/patterns-375-16.png' });
  const p768 = await page(768, 1024); await p768.evaluate(OPEN, sixteen); await p768.waitForTimeout(400);
  await p768.locator('#wsboard').screenshot({ path: 'C:/temp/ws/patterns-768-16.png' });
  await p768.context().close();
  // a one-bottle-per-colour board to see all 14 symbols on their colours
  await p.evaluate(() => { const ids = LE.minigame.watersort.catalog.levels(); });
  await p.context().close();

  // one picture fails: only that colour falls back
  const q = await page(375, 667, base, /pattern-02\.webp$/);
  await q.evaluate(OPEN, sixteen); await q.waitForTimeout(500);
  const fq = await q.evaluate(() => ({ sym: [...document.querySelectorAll('.ws-symbol')].map((s) => +s.dataset.color), layers: [...document.querySelectorAll('.ws-layer')].map((s) => ({ c: +s.dataset.color, fill: s.getAttribute('fill') })) }));
  chk('C pattern-02 blocked: colour 1 is drawn with its pattern (url fill), the other colours keep their symbols', !fq.sym.includes(1) && fq.layers.filter((l) => l.c === 1).every((l) => /^url\(/.test(l.fill)) && fq.sym.length > 0 && fq.layers.filter((l) => l.c !== 1).every((l) => !/^url\(/.test(l.fill)), fq);
  await q.context().close();
  // all blocked
  const z = await page(375, 667, base, /pattern-\d\d\.webp$/);
  await z.evaluate(OPEN, sixteen); await z.waitForTimeout(500);
  chk('D all symbol pictures blocked: no <image> symbol, every layer drawn with its pattern, board still plays', await z.evaluate(() => document.querySelectorAll('.ws-symbol').length === 0 && [...document.querySelectorAll('.ws-layer')].every((l) => /^url\(/.test(l.getAttribute('fill')))));
  await z.click('.wsbottle[data-index="0"]');
  chk('D and a tap still selects', await z.$eval('.wsbottle[data-index="0"]', (e) => e.getAttribute('aria-pressed') === 'true'));
  await z.context().close();
  const f = await page(375, 667, fileUrl);
  await f.evaluate(OPEN, sixteen); await f.waitForTimeout(400);
  chk('E file:// draws symbol pictures', await f.evaluate(() => document.querySelectorAll('.ws-symbol').length > 0));
  await f.context().close();
  chk('no page errors or console errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
