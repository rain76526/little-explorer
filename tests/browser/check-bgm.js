'use strict';
// Browser check of the background music. The game page is served with bgm-boot.js added (a stand-in for the wiring), headless Chrome, a real AudioContext.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-bgm.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs'), path = require('path');
const base = 'http://127.0.0.1:' + process.argv[2] + '/';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--autoplay-policy=document-user-activation-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(), errs = [], reqs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('request', (r) => reqs.push(r.url().replace(base, '')));
  const open = async () => { await p.goto(base + 'index.html'); await p.addScriptTag({ url: '/src/audio/bgm-boot.js' }); await wait(700); };   // the page, then the boot script (a stand-in for its tag in index.html)
  await open();
  const mp3 = () => reqs.filter((u) => /\.mp3/.test(u) && /bgm\//.test(u));
  const st = () => p.evaluate(() => { const i = LE.bgm.impl(); return i ? i.state() : null; });

  // 1. first load: nothing of the music except the small boot file
  chk('first load: no music file and no music code requested', mp3().length === 0 && !reqs.some((u) => /audio\/bgm(-core)?\.js/.test(u)), reqs.filter((u) => /bgm/.test(u)));
  chk('first load: only bgm-boot.js (under 4 KB) is fetched', reqs.some((u) => /bgm-boot\.js/.test(u)) && fs.statSync('src/audio/bgm-boot.js').size < 4096, fs.statSync('src/audio/bgm-boot.js').size);
  chk('no audio context before the first tap', (await st()) === null);
  await p.evaluate(() => LE.bgm.screen({ place: 'map' }));
  await wait(500); chk('a screen message before the tap starts nothing', mp3().length === 0);

  // 2. the first tap
  await p.mouse.click(200, 400); await wait(2500);
  chk('after the first tap: music code and the village song are fetched, once', mp3().filter((u) => /village/.test(u)).length === 1 && reqs.some((u) => /audio\/bgm\.js/.test(u)), reqs.filter((u) => /bgm/.test(u)));
  let s = await st();
  chk('the village song plays: context running, song village, normal level', s && s.ctx === 'running' && s.song === 'village' && s.level === 'normal', s);
  const core = await p.evaluate(() => ({ g: LE.bgmCore.trackGain(LE.bgmCore.TRACKS.village, 14), gs: LE.bgmCore.trackGain(LE.bgmCore.TRACKS.village, 24) }));
  await wait(1800); s = await st();
  chk('normal level gain = the 14 dB value (' + core.g.toFixed(3) + ')', s && Math.abs(s.gain - core.g) < 0.01, s);
  chk('loop: starts 0.25 s in and runs the song\'s exact length', s && Math.abs(s.loop.start - 0.25) < 1e-6 && Math.abs(s.loop.end - 119.043288) < 1e-3, s && s.loop);
  const file = fs.statSync('assets/audio/bgm/village.mp3').size; chk('village file under 1.5 MB (' + file + ')', file < 1.5 * 1048576);

  // 3. the seam: decode the file the way the page does and look at the join
  const seam = await p.evaluate(async () => {
    const ab = await (await fetch('assets/audio/bgm/village.mp3')).arrayBuffer(), c = new OfflineAudioContext(1, 44100, 44100), buf = await c.decodeAudioData(ab), d = buf.getChannelData(0), t = LE.bgmCore.TRACKS.village, pts = LE.bgmCore.loopPoints(t);
    const si = Math.round(pts.start * buf.sampleRate), ei = Math.round(Math.min(pts.end, buf.duration) * buf.sampleRate);
    return { dur: buf.duration, want: pts.fileSeconds, seam: LE.bgmCore.seamJump(d, si, ei, 441), headSilence: d.findIndex((x) => Math.abs(x) > 0.01) / buf.sampleRate };
  });
  chk('decoded length is the song plus 1 s of padding (within 0.15 s)', Math.abs(seam.dur - seam.want) < 0.15, seam);
  chk('loop seam: the step across the join is not bigger than 3x the usual step', seam.seam.ratio < 3, seam.seam);

  // 4. speech lowers the music, and it comes back
  await p.evaluate(() => { window.__say = true; LE.voice = LE.voice || {}; LE.voice.busy = () => window.__say; });
  await wait(900); s = await st();
  chk('while somebody speaks the music is at the 24 dB value (' + core.gs.toFixed(3) + ')', s && s.level === 'speaking' && Math.abs(s.gain - core.gs) < 0.01, s);
  await p.evaluate(() => { window.__say = false; });
  await wait(800); s = await st(); chk('0.8 s after speech ends it is still low', s && s.level === 'speaking' && s.gain < core.g * 0.5, s);
  await wait(3600); s = await st(); chk('about 4 s after speech ends it is back to normal', s && s.level === 'normal' && Math.abs(s.gain - core.g) < 0.01, s);

  // 5. quiet level and hold
  await p.evaluate(() => LE.bgm.screen({ place: 'map', quiet: true })); await wait(700); s = await st();
  chk('a quiet level (animal calls, train, rhythm): gain is 0', s && s.gain < 0.001, s);
  await p.evaluate(() => LE.bgm.screen({ place: 'map', quiet: false })); await wait(3000);
  await p.evaluate(() => LE.bgm.hold('sfx')); await wait(700); s = await st(); chk('a hold from a playing sound: gain 0', s && s.gain < 0.001, s);
  await p.evaluate(() => LE.bgm.release('sfx')); await wait(3000); s = await st(); chk('released: the music is back', s && s.gain > 0.5 * core.g, s);

  // 6. change of place
  const before = mp3().length;
  await p.evaluate(() => LE.bgm.screen({ place: 'area:math' })); await wait(600);
  let mem = await p.evaluate(() => LE.bgm.impl().memory());
  chk('fruit shop song requested only now', mp3().length === before + 1 && mp3().some((u) => /fruit-shop/.test(u)), mp3());
  chk('during the change at most two decoded songs are in memory', mem.decodedSongs <= 2, mem);
  await wait(3500); s = await st(); mem = await p.evaluate(() => LE.bgm.impl().memory());
  chk('after the change: fruit shop plays, only one decoded song kept', s.song === 'fruitShop' && mem.decodedSongs === 1 && mem.fading === 0, { s, mem });
  const fsz = fs.statSync('assets/audio/bgm/fruit-shop.mp3').size; chk('fruit shop file under 1.5 MB (' + fsz + ')', fsz < 1.5 * 1048576);
  await p.evaluate(() => LE.bgm.screen({ place: 'area:forest' })); await wait(2500); s = await st(); mem = await p.evaluate(() => LE.bgm.impl().memory());
  chk('a place without a song: fades to quiet, nothing kept in memory', s.song === null && mem.decodedSongs === 0, { s, mem });
  await p.evaluate(() => LE.bgm.screen({ place: 'map' })); await wait(2500);

  // 7. hidden page
  await p.evaluate(() => LE.bgm.impl().setHidden(true)); await wait(800); s = await st();
  chk('page hidden (lock screen, another app): the context is suspended and the clock stopped', s.ctx === 'suspended' && s.timer === false, s);
  await p.evaluate(() => LE.bgm.impl().setHidden(false)); await wait(1500); s = await st();
  chk('page back: running again, same song', s.ctx === 'running' && s.song === 'village' && s.timer === true, s);

  // 8. the switch
  await p.evaluate(() => LE.bgm.set(false)); await wait(2200); s = await st();
  chk('switched off: remembered in the browser, no song kept, context asleep', (await p.evaluate(() => localStorage.getItem('explorer-bgm'))) === '{"on":false}' && s.song === null, s);
  const n1 = mp3().length; await p.evaluate(() => LE.bgm.screen({ place: 'area:math' })); await wait(800); chk('switched off: nothing is fetched', mp3().length === n1);
  await open();
  chk('a new visit remembers "off"', (await p.evaluate(() => LE.bgm.isOn())) === false);
  await p.evaluate(() => LE.bgm.screen({ place: 'map' })); await p.mouse.click(200, 400); await wait(1200);
  const n2 = reqs.filter((u) => /\.mp3/.test(u) && /bgm\//.test(u)).length; await wait(300); chk('off + a tap: no new music request', reqs.filter((u) => /\.mp3/.test(u) && /bgm\//.test(u)).length === n2);
  await p.evaluate(() => LE.bgm.set(true)); await wait(2500); s = await st(); chk('switched on again by a tap: plays', s && s.song === 'village' && s.ctx === 'running', s);

  // 9. a missing file does not break anything
  await p.route('**/assets/audio/bgm/village.mp3', (route) => route.fulfill({ status: 404, body: 'no' })); await p.evaluate(() => LE.bgm.set(false)); await wait(800); await open();
  await p.evaluate(() => { localStorage.setItem('explorer-bgm', '{"on":true}'); }); await open();
  await p.evaluate(() => LE.bgm.screen({ place: 'map' })); await p.mouse.click(200, 400); await wait(2000);
  s = await st(); chk('village file missing (404): no song, the game page still works', s && s.song === null && (await p.evaluate(() => !!document.getElementById('title'))), s);
  chk('no console or page errors in the whole run', errs.length === 0, errs.slice(0, 5));
  await b.close(); console.log('PASS ' + pass + ' FAIL ' + fail); process.exit(fail ? 1 : 0);
})();
