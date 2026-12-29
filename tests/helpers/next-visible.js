'use strict';
// Browser check: after a win the way on can really be pressed. For every case the buttons' real positions are looked at (no scrolling, no
// auto-scrolling click): the point at the middle and four points near the corners of the button must be inside the window and must hit the button
// itself (document.elementFromPoint, so a box or a name plate laid over it counts as covering), and the press is made with the mouse at those
// coordinates. A button must be at least 64 px (48 px on a short window); the "again" picture at least 48 px.
//  - colour water sort: the first and the last level of the four difficulties, first win and after "again" (a second win)
//  - the main story: every level of chapters 1-5, first end and after "again"
//  - six window sizes, including 390x664 (a phone's browser with its address bar)
// The shared part of check-next-visible-water.js and check-next-visible-ch01..ch05.js (each runs in a few minutes: its own browser for every window size).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-next-visible-water.js <port> [WxH]   (or ...-ch03.js <port> [WxH])
require('./answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('./static-question.js')(chromium);
const seed = require('./seed-all.js');
const stories = require('../../src/content/stories.js');
require('../../src/content/story-finale.js');   // (the finale's chapter is registered too)
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const only = process.env.NV_PART || '', CHAPTERS = (process.env.NV_CHAPTERS || 'ch01,ch02,ch03,ch04,ch05').split(',');
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SAVE = (() => {
  const v = JSON.parse(seed.SAVE), D = '2026-12-20T00:00:00.000Z'; [1, 2, 3, 4].forEach((n) => { v.levels['math.count.fruit.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  // the finale is open for a child who has finished chapters 1 to 6 (six gems; chapter 6 is my home's four levels)
  [1, 2, 3, 4].forEach((n) => { v.levels['home.make-together.L' + n] = { bestStars: 3, coinsEarned: 1 }; });
  require('../../src/domain/tasks.js').levelIdsOf('story.cause-effect.grow-plant').forEach((id) => { v.levels[id] = { bestStars: 3, coinsEarned: 1 }; }); v.certificates.push({ taskId: 'story.cause-effect.grow-plant', date: D });
  v.gems.math = v.gems.math || { date: D, source: 'task:math.count.fruit' }; v.gems.creative = { date: D, source: 'home' };
  v.story.chapters.ch01 = { ceremonyDone: D, mainlineCeremonyDone: D }; v.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: D };
  return JSON.stringify(v);
})();

// where a button is and whether a finger there would reach it
async function probe(p, sel) {
  return p.evaluate((s) => {
    const e = document.querySelector(s); if (!e) return null;
    const q = e.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const pts = [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]].map(([fx, fy]) => [q.left + q.width * fx, q.top + q.height * fy]);
    const hits = pts.map(([x, y]) => { if (x < 0 || y < 0 || x > W || y > H) return false; const t = document.elementFromPoint(x, y); return !!t && e.contains(t); });
    return { w: Math.round(q.width), h: Math.round(q.height), cx: q.left + q.width / 2, cy: q.top + q.height / 2, hits: hits, inside: q.left >= 0 && q.top >= 0 && q.right <= W && q.bottom <= H };
  }, sel);
}
function judge(T, r, min) {
  chk(T + ': the button exists', !!r);
  if (!r) return false;
  chk(T + ': inside the window and every probe point reaches it (' + r.hits.join(',') + ')', r.inside && r.hits.every(Boolean), r);
  chk(T + ': at least ' + min + ' px (' + r.w + 'x' + r.h + ')', r.w >= min && r.h >= min, r);
  return r.inside && r.hits.every(Boolean);
}
const minFwd = (h) => (h <= 400 ? 48 : 64);

// the way the two pictures are laid out: again at the left, on at the right; each picture centred in its button and filling at least 70 % of it; no demo hand
// floating on the screen; and the child's work (`workSel`: the things that hold it) with every middle point seen (not under the panel, inside the window)
async function layout(p, T, fSel, aSel, workSel) {
  const r = await p.evaluate(([fs, as, ws]) => {
    document.getAnimations().forEach((x) => x.cancel());   // (the hop of the big one moves it up and down: look at it standing)
    const box = (e) => e.getBoundingClientRect(), f = document.querySelector(fs), a = document.querySelector(as);
    if (!f || !a) return null;
    const inner = (btn) => { const im = btn.querySelector('.ib img.art, .ib svg') || btn.querySelector('.ib'); const q = box(im), b = box(btn); return { fill: Math.min(q.width / b.width, q.height / b.height), dx: Math.abs((q.left + q.width / 2) - (b.left + b.width / 2)), dy: Math.abs((q.top + q.height / 2) - (b.top + b.height / 2)) }; };
    const hand = [...document.querySelectorAll('.hint-hand')].filter((e) => { const q = box(e); return q.width > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05; }).length;
    // (chapter 6: the finished door or room is drawn over its cards by the page itself: there, what counts is that nothing but the picture is over them)
    const work = [...document.querySelectorAll(ws)].filter((e) => { const q = box(e); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== 'none'; }).map((e) => { const q = box(e), x = q.left + q.width / 2, y = q.top + q.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; const t = document.elementFromPoint(x, y); const okk = !!t && (e.contains(t) || t.contains(e) && !t.closest('.storyend, .wsend') || (ws.indexOf('NV-OWN-PICTURE') !== -1 && !!t.closest('#visual'))); if (!okk && window.__nvdbg) console.log('NVMISS', e.tagName, e.className && e.className.baseVal === undefined ? e.className : '', e.parentNode.className, Math.round(x), Math.round(y), t && (t.id || t.className)); return okk; });
    return { aLeft: box(a).left < box(f).left, f: inner(f), a: inner(a), hand: hand, workN: work.length, workSeen: work.filter(Boolean).length };
  }, [fSel, aSel, workSel]);
  chk(T + ': the layout is there', !!r); if (!r) return;
  chk(T + ': again is at the left, on is at the right', r.aLeft, r);
  chk(T + ': each picture is centred in its button (within 3 px) and fills 70 % or more of it', [r.f, r.a].every((x) => x.fill >= 0.7 && x.dx <= 3 && x.dy <= 3), r);
  chk(T + ': no demo hand on the screen', r.hand === 0, r);
  chk(T + ': every piece of the child\'s work shows its middle point (' + r.workSeen + ' of ' + r.workN + ')', r.workN > 0 && r.workSeen === r.workN, r);
}

async function water(b, w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(8000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((v) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', v); } }, SAVE);
  await p.goto(base); await p.waitForTimeout(700);
  const picks = await p.evaluate(() => {
    const C = LE.minigame.watersort.catalog, all = C.levels(), lv = {}; all.forEach((l) => { lv[l.id] = { completed: true }; });
    localStorage.setItem('explorer-minigames-v1', JSON.stringify({ schemaVersion: 1, catalogVersion: C.catalogVersion, watersort: { levels: lv } }));
    const out = []; C.TIERS.forEach((t) => { const a = C.levels(t); out.push(a[0].id, a[a.length - 1].id); }); return out;
  });
  const solve = async () => {
    const id = await p.evaluate(() => LE.minigame.watersortUI._state().id || null).catch(() => null);
    await p.evaluate((i) => {
      const W = LE.minigame.watersort, st0 = LE.minigame.watersortUI._state();
      const lvlId = i || (location.hash.split('/').pop());
      const l = W.catalog.toLevel(lvlId), r = W.solver.astar(l.bottles, l.capacity, {}), ms = W.solver.traceOnBoard(l.bottles, l.capacity, r.keys, W.engine);
      const st = () => LE.minigame.watersortUI._state(), tap = (k) => document.querySelector('.wsbottle[data-index="' + k + '"]').click();
      if (st0.status === 'complete') return;
      for (const m of ms) { if (st().selected !== null && st().selected !== m.from) tap(st().selected); if (st().selected === null) tap(m.from); tap(m.to); }
    }, id);
    await p.waitForTimeout(700);
  };
  for (const id of picks) {
    const T0 = w + 'x' + h + ' water ' + id;
    try {
      await p.goto(base + '#games/watersort/' + id); await p.waitForTimeout(900);
      if (!(await p.$('.wsbottle'))) { await p.evaluate(() => document.querySelector('[data-games-place]').click()); await p.waitForTimeout(400); await p.click('.gamecard[data-game=watersort]'); await p.click('.tierbtn[data-tier="' + id.replace(/-\d+$/, '') + '"]'); await p.click('.levelcard[data-level="' + id + '"]'); await p.waitForSelector('.wsbottle'); }
      for (const round of ['first win', 'after again']) {
        const T = T0 + ' ' + round;
        await solve();
        chk(T + ': the level is complete', (await p.evaluate(() => LE.minigame.watersortUI._state().status)) === 'complete');
        const f = await probe(p, '#wsnext'), a = await probe(p, '#wsagain');
        judge(T + ' forward', f, minFwd(h)); judge(T + ' again', a, 48);
        await layout(p, T, '#wsnext', '#wsagain', '.wsbottle');
        if (round === 'first win') { if (a) { await p.mouse.click(a.cx, a.cy); await p.waitForTimeout(500); chk(T + ': a press on "again" starts the level again', (await p.evaluate(() => LE.minigame.watersortUI._state().status)) !== 'complete'); } }
        else if (f) { const before = await p.evaluate(() => location.hash); await p.mouse.click(f.cx, f.cy); await p.waitForTimeout(700); const after = await p.evaluate(() => location.hash); chk(T + ': a press on the big one goes on (' + before + ' -> ' + after + ')', after !== before); if (id === 'challenge-15') chk(T + ': after the hardest last level the big one leads back to the list of levels', after === '#games/watersort', after); }
      }
    } catch (e) { chk(T0 + ': ran (' + e.message.slice(0, 120) + ')', false); }
  }
  // nothing can move: the board is brought into a dead end by search (no random play), then the two pictures are looked at like the end ones
  try {
    await p.goto(base + '#games/watersort/challenge-01'); await p.waitForTimeout(900);
    if (!(await p.$('.wsbottle'))) { await p.evaluate(() => document.querySelector('[data-games-place]').click()); await p.waitForTimeout(400); await p.click('.gamecard[data-game=watersort]'); await p.click('.tierbtn[data-tier="challenge"]'); await p.click('.levelcard[data-level="challenge-01"]'); await p.waitForSelector('.wsbottle'); }
    const found = await p.evaluate(() => {
      const W = LE.minigame.watersort, E = W.engine, UI = LE.minigame.watersortUI, n = UI._state().bottles.length;
      let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };   // (the same walk every time)
      const key = (s) => JSON.stringify(s.bottles);
      for (let attempt = 0; attempt < 300; attempt++) {
        let s = UI._state(); const path = [];
        for (let step = 0; step < 400; step++) {
          if (W.view.board(s).deadEnd) { path.forEach(([a, c]) => { document.querySelector('.wsbottle[data-index="' + a + '"]').click(); document.querySelector('.wsbottle[data-index="' + c + '"]').click(); }); return true; }
          if (s.status === 'complete') break;
          const legal = [];
          for (let a = 0; a < n; a++) { const s1 = E.tap(s, a); if (s1.selected !== a) continue; for (let c = 0; c < n; c++) { if (c === a) continue; const s2 = E.tap(s1, c); if (key(s2) !== key(s)) legal.push([a, c, s2]); } }
          if (!legal.length) break;
          const pick = legal[Math.floor(rnd() * legal.length)]; path.push([pick[0], pick[1]]); s = pick[2];
        }
      }
      return false;
    });
    chk(w + 'x' + h + ' water stuck: a dead end was reached', found);
    if (found) { await p.waitForTimeout(700); const f = await probe(p, '#wsstuckundo'), a = await probe(p, '#wsstuckrestart'); judge(w + 'x' + h + ' water stuck undo', f, minFwd(h)); judge(w + 'x' + h + ' water stuck restart', a, 48); await layout(p, w + 'x' + h + ' water stuck', '#wsstuckundo', '#wsstuckrestart', '.wsbottle'); }
  } catch (e) { chk(w + 'x' + h + ' water stuck ran (' + e.message.slice(0, 120) + ')', false); }
  chk(w + 'x' + h + ' water: no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

// win the level in the page for real: find an arrangement that the level's own answer accepts (a search over where each loose card may go), place the
// cards the way a child does (round.place), press the green tick (onDone) and let the story's own end run - no shortcut into the end panel
async function realWin(p, id) {
  const ok = await p.evaluate((levelId) => {
    const L = LE.levels.get(levelId), v = () => round.view();
    const items = L.items.filter((i) => i.fixedIn === undefined), slots = L.slots, cap = {}; slots.forEach((s) => { cap[s.id] = s.capacity; });
    const place = {}; slots.forEach((s) => { place[s.id] = L.items.filter((i) => i.fixedIn === s.id); });
    const accepts = (s, it) => !s.accepts || (it.group !== undefined && s.accepts.indexOf(it.group) !== -1);
    const plan = [];
    const go = (k) => {
      if (k === items.length) return LE.round.judge(L, place);
      const it = items[k];
      for (const s of slots) if (place[s.id].length < cap[s.id] && accepts(s, it)) { place[s.id].push(it); plan.push([it.id, s.id]); if (go(k + 1)) return true; plan.pop(); place[s.id].pop(); }
      if (go(k + 1)) return true;   // (a loose card may stay in the tray)
      return false;
    };
    if (!go(0)) return false;
    plan.forEach(([i, sl]) => round.place(i, sl));
    renderRound(); return true;
  }, id);
  if (!ok) return false;
  await p.evaluate(() => onDone());
  return true;
}

// chapter 6: the door and the room are drawn on a picture and the places lie on it. The picture's shape and the places' spots on it (as a fraction of
// the picture) are taken before the win and after the panel has come: the picture must keep its proportions and the places must still lie on the same spots
async function picGeo(p) {
  return p.evaluate(() => {
    document.getAnimations().forEach((x) => x.cancel());   // (the chime sways after a win: look at it at rest)
    const vis = (e) => { const q = e.getBoundingClientRect(); return q.width > 20 && q.height > 20 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; };
    const inSlot = (e) => !!e.closest('.slot');
    const boxes = [...document.querySelectorAll('#visual > *, #visual > * > *')].filter((e) => vis(e) && !inSlot(e) && !e.matches('.slot') && (e.tagName === 'IMG' || e.querySelector('img:not(.slot img)') || /url\(/.test(getComputedStyle(e).backgroundImage)));
    if (!boxes.length) return { none: true };   // (a level with no picture under its places, like the rhythm level: nothing to compare)
    const pic = boxes.sort((x, y) => { const a = x.getBoundingClientRect(), c = y.getBoundingClientRect(); return c.width * c.height - a.width * a.height; })[0], q = pic.getBoundingClientRect();
    const bad = [...document.querySelectorAll('#visual img')].filter((i) => vis(i) && i.naturalWidth > 0 && getComputedStyle(i).objectFit === 'fill').filter((i) => { const r = i.getBoundingClientRect(); return Math.abs(r.width / r.height - i.naturalWidth / i.naturalHeight) > 0.04 * (i.naturalWidth / i.naturalHeight); }).length;
    const slots = [...document.querySelectorAll('#visual .slot')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return [(r.left + r.width / 2 - q.left) / q.width, (r.top + r.height / 2 - q.top) / q.height, r.width / q.width, r.height / q.height]; });
    return { ratio: q.width / q.height, w: q.width, h: q.height, squeezed: bad, slots: slots };
  });
}
function geoSame(T, before, after) {
  chk(T + ': the picture is there before and after', !!before && !!after, { before: !!before, after: !!after });
  if (!before || !after || before.none || after.none) return;
  chk(T + ': no picture is squeezed out of its own shape (a picture that is stretched to fill its box)', after.squeezed === 0, after);
  chk(T + ': the picture keeps its proportions when the panel comes (' + before.ratio.toFixed(3) + ' -> ' + after.ratio.toFixed(3) + ')', Math.abs(before.ratio - after.ratio) < 0.03, { before, after });
  chk(T + ': the places lie on the same spots of the picture (across within 3 %, up and down within 10 %) and keep their size on it (' + before.slots.length + ' -> ' + after.slots.length + ')', before.slots.length === after.slots.length && before.slots.every((s, i) => s.every((v, k) => Math.abs(v - after.slots[i][k]) < (k === 1 ? 0.1 : 0.03)))   /* (the chime's pieces hang a little higher once they are on their hooks) */, { before: before.slots, after: after.slots });
}

// the finale is not on the map yet (its place waits for the map's work): its scripts are added to the page the way tests/browser/check-finale-levels.js does,
// and the place is opened by name; its first level opens by itself, "go on" brings the next ones
function wireFinale(html) {
  const at = (needle, add, before) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); const k = before ? i : i + tag.length; html = html.slice(0, k) + add + html.slice(k); };
  if (html.indexOf('story-finale.js') !== -1) return html;
  at('src/content/levels.js', '<script src="src/content/voice-lines-finale.js"></script><script src="src/content/levels-finale.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-finale.js"></script>', false);
  at('src/ui/gems-ui.js', '<script src="src/ui/fx-layer.js"></script><script src="src/ui/finale-fx.js"></script><script src="src/ui/finale-core.js"></script><script src="src/ui/finale-layout.js"></script><script src="src/ui/finale-ui.js"></script><script src="src/ui/finale-levels.js"></script>', false);
  return html;
}

async function story(b, w, h) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(25000); if (process.env.NVDBG) { await p.addInitScript(() => { window.__nvdbg = 1; }); p.on('console', (m) => { if (/^NVMISS/.test(m.text())) console.log(m.text()); }); }
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript((v) => { window.__LE_NO_OPENING = true; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', v); } }, SAVE);
  if (CHAPTERS.indexOf('final') !== -1) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wireFinale(await res.text()) }); });
  for (const c of CHAPTERS) {
    const place = stories.mainline().filter((x) => x.chapterId === c)[0].placeId;
    for (const id of stories.chapter(c).stories.map((s) => s.levelId)) {
      const T = w + 'x' + h + ' ' + id;
      try {
        if (c === 'final') {
          if (/\.L1$/.test(id)) { await p.goto(base, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => typeof showArea === 'function' && window.LE && LE.finaleLevels); await p.waitForTimeout(800); await p.evaluate(() => showArea('cloudhouse')); }
        } else if (c === 'ch06' && stories.chapter('ch06').area === 'home') {   // (the old chapter 6) my home has no list of levels: the room's replay button starts the story at the door, and "go on" (pressed at the end of the one before) brings the next level
          if (/\.L1$/.test(id)) {
            await p.goto(base, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-place=' + place + ']', { state: 'attached' }); await p.waitForTimeout(500);
            await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), place);
            await p.waitForSelector('#ch06-replay-btn'); await p.click('#ch06-replay-btn');
          }
        } else {
          await p.goto(base, { waitUntil: 'domcontentloaded' }); await p.waitForSelector('[data-place=' + place + ']', { state: 'attached' }); await p.waitForTimeout(500);
          await p.evaluate((q) => document.querySelector('[data-place=' + q + ']').click(), place);
          await p.waitForSelector('#visual .node'); await p.evaluate((i) => document.querySelector('#visual .node[data-level="' + i + '"]').click(), id);
        }
        await p.waitForFunction((i) => typeof lvl !== 'undefined' && lvl && lvl.levelId === i, id); await p.waitForTimeout(1000);
        const real = c === 'ch06' || c === 'final' || /\.L[14]$/.test(id);   // the first and the fourth level of every chapter are won for real; the others go straight to the end panel
        let geo0 = null;
        for (const round of ['first end', 'after again']) {
          if (real) {
            await p.waitForFunction(() => typeof round !== 'undefined' && round && round.view().tray.length > 0, null, { timeout: 20000 }).catch(() => {});
            geo0 = c === 'ch06' ? await picGeo(p) : null;
            const won = await realWin(p, id); chk(T + ' ' + round + ': the level was won for real (a placement the answer accepts was found)', won);
            if (!won) break;
          } else await p.evaluate((i) => LE.storyUi.showChoices(LE.storyUi.storyOf(i)), id);
          await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 40000 }); await p.waitForTimeout(800);
          if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/story-' + id.replace(/\W/g, '_') + '-' + round.replace(' ', '_') + '-' + w + 'x' + h + '.png' });
          const f = await probe(p, '#choices .ib-forward'), a = await probe(p, '#choices .ib-again');
          judge(T + ' ' + round + ' forward', f, minFwd(h)); judge(T + ' ' + round + ' again', a, 48);
          if (real) {   // what is left of the level is put away (cards, their speakers, the green tick), the middle is at the top, and the layout of the panel and the work is right
            const left = await p.evaluate(() => { const vis = (e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }; const st = document.getElementById('scene-stage'); return { cards: [...document.querySelectorAll('#choices .opt, #choices .card, .story-replay, #done')].filter(vis).length, top: st ? st.scrollTop : 0 }; });
            chk(T + ' ' + round + ': the leftover cards, speakers and green tick are put away, the middle is at the top (' + JSON.stringify(left) + ')', left.cards === 0 && left.top === 0, left);
            if (c === 'ch06') geoSame(T + ' ' + round, geo0, await picGeo(p));
            await layout(p, T + ' ' + round, '#choices .ib-forward', '#choices .ib-again', '#visual .slot .item, #visual .slot .g, #visual .seq .slot img' + (CHAPTERS.length === 1 && CHAPTERS[0] === 'ch06' ? ', NV-OWN-PICTURE' : ''));
          }
          if (round === 'first end' && a) { await p.mouse.click(a.cx, a.cy); await p.waitForFunction(() => !document.querySelector('#choices .ib-forward'), null, { timeout: 8000 }).then(() => chk(T + ': a press on "again" takes the two pictures away (the level is told again)', true), () => chk(T + ': a press on "again" takes the two pictures away (the level is told again)', false)); await p.waitForFunction((i) => typeof lvl !== 'undefined' && lvl && lvl.levelId === i, id); await p.waitForTimeout(6000); }
          else if (f) { const before = await p.evaluate(() => [typeof lvl !== 'undefined' && lvl ? lvl.levelId : '', active, !!document.querySelector('#choices .ib-forward')]); await p.mouse.click(f.cx, f.cy); await p.waitForTimeout(3500); const after = await p.evaluate(() => [typeof lvl !== 'undefined' && lvl ? lvl.levelId : '', active, !!document.querySelector('#choices .ib-forward')]); chk(T + ': a press on the big one goes on', JSON.stringify(before) !== JSON.stringify(after), { before, after }); }
        }
      } catch (e) { chk(T + ': ran (' + e.message.slice(0, 120) + ')', false); }
    }
  }
  chk(w + 'x' + h + ' story: no page errors', errs.length === 0, errs.slice(0, 2));
  await p.context().close();
}

(async () => {
  const want = process.argv[3] || '';
  const jobs = [];
  SIZES.filter(([w, h]) => !want || want === w + 'x' + h).forEach(([w, h]) => { if (only !== 'story') jobs.push([water, w, h]); if (only !== 'water') jobs.push([story, w, h]); });
  // every job has a browser of its own (a long run in one browser crashed the page), three at a time
  for (let i = 0; i < jobs.length; i += 3) {
    await Promise.all(jobs.slice(i, i + 3).map(async ([fn, w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await fn(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).slice(0, 160) + ')', false); } await b.close(); }));
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
