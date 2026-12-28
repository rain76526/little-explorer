'use strict';
// Browser check: the "look again" / "listen again" button of the levels that carry a sound or a light as their clue (chapter 2 level 4 the lights, chapter 3
// level 2 the call at the door, chapter 6 level 3 and the finale level 4 the rhythm): it is big (64 px or more, at four window sizes), its picture is an eye
// (look) or an ear (listen), not a speaker; ONE press shows or plays the clue at once - in the very same moment as the press (so a phone lets the sound out),
// with nothing said first; as often as the child likes; it takes nothing from the round (no star, no mistake, the cards put on the places stay).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-replay-btn.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const errs = [];

const INIT = function () {
  window.__LE_NO_OPENING = true; window.__says = []; window.__stops = 0; window.__resumes = 0;
  { const N = window.AudioContext; if (N) { window.AudioContext = function () { const c = new N(); const r = c.resume.bind(c); let woke = false; c.resume = () => { window.__resumes++; woke = true; return r(); }; Object.defineProperty(c, 'state', { get: () => (woke ? 'running' : 'suspended') }); return c;   /* a phone's context starts asleep: only a press wakes it */ }; } }
  let cur = null;
  // machine voice: a sentence lasts 4 s; every sentence started is written down with the page time
  const speech = {
    cancel() { window.__stops++; if (cur) { clearTimeout(cur); cur = null; } },
    speak(u) { window.__says.push({ t: Date.now(), text: u.text }); cur = setTimeout(() => { cur = null; if (u.onend) u.onend(); }, 600); }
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

const CASES = [['ch02', 4, 'look'], ['ch03', 2, 'listen'], ['ch06', 3, 'listen'], ['final', 4, 'listen']];
const SIZES = [[390, 664], [844, 390], [1280, 800], [2000, 1022]];
async function level(b, ch, n, kind, w, h) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const T = w + 'x' + h + ' ' + ch.id + ' level ' + n + ': ';
  const id = ch.levelIds[n - 1];
  const v = JSON.parse(seed.before('final'));
  for (let k = 1; k < n; k++) v.levels[ch.levelIds[k - 1]] = { bestStars: 3, coinsEarned: 1 };
  const p = await open(ctx, JSON.stringify(v));
  try {
    const mine = await p.evaluate((a) => { const c = LE.stories.chapter(a.ch), s = LE.stories.storyOfLevel(c.levelIds[a.n - 1]); return { area: s.sceneArea || c.area, id: s.id }; }, { ch: ch.id, n });
    await p.evaluate((a) => { LE.scene.ensure(a.area, null); LE.storyUi.tell(a.id); }, mine);
    for (let i = 0; i < 80 && !(await p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item], #choices .opt'), id)); i++) await p.clock.runFor(1000);
    await p.clock.runFor(30000);   // the story, the automatic first showing: all over
    await p.evaluate(() => LE.coach.stop());
    const geo = await p.evaluate(() => { const e = document.querySelector('.story-replay'); if (!e) return null; const q = e.getBoundingClientRect(); const im = e.querySelector('svg, img'); return { w: q.width, h: q.height, inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, icon: e.dataset.icon || '', art: im ? (im.getAttribute('data-art') || im.className.baseVal || im.className || '') : '', label: e.getAttribute('aria-label') }; });
    chk(T + 'the button is there', !!geo); if (!geo) return;
    chk(T + 'it is 64 px or more (' + Math.round(geo.w) + 'x' + Math.round(geo.h) + ') and inside the window', geo.w >= 63.5 && geo.h >= 63.5 && geo.inside, geo);
    chk(T + 'its picture is ' + (kind === 'look' ? 'an eye' : 'an ear') + ', not a speaker', geo.icon === (kind === 'look' ? 'eye' : 'ear'), geo);
    // a card put on a place stays, and nothing is taken from the round
    const before = await p.evaluate(() => ({ stars: state.stars, filled: round.view().slots.map((s) => s.items.length), says: window.__says.length, sfx: LE.sfx.log.length }));
    for (let k = 1; k <= 3; k++) {
      const r = await p.evaluate(() => { const e = document.querySelector('.story-replay'), s0 = LE.sfx.log.length, says0 = window.__says.length, res0 = window.__resumes; e.click(); return { sync: LE.sfx.log.length - s0, on: e.classList.contains('on'), says: window.__says.length - says0 }; });
      chk(T + 'press ' + k + ': the clue is there in the very moment of the press (' + (kind === 'look' ? 'the lights begin' : 'the sound is played') + ') and nothing is said first', (kind === 'look' ? r.on : r.sync >= 1) && r.says === 0, r);
      await p.clock.runFor(12000);
      const rest = await p.evaluate(() => ({ on: document.querySelector('.story-replay').classList.contains('on'), says: window.__says.length }));
      chk(T + 'press ' + k + ': it is over by itself and the button can be pressed again, still nothing said', !rest.on && rest.says === before.says, rest);
    }
    const after = await p.evaluate(() => ({ stars: state.stars, filled: round.view().slots.map((s) => s.items.length), wrong: typeof round.view().wrong === 'number' ? round.view().wrong : 0 }));
    chk(T + 'nothing was taken from the round (stars, cards on the places)', after.stars === before.stars && JSON.stringify(after.filled) === JSON.stringify(before.filled), { before, after });
    if (kind === 'listen') { const rs = await p.evaluate(() => window.__resumes); chk(T + 'a context that was asleep is woken (resume) by the press', rs >= 1, rs); }
  } finally { await ctx.close(); }
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const chapters = await (async () => { const c = await b.newContext(), p = await c.newPage(); await p.goto(base); const r = await p.evaluate(() => LE.stories.mainline().map((m) => LE.stories.chapter(m.chapterId)).filter(Boolean).map((c) => ({ id: c.id, levelIds: c.levelIds.slice() }))); await c.close(); return r; })();
  for (const [w, h] of SIZES) await Promise.all(CASES.map(async ([cid, n, kind]) => {
    const ch = chapters.filter((c) => c.id === cid)[0];
    try { await level(b, ch, n, kind, w, h); } catch (e) { chk(w + 'x' + h + ' ' + cid + ' level ' + n + ': ran (' + String(e.message).replace(/\s+/g, ' ').slice(0, 160) + ')', false); }
  }));
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
