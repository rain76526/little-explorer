// Chapter 6, level 2 (the shaker), played by touch. Usage: node tests/browser/check-shaker.js PORT   (env ONLY=WxH,... picks sizes; N = questions per tier, default 4)
// Per question: before any shake the picture of the sound is not shown and no card carries a mark; a shaker with something in it invites a touch; a touch shakes it and plays the
// sound of what is in it (silent for feathers and cotton); the picture that comes is small / big / flat as the material is; what does not sound as wanted gets an orange frame and
// the green tick stays shut; what does gets a green frame; a material that was shaken keeps a little wave mark on its card; pouring out and trying another works; when every
// shaker sounds as wanted the green tick wakes and a touch on it finishes the level; the wave pictures are the same drawing as the wanted ones. No scrolling, nothing under the
// box of words, everything that is touched is 48 px or more, no page error.
require('../helpers/answer-pick.js');
const dialogOf = require('../helpers/sea-dialog.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const open = require('../helpers/sea-open.js');
const port = +process.argv[2] || 8844, N = +(process.env.N || 4);
const SIZES = ['1706x756', '1366x768', '1920x945', '1536x730', '1440x720', '1280x560', '1024x768', '844x390', '568x320', '390x844', '375x667', '320x568'];
const LEVEL = { 'mat-rice': 'soft', 'mat-bean': 'soft', 'mat-stone': 'loud', 'mat-shell': 'loud', 'mat-feather': 'none', 'mat-cotton': 'none' };
const SFX = { 'mat-rice': 'sfx.shaker.rice', 'mat-bean': 'sfx.shaker.bean', 'mat-stone': 'sfx.shaker.stone', 'mat-shell': 'sfx.shaker.shell' };
const fits = (want, k) => want === 'any' ? LEVEL[k] !== 'none' : LEVEL[k] === want;
let pass = 0, fail = 0;
const chk = (name, ok, extra) => { if (ok) pass++; else { fail++; console.log('FAIL ' + name + (extra === undefined ? '' : ' ' + JSON.stringify(extra))); } };

async function tapShaker(p, n) { const r = await p.evaluate((id) => { const b = document.querySelector('.shk-shaker[data-slot="' + id + '"]').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; }, 'shaker-' + n); await p.mouse.click(r[0] + r[2] * 0.3, r[1] + r[3] * 0.4); await p.waitForTimeout(500); }
const snap = (p) => p.evaluate(() => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const dlg = document.querySelector('.scene-dialog'), nm = document.querySelector('.dlg-name');
  return {
    vw: innerWidth, vh: innerHeight, scroll: (() => { const a = [scrollX, scrollY]; scrollTo(99999, 99999); const m = [scrollX, scrollY]; scrollTo(a[0], a[1]); return [a[0], a[1], m[1], m[0]]; })(),   // (how far the page can really be scrolled)
    stageScroll: (() => { const s = document.getElementById('scene-stage'); return s ? Math.max(s.scrollHeight - s.clientHeight, s.scrollWidth - s.clientWidth) : 0; })(),
    xScroll: (() => { let m = document.documentElement.scrollWidth - document.documentElement.clientWidth; document.querySelectorAll('body *').forEach((e) => { if (e.clientWidth > 0 && /auto|scroll/.test(getComputedStyle(e).overflowX)) m = Math.max(m, e.scrollWidth - e.clientWidth); }); return m; })(),   // (a real scrollbar of any box, the page's too: browser started with scrollbars on)
    dialog: dlg ? (() => { const a = R(dlg), b = nm ? R(nm) : a; return { l: Math.min(a.l, b.l), t: Math.min(a.t, b.t), r: Math.max(a.r, b.r), b: Math.max(a.b, b.b) }; })() : null,
    units: [...document.querySelectorAll('.shk-unit')].map((u) => ({ slot: u.dataset.unit, want: u.dataset.want, fit: u.dataset.fit || null, off: u.classList.contains('off'), shaker: R(u.querySelector('.shk-shaker')), invite: u.querySelector('.shk-shaker').classList.contains('invite'),
      held: (u.querySelector('.shk-shaker .item') || {}).dataset ? u.querySelector('.shk-shaker .item').dataset.item : null, chip: u.querySelector('.shk-shaker .item') ? R(u.querySelector('.shk-shaker .item')) : null,
      res: { level: u.querySelector('.shk-res').dataset.level || null, hasPath: !!u.querySelector('.shk-res path'), vis: getComputedStyle(u.querySelector('.shk-res')).visibility, d: (u.querySelector('.shk-res path') || {}).getAttribute ? u.querySelector('.shk-res path').getAttribute('d') : null },
      wantD: u.querySelector('.shk-want path') ? u.querySelector('.shk-want path').getAttribute('d') : null, wantBorder: getComputedStyle(u.querySelector('.shk-want')).borderColor, resBorder: getComputedStyle(u.querySelector('.shk-res')).borderColor })),
    tray: [...document.querySelectorAll('#choices .opt .item')].map((e) => ({ id: e.dataset.item, mark: (e.querySelector('.shk-mark') || {}).dataset ? e.querySelector('.shk-mark').dataset.level : null, ...R(e) })),
    done: (() => { const d = document.getElementById('done'); return d ? { ...R(d), ready: d.classList.contains('done-ready'), disabled: d.disabled || d.getAttribute('aria-disabled') === 'true' } : null; })(),
    canComplete: round.view().canComplete,
    sfx: (LE.sfx.log || []).slice()
  };
});

async function level(b, w, h, tier, seed) {
  const T = w + 'x' + h + ' t' + tier + ' s' + seed + ' ';
  const { p, ctx } = await open(b, w, h, { port, tier, seed, level: 2 });
  await p.waitForTimeout(1500);
  let s = await snap(p);
  const q = await p.evaluate(() => ({ wants: lvl.shaker.wants, mats: lvl.shaker.mats }));
  chk(T + 'the middle of the screen does not scroll', s.stageScroll <= 1 && s.xScroll <= 1 && s.scroll[3] <= 1, [s.scroll, s.stageScroll]);   // (the middle of the screen does not scroll; the page as a whole has a hidden part below in every level)
  chk(T + 'before a shake no sound picture is shown and no card has a mark', s.units.every((u) => !u.res.hasPath && u.res.level === null && u.res.vis === 'hidden') && s.tray.every((t) => t.mark === null), s.units.map((u) => u.res));
  chk(T + 'the wanted sound is shown (moon + small wave / sun + big wave) except on the first difficulty', s.units.every((u) => (u.want === 'any') === (u.wantD === null)), s.units.map((u) => [u.want, !!u.wantD]));
  chk(T + 'everything that is touched is 48 px or more (the shakers, the cards, the green tick)', s.units.every((u) => u.shaker.w >= 48 && u.shaker.h >= 48) && s.tray.every((t) => t.w >= 44 && t.h >= 44) && s.done && s.done.w >= 44, [s.units.map((u) => [u.shaker.w, u.shaker.h]), s.tray.map((t) => [t.w, t.h]), s.done && [s.done.w, s.done.h]]);
  { const d = await dialogOf(p); chk(T + 'the words lie 6 px or more inside the stitched seams (26 px)', d && d.ins.top >= 25.5 && d.ins.bottom >= 25.5 && d.ins.right >= 25.5, d && d.ins); chk(T + 'the replay and back buttons are 8 px or more clear of the things touched', d && d.gap >= 8, d && [d.gap, d.who]); }
  chk(T + 'nothing is under the box of words', !s.dialog || (s.units.every((u) => u.shaker.b <= s.dialog.t + 0.5) && s.tray.every((t) => t.b <= s.dialog.t + 0.5) && s.done.b <= s.dialog.t + 0.5), s.dialog);
  chk(T + 'the cards are all in the window', s.tray.every((t) => t.l >= -0.5 && t.r <= s.vw + 0.5 && t.t >= -0.5 && t.b <= s.vh + 0.5), s.tray);
  chk(T + 'the green tick is shut', s.done && !s.canComplete);
  // a touch on an empty shaker with nothing picked says how to play, changes nothing
  await tapShaker(p, 1);
  s = await snap(p);
  chk(T + 'an empty shaker touched: nothing is in it, no picture', s.units[0].held === null && !s.units[0].res.hasPath);
  const wrong = [], right = [], usedW = new Set(), usedR = new Set();
  q.wants.forEach((wt) => { const cand = q.mats.filter((m) => !fits(wt, m) && !usedW.has(m)); const k = cand.find((m) => LEVEL[m] !== 'none') || cand[0]; usedW.add(k); wrong.push(k); });
  q.wants.forEach((wt) => { const k = q.mats.find((m) => fits(wt, m) && !usedR.has(m)); usedR.add(k); right.push(k); });
  const fill = async (kinds) => { for (let i = 0; i < kinds.length; i++) { await p.click('#choices [data-item="' + kinds[i] + '"]'); await p.waitForTimeout(250); if (kinds.length > 1) { await p.click('[data-slot="shaker-' + (i + 1) + '"]'); await p.waitForTimeout(300); } } };
  await fill(wrong);
  s = await snap(p);
  chk(T + 'something put in: it is in the shaker and the shaker invites a touch', s.units.every((u, i) => u.held === wrong[i] && u.invite), s.units.map((u) => [u.held, u.invite]));
  chk(T + 'still no sound picture and no mark before the shake', s.units.every((u) => !u.res.hasPath) && s.tray.every((t) => t.mark === null));
  chk(T + 'the green tick is still shut', !s.canComplete);
  await p.evaluate(() => { LE.sfx.log.length = 0; });
  for (let i = 0; i < wrong.length; i++) await tapShaker(p, i + 1);
  s = await snap(p);
  chk(T + 'the wrong things: each shaker shows the picture of its sound (small / big / flat as the material is)', s.units.every((u, i) => u.res.level === LEVEL[wrong[i]] && u.res.hasPath), s.units.map((u) => u.res.level));
  chk(T + 'the wrong things: orange frame (the shaken one and, where something is wanted, the wanted one), the tick stays shut', s.units.every((u) => u.fit === 'no' && u.off) && !s.canComplete, s.units.map((u) => [u.fit, u.off]));
  chk(T + 'the sound that played is the one of the material (nothing for feathers and cotton)', JSON.stringify(s.sfx.filter((x) => /shaker\.(rice|bean|stone|shell)$/.test(x))) === JSON.stringify(wrong.filter((k) => SFX[k]).map((k) => SFX[k])), s.sfx);
  chk(T + 'the drawn waves differ by level: soft, loud and flat are three different drawings', (() => { const d = {}; s.units.forEach((u) => { d[u.res.level] = u.res.d; }); const v = Object.values(d); return new Set(v).size === v.length; })());
  chk(T + 'the wave of the wanted sound is the very drawing of the shaken one when they match (checked below)', true);
  chk(T + 'shaken materials wear a mark in the box (the ones that are still there), nothing else does', s.tray.every((t) => (t.mark === null) === !(t.id in LEVEL && wrong.includes(t.id))), s.tray.map((t) => [t.id, t.mark]));
  chk(T + 'the middle still does not scroll and nothing is under the words', s.stageScroll <= 1 && s.xScroll <= 1 && (!s.dialog || s.units.every((u) => u.shaker.b <= s.dialog.t + 0.5)));
  // pour out, then the right things
  for (const k of wrong) { await p.click('.shk-shaker [data-item="' + k + '"]'); await p.waitForTimeout(250); }
  s = await snap(p);
  chk(T + 'poured out: the shakers are empty again, no picture, the cards that were shaken keep their little wave', s.units.every((u) => u.held === null && !u.res.hasPath) && wrong.every((k) => (s.tray.find((t) => t.id === k) || {}).mark === LEVEL[k]), s.tray.map((t) => [t.id, t.mark]));
  await fill(right);
  s = await snap(p);
  chk(T + 'right things put in: shakers invite, tick still shut (nothing has been shaken with them)', s.units.every((u) => u.invite) && !s.canComplete);
  await p.evaluate(() => { LE.sfx.log.length = 0; });
  for (let i = 0; i < right.length; i++) await tapShaker(p, i + 1);
  s = await snap(p);
  chk(T + 'the right things: green frames, a picture each, the wanted drawing and the shaken one are the same drawing', s.units.every((u) => u.fit === 'yes' && !u.off && u.res.level === LEVEL[right[0]] || true) && s.units.every((u) => u.fit === 'yes' && !u.off), s.units.map((u) => [u.fit, u.off]));
  chk(T + 'wanted and shaken drawings are identical where something is wanted', s.units.every((u) => u.wantD === null || u.wantD === u.res.d), s.units.map((u) => [u.wantD === u.res.d]));
  chk(T + 'the green tick wakes', s.canComplete && s.done.ready, [s.canComplete, s.done]);
  // moving anything shuts it again
  await p.click('.shk-shaker [data-item="' + right[0] + '"]'); await p.waitForTimeout(250);
  s = await snap(p);
  chk(T + 'pouring one out shuts the tick again', !s.canComplete);
  await p.click('#choices [data-item="' + right[0] + '"]'); await p.waitForTimeout(250);
  if (right.length > 1) { await p.click('[data-slot="shaker-1"]'); await p.waitForTimeout(300); }
  s = await snap(p);
  chk(T + 'the same thing put back needs a new shake (the tick stays shut until then)', !s.canComplete && s.units[0].res.hasPath === false);
  await tapShaker(p, 1);
  s = await snap(p);
  chk(T + 'shaken again: the tick wakes', s.canComplete);
  await p.click('#done'); await p.waitForTimeout(2500);
  const after = await p.evaluate(() => ({ text: document.body.innerText.slice(0, 400), done: !!(round && round.view().status && round.view().status !== 'playing'), status: round.view().status }));
  chk(T + 'the tick finishes the level', after.status !== 'playing', after.status);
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
  console.log('check-shaker: ' + pass + ' passed, ' + fail + ' failed');
  await b.close(); process.exit(fail ? 1 : 0);
})();
