// Opens chapter 6's level `opts.level` (default 1, the stage; 2, the shaker; 3, the song; 4, the wind: the levels before are marked done; opts.song puts a song in the save) in a new page of browser b at w x h: opts { port, tier, seed }. Chapters 1-5 are marked done. Returns { p, ctx }.
// Every sentence the page speaks is kept in window.__said.
module.exports = async function open(b, w, h, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: opts.dsf || 1 });
  const p = await ctx.newPage(); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') p.errs.push(m.text()); });
  await p.addInitScript((o) => { window.__LE_NO_OPENING = true; window.__said = []; if (o.tier) window.__LE_QUESTION = { tier: o.tier, seed: o.seed || 1 }; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend({}), 30); }, getVoices() { return []; }, addEventListener() {} } }); }, opts);
  await p.goto('http://127.0.0.1:' + opts.port + '/index.html'); await p.waitForTimeout(900);
  await p.evaluate((a) => { const passes = a.passes, lv = a.level; LE.stories.mainline().filter((e) => ['ch01','ch02','ch03','ch04','ch05'].includes(e.chapterId)).forEach((e) => [1,2,3,4].forEach((n) => { state.levels[e.taskId + '.L' + n] = { bestStars: 1, coinsEarned: 0 }; })); if (lv >= 2) state.levels['sea.concert.L1'] = { bestStars: 1, coinsEarned: 0 }; if (lv >= 3) state.levels['sea.concert.L2'] = { bestStars: 1, coinsEarned: 0 }; if (lv >= 4) state.levels['sea.concert.L3'] = { bestStars: 1, coinsEarned: 0 }; if (a.song !== undefined) state.song = a.song; if (passes) state.levels['sea.concert.L' + (lv || 1)] = { bestStars: 1, coinsEarned: 0, passes }; welcome(); }, { passes: opts.passes || 0, level: opts.level || 1, song: opts.song });
  await p.waitForTimeout(500);
  if (await p.$('#rolepick')) { for (let k = 0; k < 2; k++) { await p.click('#rolepick .rolecard[data-role=girl]', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(500); } }   // a new child picks a hero first
  await p.click('[data-place=sea]', { force: true }); await p.waitForTimeout(700);
  await p.click('[data-place=sea]', { force: true }).catch(() => {});
  await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
  for (let i = 0; i < 40; i++) {
    if (await p.$(opts.level >= 3 ? '.sng-stage' : opts.level >= 2 ? '.shk-stage' : '.sea-stage')) break;
    const fwd = await p.$('#choices .ib-forward, .ib-forward, #dialog-next, .skip-btn');
    if (fwd) await fwd.click({ force: true }).catch(() => {});
    await p.waitForTimeout(400);
  }
  await p.waitForSelector(opts.level >= 3 ? '.sng-stage' : opts.level >= 2 ? '.shk-stage' : '.sea-stage', { timeout: 5000 });
  await p.waitForTimeout(600);
  return { p, ctx };
};
