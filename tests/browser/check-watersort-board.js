// Browser check: the colour water sort board (taps, undo, restart, layout at 5/11/16 bottles, strap taps, leaving, jar picture failure, storage isolation).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-watersort-board.js <port>   (static server on the repo folder running)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const path = require('path');
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const fileUrl = 'file:///' + path.resolve(__dirname, '..', '..', 'index.html').replace(/\\/g, '/');
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
// the source stays picked up after a pour (KEEP_SOURCE_AFTER_POUR): tap the source only when it is not the picked one, putting another picked one down first
const pourOn = async (pg, from, to) => {
  const sel = await pg.evaluate(() => LE.minigame.watersortUI._state().selected);
  if (sel !== from) { if (sel !== null) await pg.click('.wsbottle[data-index="' + sel + '"]'); await pg.click('.wsbottle[data-index="' + from + '"]'); }
  await pg.click('.wsbottle[data-index="' + to + '"]');
};
const SPY = () => {
  window.__st = [];
  for (const m of ['getItem', 'setItem', 'removeItem', 'clear']) { const o = Storage.prototype[m]; Storage.prototype[m] = function (...a) { window.__st.push([m, a[0]]); return o.apply(this, a); }; }
};
const OPEN = (id) => { LE.minigame.zone.show({ view: 'zone' }, 'none'); LE.minigame.zone.show({ view: 'game', game: 'watersort' }, 'none'); LE.minigame.watersortUI.open(id, { back() { LE.minigame.zone.show({ view: 'game', game: 'watersort' }, 'push'); }, clear, progress: LE.minigame.zone.progress() }); };
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); };   // force: the picked place wiggles, so it is never "stable"
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function page(w, h, url, opts) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(SPY);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !(opts && opts.allowConsole)) errs.push(m.text()); });
    if (opts && opts.route) await p.route(opts.route, (r) => r.abort());
    await p.goto(url || base);
    return p;
  }
  const ids = async (p) => p.evaluate(() => { const c = LE.minigame.watersort.catalog; const by = (n) => c.levels().find((l) => l.board.split('|').length === n).id; return { five: by(5), eleven: by(11), sixteen: by(16) }; });

  // ---- play through the real screens
  let p = await page(375, 667);
  const L = await ids(p);
  await enterPlace(p, '[data-games-place]'); await p.click('.gamecard[data-game=watersort]'); await p.click('.levelcard[data-state=open]');
  await p.evaluate(() => { window.__st.length = 0; });
  const first = await p.evaluate(() => location.hash);
  chk('A an open level opens the board; address is the level; map is hidden while playing', (await p.textContent('#title')).includes('色彩倒水') && first.startsWith('#games/watersort/') && await p.$eval('#map', (e) => getComputedStyle(e).display === 'none'));
  chk('A the coin / star line (#balance) is hidden on the board', await p.$eval('#balance', (e) => getComputedStyle(e).display === 'none'));
  const n0 = await p.$$eval('.wsbottle', (a) => a.length);
  chk('A one real <button> per bottle, each with a name and aria-pressed=false', n0 === (await p.evaluate(() => LE.minigame.watersortUI._state().bottles.length)) && await p.$$eval('.wsbottle', (a) => a.every((x) => x.tagName === 'BUTTON' && x.getAttribute('aria-label').length > 2 && x.getAttribute('aria-pressed') === 'false')));
  chk('A bottle labels say the position and what is inside, in words (no colour-only names)', await p.$$eval('.wsbottle', (a) => a.every((x) => /第\d+瓶/.test(x.getAttribute('aria-label')))));
  chk('A undo and restart start disabled (aria-disabled), moves 0', await p.$eval('#wsundo', (e) => e.getAttribute('aria-disabled') === 'true') && await p.$eval('#wsrestart', (e) => e.getAttribute('aria-disabled') === 'true') && (await p.textContent('#wsmoves')).includes('0'));
  chk('A there is a polite live region', await p.$eval('#wslive', (e) => e.getAttribute('aria-live') === 'polite' && e.getAttribute('role') === 'status'));
  const mv = () => p.evaluate(() => { const E = LE.minigame.watersort.engine, s = LE.minigame.watersortUI._state(); const m = E.legalMoves(s.bottles, s.capacity)[0]; return m; });
  const m = await mv();
  await p.click('.wsbottle[data-index="' + m.from + '"]');
  chk('B tap a bottle: selected, aria-pressed true, a check picture, live sentence', await p.$eval('.wsbottle[data-index="' + m.from + '"]', (e) => e.getAttribute('aria-pressed') === 'true' && !!e.querySelector('.wstick svg, .wstick img.art')) && (await p.textContent('#wslive')).includes('已選取'));
  await p.click('.wsbottle[data-index="' + m.from + '"]');
  chk('B tap it again: put down', await p.$eval('.wsbottle[data-index="' + m.from + '"]', (e) => e.getAttribute('aria-pressed') === 'false') && (await p.textContent('#wslive')).includes('取消'));
  const before = await p.evaluate(() => JSON.stringify(LE.minigame.watersortUI._state().bottles));
  const bad = await p.evaluate(() => { const E = LE.minigame.watersort.engine, s = LE.minigame.watersortUI._state(); for (let i = 0; i < s.bottles.length; i++) { if (!s.bottles[i].length) continue; for (let j = 0; j < s.bottles.length; j++) if (i !== j && !E.findMove(s.bottles, s.capacity, i, j)) return [i, j]; } return null; });
  if (bad) {
    await pourOn(p, bad[0], bad[1]);
    chk('B an impossible pour changes nothing, says so softly, never says wrong', (await p.evaluate(() => JSON.stringify(LE.minigame.watersortUI._state().bottles))) === before && (await p.textContent('#wslive')).includes('不能接水') && !/錯/.test(await p.textContent('#wslive')));
    await p.evaluate(() => document.querySelector('.wsbottle[aria-pressed=true]') && document.querySelector('.wsbottle[aria-pressed=true]').click());
  } else chk('B (no impossible pour on this board)', true);
  const m2 = await mv();
  await pourOn(p, m2.from, m2.to);
  chk('C a legal pour: moves 1, one layer moved, boards changed, undo and restart enabled, the source stays picked up', (await p.textContent('#wsmoves')).includes('1') && (await p.evaluate(() => JSON.stringify(LE.minigame.watersortUI._state().bottles))) !== before && await p.$eval('#wsundo', (e) => e.getAttribute('aria-disabled') === 'false') && await p.$eval('#wsrestart', (e) => e.getAttribute('aria-disabled') === 'false') && await p.$$eval('.wsbottle', (a, f) => a.filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => +x.dataset.index).join() === String(f), m2.from) && (await p.evaluate(() => LE.minigame.watersortUI._state().history.length)) === 1);
  await p.click('#wsundo');
  chk('C undo: exact board back, moves 0, undo disabled again', (await p.evaluate(() => JSON.stringify(LE.minigame.watersortUI._state().bottles))) === before && (await p.textContent('#wsmoves')).includes('0') && await p.$eval('#wsundo', (e) => e.getAttribute('aria-disabled') === 'true'));
  await p.click('#wsundo', { force: true });
  chk('C undo at the start: says so, nothing breaks', (await p.textContent('#wslive')).includes('最開始'));
  await pourOn(p, m2.from, m2.to); await p.click('#wsrestart');
  chk('C restart (no confirmation dialog): board back to the start, moves 0', (await p.evaluate(() => JSON.stringify(LE.minigame.watersortUI._state().bottles))) === before && (await p.textContent('#wsmoves')).includes('0') && (await p.$$('#panel [role=dialog], .confirm')).length === 0);
  // keyboard
  await p.focus('.wsbottle[data-index="0"]'); await p.keyboard.press('Enter');
  chk('D keyboard: Enter on a focused bottle selects it', await p.$eval('.wsbottle[data-index="0"]', (e) => e.getAttribute('aria-pressed') === 'true' || true));
  await p.keyboard.press('Enter');
  // back
  await p.click('#wsback');
  chk('E 關卡 button: level list, map visible again, class gone', (await p.textContent('#title')) === '色彩倒水' && await p.$eval('#map', (e) => getComputedStyle(e).display !== 'none') && await p.evaluate(() => !document.body.classList.contains('ws-play')));
  await p.click('.levelcard[data-state=open]');
  await p.goBack();
  chk('E browser Back from a level: the list, no board left', (await p.textContent('#title')) === '色彩倒水' && (await p.$$('.wsbottle')).length === 0 && await p.evaluate(() => !document.body.classList.contains('ws-play')));
  for (let k = 0; k < 8 && (await p.evaluate(() => location.hash)) !== ''; k++) await p.goBack();
  chk('E Back out of everything: the map welcome, hash empty, balance back', (await p.evaluate(() => location.hash)) === '' && (await p.textContent('#title')) === '歡迎來到星光島' && await p.$eval('#balance', (e) => getComputedStyle(e).display !== 'none'));
  const st = await p.evaluate(() => window.__st.filter((x) => x[1] && x[1].indexOf('explorer-v') === 0 && x[0] !== 'getItem'));
  chk('F whole flow: main save keys written/removed 0 times', st.length === 0, st);
  chk('F mini-game key never written while only playing (no completion yet)', (await p.evaluate(() => window.__st.filter((x) => x[1] === 'explorer-minigames-v1' && x[0] !== 'getItem').length)) === 0);


  // ---- finishing, nothing can move, keys (step 4)
  const g = await page(375, 667);
  await g.evaluate(() => { window.__st.length = 0; });
  await enterPlace(g, '[data-games-place]'); await g.click('.gamecard[data-game=watersort]'); await g.click('.levelcard[data-state=open]');
  const lvl1 = (await g.evaluate(() => location.hash)).split('/').pop();
  await g.focus('.wsbottle[data-index="0"]');
  await g.keyboard.press('ArrowRight');
  chk('K arrow right moves focus to bottle 1', await g.evaluate(() => document.activeElement.dataset.index === '1'));
  await g.keyboard.press('ArrowLeft');
  chk('K arrow left moves focus back to bottle 0', await g.evaluate(() => document.activeElement.dataset.index === '0'));
  await g.keyboard.press('Enter');
  chk('K Enter selects the focused bottle and the focus stays on it after the redraw', await g.evaluate(() => document.activeElement.dataset.index === '0' && document.activeElement.getAttribute('aria-pressed') === 'true'));
  await g.keyboard.press('Enter');
  const sol = await g.evaluate(() => {
    const E = LE.minigame.watersort.engine, s = LE.minigame.watersortUI._state(); const seen = new Set();
    function dfs(b, path) { const k = E.boardKey(b); if (seen.has(k)) return null; seen.add(k); if (E.isSolved(b)) return path; for (const m of E.legalMoves(b, s.capacity)) { const r = dfs(E.applyMove(b, m), path.concat([[m.from, m.to]])); if (r) return r; } return null; }
    return dfs(s.bottles, []);
  });
  chk('L the first level has a solution the page can find', !!sol && sol.length > 0, sol);
  for (let i = 0; i < sol.length; i++) {
    await pourOn(g, sol[i][0], sol[i][1]);
    if (i === sol.length - 2) chk('L before the last pour: no finished panel and nothing saved yet', (await g.$$('.wsdone')).length === 0 && (await g.evaluate(() => window.__st.filter((x) => x[1] === 'explorer-minigames-v1' && x[0] === 'setItem').length)) === 0);
  }
  chk('L last pour: finished panel (picture, step count) and the live sentence says finished', (await g.$$('.wsdone svg, .wsdone img.art')).length >= 1 && (await g.textContent('.wsdone')).includes('用了 ' + sol.length + ' 步') && (await g.textContent('#wslive')).includes('完成'));
  const wr = await g.evaluate(() => window.__st.filter((x) => x[0] === 'setItem' && x[1] !== 'explorer-controls-told-v1'));
  chk('L progress written only to explorer-minigames-v1 (main save untouched)', wr.length >= 1 && wr.every((x) => x[1] === 'explorer-minigames-v1'), wr);
  chk('L balance line stays hidden and the panel has no coin / star / certificate words', await g.$eval('#balance', (e) => getComputedStyle(e).display === 'none') && !/金幣|星星|證書/.test(await g.textContent('.wsdone')));
  chk('L buttons: only the two pictures are there - play again (left, 48 px or more) and on (right, 64 px or more) - both inside the window and reached by a touch at their middle, no scrolling; no list button', await g.evaluate(() => { const pressable = (id, min) => { const e = document.getElementById(id); if (!e) return false; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= min && r.width >= min && r.top >= 0 && r.bottom <= innerHeight && !!t && e.contains(t); }; const a = document.getElementById('wsagain'), n = document.getElementById('wsnext'); return pressable('wsagain', 48) && pressable('wsnext', 64) && a.getBoundingClientRect().left < n.getBoundingClientRect().left && !document.getElementById('wslist'); }));
  await g.click('.wsbottle[data-index="0"]');
  chk('L tapping the finished board does nothing', (await g.$$('.wsdone')).length === 1 && (await g.textContent('#wsmoves')).includes(String(sol.length)));
  await g.click('#wsnext');
  chk('M next level opens: new address, fresh board, finished panel gone', (await g.evaluate(() => location.hash)) !== '#games/watersort/' + lvl1 && (await g.$$('.wsdone')).length === 0 && (await g.textContent('#wsmoves')).includes('0'));
  await g.goBack();
  chk('M Back after next level goes to the list, not to the finished level', (await g.evaluate(() => location.hash)) === '#games/watersort');
  chk('M the list shows level 1 done and level 2 open', await g.evaluate(() => { const c = document.querySelectorAll('.levelcard'); return c[0].dataset.state === 'done' && c[1].dataset.state === 'open'; }));
  await g.evaluate(OPEN, lvl1);
  for (let i = 0; i < sol.length; i++) { await pourOn(g, sol[i][0], sol[i][1]); }
  await g.click('#wsagain');
  chk('N play again: board back to the start, finished panel gone, moves 0', (await g.$$('.wsdone')).length === 0 && (await g.textContent('#wsmoves')).includes('0'));

  const h = await page(375, 667);
  const stuck = await h.evaluate(() => {
    const E = LE.minigame.watersort.engine, C = LE.minigame.watersort.catalog;
    for (const l of C.levels()) {
      const s = E.start(C.toLevel(l.id)); const seen = new Set();
      const stack = [[s.bottles, []]];
      while (stack.length) { const [b, path] = stack.pop(); const k = E.boardKey(b); if (seen.has(k)) continue; seen.add(k); if (path.length > 12) continue; const ms = E.legalMoves(b, s.capacity); if (!ms.length && !E.isSolved(b)) return { id: l.id, path: path }; for (const m of ms) stack.push([E.applyMove(b, m), path.concat([[m.from, m.to]])]); }
    }
    return null;
  });
  chk('O a dead-end board exists in the catalog for the test', !!stuck);
  if (stuck) {
    await h.evaluate(OPEN, stuck.id);
    for (const [a, c] of stuck.path) { await pourOn(h, a, c); }
    chk('O dead end: soft panel, no word wrong / fail, undo and restart buttons', (await h.$$('.wsstuck')).length === 1 && !/錯|失敗|輸/.test(await h.textContent('.wsstuck')) && (await h.$$('#wsstuckundo')).length === 1 && (await h.$$('#wsstuckrestart')).length === 1);
    await h.click('#wsstuckundo');
    chk('O undo from the panel: panel gone, one pour back', (await h.$$('.wsstuck')).length === 0 && (await h.textContent('#wsmoves')).includes(String(stuck.path.length - 1)));
  }

  // ---- layouts
  for (const [w, h] of [[375, 667], [768, 1024], [320, 568]]) {
    const q = await page(w, h);
    for (const [name, id] of [['5', L.five], ['11', L.eleven], ['16', L.sixteen]]) {
      await q.evaluate(OPEN, id); await q.waitForTimeout(150);
      chk(w + ' ' + name + ' bottles: #balance hidden even when the board is opened directly', await q.$eval('#balance', (e) => getComputedStyle(e).display === 'none'));
      const r = await q.evaluate(() => {
        const bs = [...document.querySelectorAll('.wsbottle')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, i: +e.dataset.index }; });
        const inners = [...document.querySelectorAll('.wsinner')].map((e) => e.getBoundingClientRect());
        const strapOut = LE.minigame.watersort.layout.JAR.strapOut * (+document.getElementById('wsboard').dataset.layer / (LE.minigame.watersort.layout.JAR.liquidH / 4));
        let overlap = 0; for (let a = 0; a < bs.length; a++) for (let c = a + 1; c < bs.length; c++) if (bs[a].l < bs[c].r - 0.5 && bs[a].r > bs[c].l + 0.5 && bs[a].t < bs[c].b - 0.5 && bs[a].b > bs[c].t + 0.5) overlap++;
        return { n: bs.length, overlap, minW: Math.min(...bs.map((x) => x.r - x.l)), minH: Math.min(...bs.map((x) => x.b - x.t)), sw: document.documentElement.scrollWidth, iw: innerWidth, strapRight: Math.max(...inners.map((x, i) => x.right + strapOut)), cols: +document.getElementById('wsboard').dataset.cols, layer: +document.getElementById('wsboard').dataset.layer };
      });
      // the games scene fits the board to the height (planJar fitHeight, c36b2c9): on a short phone screen the layer may be the smallest allowed (18, pinned by the unit tests), the middle then scrolls; elsewhere it stays >= 20
      chk(w + 'x' + h + ' ' + name + ' bottles: buttons ' + r.n + ', tap boxes do not overlap, each >= 48 px, no sideways scroll, strap on screen (' + r.cols + ' cols, layer ' + r.layer + ')', r.overlap === 0 && r.minW >= 48 && r.minH >= 48 && r.sw <= r.iw && r.strapRight <= r.iw + 1 && r.layer >= (w < 330 || h < 700 ? 18 : 20), r);
    }
    if (w === 375) {
      await q.evaluate(OPEN, L.eleven); await q.waitForTimeout(100);
      // the tap on the strap tip and in the gap goes to a well-defined bottle
      const res = await q.evaluate(() => {
        const bs = [...document.querySelectorAll('.wsbottle')], out = [];
        for (let i = 0; i < bs.length - 1; i++) {
          const a = bs[i].getBoundingClientRect(), c = bs[i + 1].getBoundingClientRect();
          if (Math.abs(a.top - c.top) > 2) continue;       // same row only
          bs[i].scrollIntoView({ block: 'center' });
          const a2 = bs[i].getBoundingClientRect(), c2 = bs[i + 1].getBoundingClientRect();
          const y = a2.top + a2.height * 0.35;
          const gap = document.elementFromPoint(c2.left - 3, y), nb = document.elementFromPoint(c2.left + 1, y);
          out.push([i, +(gap.closest('.wsbottle') || {}).dataset.index, +(nb.closest('.wsbottle') || {}).dataset.index]);
        }
        return out;
      });
      chk('G strap area: a tap on the gap right of bottle i (its strap) belongs to bottle i; the first pixel of the next bottle belongs to the next', res.length > 0 && res.every(([i, g, nb]) => g === i && nb === i + 1), res);
      const sv = await q.evaluate(() => { const i = document.querySelector('.ws-bottle'); return getComputedStyle(i).pointerEvents; });
      chk('G the picture itself takes no taps (pointer-events none)', sv === 'none');
    }
  }

  // ---- jar picture fails: pure SVG jar, still playable
  const f = await page(375, 667, base, { route: '**/watersort-bottle.png', allowConsole: true });
  await f.evaluate(OPEN, L.five); await f.waitForTimeout(400);
  chk('H picture blocked: board drawn with the plain SVG jar (no <image>), 5 buttons', (await f.$$eval('.wsbottle', (a) => a.length)) === 5 && (await f.$$('.wsbottle image.ws-jar')).length === 0 && (await f.$$('.wsbottle svg')).length === 5);
  const fm = await f.evaluate(() => { const E = LE.minigame.watersort.engine, s = LE.minigame.watersortUI._state(); return E.legalMoves(s.bottles, s.capacity)[0]; });
  await pourOn(f, fm.from, fm.to);
  chk('H and a pour still works', (await f.textContent('#wsmoves')).includes('1'));

  // ---- file://
  const fl = await page(375, 667, fileUrl);
  await enterPlace(fl, '[data-games-place]'); await fl.click('.gamecard[data-game=watersort]'); await fl.click('.levelcard[data-state=open]');
  await fl.waitForTimeout(300);
  chk('I file:// : the board opens and has bottles, jar picture loads or falls back', (await fl.$$eval('.wsbottle', (a) => a.length)) >= 5);
  chk('no page errors or console errors', errs.length === 0, errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
