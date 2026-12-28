'use strict';
// Browser check of the background music in the real index.html (the wiring): the header note button, the first tap, the village song on the map,
// the fruit shop song inside the shop, quiet in a listening level, the hold while a game sound plays, the parent page, the setting remembered, 320 and 390 wide.
// SHOTS=<dir> writes screenshots (on, off, the parent page). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-bgm-wired.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/';
const SHOTS = process.env.SHOTS;
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const D = '2026-12-20T00:00:00.000Z';
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 3, coinsEarned: 5 } }), {});
const SAVE = JSON.stringify({
  schemaVersion: 8, coins: 40, stars: 24, records: [], furniture: [], placements: {},
  levels: Object.assign({}, lv('math.count.fruit'), lv('story.forest.return-home')),
  certificates: [{ taskId: 'math.count.fruit', date: D }, { taskId: 'story.forest.return-home', date: D }],
  hero: { gender: 'girl', outfits: [], worn: null },
  gems: { math: { date: D, source: 'task:math.count.fruit' }, cognition: { date: D, source: 'chapter:story.forest.return-home' } }, tree: { restoredOn: null },
  story: { prologueSeen: true, chapters: { ch01: { ceremonyDone: D, mainlineCeremonyDone: D }, ch02: { ceremonyDone: null, mainlineCeremonyDone: D } } }, migration: null
});

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--autoplay-policy=document-user-activation-required'] });
  const errs = [];
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(), reqs = [];
    p.on('pageerror', (e) => errs.push(tag + e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(tag + m.text()); });
    p.on('request', (r) => reqs.push(r.url().replace(base, '')));
    await p.addInitScript((raw) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); } }, SAVE);
    await p.goto(base + 'index.html'); await wait(1200);
    const mp3 = () => reqs.filter((u) => /bgm\/.*\.mp3/.test(u));
    const st = () => p.evaluate(() => { const i = LE.bgm.impl(); return i ? i.state() : null; });
    const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/bgm-' + n + '-' + w + 'x' + h + '.png' }); } };

    chk(tag + 'first load: the boot stub only - no song, no music code, no audio context', mp3().length === 0 && !reqs.some((u) => /audio\/bgm(-core)?\.js/.test(u)) && reqs.some((u) => /bgm-boot\.js/.test(u)) && (await st()) === null, reqs.filter((u) => /bgm/.test(u)));
    const bt = await p.$('#bgm-toggle'), bb = bt && await bt.boundingBox();
    chk(tag + 'the note button is in a row under the village map, 48 px or more, labelled for a reader, with a picture (not an emoji)', !!bb && bb.width >= 48 && bb.height >= 48 && /背景音樂/.test(await bt.getAttribute('aria-label')) && (await bt.$$('img')).length === 1, bb);
    chk(tag + 'the note button does not push the page sideways or the header taller', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const clear = await p.evaluate(() => {
      const r = (e) => e.getBoundingClientRect(), t = r(document.getElementById('bgm-toggle')), m = r(document.getElementById('map'));
      return t.top >= m.bottom - 1 && t.right <= innerWidth + 1 && t.left >= 0;
    });
    chk(tag + 'the note button is under the map (covers no place) and inside the screen', clear);
    await shot('map-on');

    await p.mouse.click(w / 2, h * 0.6); await wait(3000);
    let s = await st();
    chk(tag + 'after the first tap the village song plays on the map', !!s && s.song === 'village' && s.ctx === 'running' && s.level === 'normal', s);
    chk(tag + 'the village song was fetched once', mp3().filter((u) => /village/.test(u)).length === 1, mp3());

    await p.evaluate(() => {
      window.__h = []; const B = LE.bgm, hd = B.hold, rl = B.release;
      B.hold = (t) => { window.__h.push('hold:' + t); return hd.call(B, t); }; B.release = (t) => { window.__h.push('release:' + t); return rl.call(B, t); };
      LE.sfx.playCall('owl');
    });
    await wait(300); s = await st();
    chk(tag + 'while a game sound plays the music is held down', !!s && s.level === 'quiet' && (await p.evaluate(() => window.__h)).some((x) => /^hold:sfx/.test(x)), s);
    await wait(2500); s = await st();
    chk(tag + 'after the sound the music is back to normal', !!s && s.level === 'normal', s);

    await p.click('#parent'); await wait(800);
    const pt = await p.evaluate(() => document.getElementById('visual').innerText);
    chk(tag + 'the parent page says the music is made with AI and has an on/off button', /背景音樂由 AI 產生/.test(pt) && (await p.locator('#visual .bgm-toggle').count()) === 1, pt.slice(0, 80));
    await shot('parent');
    await p.click('#visual .bgm-toggle'); await wait(800);
    s = await st();
    chk(tag + 'switched off on the parent page: nothing plays, the setting is saved, the map button shows off', (await p.evaluate(() => !LE.bgm.isOn() && JSON.parse(localStorage.getItem('explorer-bgm')).on === false)) && /關/.test(await p.getAttribute('#bgm-toggle', 'aria-label')), s);
    await shot('off');
    await p.evaluate(() => welcome()); await wait(300); await p.click('#bgm-toggle'); await wait(1500);
    chk(tag + 'the map button switches it on again', (await p.evaluate(() => LE.bgm.isOn())) && /開/.test(await p.getAttribute('#bgm-toggle', 'aria-label')));

    await p.evaluate(() => { welcome(); }); await wait(400);
    await p.click('[data-place=math]', { force: true });
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 }); await wait(3500);
    s = await st();
    chk(tag + 'inside the fruit shop its own song plays', !!s && s.song === 'fruitShop', s);
    chk(tag + 'the fruit shop song is fetched only now', mp3().some((u) => /fruit-shop/.test(u)), mp3());
    await p.evaluate(() => { welcome(); }); await wait(3000);
    s = await st();
    chk(tag + 'back on the map the village song returns', !!s && s.song === 'village', s);
    for (const [area, song, re] of [['logic', 'forest', /forest/], ['story', 'storyHouse', /story-house/]]) {
      await p.evaluate((a) => showArea(a), area); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 }); await wait(3500); s = await st();
      chk(tag + 'inside the ' + area + ' scene its own song plays (' + song + ')', !!s && s.song === song, s);
      chk(tag + song + ' is fetched', mp3().some((u) => re.test(u)), mp3());
      await p.evaluate(() => { welcome(); }); await wait(2500);
    }
    // the garden (a live chapter) and my home (the room) have their songs; the farm, the cloud house and the ending are fetched only when their place is told
    await p.evaluate(() => showArea('garden')); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 }); await wait(3500); s = await st();
    chk(tag + 'inside the garden its own song plays', !!s && s.song === 'garden', s);
    await p.evaluate(() => { welcome(); }); await wait(2500);
    await p.evaluate(() => showHome()); await wait(3500); s = await st();
    chk(tag + 'in my home the home song plays', !!s && s.song === 'home', s);
    await p.evaluate(() => { welcome(); }); await wait(2500);
    chk(tag + 'the cloud house and ending songs were not fetched', !mp3().some((u) => /cloud-house|ending/.test(u)), mp3());
    // the farm (chapter 5 is live): entering it plays its own song by itself, fetched only now
    await p.evaluate(() => showArea('farm')); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 }); await wait(3500); s = await st();
    chk(tag + 'inside the farm its own song plays by itself', !!s && s.song === 'farm', s);
    chk(tag + 'the farm song is fetched', mp3().some((u) => /farm/.test(u)), mp3());
    await p.evaluate(() => { welcome(); }); await wait(2500);
    for (const [place, song, re] of [['area:cloudhouse', 'cloudHouse', /cloud-house/], ['ending', 'ending', /ending/]]) {
      await p.evaluate((pl) => LE.bgm.screen({ place: pl, quiet: false }), place); await wait(3500); s = await st();
      chk(tag + place + ' plays ' + song, !!s && s.song === song && mp3().some((u) => re.test(u)), s);
    }
    await p.evaluate(() => LE.bgm.screen({ place: 'map', quiet: false })); await wait(300);
    chk(tag + 'the ending song leaves with a 2 s fade', await p.evaluate(() => { const i = LE.bgm.impl(); return !!i && i.memory().fading >= 1; }));
    await wait(3000);
    // the gem ceremony box on screen: the gem song plays once, then the place's own song returns
    await p.evaluate(() => { const d = document.createElement('div'); d.id = 'gem-ceremony'; d.style.display = 'none'; document.body.append(d); }); await wait(3500); s = await st();
    chk(tag + 'while the gem ceremony is on screen the gem song plays', !!s && s.song === 'gem', s);
    chk(tag + 'the gem song does not loop', await p.evaluate(() => { const i = LE.bgm.impl(); return !!i && i.state().looping === false; }), await st());
    await p.evaluate(() => document.getElementById('gem-ceremony').remove()); await wait(3500); s = await st();
    chk(tag + 'after the ceremony the village song is back', !!s && s.song === 'village', s);
    if (await p.evaluate(() => LE.levels.has('story.storyhouse.complete-stories.L2'))) {
      await p.evaluate(() => { LE.unlock.isUnlocked = () => true; play('story.storyhouse.complete-stories.L2'); }); await wait(2500); s = await st();
      chk(tag + 'a listening level (chapter 3 level 2) is played without the music', !!s && s.level === 'quiet', s);
      await p.evaluate(() => { welcome(); }); await wait(3000); s = await st();
      chk(tag + 'leaving it the music comes back', !!s && s.level === 'normal', s);
    }
    await p.evaluate(() => LE.bgm.set(false)); await p.reload(); await wait(1500);
    chk(tag + 'switched off, then reloaded: still off, the button shows off', (await p.evaluate(() => !LE.bgm.isOn())) && /關/.test(await p.getAttribute('#bgm-toggle', 'aria-label')));
    reqs.length = 0; await p.mouse.click(w / 2, h * 0.6); await wait(1500);
    chk(tag + 'a tap with the music off fetches no song', mp3().length === 0, mp3());
    await ctx.close();
  }
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
