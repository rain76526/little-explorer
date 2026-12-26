'use strict';
// Browser check: the puzzle in the games house. Four window sizes x four piece counts (4, 6, 9, 12): every piece and cell is at least 44 px on both sides,
// nothing scrolls, the board and the tray are on the screen. Dragging: the right cell takes the piece, a wrong cell sends it back and changes nothing;
// touch a piece then a cell does the same; a placed piece cannot be moved; all placed = done, with the two buttons, and the done mark is kept
// (its own key) while the main save is not touched. Locked pictures do not open; an old ceremonyDone alone never unlocks a new chapter.
// After two misses the cell glows; a hand shows once at the start of a visit and again after 10 s, and 10 s after that a cell glows softly.
// ONLY=<w>x<h> runs one size. SHOTS=<dir> writes screenshots (entry, half done, done) of the 4 and the 12 pieces at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-puzzle.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const fs = require('fs');
const seedAll = require('../helpers/seed-all.js');
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
const SHOTS = process.env.SHOTS || '';
const SIZES = [[320, 568], [390, 844], [568, 320], [1024, 768]].filter((s) => !process.env.ONLY || process.env.ONLY === s[0] + 'x' + s[1]);
const COUNTS = [4, 6, 9, 12].filter((n) => !process.env.COUNT || +process.env.COUNT === n);   // COUNT=<n> runs one piece count
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const table = [];

// every chapter done, the fruit shop too (the shared save leaves the fruit shop's old levels alone)
const FULL = (() => { const v = JSON.parse(seedAll.SAVE); for (let k = 1; k <= 4; k++) v.levels['math.count.fruit.L' + k] = { bestStars: 3, coinsEarned: 1 }; return JSON.stringify(v); })();
// a child of the old game: the ceremony flag of the old stories is there, the new main story was never played
const OLD = (() => { const v = JSON.parse(seedAll.SAVE); Object.keys(v.levels).filter((k) => /^story\.(forest|garden|farm|storyhouse)/.test(k)).forEach((k) => delete v.levels[k]); v.certificates = v.certificates.filter((c) => !/^story\.(forest|garden|farm|storyhouse)/.test(c.taskId)); ['cognition', 'language', 'social', 'nature'].forEach((g) => { delete v.gems[g]; }); Object.keys(v.story.chapters).forEach((c) => { v.story.chapters[c] = { ceremonyDone: '2026-12-20T00:00:00.000Z', mainlineCeremonyDone: null }; }); return JSON.stringify(v); })();

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, save, noIdle) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.addInitScript(([s, noIdle]) => { window.__LE_NO_OPENING = true; window.__pzSeed = 7; if (noIdle) window.__pzIdle = 600000; if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', s); } }, [save || FULL, noIdle]);
    await p.goto(base); await p.waitForTimeout(800);
    return p;
  }
  const toPuzzle = async (p) => { await p.click('[data-games-place]', { force: true }); await p.waitForSelector('.gamecard[data-game=puzzle]'); await p.click('.gamecard[data-game=puzzle]'); await p.waitForSelector('.pz-thumb'); };
  const toPlay = async (p, pic, n) => { await p.click('.pz-thumb[data-pic=' + pic + ']'); await p.waitForSelector('.pz-count'); await p.click('.pz-count[data-count="' + n + '"]'); await p.waitForSelector('.pz-piece'); await p.waitForTimeout(250); };
  const st = (p) => p.evaluate(() => { const s = LE.minigame.puzzleUI._state(); return { board: s.game.board.slice(), tray: s.game.tray.slice(), placed: s.game.placed, n: s.game.n, cols: s.game.cols, locked: s.locked, selected: s.selected }; });
  const rect = (p, sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }, sel);
  const dragTo = async (p, k, cell) => { const a = await rect(p, '.pz-piece[data-piece="' + k + '"]'), c = await rect(p, '.pz-cell[data-cell="' + cell + '"]'); await p.mouse.move(a.cx, a.cy); await p.mouse.down(); await p.mouse.move(a.cx + 12, a.cy + 6, { steps: 2 }); await p.mouse.move(c.cx, c.cy, { steps: 6 }); await p.mouse.up(); };
  const tapTap = async (p, k, cell) => { const a = await rect(p, '.pz-piece[data-piece="' + k + '"]'); await p.mouse.click(a.cx, a.cy); await p.waitForTimeout(60); const c = await rect(p, '.pz-cell[data-cell="' + cell + '"]'); await p.mouse.click(c.cx, c.cy); };
  const home = (p, k) => p.evaluate((q) => { const e = document.querySelector('.pz-piece[data-piece="' + q + '"]'); return { l: parseFloat(e.style.left), t: parseFloat(e.style.top), hl: e._home.x, ht: e._home.y }; }, k);
  const solidKeys = (s) => JSON.stringify([s.board, s.tray]);

  for (const [w, h] of SIZES) {
    const T = w + 'x' + h + ' ';
    for (const n of COUNTS) {
      const p = await open(w, h, FULL, true);   // (the hand has its own checks below; here it must not walk over the clicks)
      await toPuzzle(p); await toPlay(p, 'village', n);
      const info = await p.evaluate(() => {
        const stage = document.getElementById('scene-stage'), f = document.getElementById('pzfield').getBoundingClientRect(), sr = stage.getBoundingClientRect();
        const pieces = [...document.querySelectorAll('.pz-piece')].map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
        const cells = [...document.querySelectorAll('.pz-cell')].map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
        return { n: pieces.length, minPiece: Math.min(...pieces.flat()), minCell: Math.min(...cells.flat()), pw: pieces[0][0], ph: pieces[0][1], scrollY: stage.scrollHeight - stage.clientHeight, scrollX: stage.scrollWidth - stage.clientWidth, docX: document.documentElement.scrollWidth - innerWidth, docY: (getComputedStyle(document.body).overflowY === 'hidden' || getComputedStyle(document.documentElement).overflowY === 'hidden') ? 0 : document.documentElement.scrollHeight - innerHeight,   // (the scene shuts the page's own scroll)
          inside: f.left >= sr.left - 0.5 && f.right <= sr.right + 0.5 && f.top >= sr.top - 0.5 && f.bottom <= sr.bottom + 0.5, vp: f.left >= 0 && f.top >= 0 && f.right <= innerWidth && f.bottom <= innerHeight, mode: document.getElementById('pzfield').dataset.mode, fw: Math.round(f.width), fh: Math.round(f.height), sw: sr.width, sh: sr.height };
      });
      table.push([w + 'x' + h, n, info.mode, Math.round(info.pw) + 'x' + Math.round(info.ph), Math.round(info.minPiece)]);
      chk(T + n + ' pieces: ' + info.n + ' pieces on the tray, every piece and cell at least 44 px on both sides (smallest ' + Math.round(info.minPiece) + ')', info.n === n && info.minPiece >= 44 && info.minCell >= 44, info);
      chk(T + n + ' pieces: nothing scrolls (the middle, the page) and the board and the tray are wholly inside the middle and the window', info.scrollY <= 1 && info.scrollX <= 1 && info.docX <= 1 && info.docY <= 1 && info.inside && info.vp, info);
      if (SHOTS && (n === 4 || n === 12)) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: SHOTS + '/puzzle-' + n + '-' + w + 'x' + h + '-0-entry.png' }); }
      if (n === 4 || n === 12) {
        // a wrong cell: nothing changes and the piece goes back home
        let s0 = await st(p), k = s0.tray[0], wrongCell = (k + 1) % n;
        await dragTo(p, k, wrongCell); await p.waitForTimeout(500);
        let s1 = await st(p), hm = await home(p, k);
        chk(T + n + ': a piece dropped on a wrong cell changes nothing and glides back home', solidKeys(s0) === solidKeys(s1) && Math.abs(hm.l - hm.hl) < 1 && Math.abs(hm.t - hm.ht) < 1, { s0, s1, hm });
        await tapTap(p, k, wrongCell); await p.waitForTimeout(500);
        s1 = await st(p);
        chk(T + n + ': touch a piece, then a wrong cell: nothing changes, nothing stays selected', solidKeys(s0) === solidKeys(s1) && s1.selected === null, s1);
        chk(T + n + ': two misses of one piece make its cell glow', await p.evaluate((c) => !!document.querySelector('.pz-cell[data-cell="' + c + '"].glow'), k));
        // the right cell by dragging, then by touch
        await dragTo(p, k, k); await p.waitForTimeout(500);
        s1 = await st(p);
        chk(T + n + ': a piece dropped on its own cell stays there', s1.board[k] === k && s1.placed === 1 && s1.tray.indexOf(k) < 0, s1);
        const dis = await p.evaluate((q) => document.querySelector('.pz-piece[data-piece="' + q + '"]').disabled, k);
        chk(T + n + ': a placed piece cannot be taken again', dis);
        const k2 = s1.tray.find((v) => v !== null);
        await tapTap(p, k2, k2); await p.waitForTimeout(500);
        s1 = await st(p);
        chk(T + n + ': touch a piece, then its own cell: it goes in', s1.board[k2] === k2 && s1.placed === 2, s1);
        if (SHOTS && (n === 4 || n === 12)) await p.screenshot({ path: SHOTS + '/puzzle-' + n + '-' + w + 'x' + h + '-1-half.png' });
        // the rest
        for (let q = 0; q < n; q++) { const s = await st(p); if (s.board[q] === null) { await tapTap(p, q, q); await p.waitForTimeout(120); } }
        await p.waitForSelector('#pzagain', { timeout: 8000 }).catch(async (e) => { console.log('STATE', JSON.stringify(await st(p)), JSON.stringify(await p.evaluate(() => { const e = document.querySelector('.pz-piece[data-piece="1"]'); const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [Math.round(r.left), Math.round(r.top), e.className, t && t.className, t && t.dataset && JSON.stringify(t.dataset)]; }))); throw e; });
        await p.waitForTimeout(500);
        s1 = await st(p);
        chk(T + n + ': all pieces placed is done: the picture is whole and two picture buttons are there (again, other picture), 48 px or more', s1.placed === n && await p.evaluate(() => !!document.querySelector('#pzfield.complete') && ['pzagain', 'pzpics'].every((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.width >= 48 && r.height >= 48 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })));
        if (SHOTS) await p.screenshot({ path: SHOTS + '/puzzle-' + n + '-' + w + 'x' + h + '-2-done.png' });
        chk(T + n + ': the done mark is kept under its own key', await p.evaluate((c) => JSON.parse(localStorage.getItem('le-puzzle-v1')).done.village.includes(c), n));
        await p.click('#pzagain'); await p.waitForSelector('.pz-piece'); await p.waitForTimeout(200);
        s1 = await st(p);
        chk(T + n + ': play again gives a new shuffled board, nothing placed', s1.placed === 0 && s1.tray.some((v, i) => v !== i), s1);
      }
      await p.context().close();
    }
  }

  // ---- one window: the screens, the unlock rule, the save, the hand ----
  {
    const [w, h] = SIZES.some((s) => s[0] === 390) ? [390, 844] : SIZES[0];
    const T = w + 'x' + h + ' ';
    let p = await open(w, h, FULL);
    const before = await p.evaluate(() => localStorage.getItem('explorer-v8'));
    await toPuzzle(p);
    const th = await p.evaluate(() => [...document.querySelectorAll('.pz-thumb')].map((e) => [e.dataset.pic, e.dataset.state, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]));
    chk(T + 'pictures: the village and one for each released chapter, all open for a child who finished everything (' + th.map((t) => t[0] + ':' + t[1]).join(' ') + ')', th.length >= 6 && th.every((t) => t[1] === 'open' && t[2] >= 64 && t[3] >= 48) && th[0][0] === 'village', th);
    chk(T + 'pictures: no unreleased chapter is listed (no lock for a chapter that does not exist yet)', await p.evaluate(() => [...document.querySelectorAll('.pz-thumb')].every((e) => { const c = LE.minigame.puzzleCatalog.picture(e.dataset.pic).chapterId; return c === null || LE.stories.chapter(c); })));
    await p.click('.pz-thumb[data-pic=ch02]'); await p.waitForSelector('.pz-count');
    const cs = await p.evaluate(() => [...document.querySelectorAll('.pz-count')].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.count, Math.round(r.width), Math.round(r.height)]; }));
    chk(T + 'piece counts: four buttons, 4, 6, 9, 12, 64 px or more, no words on them', cs.map((c) => c[0]).join() === '4,6,9,12' && cs.every((c) => c[1] >= 64 && c[2] >= 48) && await p.evaluate(() => [...document.querySelectorAll('.pz-count')].every((e) => e.textContent.trim() === '')), cs);
    await p.click('.pz-count[data-count="4"]'); await p.waitForSelector('.pz-piece');
    // the first game of the visit: a hand shows how after half a second and no card flies or cell is filled; a touch stops it
    await p.waitForFunction(() => !!document.querySelector('.hint-hand'), null, { timeout: 4000 }).then(() => chk(T + 'the hand shows how at the start of the first game of the visit', true), () => chk(T + 'the hand shows how at the start of the first game of the visit', false));
    let s0 = await st(p);
    await p.waitForTimeout(2500);
    chk(T + 'the hand shows only the operation: nothing was placed', (await st(p)).placed === 0);
    await p.mouse.click(w / 2, 5);
    await p.waitForTimeout(150);
    chk(T + 'a touch stops the hand', await p.evaluate(() => !document.querySelector('.hint-hand')));
    // idle 10 s: the hand again; 10 s after that a cell glows softly
    await p.waitForFunction(() => !!document.querySelector('.hint-hand'), null, { timeout: 13000 }).then(() => chk(T + 'after 10 s without a touch the hand shows again', true), () => chk(T + 'after 10 s without a touch the hand shows again', false));
    chk(T + 'no cell glows yet while the hand shows (the answer is not shown first)', await p.evaluate(() => !document.querySelector('.pz-cell.glow')));
    await p.waitForFunction(() => !!document.querySelector('.pz-cell.glow'), null, { timeout: 22000 }).then(() => chk(T + 'another 10 s later the cell of a piece glows softly', true), () => chk(T + 'another 10 s later the cell of a piece glows softly', false));
    // finish one game and look at what was written
    for (let q = 0; q < 4; q++) { const s = await st(p); if (s.board[q] === null) await tapTap(p, q, q); await p.waitForTimeout(150); }
    await p.waitForSelector('#pzagain', { timeout: 8000 });
    const after = await p.evaluate(() => localStorage.getItem('explorer-v8'));
    chk(T + 'finishing a puzzle writes nothing to the main save (byte for byte)', before === after);
    chk(T + 'the mark is under its own key: ' + await p.evaluate(() => localStorage.getItem('le-puzzle-v1')), await p.evaluate(() => JSON.parse(localStorage.getItem('le-puzzle-v1')).done.ch02.join() === '4'));
    // back to the pictures: the dot is lit; a reload keeps it
    await p.click('#pzpics'); await p.waitForSelector('.pz-thumb');
    chk(T + 'back on the pictures the finished one shows a lit dot', await p.evaluate(() => document.querySelectorAll('.pz-thumb[data-pic=ch02] .pz-dots i.on').length === 1));
    await p.reload(); await p.waitForSelector('.pz-thumb', { timeout: 15000 });   // (the address #games/puzzle brings the pictures back)
    chk(T + 'after a reload the lit dot is still there', await p.evaluate(() => document.querySelectorAll('.pz-thumb[data-pic=ch02] .pz-dots i.on').length === 1));
    // the way back
    await p.click('#pzback'); await p.waitForSelector('.gamecard[data-game=puzzle]');
    chk(T + 'the back button of the pictures goes to the games house', true);
    await p.context().close();

    // an old child: the ceremony flag of the old stories is there but the new main story was not played: those pictures stay locked
    p = await open(w, h, OLD);
    await toPuzzle(p);
    const old = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pz-thumb')].map((e) => [e.dataset.pic, e.dataset.state])));
    chk(T + 'the old save is a real one (it was accepted: the chapters keep their old ceremonyDone)', await p.evaluate(() => ['ch02', 'ch03', 'ch04', 'ch05'].every((c) => !!state.story.chapters[c] && !!state.story.chapters[c].ceremonyDone && !state.story.chapters[c].mainlineCeremonyDone)));
    chk(T + 'an old save with ceremonyDone and no new main story: the village is open, ch02 to ch05 are locked', old.village === 'open' && ['ch02', 'ch03', 'ch04', 'ch05'].every((c) => old[c] === 'locked'), old);
    await p.click('.pz-thumb[data-pic=ch02]'); await p.waitForTimeout(400);
    chk(T + 'a locked picture does not open', await p.evaluate(() => !document.querySelector('.pz-count') && !!document.querySelector('.pz-thumb')));
    chk(T + 'a locked picture has a lock and no dots', await p.evaluate(() => !!document.querySelector('.pz-thumb[data-pic=ch02] .pz-lock') && !document.querySelector('.pz-thumb[data-pic=ch02] .pz-dots')));
    await p.context().close();

    // a broken puzzle key reads as nothing and the game still plays
    p = await open(w, h, FULL);
    await p.evaluate(() => localStorage.setItem('le-puzzle-v1', '{not json'));
    await toPuzzle(p); await toPlay(p, 'village', 4);
    chk(T + 'a broken puzzle save reads as nothing and the game plays', (await st(p)).n === 4);
    await p.context().close();
  }

  // the two explorers: one puzzle, two village pictures (a girl sees the girl one); the big pictures are fetched only when the board opens
  {
    const [w, h] = [390, 844];
    for (const [gender, want] of [['girl', /puzzle\.village-girl\.webp/], ['boy', /puzzle\.village\.webp/]]) {
      const v = JSON.parse(FULL); v.hero.gender = gender;
      const p = await open(w, h, JSON.stringify(v), true);
      const big = []; p.on('request', (r) => { if (/puzzle\.[a-z0-9-]+\.webp$/.test(r.url()) && !/thumb/.test(r.url())) big.push(r.url().split('/').pop()); });
      await toPuzzle(p); await p.waitForTimeout(500);
      chk('390x844 ' + gender + ': the list loads no big picture (only the 300x225 ones): ' + JSON.stringify(big), big.length === 0);
      await p.click('.pz-thumb[data-pic=village]'); await p.waitForSelector('.pz-count'); await p.waitForTimeout(300);
      chk('390x844 ' + gender + ': the piece counts load no big picture either: ' + JSON.stringify(big), big.length === 0);
      await p.click('.pz-count[data-count="4"]'); await p.waitForSelector('.pz-piece'); await p.waitForTimeout(500);
      const bg = await p.evaluate(() => document.querySelector('.pz-piece').style.backgroundImage);
      chk('390x844 ' + gender + ': the board shows the village picture of this explorer and fetches only that one big picture (' + big.join() + ')', want.test(bg) && big.length === 1 && want.test(big[0]), { bg, big });
      await p.context().close();
    }
  }

  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  console.log('\nsmallest piece (window, count, arrangement, piece w x h, smallest side):');
  table.forEach((r) => console.log('  ' + r.join('  ')));
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); await b.close(); process.exit(fail ? 1 : 0);
})();
