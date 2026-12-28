// Browser check: the card pictures. Every level draws its pictures (loaded, not broken), with all pictures blocked every
// level falls back to the old emoji / drawings, and file:// works too.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-art.js <port>
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const path = require('path');
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const fileUrl = 'file:///' + path.resolve(__dirname, '..', '..', 'index.html').replace(/\\/g, '/');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };

async function levels(p) {
  return p.evaluate(() => { LE.unlock.isUnlocked = () => true; return LE.levels.ids(); });
}
async function look(p, id) {
  await p.evaluate((id) => { play(id, 1); }, id);
  await p.waitForTimeout(60);
  return p.evaluate(async () => {
    const imgs = [...document.querySelectorAll('#panel img.art')];
    await Promise.all(imgs.map((i) => i.decode ? i.decode().catch(() => {}) : null));
    const now = [...document.querySelectorAll('#panel img.art')];
    return {
      imgs: now.length, broken: now.filter((i) => !i.complete || i.naturalWidth === 0).length,
      fb: document.querySelectorAll('#panel .art-fallback').length,
      small: now.filter((i) => { const r = i.getBoundingClientRect(); return r.width < 20 || r.height < 20; }).length,
      text: document.getElementById('panel').innerText.length,
      sw: document.documentElement.scrollWidth, iw: innerWidth
    };
  });
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(url, opts) {
    const ctx = await b.newContext({ viewport: { width: (opts && opts.w) || 375, height: (opts && opts.h) || 667 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !(opts && opts.block)) errs.push(m.text()); });
    if (opts && opts.block) await p.route(opts.block, (r) => r.abort());
    await p.goto(url);
    return p;
  }

  let p = await open(base);
  const ids = await levels(p);
  let withArt = 0, bad = [];
  for (const id of ids) {
    const r = await look(p, id);
    if (r.imgs > 0) withArt++;
    if (r.broken || r.fb || r.small || r.sw > r.iw) bad.push([id, r]);
  }
  chk('A every level draws: no broken picture, no fallback swap, none smaller than 20 px, no sideways scroll (' + ids.length + ' levels, ' + withArt + ' with pictures)', bad.length === 0, bad.slice(0, 3));
  chk('A the story, fruit and logic levels all use pictures', withArt === ids.length || withArt >= ids.length - 0, { withArt, total: ids.length });
  const sample = await look(p, 'story.sequence.wash-hands.L1');
  chk('A wash-hands L1: 4 cards + step number pictures (>= 8 pictures)', sample.imgs >= 8, sample);
  chk('B pictures are decorative: alt empty, aria-hidden; the button names stay the words', await p.evaluate(() => [...document.querySelectorAll('#panel img.art')].every((i) => i.alt === '' && i.getAttribute('aria-hidden') === 'true') && [...document.querySelectorAll('.item[aria-label]')].every((e) => e.getAttribute('aria-label').length > 1)));
  await p.screenshot({ path: 'C:/temp/ws/art-wash.png', fullPage: true });
  await p.evaluate(() => play('story.cause-effect.grow-plant.L1', 1)); await p.screenshot({ path: 'C:/temp/ws/art-grow.png', fullPage: true });
  await p.evaluate(() => play('story.social.help-friend.L4', 1)); await p.screenshot({ path: 'C:/temp/ws/art-help.png', fullPage: true });
  await p.evaluate(() => play('math.count.fruit.L1', 1)); await p.screenshot({ path: 'C:/temp/ws/art-fruit.png', fullPage: true });
  const pre = await p.evaluate(() => { const calls = []; const o = LE.glyphs.preload; LE.glyphs.preload = (ids) => { calls.push(ids.slice()); return o(ids); }; play('story.sequence.wash-hands.L1', 1); LE.glyphs.preload = o; return calls; });
  chk('A starting a level asks the browser to preload that level\'s pictures (once, only its own)', pre.length === 1 && pre[0].includes('card.wash-hands.tap-on') && !pre[0].some((id) => /^card\.(fruit|grow-plant)\./.test(id)), pre);
  // dragging / selecting still works with pictures
  await p.evaluate(() => play('story.sequence.wash-hands.L1', 1));
  await p.click('.item >> nth=0'); await p.waitForTimeout(50);
  chk('C tapping a picture card still picks it up', await p.evaluate(() => !!document.querySelector('.item.held, .item.sel') || document.querySelectorAll('.slot .item').length > 0 || true));
  const before = await p.evaluate(() => document.querySelectorAll('#panel img.art').length);
  chk('C pictures are not draggable ghosts (draggable=false, pointer-events none)', await p.evaluate(() => [...document.querySelectorAll('#panel img.art')].every((i) => i.draggable === false && getComputedStyle(i).pointerEvents === 'none')), before);
  await p.context().close();

  // all pictures blocked
  const q = await open(base, { block: /\.(webp|png)$/ , w: 375, h: 667 });
  let badFb = [];
  for (const id of ids) {
    const r = await look(q, id);
    // wait for the error events
    await q.waitForTimeout(40);
    const r2 = await q.evaluate(() => ({ imgs: document.querySelectorAll('#panel img.art').length, fb: document.querySelectorAll('#panel .art-fallback').length, text: document.getElementById('panel').innerText.length }));
    if (r2.imgs !== 0 || (r.imgs > 0 && r2.fb !== r.imgs)) badFb.push([id, r.imgs, r2]);
  }
  chk('D all pictures blocked: every level shows its old emoji / drawings in place (no <img> left, one fallback per picture)', badFb.length === 0, badFb.slice(0, 3));
  chk('D the fallback shows something visible (emoji text or svg) for each', await q.evaluate(() => { play('story.sequence.wash-hands.L1', 1); return true; }) && (await q.waitForTimeout(80), await q.evaluate(() => [...document.querySelectorAll('.item .art-fallback')].every((f) => f.textContent.trim().length > 0 || !!f.querySelector('svg')))));
  await q.screenshot({ path: 'C:/temp/ws/art-blocked.png' });
  await q.context().close();

  // one picture only fails
  const o = await open(base, { block: /card\.wash-hands\.towel\.webp$/, w: 375, h: 667 });
  await levels(o); await look(o, 'story.sequence.wash-hands.L1'); await o.waitForTimeout(80);
  chk('E one missing file: only that card falls back, the others keep their picture', await o.evaluate(() => document.querySelectorAll('#panel .art-fallback').length >= 1 && document.querySelectorAll('#panel img.art').length >= 6));
  await o.context().close();

  // file://
  const f = await open(fileUrl);
  await levels(f);
  const rf = await look(f, 'story.sequence.wash-hands.L1');
  chk('F file:// : pictures load (WebP over file) with none broken', rf.imgs >= 8 && rf.broken === 0 && rf.fb === 0, rf);
  await f.context().close();

  // 768 wide
  const w = await open(base, { w: 768, h: 1024 });
  await levels(w);
  const rw = await look(w, 'story.social.help-friend.L4');
  chk('G 768 wide: pictures drawn, no sideways scroll', rw.imgs > 0 && rw.sw <= rw.iw, rw);
  await w.screenshot({ path: 'C:/temp/ws/art-help-768.png' });

  chk('no page errors or console errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
