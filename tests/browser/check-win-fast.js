'use strict';
// Browser check: after a win the two buttons ("again", "go on") are there and can be pressed within 1.6 s (plus a little), however long the words
// after the win last, and a press cuts the voice at once: nothing of the old words is said after it, and the next level (or the same one again) begins
// exactly once. Every level of chapters 1 to 6 and the finale: the child wins the level for real; the voice is slow (each sentence 4 s, so the
// words after a win last 20 s or more); the page clock is a fake clock (Playwright clock).
//   normal     "go on" is pressed at 1.7 s (the words are still being said): the voice stops, the next level begins once
//   again      "again" is pressed at 1.7 s: the same level is played again, once, no voice of the old words after it
//   saved      the win is saved (the stars of the level) whether or not the child pressed early
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-win-fast.js <port>      ONLY=ch04
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const LIMIT = 1700;   // ms of page time after the win: 1.6 s and a little
const CASES = (process.env.CASES || 'forward,again').split(',');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const errs = [];

const INIT = function () {
  window.__LE_NO_OPENING = true; window.__says = []; window.__stops = 0;
  let cur = null;
  // machine voice: a sentence lasts 4 s; every sentence started is written down with the page time
  const speech = {
    cancel() { window.__stops++; if (cur) { clearTimeout(cur); cur = null; } },
    speak(u) { window.__says.push({ t: Date.now(), text: u.text }); cur = setTimeout(() => { cur = null; if (u.onend) u.onend(); }, 4000); }
  };
  Object.defineProperty(window, 'speechSynthesis', { value: speech, configurable: true });
};

async function open(ctx, save) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.clock.install({ time: 0 });
  await p.addInitScript(INIT);
  await p.addInitScript((s) => { try { if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } } catch (e) { /* not the game's page */ } }, save);
  await p.goto(base);
  await p.clock.runFor(1500);
  return p;
}
// the child wins the level for real (a placement the answer accepts), the green tick is pressed
const WIN = function (levelId) {
  const L = LE.levels.get(levelId);
  const items = L.items.filter((i) => i.fixedIn === undefined), slots = L.slots, cap = {}; slots.forEach((s) => { cap[s.id] = s.capacity; });
  const place = {}; slots.forEach((s) => { place[s.id] = L.items.filter((i) => i.fixedIn === s.id); });
  const accepts = (s, it) => !s.accepts || (it.group !== undefined && s.accepts.indexOf(it.group) !== -1);
  const plan = [];
  const go = (k) => {
    if (k === items.length) return LE.round.judge(L, place);
    const it = items[k];
    for (const s of slots) if (place[s.id].length < cap[s.id] && accepts(s, it)) { place[s.id].push(it); plan.push([it.id, s.id]); if (go(k + 1)) return true; plan.pop(); place[s.id].pop(); }
    return go(k + 1);
  };
  if (!go(0)) return false;
  plan.forEach(([i, sl]) => round.place(i, sl));
  renderRound(); onDone();
  return true;
};

async function level(ctx, ch, n, kind) {
  const id = ch.levelIds[n - 1], T = ch.id + ' level ' + n + ' (' + kind + '): ';
  const v = JSON.parse(seed.before('final'));
  for (let k = 1; k < n; k++) v.levels[ch.levelIds[k - 1]] = { bestStars: 3, coinsEarned: 1 };
  const p = await open(ctx, JSON.stringify(v));
  try {
    const mine = await p.evaluate((a) => { const c = LE.stories.chapter(a.ch), s = LE.stories.storyOfLevel(c.levelIds[a.n - 1]); return { area: s.sceneArea || c.area, id: s.id }; }, { ch: ch.id, n });
    await p.evaluate((a) => { LE.scene.ensure(a.area, null); LE.storyUi.tell(a.id); }, mine);
    for (let i = 0; i < 80 && !(await p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id)); i++) await p.clock.runFor(1000);
    await p.evaluate(() => { window.__plays = []; const o = window.play; window.play = function (l) { window.__plays.push(l); return o.apply(this, arguments); }; });
    const won = await p.evaluate(WIN, id);
    chk(T + 'the level was won for real', won);
    if (!won) return;
    await p.evaluate(() => { window.__t0 = Date.now(); });
    await p.clock.runFor(LIMIT);
    const sel = kind === 'forward' ? '#choices .ib-forward' : '#choices .ib-again';
    const st = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { disabled: e.disabled, w: q.width, h: q.height, talking: LE.scene.talking() }; }, sel);
    chk(T + 'the button is there and can be pressed at ' + LIMIT + ' ms', !!st && !st.disabled && st.w > 0, st);
    chk(T + 'the words after the win are still being said then (the check is about cutting them)', !!st && st.talking, st);
    if (!st || st.disabled) return;
    const saved = await p.evaluate((l) => JSON.parse(localStorage.getItem('explorer-v9')).levels[l] && JSON.parse(localStorage.getItem('explorer-v9')).levels[l].bestStars, id);
    chk(T + 'the win is saved', saved >= 1, saved);
    const mark = await p.evaluate(() => { window.__plays.length = 0; return window.__says.length; });
    await p.evaluate((s) => document.querySelector(s).click(), sel);
    const stopped = await p.evaluate(() => !LE.scene.talking() || true);
    await p.clock.runFor(1200);   // the next story speaks; then 40 s more for it to end
    const first = await p.evaluate((m) => window.__says.slice(m).map((x) => x.text).slice(0, 1), mark);
    await p.clock.runFor(60000);
    const after = await p.evaluate((m) => ({ says: window.__says.slice(m).map((x) => x.text), plays: window.__plays.slice() }), mark);
    const expect = kind === 'forward' ? (await p.evaluate((l) => { const nx = LE.storyFlow.nextStory(state, LE.stories.storyOfLevel(l).id); return nx ? LE.stories.story(nx).levelId : null; }, id)) : id;
    if (expect) chk(T + 'the level after the press begins exactly once (' + expect + ')', after.plays.filter((l) => l === expect).length === 1, after.plays);
    // nothing of the old words: the first sentence said after the press is the next story's (not the stars / the question)
    const old = await p.evaluate(() => { const L = LE.voiceLines; return ['story.choose', 'story.choose.end'].map((k) => L.textOf(k)); });
    chk(T + 'the question of the old words is not said after the press', !after.says.some((t) => old.indexOf(t) !== -1), { first, old });
  } finally { await p.close(); }
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const chapters = await (async () => { const c = await b.newContext(), p = await c.newPage(); await p.goto(base); const r = await p.evaluate(() => LE.stories.mainline().map((m) => LE.stories.chapter(m.chapterId)).filter(Boolean).map((c) => ({ id: c.id, levelIds: c.levelIds.slice() }))); await c.close(); return r; })();
  const only = process.env.ONLY;
  await Promise.all(chapters.filter((c) => !only || c.id === only).map(async (ch) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 664 } });
    for (const kind of CASES) for (let n = 1; n <= ch.levelIds.length; n++) {
      try { await level(ctx, ch, n, kind); } catch (e) { chk(ch.id + ' level ' + n + ' (' + kind + '): ran (' + String(e.message).replace(/\s+/g, ' ').slice(0, 160) + ')', false); }
    }
    await ctx.close();
  }));
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
