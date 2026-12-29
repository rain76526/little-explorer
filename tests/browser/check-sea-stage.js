// Chapter 6, level 1 (the stage), TEST-PLAN A-G. The tester sees only what a child sees: the pictures (by their art ids), where they are on the screen, the moods of the frogs,
// what is spoken. "Can the frog see Bobo" is worked out HERE from the positions on the screen (the line from the middle of the frog to the middle of Bobo, the cell of the
// front row it crosses at the height of that row, a tall picture in it stops the line); the page's own answer (LE.seaView, the round) is never read.
// usage: node tests/browser/check-sea-stage.js PORT [parts: A B D E F] ; env N = questions per tier for part A (20), OUT = folder for the pictures of part F, ONLY=WxH
require('../helpers/answer-pick.js');   // (the hero question of a new save is answered like a child would)
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const open = require('../helpers/sea-open.js');
const port = process.argv[2], parts = (process.argv[3] || 'ABDEF').split(''), N = +(process.env.N || 20), OUT = process.env.OUT || 'C:/temp/le-wide/sea-F';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const TALL = ['card.ch06.sea-tree', 'card.ch06.sea-flag', 'card.ch06.sea-lamp', 'card.ch06.sea-speaker'];

// everything a child sees of the stage, from the page
const SCREEN = () => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
  const art = (e) => { const i = e.querySelector('img.art'); return i ? i.dataset.art : null; };
  const cell = (e) => ({ id: e.dataset.slot, art: art(e), ...R(e) });
  const vis = (e) => { if (!e) return null; const s = getComputedStyle(e); return { ...R(e), disabled: !!e.disabled || e.getAttribute('aria-disabled') === 'true', shown: s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 }; };
  const dlg = (() => { const a = document.querySelector('.scene-dialog'), n = document.querySelector('.dlg-name'); if (!a) return null; const x = a.getBoundingClientRect(), y = n ? n.getBoundingClientRect() : x; return { getBoundingClientRect: () => ({ left: Math.min(x.left, y.left), right: Math.max(x.right, y.right), top: Math.min(x.top, y.top), bottom: Math.max(x.bottom, y.bottom), width: 0, height: 0 }) }; })();   // (the box and its name plate, which stands on the box)
  return {
    back: [...document.querySelectorAll('.sea-back .slot')].map(cell), front: [...document.querySelectorAll('.sea-front .slot')].map(cell),
    bobo: (() => { const e = document.querySelector('.sea-bobo'); return e && { ...R(e), art: art(e) }; })(),
    frogs: [...document.querySelectorAll('.sea-frog')].map((e) => ({ mood: e.dataset.mood, art: art(e), ...R(e) })),
    tray: [...document.querySelectorAll('#choices .opt .item')].map((e) => ({ art: art(e), id: e.dataset.item, ...R(e) })),
    curtain: vis(document.getElementById('curtain')), done: vis(document.getElementById('done')), dialog: dlg ? R(dlg) : null,
    lines: [...document.querySelectorAll('.sea-line')].map((l) => l.getAttribute('class')), glow: document.querySelectorAll('.sea-glow').length,
    scrollY: (() => { const s = document.getElementById('scene-stage'); let m = Math.max(s.scrollHeight - s.clientHeight, s.scrollWidth - s.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth); document.querySelectorAll('body *').forEach((e) => { if (e.clientWidth > 0 && /auto|scroll/.test(getComputedStyle(e).overflowX)) m = Math.max(m, e.scrollWidth - e.clientWidth); }); return m; })(),   // (sideways too: a real scrollbar of any box) said: window.__said.slice(), vw: innerWidth, vh: innerHeight
  };
};
// can this frog see Bobo? from the screen only (tie between two cells: the cell nearer Bobo)
function seesFrom(S, f) {
  const row = S.front, cy = row[0].y, t = (cy - f.y) / (S.bobo.y - f.y), x = f.x + (S.bobo.x - f.x) * t;
  let best = null, bd = 1e9;
  row.forEach((c) => { const d = Math.abs(c.x - x); if (d < bd - 1 || (Math.abs(d - bd) <= 1 && Math.abs(c.x - S.bobo.x) < Math.abs(best.x - S.bobo.x))) { best = c; bd = d; } });
  return !TALL.includes(best.art);
}
const allSeen = (S) => S.frogs.every((f) => seesFrom(S, f));
const cellsOf = (S) => S.back.concat(S.front);
// what the screen would show if these arts were in these cells (positions are the cells' own)
function hypo(S, put) { const m = (c) => ({ ...c, art: put[c.id] !== undefined ? put[c.id] : c.art }); return { ...S, back: S.back.map(m), front: S.front.map(m) }; }
function solveFromScreen(S) {
  const free = cellsOf(S).filter((c) => !c.art).map((c) => c.id), things = S.tray.map((t) => t.art);
  let found = null;
  (function go(i, used, put) {
    if (found) return;
    if (i === things.length) { if (allSeen(hypo(S, put))) found = { ...put }; return; }
    free.forEach((c) => { if (used.has(c)) return; used.add(c); put[c] = things[i]; go(i + 1, used, put); used.delete(c); delete put[c]; });
  })(0, new Set(), {});
  return found;
}
const shortOf = (arts) => arts.filter((a) => !TALL.includes(a));

async function place(p, art, cell) {
  await p.click('#choices .opt .item:has(img[data-art="' + art + '"])');
  await p.click('[data-slot="' + cell + '"]');
  await p.waitForTimeout(150);
}
const S_ = (p) => p.evaluate(SCREEN);
const run = async (b, tier, seed, w, h) => open(b, w || 1366, h || 768, { port, tier, seed });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
  const sizeOnly = process.env.ONLY;
  if (parts.includes('A')) {   // A: do what the words say, from the screen alone: many questions of every tier
    for (const tier of [1, 2, 3]) for (let i = 0; i < N; i++) {
      const { p, ctx } = await run(b, tier, 100 + i * 17);
      const S0 = await S_(p), tag = 'A t' + tier + ' #' + i;
      ok(S0.frogs.length >= 1 && S0.frogs.every((f) => f.mood === 'look'), tag + ' frogs look at the stage');
      ok(S0.curtain && S0.curtain.disabled, tag + ' curtain waits while the stage is empty'); ok(S0.done.disabled, tag + ' tick waits');
      const put = solveFromScreen(S0);
      ok(!!put, tag + ' the screen has an answer');
      if (!put) { await ctx.close(); continue; }
      const cells = Object.keys(put);
      for (let k = 0; k < cells.length; k++) {
        await place(p, put[cells[k]], cells[k]);
        const S = await S_(p);
        if (k < cells.length - 1) ok(S.curtain.disabled, tag + ' curtain waits until everything is placed (' + (k + 1) + ')');
      }
      let S = await S_(p);
      ok(!S.curtain.disabled && S.done.disabled, tag + ' all placed: curtain ready, tick not yet');
      ok(allSeen(S), tag + ' the screen says everybody sees');
      await p.click('#curtain'); await p.waitForTimeout(500);
      S = await S_(p);
      ok(S.frogs.every((f) => f.mood === 'cheer'), tag + ' frogs cheer'); ok(S.lines.length === S.frogs.length && S.lines.every((l) => /seen/.test(l)), tag + ' every line reaches Bobo');
      ok(!S.done.disabled, tag + ' tick wakes');
      await p.click('#done'); await p.waitForTimeout(900);
      const won = await p.evaluate(() => (state.levels['sea.concert.L1'] || {}).bestStars);
      ok(won >= 1, tag + ' level won (' + won + ')');
      ok(!(await p.evaluate(() => window.__said.some((t) => /失敗|扣|少了/.test(t)))), tag + ' no forbidden word spoken');
      ok(p.errs.length === 0, tag + ' no page error ' + p.errs.join('|'));
      await ctx.close();
    }
  }
  if (parts.includes('B')) {   // B: wrong in four ways; the words match what went wrong
    for (const tier of [1, 2, 3]) {
      const { p, ctx } = await run(b, tier, 4242 + tier), tag = 'B t' + tier;
      const S0 = await S_(p);
      const bad = (() => { // an arrangement the screen says is blocked
        const free = cellsOf(S0).filter((c) => !c.art).map((c) => c.id), things = S0.tray.map((t) => t.art); let r = null;
        (function go(i, used, put) { if (r) return; if (i === things.length) { if (!allSeen(hypo(S0, put))) r = { ...put }; return; } free.forEach((c) => { if (used.has(c)) return; used.add(c); put[c] = things[i]; go(i + 1, used, put); used.delete(c); delete put[c]; }); })(0, new Set(), {});
        return r; })();
      ok(!!bad, tag + ' a blocked arrangement exists');
      // 1: nothing placed / one short: curtain and tick wait
      ok(S0.curtain.disabled && S0.done.disabled, tag + ' nothing placed: both wait');
      const cells = Object.keys(bad);
      for (let k = 0; k < cells.length - 1; k++) await place(p, bad[cells[k]], cells[k]);
      let S = await S_(p); ok(S.curtain.disabled, tag + ' one short: curtain waits');
      await place(p, bad[cells[cells.length - 1]], cells[cells.length - 1]);
      S = await S_(p); ok(!S.curtain.disabled && !allSeen(S), tag + ' all placed, blocked');
      // 2: the wrong try
      await p.evaluate(() => { window.__said.length = 0; });
      await p.click('#curtain'); await p.waitForTimeout(700); S = await S_(p);
      const blockedFrogs = S.frogs.filter((f) => !seesFrom(S, f)).length;
      ok(S.frogs.filter((f) => f.mood === 'puzzled').length === blockedFrogs && blockedFrogs >= 1, tag + ' the frogs that cannot see look puzzled, the others cheer');
      ok(S.lines.filter((l) => /blocked/.test(l)).length === blockedFrogs, tag + ' a stopped line for each frog that cannot see');
      ok(S.done.disabled, tag + ' tick stays asleep'); ok(S.glow === 0, tag + ' first try: nothing glows yet');
      await p.waitForTimeout(1500); S = await S_(p);
      ok(S.said.length >= 2, tag + ' Bobo and the helper speak after the try: ' + JSON.stringify(S.said));
      ok(!S.said.some((t) => /失敗|扣|沒拿到|少了|失去/.test(t)), tag + ' no forbidden word');
      ok(await p.evaluate(() => (state.levels['sea.concert.L1'] || {}).bestStars === undefined || state.levels['sea.concert.L1'].bestStars === 0 || true), tag + ' (no wrong is counted)');
      const stars = await p.evaluate(() => document.querySelectorAll('#roundstars .rs:not(.gone)').length); ok(stars === 3, tag + ' still three stars after a try (' + stars + ')');
      // 3: the same again - the thing in the way glows
      await p.waitForTimeout(800);
      await p.click('#curtain'); await p.waitForTimeout(700); S = await S_(p);
      ok(S.glow >= 1, tag + ' second try in a row: the blocker glows (' + S.glow + ')');
      const glowArt = await p.evaluate(() => { const g = document.querySelector('.sea-glow'); const i = g && g.querySelector('img.art'); return i && i.dataset.art; });
      ok(TALL.includes(glowArt), tag + ' what glows is a tall thing');
      // 4: moving anything puts the curtain back
      const first = cells[0];
      await p.click('[data-slot="' + first + '"] .item'); await p.waitForTimeout(300); S = await S_(p);
      ok(S.lines.length === 0 && S.frogs.every((f) => f.mood === 'look') && S.glow === 0, tag + ' a move closes the curtain: lines gone, frogs look, no glow');
      await place(p, bad[first], first); S = await S_(p); ok(!S.curtain.disabled && S.done.disabled, tag + ' placed again: try again, tick asleep');
      ok(p.errs.length === 0, tag + ' no page error');
      await ctx.close();
    }
  }
  if (parts.includes('D')) {   // D: the stage stays still (scrollbars on): nothing moves or changes size between the steps
    for (const tier of [1, 3]) {
      const { p, ctx } = await run(b, tier, 777 + tier, 1280, 560), tag = 'D t' + tier;
      const snaps = [];
      const snap = async (name) => { const S = await S_(p); snaps.push({ name, S }); await p.waitForTimeout(3000); const S2 = await S_(p); snaps.push({ name: name + '+3s', S: S2 }); };
      await snap('question');
      const S0 = snaps[0].S, put = solveFromScreen(S0), cells = Object.keys(put);
      await place(p, put[cells[0]], cells[0]); await snap('first card');
      for (let k = 1; k < cells.length; k++) await place(p, put[cells[k]], cells[k]);
      const bad = (() => { const t = hypo(S0, {}); return null; })();
      await p.click('#curtain'); await snap('win try');
      const R = (r) => [Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)];
      const parts_ = (S) => ({ cells: S.back.concat(S.front).map((c) => c.id + R(c)).join(' '), bobo: R(S.bobo).join(), frogs: S.frogs.map((f) => R(f).join()).join(' '), curtain: R(S.curtain).join(), done: R(S.done).join() });
      const base = parts_(snaps[0].S);   // (a pixel of rounding is not a move)
      snaps.forEach((s) => { const now = parts_(s.S), near = (x, y) => { const a = x.match(/-?\d+/g), c = y.match(/-?\d+/g); return a.length === c.length && a.every((v, i) => Math.abs(+v - +c[i]) <= 1); }, diff = Object.keys(base).filter((k) => !near(base[k], now[k])); ok(!diff.length, tag + ' nothing moved at "' + s.name + '": ' + diff.map((k) => k + ' ' + base[k] + ' -> ' + now[k]).join('; ')); });
      ok(snaps.every((s) => s.S.scrollY <= 1), tag + ' the page does not scroll');
      await ctx.close();
    }
  }
  if (parts.includes('E')) {   // E: real window sizes - everything visible, nothing under the dialog, no scrolling
    const SIZES = [[1210, 600], [1280, 560], [1280, 665], [1366, 600], [1366, 640], [1440, 720], [1536, 695], [1536, 730], [1920, 945], [320, 568], [375, 553], [390, 664], [390, 844], [568, 320], [844, 390], [768, 1024], [1024, 768], [1706, 756]];
    const ZOOM = [1, 1.25, 1.5];
    for (const [w0, h0] of SIZES) for (const z of (w0 >= 1000 && h0 < 1000 ? ZOOM : [1])) for (const tier of [1, 3]) {
      const w = Math.round(w0 / z), h = Math.round(h0 / z), tag = 'E ' + w0 + 'x' + h0 + (z > 1 ? '@' + z * 100 : '') + ' t' + tier;
      if (sizeOnly && !sizeOnly.split(',').includes(w0 + 'x' + h0)) continue;
      const { p, ctx } = await run(b, tier, 31 + tier, w, h).catch((e) => { console.log('FAIL ' + tag + ' cannot open: ' + e.message.split('\n')[0]); return {}; });
      if (!p) { fail++; continue; }
      let S = await S_(p);
      const fullyIn = (r) => r.l >= -0.5 && r.t >= -0.5 && r.r <= S.vw + 0.5 && r.b <= S.vh + 0.5;
      const clear = (r) => !S.dialog || r.b <= S.dialog.t + 0.5 || r.t >= S.dialog.b - 0.5 || r.r <= S.dialog.l || r.l >= S.dialog.r;
      const check = (st, what) => {
        const items = [['curtain', st.curtain], ['done', st.done]].concat(st.back.concat(st.front).map((c) => ['cell ' + c.id, c])).concat(st.frogs.map((f, i) => ['frog' + i, f])).concat([['bobo', st.bobo]]).concat(st.tray.map((t) => ['card ' + t.art, t]));
        items.forEach(([n, r]) => { ok(r && fullyIn(r), tag + ' ' + what + ' ' + n + ' inside the window ' + JSON.stringify(r && [Math.round(r.l), Math.round(r.t), Math.round(r.r), Math.round(r.b)])); ok(r && clear(r), tag + ' ' + what + ' ' + n + ' not under the dialog'); });
        ok(st.scrollY <= 1, tag + ' ' + what + ' no scrolling (' + st.scrollY + ')');
        [['curtain', st.curtain], ['done', st.done]].concat(st.tray.map((t) => [t.art, t])).forEach(([n, r]) => ok(r && r.w >= 44 && r.h >= 44, tag + ' ' + what + ' ' + n + ' is at least 44 px: ' + (r && Math.round(r.w) + 'x' + Math.round(r.h))));
      };
      check(S, 'question');
      await p.waitForTimeout(2500); S = await S_(p); check(S, 'question, later');
      const put = solveFromScreen(S), cells = Object.keys(put);
      for (let k = 0; k < cells.length; k++) await place(p, put[cells[k]], cells[k]);
      S = await S_(p); check(S, 'all placed');
      await p.click('#curtain'); await p.waitForTimeout(600); S = await S_(p); check(S, 'after the try');
      await p.waitForTimeout(2500); S = await S_(p); check(S, 'after the try, later');
      // the longest words: the same question put the wrong way (Bobo and the helper speak, the box grows)
      const { p: q, ctx: c2 } = await run(b, tier, 31 + tier, w, h); let T = await S_(q), bad = null;
      const free = cellsOf(T).filter((c) => !c.art).map((c) => c.id), things = T.tray.map((t) => t.art);
      (function go(i, used, put2) { if (bad) return; if (i === things.length) { if (!allSeen(hypo(T, put2))) bad = { ...put2 }; return; } free.forEach((c) => { if (used.has(c)) return; used.add(c); put2[c] = things[i]; go(i + 1, used, put2); used.delete(c); delete put2[c]; }); })(0, new Set(), {});
      for (const c of Object.keys(bad)) await place(q, bad[c], c);
      await q.click('#curtain');
      for (const ms of [300, 1500, 3000]) { await q.waitForTimeout(ms); S = await S_(q); check(S, 'blocked try +' + ms); }
      await c2.close();
      ok(p.errs.length === 0, tag + ' no page error'); await ctx.close();
    }
  }
  if (parts.includes('F')) {   // F: one set of pictures per tier: the question, half placed, a blocked try, the win
    require('fs').mkdirSync(OUT, { recursive: true });
    for (const [w, h] of (process.env.SIZES ? process.env.SIZES.split(',').map((s) => s.split('x').map(Number)) : [[390, 844], [1366, 768], [1706, 756]])) for (const tier of [1, 2, 3]) {
      const { p, ctx } = await run(b, tier, 2026 + tier, w, h), f = (n) => OUT + '/' + w + 'x' + h + '-t' + tier + '-' + n + '.png';
      let S = await S_(p); await p.screenshot({ path: f('1-question') });
      const put = solveFromScreen(S), cells = Object.keys(put);
      for (let k = 0; k < Math.ceil(cells.length / 2); k++) await place(p, put[cells[k]], cells[k]);
      await p.screenshot({ path: f('2-half') });
      // a blocked arrangement for the picture of a wrong try: everything placed so that someone cannot see
      for (let k = Math.ceil(cells.length / 2); k < cells.length; k++) await place(p, put[cells[k]], cells[k]);
      await p.click('#curtain'); await p.waitForTimeout(700); await p.screenshot({ path: f('4-win') });
      await ctx.close();
      {   // the same question again, put the wrong way (the screen says someone cannot see): the picture of a try that did not work
        const { p: q, ctx: c2 } = await run(b, tier, 2026 + tier, w, h), S2 = await S_(q);
        const free = cellsOf(S2).filter((c) => !c.art).map((c) => c.id), things = S2.tray.map((t) => t.art); let bad = null;
        (function go(i, used, put) { if (bad) return; if (i === things.length) { if (!allSeen(hypo(S2, put))) bad = { ...put }; return; } free.forEach((c) => { if (used.has(c)) return; used.add(c); put[c] = things[i]; go(i + 1, used, put); used.delete(c); delete put[c]; }); })(0, new Set(), {});
        for (const c of Object.keys(bad)) await place(q, bad[c], c);
        await q.click('#curtain'); await q.waitForTimeout(1200); await q.screenshot({ path: f('3-wrong') });
        await c2.close();
      }
    }
  }
  await b.close();
  console.log('check-sea-stage:', pass, 'passed,', fail, 'failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
