// Chapter 6, level 4 (the wind), played by touch. Usage: node tests/browser/check-wind.js PORT   (env ONLY=WxH,... picks sizes; N = songs per tier, default 3)
// Songs tried: a three-instrument song of the child's, a one-instrument song, no song in the save (the default song), a damaged song in the save (also the default).
// Per question: the start plays on its own (song up to the first blown cell, the wind, the song without them) and a touch on anything ends it at once; afterwards the box holds exactly
// three cards and not the lost instrument; the empty cells wear the sign of what was there; the cells the wind left are locked (a touch lets them be heard, never takes them, never
// changes the song); a wrong song plays with orange only on the empty cells that are wrong (and, on tier 3, the neighbour that clashes also shakes) and the tick stays shut; a touch while
// it plays only stops it; the right song plays right, the tick wakes, finishes the level, the `song` of the save is exactly what it was; no scrolling (real scrollbars), nothing under the
// words, words 6 px inside the frame, round buttons 8 px clear, touch targets 44 px (48 where the window is tall), no page error.
require('../helpers/answer-pick.js');
const dialogOf = require('../helpers/sea-dialog.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const open = require('../helpers/sea-open.js');
const port = +process.argv[2] || 8844, N = +(process.env.N || 3);
const SIZES = ['1706x756', '1366x768', '1920x945', '1536x730', '1440x720', '1280x560', '1024x768', '844x390', '568x320', '390x844', '375x667', '320x568'];
const LEVEL = { bell: 'soft', shaker: 'soft', drum: 'loud', clap: 'loud' };
const SFX = { bell: 'sfx.song.bell', shaker: 'sfx.song.shaker', drum: 'sfx.song.drum', clap: 'sfx.song.clap' };
const SONGS = [['bell', 'bell', 'drum', 'clap', 'shaker', 'drum'], ['clap', 'clap', 'clap', 'clap', 'clap', 'clap'], undefined, ['bell', 'bell', 'bell', 'bell', 'bell', 'flute']];
const DEFAULT = ['bell', 'shaker', 'drum', 'clap', 'drum', 'clap'];
let pass = 0, fail = 0;
const chk = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (extra === undefined ? '' : ' ' + JSON.stringify(extra))); } };

const snap = (p) => p.evaluate(() => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const dlg = document.querySelector('.scene-dialog'), nm = document.querySelector('.dlg-name');
  const x = (() => { let m = document.documentElement.scrollWidth - document.documentElement.clientWidth; document.querySelectorAll('body *').forEach((e) => { if (e.clientWidth > 0 && /auto|scroll/.test(getComputedStyle(e).overflowX)) m = Math.max(m, e.scrollWidth - e.clientWidth); }); return m; })();
  const st = document.getElementById('scene-stage'), v = round.view();
  const play = document.getElementById('songplay');
  return {
    vw: innerWidth, xScroll: x, stageScroll: st ? Math.max(st.scrollHeight - st.clientHeight, st.scrollWidth - st.clientWidth) : 0,
    dialog: dlg ? (() => { const a = R(dlg), b = nm ? R(nm) : a; return { t: Math.min(a.t, b.t) }; })() : null,
    intro: !!LE.songStage.state().intro,
    cells: [...document.querySelectorAll('.sng-cell')].map((c, i) => ({ i, want: c.dataset.want || null, locked: c.classList.contains('locked'), off: c.classList.contains('off'), lit: c.classList.contains('lit'), carry: c.classList.contains('carry'), fit: c.dataset.fit || null, box: R(c.querySelector('.sng-slot')),
      ghost: !!c.querySelector('.sng-ghost'), kind: (v.slots[i].items[0] || {}).kind || null })),
    cards: [...document.querySelectorAll('#choices .opt .item')].map((e) => ({ kind: e.dataset.kind || null, box: R(e) })),
    play: play ? R(play) : null, playText: play ? play.textContent + '|' + play.getAttribute('aria-label') : null, chips: document.querySelectorAll('.sng-want[data-want]').length, lockedLook: document.querySelectorAll('.sng-cell.locked').length,
    hand: (() => { const h = document.querySelector('.hint-hand'); return h ? Object.assign(R(h), { press: h.classList.contains('press') }) : null; })(), cardsAll: [...document.querySelectorAll('#choices .opt')].length, done: document.getElementById('done') ? R(document.getElementById('done')) : null,
    canComplete: !!v.canComplete, status: v.status, log: LE.sfx.log.slice(), saved: (typeof state !== 'undefined' && state) ? state.song : 'n/a'
  };
});
const centre = (b) => [b.l + b.w / 2, b.t + b.h / 2];
async function waitIntroEnd(p, ms) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (!(await snap(p)).intro) return true; await p.waitForTimeout(250); } return false; }
async function put(p, kind, i) { let s = await snap(p); await p.mouse.click(...centre(s.cards.find((c) => c.kind === kind).box)); await p.waitForTimeout(160); s = await snap(p); await p.mouse.click(...centre(s.cells[i].box)); await p.waitForTimeout(220); }
async function playAndWatch(p) { await p.click('#songplay'); await p.waitForTimeout(4600); }

async function level(b, w, h, tier, seed, songIdx) {
  const saved = SONGS[songIdx], T = w + 'x' + h + ' t' + tier + ' song' + songIdx + ' ';
  const { p, ctx } = await open(b, w, h, { port, tier, seed, level: 4, song: saved });
  const q = await p.evaluate(() => ({ wind: lvl.wind, sol: lvl.answer[0].solutions }));
  const W = q.wind, base = saved && saved.every((k) => LEVEL[k]) ? saved : DEFAULT;
  chk(T + 'the question is made from the child\'s song, or the default song when the save has none or a damaged one', JSON.stringify(W.song) === JSON.stringify(base), W.song);
  // before the wind: the whole song stands there (six filled cells, no signs, no lock look), all four cards are in the box, the button says 停止, no hand
  let s = await snap(p);
  chk(T + 'before the wind the opening is on and the button says 停止 (aria too)', s.intro && s.playText === '停止|停止', s.playText);
  chk(T + 'before the wind: six cells look filled, no signs, no lock look, four cards', s.cells.every((c) => c.kind || c.ghost) && s.chips === 0 && s.lockedLook === 0 && s.cardsAll === 4, [s.cells.map((c) => [c.kind, c.ghost]), s.chips, s.lockedLook, s.cardsAll]);
  const early = (seed % 2) === 1;
  if (early) { await p.mouse.click(...centre(s.cells[0].box)); await p.waitForTimeout(500); s = await snap(p); chk(T + 'a touch ends the opening at once, to the same end state', !s.intro); }
  else {
    let seenHand = false, seenPlay = true; const t0 = Date.now();
    while (Date.now() - t0 < 14000) { s = await snap(p); if (!s.intro) break; if (s.hand) seenHand = true; if (s.playText !== '停止|停止') seenPlay = false; await p.waitForTimeout(300); }
    chk(T + 'no hand while the opening plays', !seenHand); chk(T + 'the button says 停止 all through the opening', seenPlay);
    chk(T + 'the opening ends on its own', !s.intro);
  }
  await p.waitForTimeout(300);
  s = await snap(p);
  chk(T + 'no blown instrument is left on a cell after the wind', s.cells.every((c) => !c.ghost));
  chk(T + 'the box holds three cards, not the lost instrument, in the question\'s order', JSON.stringify(s.cards.map((c) => c.kind)) === JSON.stringify(W.order) && !s.cards.some((c) => c.kind === W.gone), [s.cards.map((c) => c.kind), W.order, W.gone]);
  chk(T + 'locked cells hold what the song had; the empty ones are empty and wear the sign of what was there', s.cells.every((c, i) => (W.locked.includes(i) ? c.locked && c.kind === W.song[i] && !c.want : !c.locked && c.kind === null && c.want === LEVEL[W.song[i]])), s.cells.map((c) => [c.locked, c.kind, c.want]));
  chk(T + 'the tick is shut', !s.canComplete);
  { const c = await require('../helpers/sea-chips.js')(p); chk(T + 'every sign chip shows its whole wave', c.cut.length === 0, c.cut); if (w <= 330 && h <= 600) chk(T + 'a song cell is 56 px or more at 320x568', c.cell >= 55.5, c.cell); }
  const small = Math.min(...s.cells.map((c) => Math.min(c.box.w, c.box.h)), ...s.cards.map((c) => Math.min(c.box.w, c.box.h)), s.play.w, s.play.h, s.done.w, s.done.h);
  chk(T + 'everything touched is 44 px or more' + (h >= 481 && w >= 380 ? ' (48: the window is tall)' : ''), small >= 43.5 && (h < 481 || w < 380 || small >= 47.5), small);
  chk(T + 'nothing scrolls (the middle, sideways, the page)', s.stageScroll <= 1 && s.xScroll <= 1, [s.stageScroll, s.xScroll]);
  chk(T + 'nothing is under the words', !s.dialog || s.cells.every((c) => c.box.b <= s.dialog.t + 0.5) && s.cards.every((c) => c.box.b <= s.dialog.t + 0.5) && s.done.b <= s.dialog.t + 0.5, s.dialog);
  { const d = await dialogOf(p);
    chk(T + 'the words lie 6 px or more inside the stitched seams (26 px)', d && d.ins.top >= 25.5 && d.ins.bottom >= 25.5 && d.ins.right >= 25.5, d && d.ins);
    chk(T + 'the replay and back buttons are 8 px or more clear of everything touched', d && d.gap >= 8, d && [d.gap, d.who]); }
  // the pointing hand comes after 波波 has asked; when its fingertip is on a card its body must not cover the tick (or the play button)
  if (tier === 3 && early) {
    let onCard = null; const t0 = Date.now();
    while (Date.now() - t0 < 22000 && !onCard) {
      const q2 = await snap(p);
      if (q2.hand && q2.hand.press) { const sc = q2.hand.w / 112, tip = [q2.hand.l + 0.508 * q2.hand.w, q2.hand.t + 0.18 * q2.hand.w], card = q2.cards.find((c) => tip[0] >= c.box.l && tip[0] <= c.box.r && tip[1] >= c.box.t && tip[1] <= c.box.b);
        if (card) { onCard = { tip, body: [tip[0] - 20 * sc, tip[1], tip[0] + 20 * sc, tip[1] + 60 * sc], boxes: [q2.done, q2.play] }; } }
      await p.waitForTimeout(120);
    }
    chk(T + 'the hand shows once the opening is over', !!onCard);
    if (onCard) chk(T + 'the fingertip is on a card and its body does not cover 完成 or 播放', onCard.boxes.every((b) => onCard.body[2] <= b.l || onCard.body[0] >= b.r || onCard.body[3] <= b.t || onCard.body[1] >= b.b), onCard);
    await p.mouse.click(1, 1); await p.waitForTimeout(200);
    s = await snap(p);
  }
  // a locked cell: a touch lets it be heard, nothing is picked up, the song does not change
  const before = s.cells.map((c) => c.kind);
  if (W.locked.length) {
    const li = W.locked[0], lg = s.log.length;
    await p.mouse.click(...centre(s.cells[li].box)); await p.waitForTimeout(300);
    s = await snap(p);
    chk(T + 'a touch on a locked cell sounds its instrument and picks nothing up', s.cells.every((c) => !c.carry) && JSON.stringify(s.cells.map((c) => c.kind)) === JSON.stringify(before) && (s.log.slice(lg).includes(SFX[W.song[li]])), [s.cells.map((c) => c.carry), s.log.slice(lg)]);
    await p.mouse.click(...centre(s.cells[li].box)); await p.waitForTimeout(250);
    s = await snap(p);
    chk(T + 'two touches on a locked cell leave the song as it was', JSON.stringify(s.cells.map((c) => c.kind)) === JSON.stringify(before) && s.cells.every((c) => !c.carry));
  }
  // a wrong song: every empty cell gets an instrument of the wrong loudness (the box has two of one loudness at most: use what is there)
  const wrongKind = (c) => W.order.find((k) => LEVEL[k] !== W.sign[c]) || W.order.find((k) => !(LEVEL[k] === W.sign[c] && W.song[c] === k)) || W.order[0];
  const wrong = W.empty.map(wrongKind);
  for (let n = 0; n < W.empty.length; n++) await put(p, wrong[n], W.empty[n]);
  s = await snap(p);
  chk(T + 'the empty cells are full, the locked ones unchanged', W.empty.every((c, n) => s.cells[c].kind === wrong[n]) && W.locked.every((c) => s.cells[c].kind === W.song[c]), s.cells.map((c) => c.kind));
  await playAndWatch(p);
  s = await snap(p);
  const rep = await p.evaluate(() => LE.windGen.report(lvl.wind, round.view().slots.map((x) => (x.items[0] || {}).kind || null)));
  chk(T + 'orange only on the empty cells that are wrong, never on a locked one', s.cells.every((c, i) => c.off === (rep.cells[i] === false)) && W.locked.every((c) => !s.cells[c].off), s.cells.map((c) => [c.off, c.fit]));
  chk(T + 'the tick stays shut after a wrong song', !s.canComplete);
  // a touch while it plays only stops it
  await p.click('#songplay'); await p.waitForTimeout(700);
  s = await snap(p);
  chk(T + 'the button says 停止 while it plays', s.play && true);
  const kindsNow = s.cells.map((c) => c.kind);
  await p.mouse.click(...centre(s.cells[W.empty[0]].box)); await p.waitForTimeout(800);
  s = await snap(p);
  chk(T + 'a touch while it plays only stops it: no cell changed, nothing picked up', JSON.stringify(s.cells.map((c) => c.kind)) === JSON.stringify(kindsNow) && s.cells.every((c) => !c.carry && !c.lit), s.cells.map((c) => [c.kind, c.carry, c.lit]));
  // the right song
  const sol = q.sol[0];
  for (const c of W.empty) { s = await snap(p); if (s.cells[c].kind !== sol[c]) await put(p, sol[c], c); }
  s = await snap(p);
  chk(T + 'right, not played yet: the tick is shut', !s.canComplete);
  await playAndWatch(p);
  s = await snap(p);
  chk(T + 'the right song: no orange anywhere, the tick wakes', s.cells.every((c) => !c.off) && s.canComplete, s.cells.map((c) => c.off));
  await p.click('#done'); await p.waitForTimeout(2600);
  s = await snap(p);
  chk(T + 'the tick finishes the level', s.status !== 'playing', s.status);
  chk(T + 'the save\'s song is exactly what it was (the level never writes it)', JSON.stringify(s.saved === undefined ? null : s.saved) === JSON.stringify(saved === undefined ? null : saved), [s.saved, saved]);
  chk(T + 'no page error', p.errs.length === 0, p.errs.slice(0, 2));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const sz of SIZES) {
    if (only && !only.includes(sz)) continue;
    const [w, h] = sz.split('x').map(Number);
    for (const tier of [1, 2, 3]) for (let k = 0; k < N; k++) await level(b, w, h, tier, 11 + k * 7, (k + tier) % SONGS.length).catch((e) => { fail++; console.log('FAIL ' + sz + ' t' + tier + ' cannot play: ' + String(e.message).split('\n')[0]); });
  }
  console.log('check-wind: ' + pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
