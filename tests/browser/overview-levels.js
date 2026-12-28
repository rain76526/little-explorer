// Not a pass/fail check: one screenshot of each of the 20 levels (chapters 1-5, four levels each) at a given window size, laid out in one picture.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/overview-levels.js <port> <width> <height> <out.png>
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const seed = require('../helpers/seed-all.js');
const [port, W, H, OUT] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  const open = async () => {   // a page of its own for each level (as a child comes to it)
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); });
    await seed.install(p);
    await p.goto('http://127.0.0.1:' + port + '/index.html'); await p.waitForTimeout(900);
    return p;
  };
  const p0 = await open();
  const chapters = await p0.evaluate(() => ['ch01', 'ch02', 'ch03', 'ch04', 'ch05'].map((c) => LE.stories.chapter(c).levelIds));
  const shots = [];
  for (const ids of chapters) for (const id of ids) {
    const p = await open();
    await p.evaluate((ids2) => { ids2.forEach((k) => { state.levels[k] = state.levels[k] || { bestStars: 3, coinsEarned: 1 }; }); }, chapters.flat());   // every level open, as for a child who has cleared them
    await p.evaluate((l) => { const s = LE.stories.storyOfLevel(l); const c = LE.stories.chapter(s.chapterId); LE.scene.ensure(s.sceneArea || c.area, null); LE.storyUi.tell(s.id); }, id);
    for (let i = 0; i < 40 && !(await p.evaluate((l) => typeof lvl !== 'undefined' && !!lvl && lvl.levelId === l && !!document.querySelector('#choices [data-item]'), id)); i++) await p.waitForTimeout(250);
    await p.waitForFunction(() => getComputedStyle(document.getElementById('visual')).display !== 'none', null, { timeout: 15000 }).catch(() => {});   // the board waits for its pictures
    await p.waitForTimeout(1500);
    shots.push((await p.screenshot()).toString('base64')); await p.close();
  }
  const cols = W > H ? 4 : 7, cw = Math.round(Math.min(W, 460) * (W > H ? 0.5 : 1));
  const pg = await ctx.newPage();
  await pg.setViewportSize({ width: cols * (cw + 6), height: 400 });
  await pg.setContent('<body style="margin:0;background:#fff;display:flex;flex-wrap:wrap;gap:6px">' + shots.map((s) => '<img style="width:' + cw + 'px" src="data:image/png;base64,' + s + '">').join('') + '</body>');
  await pg.waitForTimeout(800);
  await pg.screenshot({ path: OUT, fullPage: true });
  await b.close();
  console.log('wrote ' + OUT + ' (' + shots.length + ' levels)');
})();
