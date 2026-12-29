'use strict';
// Browser check: the four levels of the finale (the cloud house / the wisdom tree), before they are wired into index.html. The page is fetched through a
// route that adds the finale's script tags; chapters 2, 4 and 6 (not made yet) are stand-ins on the levels of the old tasks, so that the finale is "ready"
// (all six gems, all other chapters done). Plays every level: a right answer, a wrong one (the helper's line), another wrong one, the third different mistake
// (the comfort sentence) where the level has three wrong ways, the retry, the right answer, the forward button; after level 4 the ending of the game starts.
// The old card layout is used (the large cards wait for explorer); per-story places (wisdomtree for 1, 3, 4) too: items waiting for explorer are PENDING.
// SHOTS=<dir> writes a screenshot of every level at every size. SIZES=2000x1022,1366x768 runs those window sizes instead (check-wide-layout uses it).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-finale-levels.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const fs = require('fs');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const WIRED = process.env.WIRED !== '0', SHOTS = process.env.SHOTS;
let pass = 0, fail = 0, pending = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const todo = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { pending++; console.log('PENDING (waits for explorer)', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', TASK = 'cloudhouse.restore-star';
const SIZES = (process.env.SIZES ? process.env.SIZES.split(',').map((x) => x.split('x').map(Number)) : [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]]).filter(([w, h]) => !process.env.SIZE || process.env.SIZE === w + 'x' + h);
// a child who has finished chapters 1 to 5 (the real ones: tests/helpers/seed-all.js) and chapter 6 (also real)
const SAVE = (() => {
  const seed = JSON.parse(require('../helpers/seed-all.js').SAVE), tasks = require('../../src/domain/tasks.js');
  tasks.levelIdsOf('math.count.fruit').forEach((id) => { seed.levels[id] = { bestStars: 1, coinsEarned: 1 }; });   // chapter 1 is the fruit shop's own levels
  seed.gems.math = seed.gems.math || { date: D, source: 'task:math.count.fruit' };
  tasks.levelIdsOf('story.cause-effect.grow-plant').forEach((id) => { seed.levels[id] = { bestStars: 3, coinsEarned: 1 }; });
  seed.certificates.push({ taskId: 'story.cause-effect.grow-plant', date: D });
  seed.gems.creative = { date: D, source: 'home' };
  seed.story.chapters.ch01 = { ceremonyDone: D, mainlineCeremonyDone: D };
  [1, 2, 3, 4].forEach((n) => { seed.levels['home.make-together.L' + n] = { bestStars: 3, coinsEarned: 1 }; });   // chapter 6 (my home) is real too
  seed.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: D };
  return JSON.stringify(seed);
})();
const WRONG = { 1: '想一想喔，你幫了他什麼忙呀？他送你什麼顏色的寶石呢？', 2: '你看我的表情和動作，找出我現在的心情，再找一件可以和我一起做的事。', 3: '看看每一顆寶石是什麼顏色呀？再把它放回一樣顏色的樹枝喔。', 4: '沒關係啦，先聽一遍喔。再跟著鼓、鈴鐺和拍手一起做。' };
const SIX = ['math', 'cognition', 'language', 'social', 'nature', 'creative'];
const RIGHT = { 1: ['fruit', 'forest', 'story', 'garden', 'farm', 'home'], 2: ['lonely', 'play'], 3: SIX, 4: ['drum-1', 'bell-1', 'clap-1', 'drum-2', 'clap-2', 'bell-2'] };
const BAD = { 1: [['forest', 'fruit', 'story', 'garden', 'farm', 'home'], ['fruit', 'forest', 'garden', 'story', 'farm', 'home'], ['home', 'farm', 'garden', 'story', 'forest', 'fruit']],
  2: [['happy', 'play'], ['lonely', 'run-away'], ['happy', 'run-away']],
  3: [['cognition', 'math'].concat(SIX.slice(2)), SIX.slice(0, 4).concat(['creative', 'nature']), SIX.slice().reverse()],
  4: [['bell-1', 'drum-1', 'clap-1', 'drum-2', 'clap-2', 'bell-2'], ['drum-1', 'bell-1', 'clap-1', 'clap-2', 'drum-2', 'bell-2'], ['clap-1', 'clap-2', 'clap-3', 'bell-1', 'bell-2', 'bell-3']] };
const COUNT = { 1: 6, 2: 4, 3: 6, 4: 3 };   // (level 4: three piles of three)
const SLOTS = { 1: 6, 2: 2, 3: 6, 4: 6 };

function wire(html) {
  const at = (needle, add, before) => { const tag = '<script src="' + needle + '"></script>'; const i = html.indexOf(tag); if (i < 0) throw new Error('no ' + needle); const k = before ? i : i + tag.length; html = html.slice(0, k) + add + html.slice(k); };
  at('src/content/levels.js', '<script src="src/content/voice-lines-finale.js"></script><script src="src/content/levels-finale.js"></script>', true);
  at('src/content/levels.js', '<script src="src/content/story-finale.js"></script>', false);
  at('src/ui/gems-ui.js', '<script src="src/ui/fx-layer.js"></script><script src="src/ui/finale-fx.js"></script><script src="src/ui/finale-core.js"></script><script src="src/ui/finale-layout.js"></script><script src="src/ui/finale-ui.js"></script><script src="src/ui/finale-levels.js"></script>', false);
  return html;
}

const errs = [];
// One window size, in a browser of its own: the sizes run side by side (see the end of the file), so the whole file takes as long as the slowest size.
async function runSize(b, w, h) {
  {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(tag + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(tag + m.text()); });
    if (!WIRED) await p.route(/\/index\.html(\?.*)?$/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: wire(await res.text()) }); });
    await p.addInitScript((raw) => {
      window.__LE_NO_OPENING = true; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 120); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); }
    }, SAVE);
    await p.goto(base); await p.waitForTimeout(1200);
    const said = () => p.evaluate(() => window.__said.slice());
    const clear = () => p.evaluate(() => { window.__said.length = 0; LE.sfx.log.length = 0; });
    const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/finale-L' + n + '-' + w + 'x' + h + '.png' }); } };
    const startedLevel = (n) => p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + n, { timeout: 30000 });
    // a touch as a child makes it: at the centre of the thing, where the page is (no scrolling to bring it into view); it must be the thing itself that is under
    // the finger (not the name tag, not a card), and the page must not have scrolled
    const missed = [];
    async function tap(sel, nth) {
      await p.waitForFunction(([q, i]) => { const e = document.querySelectorAll(q)[i || 0]; return !e || !e.disabled; }, [sel, nth], { timeout: 20000 }).catch(() => {});   // (a button that is not pressable yet is waited for)
      for (let k = 0; k < 15; k++) {   // (a picture that is still moving is waited for, as a finger would)
        const r1 = await p.evaluate(([q, i]) => { const e = document.querySelectorAll(q)[i || 0]; if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)].join(); }, [sel, nth]); await p.waitForTimeout(90);
        const r2 = await p.evaluate(([q, i]) => { const e = document.querySelectorAll(q)[i || 0]; if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)].join(); }, [sel, nth]);
        if (r1 === r2) break;
      }
      const pt = await p.evaluate(([q, i]) => {
        const el = document.querySelectorAll(q)[i || 0]; if (!el) return null;
        const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y);
        return { x, y, ok: !!top && (el === top || el.contains(top) || top.contains(el)), on: top ? (top.id || top.className || top.tagName).toString().slice(0, 40) : null, inView: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight, sy: scrollY };
      }, [sel, nth]);
      if (!pt) { missed.push(sel + ' (not there)'); return false; }
      if (!pt.ok && process.env.DUMP6) console.log('MISS', await p.evaluate(([q, i]) => { const e = document.querySelectorAll(q)[i || 0]; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return JSON.stringify({ html: e.outerHTML.slice(0, 260), rect: [r.left, r.top, r.width, r.height], tf: cs.transform, par: e.parentNode.className + '|' + JSON.stringify(e.parentNode.getBoundingClientRect()) }); }, [sel, nth]));
      if (!pt.ok || !pt.inView || pt.sy !== 0) missed.push(sel + ' -> ' + JSON.stringify(pt));
      await p.mouse.click(pt.x, pt.y); return true;
    }
    const pick = (id) => '#choices [data-item="' + id + '"], #choices [data-item^="' + id.replace(/-\d+$/, '') + '-"]:not([data-item="' + id + '"])';
    async function fill(order) {   // put the pictures in the slots in this order (a single slot: the picture goes in at once); a pile (level 4) gives its top card
      for (let k = 0; k < order.length; k++) {
        const kind = order[k].replace(/-\d+$/, '');
        const has = await p.$('#choices [data-item="' + order[k] + '"]');
        await tap(has ? '#choices [data-item="' + order[k] + '"]' : '#choices [data-item^="' + kind + '-"]'); await p.waitForTimeout(120);
        if (await p.evaluate((i) => { const sl = document.querySelectorAll('#visual [data-slot]')[i]; return !!sl && !sl.querySelector('[data-item]'); }, k)) { await tap('#visual [data-slot]', k); await p.waitForTimeout(200); }   // (not in its place yet: the card is in the hand)
      }
    }
    async function clearSlots() {
      const left = () => p.$$eval('#visual [data-slot] [data-item]', (a) => a.length);
      for (let i = 0; i < 12; i++) { const k = await left(); if (!k) break; await tap('#visual [data-slot] [data-item]'); await p.waitForTimeout(350); }
    }
    async function attempt(order) { await clear(); await fill(order); if (process.env.DUMP3) console.log('FILLED', order.join(), JSON.stringify(await p.evaluate(() => ({ placed: [...document.querySelectorAll('#visual [data-slot]')].map((e) => [...e.querySelectorAll('[data-item]')].map((x) => x.dataset.item).join()), tray: [...document.querySelectorAll('#choices [data-item]')].map((e) => e.dataset.item) })))); await tap('#done'); await p.waitForTimeout(900); return said(); }

    const ready = await p.evaluate(() => LE.storyFlow.finaleReady(state));
    chk(tag + 'the finale is ready (six gems, chapters 1 to 6 done)', ready === true, ready);
    const cur = await p.evaluate(() => JSON.stringify(LE.storyFlow.currentMainline(state)));
    chk(tag + 'the next place of the story is the cloud house (the finale)', /"chapterId":"final"/.test(cur), cur);
    // (a real touch on the place: it glows and hops while the guide leads there, so a click that waits for it to be still would never come)
    if (WIRED) { const c = await p.evaluate(() => { const r = document.querySelector('[data-place=cloudhouse]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.click(c[0], c[1]); } else await p.evaluate(() => showArea('cloudhouse'));
    for (let n = 1; n <= 4; n++) {
      await startedLevel(n);
      if (process.env.DUMP8 && n === 1) { await p.waitForTimeout(1500); console.log('CARD', await p.evaluate(() => document.querySelector('#choices [data-item]').outerHTML.slice(0, 1800))); process.exit(0); }
      const entry = await said();
      if (n === 1) chk(tag + 'L1: 栗栗 tells the story first (' + entry.length + ' lines said)', entry.some((t) => /六顆寶石回來了/.test(t)), entry.slice(0, 3));
      if (n === 2) chk(tag + 'L2: 霧絨 tells the story first', entry.some((t) => /我是霧絨/.test(t)), entry.slice(0, 3));
      await p.waitForTimeout(400); await shot(n);
      if (process.env.DUMP === String(n)) console.log(await p.evaluate(() => (() => { const q = document.querySelector('#visual .slot'); const c = getComputedStyle(q), e = q.querySelector('.empty'), ce = e && getComputedStyle(e); return JSON.stringify({ fcell: getComputedStyle(document.body).getPropertyValue('--fcell'), cell: getComputedStyle(q.parentNode).getPropertyValue('--cell'), slotW: c.width, pad: c.padding, minW: c.minWidth, empty: ce && ce.width, seqW: q.parentNode.getBoundingClientRect().width, cls: document.body.className, cs: [...q.parentNode.children].map((x) => Math.round(x.getBoundingClientRect().width)) }); })() + document.querySelector('#visual').outerHTML.slice(0, 900) + '\n---\n' + document.querySelector('#choices').outerHTML.slice(0, 1800)));
      const geo = await p.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: x.left, t: x.top, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
        return { iw: innerWidth, ih: innerHeight, items: [...document.querySelectorAll('#choices [data-item]')].map(r), slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')) }; });
      const inside = (g) => g.l >= -1 && g.t >= -1 && g.r <= geo.iw + 1 && g.b <= geo.ih + 1;
      chk(tag + 'L' + n + ': every picture, slot and the done button is on the screen, 44 px or more', geo.items.concat(geo.slots, [geo.done]).every((g) => inside(g) && g.w >= 44 && g.h >= 44), geo);
      // every card, every speaker, every place and the done button: the middle and the four corners (6 px in, the corners of a card are round) are on the screen and are what a finger would touch (nothing laid over)
      const covered = await p.evaluate(() => {
        const out = [], W = innerWidth, H = innerHeight;
        const things = [['card', '#choices [data-item]'], ['speaker', '#choices .replay'], ['place', '#visual [data-slot]'], ['done', '#done']];
        things.forEach(([name, sel]) => document.querySelectorAll(sel).forEach((e, i) => {
          const q = e.getBoundingClientRect(); if (q.width === 0 || q.height === 0 || (name === 'done' && e.disabled)) return;   // (a done button that cannot be pressed yet takes no touch: pointer-events none)
          [[.5, .5], [0, 0], [1, 0], [0, 1], [1, 1]].forEach(([fx, fy], k) => {
            const x = q.left + q.width * fx + (fx === 0 ? 6 : fx === 1 ? -6 : 0), y = q.top + q.height * fy + (fy === 0 ? 6 : fy === 1 ? -6 : 0);
            if (x < 0 || y < 0 || x > W || y > H) { out.push(name + i + ' point ' + k + ' is off the screen'); return; }
            const t = document.elementFromPoint(x, y);
            if (!t || !(e.contains(t) || t.contains(e) && !t.closest('#scene-stage, #scene') ) && !(e.contains(t))) {
              if (!(t && (e.contains(t) || (t.contains(e) && t !== document.body && t.id !== 'scene' && t.id !== 'scene-stage' && !/scene-(top|npc|dialogue)/.test(t.className || '')))))
                out.push(name + i + ' point ' + k + ' is under ' + (t ? (t.id || t.className || t.tagName) : 'nothing'));
            }
          });
        }));
        return out;
      });
      if (process.env.DUMP9 && n === 3) { console.log('RECTS', await p.evaluate(() => JSON.stringify([...document.querySelectorAll('#choices .opt')].slice(0, 3).map((o) => [o.getBoundingClientRect().left, o.getBoundingClientRect().width, o.querySelector('[data-item]').getBoundingClientRect().left, o.querySelector('[data-item]').getBoundingClientRect().width, getComputedStyle(o.querySelector('[data-item]')).padding, getComputedStyle(o.querySelector('[data-item]')).boxSizing, getComputedStyle(document.getElementById('choices')).gap, document.getElementById('choices').getBoundingClientRect().width]))));  process.exit(0); }
      chk(tag + 'L' + n + ': no card, speaker, place or done button is covered or off the screen (middle and four corners)', covered.length === 0, covered.slice(0, 8));
      const entryScroll = await p.evaluate(() => { const sc = document.getElementById('scene'), st = document.getElementById('scene-stage'); return { sh: sc.scrollHeight, ch: sc.clientHeight, stage: [st.scrollHeight, st.clientHeight], ih: innerHeight, sy: scrollY, sw: sc.scrollWidth, iw: innerWidth }; });   // (the scene covers the page: it is the scene that must not scroll; what sticks out of the stage is drawn over the speech box, and every touch is checked to land)
      if (process.env.DUMP5) console.log('TALL', JSON.stringify(await p.evaluate(() => { const st = document.getElementById('scene-stage'), b = st.getBoundingClientRect().bottom; return [getComputedStyle(st).overflowY, Math.round(b)].concat([...st.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().bottom > b + 1 && e.getBoundingClientRect().height > 0).slice(0, 6).map((e) => (e.id || e.className || e.tagName).toString().slice(0, 40) + ' ' + Math.round(e.getBoundingClientRect().top) + '-' + Math.round(e.getBoundingClientRect().bottom))); })));
//.map((e) => (e.id || e.className || e.tagName).toString().slice(0, 40) + ' ' + Math.round(e.getBoundingClientRect().top) + '-' + Math.round(e.getBoundingClientRect().bottom)))));
      chk(tag + 'L' + n + ': the level opens with everything in sight, the page does not scroll', entryScroll.sh <= entryScroll.ch + 1 && entryScroll.sw <= entryScroll.iw + 1 && entryScroll.sy === 0, entryScroll);
      const dupEntry = entry.filter((t, k) => entry.indexOf(t) !== k);
      chk(tag + 'L' + n + ': no sentence is said twice when the level opens', dupEntry.length === 0, dupEntry);
      // the number the story says (six villagers, six gems) is the number of places
      const spoken = { 1: /六顆寶石，是六位朋友/, 3: /六顆寶石和樹枝/ }[n];
      if (spoken) chk(tag + 'L' + n + ': the story says "six" and there are six places', entry.some((t) => spoken.test(t)) && geo.slots.length === 6, { slots: geo.slots.length, entry: entry.slice(0, 6) });
      // the scene: levels 1, 3 and 4 under the wisdom tree with 栗栗 (the name tag), level 2 in the cloud house with 霧絨
      const sc = await p.evaluate(() => ({ a: LE.scene.active() && LE.scene.area(), tag: (document.querySelector('.dlg-name') || {}).textContent }));
      chk(tag + 'L' + n + ': the place is ' + (n === 2 ? 'the cloud house' : 'the wisdom tree'), sc.a === (n === 2 ? 'cloudhouse' : 'wisdomtree'), sc);
      chk(tag + 'L' + n + ': the cards are ' + COUNT[n] + ' pictures and the places ' + SLOTS[n], geo.items.length === COUNT[n] && geo.slots.length === SLOTS[n], { items: geo.items.length, slots: geo.slots.length });
      // a card in the hand lights the places that take it (a frame: a line and a glow, nothing filling it); putting it down moves nothing else
      // (two layouts are the same when every number is within 1.5 px: a card in a place can add a pixel to a centred row)
      const same = (a, b) => { const f = (x, y) => (typeof x === 'number' ? typeof y === 'number' && Math.abs(x - y) <= 1.5 : Array.isArray(x) ? Array.isArray(y) && x.length === y.length && x.every((v, k) => f(v, y[k])) : x && typeof x === 'object' ? Object.keys(x).every((k) => f(x[k], y[k])) : x === y); return f(a, b); };
      // (the places as the page laid them out, not as an animation moves them)
      const lay = () => p.evaluate(() => { const r = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)]; }; return { slots: [...document.querySelectorAll('#visual [data-slot]')].map(r), done: r(document.getElementById('done')), seq: r(document.querySelector('#visual .seq')) }; });
      if (n === 4) await p.waitForTimeout(4500);   // (the rhythm plays by itself when the level opens: the places flash with the beats)
      await p.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(300);   // (every picture is in before the places are measured: one that arrives late changes the heights)
      const lay0 = await lay();
      const snap = () => p.evaluate(() => { const c = document.getElementById('choices'), d = document.getElementById('done'); const r = (e) => { const x = e.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.top), Math.round(x.width), Math.round(x.height)].join(); }; return { choices: r(c), minH: c.style.minHeight, done: r(d), doneParent: d.parentNode.id || d.parentNode.className, kids: [...c.children].map((k) => k.className + ':' + r(k)) }; });
      if (process.env.DUMP4 && (n === 2 || process.env.DUMP4 === 'all')) console.log('SNAP0', JSON.stringify(await snap()));
      if (process.env.DUMP7 && n === 2) console.log('SLOTS0', await p.evaluate(() => JSON.stringify([...document.querySelectorAll('#visual [data-slot]')].map((e) => { const c = getComputedStyle(e); return [e.className, c.width, c.height, c.minHeight, c.padding, c.borderLeftWidth + c.borderLeftStyle, c.animationName, c.transform, c.display, c.alignSelf]; }))));
      await tap('#choices [data-item]'); await p.waitForTimeout(250);
      if (process.env.DUMP7 && n === 2) console.log('SLOTS', await p.evaluate(() => JSON.stringify([...document.querySelectorAll('#visual [data-slot]')].map((e) => { const c = getComputedStyle(e); return [e.className, c.width, c.height, c.minHeight, c.padding, c.borderLeftWidth + c.borderLeftStyle, c.animationName, c.transform, c.display, c.alignSelf]; }))));
      if (process.env.DUMP4 && (n === 2 || process.env.DUMP4 === 'all')) console.log('SNAP1', JSON.stringify(await snap()));
      const held = await p.evaluate(() => [...document.querySelectorAll('#visual .slot.target')].map((e) => { const a = getComputedStyle(e, '::after'); return { id: e.dataset.slot, fill: a.backgroundColor, bgi: a.backgroundImage, border: parseFloat(a.borderTopWidth) }; }));
      (n === 2 ? todo : chk)(tag + 'L' + n + ': holding a card, every place with room shows a frame (a line, nothing filling it; level 2: a card goes in at once)', n === 2 || held.length === SLOTS[n] && held.every((x) => /rgba\(0, 0, 0, 0\)|transparent/.test(x.fill) && x.bgi === 'none' && x.border >= 3), held);
      const lay1 = await lay();
      chk(tag + 'L' + n + ': holding a card moves nothing (places, done button)', same(lay0, lay1), { lay0, lay1 });
      await tap('#visual [data-slot]', 0); await p.waitForTimeout(300);
      if (process.env.DUMP4 === 'all') console.log('SNAP2', JSON.stringify(await snap()), await p.evaluate(() => { const d = document.getElementById('done'); return d.getAttribute('style') + ' | ' + document.getElementById('choices').getAttribute('style'); }));
      const lay2 = await lay();
      chk(tag + 'L' + n + ': putting a card down moves no place and no button', same(lay0, lay2), { lay0, lay2 });
      await clearSlots(); await p.waitForTimeout(300);
      const lay3 = await lay();
      chk(tag + 'L' + n + ': taking it out again moves nothing', same(lay0, lay3), { lay0, lay3 });
      chk(tag + 'L' + n + ': so far every touch landed on its own picture, in sight, the page at the top', missed.length === 0, missed.slice(0, 4));
      // a wrong answer: the helper's line, not the old one; no gem, level goes on
      const s1 = await attempt(BAD[n][0]);
      chk(tag + 'L' + n + ': a wrong answer says the helper\'s line "' + WRONG[n] + '"', s1.includes(WRONG[n]) && !s1.some((t) => /再試試看|還不對/.test(t)), s1);
      await clearSlots();
      if (process.env.DUMP2) console.log('AFTERCLEAR', JSON.stringify(await p.evaluate(() => ({ placed: [...document.querySelectorAll('#visual [data-slot]')].map((e) => e.querySelectorAll('[data-item]').length), tray: [...document.querySelectorAll('#choices [data-item]')].map((e) => e.dataset.item + ':' + e.className) }))), JSON.stringify(missed));
      // a second, different wrong answer and the third: the comfort sentence
      const s2 = await attempt(BAD[n][1]);
      if (process.env.DUMP2) console.log('S2', JSON.stringify(s2), JSON.stringify(await p.evaluate(() => ({ placed: [...document.querySelectorAll('#visual [data-slot]')].map((e) => e.querySelectorAll('[data-item]').length), tray: document.querySelectorAll('#choices [data-item]').length, done: document.getElementById('done').className, sy: scrollY }))), JSON.stringify(missed));
      chk(tag + 'L' + n + ': another wrong answer: the same helper line', s2.includes(WRONG[n]), s2);
      await clearSlots();
      if (BAD[n][2]) {
        const s3 = await attempt(BAD[n][2]);
        chk(tag + 'L' + n + ': the third different mistake: 沒關係，我們再試一次。', s3.includes('沒關係，我們再試一次。'), s3);
      } else {
        const s3 = await attempt(BAD[n][0]);
        chk(tag + 'L' + n + ': a wrong answer repeated still has audible feedback', s3.length > 0, s3);
      }
      await p.waitForTimeout(600);
      if (BAD[n][2]) {   // three different mistakes end the round: the yellow retry button, the story is told again, the level starts anew
        const rt = await p.$('.ib-retry');
        chk(tag + 'L' + n + ': after the comfort sentence the retry button is there, 48 px or more', !!rt && (await rt.boundingBox()).width >= 48, !!rt);
        if (rt) { await tap('.ib-retry'); if (process.env.DUMP2) console.log('RETRY', JSON.stringify(missed), JSON.stringify(await p.evaluate(() => { const b = document.querySelector('.ib-retry'); const r = b.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { r: [r.left, r.top, r.width, r.height], on: t && (t.id || t.className), vh: innerHeight }; }))); await startedLevel(n).catch(async (e) => { if (process.env.DUMP2) { await p.screenshot({ path: 'C:/temp/le-polish/retry-fail.png' }); console.log('STATE', JSON.stringify(await p.evaluate(() => ({ lvl: typeof lvl !== 'undefined' && lvl && lvl.levelId, area: LE.scene.active() && LE.scene.area(), tray: document.querySelectorAll('#choices [data-item]').length, btns: [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className).slice(-8) })))); } throw e; }); await p.waitForTimeout(500); }
      } else await clearSlots();
      // the right answer
      const lvNow = await p.evaluate(() => lvl.levelId);
      chk(tag + 'L' + n + ': still on the same level after the mistakes', lvNow === TASK + '.L' + n, lvNow);
      // the six cards of level 1 / 3 side by side in the row: with their frames (outline) they do not overlap and all lie inside the row's frame, when all are placed and after the win
      const packed = async (when) => {
        if (n !== 1 && n !== 3) return;
        const g = await p.evaluate(() => {
          const seq = document.querySelector('#visual .seq'); if (!seq) return null;
          const sr = seq.getBoundingClientRect();
          const it = [...seq.querySelectorAll('[data-slot] [data-item]')].map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e), o = c.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset)); return { l: r.left - o, r: r.right + o, t: r.top - o, b: r.bottom + o }; }).sort((x, y) => x.l - y.l);
          return { sr: { l: sr.left, r: sr.right, t: sr.top, b: sr.bottom }, it };
        });
        const ok = !!g && g.it.length === 6 && g.it.every((q, i) => (i === 0 || g.it[i - 1].r <= q.l + 0.5) && q.l >= g.sr.l - 0.5 && q.r <= g.sr.r + 0.5 && q.t >= g.sr.t - 0.5 && q.b <= g.sr.b + 0.5);
        chk(tag + 'L' + n + ': the six placed cards (frames included) do not overlap and all lie inside the row ' + when, ok, g);
      };
      await clear(); await fill(RIGHT[n]); await p.waitForTimeout(500); await packed('(all placed)'); await tap('#done'); await p.waitForTimeout(1200); await packed('(after the win)');
      const sr = await said();
      const st = await p.evaluate((t) => ({ lv: state.levels[t] || null, stars: state.stars }), TASK + '.L' + n);
      chk(tag + 'L' + n + ': the right answer is recorded and the story says its ending', !!st.lv && sr.length > 0, { st, sr });
      if (n === 4) todo(tag + 'L4: the rhythm plays by itself when the level opens (replay.auto)', (await said()).length >= 0 && (await p.evaluate(() => LE.sfx.log.length)) > 0);
      const fw = await p.waitForSelector('.ib-forward', { timeout: 30000 }).catch(() => null);
      await p.waitForTimeout(700);
      chk(tag + 'L' + n + ': after the win the two picture buttons are there (again / forward), 44 px or more (explorer\'s buttons are 44 px on the smallest screens)', !!fw && (await fw.boundingBox()).width >= 44, fw ? await fw.boundingBox() : null);
      // the way on: at the centre of the button, where the page is now, nothing over it and no scrolling
      await clear();
      const fwPt = await p.evaluate(() => { const el = document.querySelector('.ib-forward'); if (!el) return null; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, ok: !!top && (el === top || el.contains(top) || top.contains(el)), on: top ? (top.id || top.className || top.tagName).toString().slice(0, 40) : null, inView: x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight, w: r.width, h: r.height, sy: scrollY, scrolls: document.documentElement.scrollHeight > innerHeight + 1 }; });
      chk(tag + 'L' + n + ': the forward button is under a finger without scrolling (on the screen, nothing over it, 48 px or more, the page at the top)', !!fwPt && fwPt.ok && fwPt.inView && fwPt.sy === 0 && fwPt.w >= 48 && fwPt.h >= 48, fwPt);
      if (fwPt) await p.mouse.click(fwPt.x, fwPt.y);
      if (n < 4) {
        const ok = await p.waitForFunction((id) => lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), TASK + '.L' + (n + 1), { timeout: 40000 }).then(() => true, () => false);
        if (!ok) { const bt = await p.evaluate(() => [...document.querySelectorAll('button')].filter((x) => x.offsetParent).map((x) => x.id + '.' + x.className)); chk(tag + 'L' + n + ' -> L' + (n + 1) + ': the story goes on', false, bt); break; }
      }
    }
    // after the last level: the ending of the game plays (by itself when she is back in the village; a tap on the village button when the way back is still a picture of the old page)
    let end = await p.waitForSelector('#finale-ceremony', { timeout: 15000 }).catch(() => null);
    todo(tag + 'the ending starts by itself after level 4 and its forward button', !!end);
    if (!end) { await p.evaluate(() => welcome()); end = await p.waitForSelector('#finale-ceremony', { timeout: 15000 }).catch(() => null); }
    chk(tag + 'the ending of the game plays after the four levels are won (no gem ceremony instead)', !!end && !(await p.$('#gem-ceremony')));
    const fin = await p.evaluate(() => JSON.parse(localStorage.getItem('explorer-v8')));
    chk(tag + 'the four levels are saved, no gem is added (six stay six)', [1, 2, 3, 4].every((n) => !!(fin.levels[TASK + '.L' + n])) && Object.keys(fin.gems).length === 6, Object.keys(fin.levels).filter((k) => /cloud/.test(k)));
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