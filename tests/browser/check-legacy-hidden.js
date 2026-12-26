'use strict';
// Browser check: once chapter 4 is released the old social story is no longer listed in the story house; the save (its levels, stars, coins, the
// certificate, the gem source) is read back exactly as it was; the other old stories are still listed; the old page (?story=off) lists it as before.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-legacy-hidden.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const SAVE12 = require('../helpers/seed-all.js').before('ch04');   // every released chapter before the garden is done (the shared save)
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const S = 'story.social.help-friend', D = '2026-12-20T00:00:00.000Z';
const seed = JSON.parse(SAVE12);
[1, 2, 3, 4].forEach((n) => { seed.levels[S + '.L' + n] = { bestStars: 3, coinsEarned: n }; });
seed.certificates.push({ taskId: S, date: D });
seed.gems.social = { date: D, source: 'task:' + S };
const SAVE = JSON.stringify(seed);
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  async function open(query) {
    const p = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, SAVE);
    await p.goto(base + (query || '')); await p.waitForTimeout(900);
    return p;
  }
  const list = (p) => p.evaluate(() => { showArea('story'); return [...document.querySelectorAll('[data-task]')].map((e) => e.dataset.task); });
  const saved = (p) => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('explorer-v8')); const o = {}; Object.keys(v.levels).filter((k) => k.indexOf('story.social') === 0).forEach((k) => { o[k] = v.levels[k]; }); return { lv: o, cert: v.certificates.filter((c) => c.taskId === 'story.social.help-friend').length, gem: v.gems.social }; });
  const p = await open('');
  const before = await saved(p);
  const ids = await list(p);
  chk('the story house no longer lists the old social story (chapter 4 is released)', !ids.includes(S) && ids.length > 0, ids);
  chk('the other old stories are still listed (the washing-hands story, the plant story)', ids.includes('story.sequence.wash-hands') && ids.includes('story.cause-effect.grow-plant'), ids);
  const after = await saved(p);
  chk('the save is read back as it was: four levels with stars and coins, the certificate, the gem and its source', JSON.stringify(before) === JSON.stringify(after) && Object.keys(after.lv).length === 4 && after.cert === 1 && after.gem && after.gem.source === 'task:' + S && after.lv[S + '.L4'].bestStars === 3 && after.lv[S + '.L3'].coinsEarned === 3, after);
  const mem = await p.evaluate(() => JSON.stringify([Object.keys(state.levels).filter((k) => k.includes('social')).length, Object.keys(state.gems)]));
  chk('the progress itself is untouched in memory too (state)', await p.evaluate((t) => ['1', '2', '3', '4'].every((n) => state.levels[t + '.L' + n] && state.levels[t + '.L' + n].bestStars > 0) && state.gems.social.source === 'task:' + t, S), mem);
  chk('the old level can still be played by its id (an old link or a test)', await p.evaluate((t) => { play(t + '.L1'); return typeof lvl !== 'undefined' && lvl.levelId === t + '.L1'; }, S));
  const q = await open('?story=off');
  const old = await list(q);
  chk('the old page (?story=off) lists it as before', old.includes(S), old);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
