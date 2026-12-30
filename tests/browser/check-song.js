// Chapter 6, level 3 (the song), played by touch. Usage: node tests/browser/check-song.js PORT   (env ONLY=WxH,... picks sizes; N = questions per tier, default 3; SILENT=1 plays
// with no audio at all)
// Per question: six cells in reading order, four cards, the little moon / big sun chips are where the question says; a touch on a card sounds it (the id of its sound is logged) and the card
// then wears its wave; a card picked up and put in a cell fills it (the cell shows the wave of the instrument); a play lights the cells one after the other in order, on a steady beat;
// a cell that asked for what it did not get is orange and shaken, the tick stays shut; a touch on a cell while it plays stops the song; the song put right (the wrong cells changed one by
// one) plays right: green, the tick wakes; changing one cell shuts it again; the tick finishes the level and the song is in the save (`song` field) and is played once more;
// nothing scrolls (sideways too, real scrollbars), nothing is under the box of words, everything touched is 44 px or more (48 where the window allows), no page error.
require('../helpers/answer-pick.js');
const dialogOf = require('../helpers/sea-dialog.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const open = require('../helpers/sea-open.js');
const port = +process.argv[2] || 8844, N = +(process.env.N || 3), SILENT = !!process.env.SILENT;
const SIZES = ['1706x756', '1366x768', '1920x945', '1536x730', '1440x720', '1280x560', '1024x768', '844x390', '568x320', '390x844', '375x667', '320x568'];
const LEVEL = { bell: 'soft', shaker: 'soft', drum: 'loud', clap: 'loud' };
const SFX = { bell: 'sfx.song.bell', shaker: 'sfx.song.shaker', drum: 'sfx.song.drum', clap: 'sfx.song.clap' };
const fits = (w, k) => !w || LEVEL[k] === w;
let pass = 0, fail = 0;
const chk = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (extra === undefined ? '' : ' ' + JSON.stringify(extra))); } };

const snap = (p) => p.evaluate(() => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const dlg = document.querySelector('.scene-dialog'), nm = document.querySelector('.dlg-name');
  const x = (() => { let m = document.documentElement.scrollWidth - document.documentElement.clientWidth; document.querySelectorAll('body *').forEach((e) => { if (e.clientWidth > 0 && /auto|scroll/.test(getComputedStyle(e).overflowX)) m = Math.max(m, e.scrollWidth - e.clientWidth); }); return m; })();
  const st = document.getElementById('scene-stage'), v = round.view();
  return {
    vw: innerWidth, vh: innerHeight, xScroll: x, stageScroll: st ? Math.max(st.scrollHeight - st.clientHeight, st.scrollWidth - st.clientWidth) : 0,
    dialog: dlg ? (() => { const a = R(dlg), b = nm ? R(nm) : a; return { t: Math.min(a.t, b.t) }; })() : null,
    cells: [...document.querySelectorAll('.sng-cell')].map((c) => ({ i: +c.dataset.i, want: c.dataset.want || null, fit: c.dataset.fit || null, off: c.classList.contains('off'), lit: c.classList.contains('lit'), carry: c.classList.contains('carry'), box: R(c.querySelector('.sng-slot')), chip: c.querySelector('.shk-want:not(.shk-blank)') ? R(c.querySelector('.shk-want')) : null,
      kind: (v.slots[+c.dataset.i].items[0] || {}).kind || null, wave: c.querySelector('.sng-res') ? c.querySelector('.sng-res').dataset.level || null : null })),
    cards: [...document.querySelectorAll('#choices .opt .item')].map((e) => ({ kind: e.dataset.kind || null, id: e.dataset.item, box: R(e), mark: e.querySelector('.sng-mark') ? e.querySelector('.sng-mark').dataset.level : null })),
    play: document.getElementById('songplay') ? R(document.getElementById('songplay')) : null, playing: !!(document.getElementById('songplay') && document.getElementById('songplay').classList.contains('playing')), playText: document.getElementById('songplay') ? document.getElementById('songplay').innerText.trim() + '|' + document.getElementById('songplay').getAttribute('aria-label') : null,
    done: document.getElementById('done') ? R(document.getElementById('done')) : null,
    canComplete: !!v.canComplete, status: v.status, log: LE.sfx.log.slice(), said: window.__said.slice(), saved: (typeof state !== 'undefined' && state) ? state.song : 'n/a'
  };
});
const cardCentre = (s, kind) => { const c = s.cards.find((x) => x.kind === kind); return [c.box.l + c.box.w / 2, c.box.t + c.box.h / 2]; };
const cellCentre = (s, i) => { const c = s.cells[i].box; return [c.l + c.w / 2, c.t + c.h / 2]; };
async function put(p, kind, i) { let s = await snap(p); await p.mouse.click(...cardCentre(s, kind)); await p.waitForTimeout(160); s = await snap(p); await p.mouse.click(...cellCentre(s, i)); await p.waitForTimeout(220); }
// play and watch: the cells that are lit, in order, and the time of each (the page's own frame clock)
async function playAndWatch(p) {
  await p.evaluate(() => { window.__seq = []; const t0 = performance.now(); const f = () => { const l = document.querySelector('.sng-cell.lit'); const i = l ? +l.dataset.i : -1; if (i >= 0 && (!window.__seq.length || window.__seq[window.__seq.length - 1].i !== i)) window.__seq.push({ i, t: performance.now() - t0 }); window.__watch = requestAnimationFrame(f); }; f(); });
  await p.click('#songplay'); await p.waitForTimeout(4600);
  return p.evaluate(() => { cancelAnimationFrame(window.__watch); return window.__seq; });
}

async function level(b, w, h, tier, seed) {
  const T = w + 'x' + h + ' t' + tier + ' s' + seed + ' ';
  const { p, ctx } = await open(b, w, h, { port, tier, seed, level: 3 });
  if (SILENT) await p.evaluate(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await p.waitForTimeout(2600);
  let s = await snap(p);
  const q = await p.evaluate(() => ({ wants: lvl.song.wants, order: lvl.song.order }));
  chk(T + 'six cells, four cards, a play button', s.cells.length === 6 && s.cards.length === 4 && !!s.play, [s.cells.length, s.cards.length]);
  chk(T + 'the box holds the four instruments in the order of the question', JSON.stringify(s.cards.map((c) => c.kind)) === JSON.stringify(q.order), [s.cards.map((c) => c.kind), q.order]);
  chk(T + 'the chips are where the question says (moon: small wave; sun: big wave)', s.cells.every((c, i) => c.want === (q.wants[i] || null) && (q.wants[i] ? !!c.chip : true)), [s.cells.map((c) => c.want), q.wants]);
  const sameRow = (a, c) => Math.abs(a.box.t - c.box.t) < 4;
  chk(T + 'the cells are in reading order (left to right, then down)', s.cells.every((c, i) => i === 0 || (sameRow(c, s.cells[i - 1]) ? c.box.l > s.cells[i - 1].box.l : c.box.t > s.cells[i - 1].box.t)));
  chk(T + 'no card wears a wave before it has sounded, no cell shows one', s.cards.every((c) => !c.mark) && s.cells.every((c) => !c.wave));
  chk(T + 'the tick is shut', !s.canComplete);
  { const c = await require('../helpers/sea-chips.js')(p); chk(T + 'every sign chip shows its whole wave', c.cut.length === 0, c.cut); if (w <= 330 && h <= 600) chk(T + 'a song cell is 56 px or more at 320x568', c.cell >= 55.5, c.cell); }
  const small = Math.min(...s.cells.map((c) => Math.min(c.box.w, c.box.h)), ...s.cards.map((c) => Math.min(c.box.w, c.box.h)), s.play.w, s.play.h, s.done.w, s.done.h);
  chk(T + 'everything touched is 44 px or more' + (h >= 481 ? ' (48 in a window that is tall)' : ''), small >= 43.5 && (h < 481 || w < 380 || small >= 47.5), small);
  chk(T + 'nothing scrolls (the middle, sideways, the page)', s.stageScroll <= 1 && s.xScroll <= 1, [s.stageScroll, s.xScroll]);
  chk(T + 'nothing is under the words', !s.dialog || s.cells.every((c) => c.box.b <= s.dialog.t + 0.5) && s.cards.every((c) => c.box.b <= s.dialog.t + 0.5) && s.done.b <= s.dialog.t + 0.5, s.dialog);
  chk(T + 'everything is in the window', s.cells.every((c) => c.box.l >= -0.5 && c.box.r <= s.vw + 0.5 && c.box.t >= -0.5) && s.cards.every((c) => c.box.l >= -0.5 && c.box.r <= s.vw + 0.5));
  // a touch on every card: its sound, then its wave on the card
  for (const k of q.order) {
    s = await snap(p);   // (a card that is held is a little bigger and the others move: the place is read again each time)
    const before = s.log.length;
    await p.mouse.click(...cardCentre(s, k)); await p.waitForTimeout(250);
    s = await snap(p);
    if (!SILENT) chk(T + 'a touch on ' + k + ' plays ' + SFX[k], s.log.slice(before).includes(SFX[k]), s.log.slice(before));
    chk(T + k + ' wears the wave of its sound', s.cards.find((c) => c.kind === k).mark === LEVEL[k], s.cards.map((c) => [c.kind, c.mark]));
    await p.mouse.click(...cardCentre(s, k)); await p.waitForTimeout(200);   // put it down again
  }
  // a wrong song first: every asked cell gets the wrong kind, free cells get the first instrument; empty one cell on purpose later
  const wrongOf = (want) => (want === 'soft' ? q.order.find((k) => LEVEL[k] === 'loud') : q.order.find((k) => LEVEL[k] === 'soft'));
  const wrong = q.wants.map((wt) => (wt ? wrongOf(wt) : q.order[0]));
  for (let i = 0; i < 6; i++) { await put(p, wrong[i], i); }
  s = await snap(p);
  chk(T + 'the cells hold the wrong song and show the wave of what they hold', s.cells.every((c, i) => c.kind === wrong[i] && c.wave === LEVEL[wrong[i]]), s.cells.map((c) => [c.kind, c.wave]));
  chk(T + 'the tick is shut before the play', !s.canComplete);
  // picking up what is in a cell: it stays, sounds, is lit; no touch on a filled cell ever empties it
  const kinds = () => snap(p).then((x) => x.cells.map((c) => c.kind));
  const tapCell = async (i) => { const x = await snap(p); await p.mouse.click(...cellCentre(x, i)); await p.waitForTimeout(260); return snap(p); };
  const start = await kinds();
  let lg = (await snap(p)).log.length;
  s = await tapCell(0);
  chk(T + 'a touch on a filled cell picks it up: it stays in the cell, the cell is lit, it sounds', s.cells[0].kind === start[0] && s.cells[0].carry && (SILENT || s.log.slice(lg).includes(SFX[start[0]])), [s.cells[0].kind, s.cells[0].carry, s.log.slice(lg)]);
  s = await tapCell(0);
  chk(T + 'two touches on the same cell leave the song unchanged (nothing lit, nothing cleared)', JSON.stringify(await kinds()) === JSON.stringify(start) && s.cells.every((c) => !c.carry), s.cells.map((c) => [c.kind, c.carry]));
  s = await tapCell(0); s = await tapCell(1);
  const sw = start.slice(); [sw[0], sw[1]] = [sw[1], sw[0]];
  chk(T + 'picked up, a touch on a full cell trades places with it', JSON.stringify(await kinds()) === JSON.stringify(sw) && s.cells.every((c) => !c.carry), s.cells.map((c) => c.kind));
  s = await tapCell(0); s = await tapCell(1);
  chk(T + 'and back again', JSON.stringify(await kinds()) === JSON.stringify(start), s.cells.map((c) => c.kind));
  s = await tapCell(5);
  { const x = await snap(p); await p.mouse.click(...cardCentre(x, q.order[0])); await p.waitForTimeout(260); }
  s = await snap(p); const after = s.cells.map((c) => c.kind);
  chk(T + 'picked up, a touch on the box gives it back (only that cell is empty)', after[5] === null && after.slice(0, 5).every((k, i) => k === start[i]) && s.cells.every((c) => !c.carry), after);
  s = await tapCell(4); s = await tapCell(5);
  chk(T + 'picked up, a touch on an empty cell moves it there', (await kinds()).join() === [...start.slice(0, 4), null, start[4]].join(), (await kinds()));
  await put(p, start[4], 4);
  s = await snap(p); await put(p, start[5], 5); s = await snap(p);
  chk(T + 'the song is as it was again', s.cells.every((c, i) => c.kind === start[i]), s.cells.map((c) => c.kind));
  const seq = await playAndWatch(p);
  s = await snap(p);
  chk(T + 'the play lights the six cells one after the other, in order', JSON.stringify(seq.map((x) => x.i)) === '[0,1,2,3,4,5]', seq.map((x) => x.i));
  const gaps = seq.slice(1).map((x, i) => x.t - seq[i].t);
  chk(T + 'the beat is steady (550 ms a cell, within 90 ms)', gaps.length === 5 && gaps.every((g) => Math.abs(g - 550) < 90), gaps.map(Math.round));
  if (!SILENT) chk(T + 'the six sounds were asked for, in the order of the cells', JSON.stringify(s.log.slice(-6)) === JSON.stringify(wrong.map((k) => SFX[k])), s.log.slice(-6));
  const asked = q.wants.map((wt, i) => !!wt && !fits(wt, wrong[i]));
  chk(T + 'the cells that did not get what they asked are orange (and only those)', s.cells.every((c, i) => c.off === asked[i]), s.cells.map((c) => [c.off, c.fit]));
  chk(T + 'the tick stays shut after a wrong song', !s.canComplete);
  chk(T + 'the play is over (the button is "play" again)', !s.playing);
  // a touch on a cell while it plays: it stops
  await p.click('#songplay'); await p.waitForTimeout(700);
  s = await snap(p);
  chk(T + 'while it plays the button says 停止 (text and label), and not 播放', s.playing && s.playText === '停止|停止', s.playText);
  await p.mouse.click(...cellCentre(s, 5)); await p.waitForTimeout(900);
  s = await snap(p);
  chk(T + 'a touch on a cell stops the song and changes nothing (nothing lit, no frames, no cell emptied or picked up, button says 播放 again)', !s.playing && s.cells.every((c) => !c.lit && !c.off && !c.carry) && JSON.stringify(s.cells.map((c) => c.kind)) === JSON.stringify(wrong) && s.playText === '播放|播放', [s.cells.map((c) => [c.lit, c.off, c.carry, c.kind]), s.playText]);
  await p.waitForTimeout(3500);
  s = await snap(p);
  chk(T + 'it stays stopped', !s.playing && s.cells.every((c) => !c.lit));
  // put the wrong cells right, one by one: the first change shuts nothing that was open and drops the frames
  const right = q.wants.map((wt, i) => (wt ? q.order.find((k) => fits(wt, k)) : wrong[i]));
  for (let i = 0; i < 6; i++) { s = await snap(p); if (s.cells[i].kind !== right[i]) await put(p, right[i], i); }   // (the touch that stopped the song also emptied cell 6)
  s = await snap(p);
  chk(T + 'the song is right now', s.cells.every((c, i) => c.kind === right[i]), s.cells.map((c) => c.kind));
  chk(T + 'right, but not played yet: the tick is shut', !s.canComplete);
  const seq2 = await playAndWatch(p);
  s = await snap(p);
  chk(T + 'the right song plays in order again', JSON.stringify(seq2.map((x) => x.i)) === '[0,1,2,3,4,5]', seq2.map((x) => x.i));
  chk(T + 'every asked cell is green, none orange, the tick wakes', s.cells.every((c) => !c.off) && s.cells.every((c, i) => !q.wants[i] || c.fit === 'yes') && s.canComplete, [s.cells.map((c) => [c.fit, c.off]), s.canComplete]);
  // one cell changed: the tick shuts (and a new play is needed), the old play does not count
  const other = q.order.find((k) => k !== right[2] && (!q.wants[2] || fits(q.wants[2], k))) || right[2];
  const sameKind = other === right[2];
  if (!sameKind) { await put(p, other, 2); s = await snap(p); chk(T + 'changing one cell shuts the tick', !s.canComplete); const sq = await playAndWatch(p); s = await snap(p); chk(T + 'played again, the tick wakes again', s.canComplete, sq.map((x) => x.i)); }
  const finalSong = s.cells.map((c) => c.kind);
  const before = s.log.length;
  await p.click('#done'); await p.waitForTimeout(2600);
  s = await snap(p);
  chk(T + 'the tick finishes the level', s.status !== 'playing', s.status);
  chk(T + 'the song is in the save (the `song` field), exactly the cells', JSON.stringify(s.saved) === JSON.stringify(finalSong), [s.saved, finalSong]);
  if (!SILENT) chk(T + 'the song is played once more after the win', JSON.stringify(s.log.slice(before).filter((x) => /sfx\.song/.test(x))) === JSON.stringify(finalSong.map((k) => SFX[k])), s.log.slice(before));
  chk(T + 'no page error', p.errs.length === 0, p.errs.slice(0, 2));
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const sz of SIZES) {
    if (only && !only.includes(sz)) continue;
    const [w, h] = sz.split('x').map(Number);
    for (const tier of [1, 2, 3]) for (let k = 0; k < N; k++) await level(b, w, h, tier, 11 + k * 7).catch((e) => { fail++; console.log('FAIL ' + sz + ' t' + tier + ' cannot play: ' + String(e.message).split('\n')[0]); });
  }
  console.log('check-song: ' + pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
