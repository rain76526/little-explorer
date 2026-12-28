'use strict';
// Browser check: the effect pictures' demo page (tools/fx-demo.html) - plays every preset one by one on a phone-sized stage (390x844) with the CPU slowed 4 times
// (a slow phone), measures frames per second while it plays, counts what is alive at once, takes three frames of each (SHOTS=<dir>), and checks the rules:
// calm mode shows no drifting things, the answer mode lets only the clouds play, nothing is alive after "stop", no console errors, and the game page itself
// does not load any of these files (the first download of the game does not grow).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-fx-demo.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/';
const SHOTS = process.env.SHOTS, SLOW = Number(process.env.SLOW || 4);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const cdp = await ctx.newCDPSession(p);
  await p.goto(base + 'tools/fx-demo.html'); await p.waitForFunction(() => !!window.__demo);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  const names = await p.evaluate(() => window.__demo.names());
  chk('the demo page lists every preset (' + names.length + ')', names.length >= 20);
  const rows = [];
  for (const n of names) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(n)) continue;
    await p.evaluate(() => window.__demo.stop()); await p.waitForTimeout(200);
    await p.evaluate((x) => window.__demo.play(x), n);
    const live = [];
    await p.waitForTimeout(250); live.push(await p.evaluate(() => window.__demo.live()));
    for (let k = 0; k < 3; k++) {
      await p.waitForTimeout(k === 0 ? 500 : 800); live.push(await p.evaluate(() => window.__demo.live()));
      if (SHOTS) {
        // shoot when the things are at their clearest (nearly all fully visible), not while they fade in or out
        const clear = () => p.evaluate(() => { const e = [...document.querySelectorAll('#stage .fx')]; const o = e.map((w) => Number(getComputedStyle(w).opacity)); return e.length ? o.reduce((a, b) => a + b, 0) / e.length : 0; });
        // a short one-shot (hearts, bubbles, dust, splash) is gone by the second frame: play it again for each frame, and shoot when it is clearest
        if (k > 0 && (await clear()) < 0.3) { await p.evaluate(() => window.__demo.stop()); await p.evaluate((x) => window.__demo.play(x), n); }
        let best = 0, bt = 0; for (let t = 0; t < 60; t++) { const c = await clear(); if (c > best) { best = c; bt = t; } if (c >= 0.8 || (t - bt > 6 && best > 0.5)) break; await p.waitForTimeout(40); }
        fs.mkdirSync(SHOTS, { recursive: true }); await (await p.$('#stage')).screenshot({ path: SHOTS + '/' + n + '-' + (k + 1) + '.png' });
      }
    }
    if (SHOTS && ['light-ring', 'splash', 'notes'].includes(n)) {
      // the ones that grow or travel: also a frame at fixed times after the start (the clearest-moment rule above catches them early)
      await p.evaluate(() => window.__demo.stop()); await p.evaluate((x) => window.__demo.play(x), n);
      let t0 = Date.now();
      for (const at of [350, 700, 1000, 1500]) { await p.waitForTimeout(Math.max(0, at - (Date.now() - t0))); await (await p.$('#stage')).screenshot({ path: SHOTS + '/' + n + '-t' + at + '.png' }); }
    }
    if (n === 'butterfly') {
      // both wings are there: with the wings fully open the visible width on the left of the body and on the right differ by at most 15 %; the whole butterfly is inside the stage
      const worst = { diff: 0, out: 0, seen: 0, first: null };
      for (let t = 0; t < 60; t++) {
        const m = await p.evaluate(() => { const st = document.getElementById('stage').getBoundingClientRect(), e = [...document.querySelectorAll('#stage .fx')], res = [];
          for (let i = 0; i + 2 < e.length; i += 3) { const r = (x) => x.querySelector('img').getBoundingClientRect(), a = r(e[i]), b = r(e[i + 1]), c = r(e[i + 2]), cx = (c.left + c.right) / 2, op = Number(getComputedStyle(e[i]).opacity);
            const sx = (x) => Math.abs(new DOMMatrix(getComputedStyle(x.querySelector('img')).transform).a), an = e[i].getAnimations()[0];
            const lo = Math.min(a.left, b.left, c.left), hi = Math.max(a.right, b.right, c.right);
            res.push({ l: cx - Math.min(a.left, b.left), r: Math.max(a.right, b.right) - cx, open: sx(e[i]) > 0.97 && sx(e[i + 1]) > 0.97, op, inside: lo >= st.left - 1 && hi <= st.right + 1,
              pos: { n: e.length, i: i / 3, left: Math.round(lo - st.left), right: Math.round(st.right - hi), time: an ? Math.round(an.currentTime) : null, dur: an ? an.effect.getComputedTiming().duration : null, delay: an ? an.effect.getComputedTiming().delay : null }, sameTimes: e.slice(i, i + 3).map((x) => Math.round(x.getAnimations()[0].currentTime)) }); } return res; });
        m.forEach((b) => { if (b.op < 0.99) return; worst.seen++; if (!b.inside) { worst.out++; worst.first = worst.first || b.pos; worst.firstTimes = worst.firstTimes || b.sameTimes; } if (b.open) { const d = Math.abs(b.l - b.r) / Math.max(b.l, b.r); if (d > worst.diff) worst.diff = d; } });
        await p.waitForTimeout(40);
      }
      chk('butterfly: with the wings open, the wing width on each side of the body differs by at most 15% (worst ' + Math.round(worst.diff * 100) + '%)', worst.seen > 5 && worst.diff <= 0.15, worst);
      chk('butterfly: the whole butterfly stays inside the stage while visible', worst.out === 0, worst);
      if (SHOTS) for (let k = 0; k < 6; k++) { await (await p.$('#stage')).screenshot({ path: SHOTS + '/butterfly-flap-' + (k + 1) + '.png' }); await p.waitForTimeout(60); }
    }
    const fps = await p.evaluate(() => window.__demo.fps());
    rows.push({ n, fps, live: Math.max(...live) });
    chk(n + ': plays something (' + Math.max(...live) + ' alive), at most 30 at once', Math.max(...live) >= 1 && Math.max(...live) <= 30, live);
    chk(n + ': ' + fps + ' frames per second with the CPU ' + SLOW + 'x slower (30 or more)', fps >= 30, fps);
  }
  // the heaviest mix: several big presets at once (the layer keeps it to 30)
  await p.evaluate(() => window.__demo.stop());
  for (const n of ['rain', 'confetti', 'firefly', 'bubbles', 'leaf-fall']) await p.evaluate((x) => window.__demo.play(x), n);
  await p.waitForTimeout(2500);
  const mix = { fps: await p.evaluate(() => window.__demo.fps()), live: await p.evaluate(() => window.__demo.live()) };
  chk('five big presets at once: at most 30 alive, ' + mix.fps + ' frames per second (30 or more)', mix.live <= 30 && mix.live >= 20 && mix.fps >= 30, mix);
  await p.evaluate(() => window.__demo.stop()); await p.waitForTimeout(500);
  chk('stop clears everything', (await p.evaluate(() => window.__demo.live())) === 0);
  // motion off: the drifting things are not shown, the ones with a resting look are
  await p.evaluate(() => window.__demo.setCalm(true));
  const still = {};
  for (const n of ['rain', 'confetti', 'butterfly', 'leaf-fall', 'light-halo', 'sunbeam', 'cloud-drift', 'rainbow-small']) { await p.evaluate(() => window.__demo.stop()); await p.evaluate((x) => window.__demo.play(x), n); await p.waitForTimeout(150); still[n] = await p.evaluate(() => window.__demo.live()); }
  chk('motion off: rain, confetti, butterflies and falling leaves are not shown', !still.rain && !still.confetti && !still.butterfly && !still['leaf-fall'], still);
  chk('motion off: halo, sunbeam, clouds and the little rainbow stay as pictures', still['light-halo'] > 0 && still.sunbeam > 0 && still['cloud-drift'] > 0 && still['rainbow-small'] > 0, still);
  await p.evaluate(() => window.__demo.setCalm(false)); await p.evaluate(() => window.__demo.stop());
  // answer mode: only the clouds
  await p.check('#answer');
  const ans = {};
  for (const n of ['rain', 'confetti', 'light-halo', 'cloud-drift', 'butterfly']) { await p.evaluate(() => window.__demo.stop()); await p.evaluate((x) => window.__demo.play(x), n); await p.waitForTimeout(150); ans[n] = await p.evaluate(() => window.__demo.live()); }
  chk('answer mode: only the clouds play', ans['cloud-drift'] > 0 && !ans.rain && !ans.confetti && !ans['light-halo'] && !ans.butterfly, ans);
  await p.uncheck('#answer'); await p.evaluate(() => window.__demo.stop());
  // nothing is left behind in the page and the game page does not load these files
  chk('no pictures left in the stage after stop', (await p.evaluate(() => document.querySelectorAll('#stage .fx').length)) === 0);
  const idx = await (await ctx.request.get(base + 'index.html')).text();
  // The ending of the game (finale-ui) needs fx-layer, so index.html loads it; fx-presets (the demo's other effects) is still not loaded by the game page, and the
  // ending's pictures are fetched only when the ending plays: a village that opens does not download them.
  chk('the game page (index.html) does not load fx-presets (the effects nothing in the game uses)', !/fx-presets/.test(idx));
  {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 } }), q = await c2.newPage(), seen = [];
    q.on('request', (r) => seen.push(r.url()));
    await q.addInitScript(() => { window.__LE_NO_OPENING = true; });
    await q.goto(base + 'index.html'); await q.waitForTimeout(3000);
    const files = await q.evaluate(() => ['scene.wisdom-tree.land', 'scene.wisdom-tree.port', 'fx.rainbow-wind', 'fx.star-seed', 'fx.star-leaf', 'badge.explorer'].map((id) => (LE.art.files[id] || {}).file).filter(Boolean));
    const early = files.filter((f) => seen.some((u) => u.indexOf(f) !== -1));
    chk('the ending\'s picture pack is not downloaded when the village opens (' + files.length + ' files looked at)', files.length >= 4 && early.length === 0, early);
    chk('fx-presets.js is not requested by the game page', !seen.some((u) => /fx-presets/.test(u)));
    await c2.close();
  }
  const sizes = ['src/ui/fx-layer.js', 'src/ui/fx-presets.js'].map((f) => fs.statSync(f).size);
  console.log('INFO new script sizes (bytes, not in the first download):', sizes.join(', '));
  console.log('INFO fps table (CPU x' + SLOW + '):', rows.map((r) => r.n + '=' + r.fps + '/' + r.live).join(' '));
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
