'use strict';
// Browser check: one whole round through the real wiring (nothing pretended; index.html loads the finale):
// a child who has done chapters 1-6 with six gems on the tree -> the map shows the cloud house with the guide's footprints -> a touch on it -> the four levels
// (each won for real, the way on pressed with the mouse where it stands) -> the ending of the game -> the village, lit (the tree restored) -> the cloud house
// again opens on four picture cards, and a level can be played again.   PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-cloudhouse-round.js <port> [WxH]
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[390, 664], [568, 320], [1024, 768]].filter(([w, h]) => !process.argv[3] || process.argv[3] === w + 'x' + h);
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x).slice(0, 500)); } };

async function realWin(p, id) {   // (the same search as tests/helpers/next-visible.js: a placement the level's own answer accepts, placed like a child, then the green tick)
  const ok = await p.evaluate((levelId) => {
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
    renderRound(); return true;
  }, id);
  if (!ok) return false;
  await p.evaluate(() => onDone());
  return true;
}
const centre = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const t = document.elementFromPoint(x, y); return { x, y, hit: !!t && e.contains(t), inside: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight }; }, sel);
async function press(p, sel, T) { const c = await centre(p, sel); chk(T + ': ' + sel + ' can be pressed where it stands', !!c && c.hit && c.inside, c); if (c) await p.mouse.click(c.x, c.y); }

async function run(b, w, h) {
  const T = w + 'x' + h + ' ';
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(30000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript((s) => { window.__LE_NO_OPENING = true; try { Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); } catch (e) { /* the page's own */ } if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v9', JSON.stringify(Object.assign(JSON.parse(s), { schemaVersion: 9, song: null }))); } }, seed.before('final'));
  await p.goto(base); await p.waitForSelector('[data-place=cloudhouse]', { state: 'attached' }); await p.waitForTimeout(1500);
  const i = await p.evaluate(() => { const e = document.querySelector('[data-place=cloudhouse]'); const r = e.getBoundingClientRect(); return { shown: !e.hidden && r.width > 0, trail: document.querySelectorAll('.lead-step, .map-trail .step, [data-lead-step]').length, lead: e.classList.contains('place-lead') || !!(window.LE && LE.mapLead && LE.mapLead.active && LE.mapLead.active()) }; });
  chk(T + 'the map shows the cloud house', i.shown, i);
  const tree0 = await p.evaluate(() => !!(state.tree && state.tree.restoredOn));
  chk(T + 'the tree is not restored yet', !tree0);
  await press(p, '[data-place=cloudhouse]', T + 'map');
  for (let n = 1; n <= 4; n++) {
    const id = 'cloudhouse.restore-star.L' + n;
    await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && round && round.view().tray.length > 0, id, { timeout: 60000 }).catch(() => {});
    chk(T + 'level ' + n + ' is open', await p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l, id));
    chk(T + 'level ' + n + ' is won for real', await realWin(p, id));
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(800);
    await press(p, '#choices .ib-forward', T + 'after level ' + n);
    await p.waitForTimeout(1500);
  }
  chk(T + 'the four levels are in the save', await p.evaluate(() => [1, 2, 3, 4].every((n) => state.levels['cloudhouse.restore-star.L' + n])));
  const end = await p.waitForSelector('#finale-ceremony', { timeout: 40000 }).catch(() => null);
  chk(T + 'the ending of the game plays after level 4', !!end);
  if (end) {
    await p.waitForFunction(() => { const e = document.getElementById('finale-ceremony'); return e && e.dataset.beat === 'over'; }, null, { timeout: 90000 }).catch(() => {});
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/round-ending-over-' + w + 'x' + h + '.png' });
    await press(p, '#finale-ceremony .fin-leave', T + 'the ending');
    await p.waitForTimeout(2500);
  }
  chk(T + 'the ending is over and the village is there', !(await p.$('#finale-ceremony')) && !!(await p.$('[data-place=cloudhouse]')));
  if (process.env.DUMPV) console.log('VILL', await p.evaluate(() => JSON.stringify({ tree: state.tree, treebox: !!document.querySelector('.treebox'), cls: (document.querySelector('.treebox') || {}).className })));
  chk(T + 'the tree is restored (saved) and the map is back', await p.evaluate(() => !!(state.tree && state.tree.restoredOn)));
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/round-village-lit-' + w + 'x' + h + '.png' });
  await press(p, '[data-place=cloudhouse]', T + 'map again');
  await p.waitForSelector('#visual .node', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(800);
  const cards = await p.evaluate(() => [...document.querySelectorAll('#visual .node')].map((e) => { const r = e.getBoundingClientRect(); return { lvl: e.dataset.level, w: Math.round(r.width), h: Math.round(r.height), pic: !!e.querySelector('img.art, svg') }; }));
  chk(T + 'the cloud house opens on four level cards, each with a picture, 100 px or more', cards.length === 4 && cards.every((c) => c.pic && c.w >= 100 && c.h >= 100), cards);
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/round-cards-' + w + 'x' + h + '.png' });
  if (cards.length) {
    await p.evaluate(() => document.querySelector('#visual .node').click());
    await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && /^cloudhouse\.restore-star\.L1$/.test(lvl.levelId), null, { timeout: 30000 }).catch(() => {});
    chk(T + 'a level card plays that level again (level 1)', await p.evaluate(() => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === 'cloudhouse.restore-star.L1'));
    chk(T + 'playing again does not play the ending again', !(await p.$('#finale-ceremony')));
  }
  chk(T + 'no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

// ---- saves of children who got to the tree before the finale existed ----
const LIT = '2026-12-20T00:00:00.000Z';
const withTree = (raw) => { const v = JSON.parse(raw); v.tree = { restoredOn: LIT }; return v; };
const four = (v, n) => { for (let k = 1; k <= n; k++) v.levels['cloudhouse.restore-star.L' + k] = { bestStars: 3, coinsEarned: 1 }; return v; };
async function open(b, w, h, save) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(30000);
  p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
  await p.addInitScript((s) => { window.__LE_NO_OPENING = true; try { Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); } catch (e) { /* the page's own */ } if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v9', JSON.stringify(Object.assign(JSON.parse(s), { schemaVersion: 9, song: null }))); } }, JSON.stringify(save));
  await p.goto(base); await p.waitForTimeout(1800);
  return p;
}
const stored = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v9')));
async function leave(p, T) {
  await p.waitForFunction(() => { const e = document.getElementById('finale-ceremony'); return e && e.dataset.beat === 'over'; }, null, { timeout: 90000 }).catch(() => {});
  await press(p, '#finale-ceremony .fin-leave', T + 'the ending');
  await p.waitForTimeout(1500);
}

// 1. the tree was lit by the old button, the four levels never played: the cloud house is still the next place, the ending still plays, the tree stays as it is
async function runLit(b, w, h) {
  const T = w + 'x' + h + ' lit tree, levels not played: ';
  const v = withTree(seed.before('final'));
  const p = await open(b, w, h, v);
  chk(T + 'the story still leads to the cloud house', await p.evaluate(() => { const c = LE.storyFlow.currentMainline(state); return c.mode === 'story' && c.chapterId === 'final' && c.placeId === 'cloudhouse'; }));
  chk(T + 'no ending plays on the village by itself (the levels are not played)', !(await p.$('#finale-ceremony')));
  await press(p, '[data-place=cloudhouse]', T + 'map');
  for (let n = 1; n <= 4; n++) {
    const id = 'cloudhouse.restore-star.L' + n;
    await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && round.view().tray.length > 0, id, { timeout: 60000 }).catch(() => {});
    chk(T + 'level ' + n + ' is won for real', await realWin(p, id));
    await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(800);
    if (n === 4) { const st = await stored(p); chk(T + 'before the ending: the tree is as it was, no ending mark yet', st.tree.restoredOn === LIT && !(st.story.chapters.ch07), st.tree); }
    await press(p, '#choices .ib-forward', T + 'after level ' + n);
    await p.waitForTimeout(1500);
  }
  chk(T + 'the ending plays after level 4 although the tree was lit', !!(await p.waitForSelector('#finale-ceremony', { timeout: 40000 }).catch(() => null)));
  await leave(p, T);
  const st = await stored(p);
  chk(T + 'afterwards: restoredOn is the old date (not written again), the ending is marked seen, the six gems are six, no other chapter was touched', st.tree.restoredOn === LIT && !!st.story.chapters.ch07 && !!st.story.chapters.ch07.mainlineCeremonyDone && Object.keys(st.gems).length === 6 && Object.keys(st.story.chapters).filter((k) => k !== 'ch07').every((k) => /^ch0[1-6]$/.test(k)), { tree: st.tree, ch: st.story.chapters });
  await p.reload(); await p.waitForTimeout(2500);
  chk(T + 'after a reload the ending does not play again', !(await p.$('#finale-ceremony')));
  chk(T + 'the guide has nothing more to lead to (the story is done)', await p.evaluate(() => LE.storyFlow.currentMainline(state).mode === 'free' && LE.storyFlow.finaleDone(state)));
  chk(T + 'no page errors', p.errs.length === 0, p.errs.slice(0, 2));
  await p.context().close();
}

// 2. the four levels are won but the page was closed before the ending was over: the ending plays again, once, and not again after it was seen
async function runHalf(b, w, h) {
  const T = w + 'x' + h + ' four levels won, ending not seen: ';
  for (const lit of [false, true]) {
    const t = T + (lit ? '(tree lit) ' : '');
    const v = four(lit ? withTree(seed.before('final')) : JSON.parse(seed.before('final')), 4);
    const p = await open(b, w, h, v);
    chk(t + 'the ending comes by itself when the village opens', !!(await p.waitForSelector('#finale-ceremony', { timeout: 30000 }).catch(() => null)));
    await p.waitForTimeout(3000);   // closed half way: nothing is marked
    chk(t + 'a page closed in the middle of the ending marks nothing', !((await stored(p)).story.chapters.ch07));
    await p.reload(); await p.waitForTimeout(1500);
    chk(t + 'the next time it plays again from the village', !!(await p.waitForSelector('#finale-ceremony', { timeout: 30000 }).catch(() => null)));
    await leave(p, t);
    chk(t + 'seen to the end: marked, and the village is free (no ending stuck on the child)', !!(await stored(p)).story.chapters.ch07 && !(await p.$('#finale-ceremony')));
    await p.reload(); await p.waitForTimeout(2500);
    chk(t + 'after a reload it does not play again', !(await p.$('#finale-ceremony')));
    chk(t + 'no page errors', p.errs.length === 0, p.errs.slice(0, 2));
    await p.context().close();
  }
}

// 3. six gems from the old way, the chapters not all done: the tree page does not send the child to a cloud house that is not on the map
async function runGemsFirst(b, w, h) {
  const T = w + 'x' + h + ' six gems, chapters not done: ';
  const v = JSON.parse(seed.before('final')); const keep = Object.keys(v.levels).filter((k) => !/^home\.|^sea\.|^cloudhouse\./.test(k)); const lv = {}; keep.forEach((k) => { lv[k] = v.levels[k]; }); v.levels = lv; v.story.chapters = {}; v.certificates = v.certificates.filter((c) => !/^home\.|^sea\./.test(c.taskId));
  v.gems = JSON.parse(seed.before('final')).gems; v.gems.creative = { date: LIT, source: 'home' };   // (the old way: the sixth gem from the furnished room, its chapter not played) v.tree = { restoredOn: null };
  const p = await open(b, w, h, v);
  const info = await p.evaluate(() => ({ ready: LE.storyFlow.finaleReady(state), cur: LE.storyFlow.currentMainline(state), six: Object.keys(state.gems).length }));
  if (info.ready || info.cur.mode !== 'story' || info.six !== 6) { chk(T + 'the test save is what it should be (six gems, a chapter still to play)', false, info); await p.context().close(); return; }
  await p.evaluate(() => LE.gemsUi.showTree(false)); await p.waitForTimeout(500);
  const t = await p.evaluate(() => document.body.innerText);
  chk(T + 'the tree page does not mention the cloud house', !/雲屋/.test(t), t.slice(0, 200));
  const place = await p.evaluate((c) => LE.stories.mainlineEntry(c).placeName, info.cur.chapterId);
  chk(T + 'it names the place that is next (' + place + ')', t.indexOf(place) !== -1, t.slice(0, 200));
  chk(T + 'no button that lights the tree, and the way back to the village is there', !(await p.$('#treego')) && !!(await p.$('#choices .ib-map')));
  chk(T + 'no page errors', p.errs.length === 0, p.errs.slice(0, 2));
  await p.context().close();
}

(async () => {
  for (const [w, h] of SIZES) { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); await runLit(b, w, h); await runHalf(b, w, h); await runGemsFirst(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).slice(0, 200) + ')', false); } await b.close(); }
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
