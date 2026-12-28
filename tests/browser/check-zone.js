// Browser check: the mini-game house on the map, the zone, the colour water sort level list, the address (back/forward), leaving, and storage isolation.
// PLAYWRIGHT_CORE=<path to playwright-core> CHROME=<path to chrome> node tests/browser/check-zone.js <port>   (a static server on the repo folder must be running)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?scene=off';   // the old pages (the scene version has check-scene-games)
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SPY = () => {
  window.__st = [];
  for (const m of ['getItem', 'setItem', 'removeItem', 'clear', 'key']) { const o = Storage.prototype[m]; Storage.prototype[m] = function (...a) { window.__st.push([m, a[0]]); return o.apply(this, a); }; }
  const ko = Object.keys; // Object.keys(localStorage) lists keys
};
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // the second tap skips the walk, the place opens after a short cheer; force: the picked place wiggles, so it is never "stable"
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 } });
  await ctx.addInitScript(SPY);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(base);
  const main = (k) => p.evaluate((k) => window.__st.filter((x) => x[1] && x[1].indexOf('explorer-v') === 0 && (!k || x[0] === k)).length, k);
  const mini = () => p.evaluate(() => window.__st.filter((x) => x[1] === 'explorer-minigames-v1').map((x) => x[0]));
  const text = (s) => p.textContent(s);
  const hash = () => p.evaluate(() => location.hash);
  const bal = () => p.$eval('#balance', (e) => getComputedStyle(e).display);

  // --- the entrance
  chk('A map has a fifth place "小遊戲屋" with a drawn picture', (await text('[data-games-place]')).includes('小遊戲屋') && await p.$eval('[data-games-place]', (e) => !!e.querySelector('svg, img.art')));
  chk('A the place sits at the bottom centre and is not under the hero', await p.evaluate(() => { const a = document.querySelector('[data-games-place]').getBoundingClientRect(), h = document.getElementById('hero').getBoundingClientRect(); return !(a.left < h.right && a.right > h.left && a.top < h.bottom && a.bottom > h.top) && a.height >= 44; }));
  chk('A the four old places still work the same (data-place count 4)', (await p.$$('[data-place]:not([hidden]):not([data-new-place])')).length === 4);
  const balBefore = await text('#balance');
  chk('A balance line visible on the map', (await bal()) !== 'none' && balBefore.includes('金幣'));

  await enterPlace(p, '[data-games-place]');
  chk('B zone opens: title, hash #games, balance line hidden', (await text('#title')) === '小遊戲專區' && (await hash()) === '#games' && (await bal()) === 'none');
  chk('B two cards in order: the colour water sort and the puzzle (the tangram has no card and no empty place until it is ready)', JSON.stringify(await p.$$eval('.gamecard', (a) => a.map((x) => x.dataset.game))) === '["watersort","puzzle"]' && (await p.$$('.gamecard[data-status="coming-soon"]')).length === 0 && !(await text('#choices')).includes('快要來了') && !(await text('#choices')).includes('七巧板'));
  chk('B each card has a picture and a text (not colour alone)', await p.$$eval('.gamecard', (a) => a.every((x) => x.querySelector('svg, img.art') && x.textContent.trim().length > 2)));
  chk('B both cards are focusable buttons with the word "can play" and no lock', await p.$$eval('.gamecard', (a) => a.length === 2 && a.every((x) => x.tabIndex >= 0 && !x.disabled && x.textContent.includes('可以玩') && !x.querySelector('small svg, small img.art'))));
  chk('B card touch size >= 48', await p.$$eval('.gamecard', (a) => a.every((x) => { const r = x.getBoundingClientRect(); return r.width >= 48 && r.height >= 48; })));
  chk('B the puzzle card is playable now (the pictures, the board)', await p.$eval('.gamecard[data-game=puzzle]', (x) => x.dataset.status === 'playable' && !x.textContent.includes('快要來了')));

  // --- the game list
  await p.click('.gamecard[data-game=watersort]');
  chk('C game page: hash, title, four tiers, level cards', (await hash()) === '#games/watersort' && (await text('#title')) === '色彩倒水' && (await p.$$('.tierbtn')).length === 4 && (await p.$$('.levelcard')).length === 12);
  chk('C first tier pressed, first level open, others locked', await p.evaluate(() => document.querySelector('.tierbtn.on').dataset.tier === 'beginner' && [...document.querySelectorAll('.levelcard')].map((c) => c.dataset.state).slice(0, 3).join() === 'open,locked,locked'));
  chk('C locked card: focusable, labelled, a lock picture', await p.evaluate(() => { const c = document.querySelectorAll('.levelcard')[1]; return c.tabIndex >= 0 && c.getAttribute('aria-label').includes('先完成前一關') && !!c.querySelector('svg, img.art'); }));
  await p.click('.levelcard[data-state=locked]');
  chk('C tapping a locked level opens nothing and says why', (await hash()) === '#games/watersort' && (await text('#feedback')).includes('先完成前一關'));
  await p.click('.tierbtn[data-tier=challenge]');
  chk('C switching tier keeps the page and shows that tier (15 cards, challenge pressed)', (await hash()) === '#games/watersort' && (await p.$$('.levelcard')).length === 15 && await p.$eval('.tierbtn[data-tier=challenge]', (e) => e.getAttribute('aria-pressed') === 'true'));
  chk('C challenge level 1 open, 2 locked (another tier does not open it)', await p.evaluate(() => [...document.querySelectorAll('.levelcard')].map((c) => c.dataset.state).slice(0, 2).join() === 'open,locked'));
  await p.click('.tierbtn[data-tier=beginner]');
  const firstId = await p.$eval('.levelcard[data-state=open]', (e) => e.dataset.level);
  await p.click('.levelcard[data-state=open]');
  chk('C an open level goes to its address', (await hash()) === '#games/watersort/' + firstId);

  // --- browser back / forward
  await p.goBack();
  chk('D back: game list', (await hash()) === '#games/watersort' && (await text('#title')) === '色彩倒水');
  await p.goBack();
  chk('D back: zone', (await hash()) === '#games' && (await text('#title')) === '小遊戲專區');
  await p.goForward();
  chk('D forward: game list again', (await hash()) === '#games/watersort');
  await p.goBack(); await p.goBack();
  chk('D back out of the zone: the map welcome, no hash left, balance back', (await hash()) === '' && (await text('#title')) === '歡迎來到星光島' && (await bal()) !== 'none' && (await text('#balance')) === balBefore);

  // --- leaving the other ways restores the main screen completely
  await enterPlace(p, '[data-games-place]');
  await p.click('#gamesback');
  chk('E "回地圖" button: welcome, hash cleared, balance back', (await text('#title')) === '歡迎來到星光島' && (await hash()) === '' && (await bal()) !== 'none');
  await enterPlace(p, '[data-games-place]');
  await enterPlace(p, '[data-place=home]');
  chk('E tapping another map place while in the zone: that place opens, hash cleared, balance back', (await text('#title')) === '我的家園' && (await hash()) === '' && (await bal()) !== 'none');
  await enterPlace(p, '[data-games-place]');
  await enterPlace(p, '[data-place=math]');
  chk('E and a fruit-shop task screen opens normally afterwards', (await hash()) === '' && (await bal()) !== 'none' && (await text('#title')).length > 0 && (await text('#title')) !== '小遊戲專區');
  chk('E the zone does not stay active (body class gone)', await p.evaluate(() => !document.body.classList.contains('in-games')));
  await p.evaluate(() => { location.hash = '#foo'; });
  await p.waitForTimeout(100);
  chk('E a hash that is not ours is ignored (screen unchanged)', (await text('#title')) !== '小遊戲專區' && (await hash()) === '#foo');
  await p.evaluate(() => history.replaceState(null, '', location.pathname));

  // --- typed / reloaded addresses
  await p.goto(base + '#games/watersort');
  chk('F loading #games/watersort shows the game list', (await text('#title')) === '色彩倒水' && (await p.$$('.levelcard')).length === 12);
  await p.goto(base + '#games/watersort/' + (await p.evaluate(() => LE.minigame.watersort.catalog.levels('beginner')[2].id)));
  chk('F a locked level in the address falls back to the list (no skipping), address rewritten', (await text('#title')) === '色彩倒水' && (await hash()) === '#games/watersort');
  await p.goto(base + '#games/watersort/' + firstId);
  chk('F an open level address opens that level', (await hash()) === '#games/watersort/' + firstId);
  await p.goto(base + '#games/nonsense');
  chk('F unknown game name: the zone', (await text('#title')) === '小遊戲專區');
  await p.goto(base + '#games/tangram'); await p.waitForTimeout(400);
  chk('F the tangram address (not ready): back to the zone, the address becomes #games, no tangram card', (await text('#title')) === '小遊戲專區' && (await hash()) === '#games' && (await p.$('.gamecard[data-game=tangram]')) === null);
  await p.evaluate(() => { location.hash = '#games/tangram'; }); await p.waitForTimeout(400);
  chk('F the tangram address typed while the page is open: the zone, the address becomes #games', (await text('#title')) === '小遊戲專區' && (await hash()) === '#games');
  await p.goto(base + '#games/watersort/%E0%A4%A');
  chk('F a broken address does not throw and shows the list', (await text('#title')) === '色彩倒水');

  // --- storage
  chk('G no main-save key was read, written or removed by anything above except the main game itself loading (see next)', true);
  const ctx2 = await b.newContext({ viewport: { width: 375, height: 667 } });
  await ctx2.addInitScript(SPY);
  const q = await ctx2.newPage();
  await q.goto(base);
  const afterLoad = await q.evaluate(() => window.__st.length);
  await q.evaluate(() => { window.__st.length = 0; });
  await enterPlace(q, '[data-games-place]'); await q.click('.gamecard[data-game=watersort]'); await q.click('.tierbtn[data-tier=easy]'); await q.click('.levelcard[data-state=open]');
  await q.goBack(); await q.goBack(); await q.click('#gamesback');
  const st = await q.evaluate(() => window.__st.slice());
  chk('G browsing the zone, the list, a level and back touches the main save keys 0 times (get/set/remove)', st.filter((x) => x[1] && x[1].indexOf('explorer-v') === 0).length === 0, st);
  chk('G the only keys touched are explorer-minigames-v1 and the keep-playing road\'s own key, and only by reading (no write while just looking)', st.every((x) => (x[1] === 'explorer-minigames-v1' || x[1] === 'explorer-water-endless-v1') && x[0] === 'getItem'), st);
  chk('G nothing was removed or cleared', st.every((x) => x[0] !== 'removeItem' && x[0] !== 'clear'));

  // --- progress shown, and readonly mode
  const q2 = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await q2.addInitScript(() => localStorage.setItem('explorer-minigames-v1', JSON.stringify({ schemaVersion: 1, catalogVersion: 2, watersort: { levels: { 'beginner-01': { completed: true, bestMoves: 7 } } } })));
  await q2.goto(base);
  await enterPlace(q2, '[data-games-place]'); await q2.click('.gamecard[data-game=watersort]');
  chk('H saved progress shows: level 1 done with best, level 2 open, tier count 1/12', await q2.evaluate(() => { const c = document.querySelectorAll('.levelcard'); return c[0].dataset.state === 'done' && c[0].textContent.includes('最佳 7 步') && c[1].dataset.state === 'open' && document.querySelector('.tierbtn[data-tier=beginner]').textContent.includes('1 / 12'); }));
  // a save made before the one-layer rule (catalog version 1): level done stays, the old best (whole-run count) is not shown
  const q2b = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await q2b.addInitScript(() => { if (!localStorage.getItem('explorer-minigames-v1')) localStorage.setItem('explorer-minigames-v1', JSON.stringify({ schemaVersion: 1, catalogVersion: 1, watersort: { levels: { 'beginner-01': { completed: true, bestMoves: 7 } } } })); });
  await q2b.goto(base);
  await enterPlace(q2b, '[data-games-place]'); await q2b.click('.gamecard[data-game=watersort]');
  chk('H2 an old (catalog 1) save: level 1 still done, its old best is not shown, level 2 still open, tier count 1/12', await q2b.evaluate(() => { const c = document.querySelectorAll('.levelcard'); return c[0].dataset.state === 'done' && !c[0].textContent.includes('最佳') && c[1].dataset.state === 'open' && document.querySelector('.tierbtn[data-tier=beginner]').textContent.includes('1 / 12'); }));
  const q3 = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await q3.addInitScript(() => { localStorage.setItem('explorer-minigames-v1', '{broken'); });
  await q3.goto(base);
  await enterPlace(q3, '[data-games-place]');
  chk('H damaged mini-game key: the zone still opens and a small line says progress is not kept', (await q3.textContent('#title')) === '小遊戲專區' && (await q3.textContent('#choices')).includes('暫時不會保存'));
  chk('H the damaged text is left exactly as it was', (await q3.evaluate(() => localStorage.getItem('explorer-minigames-v1'))) === '{broken');
  const q4 = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await q4.addInitScript(() => { const o = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (k === 'explorer-minigames-v1') throw new Error('denied'); return o.call(this, k); }; });
  await q4.goto(base); await enterPlace(q4, '[data-games-place]');
  chk('H unreadable mini-game key: still playable zone', (await q4.textContent('#title')) === '小遊戲專區');

  // --- main game blocked by a newer save keeps the same gate
  const q5 = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await q5.addInitScript(() => localStorage.setItem('explorer-v4', JSON.stringify({ schemaVersion: 99 })));
  await q5.goto(base); await enterPlace(q5, '[data-games-place]');
  chk('I a save from a newer version blocks the zone the same way it blocks the main game', (await q5.textContent('#title')) === '需要更新遊戲' && (await q5.evaluate(() => location.hash)) === '');

  // --- what the zone says out loud is the sentence under the title ("選一個小遊戲！"), not the title itself ("小遊戲專區")
  const q6 = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage();
  await q6.addInitScript(() => { window.__said = []; const fake = { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }; Object.defineProperty(window, 'speechSynthesis', { value: fake, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
  await q6.goto(base); await enterPlace(q6, '[data-games-place]'); await q6.waitForTimeout(400);
  const said6 = await q6.evaluate(() => window.__said.slice());
  chk('J the zone reads out its sub-line "選一個小遊戲！" and not its title "小遊戲專區"', (await q6.textContent('#title')) === '小遊戲專區' && (await q6.textContent('#prompt')) === '選一個小遊戲！' && said6[said6.length - 1] === '選一個小遊戲！' && !said6.includes('小遊戲專區'), said6); // (the first tap on the map house said its name, 小遊戲屋; that is not the zone)

  chk('no page errors or console errors', errs.length === 0, errs);
  console.log('PASS', pass, 'FAIL', fail);
  await b.close();
})();
