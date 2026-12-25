'use strict';
// Browser check: the effect pictures' demo page (tools/fx-demo.html) - plays every preset one by one on a phone-sized stage (390x844) with the CPU slowed 4 times
// (a slow phone), measures frames per second while it plays, counts what is alive at once, takes three frames of each (SHOTS=<dir>), and checks the rules:
// calm mode shows no drifting things, the answer mode lets only the clouds play, nothing is alive after "stop", no console errors, and the game page itself
// does not load any of these files (the first download of the game does not grow).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-fx-demo.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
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
    await p.evaluate(() => window.__demo.stop()); await p.waitForTimeout(200);
    await p.evaluate((x) => window.__demo.play(x), n);
    const live = [];
    await p.waitForTimeout(250); live.push(await p.evaluate(() => window.__demo.live()));
    for (let k = 0; k < 3; k++) { await p.waitForTimeout(k === 0 ? 750 : 1000); live.push(await p.evaluate(() => window.__demo.live())); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await (await p.$('#stage')).screenshot({ path: SHOTS + '/' + n + '-' + (k + 1) + '.png' }); } }
    if (SHOTS && n === 'butterfly') for (let k = 0; k < 6; k++) { await (await p.$('#stage')).screenshot({ path: SHOTS + '/butterfly-flap-' + (k + 1) + '.png' }); await p.waitForTimeout(60); }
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
  chk('the game page (index.html) does not load fx-layer / fx-presets (first download does not grow)', !/fx-layer|fx-presets/.test(idx));
  const sizes = ['src/ui/fx-layer.js', 'src/ui/fx-presets.js'].map((f) => fs.statSync(f).size);
  console.log('INFO new script sizes (bytes, not in the first download):', sizes.join(', '));
  console.log('INFO fps table (CPU x' + SLOW + '):', rows.map((r) => r.n + '=' + r.fps + '/' + r.live).join(' '));
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
