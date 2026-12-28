// Browser check: one pour moves one layer; the source stays picked up (KEEP_SOURCE_AFTER_POUR); undo goes back one layer.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-watersort-single.js <port>   (static server on the repo folder running)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); };   // force: the picked place wiggles, so it is never "stable"
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function page(opts) {
    const ctx = await b.newContext(Object.assign({ viewport: { width: 375, height: 667 } }, opts || {}));
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(base);
    return p;
  }
  // a level, and a pair of bottles from its start where the source top run is >= 2 and the target can take >= 2
  async function setup(p) {
    const found = await p.evaluate(() => {
      const W = LE.minigame.watersort, E = W.engine, C = W.catalog;
      for (const l of C.levels()) {
        const lv = C.toLevel(l.id);
        for (let i = 0; i < lv.bottles.length; i++) for (let j = 0; j < lv.bottles.length; j++) {
          if (i === j || !lv.bottles[i].length) continue;
          const run = E.topRun(lv.bottles[i]);
          if (run >= 2 && E.findMove(lv.bottles, lv.capacity, i, j) && lv.capacity - lv.bottles[j].length >= 2) return { id: l.id, from: i, to: j, run, lenFrom: lv.bottles[i].length, lenTo: lv.bottles[j].length };
        }
      }
      return null;
    });
    await enterPlace(p, '[data-games-place]'); await p.click('.gamecard[data-game=watersort]');
    await p.evaluate((id) => { location.hash = '#games/watersort/' + id; }, found.id);
    await p.waitForSelector('.wsbottle');
    return found;
  }
  const st = (p) => p.evaluate(() => { const s = LE.minigame.watersortUI._state(); return { bottles: s.bottles.map((x) => x.length), selected: s.selected, moves: s.moves, hist: s.history.length, carried: s.carried, ev: s.event && s.event.type, amount: s.event && s.event.amount }; });
  const bt = (i) => '.wsbottle[data-index="' + i + '"]';

  const p = await page();
  const f = await setup(p);
  chk('A the level has a run of ' + f.run + ' on top of the source (' + f.id + ')', f.run >= 2, f);
  const s0 = await st(p);
  await p.click(bt(f.from));
  chk('B source picked: aria-pressed true', await p.$eval(bt(f.from), (e) => e.getAttribute('aria-pressed') === 'true'));
  await p.click(bt(f.to));
  const s1 = await st(p);
  chk('C one tap on a target moves exactly ONE layer (source -1, target +1), amount 1, moves 1', s1.bottles[f.from] === s0.bottles[f.from] - 1 && s1.bottles[f.to] === s0.bottles[f.to] + 1 && s1.amount === 1 && s1.moves === 1, [s0, s1]);
  chk('D the source stays picked up after the pour (aria-pressed true, engine selected = source, carried)', s1.selected === f.from && s1.carried === true && await p.$eval(bt(f.from), (e) => e.getAttribute('aria-pressed') === 'true'), s1);
  const live = await p.textContent('#wslive');
  chk('E live sentence says one layer and that the source is still picked: ' + live, live.includes('倒一格') && live.includes('還選著'));
  chk('F step counter shows 1', (await p.textContent('#wsmoves')).includes('1'));
  chk('G only the layer that arrived is marked for the fade (exactly one .ws-new, inside the target bottle)', await p.evaluate((t) => { const n = document.querySelectorAll('.ws-new'); return n.length === 1 && !!n[0].closest('[data-index="' + t + '"]'); }, f.to));
  await p.waitForTimeout(450);
  chk('G2 the mark is gone after the fade', (await p.$$('.ws-new')).length === 0);
  await p.click(bt(f.to));
  const s2 = await st(p);
  chk('H the second tap on the same target moves the second layer, moves 2', s2.bottles[f.from] === s0.bottles[f.from] - 2 && s2.bottles[f.to] === s0.bottles[f.to] + 2 && s2.moves === 2, s2);
  await p.click('#wsundo');
  const s3 = await st(p);
  chk('I undo goes back ONE layer: moves 1, one layer back in the source, nothing picked up', s3.moves === 1 && s3.bottles[f.from] === s0.bottles[f.from] - 1 && s3.selected === null && s3.carried === false, s3);
  await p.click('#wsrestart');
  const s4 = await st(p);
  chk('J restart: start board, nothing picked up', s4.moves === 0 && s4.selected === null && s4.bottles.join() === s0.bottles.join(), s4);

  // switch: carried source, tap another bottle that has water but cannot take the pour -> it becomes the source
  const sw = await p.evaluate(() => {
    const E = LE.minigame.watersort.engine; const s = LE.minigame.watersortUI._state();
    for (let i = 0; i < s.bottles.length; i++) for (let j = 0; j < s.bottles.length; j++) {
      if (i === j) continue; const m = E.findMove(s.bottles, s.capacity, i, j); if (!m) continue;
      const after = E.applyMove(s.bottles, m);
      for (let k = 0; k < after.length; k++) if (k !== i && k !== j && after[k].length && !E.findMove(after, s.capacity, i, k) && after[i].length) return { from: i, to: j, other: k };
    }
    return null;
  });
  if (sw) {
    await p.click(bt(sw.from)); await p.click(bt(sw.to)); await p.click(bt(sw.other));
    const s5 = await st(p);
    chk('K carried source: a tap on another bottle with water that cannot take the pour picks it as the new source (no pour, no step)', s5.selected === sw.other && s5.moves === 1 && s5.carried === false, s5);
    const wrong = await p.evaluate((o) => { const E = LE.minigame.watersort.engine, s = LE.minigame.watersortUI._state(); for (let k = 0; k < s.bottles.length; k++) if (k !== o && s.bottles[k].length && !E.findMove(s.bottles, s.capacity, o, k)) return k; return null; }, sw.other);
    if (wrong !== null) { await p.click(bt(wrong)); const s6 = await st(p); chk('K2 a deliberately picked source: a wrong target is just "invalid", the pick stays', s6.ev === 'invalid-target' && s6.selected === sw.other && s6.moves === 1, s6); }
  } else chk('K (no switch case on this board)', true);

  // switch OFF: the selection is cleared after a pour
  await p.evaluate(() => { LE.minigame.watersort.engine.config.KEEP_SOURCE_AFTER_POUR = false; });
  await p.click('#wsrestart');
  await p.click(bt(f.from)); await p.click(bt(f.to));
  const s7 = await st(p);
  chk('L KEEP_SOURCE_AFTER_POUR = false: after a pour nothing is picked up, one layer moved', s7.selected === null && s7.moves === 1 && s7.bottles[f.from] === s0.bottles[f.from] - 1, s7);
  await p.evaluate(() => { LE.minigame.watersort.engine.config.KEEP_SOURCE_AFTER_POUR = true; });

  // calm motion: reduced motion shows no fade mark
  const q = await page({ reducedMotion: 'reduce' });
  const g = await setup(q);
  await q.click(bt(g.from)); await q.click(bt(g.to));
  chk('M reduced motion: the pour still happens (one layer) and no fade mark is added', (await st(q)).moves === 1 && (await q.$$('.ws-new')).length === 0);

  chk('N no console errors or page errors', errs.length === 0, errs);
  await b.close();
  console.log('pass', pass, 'fail', fail);
  process.exit(fail ? 1 : 0);
})();
