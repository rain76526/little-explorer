'use strict';
// Browser check: the opening story (16 scenes after the child has chosen who she or he is) and the story player.
// 375x667 (portrait) and 1024x768 (landscape). Fake speech with a length of its own (and a "never ends" version); real clock.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] [NATURAL=1 also plays the 150 seconds without touching anything] node tests/browser/check-story-opening.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const KEY = 'explorer-v9';
const two = (n) => String(n).padStart(2, '0');
const ART = ['01', '02', '03', '04', '05', '06', '07', '08', '08a', '08b', '09', '10', '11', '12', '13', '14'];   // the picture of each of the 16 scenes (8a, 8b have their own)

const fakeSpeech = (ms, never) => () => {
  window.__said = [];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); if (!window.__speechNever) setTimeout(() => u.onend && u.onend(), window.__speechMs); } } });
};

async function open(b, w, h, opts) {
  opts = opts || {};
  const ctx = opts.ctx || await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'no-preference' });
  const p = await ctx.newPage();
  const errs = [], reqs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('request', (r) => { if (/storyboard\.opening\./.test(r.url())) reqs.push(r.url().replace(/^.*storyboard\.opening\./, '')); });
  await p.addInitScript(fakeSpeech());
  await p.addInitScript((ms) => { window.__speechMs = ms; }, opts.speechMs || 300);
  if (opts.never) await p.addInitScript(() => { window.__speechNever = true; });
  if (opts.seed) await p.addInitScript(([s, k]) => { if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); localStorage.setItem(k, s); } }, [opts.seed, opts.seedKey || 'explorer-v8']);
  await p.goto(base); await p.waitForTimeout(500);
  return { p, ctx, errs, reqs };
}
async function pickGirl(p) {
  await p.click('#rolepick .rolecard[data-role=girl]'); await p.waitForTimeout(320);
  await p.click('#rolepick .rolecard[data-role=girl]');
}
const has = (p) => p.evaluate(() => !!document.querySelector('.sp'));
const art = (p) => p.evaluate(() => { const i = document.querySelector('.sp-img'); return i ? i.getAttribute('data-art') : null; });
const stored = (p) => p.evaluate((k) => localStorage.getItem(k), KEY);
const story = async (p) => { const s = await stored(p); return s ? JSON.parse(s).story : null; };
const holdSkip = async (p) => { const r = await p.evaluate(() => { const r = document.querySelector('.sp-skip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.waitForTimeout(950); await p.mouse.up(); };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of [[375, 667], [1024, 768]]) {
    const tag = w + 'x' + h, dir = h > w ? 'portrait' : 'landscape', other = dir === 'portrait' ? 'landscape' : 'portrait';
    // ---------- A: a new player ----------
    let { p, ctx, errs, reqs } = await open(b, w, h);
    chk(tag + ' A1 before the choice there is no opening, the role screen is there', !(await has(p)) && !!(await p.$('#rolepick')));
    await pickGirl(p);
    await p.waitForSelector('.sp', { timeout: 9000 });
    chk(tag + ' A2 the opening starts after the choice is made', (await has(p)) && !(await p.$('#rolepick')));
    await p.waitForFunction(() => document.querySelector('.sp-img.in'), null, { timeout: 5000 });
    chk(tag + ' A3 scene 1: its picture for this way of holding the screen, its sentence as the caption',
      (await art(p)) === 'storyboard.opening.01.' + dir && (await p.evaluate(() => document.querySelector('.sp-cap').textContent)) === '小冒險家，歡迎你。', await art(p));
    const ctl = await p.evaluate(() => [...document.querySelectorAll('.sp button')].map((x) => { const r = x.getBoundingClientRect(), v = getComputedStyle(x); return { cls: x.className, w: Math.round(r.width), h: Math.round(r.height), text: x.innerText.trim(), shown: v.display !== 'none' && r.width > 0, inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, label: x.getAttribute('aria-label') }; }));
    chk(tag + ' A4 four controls (back, again, forward, skip): each at least 48 x 48, in the screen, a picture and no word, each with a label for a screen reader',
      ctl.length === 4 && ctl.every((c) => c.w >= 48 && c.h >= 48 && c.shown && c.inView && c.text === '' && c.label), ctl);
    const bars = await p.evaluate(() => { const g = (s) => document.querySelector(s).getBoundingClientRect(); const sk = g('.sp-skip'), nx = g('.sp-next'), pv = g('.sp-prev'), sy = g('.sp-say'); const dist = (a) => Math.hypot((sk.left + sk.width / 2) - (a.left + a.width / 2), (sk.top + sk.height / 2) - (a.top + a.height / 2)); return { d: Math.round(Math.min(dist(nx), dist(pv), dist(sy))), imgClick: (() => { const i = document.querySelector('.sp-img'); return getComputedStyle(i).pointerEvents; })() }; });
    chk(tag + ' A5 skip is far from the other three (at least 150 px) and a tap on the picture does nothing (pointer-events none)', bars.d >= 150 && bars.imgClick === 'none', bars);
    if (OUT) await p.screenshot({ path: OUT + '/opening-' + tag + '-01.png' });
    // sliding off the button before letting go is not a press; the two big buttons are 64 px (72 px on a wide window)
    const sk = await p.evaluate(() => { const r = document.querySelector('.sp-skip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
    chk(tag + ' A6 skip is a big button (at least 64 px, 72 px on a window 1200 wide)', sk.w >= (w >= 1200 ? 72 : 64) - 0.5 && sk.h >= (w >= 1200 ? 72 : 64) - 0.5, sk);
    await p.mouse.move(sk.x, sk.y); await p.mouse.down(); await p.mouse.move(sk.x - 200, sk.y + 200); await p.mouse.up(); await p.waitForTimeout(400);
    chk(tag + ' A7 pressing and sliding off does not skip', await has(p));
    // stepping with the forward control: scenes 1..14 in order
    const seen = [await art(p)], caps = [];
    for (let i = 2; i <= 16; i++) {
      await p.click('.sp-next'); await p.waitForTimeout(450);
      seen.push(await art(p)); caps.push(await p.evaluate(() => document.querySelector('.sp-cap').textContent));
      if (OUT && [7, 9, 16].includes(i)) { await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/opening-' + tag + '-' + two(i) + '.png' }); }
    }
    chk(tag + ' B1 forward goes through scenes 1..16 in order, each with its own picture for this direction', seen.every((x, i) => x === 'storyboard.opening.' + ART[i] + '.' + dir), seen);
    chk(tag + ' B2 the caption of scene 16 is its first sentence', caps[caps.length - 1] === '冒險家，你有看到那個黃色屋頂的小屋嗎，那是你的家。', caps[caps.length - 1]);
    await p.click('.sp-prev'); await p.waitForTimeout(400);
    chk(tag + ' B3 back goes to scene 15 (picture 13)', (await art(p)) === 'storyboard.opening.13.' + dir);
    await p.click('.sp-say'); await p.waitForTimeout(300);
    chk(tag + ' B4 "again" stays on the scene and says its first sentence again', (await art(p)) === 'storyboard.opening.13.' + dir && (await p.evaluate(() => window.__said.slice(-1)[0])) === '嘿，冒險家！我是奶油，我也是冒險家喔！');
    const before = await stored(p);
    await p.click('.sp-next'); await p.waitForTimeout(450); await p.click('.sp-next'); await p.waitForTimeout(700);
    chk(tag + ' C1 forward on the last scene ends the opening: the player is gone, the child is on the map', !(await has(p)) && (await p.evaluate(() => !!document.getElementById('map') && document.getElementById('title').textContent.includes('歡迎'))));
    const s1 = await story(p), after = JSON.parse(await stored(p));
    chk(tag + ' C2 the ending wrote prologueSeen = true and nothing else of the save changed', s1 && s1.prologueSeen === true && JSON.stringify(Object.assign({}, after, { story: null })) === JSON.stringify(Object.assign({}, JSON.parse(before), { story: null })), { s1 });
    const rq = reqs.filter((x) => x.startsWith('') && /\.(landscape|portrait)\.webp/.test(x));
    chk(tag + ' D1 network: only this direction\'s pictures were asked for (' + dir + '), none of the ' + other + ' ones; ' + rq.length + ' requests, ' + new Set(rq).size + ' different, ' + rq.filter((x) => x.includes(other)).length + ' of the other direction', rq.length > 0 && rq.every((x) => x.includes('.' + dir + '.')) && new Set(rq).size >= 15 && new Set(rq).size <= 16, { n: rq.length, other: rq.filter((x) => x.includes(other)).length, uniq: new Set(rq).size });
    await p.reload(); await p.waitForTimeout(3500);
    chk(tag + ' C3 after a reload the opening does not come again', !(await has(p)));
    // the tree page: look again, writes nothing
    await p.evaluate(() => document.getElementById('gemrow').click()); await p.waitForTimeout(700);
    const btn = await p.evaluate(() => { const x = document.getElementById('openingbtn'); if (!x) return null; const r = x.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), text: x.innerText.trim(), label: x.getAttribute('aria-label') }; });
    chk(tag + ' E1 the tree page has a picture button to see the opening again: at least 48 x 48, no word, a label', !!btn && btn.w >= 48 && btn.h >= 48 && btn.text === '' && !!btn.label, btn);
    const stored0 = await stored(p);
    await p.evaluate(() => document.getElementById('openingbtn').click()); await p.waitForSelector('.sp', { timeout: 5000 }); await p.waitForTimeout(500);
    chk(tag + ' E2 it plays from scene 1', (await art(p)) === 'storyboard.opening.01.' + dir);
    await p.evaluate(() => document.querySelector('.sp-skip').click()); await p.waitForTimeout(500);
    chk(tag + ' E3 skipped (a click with no pointer = keyboard / screen reader skips at once): gone, back on the tree page, the saved text is byte-equal', !(await has(p)) && !!(await p.$('#treebox')) && (await stored(p)) === stored0);
    chk(tag + ' Z1 no page errors', errs.length === 0, errs);
    await ctx.close();

    // ---------- F: skipping by one tap ----------
    ({ p, ctx, errs } = await open(b, w, h));
    await pickGirl(p); await p.waitForSelector('.sp', { timeout: 9000 }); await p.waitForTimeout(800);
    await p.click('.sp-skip'); await p.waitForTimeout(500);
    const sf = await story(p);
    chk(tag + ' F1 one tap on skip skips: gone, on the map, prologueSeen = true saved', !(await has(p)) && sf && sf.prologueSeen === true, sf);
    chk(tag + ' Z2 no page errors', errs.length === 0, errs);
    await ctx.close();

    // ---------- G: reload half way: nothing written, plays again from the start ----------
    ({ p, ctx, errs } = await open(b, w, h));
    await pickGirl(p); await p.waitForSelector('.sp', { timeout: 9000 }); await p.waitForTimeout(600);
    await p.click('.sp-next'); await p.waitForTimeout(400); await p.click('.sp-next'); await p.waitForTimeout(400);
    const mid = await story(p);
    await p.reload(); await p.waitForSelector('.sp', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(700);
    chk(tag + ' G1 half way nothing was written (prologueSeen still false); after a reload it plays again from scene 1', mid && mid.prologueSeen === false && (await art(p)) === 'storyboard.opening.01.' + dir, { mid });
    await ctx.close();

    // ---------- H: the voice never ends; a picture is missing ----------
    ({ p, ctx, errs } = await open(b, w, h, { never: true }));
    await p.route(/storyboard\.opening\.02\./, (r) => r.abort());
    await pickGirl(p); await p.waitForSelector('.sp', { timeout: 15000 });
    const t0 = Date.now();
    await p.waitForFunction(() => (document.querySelector('.sp-img') || {}).getAttribute && document.querySelector('.sp-img').getAttribute('data-art') && document.querySelector('.sp-img').getAttribute('data-art').includes('.02.'), null, { timeout: 30000 });
    const ms = Date.now() - t0;
    chk(tag + ' H1 a voice that never ends does not stall it: scene 2 came by itself after about the 10 s of scene 1 (the voice of each sentence is cut a little after its words are due) (' + ms + ' ms)', ms > 8000 && ms < 24000, ms);
    await p.waitForTimeout(600);
    const brk = await p.evaluate(() => ({ broken: document.querySelector('.sp').classList.contains('broken'), cap: document.querySelector('.sp-cap').textContent }));
    chk(tag + ' H2 a picture that cannot be loaded: the scene still shows its sentence on a plain colour', brk.broken && brk.cap.length > 0, brk);
    await p.click('.sp-next'); await p.waitForTimeout(500);
    chk(tag + ' H3 and the story goes on from it', (await art(p)) === 'storyboard.opening.03.' + dir && !(await p.evaluate(() => document.querySelector('.sp').classList.contains('broken'))));
    await ctx.close();

    // ---------- I: a save that cannot be written still gets the opening (once for the page load), writes nothing ----------
    ({ p, ctx, errs } = await open(b, w, h, { seed: JSON.stringify({ schemaVersion: 99, coins: 1 }), seedKey: KEY }));
    await p.waitForTimeout(1500);
    const blockedPlays = await has(p);
    chk(tag + ' I1 a save from a newer version (cannot be written): the opening is still shown, once, nothing is written', blockedPlays && (await stored(p)) === JSON.stringify({ schemaVersion: 99, coins: 1 }));
    if (blockedPlays) { await p.evaluate(() => document.querySelector('.sp-skip').click()); await p.waitForTimeout(500); }
    chk(tag + ' I2 skipped: gone, and the save is untouched', !(await has(p)) && (await stored(p)) === JSON.stringify({ schemaVersion: 99, coins: 1 }));
    await ctx.close();
  }

  // ---------- L: the reminder of the screen behind ("點選地圖上的居民...", said after 8 s of quiet) must not speak into the story ----------
  {
    const { p, ctx } = await open(b, 375, 667);
    await pickGirl(p); await p.waitForSelector('.sp', { timeout: 9000 }); await p.waitForTimeout(18000);
    const said = await p.evaluate(() => window.__said);
    chk('L1 18 s into the opening (twice the quiet time of the reminder) the reminder has said nothing: ' + said.length + ' sentences said, none of them the map prompt', said.length >= 4 && !said.includes('碰一碰地圖上的居民，開始探險吧！'), said);
    await ctx.close();
  }

  // ---------- M: a low landscape screen: every sentence is ONE line (the box fits the words), inside the screen, above the buttons ----------
  for (const [w, h] of [[667, 375], [568, 320], [812, 375]]) {
    const { p, ctx } = await open(b, w, h);
    await pickGirl(p); await p.waitForSelector('.sp-img.in', { timeout: 9000 });
    const res = await p.evaluate(() => {
      const cap = document.querySelector('.sp-cap'), bar = document.querySelector('.sp-bar'), bad = [];
      let n = 0, widest = 0;
      LE.storyOpening.ACTS.forEach((a) => a.lines.forEach((t) => {
        cap.textContent = t; n++;
        const r = cap.getBoundingClientRect(), lh = parseFloat(getComputedStyle(cap).lineHeight), pad = 12;
        widest = Math.max(widest, r.width);
        if (!(r.height <= lh + pad + 2 && r.left >= 0 && r.right <= innerWidth && r.bottom <= bar.getBoundingClientRect().top + 2)) bad.push([a.n, t.slice(0, 8), Math.round(r.height), Math.round(lh)]);
      }));
      return { n, bad, widest: Math.round(widest), fs: getComputedStyle(cap).fontSize };
    });
    chk('M1 ' + w + 'x' + h + ': all ' + res.n + ' sentences are one line inside the screen above the buttons (font ' + res.fs + ', widest box ' + res.widest + ' px)', res.n === 29 && res.bad.length === 0, res);
    await ctx.close();
  }

  // ---------- J: turning the screen loads the other direction's picture ----------
  {
    const { p, ctx, reqs } = await open(b, 1024, 768);
    await pickGirl(p); await p.waitForSelector('.sp', { timeout: 9000 }); await p.waitForTimeout(600);
    const first = reqs.filter((x) => /portrait/.test(x)).length;
    await p.setViewportSize({ width: 375, height: 667 }); await p.waitForTimeout(800);
    chk('J1 turning the screen to portrait: scene 1 is drawn with its portrait picture (loaded only then: ' + first + ' before, ' + reqs.filter((x) => /portrait/.test(x)).length + ' after)', first === 0 && (await art(p)) === 'storyboard.opening.01.portrait' && reqs.some((x) => x === '01.portrait.webp'), { first, art: await art(p) });
    await ctx.close();
  }

  // ---------- K: an old save that has chosen already: the opening once at the start, after the opening is seen not again ----------
  {
    const seed = JSON.stringify(Object.assign({ schemaVersion: 8, coins: 3, stars: 2, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: 'boy', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: false, chapters: {} }, migration: null }));
    const { p, ctx } = await open(b, 375, 667, { seed });
    await p.waitForSelector('.sp', { timeout: 9000 });
    chk('K1 a player who has chosen already (prologueSeen false) gets the opening at the start, without the role screen', !(await p.$('#rolepick')) && (await has(p)));
    await ctx.close();
  }

  if (process.env.NATURAL) {
    const { p, ctx, errs } = await open(b, 1024, 768, { speechMs: 1500 });
    await pickGirl(p); await p.waitForSelector('.sp', { timeout: 9000 });
    const t0 = Date.now();
    await p.waitForFunction(() => !document.querySelector('.sp'), null, { timeout: 200000 });
    const secs = (Date.now() - t0) / 1000, s = await story(p);
    chk('N1 left alone the opening plays all 16 scenes and ends by itself in about 150 seconds (' + secs.toFixed(1) + ' s), writes prologueSeen, the child is on the map', secs > 145 && secs < 175 && s.prologueSeen === true && (await p.evaluate(() => document.getElementById('title').textContent.includes('歡迎'))), { secs, s });
    chk('N2 no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  await b.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
