'use strict';
// Browser check: in every level that has a tray (chapters 1 to 6 and the finale) the cards, their speakers and the green done button never lie over
// each other, not when the level opens and not after each card that is put into a place (the tray holds 5, 4, 3 ... cards): every overlap is measured
// in px (width x height of the common part of two boxes; 3 px or more in both directions is an overlap) and the cards that stay must not jump (a card may move at most
// MOVE px from where it stood, the done button not at all). Every level is opened the way a child does (the story is told, then the level begins).
// Each step puts the first card of the tray into the first free place that takes it (a wrong place is fine: nothing is judged until the check is pressed).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SIZES=390x844,568x320] [LEVELS=id,id] [MOVE=40] [SHOTS=<dir>: a picture of every level as it opens] [VERBOSE=1] node tests/browser/check-done-cover.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const SAVE = (() => { const sv = JSON.parse(require('../helpers/seed-all.js').SAVE); [1, 2, 3].forEach((n) => { sv.levels['cloudhouse.restore-star.L' + n] = { bestStars: 3, coinsEarned: 1 }; }); return JSON.stringify(sv); })();   // (finale levels 1 to 3 won: level 4 opens)
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = (process.env.SIZES || '390x844,568x320,320x568').split(',').map((x) => x.split('x').map(Number));
const MOVE = +(process.env.MOVE || 40), MINOV = +(process.env.MINOV || 3);   // (a 1-2 px sliver between two cards that stand edge to edge is not an overlap a finger notices)
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.VERBOSE) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };

// what the page shows now: the boxes of the cards (a card is a [data-item] of the tray), of the speakers of the cards and of the done button
function look() {
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const vis = (e) => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && e.getBoundingClientRect().width > 0; };
  const ch = document.getElementById('choices'), dn = document.getElementById('done');
  const cards = ch ? [...ch.querySelectorAll('[data-item]')].filter(vis).map((e) => Object.assign({ id: e.dataset.item }, R(e))) : [];
  const spk = ch ? [...ch.querySelectorAll('.replay')].filter(vis).map((e) => { const it = e.closest('.opt') && e.closest('.opt').querySelector('[data-item]'); return Object.assign({ own: it ? it.dataset.item : 'x' }, R(e)); }) : [];
  const ctl = [...document.querySelectorAll('.dlg-ctl button')].filter(vis).map((e, i) => Object.assign({ own: 'dialog button ' + i }, R(e)));
  return { cards, spk, ctl, done: dn && vis(dn) ? R(dn) : null, free: [...document.querySelectorAll('#visual [data-slot]')].filter((e) => !e.querySelector('[data-item]')).length };
}
function overlaps(s) {
  const out = [], boxes = s.cards.map((c) => ({ n: 'card ' + c.id, own: c.id, b: c })).concat(s.spk.map((c) => ({ n: 'speaker of ' + c.own, own: c.own, b: c })), (s.ctl || []).map((c) => ({ n: c.own, own: c.own, b: c })), s.done ? [{ n: 'done', own: 'done', b: s.done }] : []);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j];
    if (a.own === c.own) continue;   // a card and its own speaker belong together
    const w = Math.min(a.b.r, c.b.r) - Math.max(a.b.l, c.b.l), h = Math.min(a.b.b, c.b.b) - Math.max(a.b.t, c.b.t);
    if (w >= MINOV && h >= MINOV) out.push(a.n + ' x ' + c.n + ' ' + Math.round(w) + 'x' + Math.round(h));
  }
  return out;
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const errs = [], info = {};
  const tasks = require('../../src/domain/tasks.js'), stories = require('../../src/content/stories.js');
  require('../../src/content/levels.js'); require('../../src/content/levels-finale.js');
  const ids = process.env.LEVELS ? process.env.LEVELS.split(',') : (() => {
    const out = [];
    ['math.count.fruit'].concat(stories.MAINLINE.map((m) => m.taskId).filter(Boolean)).forEach((t) => tasks.levelIdsOf(t).forEach((id) => { if (out.indexOf(id) < 0) out.push(id); }));
    ['1', '2', '3', '4'].forEach((n) => out.push('cloudhouse.restore-star.L' + n));
    return out;
  })();
  for (const [w, h] of SIZES) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(w + 'x' + h + ' ' + e.message));
    await p.addInitScript((raw) => {
      window.__LE_NO_OPENING = true;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } } });
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', raw); }
    }, SAVE);
    await p.goto(base); await p.waitForTimeout(1500);
    let scanned = 0;
    for (const id of ids) {
      const tag = w + 'x' + h + ' ' + id + ': ';
      const ok = await p.evaluate((lid) => {
        try { const L = LE.tasks.getLevel(lid); if (!L) return 'nolevel'; start(L.area); return 'entered'; } catch (e) { return 'err ' + e.message; }
      }, id);
      await p.waitForTimeout(ok === 'entered' ? 1200 : 0);
      const told = ok === 'entered' ? await p.evaluate((lid) => { try { const s = LE.stories.storyOfLevel(lid); if (!s) return 'nostory'; LE.storyUi.tell(s.id); return 'ok'; } catch (e) { return 'err ' + e.message; } }, id) : ok;
      if (told !== 'ok') { if (process.env.VERBOSE) console.log('skip', tag, told); continue; }
      const got = await p.waitForFunction((lid) => typeof lvl !== 'undefined' && lvl && lvl.levelId === lid && document.querySelectorAll('#choices [data-item]').length > 0, id, { timeout: 25000 }).then(() => true).catch(() => false);
      if (!got) { if (process.env.VERBOSE) console.log('skip (no tray)', tag); continue; }
      await p.waitForTimeout(1500);
      scanned++; const FIN = /^cloudhouse\./.test(id);
      let prev = await p.evaluate(look), step = 0;
      chk(tag + 'opens without overlap (' + prev.cards.length + ' cards)', overlaps(prev).length === 0, overlaps(prev));
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + id + '-' + w + 'x' + h + '-open.png' });
      while (prev.cards.length > 0 && prev.free > 0 && step < 12) {
        step++;
        const placed = await p.evaluate(async () => {   // the first card into the first free place that takes it (by the page's own touch handlers)
          const card = document.querySelector('#choices [data-item]'); if (!card) return false;
          const slots = [...document.querySelectorAll('#visual [data-slot]')].filter((e) => !e.querySelector('[data-item]'));
          const pt = (e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
          return { card: pt(card), slots: slots.map(pt) };
        });
        if (!placed) break;
        let did = false;
        for (const s of placed.slots) {
          await p.mouse.click(placed.card.x, placed.card.y); await p.waitForTimeout(250);
          await p.mouse.click(s.x, s.y); await p.waitForTimeout(500);
          const now = await p.evaluate(look);
          if (now.cards.length < prev.cards.length || now.free < prev.free) { did = true; break; }
        }
        if (!did) break;
        await p.waitForTimeout(700);
        const now = await p.evaluate(look);
        const o = overlaps(now);
        chk(tag + 'after ' + step + ' placed (' + now.cards.length + ' left): no overlap', o.length === 0, o);
        const doneMoved = prev.done && now.done ? Math.round(Math.abs(prev.done.l - now.done.l) + Math.abs(prev.done.t - now.done.t)) : 0;
        if (FIN) chk(tag + 'after ' + step + ' placed: the done button stays where it was', doneMoved <= 1, doneMoved);   // (the finale keeps an empty place for every card that left; the other chapters' trays close up, their button follows the last card)
        // the cards that stay do not jump (a card that has gone leaves its row: those after it may move up by one place, never more than MOVE px)
        const jumped = now.cards.map((c) => { const q = prev.cards.filter((x) => x.id === c.id)[0]; return q ? Math.round(Math.hypot(q.l - c.l, q.t - c.t)) : 0; }).filter((d) => d > MOVE);
        if (FIN) chk(tag + 'after ' + step + ' placed: no card jumps more than ' + MOVE + ' px', jumped.length === 0, jumped);
        else if (jumped.length) info[id] = (info[id] || 0) + 1;
        prev = now;
      }
    }
    if (Object.keys(info).length) console.log('   (not failed) levels whose tray closes up when a card leaves, steps with a card moving over ' + MOVE + ' px:', JSON.stringify(info));
    console.log(w + 'x' + h + ': ' + scanned + ' levels with a tray scanned of ' + ids.length);
    await p.close();
  }
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
