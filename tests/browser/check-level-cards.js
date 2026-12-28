'use strict';
// Browser check: the list of a chapter's four levels is big picture cards - two rows of two (one row of four on a wide short window), every card
// at least 120 px, the number small in a corner, the stars as the game's star pictures, the level's own picture; a level not open yet is faded with the
// coloured lock at the lower right and a touch on it only wobbles it (nothing is said). The place's title is its own name (what a screen reader says).
// Five places (fruit shop, forest, story house, garden, farm), six window sizes.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-level-cards.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SIZES = [[320, 568], [390, 664], [390, 844], [568, 320], [844, 390], [1024, 768]];
const PLACES = [['math', '水果商店', '兔子的水果商店'], ['logic', '智慧森林', '狐狸的智慧森林'], ['story', '故事屋', '小熊故事屋'], ['garden', '花園', '小鳥的花園'], ['farm', '農場', '山羊的農場']];
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const done = (() => { const v = JSON.parse(seed.SAVE); [1, 2, 3, 4].forEach((n) => { v.levels['math.count.fruit.L' + n] = { bestStars: 3, coinsEarned: 1 }; }); return v; })();
const ALL = JSON.stringify(done);
const HALF = (() => { const v = JSON.parse(seed.before('ch05')); v.levels['story.farm.care-life.L1'] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); })();   // everything before the farm done, the farm: level 1 done, 2 open, 3 and 4 not open yet

async function run(b, w, h) {
  for (const [save, tag] of [[ALL, 'all done'], [HALF, 'farm half']]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true })).newPage(); p.setDefaultTimeout(15000);
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; window.__said = []; const f = { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 20); } }; try { Object.defineProperty(window, 'speechSynthesis', { value: f, configurable: true }); } catch (e) { /* the page's own */ } if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, save);
    await p.goto(base); await p.waitForSelector('[data-place=farm]', { state: 'attached' }); await p.waitForTimeout(700);
    for (const [place, , title] of PLACES) {
      const T = w + 'x' + h + ' ' + tag + ' ' + place + ': ';
      await p.evaluate(([q, half]) => { if (half) LE.storyUi.enter = () => false; showArea(q); }, [place, tag === 'farm half']);   // (a chapter that is not finished is told, not listed: for the half-done farm the list is asked for directly, to see the levels that are not open yet) await p.waitForSelector('.taskrow.cards .node.card', { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(900);
      const r = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('.taskrow.cards .node.card')], rc = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, w: q.width, h: q.height }; };
        const dlg = ['.scene-dialog', '.dlg-name', '.dlg-ctl'].map((s) => document.querySelector(s)).filter(Boolean).map(rc);
        return { title: document.getElementById('title') ? document.getElementById('title').textContent : '', n: cards.length, boxes: cards.map(rc), dlg: dlg,
          hit: cards.map((e) => { const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!t && e.contains(t); }),
          numbers: cards.map((e) => { const n = e.querySelector('.cn'), q = n && n.getBoundingClientRect(), c = e.getBoundingClientRect(); return !!q && q.width <= 32 && q.left - c.left < 20 && q.top - c.top < 20; }),
          stars: cards.map((e) => e.querySelectorAll('small img.art').length), pics: cards.map((e) => e.querySelectorAll('.cart img.art').length),
          faded: cards.map((e) => !!e.querySelector('.cart.faded')), locks: cards.map((e) => !!e.querySelector('.clock img.art')), disabled: cards.map((e) => e.disabled), scrolls: document.getElementById('scene-stage') ? document.getElementById('scene-stage').scrollHeight - document.getElementById('scene-stage').clientHeight : 0 };
      });
      chk(T + 'four cards', r.n === 4, r.n); if (r.n !== 4) continue;
      chk(T + 'the title is the place\'s own name', r.title === title, r.title);
      chk(T + 'every card is at least 120 px', r.boxes.every((x) => x.w >= 119.5 && x.h >= 119.5), r.boxes);
      const rows = [...new Set(r.boxes.map((x) => Math.round(x.t)))].length;
      const wide = w > h && h <= 480;   // (a wide short window)
      chk(T + (wide ? 'one row of four' : 'two rows of two'), wide ? rows === 1 : rows === 2, r.boxes.map((x) => [Math.round(x.l), Math.round(x.t)]));
      chk(T + 'every card is inside the window and reached by a touch at its middle', r.boxes.every((x) => x.l >= 0 && x.r <= w && x.t >= 0 && x.b <= h) && r.hit.every((x, i) => x || r.disabled[i]), r.hit);   // (a card not open is a disabled button the touch falls through: the row wobbles it)
      chk(T + 'no card is under the character\'s box, name or buttons', r.boxes.every((x) => r.dlg.every((d) => x.r <= d.l || x.l >= d.r || x.b <= d.t || x.t >= d.b)), { boxes: r.boxes, dlg: r.dlg });
      chk(T + 'the number is small and in a corner', r.numbers.every(Boolean));
      chk(T + 'three star pictures on an open card (none on a locked one: only the lock) and a level picture on each card', r.stars.every((x, i) => x === (r.locks[i] ? 0 : 3)) && r.pics.every((x) => x >= 1), r);
      if (tag === 'all done') chk(T + 'nothing is faded or locked', !r.faded.some(Boolean) && !r.locks.some(Boolean));
      if (tag === 'farm half' && place === 'farm') {
        chk(T + 'level 3 and 4 are faded with the coloured lock; 1 and 2 are not', JSON.stringify(r.faded) === '[false,false,true,true]' && JSON.stringify(r.locks) === '[false,false,true,true]', { f: r.faded, l: r.locks });
        const c3 = await p.evaluate(() => { const e = document.querySelectorAll('.taskrow.cards .node.card')[2], q = e.getBoundingClientRect(), k = e.querySelector('.clock').getBoundingClientRect(); window.__said.length = 0; return { x: q.left + q.width / 2, y: q.top + q.height / 2, lockRight: q.right - k.right, lockBottom: q.bottom - k.bottom, lockW: k.width }; });
        chk(T + 'the lock is at the lower right on a round white base of 40 px or more', c3.lockRight <= 12 && c3.lockBottom <= 12 && c3.lockW >= 40, c3);
        await p.mouse.click(c3.x, c3.y); await p.waitForTimeout(300);
        chk(T + 'a touch on a locked card wobbles it and says nothing', await p.evaluate(() => document.querySelectorAll('.taskrow.cards .node.card')[2].classList.contains('shake') && window.__said.length === 0), await p.evaluate(() => window.__said));
        chk(T + 'a locked card does not open the level', await p.evaluate(() => !(typeof lvl !== 'undefined' && lvl && lvl.levelId === 'story.farm.care-life.L3')));
        const c2 = await p.evaluate(() => { const q = document.querySelectorAll('.taskrow.cards .node.card')[1].getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; });
        await p.mouse.click(c2.x, c2.y); await p.waitForFunction(() => typeof lvl !== 'undefined' && lvl && lvl.levelId === 'story.farm.care-life.L2', null, { timeout: 15000 }).then(() => chk(T + 'a touch on the open level 2 starts it', true), () => chk(T + 'a touch on the open level 2 starts it', false));
        await p.evaluate(() => welcome());
      }
    }
    chk(w + 'x' + h + ' ' + tag + ': no page errors', errs.length === 0, errs.slice(0, 2));
    await p.context().close();
  }
}

(async () => {
  for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map(async ([w, h]) => { const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true }); try { await run(b, w, h); } catch (e) { chk(w + 'x' + h + ' ran (' + String(e.message).slice(0, 160) + ')', false); } await b.close(); }));
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('ERR', e); process.exit(1); });
