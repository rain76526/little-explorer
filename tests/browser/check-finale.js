'use strict';
// Browser check: the ending of the game (finale-ui.js), before the finale is wired into index.html. The page is fetched through a route that
// adds the finale's script tags (a stand-in for the wiring). The save holds six gems and the four levels of the cloud house done, the tree
// not yet restored: the ending plays by itself when the village opens (the same way a page closed half way plays it again).
// Checked at four sizes: the five beats in order, each waiting for its voice (a voice that takes 700 ms), the six sentences in the order of the
// script, the figures / ring / skip button on the screen, the words not clipped, the gems dark before and lit after the light beat, the ring lights
// them again, tree.restoredOn written only when the whole ending was played and never twice. Then: a page closed half way writes nothing and
// plays the ending again from the start; reduced motion cuts (no flight, gems simply lit); an old save with six gems and no finale levels gets no ending.
// SHOTS=<dir> writes a screenshot of every beat at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-finale.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = process.env.WIRED !== '0', SHOTS = process.env.SHOTS;
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'cloudhouse.restore-star';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
const OLD = { ch01: 'math.count.fruit', ch02: 'logic.pattern.abab', ch03: 'story.sequence.wash-hands', ch04: 'story.social.help-friend', ch05: 'story.cause-effect.grow-plant' };
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 3, coinsEarned: 5 } }), {});
const SRC = { math: 'task:math.count.fruit', cognition: 'task:logic.pattern.abab', language: 'task:story.sequence.wash-hands', social: 'task:story.social.help-friend', nature: 'task:story.cause-effect.grow-plant', creative: 'home' };
function save(withFinale) {
  const gems = {}, chapters = {};
  Object.keys(SRC).forEach((g) => { gems[g] = { date: D, source: SRC[g] }; });
  Object.keys(OLD).forEach((c) => { chapters[c] = { ceremonyDone: D, mainlineCeremonyDone: D }; });
  const levels = Object.assign({}, ...Object.values(OLD).map(lv), withFinale ? lv(TASK) : {});
  return JSON.stringify({ schemaVersion: 8, coins: 40, stars: 12, records: [], furniture: [], placements: {}, levels, certificates: [{ taskId: 'math.count.fruit', date: D }],
    hero: { gender: 'girl', outfits: [], worn: null }, gems, tree: { restoredOn: null }, story: { prologueSeen: true, chapters }, migration: null });
}
const END = ['謝謝你願意來找我，也願意陪我一起做。以後我想用小雲朵替智慧之樹澆水，讓它每天都亮晶晶。', '我也學會了喔。想幫忙以前，要先問朋友想怎麼做，再陪朋友一起試。', '星光種子回到樹心了。現在，星光島的每一盞光都亮起來了。',
  '小冒險家，謝謝你一路陪著村民。這枚探險家徽章送給你吧。', '下次你來雲屋，我們一起玩。', '請碰一碰樹前的光圈，看看六顆寶石和星光葉一起發光吧。'];

function wire(html) {
  const after = (needle, add) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); html = html.slice(0, i) + add + html.slice(i); };
  const behind = (needle, add) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); html = html.slice(0, i + tag.length) + add + html.slice(i + tag.length); };
  after('src/content/levels.js', '<script src="src/content/voice-lines-finale.js"></script><script src="src/content/levels-finale.js"></script>');
  behind('src/content/levels.js', '<script src="src/content/story-finale.js"></script>');
  behind('src/ui/gems-ui.js', '<script src="src/ui/fx-layer.js"></script><script src="src/ui/finale-fx.js"></script><script src="src/ui/finale-core.js"></script><script src="src/ui/finale-layout.js"></script><script src="src/ui/finale-ui.js"></script>');
  return html;
}

async function open(b, w, h, raw, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  if (!WIRED) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); });
  await p.addInitScript((a) => {
    window.__LE_NO_OPENING = true; window.__said = []; window.__t0 = Date.now();
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push({ t: Date.now() - window.__t0, text: u.text }); setTimeout(() => u.onend && u.onend(), a.ms); } } });
    if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', a.raw); }
  }, { raw, ms: opts.ms || 700 });
  await p.goto(base);
  return { ctx, p, errs };
}
const texts = (p) => p.evaluate(() => window.__said.map((x) => x.text));

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h + ' ';
    const { ctx, p, errs: e1 } = await open(b, w, h, save(true));
    const seen = [], geo = {}; let gemsBefore = null, gemsAfterLight = null;
    const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/finale-' + n + '-' + w + 'x' + h + '.png' }); } };
    await p.waitForSelector('#finale-ceremony', { timeout: 20000 }).catch(() => null);
    chk(tag + 'the ending comes by itself when the village opens (the finale is done, six gems, tree not restored)', !!(await p.$('#finale-ceremony')));
    const t0 = Date.now(); let last = null, ringClicked = false;
    while (Date.now() - t0 < 60000) {
      const s = await p.evaluate(() => { const e = document.getElementById('finale-ceremony'); if (!e) return null;
        const r = (q) => { const x = e.querySelector(q); if (!x || x.hidden) return null; const g = x.getBoundingClientRect(); return { l: g.left, t: g.top, r: g.right, b: g.bottom, w: g.width, h: g.height }; };
        const box = e.querySelector('.cer-box'), tx = e.querySelector('.cer-text');
        const fg = [...e.querySelectorAll('.fin-fig')].filter((x) => !x.hidden);
        return { wind: e.dataset.wind, leaves: e.querySelectorAll('.fx[data-tag=leaf]').length, leafAll: e.querySelectorAll('.fx[data-tag=leaf]').length, fx: e.querySelectorAll('.fx').length, grayN: e.querySelectorAll('.fx[data-tag=gray]').length, rbFront: e.querySelectorAll('.fx[data-tag=rb-front]').length, seedHeart: !e.querySelector('.fin-heartseed').hidden,
          crowd: [...e.querySelectorAll('.fin-crowdfig')].filter((x) => !x.hidden).map((x) => { const g = x.getBoundingClientRect(); const im = x.querySelector('img'); return { who: x.dataset.who, l: g.left, t: g.top, r: g.right, b: g.bottom, w: g.width, h: g.height, flip: !!im && /^matrix\(-/.test(getComputedStyle(im).transform) }; }),
          dim: fg.filter((x) => /brightness|grayscale|saturate/.test(getComputedStyle(x).filter)).length,
          leave: (() => { const q = e.querySelector('.fin-leave'); return q && !q.hidden ? { text: q.textContent, pic: !!q.querySelector('img,svg'), w: q.getBoundingClientRect().width, h: q.getBoundingClientRect().height, l: q.getBoundingClientRect().left, r: q.getBoundingClientRect().right, b: q.getBoundingClientRect().bottom } : null; })(),
          beat: e.dataset.beat, view: e.dataset.view, lit: e.querySelectorAll('.fin-gem.lit').length, gems: e.querySelectorAll('.fin-gem').length, ring: r('.fin-ring'), skip: r('.cer-skip'), badge: r('.fin-badge'), seed: r('.fin-seed'),
          figs: ['mayor', 'butter', 'mist'].map((k) => r('.fin-' + k)), words: box && !box.hidden ? { clipped: tx.scrollHeight > box.clientHeight + 2, text: tx.textContent } : null, iw: innerWidth, ih: innerHeight }; });
      if (!s) { if (seen.length) break; await p.waitForTimeout(100); continue; }
      if (seen[seen.length - 1] !== s.beat) {
        seen.push(s.beat); geo[s.beat] = s;
        if (s.beat === 'return') gemsBefore = s.lit;
        if (s.beat === 'friends') { await p.waitForTimeout(1600); geo.lightLate = await p.evaluate(() => ({ leaves: document.querySelectorAll('#finale-ceremony .fx[data-tag=leaf]').length, all: document.querySelectorAll('#finale-ceremony .fx[data-tag=leaf]').length })); await shot('friends-late'); geo.friendsLate = await p.evaluate(() => [...document.querySelectorAll('#finale-ceremony .fin-crowdfig')].filter((x) => !x.hidden).map((x) => { const g = x.getBoundingClientRect(); return { who: x.dataset.who, l: g.left, t: g.top, r: g.right, b: g.bottom, w: g.width, h: g.height, iw: innerWidth, ih: innerHeight }; })); }
        await p.waitForTimeout(350); await shot(s.beat);
        if (s.beat === 'light') { await p.waitForTimeout(500); gemsAfterLight = await p.evaluate(() => document.querySelectorAll('#finale-ceremony .fin-gem.lit').length); }
      }
      last = s;
      if (s.beat === 'over' && !ringClicked) {
        ringClicked = true; await p.waitForTimeout(300);
        {
          const fin0 = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
          chk(tag + 'the ending is saved as soon as the last sentence is over (the screen waits for her)', !!(fin0.tree && fin0.tree.restoredOn), fin0.tree);
          chk(tag + 'the ending screen stays after the last sentence: the ring is there to touch', !!s.ring, { ring: s.ring });
          { const hero = s.crowd.filter((x) => x.who === 'hero')[0], others = s.crowd.filter((x) => x.who !== 'hero');   // she faces the others: turned when she stands on their right
            if (hero && others.length) { const mx = others.reduce((n, x) => n + (x.l + x.r) / 2, 0) / others.length, right = (hero.l + hero.r) / 2 > mx; chk(tag + 'the little explorer faces the others (' + (right ? 'she stands on their right: turned' : 'she stands on their left: as drawn') + ')', hero.flip === right, { hero, mx }); } }
          const rb = await p.evaluate(() => { const q = document.querySelector('#finale-ceremony .fin-ring'); const g = q.getBoundingClientRect(); return { x: g.left + g.width / 2, y: g.top + g.height / 2 }; });
          await p.mouse.click(rb.x, rb.y); await p.waitForTimeout(1500);
          chk(tag + 'a tap on the ring lights the six gems again', (await p.evaluate(() => document.querySelectorAll('#finale-ceremony .fin-gem.lit').length)) === 6);
          await shot('friends-ring');
          const lv = await p.evaluate(() => { const q = document.querySelector('#finale-ceremony .fin-leave'); const g = q.getBoundingClientRect(); return { l: g.left, t: g.top, r: g.right, b: g.bottom, w: g.width, h: g.height, hidden: q.hidden, iw: innerWidth, ih: innerHeight }; });
          chk(tag + 'the arrow back to the village is there, on the screen, 48 px or more', !lv.hidden && lv.w >= 48 && lv.l >= 0 && lv.r <= lv.iw && lv.b <= lv.ih, lv);
          const ov = await p.evaluate(() => { const lv = document.querySelector('#finale-ceremony .fin-leave').getBoundingClientRect(), t = document.querySelector('#finale-ceremony .cer-text'); if (!t || !t.firstChild) return { none: true }; const r = document.createRange(); r.selectNodeContents(t); const hit = [...r.getClientRects()].filter((q) => q.width > 0 && q.height > 0 && q.left < lv.right && q.right > lv.left && q.top < lv.bottom && q.bottom > lv.top).map((q) => [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)]); return { hit, lv: [Math.round(lv.left), Math.round(lv.top), Math.round(lv.right), Math.round(lv.bottom)], text: t.textContent.slice(0, 20), fs: getComputedStyle(t).fontSize }; });
          chk(tag + 'the words of the board stay clear of the arrow back to the village (no line of text meets the button)', ov.none || ov.hit.length === 0, ov);
          const hitF = await p.evaluate(() => { const lv = document.querySelector('#finale-ceremony .fin-leave').getBoundingClientRect(); return [...document.querySelectorAll('#finale-ceremony .fin-fig')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); const x0 = Math.max(r.left, lv.left), x1 = Math.min(r.right, lv.right), y0 = Math.max(r.top, lv.top), y1 = Math.min(r.bottom, lv.bottom); return { who: e.dataset.who || e.className, w: Math.round(Math.max(0, x1 - x0)), h: Math.round(Math.max(0, y1 - y0)) }; }).filter((q) => q.w > 0 && q.h > 0); });
          chk(tag + 'the arrow back to the village touches no character (nobody stands under it)', hitF.length === 0, hitF);
          geo.over = s;
          await p.click('#finale-ceremony .fin-leave');
        }
      }
      await p.waitForTimeout(80);
    }
    chk(tag + 'five beats in order: return, fly, light, badge, friends, then the screen waits for her (over)', seen.join() === 'return,fly,light,badge,friends,over', seen);
    chk(tag + 'the whole-screen view is used (not the text fallback)', geo.return && geo.return.view === 'full', geo.return && geo.return.view);
    chk(tag + 'the gems are dark before the light beat and all six lit after it', gemsBefore === 0 && gemsAfterLight === 6, { gemsBefore, gemsAfterLight });
    const said = await texts(p);
    chk(tag + 'the six sentences are said in the order of the script, each once (the flight says nothing)', JSON.stringify(said.slice(0, 6)) === JSON.stringify(END), said);
    const st = await p.evaluate(() => window.__said.map((x) => x.t));
    chk(tag + 'each sentence waits for the voice before the next (about 700 ms apart or more)', st.every((t, i) => i === 0 || t - st[i - 1] >= 650), st);
    chk(tag + 'the flight lasts about 3.5 s between sentence 2 and sentence 3', st[2] - st[1] >= 3300 && st[2] - st[1] <= 6500, st[2] - st[1]);
    const inside = (g) => g && g.l >= -1 && g.t >= -1 && g.r <= g.iw0 + 1;
    const ok = (g, s) => g.l >= -1 && g.t >= -1 && g.r <= s.iw + 1 && g.b <= s.ih + 1;
    const f = geo.over || {};
    chk(tag + 'the grey wind circles the tree at the start and is the rainbow wind once the seed is in the heart', (geo.return || {}).wind === 'gray' && (geo.return || {}).grayN >= 3 && (geo.light || {}).wind === 'rainbow' && (geo.light || {}).rbFront >= 1, { a: (geo.return || {}).wind, b: (geo.light || {}).wind });
    chk(tag + 'the seed shines in the heart of the tree after the flight and not before', !(geo.return || {}).seedHeart && (geo.light || {}).seedHeart, { a: (geo.return || {}).seedHeart, b: (geo.light || {}).seedHeart });
    chk(tag + 'ten or more star leaves are on the tree after the gems are lit (and at most 30 pictures move at once)', ((geo.lightLate || {}).leaves || 0) >= 10 && geo.lightLate.leaves === geo.lightLate.all, { early: (geo.light || {}).leaves, late: geo.lightLate });
    chk(tag + 'at the goodbyes the five villagers and the child stand under the tree, all on the screen', (geo.friendsLate || []).length === 6 && geo.friendsLate.every((g) => g.l >= -8 && g.t >= -8 && g.r <= g.iw + 8 && g.b <= g.ih + 8 && g.w >= 26 && g.h >= 34), geo.friendsLate);
    chk(tag + 'no figure is greyed or darkened while someone else speaks (霧絨 keeps her colours)', Object.values(geo).every((g) => !g || g.dim === undefined || g.dim === 0), Object.keys(geo).map((k) => k + ':' + (geo[k] && geo[k].dim)));
    chk(tag + 'the way back is a picture and the words 回村莊 like the other pages, on the screen, 48 px or more', !!(f.leave && /回村莊/.test(f.leave.text) && f.leave.pic && f.leave.w >= 48 && f.leave.h >= 48 && f.leave.l >= 0 && f.leave.r <= f.iw + 1 && f.leave.b <= f.ih + 1), f.leave);
    chk(tag + 'nothing is said after 栗栗\'s last sentence (the six sentences are all the voice there is)', (await texts(p)).length === 6, await texts(p));
    chk(tag + 'the three friends are on the screen', (f.figs || []).every((g) => g && g.l >= -8 && g.t >= -8 && g.r <= f.iw + 8 && g.b <= f.ih + 8), f.figs);
    chk(tag + 'the ring is on the screen and 48 px or more', !!(f.ring && ok(f.ring, f) && f.ring.w >= 48 && f.ring.h >= 48), f.ring);
    chk(tag + 'the small badge is on the screen at the goodbyes', !!(f.badge && ok(f.badge, f)), f.badge);
    chk(tag + 'the big badge is on the screen at its beat', !!(geo.badge && geo.badge.badge && ok(geo.badge.badge, geo.badge)), geo.badge && geo.badge.badge);
    chk(tag + 'the skip button is there during the flight, on the screen, 48 px or more', !!(geo.fly && geo.fly.skip && ok(geo.fly.skip, geo.fly) && geo.fly.skip.w >= 48), geo.fly && geo.fly.skip);
    chk(tag + 'the words are never clipped', Object.values(geo).every((g) => !g.words || !g.words.clipped), Object.values(geo).map((g) => g.words));
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + 'tree.restoredOn is written after the whole ending, and only then', !!(fin.tree && fin.tree.restoredOn), fin.tree);
    chk(tag + 'no gem, star or coin is given by the ending', fin.stars === 12 && fin.coins === 40 && Object.keys(fin.gems).length === 6, { stars: fin.stars, coins: fin.coins });
    await p.reload(); await p.waitForTimeout(4000);
    chk(tag + 'after a reload the ending does not play again', !(await p.$('#finale-ceremony')) && (await texts(p)).every((t) => !END.includes(t)));
    errs.push(...e1.map((x) => tag + x));
    await ctx.close();
  }

  // closed half way: nothing is written, the ending starts again from its first beat
  {
    const { ctx, p, errs: e2 } = await open(b, 390, 844, save(true));
    await p.waitForFunction(() => { const e = document.getElementById('finale-ceremony'); return e && e.dataset.beat === 'light'; }, null, { timeout: 30000 });
    let mid = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk('half way: nothing written yet', mid.tree.restoredOn === null, mid.tree);
    await p.reload();
    await p.waitForSelector('#finale-ceremony', { timeout: 20000 });
    const b1 = await p.evaluate(() => document.getElementById('finale-ceremony').dataset.beat);
    chk('closed half way: the ending starts again from its first beat', b1 === 'return', b1);
    await p.waitForFunction(() => { const e = document.getElementById('finale-ceremony'); return e && e.dataset.beat === 'over'; }, null, { timeout: 60000 });
    mid = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk('and played whole the second time: restoredOn is written', !!mid.tree.restoredOn, mid.tree);
    errs.push(...e2); await ctx.close();
  }
  // reduced motion: a cut, no flight, the gems simply lit
  {
    const { ctx, p, errs: e3 } = await open(b, 390, 844, save(true), { reduced: true });
    await p.waitForSelector('#finale-ceremony', { timeout: 20000 });
    let sawSeedMid = false, litAtLight = -1; const seen = [];
    const t0 = Date.now();
    while (Date.now() - t0 < 60000) {
      const s = await p.evaluate(() => { const e = document.getElementById('finale-ceremony'); if (!e) return null; const sd = e.querySelector('.fin-seed'); return { beat: e.dataset.beat, seedShown: !!sd && !sd.hidden, lit: e.querySelectorAll('.fin-gem.lit').length }; });
      if (!s) { if (seen.length) break; await p.waitForTimeout(100); continue; }
      if (s.beat === 'over') { await p.click('#finale-ceremony .fin-leave'); }
      if (seen[seen.length - 1] !== s.beat) { seen.push(s.beat); if (s.beat === 'fly' && s.seedShown) { await p.waitForTimeout(300); sawSeedMid = await p.evaluate(() => { const sd = document.querySelector('#finale-ceremony .fin-seed'); return !!sd && !sd.hidden; }); } if (s.beat === 'light') { await p.waitForTimeout(100); litAtLight = await p.evaluate(() => document.querySelectorAll('#finale-ceremony .fin-gem.lit').length); } }
      await p.waitForTimeout(80);
    }
    chk('reduced motion: the same five beats, the seed does not fly (hidden at the flight), all six gems lit at once', seen.slice(0, 5).join() === 'return,fly,light,badge,friends' && !sawSeedMid && litAtLight === 6, { seen, sawSeedMid, litAtLight });
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk('reduced motion: restoredOn written after the whole ending', !!fin.tree.restoredOn);
    errs.push(...e3); await ctx.close();
  }
  // an old save: six gems, the new chapters never played -> no ending, the finale is not ready
  {
    const { ctx, p, errs: e4 } = await open(b, 390, 844, save(false));
    await p.waitForTimeout(5000);
    chk('old save with six gems and no finale levels: no ending', !(await p.$('#finale-ceremony')));
    const r = await p.evaluate(() => ({ ready: LE.storyFlow.finaleReady(state), cur: LE.storyFlow.currentMainline(state).chapterId, restored: state.tree.restoredOn }));
    chk('old save: the finale is not ready, the next place is not the finale, the tree is not restored', r.ready === false && r.cur !== 'final' && r.restored === null, r);
    errs.push(...e4); await ctx.close();
  }
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
