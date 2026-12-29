// Browser check: the mini-game house is a scene too: Butter the bulldog (left), a box that says what he says, the zone, the
// level list and the water-sort board in the middle. The board gets what is left of the middle; it fits one screen on a phone.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-scene-games.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SAVE = JSON.stringify({ schemaVersion: 8, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, coins: 12, stars: 5, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: 'girl', outfits: [], worn: null }, migration: null });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, query) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript((s) => {
      window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      if (!sessionStorage.getItem('s')) { sessionStorage.setItem('s', '1'); localStorage.setItem('explorer-v8', s); }
    }, SAVE);
    await p.goto(base + (query || ''), { waitUntil: 'load' }); await p.waitForTimeout(500);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const box = (p) => p.evaluate(() => document.querySelector('.dlg-text') && document.querySelector('.dlg-text').textContent);
  const overflow = (p) => p.evaluate(() => { const s = document.getElementById('scene-stage'); return s ? s.scrollHeight - s.clientHeight : null; });
  // opens a level whatever is locked (the same way the old board test does)
  const OPEN = (id) => { LE.minigame.zone.show({ view: 'zone' }, 'none'); LE.minigame.zone.show({ view: 'game', game: 'watersort' }, 'none'); LE.minigame.watersortUI.open(id, { back() { LE.minigame.zone.show({ view: 'game', game: 'watersort' }, 'push'); }, clear, progress: LE.minigame.zone.progress() }); };
  const goZone = async (p) => { await p.evaluate(() => document.querySelector('[data-games-place]').click()); await p.waitForTimeout(1800); };

  // ---- G. zone, list, board in the scene
  {
    const p = await open(375, 667);
    await goZone(p);
    chk('G1 the house opens as a scene: Butter on the left, his name, the box, the way back to the map is the top bar', await p.evaluate(() => { const s = document.getElementById('scene'); return !!s && s.classList.contains('scene-games') && s.classList.contains('npc-left') && s.querySelector('.dlg-name').textContent === '奶油' && !!document.querySelector('#scene-top .ib-map') && !document.getElementById('gamesback'); }));
    chk('G2 he greets, asks which game (the sentence the page had), and (first scene of the visit) says the three buttons', (await said(p)).slice(-3).join('|') === '哇，你來啦！這裡是小遊戲屋，我是奶油喔！|選一個小遊戲！|綠圓箭頭，整段重聽。藍雙箭頭，跳過這段。橘小箭頭，上一句。', await said(p));
    chk('G3 he holds out the thing (offer picture) while he asks; the two game cards are in the middle, side by side, no coming-soon place', await p.evaluate(() => { const n = document.querySelector('.scene-npc'); return n.dataset.art.includes('butter') && (() => { const c = [...document.querySelectorAll('#scene-stage .gamecard')].map((x) => x.getBoundingClientRect()); return c.length === 2 && Math.abs(c[0].top - c[1].top) < 2 && c[1].left >= c[0].right && document.querySelectorAll('#scene-stage .gamecard[data-status="coming-soon"]').length === 0; })(); }), await p.evaluate(() => document.querySelector('.scene-npc').dataset.art + '/' + document.querySelector('.scene-npc').dataset.pose));
    chk('G4 the zone fits one screen', (await overflow(p)) <= 0, await overflow(p));
    await p.click('.gamecard[data-game=watersort]'); await p.waitForTimeout(1500);
    chk('G5 the level list: still the scene; he asks to pick a level; the box shows it; four difficulty buttons in one row; fits one screen', await p.evaluate(() => { const t = [...document.querySelectorAll('.tierbtn')].map((e) => e.getBoundingClientRect().top); return !!document.getElementById('scene') && document.querySelectorAll('.tierbtn').length === 4 && Math.max(...t) - Math.min(...t) < 4; }) && (await box(p)) === '選一關開始玩。' && (await overflow(p)) <= 0, { t: await box(p), o: await overflow(p) });
    await p.click('.levelcard.open'); await p.waitForTimeout(1500);
    chk('G6 a level: the board is in the middle of the scene, the buttons (levels, undo, again, moves) under it, the goal is said through the box', await p.evaluate(() => !!document.querySelector('#scene-stage #wsboard') && !!document.querySelector('#scene-stage #wsundo') && !!document.querySelector('#scene-stage #wsmoves')) && (await box(p)) === '把相同的水倒在一起。', await box(p));
    // the way back: levels button, then the top bar to the map
    await p.click('#wsback'); await p.waitForTimeout(500);
    chk('G7 "關卡" goes back to the level list, still in the scene', await p.evaluate(() => !!document.getElementById('scene') && !!document.querySelector('.levelgrid')));
    await p.click('#scene-top .iconbtn'); await p.waitForTimeout(500);
    chk('G8 the top bar button leaves to the map: no scene, the games state is off', await p.evaluate(() => !document.getElementById('scene') && !document.body.classList.contains('in-games') && !document.body.classList.contains('ws-play') && !location.hash.startsWith('#games')));
    await p.context().close();
  }
  // ---- H. every difficulty, first and last level, on five window sizes: one screen, bottles >= 48 px, none over another
  for (const [w, h] of [[320, 568], [375, 667], [390, 844], [768, 1024], [1024, 768]]) {
    const p = await open(w, h);
    const ids = await p.evaluate(() => { const C = LE.minigame.watersort.catalog; const out = []; ['beginner', 'easy', 'normal', 'challenge'].forEach((t) => { const l = C.levels(t); if (l.length) { out.push(l[0].id); out.push(l[l.length - 1].id); } }); return out; });
    const bad = [];
    for (const id of ids) {
      await p.evaluate(OPEN, id); await p.waitForTimeout(500);
      const r = await p.evaluate(() => {
        if (!document.getElementById('wsboard')) return { none: true };
        const s = document.getElementById('scene-stage'), bs = [...document.querySelectorAll('.wsbottle')].map((e) => e.getBoundingClientRect());
        let overlap = 0; for (let a = 0; a < bs.length; a++) for (let c = a + 1; c < bs.length; c++) if (bs[a].left < bs[c].right - 0.5 && bs[a].right > bs[c].left + 0.5 && bs[a].top < bs[c].bottom - 0.5 && bs[a].bottom > bs[c].top + 0.5) overlap++;
        return { layer: +document.getElementById('wsboard').dataset.layer, over: s.scrollHeight - s.clientHeight, n: bs.length, minW: Math.round(Math.min(...bs.map((x) => x.width))), minH: Math.round(Math.min(...bs.map((x) => x.height))), overlap, sw: document.documentElement.scrollWidth - innerWidth, inScene: !!document.getElementById('scene') };
      });
      // (16 bottles on a 320 wide screen cannot have layers of 18 px in four rows: the old rule gives six rows there and the page scrolls, as it always did)
      // fits one screen, unless that would need layers under the design minimum (18 px): then it is at the minimum and the middle scrolls
      if (r.none || !r.inScene || r.layer < 18 || (r.over > 0 && r.layer > 19 && !(w < 340 && r.n >= 16)) || r.minW < 48 || r.minH < 48 || r.overlap || r.sw > 0) bad.push(id + ' ' + JSON.stringify(r));
    }
    chk('H ' + w + 'x' + h + ': the board of the first and last level of every difficulty fits one screen in the scene, or sits at the minimum layer (18 px) and scrolls (bottles >= 48 px, no overlap, no sideways scroll)', bad.length === 0, bad);
    await p.context().close();
  }
  // ---- W. win and dead end: Butter's pose and the panel
  {
    const p = await open(375, 667);
    const lvl = await p.evaluate(() => { const C = LE.minigame.watersort.catalog; return C.levels('beginner')[0].id; });
    await p.evaluate(OPEN, lvl); await p.waitForTimeout(800);
    const moves = await p.evaluate((i) => { const W = LE.minigame.watersort, lv = W.catalog.toLevel(i), r = W.solver.astar(lv.bottles, lv.capacity, {}); return W.solver.traceOnBoard(lv.bottles, lv.capacity, r.keys, W.engine).map((m) => [m.from, m.to]); }, lvl);
    // the source stays picked up after a pour: tap it only when it is not the picked one (put another down first)
    for (const [a, c] of moves) {
      const sel = await p.evaluate(() => LE.minigame.watersortUI._state().selected);
      if (sel !== a) { if (sel !== null) await p.click('.wsbottle[data-index="' + sel + '"]'); await p.click('.wsbottle[data-index="' + a + '"]'); }
      await p.click('.wsbottle[data-index="' + c + '"]'); await p.waitForTimeout(60);
    }
    await p.waitForTimeout(600);
    chk('W1 solved: the done panel shows, he is happy (pose and picture)', await p.evaluate(() => !!document.querySelector('.wsdone') && document.querySelector('.scene-npc').dataset.pose === 'happy'), await p.evaluate(() => document.querySelector('.scene-npc').dataset.pose));
    chk('W2 the two end pictures (again left, on right) are reachable in the scene without scrolling (48 px or more)', await p.evaluate(() => { const pressable = (id, min) => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= min && r.width >= min && r.top >= 0 && r.bottom <= innerHeight && !!t && e.contains(t); }; const a = document.getElementById('wsagain'), n = document.getElementById('wsnext'); return pressable('wsagain', 48) && pressable('wsnext', 48) && a.getBoundingClientRect().left < n.getBoundingClientRect().left; }));
    await p.click('#wsagain'); await p.waitForTimeout(500);
    chk('W3 play again: the panel goes, he is back to talking', await p.evaluate(() => !document.querySelector('.wsdone') && document.querySelector('.scene-npc').dataset.pose === 'talk'));
    await p.context().close();
  }
  // ---- O. the old pages still work with ?scene=off
  {
    const p = await open(375, 667, '?scene=off');
    await goZone(p);
    chk('O1 with ?scene=off the zone is the old page (no scene, the way back button is in the page)', await p.evaluate(() => !document.getElementById('scene') && !!document.getElementById('gamesback')));
    await p.context().close();
  }
  chk('no page errors', errs.length === 0, errs);
  console.log('\nPASS ' + pass + '  FAIL ' + fail);
  await b.close(); process.exit(fail ? 1 : 0);
})();
