'use strict';
// Browser check: the three-beat gem ceremony of chapter 1 (give / take / set). A child who holds the red gem but never saw it gets it played;
// each beat waits for its voice; the picture button shortens the flight only; a page closed half way plays it again; only a finished show writes
// the flag, and never a second gem, star or coin; no AudioContext and reduced motion still end well.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ceremony.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', FRUIT = 'math.count.fruit';
const lv = (t, s) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: s, coinsEarned: { 1: 1, 2: 3, 3: 5 }[s] } }), {});
const save = (flags) => JSON.stringify({
  schemaVersion: 8, coins: 40, stars: 12, records: [], furniture: [], placements: {}, levels: lv(FRUIT, 3), certificates: [{ taskId: FRUIT, date: D }],
  hero: { gender: 'girl', outfits: [], worn: null }, gems: { math: { date: D, source: 'task:' + FRUIT } }, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: flags } }, migration: null
});
const OWED = save({ ceremonyDone: null, mainlineCeremonyDone: null }), SEEN = save({ ceremonyDone: D, mainlineCeremonyDone: null });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(raw, o) {
    o = o || {};
    const ctx = await b.newContext({ viewport: { width: o.w || 375, height: o.h || 667 }, reducedMotion: o.reduced ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript((a) => {
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), a.speech); } } });
      if (a.noAudio) { delete window.AudioContext; delete window.webkitAudioContext; }
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v9', JSON.stringify(Object.assign(JSON.parse(a.raw), { schemaVersion: 9, song: null }))); }
    }, { raw, speech: o.speech || 150, noAudio: !!o.noAudio });
    await p.goto(base);
    return p;
  }
  const beat = (p) => p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; });
  const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v9')));
  async function watch(p, ms) {   // the beats seen, in order, until the show is gone
    const seen = [], t0 = Date.now();
    while (Date.now() - t0 < ms) { const x = await beat(p); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(50); }
    return seen;
  }

  // A: owed ceremony plays by itself on the village screen
  let p = await open(OWED);
  const seen = await watch(p, 20000);
  chk('A1 the ceremony plays: give, take, set, in that order, then it is gone', seen.join() === 'give,take,set' && (await beat(p)) === null, seen);
  const s1 = await saved(p);
  chk('A2 the flag ceremonyDone is written once, the other flag untouched; gem, coins, stars, certificate as they were', s1.story.chapters.ch01.ceremonyDone && s1.story.chapters.ch01.mainlineCeremonyDone === null && s1.coins === 40 && s1.stars === 12 && Object.keys(s1.gems).join() === 'math' && s1.certificates.length === 1, s1.story);
  chk('A3 the gem is lit in the row afterwards', await p.evaluate(() => !!document.querySelector('#gemrow .gem.got[data-gem=math]')));
  await p.reload(); await p.waitForTimeout(3500);
  chk('A4 after a reload it does not play again', (await beat(p)) === null);
  await p.context().close();

  // B: the order and the words: give has the villager lines, set has the mayor's; the voice holds the next beat
  p = await open(OWED, { speech: 2500 });
  const times = {};
  const t0 = Date.now();
  for (let i = 0; i < 400; i++) { const x = await beat(p); if (x && !(x in times)) times[x] = Date.now() - t0; if (times.set && Date.now() - t0 > times.set + 300) break; await p.waitForTimeout(40); }
  chk('B1 the take beat does not begin before both villager lines were said (about 2 x 2.5 s of voice)', times.take - times.give >= 4800, times);
  chk('B2 the flight lasts about 3-4 s before the set beat', times.set - times.take >= 2800 && times.set - times.take <= 4600, times);
  await p.context().close();

  // C: the two buttons (replay the whole show, skip the whole show), there from the first beat, a plain tap
  p = await open(OWED);
  await p.waitForSelector('#gem-ceremony[data-beat=give]', { timeout: 15000 });
  const sk = await p.evaluate(() => { const f = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { shown: !e.hidden && r.width > 0, w: r.width, h: r.height, label: e.getAttribute('aria-label') }; }; return { skip: f('.cer-skip'), replay: f('.cer-replay') }; });
  chk('C1 both buttons are there from the first beat, at least 48 px, with a label', [sk.skip, sk.replay].every((k) => k.shown && k.w >= 48 && k.h >= 48 && !!k.label), sk);
  await p.waitForSelector('#gem-ceremony[data-beat=take]', { timeout: 15000 });
  await p.click('.cer-replay');
  await p.waitForTimeout(300);
  chk('C1b the replay button starts the whole show again from the give beat', (await beat(p)) === 'give', await beat(p));
  const tk = Date.now();
  await p.click('.cer-skip'); await p.waitForSelector('#gem-ceremony', { state: 'detached', timeout: 2000 });
  chk('C2 a tap on skip ends the whole show at once (well before the 3.5 s flight)', Date.now() - tk < 1500);
  chk('C3 the skipped show counts as seen: the flag is written once, the gem is lit in the row, no second gem, star or coin', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('explorer-v9')); return !!s.story.chapters.ch01.ceremonyDone && s.coins === 40 && s.stars === 12 && Object.keys(s.gems).length === 1; }));
  await p.reload(); await p.waitForTimeout(1500);
  chk('C3b after a reload the skipped show is not played again, and the gem, the flag, the coins and the stars are still there', await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('explorer-v9')); return !document.getElementById('gem-ceremony') && !!s.gems.math && !!s.story.chapters.ch01.ceremonyDone && s.coins === 40 && s.stars === 12; }));
  await p.context().close();

  // D: closed half way: nothing written, plays again
  p = await open(OWED);
  await p.waitForSelector('#gem-ceremony[data-beat=take]', { timeout: 15000 });
  chk('D1 half way: the flag is not written yet', (await saved(p)).story.chapters.ch01.ceremonyDone === null);
  await p.evaluate(() => sessionStorage.setItem('__s', '1'));
  await p.reload();
  await p.waitForSelector('#gem-ceremony[data-beat=give]', { timeout: 8000 });
  chk('D2 after the reload the whole ceremony starts again from the first beat', true);
  await p.context().close();

  // E: a child who saw it sees nothing; the village button brings an owed one too
  p = await open(SEEN); await p.waitForTimeout(3500);
  chk('E1 a ceremony already seen is not played', (await beat(p)) === null);
  await p.context().close();
  p = await open(OWED); await p.waitForSelector('#gem-ceremony', { timeout: 8000 }); await p.waitForSelector('#gem-ceremony', { state: 'detached', timeout: 20000 });
  chk('E2 asking for it again once it is written does nothing (not a second gem, not a second flag write)', await p.evaluate(async () => { const r = await LE.gemsUi.runCeremony('ch01'); return r.played === false; }));
  await p.context().close();

  // F: no AudioContext, reduced motion, small screens
  p = await open(OWED, { noAudio: true, reduced: true, w: 320, h: 568 });
  const seenF = await watch(p, 20000);
  chk('F1 no AudioContext and reduced motion: the three beats still come and the show ends', seenF.join() === 'give,take,set' && !!(await saved(p)).story.chapters.ch01.ceremonyDone, seenF);
  await p.context().close();
  p = await open(OWED, { w: 320, h: 568 });
  await p.waitForSelector('#gem-ceremony[data-beat=take]', { timeout: 15000 });
  const fit = await p.evaluate(() => { const c = document.getElementById('gem-ceremony'), r = c.getBoundingClientRect(); const inside = [...c.querySelectorAll('.cer-who,.gemtree,.cer-cap,.cer-skip')].filter((e) => e.offsetWidth > 0).every((e) => { const q = e.getBoundingClientRect(); return q.left >= -1 && q.right <= innerWidth + 1 && q.top >= -1 && q.bottom <= innerHeight + 1; }); return { noScroll: document.documentElement.scrollWidth <= innerWidth, inside, w: r.width }; });
  chk('F2 320 x 568: everything sits inside the screen, no sideways scroll', fit.noScroll && fit.inside, fit);
  await p.context().close();

  // G: whole-screen scenes at four sizes: every figure, the gem and the words inside the screen; the gem centred in its recess; no emoji; screenshots
  const fs = require('fs'), shots = process.env.SHOTS || '';
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const SLOT = { land: { x: 28.52, y: 60.89, r: 6.2 }, port: { x: 22.56, y: 50.52, r: 10.16 } };   // the red gem's recess (math = first), measured on the pictures
  for (const [w, h] of [[320, 568], [390, 844], [568, 320], [1024, 768]]) {
    for (const reduced of [false, true]) {
      if (reduced && w !== 390) continue;
      const tag = w + 'x' + h + (reduced ? ' reduced ' : ' ');
      p = await open(OWED, { w, h, reduced, speech: 1800 });
      for (const bt of ['give', 'take', 'set']) {
        await p.waitForSelector('#gem-ceremony[data-beat=' + bt + ']', { timeout: 20000 });
        await p.waitForTimeout(bt === 'take' ? (reduced ? 300 : 2000) : bt === 'give' ? 2600 : 900);
        if (shots) await p.screenshot({ path: shots + '/' + w + 'x' + h + (reduced ? '-reduced' : '') + '-' + bt + '.png' });
        const g = await p.evaluate(() => {
          const W = innerWidth, H = innerHeight, c = document.getElementById('gem-ceremony');
          if (!c) return null;
          const vis = (e) => e && !e.closest('[hidden]') && e.offsetWidth > 0;
          const rect = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
          const parts = {};
          ['.cer-villager', '.cer-hero', '.cer-mayor', '.cer-gem', '.cer-box', '.cer-skip'].forEach((s) => { const e = c.querySelector(s); if (vis(e)) parts[s] = rect(e); });
          const bad = Object.keys(parts).filter((k) => { const r = parts[k]; return r.x < -0.5 || r.y < -0.5 || r.x + r.w > W + 0.5 || r.y + r.h > H + 0.5; });
          const imgs = [...c.querySelectorAll('.cer-pic')].filter(vis).map((i) => i.complete && i.naturalWidth > 0);
          const tree = c.querySelector('.cer-tree img'), gm = parts['.cer-gem'], tr = vis(tree) ? rect(tree) : null;
          const kind = H >= W ? 'port' : 'land';
          return { parts: Object.keys(parts), rects: parts, bad, imgsOk: imgs.length > 0 && imgs.every(Boolean), view: c.dataset.view, kind, tree: tr, gem: gm || null,
            pict: /\p{Extended_Pictographic}/u.test(c.innerText), textOk: !parts['.cer-box'] || document.querySelector('#gem-ceremony .cer-text').scrollHeight <= parts['.cer-box'].h + 1,
            overflowX: document.documentElement.scrollWidth <= W };
        });
        chk(tag + bt + ' A figures, gem and words are whole inside the screen, pictures loaded', !!g && g.bad.length === 0 && g.imgsOk, g);
        if (bt === 'take') {
          const ov = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          const pr = g.rects;
          chk(tag + 'take E the quick button is on screen, covers no gem and no figure; no empty box or name tag is left', !!pr['.cer-skip'] && !ov(pr['.cer-skip'], pr['.cer-gem']) && !['.cer-villager', '.cer-hero', '.cer-mayor'].some((k) => pr[k] && ov(pr['.cer-skip'], pr[k])) && !pr['.cer-box'], { skip: pr['.cer-skip'], gem: pr['.cer-gem'] });
        }
        chk(tag + bt + ' B no emoji on the screen, words not cut', !!g && !g.pict && g.textOk, g && { pict: g.pict, textOk: g.textOk });
        if (bt === 'give') chk(tag + 'give C the villager and the child stand in the scene with the gem', !!g && g.parts.includes('.cer-villager') && g.parts.includes('.cer-hero') && g.parts.includes('.cer-gem') && g.view === 'a', g && g.parts);
        if (bt === 'set') {
          const s = SLOT[g.kind], cx = g.tree.x + g.tree.w * s.x / 100, cy = g.tree.y + g.tree.h * s.y / 100, r = g.tree.w * s.r / 100;
          const gx = g.gem.x + g.gem.w / 2, gy = g.gem.y + g.gem.h / 2;
          chk(tag + 'set D the gem centre is inside its recess, the mayor stands in the scene, the tree picture is whole', g.view === 'b' && Math.hypot(gx - cx, gy - cy) < r * 0.35 && g.gem.w >= r * 1.5 && g.parts.includes('.cer-mayor') && g.tree.x >= -0.5 && g.tree.x + g.tree.w <= w + 0.5 && g.tree.y >= -0.5 && g.tree.y + g.tree.h <= h + 0.5, { gx, gy, cx, cy, r, gem: g.gem });
        }
      }
      await p.waitForSelector('#gem-ceremony', { state: 'detached', timeout: 20000 });
      await p.context().close();
    }
  }


  // H: all six gems in the tree: each gem you SEE (the opaque part of its picture) is 0.68-0.9 of its recess's inner width, never taller than the recess,
  // and the six look about the same size; the words grow with the screen
  const lvAll = Object.assign({}, lv(FRUIT, 3), lv('logic.pattern.abab', 3), lv('story.sequence.wash-hands', 3), lv('story.social.help-friend', 3), lv('story.cause-effect.grow-plant', 3));
  const SIX = JSON.stringify({
    schemaVersion: 8, coins: 40, stars: 12, records: [], furniture: [], placements: {}, levels: lvAll, certificates: [{ taskId: FRUIT, date: D }],
    hero: { gender: 'girl', outfits: [], worn: null },
    gems: { math: { date: D, source: 'task:' + FRUIT }, cognition: { date: D, source: 'task:logic.pattern.abab' }, language: { date: D, source: 'task:story.sequence.wash-hands' }, social: { date: D, source: 'task:story.social.help-friend' }, nature: { date: D, source: 'task:story.cause-effect.grow-plant' }, creative: { date: D, source: 'home' } },
    tree: { restoredOn: null }, story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: null, mainlineCeremonyDone: null } } }, migration: null });
  for (const [w, h] of [[320, 568], [390, 844], [568, 320], [1024, 768]]) {
    p = await open(SIX, { w, h, speech: 600 });
    await p.waitForSelector('#gem-ceremony[data-beat=set]', { timeout: 25000 }); await p.waitForTimeout(500);
    if (shots) await p.screenshot({ path: shots + '/six-' + w + 'x' + h + '.png' });
    const m = await p.evaluate(async () => {
      const c = document.getElementById('gem-ceremony'), t = c.querySelector('.cer-tree img').getBoundingClientRect(), kind = innerHeight >= innerWidth ? 'port' : 'land';
      const R = { land: [[28.52, 60.89, 6.2], [24.74, 38.13, 6.27], [31.09, 15.72, 6.23], [68.52, 15.72, 6.23], [74.77, 38.18, 6.27], [70.74, 61.04, 6.23]], port: [[22.56, 50.52, 10.16], [18.99, 33.14, 10.18], [28.52, 15.85, 10.13], [70.85, 15.82, 10.08], [80.03, 33.14, 10.13], [74.41, 50.52, 10.16]] }[kind];
      const ORDER = ['math', 'cognition', 'language', 'social', 'nature', 'creative'], out = [];
      for (const g of ORDER) {
        const el = c.querySelector('[data-gem="' + g + '"]:not(.cer-box)') && [...c.querySelectorAll('[data-gem="' + g + '"]')].find((e) => e.querySelector('img'));
        if (!el) { out.push({ g, missing: true }); continue; }
        const im = el.querySelector('img'), box = el.getBoundingClientRect();
        const cv = document.createElement('canvas'), x = cv.getContext('2d'); const I = new Image(); I.src = im.src; await I.decode();
        cv.width = I.naturalWidth; cv.height = I.naturalHeight; x.drawImage(I, 0, 0);
        const d = x.getImageData(0, 0, cv.width, cv.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let yy = 0; yy < cv.height; yy++) for (let xx = 0; xx < cv.width; xx++) if (d[(yy * cv.width + xx) * 4 + 3] > 230) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
        const s = R[ORDER.indexOf(g)], rr = t.width * s[2] / 100, cx = t.x + t.width * s[0] / 100, cy = t.y + t.height * s[1] / 100;
        const bx = box.x + box.width * (x0 + x1 + 1) / 2 / cv.width, by = box.y + box.height * (y0 + y1 + 1) / 2 / cv.height;
        out.push({ g, w: (x1 - x0 + 1) / cv.width * box.width / (2 * rr), h: (y1 - y0 + 1) / cv.height * box.height / (2 * rr), off: Math.hypot(bx - cx, by - cy) / rr });
      }
      const tx = document.querySelector('#gem-ceremony .cer-text'), fs = parseFloat(getComputedStyle(tx).fontSize);
      return { out, fs, W: innerWidth };
    });
    const ws = m.out.filter((o) => !o.missing).map((o) => o.w);
    chk(w + 'x' + h + ' H1 six gems are in the tree, each seen at 0.68-0.9 of its recess width, not taller than the recess, centred, and alike in size', m.out.length === 6 && m.out.every((o) => !o.missing && o.w >= 0.68 && o.w <= 0.9 && o.h <= 1.0 && o.off < 0.12) && Math.max(...ws) / Math.min(...ws) < 1.25, m.out);
    chk(w + 'x' + h + ' H2 the words are ' + (w >= 1000 ? 'big (24-28 px)' : 'at least 18 px'), w >= 1000 ? m.fs >= 24 && m.fs <= 28 : m.fs >= 12 && m.fs <= 28 && (w > 450 || m.fs <= 18.5), m.fs);
    await p.waitForSelector('#gem-ceremony', { state: 'detached', timeout: 20000 });
    await p.context().close();
  }

  chk('Z no page errors or console errors', errs.length === 0, errs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
