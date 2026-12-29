'use strict';
// Chapter 1's changing questions in a big window, with the scroll bars a real browser shows (the other checks hide them): at every step of a question - the opening, the first touch,
// every card put in, a wrong answer, the full basket, the win, the same level again with another question - the screen is still, whole and in order:
//   * the group does not move or change size while nothing is done (1.5 s of looking; the flicker of a scroll bar that comes and goes shows here),
//   * #scene-stage does not scroll (scrollTop 0, nothing sticks out of it),
//   * every card and place is on the screen and above the box of words, the tick touches no button of the box of words and stays beside the cards,
//   * the cards stand in tidy rows (never 5 + 1, 4 + 4 + 2).
// node tests/browser/check-ch1-stable.js <port>        SIZES=1706x756,... LEVELS=1,2,3,4 SEEDS=11,5  TIERS=1,2,3
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = (process.env.SIZES || '1210x600,1280x560,1366x640,1536x730,1706x756,1720x825').split(',').map((x) => x.split('x').map(Number));
const LEVELS = (process.env.LEVELS || '1,2,3,4').split(',').map(Number), TIERS = (process.env.TIERS || '1,2,3').split(',').map(Number), SEEDS = (process.env.SEEDS || '11,5,9').split(',').map(Number);
let pass = 0, fail = 0;
const chk = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); } };
const save = (lv) => { const levels = {}; for (let k = 1; k < lv; k++) levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify({ schemaVersion: 8, coins: 10, stars: 0, records: [], furniture: [], placements: {}, levels, certificates: [], hero: { gender: 'girl', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, migration: null }); };

// what is on the screen now
const look = (p, full) => p.evaluate((full) => {
  const o = [], R = (e) => e.getBoundingClientRect(), q = (s) => [...document.querySelectorAll(s)].filter((e) => R(e).width > 1);
  const st = document.getElementById('scene-stage'), S = R(st), d = R(document.querySelector('.scene-dialog'));
  if (st.scrollTop !== 0) o.push('the stage is scrolled by ' + st.scrollTop);
  if (full && st.scrollHeight - st.clientHeight > 1) o.push('the stage has ' + (st.scrollHeight - st.clientHeight) + ' px more than it shows');
  q('#choices [data-item],#choices .replay,#visual [data-slot]').forEach((e) => { const r = R(e); if (r.bottom > d.top + 1) o.push('under the words by ' + Math.round(r.bottom - d.top)); if (r.top < S.top - 2 || r.left < -1 || r.right > innerWidth + 1) o.push('outside the screen'); });
  const dn = document.getElementById('done');
  if (dn && R(dn).width > 1) {
    const a = R(dn);
    q('.dlg-ctl button,.scene-dialog button').forEach((b) => { const r = R(b); if (Math.min(a.right, r.right) - Math.max(a.left, r.left) > 2 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 2) o.push('the tick touches a button of the box of words'); });
    q('#choices [data-item]').forEach((b) => { const r = R(b); if (Math.min(a.right, r.right) - Math.max(a.left, r.left) > 3 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 3) o.push('the tick is over a card'); });
    if (a.bottom > d.top + 1) o.push('the tick is under the box of words');
  }
  const rows = {}; q('#choices [data-item]').forEach((e) => { const t = Math.round(R(e).top / 12); rows[t] = (rows[t] || 0) + 1; });
  const rs = Object.keys(rows).sort((a, b) => a - b).map((k) => rows[k]);
  const back = typeof lvl !== 'undefined' && lvl && lvl.startIn && Object.keys(lvl.startIn).some((id) => document.querySelector('#visual [data-item="' + id + '"]'));   // what comes back from the baskets fills the last row: the rows are for the full tray
  if (full && !back && rs.length > 1 && rs[rs.length - 1] < rs[0] - 1) o.push('cards in rows ' + rs.join('+') + ' per ' + st.style.getPropertyValue('--per') + ' ow ' + st.style.getPropertyValue('--ow'));
  return o;
}, full);
// the group's geometry (to see that it does not move)
const geo = (p) => p.evaluate(() => [...document.querySelectorAll('#visual [data-slot],#visual .goal,#done')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(); }).join(';'));
// two geometries are the same when every number is within 7 px (a place that takes the card in the hand gets its frame: a few pixels; nothing moves by more)
const near = (a, b) => { const x = a.split(/[;,]/).map(Number), y = b.split(/[;,]/).map(Number); return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) <= 7); };
const still = async (p, ms) => p.evaluate(async (ms) => { const g = () => [...document.querySelectorAll('#choices [data-item],#visual [data-slot],#visual .goal,#done')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round).join(); }).join(';'); let a = g(), n = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { await new Promise((r) => requestAnimationFrame(r)); const b = g(); if (b !== a) { n++; a = b; } } return n; }, ms);

async function open(b, w, h, lv, tier, seed) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage();
  p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript((a) => { window.__LE_NO_OPENING = true; window.__LE_QUESTION = a.q; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 25); } } }); if (!sessionStorage.s) { sessionStorage.s = 1; localStorage.setItem('explorer-v8', a.s); } }, { q: { tier, seed }, s: save(lv) });
  await p.goto(base); await p.waitForTimeout(500); await p.click('[data-place=math]', { force: true });
  await p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && document.querySelector('#choices [data-item]'), 'math.count.fruit.L' + lv, { timeout: 40000 });
  await p.waitForFunction(() => !document.getElementById('choices').inert && !document.getElementById('visual').inert, null, { timeout: 30000 }).catch(() => {});
  await p.waitForTimeout(500);
  return p;
}
// the cards that make the answer (by the question's own numbers)
const plan = (p, lv) => p.evaluate((lv) => {
  const v = round.view(), tray = v.tray, c = LE.levelInstances.current(lvl.levelId), by = (k) => tray.filter((it) => it.kind === k).map((it) => it.id);
  const out = [];
  if (lv === 2) tray.forEach((it) => { const sl = v.slots.find((s) => s.id.endsWith(it.kind)) || v.slots[0]; out.push([it.id, sl.id]); });
  else c.answer.forEach((a) => { if (a.type === 'count' && a.kind) by(a.kind).slice(0, a.equals - (a.fixedCount || 0)).forEach((id) => out.push([id, a.slot])); if (a.type === 'kind-count') by(a.kind).slice(0, a.equals).forEach((id) => out.push([id, a.slot])); });
  if (lv === 3) { const need = c.counts.total - c.counts.fixed; return by('apple').slice(0, need).map((id) => [id, v.slots[0].id]); }
  return out;
}, lv);
const put = async (p, id, slot) => { await p.evaluate(([i, s]) => { round.tap(i, s); renderRound(); }, [id, slot]); await p.waitForTimeout(250); };

async function one(b, w, h, lv, tier, seed) {
  const T = w + 'x' + h + ' L' + lv + ' tier ' + tier + ' seed ' + seed + ': ';
  let p;
  try { p = await open(b, w, h, lv, tier, seed); } catch (e) { chk(T + 'opens', false, e.message.slice(0, 120)); return; }
  const step = async (name, full) => { const o = await look(p, full !== false && !/touch|put in|wrong|win/.test(name)); chk(T + name + ' is whole and in order', o.length === 0, o); };
  await step('the opening');
  chk(T + 'the opening stands still for 1.5 s', (await still(p, 1500)) === 0, await geo(p));
  // the first touch (a real one)
  const c0 = await p.evaluate(() => { const r = document.querySelector('#choices [data-item]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  const g0 = await geo(p);
  await p.mouse.click(c0[0], c0[1]); await p.waitForTimeout(600);
  await step('the first touch');
  const gt = await geo(p);
  chk(T + 'touching a card moves nothing (the question, the places, the tick; a card in the hand may lift)', near(g0, gt), { g0: g0.slice(0, 120), g1: gt.slice(0, 120) });
  // what was in the baskets from the start is taken out (it goes back to the tray): the size was made for it at the opening
  await p.evaluate(() => { const v = round.view(); v.slots.forEach((s) => s.items.forEach((it) => { if (!/^fixed|^shelf/.test(it.id) && !it.fixedIn) round.tap(it.id); })); renderRound(); }); await p.waitForTimeout(400);
  const g1 = await geo(p);
  chk(T + 'taking out what was in the baskets from the start moves nothing (the question, the places, the tick)', near(gt, g1), { g0: gt.slice(0, 120), g1: g1.slice(0, 120) });
  // card by card to the right answer, looking at each
  const pl = await plan(p, lv);
  for (let k = 0; k < pl.length; k++) { await put(p, pl[k][0], pl[k][1]); await step('card ' + (k + 1) + ' put in'); }
  chk(T + 'the full basket stands still for 1 s', (await still(p, 1000)) === 0, await geo(p));
  // a wrong answer: one card taken out, the tick pressed
  if (pl.length > 1) {
    await p.evaluate((id) => { round.tap(id); renderRound(); }, pl[pl.length - 1][0]); await p.waitForTimeout(300);
    const dd = await p.evaluate(() => { const r = document.getElementById('done').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await p.mouse.click(dd[0], dd[1]); await p.waitForTimeout(1800);
    await step('a wrong answer'); chk(T + 'after a wrong answer it stands still', (await still(p, 1000)) === 0, await geo(p));
    await put(p, pl[pl.length - 1][0], pl[pl.length - 1][1]);
  }
  // the win
  const d2 = await p.evaluate(() => { const r = document.getElementById('done').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await p.mouse.click(d2[0], d2[1]); await p.waitForTimeout(2500);
  await step('the win');
  // the same level again, another question (another seed)
  for (const s2 of [seed + 3, seed + 4]) {
    await p.evaluate((a) => { window.__LE_QUESTION = a; LE.storyUi.tell(LE.storyUi.storyOf(lvl.levelId).id); }, { tier: tier === 3 ? 1 : tier + 1, seed: s2 });
    await p.waitForFunction(() => document.querySelector('#choices [data-item]') && !document.getElementById('choices').inert, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(1500);
    await step('the same level again (seed ' + s2 + ')');
    chk(T + 'again (seed ' + s2 + ') stands still', (await still(p, 1000)) === 0, await geo(p));
  }
  chk(T + 'no script error', p.errs.length === 0, p.errs);
  await p.context().close();
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });   // (real scroll bars)
  const jobs = [];
  for (const [w, h] of SIZES) for (const lv of LEVELS) for (const tier of TIERS) for (const seed of SEEDS) jobs.push([w, h, lv, tier, seed]);
  for (const j of jobs) { try { await one(b, ...j); } catch (e) { chk(j.join(' ') + ' ran', false, e.message.slice(0, 160)); } }
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
