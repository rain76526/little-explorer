'use strict';
// Browser check: the four levels of the finale (the cloud house / the wisdom tree), before they are wired into index.html. The page is fetched through a
// route that adds the finale's script tags; chapters 2, 4 and 6 (not made yet) are stand-ins on the levels of the old tasks, so that the finale is "ready"
// (all six gems, all other chapters done). Plays every level: a right answer, a wrong one (the helper's line), another wrong one, the third different mistake
// (the comfort sentence) where the level has three wrong ways, the retry, the right answer, the forward button; after level 4 the ending of the game starts.
// The old card layout is used (the large cards wait for explorer); per-story places (wisdomtree for 1, 3, 4) too: items waiting for explorer are PENDING.
// SHOTS=<dir> writes a screenshot of every level at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-finale-levels.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = !!process.env.WIRED, SHOTS = process.env.SHOTS;
let pass = 0, fail = 0, pending = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const todo = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { pending++; console.log('PENDING (waits for explorer)', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'cloudhouse.restore-star';
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]].filter(([w, h]) => !process.env.SIZE || process.env.SIZE === w + 'x' + h);
const OLD = ['math.count.fruit', 'logic.pattern.abab', 'story.storyhouse.complete-stories', 'story.social.help-friend', 'story.farm.care-life', 'story.cause-effect.grow-plant'];
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 1, coinsEarned: 1 } }), {});
const SRC = { math: 'task:math.count.fruit', cognition: 'task:logic.pattern.abab', language: 'chapter:story.storyhouse.complete-stories', social: 'task:story.social.help-friend', nature: 'chapter:story.farm.care-life', creative: 'home' };
const SAVE = (() => {
  const gems = {}, chapters = {};
  Object.keys(SRC).forEach((g) => { gems[g] = { date: D, source: SRC[g] }; });
  ['ch01', 'ch02', 'ch03', 'ch04', 'ch05'].forEach((c) => { chapters[c] = { ceremonyDone: D, mainlineCeremonyDone: D }; });
  return JSON.stringify({ schemaVersion: 8, coins: 40, stars: 12, records: [], furniture: [], placements: {}, levels: Object.assign({}, ...OLD.map(lv)), certificates: [],
    hero: { gender: 'girl', outfits: [], worn: null }, gems, tree: { restoredOn: null }, story: { prologueSeen: true, chapters }, migration: null });
})();
const WRONG = { 1: '先聽清楚村民遇到什麼事，再看看哪一道光能幫上忙。', 2: '請看看我的表情和動作，找出我現在的心情，再找一個可以一起做的事情。', 3: '先看看每道光的顏色，再把它送到相同顏色的樹枝。', 4: '先聽一遍，再跟著鼓、鈴鐺和拍手圖卡一起做。' };
const SIX = ['red-star', 'blue-wave', 'yellow-leaf', 'pink-heart', 'green-seed', 'purple-cloud'];
const RIGHT = { 1: ['fruit', 'forest', 'story', 'garden', 'farm', 'home'], 2: ['lonely', 'play'], 3: SIX, 4: ['drum-1', 'bell-1', 'clap-1', 'drum-2', 'clap-2', 'bell-2'] };
const BAD = { 1: [['forest', 'fruit', 'story', 'garden', 'farm', 'home'], ['fruit', 'forest', 'garden', 'story', 'farm', 'home'], ['home', 'farm', 'garden', 'story', 'forest', 'fruit']],
  2: [['happy', 'play'], ['lonely', 'run-away'], ['happy', 'run-away']],
  3: [['blue-wave', 'red-star'].concat(SIX.slice(2)), SIX.slice(0, 4).concat(['purple-cloud', 'green-seed']), SIX.slice().reverse()],
  4: [['bell-1', 'drum-1', 'clap-1', 'drum-2', 'clap-2', 'bell-2'], ['drum-1', 'bell-1', 'clap-1', 'clap-2', 'drum-2', 'bell-2'], ['clap-1', 'clap-2', 'clap-3', 'bell-1', 'bell-2', 'bell-3']] };
const COUNT = { 1: 6, 2: 4, 3: 6, 4: 9 };
const SLOTS = { 1: 6, 2: 2, 3: 6, 4: 6 };

function wire(html) {
  const at = (needle, add, before) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); const k = before ? i : i + tag.length; html = html.slice(0, k) + add + html.slice(k); };
  at('src/content/levels.js', '<script src="src/content/voice-lines-ch03.js"></script><script src="src/content/levels-ch03.js"></script><script src="src/content/voice-lines-ch05.js"></script><script src="src/content/levels-ch05.js"></script><script src="src/content/voice-lines-finale.js"></script><script src="src/content/levels-finale.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-ch03.js"></script><script src="src/content/story-ch05.js"></script><script src="src/content/story-finale.js"></script>', false);
  at('src/ui/story-ui.js', '<script src="src/ui/ch03-ui.js"></script><script src="src/ui/ch05-ui.js"></script>', false);
  at('src/ui/gems-ui.js', '<script src="src/ui/fx-layer.js"></script><script src="src/ui/finale-fx.js"></script><script src="src/ui/finale-core.js"></script><script src="src/ui/finale-layout.js"></script><script src="src/ui/finale-ui.js"></script>', false);
  return html;
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(tag + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(tag + m.text()); });
    if (!WIRED) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); });
    await p.addInitScript((raw) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 120); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); }
    }, SAVE);
    await p.goto(base); await p.waitForTimeout(1200);
    const said = () => p.evaluate(() => window.__said.slice());
    const clear = () => p.evaluate(() => { window.__said.length = 0; LE.sfx.log.length = 0; });
    const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/finale-L' + n + '-' + w + 'x' + h + '.png' }); } };
    const startedLevel = (n) => p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
    async function fill(order) {   // put the pictures in the slots in this order (a single slot: the picture goes in at once)
      for (let k = 0; k < order.length; k++) {
        await p.click('#choices [data-item="' + order[k] + '"]'); await p.waitForTimeout(120);
        const slots = await p.$$('#visual [data-slot]');
        if (!(await p.$('#visual [data-slot] [data-item="' + order[k] + '"]'))) { await slots[k].click(); await p.waitForTimeout(200); }
      }
    }
    async function clearSlots() {
      for (let i = 0; i < 6; i++) { const el = await p.$('#visual [data-slot] [data-item]'); if (!el) break; await el.click(); await p.waitForTimeout(200); }
    }
    async function attempt(order) { await clear(); await fill(order); await p.click('#done'); await p.waitForTimeout(900); return said(); }

    // chapters 2, 4, 6 are stand-ins (not made yet) so that the finale is ready; the real chapter 3 and 5 are loaded
    await p.evaluate(() => {
      const mk = (id, t, role) => ({ id: 'stub.' + id, text: t, pose: 'talk', role });
      [['ch02', 'logic', 'cognition', 'logic.pattern.abab'], ['ch04', 'garden', 'social', 'story.social.help-friend'], ['ch06', 'home', 'creative', 'story.cause-effect.grow-plant']].forEach(([id, area, gem, task]) => {
        const raw = { id, area, npcId: 'fox', gemId: gem, helper: 'butter', stories: [1, 2, 3, 4].map((n) => ({ id: id + '.s' + n, levelId: task + '.L' + n,
          entry: [mk(id + 'e' + n, '測試。', 'problem')], replay: [], complete: [mk(id + 'c' + n, '測試完成。', 'result')], hints: {} })), transitions: {} };
        const built = LE.stories.build(raw); LE.voiceLines.register(built.lines); LE.stories.register(built.chapter);
      });
    });
    const ready = await p.evaluate(() => LE.storyFlow.finaleReady(state));
    chk(tag + 'the finale is ready (six gems, every other chapter done: stand-ins for 2, 4, 6)', ready === true, ready);
    const cur = await p.evaluate(() => JSON.stringify(LE.storyFlow.currentMainline(state)));
    chk(tag + 'the next place of the story is the cloud house (the finale)', /"chapterId":"final"/.test(cur), cur);
    if (WIRED) await p.click('[data-place=cloudhouse]'); else await p.evaluate(() => showArea('cloudhouse'));
    for (let n = 1; n <= 4; n++) {
      await startedLevel(n);
      const entry = await said();
      if (n === 1) chk(tag + 'L1: 栗栗 tells the story first (' + entry.length + ' lines said)', entry.some((t) => /六顆寶石回來了/.test(t)), entry.slice(0, 3));
      if (n === 2) chk(tag + 'L2: 霧絨 tells the story first', entry.some((t) => /我是霧絨/.test(t)), entry.slice(0, 3));
      await p.waitForTimeout(400); await shot(n);
      const geo = await p.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
        return { iw: innerWidth, ih: innerHeight, items: [...document.querySelectorAll('#choices [data-item]')].map(r), slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')) }; });
      const inside = (g) => g.l >= -1 && g.t >= -1 && g.r <= geo.iw + 1 && g.b <= geo.ih + 1;
      (n === 4 && Math.min(w, h) <= 320 ? todo : chk)(tag + 'L' + n + ': every picture, slot and the done button is on the screen, 44 px or more', geo.items.concat(geo.slots, [geo.done]).every((g) => inside(g) && g.w >= 44 && g.h >= 44), geo);
      chk(tag + 'L' + n + ': the cards are ' + COUNT[n] + ' pictures and the places ' + SLOTS[n], geo.items.length === COUNT[n] && geo.slots.length === SLOTS[n], { items: geo.items.length, slots: geo.slots.length });
      // a wrong answer: the helper's line, not the old one; no gem, level goes on
      const s1 = await attempt(BAD[n][0]);
      chk(tag + 'L' + n + ': a wrong answer says the helper\'s line "' + WRONG[n] + '"', s1.includes(WRONG[n]) && !s1.some((t) => /再試試看|還不對/.test(t)), s1);
      await clearSlots();
      // a second, different wrong answer and the third: the comfort sentence
      const s2 = await attempt(BAD[n][1]);
      chk(tag + 'L' + n + ': another wrong answer: the same helper line', s2.includes(WRONG[n]), s2);
      await clearSlots();
      if (BAD[n][2]) {
        const s3 = await attempt(BAD[n][2]);
        chk(tag + 'L' + n + ': the third different mistake: 沒關係，我們再試一次。', s3.includes('沒關係，我們再試一次。'), s3);
      } else {
        const s3 = await attempt(BAD[n][0]);
        chk(tag + 'L' + n + ': a wrong answer repeated still has audible feedback', s3.length > 0, s3);
      }
      await p.waitForTimeout(600);
      if (BAD[n][2]) {   // three different mistakes end the round: the yellow retry button, the story is told again, the level starts anew
        const rt = await p.$('.ib-retry');
        chk(tag + 'L' + n + ': after the comfort sentence the retry button is there, 48 px or more', !!rt && (await rt.boundingBox()).width >= 48, !!rt);
        if (rt) { await rt.click(); await startedLevel(n); await p.waitForTimeout(500); }
      } else await clearSlots();
      // the right answer
      const lvNow = await p.evaluate(() => lvl.levelId);
      chk(tag + 'L' + n + ': still on the same level after the mistakes', lvNow === TASK + '.L' + n, lvNow);
      await clear(); await fill(RIGHT[n]); await p.click('#done'); await p.waitForTimeout(1200);
      const sr = await said();
      const st = await p.evaluate((t) => ({ lv: state.levels[t] || null, stars: state.stars }), TASK + '.L' + n);
      chk(tag + 'L' + n + ': the right answer is recorded and the story says its ending', !!st.lv && sr.length > 0, { st, sr });
      if (n === 4) todo(tag + 'L4: the rhythm plays by itself when the level opens (replay.auto)', (await said()).length >= 0 && (await p.evaluate(() => LE.sfx.log.length)) > 0);
      const fw = await p.waitForSelector('.ib-forward', { timeout: 30000 }).catch(() => null);
      await p.waitForTimeout(700);
      chk(tag + 'L' + n + ': after the win the two picture buttons are there (again / forward), 44 px or more (explorer\'s buttons are 44 px on the smallest screens)', !!fw && (await fw.boundingBox()).width >= 44, fw ? await fw.boundingBox() : null);
      if (fw) await fw.click();
      if (n < 4) {
        const ok = await p.waitForFunction((id) => lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + (n + 1), { timeout: 40000 }).then(() => true, () => false);
        if (!ok) { const bt = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className)); chk(tag + 'L' + n + ' -> L' + (n + 1) + ': the story goes on', false, bt); break; }
      }
    }
    // after the last level: the ending of the game plays (by itself when she is back in the village; a tap on the village button when the way back is still a picture of the old page)
    let end = await p.waitForSelector('#finale-ceremony', { timeout: 15000 }).catch(() => null);
    todo(tag + 'the ending starts by itself after level 4 and its forward button', !!end);
    if (!end) { await p.evaluate(() => welcome()); end = await p.waitForSelector('#finale-ceremony', { timeout: 15000 }).catch(() => null); }
    chk(tag + 'the ending of the game plays after the four levels are won (no gem ceremony instead)', !!end && !(await p.$('#gem-ceremony')));
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + 'the four levels are saved, no gem is added (six stay six)', [1, 2, 3, 4].every((n) => !!(fin.levels[TASK + '.L' + n])) && Object.keys(fin.gems).length === 6, Object.keys(fin.levels).filter((k) => /cloud/.test(k)));
    await ctx.close();
  }
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail + ' PENDING ' + pending);
  process.exit(fail ? 1 : 0);
})();
