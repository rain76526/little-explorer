'use strict';
// Browser check: the speech button of the box (the replay) of a level that is being played always says the whole task of the level again (the request,
// how to play, the last sentence), whatever came between: a touch on a card (its name is said), a button pressed with nothing done (a hint is said), a wrong
// answer (the helper's hint). After the short sentence the box shows the task again, and the name and face are those of the character of the place
// (not the helper's). After a win the replay says the words of the win. Every level of chapters 1 to 6 and the finale; the page clock is a fake clock.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-replay-task.js <port>      ONLY=ch04
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 400)); } };
const errs = [];

const INIT = function () {
  window.__LE_NO_OPENING = true; window.__says = []; window.__stops = 0;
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

const norm = (t) => String(t).replace(/\s+/g, '');
async function level(ctx, ch, n, kind) {
  const id = ch.levelIds[n - 1], T = ch.id + ' level ' + n + ' (' + kind + '): ';
  const v = JSON.parse(seed.before('final'));
  for (let k = 1; k < n; k++) v.levels[ch.levelIds[k - 1]] = { bestStars: 3, coinsEarned: 1 };
  const p = await open(ctx, JSON.stringify(v));
  try {
    const mine = await p.evaluate((a) => { const c = LE.stories.chapter(a.ch), s = LE.stories.storyOfLevel(c.levelIds[a.n - 1]); return { area: s.sceneArea || c.area, id: s.id }; }, { ch: ch.id, n });
    await p.evaluate((a) => { LE.scene.ensure(a.area, null); LE.storyUi.tell(a.id); }, mine);
    for (let i = 0; i < 80 && !(await p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id)); i++) await p.clock.runFor(1000);
    await p.evaluate(() => LE.coach.stop());   // (the reminder of the page is not what is looked at here: it would say the task by itself after 8 s)
    const want = await p.evaluate((sid) => {   // the whole task (the request, how to play, the last sentence), and what the box shows when it is over
      const s = LE.stories.story(sid), pick = (r) => [].concat(...s.entry.filter((b) => b.role === r).map((b) => b.ids)), tx = (ids) => ids.map((i) => LE.voiceLines.textOf(i)).join('');
      const sc = LE.scenes.forArea(s.sceneArea || LE.stories.chapter(s.chapterId).area);
      // no pointer sentence: the box rests on the last request sentence (the replay still says the whole request)
      return { task: tx(pick('request').concat(pick('point'))), finish: tx(pick('finish')), shown: tx((() => { const p = pick('point'); if (p.length) return p.slice(-1) /* the box keeps the last sentence of the point, the one said last; the replay says all of them */; const rq = s.entry.filter((b) => b.role === 'request'); return rq.length ? rq[rq.length - 1].ids : []; })()), name: sc.npc.name, win: tx([].concat(...s.complete.map((b) => b.ids))) };
    }, mine.id);
    const say = async (ms) => { await p.clock.runFor(ms); };
    if (kind === 'task') {
      await p.evaluate(() => { const it = document.querySelector('#choices [data-item]'); if (it) it.click(); }); await say(3000);   // a touch on a card
      await p.evaluate(() => { onDone(); }); await say(5500);                                                                           // the green tick with nothing done
      await p.evaluate(() => { const it = document.querySelector('#choices [data-item]'), sl = document.querySelector('#visual [data-slot]'); if (it && sl) { it.click(); sl.click(); } onDone(); }); await say(5500);   // a (probably wrong) answer
      const ready = await p.evaluate(() => { const v = round.view(); return !!v.canComplete && (!lvl.minPlaced || v.slots.every((x) => x.items.length >= x.capacity) || v.tray.length === 0); });   // everything placed by the test move: the box and the replay say the last sentence (touch the green tick); else the task
      const expShown = ready ? want.finish : want.shown, expTask = ready ? want.finish : want.task;
      const now = await p.evaluate(() => ({ won: !!document.querySelector('#choices .ib-forward'), name: document.querySelector('.dlg-name').textContent, text: document.querySelector('.dlg-text').textContent }));
      if (now.won) { chk(T + 'the level was not won by the test move (skipped)', true); return; }
      chk(T + 'after the short sentences the box shows the task again (' + want.shown.slice(0, 12) + '...)', norm(now.text) === norm(expShown), now.text);
      chk(T + 'the name in the box is the place\'s character (' + want.name + ')', now.name === want.name, now.name);
      const mark = await p.evaluate(() => window.__says.length);
      await p.evaluate(() => document.querySelector('.dlg-replay').click()); await say(6000);
      const said = await p.evaluate((m) => window.__says.slice(m).map((x) => x.text).join(''), mark);
      chk(T + 'the replay says the whole task of the level', norm(said) === norm(expTask), { said: said, want: expTask });
      const after = await p.evaluate(() => ({ name: document.querySelector('.dlg-name').textContent, text: document.querySelector('.dlg-text').textContent }));
      chk(T + 'after the replay the name is the place\'s character and the box shows the task', after.name === want.name && norm(after.text) === norm(expShown), after);
    } else {
      const won = await p.evaluate(WIN, id); chk(T + 'the level was won for real', won); if (!won) return;
      await say(60000);
      const mark = await p.evaluate(() => window.__says.length);
      await p.evaluate(() => document.querySelector('.dlg-replay').click()); await say(60000);
      const said = await p.evaluate((m) => window.__says.slice(m).map((x) => x.text).join(''), mark);
      chk(T + 'after the win the replay says the words of the win again', norm(said).indexOf(norm(want.win)) === 0, { said: said.slice(0, 80), want: want.win.slice(0, 80) });
    }
  } finally { await p.close(); }
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const chapters = await (async () => { const c = await b.newContext(), p = await c.newPage(); await p.goto(base); const r = await p.evaluate(() => LE.stories.mainline().map((m) => LE.stories.chapter(m.chapterId)).filter(Boolean).map((c) => ({ id: c.id, levelIds: c.levelIds.slice() }))); await c.close(); return r; })();
  const only = process.env.ONLY, kinds = (process.env.CASES || 'task,win').split(',');
  await Promise.all(chapters.filter((c) => !only || c.id === only).map(async (ch) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 664 } });
    for (const kind of kinds) for (let n = 1; n <= ch.levelIds.length; n++) {
      try { await level(ctx, ch, n, kind); } catch (e) { chk(ch.id + ' level ' + n + ' (' + kind + '): ran (' + String(e.message).replace(/\s+/g, ' ').slice(0, 160) + ')', false); }
    }
    await ctx.close();
  }));
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
