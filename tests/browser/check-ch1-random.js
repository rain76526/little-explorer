// Browser check: the changing questions of chapter 1 (the four fruit levels, three tiers each).
// For every size (320x568, 375x667, 390x844, 568x320, 2000x1022) and each of the 12 (level x tier): the question is on the screen as the tier says,
// fits the screen without scrolling (cards 11 at most, the box not covering a card), is solved by what a child does (touch a card, touch a place), the
// green tick wins. At 390x844 also: "play again" brings another question; three wrong answers and "try again" keeps the same question; the replay
// button after the win does not change the question; a save of an old child (levels done, no records) comes in.
// The test setting window.__LE_QUESTION = { tier, seed } (never on the screen or in the address) fixes the tier and the seed.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] [ONLY=WxH] [LEVEL=n] node tests/browser/check-ch1-random.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[320, 568], [375, 667], [390, 844], [568, 320], [1366, 768], [2000, 1022]].filter((s) => !process.env.ONLY || process.env.ONLY === s[0] + 'x' + s[1]);
const LEVELS = [1, 2, 3, 4].filter((n) => !process.env.LEVEL || +process.env.LEVEL === n);
const ID = (n) => 'math.count.fruit.L' + n;

const saveFor = (n, withRecords) => {
  const levels = {};
  for (let k = 1; k < n; k++) levels[ID(k)] = { bestStars: 3, coinsEarned: 1 };
  return JSON.stringify({ schemaVersion: 8, coins: 10, stars: 0, records: [], furniture: [], placements: {}, levels, certificates: [], hero: { gender: 'girl', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, migration: null });
};

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(n, vp, q, save) {
    const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((a) => {
      window.__LE_NO_OPENING = true; window.__LE_QUESTION = a.q;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 40); } } });
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('explorer-v8', a.s); }
    }, { q, s: save || saveFor(n) });
    await p.goto(base); await p.waitForTimeout(800);
    await p.click('[data-place=math]', { force: true });
    await p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), ID(n), { timeout: 40000 });
    await p.waitForFunction(() => !document.getElementById('choices').inert && !document.getElementById('visual').inert, null, { timeout: 30000 }).catch(() => {});   // a child touches when the story is told
    await p.waitForTimeout(900);
    return p;
  }
  const info = (p) => p.evaluate(() => { const c = LE.levelInstances.current(lvl.levelId); return c && c.instance ? { key: c.instance.key, tier: c.instance.tier, cards: document.querySelectorAll('#choices [data-item]').length + document.querySelectorAll('#visual .slot [data-item]').length } : null; });
  const noScroll = (p) => p.evaluate(() => { const d = document.scrollingElement, st = document.querySelector('.scene-stage'); return [d.scrollWidth - innerWidth, st ? st.scrollHeight - st.clientHeight : 0]; });
  const covered = (p) => p.evaluate(() => { const dlg = document.querySelector('.scene-dialog'); if (!dlg) return []; const top = dlg.getBoundingClientRect().top; return [...document.querySelectorAll('#choices [data-item], #visual .slot')].filter((e) => e.offsetParent && e.getBoundingClientRect().bottom > top + 1).map((e) => e.getAttribute('data-item') || e.getAttribute('data-slot')); });
  // what a child does: take out what must not stay, then touch each card and its place
  const solve = (p) => p.evaluate(() => {
    const q = LE.levelInstances.current(lvl.levelId), place = {}, moves = [], used = new Set();
    q.slots.forEach((s) => { place[s.id] = []; });
    q.items.forEach((it) => { if (it.fixedIn) { place[it.fixedIn].push(it); used.add(it.id); } });
    const start = q.startIn || {};
    q.answer.forEach((c) => { if (c.type === 'kind-count') { let need = c.equals; q.items.forEach((it) => { if (need > 0 && it.kind === c.kind && !used.has(it.id)) { place[c.slot].push(it); used.add(it.id); need--; } }); } });
    q.answer.forEach((c) => { if (c.type === 'count' && c.kind !== undefined) { let have = place[c.slot].filter((it) => it.kind === c.kind).length; q.items.forEach((it) => { if (have < c.equals && it.kind === c.kind && !used.has(it.id)) { place[c.slot].push(it); used.add(it.id); have++; } }); } });
    const want = {}; Object.keys(place).forEach((s) => place[s].forEach((it) => { want[it.id] = s; }));
    // what is in the places now (the cards the question started with, as the game has them): keep what is right, take out what is not, then add
    const now = {}; round.view().slots.forEach((sl) => sl.items.forEach((i) => { now[i.id] = sl.id; }));
    const fixedNow = new Set(q.items.filter((it) => it.fixedIn).map((it) => it.id));
    Object.keys(now).forEach((id) => { if (!fixedNow.has(id) && !/^fixed-|^shelf-/.test(id) && want[id] !== now[id]) moves.push([id, null]); });
    Object.keys(want).forEach((id) => { if (now[id] !== want[id] && !fixedNow.has(id)) moves.push([id, want[id]]); });


    return moves;
  });
  // a touch where the thing is (as a finger does; no scrolling to it first)
  const tap = async (p, sel) => { const c = await p.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); if (!c) return false; await p.mouse.click(c[0], c[1]); return true; };
  async function play(p, moves) {
    for (const [id, slot] of moves) {
      await tap(p, '[data-item="' + id + '"]');
      if (slot && await p.evaluate((i) => held === i, id)) await tap(p, '[data-slot="' + slot + '"]');   // (one place takes the card at once; two or more: the card is held first)
      await p.waitForTimeout(120);
    }
  }
  const same = (a, c) => a && c && a.key === c.key;

  for (const vp of SIZES) {
    const tag = vp[0] + 'x' + vp[1];
    for (const n of LEVELS) for (const tier of [1, 2, 3]) {
      const T = tag + ' L' + n + ' tier ' + tier + ': ';
      const p = await open(n, vp, { tier, seed: 9100 + n * 37 + tier * 11 });
      const i0 = await info(p);
      chk(T + 'the question is of the tier asked for, 11 cards at most (' + (i0 && i0.cards) + ')', i0 && i0.tier === tier && i0.cards <= 11, i0);
      const sc = await noScroll(p);
      chk(T + 'fits the screen without scrolling', sc.every((v) => v <= 1), sc);
      chk(T + 'no card or place is under the dialogue box', (await covered(p)).length === 0, await covered(p));
      if (n === 2 && tier >= 2) {   // the pictures of the baskets: only the hanging tag is shown, big enough to tell (tag width, the picture on it is about 0.36 of that; the cut keeps 166 of the 512 px of the card)
        const tg = await p.evaluate(() => [...document.querySelectorAll('#visual .slot > .g img')].filter((e) => /basket-/.test(e.getAttribute('src') || '')).map((e) => { const r = e.getBoundingClientRect(); return { tag: Math.round(r.width * 166 / 512), clip: getComputedStyle(e).clipPath !== 'none' }; }));
        const need = vp[0] >= 1500 ? 72 : 66;
        chk(T + 'the basket tags are shown big (' + tg.map((x) => x.tag).join('/') + ' px; picture on it at least 24 px)', tg.length === (tier === 3 ? 3 : 2) && tg.every((x) => x.clip && x.tag >= need && x.tag * 0.36 >= 23.5), tg);
      }
      if (OUT) await p.screenshot({ path: OUT + '/ch1r-' + tag + '-L' + n + '-t' + tier + '.png' });
      const moves = await solve(p);
      await play(p, moves);
      await tap(p, '#done');
      const won = await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 20000 }).then(() => true, () => false);
      if (won) {   // after the win: the end panel (the two pictures), the finished work, and the ways on (next, again, the village) are all in the window and can be touched
        await p.waitForTimeout(1200);
        const e = await p.evaluate(() => {
          const vw = innerWidth, vh = innerHeight, inside = (r) => r.left >= -0.5 && r.top >= -0.5 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5;
          const shown = (el) => !!el && el.getClientRects().length > 0;   // (a fixed box has no offsetParent)
          const look = (el) => { if (!shown(el)) return { missing: true }; const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { inside: inside(r), hit: !!t && (t === el || el.contains(t)), w: Math.round(r.width), h: Math.round(r.height), at: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] }; };
          const vis = (q) => [...document.querySelectorAll(q)].filter(shown)[0];
          const box = document.querySelector('.storyend');
          return { box: box ? look(box) : { missing: true }, work: look(document.getElementById('visual')), next: look(vis('.ib-forward')), again: look(vis('.ib-again')), village: look(vis('.ib-map')) };
        });
        const okb = (x) => !x.missing && x.inside && x.hit && x.w >= 44 && x.h >= 44;
        chk(T + 'after the win: the end panel, the finished work, next, again and the village button are in the window and can be touched', !e.box.missing && e.box.inside && !e.work.missing && e.work.inside && okb(e.next) && okb(e.again) && okb(e.village), e);
      }
      if (!won && OUT) await p.screenshot({ path: OUT + '/ch1r-' + tag + '-L' + n + '-t' + tier + '-notwon.png' });
      chk(T + 'what a child does (' + moves.length + ' touches) wins', won, { moves, state: await p.evaluate(() => { try { const v = round.view(); return { tray: v.tray.length, slots: v.slots.map((s) => s.items.length), can: v.canComplete }; } catch (e) { return String(e); } }) });
      if (vp[0] === 390 && won) {
        // the replay button after the win does not change the question
        const rp = await p.$('.story-replay, #visual .story-replay, .dlg-ctl .ib-replay, .dlg-ctl button[data-replay]');
        if (rp) { await rp.click({ force: true }).catch(() => {}); await p.waitForTimeout(600); }
        chk(T + 'after the win the same question stays (replay does not change it)', same(i0, await info(p)), [i0, await info(p)]);
        // play again: another question
        await p.click('#choices .ib-again', { force: true }).catch(() => {});
        await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && !!document.querySelector('#choices [data-item]'), null, { timeout: 30000 }).catch(() => {});
        await p.waitForTimeout(900);
        const i1 = await info(p);
        chk(T + 'play again brings another question', i1 && !same(i0, i1), [i0, i1]);
      }
      await p.context().close();
    }
  }

  // three wrong answers, then "try again" keeps the same question (390x844, each level, tier 1)
  for (const n of LEVELS) {
    const T = '390x844 L' + n + ': ';
    const p = await open(n, [390, 844], { tier: 1, seed: 777 + n });
    const i0 = await info(p);
    for (let k = 0; k < 6; k++) {   // a wrong card into the first place (one that is not asked for; if the box has none, any card), then the tick; until the helper comforts
      if (await p.$('#visual .ib-retry, #choices .ib-retry')) break;
      const wrong = await p.evaluate(() => { const q = LE.levelInstances.current(lvl.levelId); const slot = q.slots[0].id; const kinds = new Set(q.answer.map((c) => c.kind).filter(Boolean)); const it = round.view().tray; const bad = it.filter((i) => !kinds.has(i.kind))[0] || it[0]; return bad ? [bad.id, slot] : null; });
      if (wrong) { await tap(p, '#choices [data-item="' + wrong[0] + '"]'); if (await p.evaluate((i) => held === i, wrong[0])) await tap(p, '[data-slot="' + wrong[1] + '"]'); await p.waitForTimeout(300); }
      await tap(p, '#done');
      await p.waitForTimeout(900);
    }
    const retry = await p.waitForSelector('#visual .ib-retry:not([disabled]), #choices .ib-retry:not([disabled])', { timeout: 15000 }).then((e) => e, () => null);
    chk(T + 'three wrong answers: the try-again button comes', !!retry);
    if (!retry) console.log('buttons', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('button')].filter((e) => e.offsetParent).map((e) => e.className + '|' + (e.getAttribute('aria-label') || e.textContent).slice(0, 8) + (e.disabled ? '|dis' : '')))), await p.evaluate(() => document.getElementById('feedback').textContent));
    if (retry) {
      await retry.click({ force: true });
      await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && !!document.querySelector('#choices [data-item]'), null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(900);
      chk(T + 'try again keeps the same question', same(i0, await info(p)), [i0, await info(p)]);
    }
    await p.context().close();
  }

  // an old child: levels done, no records, no new field in the save
  {
    const p = await open(4, [390, 844], undefined, saveFor(4));
    const i = await info(p);
    chk('an old save comes in; level 4 has a question (tier ' + (i && i.tier) + ' of 1 to 3, a level won long ago counts once)', i && i.tier >= 1 && i.tier <= 3, i);
    const keys = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('explorer-v8'))).sort());
    chk('the save has no new field', !keys.some((k) => /question|instance|tier|seed/i.test(k)), keys);
    await p.context().close();
  }

  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log('PASS', pass, ' FAIL', fail);
  process.exit(fail ? 1 : 0);
})();
