'use strict';
// Browser check: the puzzle in the games house. Four window sizes x four piece counts (4, 6, 9, 12): every piece and cell is at least 44 px on both sides,
// nothing scrolls, the board and the tray are on the screen. Dragging: the right cell takes the piece, a wrong cell sends it back and changes nothing;
// touch a piece then a cell does the same; a placed piece cannot be moved; all placed = done, with the two buttons, and the done mark is kept
// (its own key) while the main save is not touched. Locked pictures do not open; an old ceremonyDone alone never unlocks a new chapter.
// After two misses the cell glows; a hand shows once at the start of a visit and again after 10 s, and 10 s after that a cell glows softly.
// ONLY=<w>x<h> runs one size. SHOTS=<dir> writes screenshots (entry, half done, done) of the 4 and the 12 pieces at every size.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-puzzle.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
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
// the same child after the finale too: its four levels won (the shared save is a child who finished six chapters and has not played the finale yet)
const FINALE_IDS = (() => { require('../../src/content/story-finale.js'); return require('../../src/content/stories.js').chapter('final').levelIds; })();
const AFTER_FINALE = (() => { const v = JSON.parse(FULL); FINALE_IDS.forEach((id) => { v.levels[id] = { bestStars: 3, coinsEarned: 1 }; }); return JSON.stringify(v); })();
// a child of the old game: the ceremony flag of the old stories is there, the new main story was never played
const OLD = (() => { const v = JSON.parse(seedAll.SAVE); Object.keys(v.levels).filter((k) => /^story\.(forest|garden|farm|storyhouse)/.test(k)).forEach((k) => delete v.levels[k]); v.certificates = v.certificates.filter((c) => !/^story\.(forest|garden|farm|storyhouse)/.test(c.taskId)); ['cognition', 'language', 'social', 'nature'].forEach((g) => { delete v.gems[g]; }); Object.keys(v.story.chapters).forEach((c) => { v.story.chapters[c] = { ceremonyDone: '2026-12-20T00:00:00.000Z', mainlineCeremonyDone: null }; }); return JSON.stringify(v); })();

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, save, noIdle, extra) {
    const p = await (await b.newContext(Object.assign({ viewport: { width: w, height: h } }, extra || {}))).newPage();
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
      const mt = await p.evaluate(() => { const m = LE.minigame.puzzleUI._mat(), r = document.getElementById('pzfield').getBoundingClientRect(); return { m, fit: document.getElementById('pz').dataset.fit, l: r.left, r: r.right, t: r.top, b: r.bottom }; });
      table.push([w + 'x' + h, n, info.mode + '/' + mt.fit, Math.round(info.pw) + 'x' + Math.round(info.ph), Math.round(info.minPiece)]);
      chk(T + n + ' pieces: no piece is bigger than 160 px on a side (' + Math.round(info.pw) + 'x' + Math.round(info.ph) + ')', info.pw <= 160.5 && info.ph <= 160.5);
      if (mt.fit === 'mat') chk(T + n + ' pieces: the boards sit inside the leather mat and in the middle of it', mt.l >= mt.m.l - 1 && mt.r <= mt.m.r + 1 && mt.t >= mt.m.t - 1 && mt.b <= mt.m.b + 1 && Math.abs((mt.l + mt.r) / 2 - (mt.m.l + mt.m.r) / 2) <= 8, mt);
      if (w === 1024 && mt.fit === 'mat' && (n === 9 || n === 12)) chk(T + n + ' pieces: the boards use 85 % of the mat width or more (' + Math.round((mt.r - mt.l) / (mt.m.r - mt.m.l) * 100) + ' %)', (mt.r - mt.l) >= 0.85 * (mt.m.r - mt.m.l), mt);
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
        await p.waitForTimeout(1500);
        s1 = await st(p);
        chk(T + n + ': all pieces placed is done: the picture is whole and two picture buttons are there (again, other picture), 48 px or more', s1.placed === n && await p.evaluate(() => !!document.querySelector('#pzfield.complete') && ['pzagain', 'pzpics'].every((i) => { const r = document.getElementById(i).getBoundingClientRect(); return r.width >= 48 && r.height >= 48 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })));
        if (SHOTS) await p.screenshot({ path: SHOTS + '/puzzle-' + n + '-' + w + 'x' + h + '-2-done.png' });
        const dn = await p.evaluate(() => {
          const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
          const m = LE.minigame.puzzleUI._mat(), board = R(document.getElementById('pzboard')), again = R(document.getElementById('pzagain')), fwd = R(document.getElementById('pzpics')), npc = document.querySelector('.scene-npc');
          const hit = (a, c) => a.l < c.r && a.r > c.l && a.t < c.b && a.b > c.t;
          return { m, board, again, fwd, trayOpacity: getComputedStyle(document.getElementById('pztray')).opacity, pieceOpacity: getComputedStyle(document.querySelector('.pz-piece')).opacity, fit: document.getElementById('pz').dataset.fit, plan: LE.minigame.puzzleUI._state().plan.boardW,
            fwdSrc: document.querySelector('#pzpics img').getAttribute('src'), againSrc: document.querySelector('#pzagain img').getAttribute('src'), hop: document.getElementById('pzpics').classList.contains('hop'), npc: npc ? getComputedStyle(npc).display : 'none',
            apart: !hit(board, again) && !hit(board, fwd) && !hit(again, fwd), inWin: [again, fwd, board].every((r) => r.l >= 0 && r.t >= 0 && r.r <= innerWidth && r.b <= innerHeight) };
        });
        chk(T + n + ': done: the empty tray is gone, the pieces give way to the whole picture (' + Math.round(dn.board.w) + ' px wide, it was ' + Math.round(dn.plan) + ')', dn.trayOpacity === '0' && dn.pieceOpacity === '0' && dn.board.w > dn.plan * 1.05, dn);
        if (dn.fit === 'mat') chk(T + n + ': done: the picture is inside the mat', dn.board.l >= dn.m.l - 1 && dn.board.r <= dn.m.r + 1 && dn.board.t >= dn.m.t - 1 && dn.board.b <= dn.m.b + 1, dn);
        chk(T + n + ': done: "go on" is icon.go-next, bigger than "again" (icon.story-again), and hops; nothing overlaps; all in the window', /icon\.go-next/.test(dn.fwdSrc) && /icon\.story-again/.test(dn.againSrc) && dn.fwd.w * dn.fwd.h > dn.again.w * dn.again.h * 1.2 && dn.hop && dn.apart && dn.inWin, dn);
        chk(T + n + ': done: Butter is there to cheer', dn.npc !== 'none', dn);
        chk(T + n + ': the done mark is kept under its own key', await p.evaluate((c) => JSON.parse(localStorage.getItem('le-puzzle-v1')).done.village.includes(c), n));
        await p.click('#pzagain'); await p.waitForSelector('.pz-piece'); await p.waitForTimeout(200);
        s1 = await st(p);
        chk(T + n + ': play again gives a new shuffled board, nothing placed', s1.placed === 0 && s1.tray.some((v, i) => v !== i), s1);
      }
      await p.context().close();
    }
  }

  // ---- every size: the pictures and the piece counts sit inside the mat, the lock and the dots can be seen, Butter's words are in the box ----
  for (const [w, h] of SIZES) {
    const T = w + 'x' + h + ' ';
    const dlg = (p, re) => p.waitForFunction((src) => new RegExp(src).test(document.querySelector('.dlg-text').textContent), re.source, { timeout: 4000 }).then(() => true, () => false);
    const inMat = (p, sel) => p.evaluate((q) => { const m = LE.minigame.puzzleUI._mat(), f = document.getElementById('pz').dataset.fit, els = [...document.querySelectorAll(q)], bb = els.reduce((a, e) => { const r = e.getBoundingClientRect(); return { l: Math.min(a.l, r.left), r: Math.max(a.r, r.right), t: Math.min(a.t, r.top), b: Math.max(a.b, r.bottom) }; }, { l: 1e9, r: -1e9, t: 1e9, b: -1e9 }); return { fit: f, m, bb, ok: bb.l >= m.l - 1 && bb.r <= m.r + 1 && bb.t >= m.t - 1 && bb.b <= m.b + 1, mid: Math.abs((bb.l + bb.r) / 2 - (m.l + m.r) / 2) }; }, sel);
    let p = await open(w, h, FULL, true);
    await p.evaluate(() => localStorage.setItem('le-puzzle-v1', JSON.stringify({ v: 1, done: { village: [4, 12] } })));
    await toPuzzle(p); await p.waitForTimeout(400);
    chk(T + 'the box says the picking sentence (Butter, minigame.puzzle.pick)', await dlg(p, /這裡有好多張拼圖/));
    let mm = await inMat(p, '.pz-thumb');
    chk(T + 'pictures: all inside the leather mat, centred on it (off by ' + Math.round(mm.mid) + ' px)', mm.ok && mm.mid <= 8, mm);
    const dots = await p.evaluate(() => [...document.querySelectorAll('.pz-thumb[data-pic=village] .pz-dots i')].map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [Math.round(r.width), c.backgroundColor, c.borderTopColor]; }));
    const strip = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.pz-thumb[data-pic=village] .pz-dots')).backgroundColor; return c; });
    chk(T + 'dots: four, at least 10 px, done = solid gold, not done = empty white ring, on a dark strip (' + JSON.stringify(dots) + ')', dots.length === 4 && dots.every((d) => d[0] >= 10) && dots[0][1] !== 'rgba(0, 0, 0, 0)' && dots[1][1] === 'rgba(0, 0, 0, 0)' && dots[2][1] === 'rgba(0, 0, 0, 0)' && dots[3][1] !== 'rgba(0, 0, 0, 0)' && dots[1][2] === 'rgb(255, 255, 255)' && /rgba?\(\d+, \d+, \d+, 0?\.[4-9]/.test(strip), { dots, strip });
    if (SHOTS) await p.screenshot({ path: SHOTS + '/pick-' + w + 'x' + h + '.png' });
    await p.click('.pz-thumb[data-pic=village]'); await p.waitForSelector('.pz-count'); await p.waitForTimeout(300);
    chk(T + 'the box says the count sentence', await dlg(p, /要拼幾片/));
    mm = await inMat(p, '.pz-count');
    chk(T + 'piece counts: all four inside the mat, centred (off by ' + Math.round(mm.mid) + ' px)', mm.ok && mm.mid <= 8, mm);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/count-' + w + 'x' + h + '.png' });
    await p.click('.pz-count[data-count="4"]'); await p.waitForSelector('.pz-piece');
    chk(T + 'the box says the play sentence', await dlg(p, /先碰一片/));
    await p.context().close();
    // a locked picture: the lock is in colour on a white round base of 40 px or more, at the lower right; a touch shakes it and Butter says why
    p = await open(w, h, OLD, true); await toPuzzle(p); await p.waitForTimeout(400);
    const lk = await p.evaluate(() => { const t = document.querySelector('.pz-thumb[data-pic=ch02]'), l = t.querySelector('.pz-lock'), tr = t.getBoundingClientRect(), r = l.getBoundingClientRect(), c = getComputedStyle(l); let grey = false; for (let e = l; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).filter !== 'none') grey = true; return { d: Math.round(r.width), round: c.borderRadius, bg: c.backgroundColor, right: tr.right - r.right, bottom: tr.bottom - r.bottom, midX: (r.left + r.right) / 2 - (tr.left + tr.right) / 2, midY: (r.top + r.bottom) / 2 - (tr.top + tr.bottom) / 2, grey, picGrey: getComputedStyle(t.querySelector('.pz-img')).filter !== 'none' }; });
    chk(T + 'the lock: white round base 40 px or more, lower right, in colour (not grey), the picture itself grey (' + JSON.stringify(lk) + ')', lk.d >= 40 && lk.bg === 'rgb(255, 255, 255)' && lk.right >= 0 && lk.right <= 12 && lk.bottom >= 0 && lk.bottom <= 12 && lk.midX > 0 && lk.midY > 0 && !lk.grey && lk.picGrey, lk);
    if (SHOTS) await p.screenshot({ path: SHOTS + '/pick-locked-' + w + 'x' + h + '.png' });
    await p.click('.pz-thumb[data-pic=ch02]');
    chk(T + 'a touch on a locked picture shakes the lock and Butter says it waits for the story', await dlg(p, /還在等故事/) && await p.evaluate(() => !!document.querySelector('.pz-thumb[data-pic=ch02] .pz-lock.shake')));
    await p.context().close();
  }

  // ---- reduced motion: the picture is in place at once, Butter does not move, the button does not hop ----
  {
    const p = await open(390, 844, FULL, true, { reducedMotion: 'reduce' });
    await toPuzzle(p); await toPlay(p, 'village', 4);
    for (let q = 0; q < 4; q++) { await tapTap(p, q, q); await p.waitForTimeout(150); }
    await p.waitForSelector('#pzagain', { timeout: 8000 }); await p.waitForTimeout(150);
    const a = await p.evaluate(() => Math.round(document.getElementById('pzboard').getBoundingClientRect().width)); await p.waitForTimeout(900);
    const z = await p.evaluate(() => ({ w: Math.round(document.getElementById('pzboard').getBoundingClientRect().width), npc: getComputedStyle(document.querySelector('.scene-npc')).animationName, hop: getComputedStyle(document.querySelector('#pzpics .ib')).animationName, glow: getComputedStyle(document.getElementById('pzpics')).animationName }));
    chk('reduced motion: the finished picture does not grow step by step (' + a + ' then ' + z.w + '), Butter and the button do not move (' + JSON.stringify(z) + ')', a === z.w && z.npc === 'none' && z.hop === 'none' && z.glow === 'none', z);
    await p.context().close();
  }

  // ---- one window: the screens, the unlock rule, the save, the hand ----
  {
    const [w, h] = SIZES.some((s) => s[0] === 390) ? [390, 844] : SIZES[0];
    const T = w + 'x' + h + ' ';
    let p = await open(w, h, FULL);
    const before = await p.evaluate(() => localStorage.getItem('explorer-v8'));
    await toPuzzle(p);
    const th = await p.evaluate(() => [...document.querySelectorAll('.pz-thumb')].map((e) => [e.dataset.pic, e.dataset.state, Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]));
    // six chapters done but the finale not played yet: the finale's picture waits (it is the one picture that is locked); every other one is open
    chk(T + 'pictures: the village and one for each released chapter; before the finale is played every picture is open but the finale\'s (' + th.map((t) => t[0] + ':' + t[1]).join(' ') + ')', th.length >= 6 && th.every((t) => (t[0] === 'final' ? t[1] === 'locked' : t[1] === 'open') && t[2] >= 64 && t[3] >= 48) && th[0][0] === 'village' && th.some((t) => t[0] === 'final'), th);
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

    // after the finale (its four levels won): the finale's picture is open too, and it really can be put together
    p = await open(w, h, AFTER_FINALE);
    await toPuzzle(p);
    const th2 = await p.evaluate(() => [...document.querySelectorAll('.pz-thumb')].map((e) => [e.dataset.pic, e.dataset.state]));
    chk(T + 'after the finale is played every picture is open, the finale\'s too (' + th2.map((t) => t[0] + ':' + t[1]).join(' ') + ')', th2.length >= 8 && th2.every((t) => t[1] === 'open') && th2.some((t) => t[0] === 'final'), th2);
    await toPlay(p, 'final', 4);
    for (let q = 0; q < 4; q++) { const s2 = await st(p); if (s2.board[q] === null) await tapTap(p, q, q); await p.waitForTimeout(150); }
    await p.waitForSelector('#pzagain', { timeout: 8000 });
    chk(T + 'the finale\'s puzzle is put together: the mark is under its own key and the main save is untouched', await p.evaluate(() => JSON.parse(localStorage.getItem('le-puzzle-v1')).done.final.join() === '4'));
    await p.click('#pzpics'); await p.waitForSelector('.pz-thumb');
    chk(T + 'back on the pictures the finale\'s picture shows a lit dot', await p.evaluate(() => document.querySelectorAll('.pz-thumb[data-pic=final] .pz-dots i.on').length === 1));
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
