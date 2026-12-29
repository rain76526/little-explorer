'use strict';
// Browser check: chapter 6 (my home) in the real index.html, the save holds every chapter before it done (seed-all before('ch06')). Plays the four levels: the stage (door, chime) that shows what was done, the rhythm that is
// heard and lights the cards, a right answer, wrong ones (奶油's line, never "common.wrong"; level 1 has none), and the purple gem at the end.
// SHOTS=<dir> writes a screenshot of every level at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ch06.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SHOTS = process.env.SHOTS;
let pass = 0, fail = 0, pending = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const todo = chk;   // (these used to wait for the wiring; now every check is a real one)
const D = '2026-12-20T00:00:00.000Z', TASK = 'home.make-together';
const SIZES = process.env.ONLY ? [process.env.ONLY.split('x').map(Number)] : [[320, 568], [390, 844], [568, 320], [1024, 768]];   // ONLY=WxH: one size (the four can run side by side)
const lv = (t) => [1, 2, 3, 4].reduce((o, n) => Object.assign(o, { [t + '.L' + n]: { bestStars: 1, coinsEarned: 1 } }), {});
const WRONG = { 2: '先看看輪廓，再找一樣的形狀放進去。', 3: '先聽一遍，再跟著聲音慢慢做。', 4: '先留出走路的地方，再把家具和裝飾放好。' };
const RIGHT = { 1: ['door-blue', 'pattern-star'], 2: ['circle-1', 'triangle-1', 'line-1', 'circle-2', 'triangle-2'], 3: ['drum-1', 'bell-1', 'clap-1', 'bell-2'], 4: ['table', 'chair', 'decor-1'] };
const COUNT = { 1: 6, 2: 5, 3: 3, 4: 2 };   // level 3: the cards of one kind are one stack (three stacks); level 4: the table and the chair already stand in the places (two decorations are left in the tray)

// One window size, in a browser of its own. The sizes run side by side (see the end of the file), so the whole file takes as long as the slowest size.
const errs = [];
async function runSize(b, w, h) {
  {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(tag + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(tag + m.text()); });
    await p.addInitScript(() => {
      window.__LE_NO_OPENING = true; window.__said = [];
      window.__clip = [];
      setInterval(() => { const e = document.querySelector('.dlg-text'), d = document.querySelector('.scene-dialog'); if (!e || !d || !e.textContent.trim()) return; const r = d.getBoundingClientRect(), t = e.getBoundingClientRect();
        const rg = document.createRange(); rg.selectNodeContents(e); const rr = rg.getClientRects(), lb = rr.length ? rr[rr.length - 1].bottom : t.bottom, l3 = /^請聽這段節奏/.test(e.textContent), cy = rr.length ? (rr[0].top + rr[rr.length - 1].bottom) / 2 : 0,
          // the stitched seams of the frame lie 17 px from the box's top and bottom edge (measured on the picture: dashes at 47-50 and 204-208 of 256 rows, drawn at a third of their size); the ink of one line is about 14 px high
          tight = innerHeight < 450 && ((rr.length === 1 && (cy - 6.5 - (r.top + 16.7) < 4 || r.bottom - 17.3 - (cy + 6.5) < 4)) || (l3 && rr.length > 1));   // one line: 4 px or more from both seams; level 3 never has two lines (one sentence to a page)   // two lines: the second ends 12 px above the box's edge (the stitched seam is 8 px in)
        const cut = e.scrollHeight > e.clientHeight + 1 || t.bottom > r.bottom + 1 || r.bottom > innerHeight + 1 || tight; const m = e.textContent.slice(0, 24) + ' ' + e.scrollHeight + '>' + e.clientHeight + ' n' + rr.length + ' top' + Math.round(cy - r.top) + ' bot' + Math.round(r.bottom - cy) + ' box ' + Math.round(r.top) + '-' + Math.round(r.bottom) + '/' + innerHeight;
        if (cut && !window.__clip.includes(m)) window.__clip.push(m); }, 80);
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 120); } } });
    });
    await p.addInitScript((raw) => { if (!sessionStorage.getItem('__seed')) { sessionStorage.setItem('__seed', '1'); localStorage.setItem('explorer-v8', raw); } }, require('../helpers/seed-all.js').before('ch06'));   // chapters 1 to 5 are done: chapter 6 is the one of the day
    await p.goto(base); await p.waitForTimeout(1200);
    let stopped = false;
    let blocked = 0;   // taps a real finger could not make (another layer covers the card): the layout is explorer's; the check goes on with a script click and reports it
    const covered = [];
    const tap = async (sel) => { try { await p.click(sel, { timeout: 2500 }); } catch (e) { blocked++; covered.push(sel + ' ' + String(e.message).split('\n').filter((x) => /intercepts/.test(x))[0]); await p.evaluate((q) => document.querySelector(q).click(), sel); } };
    const hit = async (h, position) => { if (!position && await h.evaluate((x) => !!(x.closest && x.closest('[data-slot]') && !x.closest('#choices')))) position = { x: 6, y: 6 };   // a card in a place: the corner (the door's middle belongs to another place)
      const hops = await h.evaluate((x) => x.classList.contains('story-replay'));   // the big speaker hops (never 'stable' for the test): a real finger does not care
      try { await h.click(Object.assign({ timeout: 2500 }, position ? { position } : {}, hops ? { force: true } : {})); } catch (e) { blocked++; covered.push('hit ' + (String(e.message).split('\n').filter((x) => /intercepts/.test(x))[0] || String(e.message).split('\n').slice(0, 3).join(' | '))); await h.evaluate((x) => x.click()); } };
    const said = () => p.evaluate(() => window.__said.slice());
    const clear = () => p.evaluate(() => { window.__said.length = 0; LE.sfx.log.length = 0; });
    const shot = async (n, s) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/ch06-L' + n + (s ? '-' + s : '') + '-' + w + 'x' + h + '.png' }); } };
    const startedLevel = (n) => p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
    // a stack shows only its top card: the card to tap is the first one of its kind
    const cardSel = async (id) => ((await p.$('#choices .opt.stack')) ? '#choices [data-item^="' + id.replace(/-\d+$/, '') + '-"]' : '#choices [data-item="' + id + '"]');
    async function fill(order, inSlots) {   // put the pictures in the slots in this order (a single slot: the picture goes in at once)
      for (let k = 0; k < order.length; k++) {
        const before = await p.$$eval('#visual [data-slot] [data-item]', (a) => a.length);
        await tap(await cardSel(order[k])); await p.waitForTimeout(120);
        if (!inSlots) continue;
        if ((await p.$$eval('#visual [data-slot] [data-item]', (a) => a.length)) === before) { await p.evaluate((i) => document.querySelectorAll('#visual [data-slot]')[i].click(), k); await p.waitForTimeout(200); }
      }
    }
    async function clearSlots() { for (let i = 0; i < 8; i++) { const el = await p.$('#visual [data-slot] [data-item]'); if (!el) break; await hit(el, { x: 6, y: 6 }); await p.waitForTimeout(200); } }
    async function attempt(order, into) { await clear(); if (into) await fillInto(order, into); else await fill(order, true); await tap('#done'); await p.waitForTimeout(900); return said(); }
    async function fillInto(order, into) {   // level 4: each picture goes to the named slot
      for (let k = 0; k < order.length; k++) {
        const there = await p.$('#visual [data-item="' + order[k] + '"]');   // level 4: the table and the chair start in the way; one tap takes it out
        if (there) { await hit(there, { x: 6, y: 6 }); await p.waitForTimeout(200); }
        await tap(await cardSel(order[k])); await p.waitForTimeout(120); await tap('#visual [data-slot="' + into[k] + '"]'); await p.waitForTimeout(200);
      }
    }
    const hook = async () => true;   // round-ui puts the stage up itself

    chk(tag + 'the chapter is registered with its four levels', await p.evaluate(() => !!(LE.stories && LE.stories.story('home.safe-room') && LE.levels.has('home.make-together.L4') && LE.ch06Ui)));
    await p.click('[data-place=home]');   // chapter 6's turn: the home place tells its story
    for (let n = 1; n <= 4; n++) {
      await startedLevel(n);
      const entry = await said();
      if (n === 1) chk(tag + 'L1: 奶油 tells the story first (' + entry.length + ' lines said)', entry.some((t) => /這是你和我的家/.test(t)), entry.slice(0, 3));
            await p.waitForTimeout(400);
      const hooked = await hook(n);
      await shot(n, 'start');
      if (process.env.GEO && n === +process.env.GEO) console.log('GEO', JSON.stringify(await p.evaluate(() => { const o = {}; const add = (k, q) => { document.querySelectorAll(q).forEach((e, i) => { const r = e.getBoundingClientRect(); o[k + i] = [r.left, r.top, r.right, r.bottom].map(Math.round); }); }; add('stage', '#scene-stage'); add('visual', '#visual'); add('slot', '#visual .slot'); add('choices', '#choices'); add('opt', '#choices .opt'); add('spk', '#choices .opt button:not(.item)'); add('tag', '.dlg-name'); add('dlg', '.scene-dialog'); add('done', '#done'); return o; })));
      {   // the name tag of 奶油 covers none of the cards, speakers or buttons above the dialogue box
        const ov = await p.evaluate(() => { const t = document.querySelector('.dlg-name'); if (!t) return []; const a = t.getBoundingClientRect();
          return [...document.querySelectorAll('#choices *, #visual .story-replay, #visual [data-item] img, #done')].filter((e) => e.offsetParent && e.getBoundingClientRect().width > 8 && (e.matches('button,.opt,.item,.speak,[data-speak],#done') || e.closest('button'))).map((e) => { const b = e.getBoundingClientRect(); return { e: (e.className || e.tagName) + '', inSlot: !!e.closest('#visual [data-slot]'), ov: Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) }; }).filter((x) => x.ov > (x.inSlot ? 300 : 4)); });   // (a picture in the room has a clear border of its own: its box may touch the tag, what is drawn may not)
        chk(tag + 'L' + n + ': the name tag of 奶油 covers no card, speaker or button', ov.length === 0, ov.slice(0, 3));
      }
      {   // the words of the dialogue box are never cut (a second line is seen whole): watched all the time by the page (see the init script)
        await p.waitForTimeout(2500);
        const clipped = await p.evaluate(() => { const c = window.__clip.slice(); window.__clip.length = 0; return c; });
        chk(tag + 'L' + n + ': no sentence in the dialogue box is cut off (its text fits its box, the box is on the screen)', clipped.length === 0, clipped.slice(0, 3));
      }
      // the stage: what the child did is on the picture
      if (n === 1) {
        const door = await p.$('.ch06-stage.ch06-door');
        const bb = door && await door.boundingBox();
        chk(tag + 'L1: the door is on the screen, the picture of the door at least 150 px wide when the screen is 390 wide (the box is the door)', !!bb && (w < 390 || h < 400 || bb.width >= 150) && bb.width >= (h < 400 ? 70 : 100), bb);
        await tap('#choices [data-item="door-blue"]'); await p.waitForTimeout(500);
        chk(tag + 'L1: a colour card puts that colour on the door', (await p.locator('.ch06-door-color').count()) === 1 && /door-blue/.test(await p.getAttribute('.ch06-door-color', 'src') || ''));
        await shot(1, 'colour');
        await tap('#choices [data-item="pattern-star"]'); await p.waitForTimeout(500);
        chk(tag + 'L1: a pattern card hangs on the door', (await p.locator('.ch06-door-pattern').count()) === 1 && /pattern-star/.test(await p.getAttribute('.ch06-door-pattern', 'src') || ''));
        await shot(1, 'both');
        // changing the mind: another colour replaces the first
        await tap('#choices [data-item="door-yellow"]'); await p.waitForTimeout(500);
        chk(tag + 'L1: another colour replaces the first', /door-yellow/.test(await p.getAttribute('.ch06-door-color', 'src') || ''));
        await clearSlots();
        chk(tag + 'L1: a colour card goes only to the colour place, a pattern card to the pattern place (no wrong answer is possible)', await p.evaluate(() => { const r = LE.round.createRound(lvl, { seed: 1 }); return JSON.stringify(r.targetsFor('door-red')) === '["color"]' && JSON.stringify(r.targetsFor('pattern-wood')) === '["pattern"]'; }));
      }
      if (n === 2) {
        const pl = await p.evaluate(() => { const pe = document.querySelector('.ch06-plate'), sh = document.querySelector('.ch06-shadow'); if (!pe || !sh) return null;
          const lum = (c) => { const v = c.match(/[\d.]+/g).map(Number).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
          const bg = getComputedStyle(pe).backgroundColor, op = +getComputedStyle(sh).opacity, f = getComputedStyle(sh).filter;   // the shadow is the picture made black (brightness 0) at that opacity over the board
          const L1 = lum(bg), k = /brightness\(0\)/.test(f) ? 0 : 1, Ls = op * 0 + (1 - op) * L1;   // black over the board: (1 - opacity) of the board's light
          const pb = pe.getBoundingClientRect(), st = document.querySelector('.ch06-stage').getBoundingClientRect(), cs = [...document.querySelectorAll('.ch06-shadow,.ch06-hung')].map((e) => e.getBoundingClientRect());
          return { bg, op, f, ratio: (L1 + 0.05) / (Ls + 0.05), k, cover: pb.width >= st.width - 12 && pb.height >= st.height - 8, piecesOnBoard: cs.every((r) => r.left >= pb.left && r.right <= pb.right && r.bottom <= pb.bottom + 1) }; });
        chk(tag + 'L2: the chime hangs on a cream board that covers the whole stage; every shadow lies on it', !!pl && /255, 246, 220/.test(pl.bg) && pl.cover && pl.piecesOnBoard, pl);
        chk(tag + 'L2: a shadow is a dark outline on the board: contrast 3:1 or more', !!pl && pl.k === 0 && pl.ratio >= 3, pl);
        chk(tag + 'L2: the chime shows five shadows', (await p.locator('.ch06-stage.ch06-chime .ch06-shadow').count()) === 5, await p.locator('.ch06-stage.ch06-chime img').count());
        await fill(['triangle-1'], true); await p.waitForTimeout(500);
        chk(tag + 'L2: a part hangs where it is put; four shadows stay', (await p.locator('.ch06-hung').count()) === 1 && (await p.locator('.ch06-shadow').count()) === 4, await p.evaluate(() => ({ state: document.querySelector('.ch06-stage') && document.querySelector('.ch06-stage').dataset.state, placed: [...document.querySelectorAll('#visual [data-slot] [data-item]')].map((e) => e.dataset.item) })));
        await clearSlots(); await p.waitForTimeout(400);
        chk(tag + 'L2: taken out again, the shadow is back', (await p.locator('.ch06-hung').count()) === 0);
      }
      if (n === 3) {
        const btn = await p.$('[data-replay="ch06-rhythm"]');
        {   // the big speaker above is the start of the level: 64 px or more, above the first place (or left of it on a short wide screen), hops until pressed
          const g = await p.evaluate(() => { const b = document.querySelector('[data-replay="ch06-rhythm"]'), slots = [...document.querySelectorAll('#visual [data-slot]')].map((e) => e.getBoundingClientRect()); if (!b || !slots.length) return null; const r = b.getBoundingClientRect();
            const small = [...document.querySelectorAll('#choices button')].map((e) => e.getBoundingClientRect().width).filter((x) => x < 63);
            return { w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, above: r.bottom <= slots[0].top + 2, left: r.right <= slots[0].left + 2, mid: (slots[0].left + slots[slots.length - 1].right) / 2, first: slots[0].left, anim: getComputedStyle(b).animationName, heard: document.getElementById('visual').dataset.heard, smallMax: Math.max.apply(null, small.concat([0])) }; });
          chk(tag + 'L3: the big speaker is 64 px or more, bigger than the small ones under the cards', !!g && g.w >= 63.5 && g.h >= 63.5 && g.w > g.smallMax, g);
          chk(tag + 'L3: it stands above the first place in the middle of the row (or left of the first place on a short wide screen)', !!g && ((g.above && Math.abs(g.cx - g.mid) <= 24) || (g.left && h < 450)), g);
          chk(tag + 'L3: it hops while the child has not pressed it', !!g && g.heard === '0' && g.anim === 'ch06hop', g);
        }
        await p.waitForTimeout(3500);   // the rhythm of the opening is over
        chk(tag + 'L3: the rhythm is heard by itself when the level opens (replay.auto)', (await p.evaluate(() => LE.sfx.log.filter((x) => /beat/.test(x)).length)) >= 4);
        chk(tag + 'L3: the speaker button is there', !!btn);
        if (btn) {
          await p.waitForTimeout(3500);   // the rhythm of the opening is over
          await clear(); await hit(btn);
          chk(tag + 'L3: pressed once, it stops hopping', await p.evaluate(() => document.getElementById('visual').dataset.heard === '1' && getComputedStyle(document.querySelector('[data-replay="ch06-rhythm"]')).animationName === 'none'));
          await p.waitForFunction(() => LE.sfx.log.filter((x) => /beat/.test(x)).length >= 4, null, { timeout: 15000 }).catch(() => {});
          const log = await p.evaluate(() => LE.sfx.log.filter((x) => /beat/.test(x)));
          chk(tag + 'L3: the speaker plays drum, bell, clap, bell', JSON.stringify(log.slice(0, 4)) === '["sfx.beat.drum","sfx.beat.bell","sfx.beat.clap","sfx.beat.bell"]', log);
        }
        // the cards light with the beats
        await clear(); await p.evaluate(() => { window.__lit = []; new MutationObserver((ms) => ms.forEach((m) => { if (m.target.classList && m.target.classList.contains('beat')) window.__lit.push(m.target.dataset.item); })).observe(document.body, { attributes: true, attributeFilter: ['class'], subtree: true }); LE.ch06Ui.playRhythm(lvl, {}); });
        await p.waitForTimeout(3500);
        const lit = await p.evaluate(() => window.__lit);
        chk(tag + 'L3: the cards light one by one with the beats (drum, bell, clap, bell; the bell stack twice)', lit.length === 4 && /^drum/.test(lit[0]) && /^bell/.test(lit[1]) && /^clap/.test(lit[2]) && /^bell/.test(lit[3]) && lit[1] === lit[3], lit);   // the two bells are one stack: its top card lights twice
        chk(tag + 'L3: the cards of one kind are one stack (stackSame)', (await p.locator('#choices .opt.stack').count()) === 3);
      }
      if (n === 4) {
        const st0 = await p.evaluate(() => ({ table: !!document.querySelector('#visual [data-slot="doorway"] [data-item="table"]'), chair: !!document.querySelector('#visual [data-slot="walkway"] [data-item="chair"]'), ready: round.view().canComplete, tray: [...document.querySelectorAll('#choices [data-item]')].map((e) => e.dataset.item) }));
        chk(tag + 'L4: it opens as the story says: the table stands in the doorway, the chair in the path, two decorations wait in the tray', st0.table && st0.chair && st0.tray.length === 2 && st0.tray.every((x) => /^decor/.test(x)), st0);
        chk(tag + 'L4: the green tick is not ready at the start', st0.ready === false, st0);
        {   // the showing hand: after 10 s without a touch it takes the furniture in the way and slides over the other floor places, and stays at none
          const lit = await p.waitForFunction(() => document.querySelector('.hint-hand') && document.querySelector('#visual [data-item="table"].demo-lit') && document.querySelector('#visual .slot.demo-hop'), null, { timeout: 16000 }).then(() => true, () => false);
          const hop = lit ? await p.evaluate(() => [...document.querySelectorAll('#visual .slot.demo-hop')].map((e) => e.dataset.slot)) : [];
          chk(tag + 'L4: with no touch the hand takes the table (touch the furniture) and every floor place with room lights and hops', lit && hop.includes('room') && hop.includes('walkway') && hop.includes('doorway'), { lit, hop });
          await p.mouse.click(2, 2); await p.waitForTimeout(300);
        }
        // a card in hand: the doorway, the path and the room all light up and hop; the room is one big floor area
        await tap('#choices [data-item="decor-1"]'); await p.waitForTimeout(500);
        const gl = await p.evaluate(() => { const stg = document.querySelector('.ch06-stage').getBoundingClientRect(); const t = [...document.querySelectorAll('#visual .slot.target')];
          return { n: t.length, ids: t.map((e) => e.dataset.slot), anim: t.map((e) => getComputedStyle(e, '::after').animationName), rb: t.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round((r.top - stg.top) / stg.height * 100)]; }), room: (() => { const r = document.querySelector('#visual [data-slot="room"]').getBoundingClientRect(); return { share: r.width * r.height / (stg.width * stg.height), top: (r.top - stg.top) / stg.height }; })() }; });
        chk(tag + 'L4: holding a card the doorway, the path and the room all show a frame that hops', gl.n === 3 && gl.anim.every((a) => a === 'ch06hop'), gl);
        chk(tag + 'L4: the room frame is one big floor area (a tenth of the picture or more, on the floor half)', gl.room.share >= 0.1 && gl.room.top >= 0.46, gl.room);
        await shot(4, 'held');
        await tap('#visual [data-slot="room"]'); await p.waitForTimeout(300);
        chk(tag + 'L4: a decoration only (nothing moved) is not ready yet', (await p.evaluate(() => round.view().canComplete)) === false);
        const tb = await p.$('#visual [data-item="table"]'); if (tb) { await hit(tb, { x: 6, y: 6 }); await p.waitForTimeout(300); }
        chk(tag + 'L4: something moved and a decoration put down: the tick is ready (a wrong arrangement still gets its hint)', (await p.evaluate(() => round.view().canComplete)) === true);
        chk(tag + 'L4: the tick can be pressed but does not glow (the places are not all full)', await p.evaluate(() => !document.getElementById('done').classList.contains('done-ready')));
      }
      await shot(n);
      const geo = await p.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
        return { iw: innerWidth, ih: innerHeight, items: [...document.querySelectorAll('#choices [data-item]')].map(r), slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')) }; });
      const inside = (g) => g.l >= -1 && g.t >= -1 && g.r <= geo.iw + 1 && g.b <= geo.ih + 1;
      todo(tag + 'L' + n + ': every picture, slot and the done button is on the screen, 44 px or more', geo.items.concat(geo.slots, [geo.done]).every((g) => inside(g) && g.w >= 44 && g.h >= 44), geo.items.concat(geo.slots).filter((g) => !(inside(g) && g.w >= 44 && g.h >= 44)));
      chk(tag + 'L' + n + ': the cards are ' + COUNT[n] + ' pictures', geo.items.length === COUNT[n], geo.items.length);
      todo(tag + 'L' + n + ': the cards are big enough to see (three cards: picture 72 px wide at 320, 96 at 390, 150 at 1024, 60 at 568x320; four to six: 56, 72, 72, 56)', await p.evaluate((need) => { const w = innerWidth, many = document.querySelectorAll('#choices [data-item]').length > 3, min = innerHeight < 400 ? (many ? 56 : 60) : w >= 1000 ? (many ? 72 : 150) : w >= 380 ? (many ? 72 : 96) : (many ? 56 : 72); return [...document.querySelectorAll('#choices [data-item] img')].every((i) => i.getBoundingClientRect().width >= min); }));
      if (n >= 2 && n < 4) {   // a card in hand: the places it can go to light up
        const first = { 2: 'triangle-1', 3: 'drum-1', 4: 'decor-1' }[n];
        await tap(await cardSel(first)); await p.waitForTimeout(500); await shot(n, 'held');
        if (n === 2) {   // the frames of the chime: each lies on its own shadow, none on another, the inside is clear (line and glow only), 44 px or more
          const fr = await p.evaluate(() => { const sl = [...document.querySelectorAll('#visual .slot.target')], rs = sl.map((e) => e.getBoundingClientRect()); let over = 0;
            for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (rs[i].left < rs[j].right - 0.6 && rs[j].left < rs[i].right - 0.6 && rs[i].top < rs[j].bottom - 0.6 && rs[j].top < rs[i].bottom - 0.6) over++;
            const sh = sl.map((e) => { const im = document.querySelector('.ch06-shadow[data-part="' + e.dataset.slot + '"]'); if (!im) return false; const a = im.getBoundingClientRect(), b = e.getBoundingClientRect(); const cx = a.left + a.width / 2, cy = a.top + a.height / 2; return cx > b.left && cx < b.right && cy > b.top && cy < b.bottom; });
            const cs = sl.map((e) => getComputedStyle(e, '::after'));
            return { n: sl.length, over, small: Math.min.apply(null, rs.map((r) => Math.min(r.width, r.height))), onShadow: sh.every(Boolean), clear: cs.every((c) => c.backgroundImage === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(c.backgroundColor)), anim: cs.map((c) => c.animationName) }; });
          chk(tag + 'L2: holding a card the five frames hop, 44 px or more, each lies on its own shadow, none overlaps another', fr.n === 5 && fr.over === 0 && fr.small >= 43.9 && fr.onShadow && fr.anim.every((a) => a === 'ch06hop'), fr);
          chk(tag + 'L2: the frames are only a line and a glow (nothing fills them, the shadows stay dark)', fr.clear, fr);
        }
        await tap(await cardSel(first)); await p.waitForTimeout(300);
        if (await p.$('#choices .item.held')) { await tap('#choices .item.held'); await p.waitForTimeout(300); }
      }
      // wrong answers (level 1 has none)
      if (n >= 2) {
        const bad = { 2: [['triangle-1', 'circle-1', 'line-1', 'circle-2', 'triangle-2'], ['circle-1', 'triangle-1', 'circle-2', 'line-1', 'triangle-2'], ['line-1', 'triangle-1', 'circle-1', 'circle-2', 'triangle-2']],
          3: [['bell-1', 'drum-1', 'clap-1', 'bell-2'], ['drum-1', 'bell-1', 'bell-2', 'clap-1'], ['clap-1', 'bell-1', 'drum-1', 'bell-2']], 4: [['table', 'chair', 'decor-1'], ['table', 'chair', 'decor-1'], ['table', 'chair', 'decor-1']] }[n];
        const into4 = [['doorway', 'room', 'room'], ['room', 'walkway', 'room'], ['room', 'room', 'walkway']];
        const s1 = await attempt(bad[0], n === 4 ? into4[0] : null);
        chk(tag + 'L' + n + ': a wrong answer says 奶油\'s line "' + WRONG[n] + '"', s1.includes(WRONG[n]) && !s1.some((t) => /再試試看|還不對/.test(t)), s1);
        await clearSlots();
        const s2 = await attempt(bad[1], n === 4 ? into4[1] : null);
        chk(tag + 'L' + n + ': another wrong answer: the same line', s2.includes(WRONG[n]), s2);
        await clearSlots();
        const s3 = await attempt(bad[2], n === 4 ? into4[2] : null);
        chk(tag + 'L' + n + ': the third different mistake: 沒關係，我們再試一次。', s3.includes('沒關係，我們再試一次。'), s3);
        await p.waitForTimeout(600);
        const rt = await p.$('.ib-retry');
        chk(tag + 'L' + n + ': after the comfort sentence the retry button is there, 48 px or more', !!rt && (await rt.boundingBox()).width >= 48, !!rt);
        if (rt) { await hit(rt); await startedLevel(n); await p.waitForTimeout(500); await hook(n); }
      }
      // the right answer
      await clear();
      if (n === 4) await fillInto(RIGHT[4], ['room', 'room', 'room']); else await fill(RIGHT[n], true);
      if (n === 4) {   // the furniture stands on the floor, inside the picture, none on another
        const fl = await p.evaluate(() => { const stg = document.querySelector('.ch06-stage').getBoundingClientRect(); const its = [...document.querySelectorAll('#visual [data-slot] [data-item] img, #visual [data-slot] [data-item] svg')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });
          let over = 0; for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) if (its[i].l < its[j].r - 1 && its[j].l < its[i].r - 1 && its[i].t < its[j].b - 1 && its[j].t < its[i].b - 1) over++;
          return { n: its.length, floor: its.every((x) => x.t >= stg.top + stg.height * 0.45 && x.b <= stg.bottom + 1 && x.l >= stg.left - 1 && x.r <= stg.right + 1), over, small: Math.min.apply(null, its.map((x) => Math.min(x.r - x.l, x.b - x.t))), its: its.map((x) => [x.l, x.t, x.r, x.b].map(Math.round)), stg: [stg.left, stg.top, stg.right, stg.bottom].map(Math.round), room: (() => { const r = document.querySelector('#visual [data-slot="room"]').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })(), inRoom: (() => { const r = document.querySelector('#visual [data-slot="room"]').getBoundingClientRect(); return its.every((x) => x.l >= r.left - 1 && x.r <= r.right + 1 && x.t >= r.top - 1 && x.b <= r.bottom + 1); })(), itemBox: [...document.querySelectorAll('#visual [data-slot="room"] [data-item]')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }) }; });
        chk(tag + 'L4: three things placed: each stands on the floor part of the picture, none overlaps another, none smaller than ' + (h < 400 ? 48 : w < 340 ? 52 : 64) + ' px, all inside the room frame', fl.n === 3 && fl.floor && fl.over === 0 && fl.small >= (h < 400 ? 48 : w < 340 ? 52 : 64) && fl.inRoom, fl);
      }
      await p.waitForTimeout(400); await shot(n, 'placed');
      if (+process.env.STOPAT === n) { stopped = true; break; }   // STOPAT=<level>: only the shots up to that level
      if (n === 1) {   // the door and the star keep their shape on every screen (a square picture is drawn square; 3% at most)
        const sh = await p.evaluate(() => ['.ch06-door-base', '.ch06-door-pattern'].map((q) => { const e = document.querySelector(q); const r = e && e.getBoundingClientRect(); return r ? r.width / r.height : null; }));
        chk(tag + 'L1: the door and the pattern are not stretched (width / height within 3% of 1)', sh.every((x) => x !== null && Math.abs(x - 1) < 0.03), sh);
      }
      if (n === 2) chk(tag + 'L2: all five parts hang on the chime', (await p.locator('.ch06-hung').count()) === 5);
      const tClick = Date.now(); await tap('#done'); await p.waitForTimeout(n === 1 ? 900 : 1200);
      const early = n === 1 ? await said() : null;   // level 1: the finished door stays 1.5 s before 奶油 speaks
      if (n === 1) await p.waitForFunction(() => window.__said.length > 0, null, { timeout: 12000 }).catch(() => {});
      const spokeAt = Date.now() - tClick;
      await p.waitForTimeout(n === 1 ? 2500 : 0);
      const sr = await said();
      const st = await p.evaluate((t) => ({ lv: state.levels[t] || null, stars: state.stars }), TASK + '.L' + n);
      chk(tag + 'L' + n + ': the right answer is recorded and the story says its ending', !!st.lv && sr.length > 0, { st, sr });
      if (n === 1) todo(tag + 'L1: 奶油 says the colour the child chose (completeBy)', sr.some((t) => /家門變成藍色了/.test(t)), sr);
      if (n === 1) chk(tag + 'L1: the finished door stays 1.5 s before 奶油 speaks (nothing said at 0.9 s, first word after 1.4 s)', early.length === 0 && spokeAt >= 1400, { early, spokeAt });
      if (n === 2) { await p.waitForFunction(() => LE.sfx.log.filter((x) => /beat.bell/.test(x)).length >= 3, null, { timeout: 15000 }).catch(() => {}); chk(tag + 'L2: the chime rings three times after the win (afterWin ch06-chime)', (await p.evaluate(() => LE.sfx.log.filter((x) => /beat.bell/.test(x)).length)) >= 3); }
      const fw = await p.waitForSelector('.ib-forward', { timeout: 30000 }).catch(() => null);
      chk(tag + 'L' + n + ': after the win the two picture buttons are there (again / forward), 48 px or more', !!fw && (await fw.boundingBox()).width >= 44, !!fw);
      if (n === 4) {
        const early = await p.waitForSelector('#gem-ceremony', { timeout: 6000 }).catch(() => null);
        if (!early && fw) { try { await fw.click({ timeout: 2500 }); } catch (e) { blocked++; await fw.evaluate((x) => x.click()); } };
      } else if (fw) { try { await fw.click({ timeout: 2500 }); } catch (e) { blocked++; await fw.evaluate((x) => x.click()); } };
      if (n < 4) {
        const ok = await p.waitForFunction((id) => lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + (n + 1), { timeout: 40000 }).then(() => true, () => false);
        if (!ok) { const bt = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className)); chk(tag + 'L' + n + ' -> L' + (n + 1) + ': the story goes on', false, bt); break; }
      }
    }
    if (stopped) { await ctx.close(); return; }
    // the end of the chapter: the ceremony of the purple gem
    const seen = []; const t0 = Date.now();
    while (Date.now() - t0 < 60000) { const x = await p.evaluate(() => { const e = document.getElementById('gem-ceremony'); return e ? e.dataset.beat : null; }); if (x && seen[seen.length - 1] !== x) seen.push(x); if (!x && seen.length) break; await p.waitForTimeout(250); }
    chk(tag + 'the purple gem ceremony plays: give, take, set', seen.join() === 'give,take,set', seen);
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v9')));
    chk(tag + 'the creative gem is held; the ceremony is marked done', !!(fin.gems && fin.gems.creative) && !!(fin.story.chapters.ch06 && fin.story.chapters.ch06.mainlineCeremonyDone), { gems: Object.keys(fin.gems || {}), ch: fin.story.chapters });
    todo(tag + 'every card and slot can be tapped by a finger (nothing covers it)', blocked === 0, blocked + ' taps ' + JSON.stringify(covered.slice(0, 4)) + ' were covered');
    await ctx.close();
  }
  // ---- my home always opens: before chapter 6's turn the room, in its turn the story (with a way to the room), after it the room (with a way to play again)
  {
    const seeds = require('../helpers/seed-all.js');
    const open = async (raw) => {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage();
      p.on('pageerror', (e) => errs.push('entry ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('entry ' + m.text()); });
      await p.addInitScript(() => { window.__LE_NO_OPENING = true; });
      await p.addInitScript((r) => { if (!sessionStorage.getItem('__seed')) { sessionStorage.setItem('__seed', '1'); localStorage.setItem('explorer-v8', r); } }, raw);
      await p.goto(base); await p.waitForTimeout(1200); return { ctx, p };
    };
    const scene = (p) => p.evaluate(() => (LE.scene.active() ? LE.scene.area() : null));
    // before its turn (chapter 3 is the one of the day)
    let { ctx, p } = await open(seeds.before('ch03'));
    await p.click('[data-place=home]'); await p.waitForTimeout(1500);
    chk('entry: before chapter 6 the home place opens the room, with no top-bar buttons of the chapter', (await scene(p)) === 'home' && (await p.locator('#ch06-home-btn, #ch06-replay-btn').count()) === 0, await scene(p));
    await ctx.close();
    // in its turn
    ({ ctx, p } = await open(seeds.before('ch06')));
    await p.click('[data-place=home]'); await p.waitForTimeout(2500);
    chk('entry: in chapter 6\'s turn the home place tells the story at the door', (await scene(p)) === 'homedoor');
    const hb = await p.$('#ch06-home-btn'); const hbb = hb && await hb.boundingBox();
    chk('entry: the top bar has a "my home" button, 48 px or more, with a picture', !!hbb && hbb.width >= 48 && hbb.height >= 48 && (await hb.$('img')) !== null, hbb);
    await hb.click(); await p.waitForTimeout(1500);
    chk('entry: that button opens the room', (await scene(p)) === 'home');
    await p.evaluate(() => welcome()); await p.waitForTimeout(600);
    await p.click('[data-place=home]'); await p.waitForTimeout(2500);
    chk('entry: coming back through the home place goes on with the story (same first level)', (await scene(p)) === 'homedoor');
    await ctx.close();
    // after it
    ({ ctx, p } = await open(seeds.SAVE));
    await p.click('[data-place=home]'); await p.waitForTimeout(1500);
    const rb = await p.$('#ch06-replay-btn'); const rbb = rb && await rb.boundingBox();
    chk('entry: after chapter 6 the home place opens the room, with a "play again" button, 48 px or more', (await scene(p)) === 'home' && !!rbb && rbb.width >= 48 && rbb.height >= 48, { sc: await scene(p), rbb });
    if (rb) { await rb.click(); await p.waitForTimeout(3500); chk('entry: that button plays chapter 6 again from the door', (await scene(p)) === 'homedoor'); }
    await ctx.close();
  }
}

(async () => {
  await Promise.all(SIZES.map(async ([w, h]) => {
    const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
    try { await runSize(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran to the end (' + String(e.message).replace(/\s+/g, ' ').slice(0, 200) + ')', false); }
    await b.close();
  }));
  chk('no console errors or page errors', errs.length === 0, errs.slice(0, 5));
  console.log('PASS ' + pass + ' FAIL ' + fail + ' PENDING ' + pending);
  process.exit(fail ? 1 : 0);
})();
