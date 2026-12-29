// Chapter 6, level 1 (the stage): the looks the review asked for, measured on the screen. Per window size and tier (1 and 3):
//  1 the group (back row, 波波, front row, frogs) is the main thing: at least 75 % of the height of the middle (a wide window), in the middle of the window,
//    波波 higher than 110 px and a frog higher than 90 px (windows 740 px tall or more)
//  2 the order in depth: top to bottom back row, 波波, front row, frogs, no row over another, painted in that order; nothing covers 波波's middle
//  3 a tall thing placed in a place is at least 1.8 times as high as a short one (what is drawn: the picture's own pixels), both standing on the bottom of the place
//  4 the green tick stands beside the curtain handle (same height, to the right), and neither moves when the things are placed
//  5 no written reason under the curtain; a touch on the curtain before the stage is full is answered by a spoken sentence, not by silence
//  6 the big 波波 on the side is not there while the stage is, the little one in the box of words is
// usage: node tests/browser/check-sea-layout.js PORT   env ONLY=WxH,WxH  OUT=folder for pictures
require('../helpers/answer-pick.js');
const dialogOf = require('../helpers/sea-dialog.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const open = require('../helpers/sea-open.js');
const port = process.argv[2], OUT = process.env.OUT || '';
const SIZES = (process.env.ONLY || '1706x756,1366x768,1920x945,1536x730,1440x720,1280x560,1024x768,390x844').split(',').map((s) => s.split('x').map(Number));
let pass = 0, fail = 0;
const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('FAIL', m, x === undefined ? '' : JSON.stringify(x)); } };

// the pixels a picture really draws: its box in the picture's own height (0 at the top .. 1 at the bottom)
const MEASURE = async () => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const rows = ['.sea-back', '.sea-bobo-row', '.sea-front', '.sea-frog-row'].map((s) => document.querySelector(s));
  const mid = document.getElementById('scene-stage'), group = document.querySelector('.sea-stage');
  const bobo = document.querySelector('.sea-bobo'), frog = document.querySelector('.sea-frog');
  const drawn = async (img) => {   // the part of the picture that is not see-through, as pixels of the screen
    const i = new Image(); i.src = img.src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let top = c.height, bot = -1;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (y < top) top = y; bot = y; }
    return { top: top / c.height, bot: (bot + 1) / c.height };
  };
  const placedHeights = {};
  for (const e of document.querySelectorAll('.sea-row .slot .item img.art')) {
    const cell = e.closest('.slot'), r = R(e), cr = R(cell), d = await drawn(e);
    // object-fit contain, bottom aligned: the picture is square here, so its drawn height is the box height times (bot - top)
    placedHeights[e.dataset.art] = { h: r.h * (d.bot - d.top), bottomGap: cr.b - (r.b - r.h * (1 - d.bot)) };
  }
  const zs = rows.map((e) => +getComputedStyle(e).zIndex || 0);
  const npc = document.querySelector('.scene-npc'), npcShown = !!npc && getComputedStyle(npc).display !== 'none' && npc.getBoundingClientRect().width > 4;
  const why = document.getElementById('why');
  const hit = bobo ? document.elementFromPoint(R(bobo).x, R(bobo).y) : null;
  return {
    rows: rows.map(R), z: zs, mid: R(mid), group: { t: Math.min(...rows.map((e) => R(e).t)), b: Math.max(...rows.map((e) => R(e).b)), l: Math.min(...rows.map((e) => R(e).l)), r: Math.max(...rows.map((e) => R(e).r)) },
    bobo: R(bobo.querySelector('img.art') || bobo), frog: R(frog.querySelector('img.art') || frog), /* the picture as drawn, with its scale */ placedHeights, npcShown, dlgFace: !!document.querySelector('.scene-dialog .facepic, .scene-dialog img'),
    why: why ? (getComputedStyle(why).display === 'none' ? '' : why.textContent.trim()) : '',
    curtain: R(document.getElementById('curtain')), done: R(document.getElementById('done')),
    covered: !(hit && (hit === bobo || bobo.contains(hit))), vw: innerWidth, vh: innerHeight
  };
};

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
  for (const [w, h] of SIZES) for (const tier of [1, 3]) {
    const tag = w + 'x' + h + ' t' + tier + ' ';
    const { p, ctx } = await open(b, w, h, { port, tier, seed: 11 + tier });
    const wide = w / h >= 1.25 || h <= 720;
    // the things placed: every movable thing into its own free cell, so that tall and short stand in places
    const placed = await p.evaluate(() => { const cells = [...document.querySelectorAll('.sea-front .slot, .sea-back .slot')].filter((c) => !c.querySelector('.item')).map((c) => c.dataset.slot); return cells; });
    const before = await p.evaluate(() => { const R = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }; return { c: R('curtain'), d: R('done') }; });
    // 5: a touch on the curtain while nothing is placed
    const said0 = await p.evaluate(() => window.__said.length);
    await p.click('#curtain', { force: true }); await p.waitForTimeout(900);
    const said1 = await p.evaluate(() => window.__said.slice());
    ok(said1.length > said0, tag + '5 a touch on the curtain too early is answered by a spoken sentence');
    // put everything in
    const ids = await p.evaluate(() => [...document.querySelectorAll('#choices .opt .item')].map((e) => e.dataset.item));
    const free = placed.slice().reverse();
    for (const id of ids) { const cell = free.pop(); await p.click('#choices [data-item="' + id + '"]'); await p.waitForTimeout(120); await p.click('[data-slot="' + cell + '"]'); await p.waitForTimeout(220); }
    await p.waitForTimeout(500);
    const m = await p.evaluate(MEASURE);
    const xs = await p.evaluate(() => { let x = document.documentElement.scrollWidth - document.documentElement.clientWidth; document.querySelectorAll('body *').forEach((e) => { if (e.clientWidth > 0 && /auto|scroll/.test(getComputedStyle(e).overflowX)) x = Math.max(x, e.scrollWidth - e.clientWidth); }); return x; });
    ok(xs <= 1, tag + 'nothing scrolls sideways (a real scrollbar of any box, the page too): ' + xs);
    { const d = await dialogOf(p); ok(d && d.ins.top >= 25.5 && d.ins.bottom >= 25.5 && d.ins.right >= 25.5, tag + 'the words lie 6 px or more inside the stitched seams (26 px)', d && d.ins); ok(d && d.gap >= 8, tag + 'the replay and back buttons are 8 px or more clear of the things touched', d && [d.gap, d.who]); }
    const after = await p.evaluate(() => { const R = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }; return { c: R('curtain'), d: R('done') }; });
    // 1
    const gh = m.group.b - m.group.t, midH = m.mid.h;
    if (wide && h >= 640) ok(gh >= 0.75 * midH, tag + '1 the group is at least 75 % of the middle', { group: Math.round(gh), middle: Math.round(midH), share: +(gh / midH).toFixed(2) });
    else ok(gh >= 0.5 * midH, tag + '1 (narrow window) the group is at least half of the middle', { group: Math.round(gh), middle: Math.round(midH) });
    if (wide) { const cx = (m.group.l + m.group.r) / 2; ok(Math.abs(cx - w / 2) <= w * 0.06, tag + '1 the group stands in the middle of the window', { centre: Math.round(cx), window: w / 2 }); }
    if (h >= 740) { ok(m.bobo.h > 110, tag + '1 波波 is higher than 110 px', Math.round(m.bobo.h)); ok(m.frog.h > 90, tag + '1 a frog is higher than 90 px', Math.round(m.frog.h)); }
    // 2
    const rr = m.rows;
    ok(rr[0].b <= rr[1].t + 1 && rr[1].b <= rr[2].t + 1 && rr[2].b <= rr[3].t + 1, tag + '2 the rows stand back row, 波波, front row, frogs from the top, no row over another', rr.map((r) => [Math.round(r.t), Math.round(r.b)]));
    ok(m.z[0] < m.z[1] && m.z[1] < m.z[2] && m.z[2] < m.z[3], tag + '2 painted back to front in the same order', m.z);
    ok(!m.covered, tag + '2 nothing covers the middle of 波波');
    // 3
    const H = m.placedHeights, tall = Object.keys(H).filter((k) => /sea-(tree|flag|lamp)$/.test(k)), short = Object.keys(H).filter((k) => /sea-(flower|shell)$/.test(k));
    if (tall.length && short.length) { const minTall = Math.min(...tall.map((k) => H[k].h)), maxShort = Math.max(...short.map((k) => H[k].h)); ok(minTall >= 1.8 * maxShort, tag + '3 tall is at least 1.8 times short', { tall: Math.round(minTall), short: Math.round(maxShort) }); }
    ok(Object.keys(H).every((k) => Math.abs(H[k].bottomGap) <= 8), tag + '3 everything stands on the bottom of its place', Object.fromEntries(Object.keys(H).map((k) => [k.replace('card.ch06.', ''), Math.round(H[k].bottomGap)])));
    // 4
    const near = (a, c) => Math.abs(a - c) <= 1;
    ok(near(m.curtain.t, m.done.t) && near(m.curtain.h, m.done.h) && m.done.l >= m.curtain.r - 1 && m.done.l - m.curtain.r <= 30, tag + '4 the tick stands right beside the curtain', { curtain: [Math.round(m.curtain.l), Math.round(m.curtain.t), Math.round(m.curtain.r)], done: [Math.round(m.done.l), Math.round(m.done.t)] });
    ok(before.c.every((v, i) => near(v, after.c[i])) && before.d.every((v, i) => near(v, after.d[i])), tag + '4 curtain and tick do not move when the things are placed', { before, after });
    // 5
    ok(m.why === '', tag + '5 no written reason under the curtain', m.why);
    // 6
    ok(!m.npcShown, tag + '6 the big 波波 on the side is put away'); ok(m.dlgFace, tag + '6 the little 波波 in the box of words stays');
    if (OUT) await p.screenshot({ path: OUT + '/layout-t' + tier + '-' + w + 'x' + h + '.png' });
    await ctx.close();
  }
  await b.close();
  console.log('check-sea-layout: ' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
