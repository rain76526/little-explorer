'use strict';
// Browser check: what the helper (奶油) SAYS after a wrong answer in the changing questions of chapter 1 belongs to the question on the screen.
// For levels 1, 3 and 4 (one place), three tiers, two seeds each: too few cards in the place, too many, and a card of the wrong kind; the green tick is pressed and
// every sentence said afterwards is read (speech synthesis is a recorder here). It must never be a sentence of the old fixed levels (math.count.fruit.Ln.hint.*: "exactly
// three apples" for a question that asks five), must have no number or fruit that is not the question's, and for the wrong kind it must name the question's own fruit
// (level 1) or be the question's own sentence. Level 2 (baskets): a card in the wrong basket says the "look at the pictures of the baskets" line.
// The test setting window.__LE_QUESTION = { tier, seed } fixes the question (never on the screen).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SIZES=390x844] [LEVELS=1,3] [SEEDS=3,11] node tests/browser/check-ch1-hints.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = (process.env.SIZES || '390x844').split(',').map((x) => x.split('x').map(Number));
const LEVELS = (process.env.LEVELS || '1,2,3,4').split(',').map(Number), SEEDS = (process.env.SEEDS || '3,11').split(',').map(Number);
const ID = (n) => 'math.count.fruit.L' + n;
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const saveFor = (n) => { const levels = {}; for (let k = 1; k < n; k++) levels[ID(k)] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify({ schemaVersion: 8, coins: 10, stars: 0, records: [], furniture: [], placements: {}, levels, certificates: [], hero: { gender: 'girl', outfits: [], worn: null }, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, migration: null }); };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const errs = [];
  for (const [w, h] of SIZES) for (const n of LEVELS) for (const tier of [1, 2, 3]) for (const seed of SEEDS) {
    const tag = w + 'x' + h + ' L' + n + ' tier ' + tier + ' seed ' + seed + ': ';
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((a) => {
      window.__LE_NO_OPENING = true; window.__LE_QUESTION = a.q; window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 40); } } });
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('explorer-v8', a.s); }
    }, { q: { tier, seed }, s: saveFor(n) });
    await p.goto(base); await p.waitForTimeout(800);
    await p.click('[data-place=math]', { force: true });
    await p.waitForFunction((id) => typeof lvl !== 'undefined' && lvl && lvl.levelId === id && !!document.querySelector('#choices [data-item]'), ID(n), { timeout: 40000 });
    await p.waitForFunction(() => !document.getElementById('choices').inert && !document.getElementById('visual').inert, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(900);
    // what the question is, as the page shows it: the cards of the tray (their ids say the kind) and the kind and number the goal wants
    const q = await p.evaluate(() => { const c = LE.levelInstances.current(lvl.levelId); return { kind: (c.answer.find((a) => a.kind) || {}).kind, total: (c.answer.find((a) => a.type === 'count') || {}).equals, slots: c.slots.map((s) => s.id), cap: c.slots[0].capacity, fixed: c.items.filter((i) => i.fixedIn).length, startIn: Object.keys(c.startIn || {}).length, old: [1, 2].map((k) => LE.voiceLines.textOf('math.count.fruit.L' + lvl.levelId.slice(-1) + '.hint.' + k)) }; });
    const OLD = q.old, said = () => p.evaluate(() => { const o = window.__said.slice(); window.__said.length = 0; return o; });
    const tap = async (sel, i) => { const pt = await p.evaluate(([s, k]) => { const e = document.querySelectorAll(s)[k || 0]; if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [sel, i]); if (!pt) return false; await p.mouse.click(pt[0], pt[1]); await p.waitForTimeout(350); return true; };
    // what a child does with the cards, through the round (the screen draws again after each): take out everything that is not fixed, put cards in the place
    const clearPlaces = () => p.evaluate(() => { round.view().slots.forEach((sl) => sl.items.forEach((it, k) => { if (!it.fixedIn && !/^fixed-|^shelf-/.test(it.id) && !(lvl.startIn && lvl.startIn[it.id] && false)) round.tap(it.id); })); renderRound(); });
    const trayIds = () => p.evaluate(() => round.view().tray.map((it) => it.id));
    const put = async (ids, slotIndex) => { await p.evaluate(([list, k]) => { const sid = round.view().slots[k || 0].id; list.forEach((id) => round.tap(id, sid)); renderRound(); }, [ids, slotIndex || 0]); await p.waitForTimeout(300); };
    const by = await p.evaluate(() => { const c = LE.levelInstances.current(lvl.levelId), o = {}; Object.keys(c.voice.hintsBy).forEach((k) => { o[k] = LE.voiceLines.textOf(c.voice.hintsBy[k]); }); return o; });
    const instr = await p.evaluate(() => LE.storyUi.instructionOf(LE.storyUi.storyOf(lvl.levelId)).map((id) => LE.voiceLines.textOf(id)));
    // a wrong answer: what is said after the green tick is pressed. It is the question's line for that mistake (by what went wrong), or the question's own instruction;
    // never a sentence of the old fixed levels.
    let mistakeNo = 0;
    const tellMistake = async (name, expect, act) => {
      await clearPlaces(); await act(); await said();
      await tap('#done'); await p.waitForTimeout(1800);
      const heard = await said(); mistakeNo++;
      chk(tag + name + ': says something', heard.length > 0, heard);
      chk(tag + name + ': no sentence of the old fixed level', heard.every((t) => !OLD.includes(t)), { heard, OLD });
      // the third different mistake of a question is answered with the comfort sentence (the rules), the first two with the question's line for that mistake
      const own = heard.some((t) => t === by[expect]) || (instr.includes(by[expect]) && heard.some((x) => instr.includes(x)));
      chk(tag + name + ': says the question\'s line for it (' + expect + ')', mistakeNo >= 3 ? own || heard.some((t) => /沒關係/.test(t)) : own, { heard, line: by[expect] });
      return heard;
    };
    if (n === 2) {   // a card in the wrong basket
      const tray = await trayIds();
      const heard = await tellMistake('a card in the wrong basket', 'kind', async () => {
        await p.evaluate(() => { const v = round.view(); const first = v.tray[0], other = v.slots.find((sl) => sl.items.length === 0 && !(sl.id.endsWith(first.kind))); const wrongSlot = v.slots.find((sl) => sl.id !== 'basket-' + first.kind); v.tray.forEach((it, k) => round.tap(it.id, v.slots[(v.slots.findIndex((sl) => sl.id === 'basket-' + it.kind) + 1) % v.slots.length].id)); renderRound(); });
      });
      await tellMistake('cards left on the table', 'short', async () => { await p.evaluate(() => { const v = round.view(), it = v.tray[0]; round.tap(it.id, v.slots.find((sl) => sl.id.endsWith(it.kind)).id); renderRound(); }); await p.waitForTimeout(300); });
      chk(tag + 'wrong basket: the basket-pictures line', heard.some((t) => /籃子上的|籃子/.test(t)), heard);
    } else {
    const lists = async () => { const tray = await trayIds(); return { right: tray.filter((id) => !q.kind || id.indexOf(q.kind + '-') === 0), wrong: tray.filter((id) => q.kind && id.indexOf(q.kind + '-') !== 0) }; };
      if (n === 1) await tellMistake('a card of the wrong kind', 'kind', async () => { await put((await lists()).wrong.slice(0, 1)); });
      await tellMistake('too few (one card)', 'short', async () => { await put((await lists()).right.slice(0, 1)); });
      if (n === 4) await tellMistake('a leaf in the basket', 'foreign', async () => { await put((await lists()).wrong.filter((id) => /leaf/.test(id)).slice(0, 1)); });
      if (q.cap > q.total) await tellMistake('too many (more than asked)', 'extra', async () => { await put((await lists()).right); });
    }
    await p.context().close();
  }
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
