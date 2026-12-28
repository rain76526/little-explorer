'use strict';
// Browser check: the chapter ceremony hook of the gems (LE.sceneHooks.onChapterComplete) and the quiet celebrate.
// With LE.sceneHooks.ceremony = true the story's ceremony owns the show: celebrate() only lights the row (no big gem in the
// middle), onTaskComplete holds the gem back (drawn as not found) and onChapterComplete shows the gem going into the tree, then
// lights the row. It writes nothing. Without the flag nothing changes (the old celebrate).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-gems-chapter.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const FRUIT = 'math.count.fruit';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of [[375, 667], [768, 1024]]) {
    const tag = w + 'x' + h;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(base); await p.waitForTimeout(500);
    // the fruit task is won: the gem is already in the saved state (as after the winning commit)
    await p.evaluate((F) => {
      let s = state, n = 0;
      LE.tasks.levelIdsOf(F).forEach((id) => { const L = LE.tasks.getLevel(id); s = LE.rewards.settleLevelWin(s, { instanceId: id + '@t-' + (++n) + '-seed00', levelId: id, taskId: F, area: L.area, params: {} }, 2, new Date().toISOString()).state; });
      state = s; save(); balance();
    }, FRUIT);
    const stored0 = await p.evaluate(() => localStorage.getItem('explorer-v8'));
    chk(tag + ' A seeded: the math gem is held and saved, the ceremony is owed', await p.evaluate(() => LE.gems.owned(state, 'math') && LE.gems.ceremonyPending(state).indexOf('ch01') !== -1));

    // D: without the flag the old celebrate shows the big gem
    await p.evaluate(() => { delete LE.sceneHooks.ceremony; LE.gemsUi.celebrate('math', {}); });
    await p.waitForTimeout(300);
    chk(tag + ' D no ceremony flag: celebrate still shows the big gem in the middle (unchanged)', await p.evaluate(() => !!document.querySelector('.gembig')));
    await p.waitForTimeout(4600);

    // B/C: quiet celebrate
    await p.evaluate(() => { LE.sceneHooks.ceremony = true; });
    const q = await p.evaluate(async () => { const t = performance.now(); const pr = LE.gemsUi.celebrate('math', {}); const big = !!document.querySelector('.gembig'); await pr; return { big, ms: Math.round(performance.now() - t), got: document.querySelector('#gemrow [data-gem=math]').classList.contains('got') }; });
    chk(tag + ' B ceremony flag: celebrate is quiet - no big gem, the row slot is lit, done within 1.5 s', !q.big && q.got && q.ms < 1500, q);

    // C: onTaskComplete holds the gem back when this win finished a chapter
    const held = await p.evaluate(async () => { const r = await LE.sceneHooks.onTaskComplete({ result: { gem: { id: 'math', change: 'new' }, chapterDone: { chapterId: 'ch01', gemId: 'math' } } }); return { big: !!document.querySelector('.gembig'), got: document.querySelector('#gemrow [data-gem=math]').classList.contains('got') }; });
    chk(tag + ' C onTaskComplete (chapter finished, ceremony on): nothing shown here, the gem waits (drawn as not found)', !held.big && !held.got, held);

    // E: the ceremony
    await p.evaluate(() => { window.__c = LE.sceneHooks.onChapterComplete({ chapterId: 'ch01', gemId: 'math' }); window.__done = false; window.__c.then(() => { window.__done = true; }); window.__t0 = performance.now(); });
    await p.waitForTimeout(250);
    const mid = await p.evaluate(() => { const t = document.querySelector('.gemtree'), im = t && t.querySelector('.treeimg, .treedraw'), r = t && t.getBoundingClientRect(); return { has: !!t, stage: im && (im.dataset.stage || 'drawn'), big: !!document.querySelector('.gemtree .gembig'), inView: r && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, held: !document.querySelector('#gemrow [data-gem=math]').classList.contains('got'), n: LE.gems.count(state) }; });
    chk(tag + ' E1 the gem is above the tree, which shows one gem fewer; the row still waits; all inside the screen', mid.has && mid.big && mid.inView && mid.held && (mid.stage === String(mid.n - 1) || mid.stage === 'drawn'), mid);
    if (OUT) await p.screenshot({ path: OUT + '/gems-chapter-' + tag + '-a.png' });
    await p.waitForTimeout(1500);
    const glow = await p.evaluate(() => { const t = document.querySelector('.gemtree'), im = t && t.querySelector('.treeimg'); return { stage: im && im.dataset.stage, glow: t && t.classList.contains('glow'), n: LE.gems.count(state) }; });
    chk(tag + ' E2 the gem has gone into the tree: the picture is the one with the new gem, a short glow', glow.glow && (glow.stage === String(glow.n) || glow.stage === undefined), glow);
    if (OUT) await p.screenshot({ path: OUT + '/gems-chapter-' + tag + '-b.png' });
    await p.waitForFunction(() => window.__done === true, null, { timeout: 6000 });
    const end = await p.evaluate(() => ({ ms: Math.round(performance.now() - window.__t0), tree: !!document.querySelector('.gemtree') || !!document.getElementById('gem-ceremony'), got: document.querySelector('#gemrow [data-gem=math]').classList.contains('got'), stored: localStorage.getItem('explorer-v8') }));
    chk(tag + ' E3 afterwards the ceremony is gone, the row is lit, it took under 5 s', !end.tree && end.got && end.ms < 5000, { tree: end.tree, got: end.got, ms: end.ms });
    chk(tag + ' E4 nothing was written (the saved text is byte-equal), the ceremony flag is still empty', end.stored === stored0 && (await p.evaluate(() => LE.gems.ceremonyPending(state).indexOf('ch01') !== -1)));

    // F: twice at once = one show; unknown gem = nothing
    const two = await p.evaluate(async () => { const a = LE.sceneHooks.onChapterComplete({ gemId: 'math' }), c = LE.sceneHooks.onChapterComplete({ gemId: 'math' }); const n = document.querySelectorAll('.gemtree').length; await Promise.all([a, c]); const z = await LE.sceneHooks.onChapterComplete({ gemId: 'nope' }); return { n, same: a === c, z: z === undefined, after: document.querySelectorAll('.gemtree').length }; });
    chk(tag + ' F asking twice shows one tree; an unknown gem does nothing; no leftovers', two.n === 1 && two.same && two.z && two.after === 0, two);

    // G: given container and the narrated flag
    const own = await p.evaluate(async () => { const c = document.createElement('div'); c.id = 'mybox'; document.body.append(c); const pr = LE.sceneHooks.onChapterComplete({ gemId: 'math', container: c, narrated: true }); const inside = !!c.querySelector('.gemtree'); await pr; return { inside, gone: !c.querySelector('.gemtree'), kept: !!document.getElementById('mybox') }; });
    chk(tag + ' G the show goes into the box it is given and leaves the box in place', own.inside && own.gone && own.kept, own);
    await ctx.close();
  }
  // reduced motion: no flight, still ends
  {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(base); await p.waitForTimeout(500);
    await p.evaluate((F) => { let s = state, n = 0; LE.tasks.levelIdsOf(F).forEach((id) => { const L = LE.tasks.getLevel(id); s = LE.rewards.settleLevelWin(s, { instanceId: id + '@t-' + (++n) + '-seed00', levelId: id, taskId: F, area: L.area, params: {} }, 2, new Date().toISOString()).state; }); state = s; save(); balance(); LE.sceneHooks.ceremony = true; }, FRUIT);
    const t = await p.evaluate(async () => { const t0 = performance.now(); await LE.sceneHooks.onChapterComplete({ gemId: 'math' }); return { ms: Math.round(performance.now() - t0), got: document.querySelector('#gemrow [data-gem=math]').classList.contains('got') }; });
    chk('H reduced motion: no flight, the show still ends (< 3 s) and the row is lit', t.ms < 3000 && t.got, t);
    await ctx.close();
  }
  chk('Z no page errors', errs.length === 0, errs);
  await b.close(); console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
