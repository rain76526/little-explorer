'use strict';
// Browser check: the mayor's recorded sentences in the opening. Real Chrome audio (the mp3 files are really played); the device voice is a fake
// that logs its sentences and ends after 300 ms. Real clock: the three full runs (recordings / every file 404 / files that never start)
// each take about 2.5 minutes, they run side by side.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-opening-audio.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const KEY = 'explorer-v9';

const INIT = () => {
  window.__said = []; window.__au = []; window.__ev = [];   // __ev: { k: 'audio-start' | 'audio-end' | 'speech-start' | 'speech-end', t }
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    cancel() {}, speak(u) { window.__said.push(u.text); window.__ev.push({ k: 'speech-start', t: performance.now() }); setTimeout(() => { window.__ev.push({ k: 'speech-end', t: performance.now() }); u.onend && u.onend(); }, 300); } } });
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const a = this; window.__audioEl = a; const src = a.src.replace(/^.*zh-TW\//, '');
    window.__au.push({ src, t: performance.now() });
    window.__ev.push({ k: 'audio-start', t: performance.now(), src });
    if (!a.__wired) {
      a.__wired = true;
      a.addEventListener('playing', () => window.__ev.push({ k: 'audio-on', t: performance.now() }));   // really sounding (a file that never loads never gets here)
      a.addEventListener('ended', () => window.__ev.push({ k: 'audio-end', t: performance.now() }));
      ['pause', 'error'].forEach((n) => a.addEventListener(n, () => window.__ev.push({ k: 'audio-off', t: performance.now() })));   // stopped, or could not be read
    }
    return play.call(this);
  };
  // when each scene's picture appeared
  window.__acts = []; window.__fetch = [];
  const realFetch = window.fetch; window.fetch = function (u) { window.__fetch.push({ src: String(u).replace(/^.*zh-TW\//, ''), t: performance.now() }); return realFetch.apply(this, arguments); };
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const i = document.querySelector('.sp-img'); const id = i && i.getAttribute('data-art'); if (id && (!window.__acts.length || window.__acts[window.__acts.length - 1].id !== id)) window.__acts.push({ id, t: performance.now() }); })
    .observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-art'], childList: true }));
};

async function open(b, mode) {
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'no-preference' });
  const p = await ctx.newPage();
  const errs = [], mp3 = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('request', (r) => { if (/\.mp3/.test(r.url())) mp3.push(r.url().replace(/^.*story-opening\//, '')); });
  if (mode === '404') await p.route('**/story-opening/*.mp3', (r) => r.fulfill({ status: 404, body: 'no' }));
  if (mode === 'hang') await p.route('**/story-opening/*.mp3', () => { /* never answered */ });
  await p.addInitScript(INIT);
  await p.goto(base); await p.waitForTimeout(500);
  return { p, ctx, errs, mp3 };
}
async function pickGirl(p) {
  await p.click('#rolepick .rolecard[data-role=girl]'); await p.waitForTimeout(320);
  await p.click('#rolepick .rolecard[data-role=girl]');
}
const holdSkip = async (p) => { const r = await p.evaluate(() => { const r = document.querySelector('.sp-skip').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.waitForTimeout(950); await p.mouse.up(); };
const seen = (p) => p.evaluate((k) => { const s = localStorage.getItem(k); return s ? JSON.parse(s).story.prologueSeen : null; }, KEY);
// two sounds at the same moment: the intervals of audio and of speech must not overlap
function overlap(ev) {
  let a = 0, s = 0, bad = 0;
  ev.slice().sort((x, y) => x.t - y.t).forEach((e) => {
    if (e.k === 'audio-on') a += 1; if (e.k === 'audio-end' || e.k === 'audio-off') a = Math.max(0, a - 1);
    if (e.k === 'speech-start') s += 1; if (e.k === 'speech-end') s = Math.max(0, s - 1);
    if (a > 0 && s > 0) bad += 1;
  });
  return bad;
}

async function full(b, mode) {
  const { p, ctx, errs, mp3 } = await open(b, mode);
  await pickGirl(p);
  await p.waitForSelector('.sp', { timeout: 9000 });
  const t0 = Date.now();
  await p.waitForSelector('.sp', { state: 'detached', timeout: 240000 });
  const total = (Date.now() - t0) / 1000;
  await p.waitForTimeout(400);
  const d = await p.evaluate(() => ({ au: window.__au, said: window.__said, ev: window.__ev, acts: window.__acts, fetched: window.__fetch }));
  d.said = d.said.slice(Math.max(0, d.said.indexOf('小冒險家，歡迎你。') >= 0 ? d.said.indexOf('小冒險家，歡迎你。') : d.said.indexOf('嘿，冒險家！我是奶油，我也是冒險家喔！')));
  const out = { mode, total, errs, mp3, seen: await seen(p), d };
  await ctx.close();
  return out;
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  const runs = Promise.all([full(b, 'audio'), full(b, '404'), full(b, 'hang')]);

  // ---------- D: skip stops the recording at once; E: the map's replay button plays recordings again ----------
  {
    const { p, ctx, errs } = await open(b, 'audio');
    await pickGirl(p);
    await p.waitForSelector('.sp', { timeout: 9000 });
    await p.waitForFunction(() => window.__au.length >= 1, null, { timeout: 8000 });
    await p.waitForTimeout(700);
    await holdSkip(p);
    await p.waitForSelector('.sp', { state: 'detached', timeout: 3000 });
    const saidAtSkip = await p.evaluate(() => window.__said.length);
    const paused = await p.evaluate(() => window.__ev.filter((e) => e.k === 'audio-start').length);
    await p.waitForTimeout(1500);
    const later = await p.evaluate(() => ({ ev: window.__ev.filter((e) => e.k === 'audio-start').length, said: window.__said.length }));
    chk('D1 skip in scene 1 ends the opening and writes the flag', (await seen(p)) === true, await seen(p));
    chk('D2 after the skip nothing more starts: no new recording, no device voice', later.ev === paused && later.said === saidAtSkip, { paused, later });
    const isPaused = await p.evaluate(() => !!window.__audioEl && window.__audioEl.paused);
    chk('D3 the recording is stopped (paused) right after the skip', isPaused === true, isPaused);
    // E: replay from the map
    await p.waitForSelector('#mapopening', { timeout: 6000 });
    const n0 = await p.evaluate(() => window.__au.length);
    await p.click('#mapopening');
    await p.waitForSelector('.sp', { timeout: 6000 });
    await p.waitForFunction((n) => window.__au.length > n, n0, { timeout: 8000 });
    const au = await p.evaluate(() => window.__au[window.__au.length - 1].src);
    chk('E1 the map button replays the opening and the first sentence is the recording', /story-opening\/mayor-01-1\.mp3$/.test(au), au);
    await holdSkip(p);
    await p.waitForSelector('.sp', { state: 'detached', timeout: 3000 });
    chk('E2 skipping the replay works', true);
    chk('DE console: no error', errs.length === 0, errs);
    await ctx.close();
  }

  const [A, N, H] = await runs;
  const ids = A.d.au.map((x) => x.src);
  // ---------- A: recordings ----------
  chk('A1 the opening played to the end by itself and wrote the flag', A.seen === true, A.seen);
  chk('A2 16 scenes were shown', A.d.acts.length === 16, A.d.acts.map((a) => a.id));
  chk('A3 26 recordings were started, one for each of the mayor\'s sentences, each file once, in order', ids.length === 26 && new Set(ids).size === 26 && ids.every((s) => /^story-opening\/mayor-.*\.mp3$/.test(s)), ids);
  chk('A4 the dog\'s 3 sentences (and only those) were said by the device voice', A.d.said.length === 3 && A.d.said[0] === '嘿，冒險家！我是奶油，我也是冒險家喔！' && A.d.said[2] === '來，這條紅圍巾送給你。戴好了，我們就出發囉！', A.d.said);
  chk('A5 no two sounds at once (audio and device voice never overlap)', overlap(A.d.ev) === 0, overlap(A.d.ev));
  chk('A6 every recording that started also ended (the scene waited for it)', A.d.ev.filter((e) => e.k === 'audio-start').length === A.d.ev.filter((e) => e.k === 'audio-end').length);
  chk('A7 console: no error', A.errs.length === 0, A.errs);
  // the waiting time after the voice, for each scene
  const starts = A.d.acts.map((a) => a.t), audioEnds = A.d.ev.filter((e) => e.k === 'audio-end' || e.k === 'speech-end').map((e) => e.t);
  const rows = A.d.acts.map((a, i) => { const end = i < 15 ? starts[i + 1] : starts[i] + 12000; const lastEnd = Math.max(...audioEnds.filter((t) => t >= a.t && t <= end + 50), a.t); return { scene: i + 1, art: a.id.replace(/^.*opening\.|\.portrait$/g, ''), stay: +((end - a.t) / 1000).toFixed(1), voiceEndsAt: +((lastEnd - a.t) / 1000).toFixed(1), waitAfter: +((end - lastEnd) / 1000).toFixed(1) }; });
  console.log('TIMING (s) total ' + A.total.toFixed(1) + '  ' + JSON.stringify(rows));
  // ---------- B: every file 404 ----------
  chk('B1 files that cannot be read: the opening still plays to the end and writes the flag', N.seen === true && N.d.acts.length === 16, { seen: N.seen, acts: N.d.acts.length });
  chk('B2 every one of the 29 sentences was said by the device voice, none by a recording that played', N.d.said.length === 29 && N.d.ev.filter((e) => e.k === 'audio-end').length === 0, { said: N.d.said.length });
  chk('B3 the device voice says the same words (first sentence)', N.d.said[0] === '小冒險家，歡迎你。', N.d.said[0]);
  chk('B4 no two sounds at once', overlap(N.d.ev) === 0, overlap(N.d.ev));
  chk('B5 console: no error', N.errs.length === 0, N.errs);
  // ---------- C: files that never start (no answer at all) ----------
  chk('C1 files that never start: after the 3 s limit the device voice takes over; the opening still plays to the end', H.seen === true && H.d.acts.length === 16 && H.d.said.length === 29, { seen: H.seen, acts: H.d.acts.length, said: H.d.said.length });
  chk('C2 no two sounds at once', overlap(H.d.ev) === 0, overlap(H.d.ev));
  chk('C3 console: no error', H.errs.length === 0, H.errs);
  console.log('mp3 requests: audio-run ' + A.mp3.length + ' (distinct ' + new Set(A.mp3).size + ')');
  const late = A.d.au.map((x, i) => ({ i, x })).filter((o) => o.i >= 3).filter((o) => !A.d.fetched.some((f) => f.src === o.x.src && f.t < o.x.t));
  chk('F1 every recording from the 4th on was fetched ahead of time (before it was played)', late.length === 0, late.map((o) => o.x.src));
  chk('F2 never more than the next two scenes ahead: at the start only 2 scenes\' files had been fetched', A.d.fetched.filter((f) => f.t < A.d.au[0].t + 500).length <= 6, A.d.fetched.filter((f) => f.t < A.d.au[0].t + 500).length);

  await b.close();
  console.log('\nPASS ' + pass + ' / FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
