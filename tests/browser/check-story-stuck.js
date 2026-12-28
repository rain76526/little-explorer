'use strict';
// Browser check: "go on" to the next level of a story never leaves the child without options (the bug: the level begins only when the whole
// speech of the story is over, and a sentence whose end never came, a button held down while she talks, a reminder in the gap, a recording that
// stops, a page that was hidden, stopped the story for ever). Every level of chapters 1 to 6 and the finale, entered by the "go on" button of the
// level before it (level 1 of a chapter: the story as the place tells it), in six situations:
//   normal      nothing goes wrong: the options come, nothing was cut by a limit
//   speech      one sentence of the machine voice never says "ended"
//   recording   a recorded sentence starts and never ends
//   hold        the child holds a button of the box for 1.5 s while the story is told
//   reminder    the reminder of the page (coach) speaks in the gap between two sentences
//   hidden      the page is hidden for 20 s while a sentence is being said, then shown again
//   result      the words after a win (the answer, the thanks, the stars, the question): a sentence of them never ends - the two buttons of the level must still come
// The time is a fake clock of the page (Playwright clock), so a limit of ten seconds costs nothing: the options must be there within LIMIT ms of page time.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-story-stuck.js <port>      ONLY=ch04 (one chapter), CASES=normal,hold
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const LIMIT = 70000;   // ms of page time: a story of ten sentences with one limit hit in the middle
const CASES = (process.env.CASES || 'normal,speech,recording,hold,reminder,hidden,result').split(',');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const errs = [];

const INIT = function (a) {
  window.__LE_NO_OPENING = true; window.__cfg = { audio: true, lose: 0, hide: false, plays: 0 }; window.__timers = [];
  const cfg = window.__cfg, later = (f, ms) => { const t = setTimeout(f, ms); window.__timers.push(t); return t; };
  const stopAll = () => { window.__timers.forEach(clearTimeout); window.__timers = []; };
  // machine voice: a sentence lasts 400 ms; cfg.lose = n: the n-th sentence from now on never says "ended"
  let cur = null;
  const speech = {
    cancel() { if (cur) { clearTimeout(cur); cur = null; } },
    speak(u) {
      cfg.plays++;
      if (cfg.lose > 0 && --cfg.lose === 0 && cfg.kind === 'speech') return;
      const fin = () => { if (cfg.hide) { cur = setTimeout(fin, 200); return; } cur = null; if (u.onend) u.onend(); };
      cur = setTimeout(fin, 400);
    }
  };
  Object.defineProperty(window, 'speechSynthesis', { value: speech, configurable: true });
  // recordings: a sentence lasts 400 ms too; cfg.lose with kind 'recording': it starts and never ends
  function FakeAudio() { let t = null, self = this; this.pause = function () { if (t) { clearTimeout(t); t = null; } }; Object.defineProperty(this, 'src', { set() {}, get() { return ''; } }); this.play = function () {
    if (!cfg.audio) return Promise.reject(new Error('no audio'));
    cfg.plays++;
    const lose = cfg.lose > 0 && --cfg.lose === 0 && cfg.kind === 'recording';
    t = setTimeout(() => { if (self.onplaying) self.onplaying(); if (!lose) t = setTimeout(() => { const f = self.onended; if (f) f(); }, 400); }, 50);
    return Promise.resolve(); }; }
  window.Audio = FakeAudio;
};

async function open(ctx, save) {   // (one browser context for a chapter, one page for each try: the pictures come from the cache, the server is not asked again for all of them)
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.clock.install({ time: 0 });
  await p.addInitScript(INIT);
  await p.addInitScript((s) => { try { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } } catch (e) { /* a page that is not the game's */ } }, save);
  await p.goto(base);
  await p.clock.runFor(1500);
  return { p };
}
const optionsUp = (p, id) => p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id);
async function until(p, id, ms) {
  for (let t = 0; t < ms; t += 250) { await p.clock.runFor(250); if (await optionsUp(p, id)) return t + 250; }
  return null;
}

async function level(ctx0, ch, n, kind) {
  const id = ch.levelIds[n - 1], T = ch.id + ' level ' + n + ' (' + kind + '): ';
  const v = JSON.parse(seed.before('final'));
  for (let k = 1; k < n; k++) v.levels[ch.levelIds[k - 1]] = { bestStars: 3, coinsEarned: 1 };
  if (ch.id === 'final') for (let k = 1; k <= 4; k++) if (k < n) v.levels[ch.levelIds[k - 1]] = { bestStars: 3, coinsEarned: 1 };
  const { p } = await open(ctx0, JSON.stringify(v));
  try {
    const info = await p.evaluate((a) => { const c = LE.stories.chapter(a.ch), prev = n => LE.stories.storyOfLevel(c.levelIds[n - 2]); return { area: LE.stories.story(LE.stories.storyOfLevel(c.levelIds[a.n - 1]).id).sceneArea || c.area, prev: a.n > 1 ? prev(a.n).id : null, mine: LE.stories.storyOfLevel(c.levelIds[a.n - 1]).id }; }, { ch: ch.id, n });
    await p.evaluate((a) => { LE.scene.ensure(a.area, null); }, info);
    await p.clock.runFor(3000);
    if (process.env.DBG) console.log('DBG0', await p.evaluate(() => JSON.stringify({ scene: LE.scene.active(), area: LE.scene.area(), title: document.getElementById('title').textContent })));
    await p.evaluate((k) => { window.__cfg.kind = k === 'speech' ? 'speech' : 'recording'; window.__cfg.audio = k !== 'speech'; }, kind);
    if (kind === 'recording') await p.evaluate(() => { LE.voiceLines.audioFile = () => 'x.mp3'; });   // (every sentence has a recording)
    const lose = { speech: 2, recording: 2 }[kind] || 0;
    if (kind === 'result') {   // the child has just won this level: what is said after the win, with a sentence whose end is lost
      await p.evaluate((sid) => { const st = LE.stories.story(sid); LE.storyUi.tell(sid); }, info.mine);
      await p.clock.runFor(60000);
      await p.evaluate((sid) => { window.__cfg.kind = 'speech'; window.__cfg.audio = false; window.__cfg.lose = 2; const st = LE.stories.story(sid); LE.storyUi.sayResult(st, 3, true, () => LE.storyUi.showChoices(st)); }, info.mine);
      let got = null;
      for (let t = 0; t < LIMIT && got === null; t += 250) { await p.clock.runFor(250); if (await p.evaluate(() => !!document.querySelector('#choices .ib-forward'))) got = t + 250; }
      chk(T + 'the two buttons after a win come', got !== null, { got });
      return;
    }
    // the way in: the "go on" button of the level before (level 1: the story as the place tells it)
    if (info.prev) {
      await p.evaluate((sid) => { LE.storyUi.showChoices(LE.storyUi.storyOf ? LE.stories.story(sid) : null); }, info.prev);
      for (let i = 0; i < 40 && !(await p.evaluate(() => { const f = document.querySelector('#choices .ib-forward'); return !!f && !f.disabled; })); i++) await p.clock.runFor(250);
      if (process.env.DBG) console.log('DBG1', info.prev, await p.evaluate((sid) => JSON.stringify({ nx: LE.storyFlow.nextStory(state, sid), done: LE.storyFlow.isDone(state, sid), lv: Object.keys(state.levels).filter((k) => /garden/.test(k)) }), info.prev));
      await p.evaluate((l) => { window.__cfg.lose = l; }, lose);
      await p.evaluate(() => document.querySelector('#choices .ib-forward').click());
    } else {
      await p.evaluate((a) => { window.__cfg.lose = a.l; LE.storyUi.tell(a.s); }, { l: lose, s: info.mine });
    }
    if (kind === 'hold') {
      await p.clock.runFor(900);
      const r = await p.evaluate(() => { const q = document.querySelector('.dlg-replay').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
      await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.clock.runFor(1500); await p.mouse.up();
    } else if (kind === 'reminder') {
      await p.clock.runFor(900);
      // the gap between two sentences: say what the reminder says
      for (let i = 0; i < 60; i++) { const g = await p.evaluate(() => { const s = LE.dialogueFactory && LE.scene.talking ? 0 : 0; return window.__cfg.plays; }); await p.clock.runFor(100); if (g > 1) break; }
      await p.evaluate(() => { say(['common.welcome'], false); });
    } else if (kind === 'hidden') {
      await p.clock.runFor(700);
      await p.evaluate(() => { window.__cfg.hide = true; Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await p.clock.runFor(20000);
      await p.evaluate(() => { window.__cfg.hide = false; Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    }
    const at = await until(p, id, LIMIT);
    if (at === null && process.env.DBG) console.log('DBG', await p.evaluate(() => JSON.stringify({ lvl: typeof lvl !== 'undefined' && lvl ? lvl.levelId : null, ch: document.getElementById('choices').innerHTML.slice(0, 200), dlg: document.querySelector('.dlg-text') && document.querySelector('.dlg-text').textContent, plays: window.__cfg.plays, title: document.getElementById('title').textContent })));
    chk(T + 'the options of the level come (within ' + LIMIT / 1000 + ' s of page time)', at !== null, { at, now: await p.evaluate(() => (typeof lvl !== 'undefined' && lvl ? lvl.levelId : null)) });
    if (kind === 'normal') { const cut = await p.evaluate(() => (LE.voice && LE.voice.caps ? LE.voice.caps() : 0)); chk(T + 'nothing was cut by a limit when nothing went wrong', cut === 0, cut); if (process.env.VERBOSE) console.log('INFO', T, 'options after', at, 'ms'); }
  } finally { await p.close(); }
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const chapters = await (async () => { const c = await b.newContext(), p = await c.newPage(); await p.goto(base); const r = await p.evaluate(() => LE.stories.mainline().map((m) => LE.stories.chapter(m.chapterId)).filter(Boolean).map((c) => ({ id: c.id, levelIds: c.levelIds.slice() }))); await c.close(); return r; })();
  const only = process.env.ONLY;
  await Promise.all(chapters.filter((c) => !only || c.id === only).map(async (ch) => {
    const ctx0 = await b.newContext({ viewport: { width: 390, height: 664 } });
    for (const kind of CASES) for (let n = 1; n <= ch.levelIds.length; n++) {
      try { await level(ctx0, ch, n, kind); } catch (e) { chk(ch.id + ' level ' + n + ' (' + kind + '): ran (' + String(e.message).replace(/\s+/g, ' ').slice(0, 160) + ')', false); }
    }
    await ctx0.close();
  }));
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
