'use strict';
// Browser check: the six wisdom gems. HUD row (6 slots, grey -> colour), the gem appears when the 4th level of a task is won
// and flies into its slot (never waits more than 4 s; reduced motion: no flight), no second gem on a replay, the creative gem
// when the room has its five pieces, the tree page (locked / ready / finale / restored, once), scene hook, picture fallback.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-gems.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?story=off';   // these checks are about the gem shown at the win (the old path); the ceremony has check-ceremony
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(reduce) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(base); await p.waitForTimeout(400);
    return p;
  }
  // give the page a save in which a task is won except its last level (all with the real settle rules)
  const seed = (p, tasks, last) => p.evaluate(({ tasks, last }) => {
    let s = state, n = 0;
    tasks.forEach((t) => LE.tasks.levelIdsOf(t).forEach((id, i, a) => {
      if (last && t === tasks[tasks.length - 1] && i === a.length - 1) return;
      const L = LE.tasks.getLevel(id);
      s = LE.rewards.settleLevelWin(s, { instanceId: id + '@t-' + (++n) + '-seed00', levelId: id, taskId: t, area: L.area, params: {} }, 2, new Date().toISOString()).state;
    }));
    state = s; save(); balance();
  }, { tasks, last });
  const slots = (p) => p.evaluate(() => [...document.querySelectorAll('#gemrow .gem')].map((g) => [g.dataset.gem, g.classList.contains('got')]));
  const FRUIT = 'math.count.fruit';

  // A: the row
  let p = await open(false);
  let r = await slots(p);
  chk('A1 six slots in the tree order, none owned on a new save', r.length === 6 && r.map((x) => x[0]).join() === 'math,cognition,language,social,nature,creative' && r.every((x) => !x[1]), r);
  chk('A2 every slot is drawn', await p.evaluate(() => [...document.querySelectorAll('#gemrow .gem')].every((g) => g.querySelector('svg,img'))));
  chk('A2b the real gem pictures load (grey ones while not owned)', await p.evaluate(() => [...document.querySelectorAll('#gemrow .gem img.art')].length === 6 && [...document.querySelectorAll('#gemrow .gem img.art')].every((i) => i.complete && i.naturalWidth === 192 && /-empty/.test(i.dataset.art))));
  chk('A3 row is a focusable button with a label', await p.evaluate(() => { const g = document.getElementById('gemrow'); return g.getAttribute('role') === 'button' && g.tabIndex === 0 && /智慧寶石/.test(g.getAttribute('aria-label')); }));

  // B: earning math (moving flight)
  await seed(p, [FRUIT], true);
  r = await slots(p);
  chk('B1 three levels won: no gem yet', r.every((x) => !x[1]), r);
  const cel = await p.evaluate(async () => {
    const t0 = performance.now();
    const res = await LE.sceneHooks.onTaskComplete({ taskId: 'x', area: 'math', npcId: null, container: null, result: { gem: { id: 'math', change: 'new' } }, narrated: false });
    return { ms: Math.round(performance.now() - t0), left: !!document.querySelector('.gembig'), res: res === undefined };
  });
  chk('B2 the hook resolves after the flight, within the 4 s safety, nothing left on screen', cel.ms < 4100 && cel.ms > 500 && !cel.left && cel.res, cel);
  chk('B3 hook with no gem resolves at once', await p.evaluate(async () => { const t = performance.now(); await LE.sceneHooks.onTaskComplete({ result: { gem: null } }); await LE.sceneHooks.onTaskComplete({}); return performance.now() - t < 50; }));
  await p.context().close();

  // C: real win of the last level through the page
  p = await open(true);
  await seed(p, [FRUIT], true);
  const before = await slots(p);
  const viaStore = await p.evaluate(() => {
    const L = LE.tasks.getLevel('math.count.fruit.L4');
    const r = store.commitWin(state, { instanceId: L.id + '@t-9-seed99', levelId: L.id, taskId: L.taskId, area: L.area, params: {} }, 0, new Date().toISOString());
    state = r.state; balance(); LE.gemsUi.afterWin(r);
    return { gem: r.gem, saved: r.saved, stars: r.state.levels[L.id].bestStars };
  });
  chk('C1 last level: result carries the math gem, saved', viaStore.gem && viaStore.gem.id === 'math' && viaStore.saved === 'saved', viaStore);
  await p.waitForTimeout(1700);
  r = await slots(p);
  chk('C2 under reduced motion the math slot is coloured, others grey', r.find((x) => x[0] === 'math')[1] === true && r.filter((x) => x[1]).length === 1 && before.every((x) => !x[1]), r);
  chk('C3 the gem picture is gone from the middle again', await p.evaluate(() => !document.querySelector('.gembig')));
  await p.reload(); await p.waitForTimeout(400);
  r = await slots(p);
  chk('C4 after a reload the gem is still there (it was saved)', r.find((x) => x[0] === 'math')[1] === true, r);
  const again = await p.evaluate(() => {
    const L = LE.tasks.getLevel('math.count.fruit.L4');
    const x = store.commitWin(state, { instanceId: L.id + '@t-10-seed98', levelId: L.id, taskId: L.taskId, area: L.area, params: {} }, 0, new Date().toISOString());
    state = x.state; return { gem: x.gem, n: Object.keys(state.gems).length };
  });
  chk('C5 a replay gives no gem again', again.gem === null && again.n === 1, again);
  await p.context().close();

  // D: the tree
  p = await open(true);
  // D0 (F): the real home screen: placing the fifth floor piece gives NO gem since v9 (the purple gem is the sea chapter's); nothing is saved, nothing shows in the row
  const h = await p.evaluate(() => {
    const cat = LE.home.CATALOG, pick = (sl) => cat.find((c) => c.slot === sl).id, sl = LE.gems.FLOOR_SLOTS;
    const pl = {}; sl.slice(0, 4).forEach((x) => { pl[x] = pick(x); });
    state = Object.assign({}, state, { furniture: sl.map(pick), placements: pl }); save(); balance();
    showHome(); return { last: pick(sl[4]), n: LE.gems.count(state) };
  });
  await p.waitForTimeout(300);
  await p.evaluate((id) => homeTap(id), h.last); await p.waitForTimeout(1700);
  const hs = await p.evaluate(() => ({ owned: LE.gems.owned(state, 'creative'), stored: !!JSON.parse(localStorage.getItem('explorer-v9')).gems.creative, row: !!document.querySelector('#gemrow [data-gem=creative].got') }));
  chk('D0 placing the fifth floor piece on the real home screen gives no gem: not owned, not saved, not in the row', h.n === 0 && !hs.owned && !hs.stored && !hs.row, hs);
  await p.evaluate(() => { state = Object.assign({}, state, { gems: {} }); });
  await p.evaluate(() => welcome()); await p.waitForTimeout(300);   // the home is a scene now: the child goes back to the village, where the row of gems is
  await p.click('#gemrow');
  await p.waitForTimeout(300);
  let t = await p.evaluate(() => ({ title: document.getElementById('title').textContent, box: !!document.getElementById('treebox'), go: !!document.getElementById('treego'), gems: document.querySelectorAll('.treegem').length, map: [...document.querySelectorAll('#choices button')].length }));
  chk('D1 tap on the row opens the tree page: tree, six gems, no start button, a way back', t.title === '智慧之樹' && t.box && !t.go && t.gems === 6 && t.map >= 1, t);
  chk('D2 the voice lines of the page exist', await p.evaluate(() => ['ui.tree.title', 'ui.tree.locked', 'ui.tree.ready', 'ui.tree.done', 'ui.gems.none'].every((i) => LE.voiceLines.has(i))));
  await p.evaluate(() => welcome()); await p.waitForTimeout(200);
  await p.focus('#gemrow'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  chk('D3 the keyboard opens it too', await p.evaluate(() => !!document.getElementById('treebox')));
  await p.evaluate(() => welcome());
  const all = Object.keys({ 'math.count.fruit': 1, 'logic.pattern.abab': 1, 'story.sequence.wash-hands': 1, 'story.social.help-friend': 1, 'story.cause-effect.grow-plant': 1 });
  await seed(p, all, false);
  const six = await p.evaluate(() => { const f = LE.home.CATALOG; let s = state; LE.gems.FLOOR_SLOTS.forEach((sl) => { const c = f.find((x) => x.slot === sl); s = Object.assign({}, s, { furniture: s.furniture.includes(c.id) ? s.furniture : s.furniture.concat([c.id]), placements: Object.assign({}, s.placements, { [sl]: c.id }) }); }); const g = { state: Object.assign({}, s, { gems: Object.assign({}, s.gems, { creative: { date: new Date().toISOString(), source: 'home' } }) }), gem: { id: 'creative' } }; state = g.state; const sv = store.save(state); balance(); return { got: g.gem, n: LE.gems.count(state), sv }; });   // the creative gem as an old save holds it (source home)
  chk('D4 five tasks + a creative gem held with the old source (home): six gems', six.n === 6 && six.sv === 'saved' && six.got && six.got.id === 'creative', six);
  await p.click('#gemrow'); await p.waitForTimeout(300);
  // The finale is in the game: the tree is not lit by a button here. With six gems the page always has a next step: the cloud house when the six chapters are done,
  // else the place that is next in the story (the cloud house is not on the map yet); and the way back to the village.
  t = await p.evaluate(() => ({ go: !!document.getElementById('treego'), ready: LE.storyFlow.finaleReady(state), cur: LE.storyFlow.currentMainline(state), text: document.getElementById('visual').parentElement.innerText + document.getElementById('choices').innerText, back: [...document.querySelectorAll('#choices button')].length }));
  const nextOk = t.ready ? /雲屋/.test(t.text) : (t.cur.mode === 'story' ? new RegExp('去' + ((await p.evaluate((id) => LE.stories.mainlineEntry(id).placeName, t.cur.chapterId)).replace(/^水果店$/, '水果商店').replace(/^森林$/, '智慧森林'))).test(t.text) : true);
  chk('D5 with six gems and the finale in the game: no glowing button, the page names where to go next (cloud house, or the place that is next), and has the way back', !t.go && nextOk && !/雲屋/.test(t.ready ? '' : t.text) && t.back >= 1, t);
  chk('D5b the tree is the real picture (stage 6 with six gems), whole inside the screen, not cropped', await p.evaluate(() => { const i = document.querySelector('#treebox .treepic img'); const r = i && i.getBoundingClientRect(); return !!i && i.complete && i.naturalWidth === 768 && i.dataset.stage === '6' && r.left >= 0 && r.right <= innerWidth; }));
  // the ending (finale-ui) is what lights the tree; here the same call it makes, then the page shows the restored tree
  await p.evaluate(() => { const r = LE.gems.restoreTree(state, new Date().toISOString()); if (r.ok) { state = r.state; save(); } LE.gemsUi.showTree(false); });
  await p.waitForTimeout(500);
  const fin = await p.evaluate(() => ({ restored: LE.gems.restored(state), on: state.tree.restoredOn, stored: JSON.parse(localStorage.getItem('explorer-v9')).tree.restoredOn }));
  chk('D6 the tree is restored once and saved', fin.restored && fin.on && fin.stored === fin.on, fin);
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => ({ go: !!document.getElementById('treego'), cls: document.getElementById('treebox') && document.getElementById('treebox').className }));
  chk('D6b the restored picture is shown after the finale', await p.evaluate(() => { const i = document.querySelector('#treebox .treepic img'); return !!i && i.dataset.stage === 'restored' && i.complete && i.naturalWidth === 768; }));
  chk('D7 afterwards the page shows the restored tree and no button (not twice)', !after.go && /restored/.test(after.cls || ''), after);
  // removing furniture does not take the creative gem back
  const keep = await p.evaluate(() => { const s = Object.assign({}, state, { placements: {} }); const g = LE.gems.afterHome(s, 'x'); return LE.gems.owned(g.state, 'creative'); });
  chk('D8 the creative gem stays when the pieces are taken away', keep === true);
  await p.context().close();

  // E: pictures blocked / present: fallback drawn
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 } });
  p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/icon.gem-*.webp', (r) => r.abort());
  await p.goto(base); await p.waitForTimeout(400);
  chk('E1 gem pictures blocked or missing: the drawn gems stay (no broken image)', await p.evaluate(() => [...document.querySelectorAll('#gemrow .gem')].every((g) => g.querySelector('svg') && !g.querySelector('img'))));
  await ctx.close();

  // G: the header: the gem row adds no height at 320 / 375 / 1024 and does not overlap the title or leave the screen
  for (const w of [320, 375, 1024]) {
    const ctx2 = await b.newContext({ viewport: { width: w, height: 667 } }); const q = await ctx2.newPage(); await q.goto(base); await q.waitForTimeout(400);
    const m = await q.evaluate(() => { const g = document.getElementById('gemrow'), h = document.querySelector('header'), t = h.querySelector('strong'); const a = h.getBoundingClientRect().height; g.style.display = 'none'; const z = h.getBoundingClientRect().height; g.style.display = ''; const r = g.getBoundingClientRect(); return { a, z, rw: r.width, rh: r.height, left: r.left, right: r.right, titleR: t.getBoundingClientRect().right, w: innerWidth, sw: document.documentElement.scrollWidth }; });
    chk('G ' + w + ' px: the gem row adds no height to the header, sits right of the title, inside the screen, is at least 48 x 48 to touch', Math.abs(m.a - m.z) < 1 && m.left >= m.titleR && m.right <= m.w && m.sw <= m.w && m.rh >= 48 && m.rw >= 48, m);
    await ctx2.close();
  }

  chk('F no page errors', errs.length === 0, errs);
  await b.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
