'use strict';
// Browser check: the replay and skip buttons of the ending. (Scaffold copied from check-finale.js.) Before the finale is wired into index.html. The page is fetched through a route that
// adds the finale's script tags (a stand-in for the wiring). The save holds six gems and the four levels of the cloud house done, the tree
// not yet restored: the ending plays by itself when the village opens (the same way a page closed half way plays it again).
// Checked at four sizes: the five beats in order, each waiting for its voice (a voice that takes 700 ms), the six sentences in the order of the
// script, the figures / ring / skip button on the screen, the words not clipped, the gems dark before and lit after the light beat, the ring lights
// them again, tree.restoredOn written only when the whole ending was played and never twice. Then: a page closed half way writes nothing and
// plays the ending again from the start; reduced motion cuts (no flight, gems simply lit); an old save with six gems and no finale levels gets no ending.
// SHOTS=<dir> writes a screenshot of every beat at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-finale.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = process.env.WIRED !== '0', SHOTS = process.env.SHOTS;
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'cloudhouse.restore-star';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
const OLD = { ch01: 'math.count.fruit', ch02: 'logic.pattern.abab', ch03: 'story.sequence.wash-hands', ch04: 'story.social.help-friend', ch05: 'story.cause-effect.grow-plant' };
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 3, coinsEarned: 5 } }), {});
const SRC = { math: 'task:math.count.fruit', cognition: 'task:logic.pattern.abab', language: 'task:story.sequence.wash-hands', social: 'task:story.social.help-friend', nature: 'task:story.cause-effect.grow-plant', creative: 'home' };
function save(withFinale) {
  const gems = {}, chapters = {};
  Object.keys(SRC).forEach((g) => { gems[g] = { date: D, source: SRC[g] }; });
  Object.keys(OLD).forEach((c) => { chapters[c] = { ceremonyDone: D, mainlineCeremonyDone: D }; });
  const levels = Object.assign({}, ...Object.values(OLD).map(lv), withFinale ? lv(TASK) : {});
  return JSON.stringify({ schemaVersion: 8, coins: 40, stars: 12, records: [], furniture: [], placements: {}, levels, certificates: [{ taskId: 'math.count.fruit', date: D }],
    hero: { gender: 'girl', outfits: [], worn: null }, gems, tree: { restoredOn: null }, story: { prologueSeen: true, chapters }, migration: null });
}
function wire(html) {
  const after = (needle, add) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); html = html.slice(0, i) + add + html.slice(i); };
  const behind = (needle, add) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); html = html.slice(0, i + tag.length) + add + html.slice(i + tag.length); };
  after('src/content/levels.js', '<script src="src/content/voice-lines-finale.js"></script><script src="src/content/levels-finale.js"></script>');
  behind('src/content/levels.js', '<script src="src/content/story-finale.js"></script>');
  behind('src/ui/gems-ui.js', '<script src="src/ui/fx-layer.js"></script><script src="src/ui/finale-fx.js"></script><script src="src/ui/finale-core.js"></script><script src="src/ui/finale-layout.js"></script><script src="src/ui/finale-ui.js"></script>');
  return html;
}

async function open(b, w, h, raw, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  if (!WIRED) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); });
  await p.addInitScript((a) => {
    window.__LE_NO_OPENING = true; window.__said = []; window.__t0 = Date.now();
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push({ t: Date.now() - window.__t0, text: u.text }); setTimeout(() => u.onend && u.onend(), a.ms); } } });
    if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v9', JSON.stringify(Object.assign(JSON.parse(a.raw), { schemaVersion: 9, song: null }))); }
  }, { raw, ms: opts.ms || 700 });
  await p.goto(base);
  return { ctx, p, errs };
}

const SZ = [[390, 664], [844, 390], [1280, 800], [2000, 1022]];
const texts = (p) => p.evaluate(() => window.__said.map((x) => x.text));
const beat = (p) => p.evaluate(() => { const e = document.getElementById('finale-ceremony'); return e ? e.dataset.beat : null; });
const btn = (p, s) => p.evaluate((s) => { const e = document.querySelector('#finale-ceremony ' + s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { shown: !e.hidden && r.width > 0 && cs.visibility !== 'hidden', w: Math.round(r.width), h: Math.round(r.height), x: r.left, y: r.top, label: e.getAttribute('aria-label') }; }, s);
const restored = (p) => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('explorer-v9')); return s.tree && s.tree.restoredOn; });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  for (const [w, h] of SZ) {
    const tag = w + 'x' + h + ' ';
    const need = w >= 1200 ? 64 : 48;
    let { ctx, p, errs } = await open(b, w, h, save(true), { ms: 1500 });
    await p.waitForSelector('#finale-ceremony', { timeout: 15000 });
    const k = { skip: await btn(p, '.cer-skip'), replay: await btn(p, '.cer-replay') };
    chk(tag + 'A1 both buttons are there from the first beat, labelled, at least ' + need + ' px, inside the screen', [k.skip, k.replay].every((x) => x && x.shown && x.w >= need && x.h >= need && !!x.label && x.x >= 0 && x.y >= 0 && x.x + x.w <= w && x.y + x.h <= h), k);
    chk(tag + 'A2 the two buttons do not touch each other', Math.abs(k.skip.x - k.replay.x) >= k.skip.w, k);
    await p.waitForSelector('#finale-ceremony[data-beat=badge]', { timeout: 30000 });
    await p.click('.cer-replay'); await p.waitForTimeout(400);
    chk(tag + 'B1 replay puts the ending back to its first beat', (await beat(p)) === 'return', await beat(p));
    const said = await texts(p);
    chk(tag + 'B2 the first sentence is said again from the start', said.length >= 2 && said[said.length - 1] === said[0] || said.filter((t) => t === said[0]).length >= 2, said);
    chk(tag + 'B3 nothing is saved by replaying before the end', (await restored(p)) === null, await restored(p));
    const tk = Date.now();
    await p.click('.cer-skip'); await p.waitForSelector('#finale-ceremony[data-beat=over]', { timeout: 3000 });
    chk(tag + 'C1 skip goes straight to the end (well under 2 s)', Date.now() - tk < 2000);
    const ov = { leave: await btn(p, '.fin-leave'), ring: await btn(p, '.fin-ring'), replay: await btn(p, '.cer-replay'), skip: await btn(p, '.cer-skip'), badge: await p.evaluate(() => { const e = document.querySelector('#finale-ceremony .fin-badge'); return e && !e.hidden; }), lit: await p.evaluate(() => document.querySelectorAll('#finale-ceremony .fin-gem.lit').length) };
    chk(tag + 'C2 at the end: the way home, the ring, the badge and six lit gems are there, skip is gone, replay stays', ov.leave && ov.leave.shown && ov.ring && ov.ring.shown && ov.badge && ov.lit === 6 && ov.replay && ov.replay.shown && !(ov.skip && ov.skip.shown), ov);
    const r1 = await restored(p);
    chk(tag + 'C3 the skipped ending is saved as seen (restoredOn written)', !!r1, r1);
    await p.click('.cer-replay'); await p.waitForTimeout(400);
    chk(tag + 'D1 replay after the end plays it again from the start', (await beat(p)) === 'return', await beat(p));
    await p.click('.cer-skip'); await p.waitForSelector('#finale-ceremony[data-beat=over]', { timeout: 3000 });
    chk(tag + 'D2 skipping again gets the end state back, the way home still there, nothing written twice', (await btn(p, '.fin-leave')).shown && (await restored(p)) === r1, await restored(p));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/finale-buttons-' + w + 'x' + h + '.png' });
    await p.click('.fin-leave'); await p.waitForTimeout(600);
    await p.reload(); await p.waitForTimeout(2500);
    const after = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('explorer-v9')); return { show: !!document.getElementById('finale-ceremony'), gems: Object.keys(s.gems).length, restored: s.tree.restoredOn, seen: !!(s.story.chapters.ch07 && s.story.chapters.ch07.mainlineCeremonyDone), coins: s.coins, stars: s.stars }; });
    chk(tag + 'E2 after a reload: the ending does not play again; six gems, the restored tree and the seen mark are still saved; coins and stars unchanged', !after.show && after.gems === 6 && !!after.restored && after.seen && after.coins === 40 && after.stars === 12, after);

    chk(tag + 'E1 the way home leaves the ending', (await beat(p)) === null);
    chk(tag + 'Z no page errors', errs.length === 0, errs);
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
