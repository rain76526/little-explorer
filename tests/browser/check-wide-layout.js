// Browser check: a big window (1200 px wide and up, 520 high and up). The question and the cards of every level of the six chapters (24 levels) stand as ONE group in
// the middle of the free ground, big, with the same sizes everywhere:
//   - the picture of a card >= 14 % of the window's height; the group is 60-85 % of the room between the top bar and the box;
//   - the group is in the middle (left/right), and does not cover the character, the box or the top bar;
//   - a place, what is in it, a picture that is already there, a picture of the list: one size (5 %); a card is 1 to 1.25 times that; the list's pictures >= 70 % of a card;
//   - the cards of the box make even rows (11 cards: 6 + 5), never one card alone on the last row;
//   - the green tick is >= 70 % of a card and stands at the same place beside the box on every level;
//   - the words of the box are >= 24 px, its buttons and the way back are bigger; the background fills the window.
// Smaller windows (phones, tablets, 1024 x 768) are not given the big layout (body.wide-on is absent) and show no cut-off.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wide-layout.js <port> [sizes like 2000x1022,1366x768] [chapters like ch01,ch06]
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const port = process.argv[2];
const SIZES = (process.argv[3] || '390x664,390x844,568x320,768x1024,1024x768,1366x768,1536x864,1920x1080,2000x1022,2560x1300').split(',').map((s) => s.split('x').map(Number));
const WINS = (process.env.WIN === undefined ? '2000x1022,1366x768' : process.env.WIN).split(',');
const CHS = (process.argv[4] || 'ch01,ch02,ch03,ch04,ch05').split(',');   // chapter 6 (the sea) joins when its levels are built: pass ch06 by hand; the old home levels are not played any more
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; if (process.env.V) console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };

async function open(p, c, i) {
  const id = await p.evaluate(([c, i]) => { const ch = LE.stories.chapter(c), s = ch.stories[i]; if (!s) return null; LE.scene.leave(); LE.scene.ensure(s.sceneArea || ch.area, null); LE.storyUi.tell(s.id); return s.levelId; }, [c, i]);
  if (!id) return null;
  await p.waitForFunction((l) => typeof lvl !== 'undefined' && lvl && lvl.levelId === l && round, id, { timeout: 15000 }).catch(() => {});
  await p.waitForFunction(() => [...document.querySelectorAll('#visual img.art, #choices img.art')].every((i) => i.complete), null, { timeout: 8000 }).catch(() => {});
  // a level that shows something first (the lights of chapter 2) puts its cards out when it is over
  await p.waitForFunction(() => { const o = document.querySelector('#choices .opt .item'); return !o || o.checkVisibility({ checkVisibilityCSS: true, opacityProperty: true }); }, null, { timeout: 25000 }).catch(() => {});
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getAnimations().forEach((a) => a.cancel()));
  return id;
}


// the answer the level accepts: [[itemId, slotId], ...] (a search over the level's own rules, as the story checks do)
const PLAN = () => {
  const L = LE.levels.get(lvl.levelId);
  const items = L.items.filter((i) => i.fixedIn === undefined), slots = L.slots, cap = {}; slots.forEach((s) => { cap[s.id] = s.capacity; });
  const place = {}; slots.forEach((s) => { place[s.id] = L.items.filter((i) => i.fixedIn === s.id); });
  const accepts = (s, it) => !s.accepts || (it.group !== undefined && s.accepts.indexOf(it.group) !== -1);
  const plan = [];
  const go = (k) => {
    if (k === items.length) return LE.round.judge(L, place);
    const it = items[k];
    for (const s of slots) if (place[s.id].length < cap[s.id] && accepts(s, it)) { place[s.id].push(it); plan.push([it.id, s.id]); if (go(k + 1)) return true; plan.pop(); place[s.id].pop(); }
    if (go(k + 1)) return true;
    return false;
  };
  return go(0) ? plan : null;
};
// one card goes into its place: the place must keep its size and its position (and what is in it is as big as the place)
async function jump(p) {
  return p.evaluate((planSrc) => {
    const plan = eval('(' + planSrc + ')')();
    if (!plan || !plan.length) return null;
    const sl = (id) => document.querySelector('#visual [data-slot="' + id + '"]');
    const el = sl(plan[0][1]); if (!el) return null;
    const r0 = el.getBoundingClientRect(), others0 = [...document.querySelectorAll('#visual [data-slot]')].map((e) => e.getBoundingClientRect());
    round.place(plan[0][0], plan[0][1]); renderRound();
    document.getAnimations().forEach((a) => a.cancel());
    const r1 = sl(plan[0][1]).getBoundingClientRect(), others1 = [...document.querySelectorAll('#visual [data-slot]')].map((e) => e.getBoundingClientRect());
    const d = (a, b) => Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
    return { self: d(r0, r1), worst: Math.max(...others0.map((a, i) => (others1[i] ? d(a, others1[i]) : 99))) };
  }, PLAN.toString());
}
// the level is won: the finished work stays in the middle (bigger), the two pictures right under it, in the window
async function win(p, pre) {
  const ok = await p.evaluate((planSrc) => {
    const plan = eval('(' + planSrc + ')')(); if (!plan) return false;
    plan.forEach(([i, sl]) => round.place(i, sl)); renderRound(); onDone(); return true;
  }, PLAN.toString());
  if (!ok) return null;
  await p.waitForSelector('#choices .ib-forward:not([disabled])', { timeout: 40000 }).catch(() => {});
  await p.waitForTimeout(900);
  return p.evaluate((pre) => {
    document.getAnimations().forEach((a) => a.cancel());
    const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const box = document.querySelector('.storyend'); if (!box) return { noBox: true };
    const leaves = [...document.querySelectorAll('#visual *')].filter((e) => !e.children.length).map(R).filter((r) => r.w > 1 && r.h > 1);
    const kids = [...(document.getElementById('visual').children)].map(R).filter((r) => r.w > 1 && r.h > 1); leaves.push(...kids);   // (the frames of the work count: its boxes are what must be whole)
    const tb = document.getElementById('scene-top'); const topBar = tb ? tb.getBoundingClientRect().bottom : 0;
    const u = leaves.length ? { l: Math.min(...leaves.map((x) => x.l)), t: Math.min(...leaves.map((x) => x.t)), r: Math.max(...leaves.map((x) => x.r)), b: Math.max(...leaves.map((x) => x.b)) } : null;
    const dg = document.querySelector('.scene-dialog').getBoundingClientRect();
    const npcEl = document.querySelector('.scene-npc'), v = document.getElementById('visual'), vr = R(v);
    const parts = [...v.querySelectorAll('[data-part]')].map((e) => { const sl = v.querySelector('[data-slot="' + e.dataset.part + '"]'); if (!sl) return null; const a = R(e), b = R(sl); return { dx: Math.abs((a.l + a.r) / 2 - (b.l + b.r) / 2), dy: Math.abs((a.t + a.b) / 2 - (b.t + b.b) / 2), id: e.dataset.part }; }).filter(Boolean);
    const bar = v.querySelector('.ch06-chime-inner img');
    const six = { npc: npcEl ? R(npcEl) : null, vis: vr, parts, barW: bar ? R(bar).w : 0, inlineW: v.style.getPropertyValue('width'), won: v.classList.contains('ch06-won'), frames: [...v.querySelectorAll('.slot, .slot .item')].map((e) => { const a = getComputedStyle(e, '::after'), c = getComputedStyle(e); return (a.content === 'none' || a.display === 'none') && c.outlineStyle === 'none' ? 'none' : 'drawn'; }) };
    return { six, box: R(box), work: u && { cx: (u.l + u.r) / 2, w: u.r - u.l, h: u.b - u.t, t: u.t, b: u.b, l: u.l, r: u.r }, dlgTop: dg.top, topBar, W: innerWidth, pre };
  }, pre);
}

// everything measured in the page, as plain numbers
function measure() {
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const q = (sel, root) => [...(root || document).querySelectorAll(sel)].filter(vis);
  const st = document.getElementById('scene-stage'), cs = getComputedStyle(st), sr = R(st);
  const top = document.getElementById('scene-top') ? R(document.getElementById('scene-top')) : { b: 0 };
  const dg = document.querySelector('.scene-dialog') ? R(document.querySelector('.scene-dialog')) : { t: innerHeight };
  const availT = Math.max(sr.t + 4, top.b), availB = Math.min(sr.b - parseFloat(cs.paddingBottom), dg.t);
  const opts = q('#choices .opt .item img.art, #choices .opt .item svg');
  const optBoxes = q('#choices .opt');
  // the group: #visual and #choices
  const parts = ['visual', 'choices'].map((id) => document.getElementById(id)).filter(Boolean).filter(vis).map(R);
  const g = parts.length ? { l: Math.min(...parts.map((x) => x.l)), t: Math.min(...parts.map((x) => x.t)), r: Math.max(...parts.map((x) => x.r)), b: Math.max(...parts.map((x) => x.b)) } : null;
  // the question's pictures (not the small picture of a place that stands as its label, not the snacks on a plate)
  const inPlates = (e) => !!e.closest('[data-look="plates"], .ch06-onstage');   // (a guest with a plate, the door/chime/room picture of chapter 6: pictures with places drawn on them, not cells)
  const asLabel = (e) => !!e.closest('.slot > .g') && !e.closest('.slot.ask');
  const qs = [...q('#visual .slot .empty'), ...q('#visual .slot .item img.art, #visual .slot .item svg'), ...q('#visual .seq .cell img.art, #visual .seq .cell svg'), ...q('#visual .goal img.art, #visual .goal svg'), ...q('#visual .slot.ask > .g img.art')]
    .filter((e) => !inPlates(e) && !asLabel(e) && !e.closest('#done'));
  const goals = q('#visual .goal img.art, #visual .goal svg').filter((e) => !inPlates(e));
  // rows of the box: cards with the same top
  const rows = {}; optBoxes.forEach((e) => { const t = Math.round(R(e).t / 6); rows[t] = (rows[t] || 0) + 1; });
  const rowCounts = Object.keys(rows).sort((a, b) => a - b).map((k) => rows[k]);
  const done = document.getElementById('done'), ch = document.getElementById('choices');
  const cardsR = optBoxes.map((e) => R(e.querySelector('.item') || e)), cards = { mid: cardsR.length ? (Math.min(...cardsR.map((x) => x.t)) + Math.max(...cardsR.map((x) => x.b))) / 2 : 0 };
  const dr = done && vis(done) ? R(done) : null, cr = ch ? R(ch) : null;
  const npc = document.querySelector('.scene-npc .npcpic'), nr = npc && vis(npc) ? R(npc) : null;
  const txt = document.querySelector('.dlg-text'), ctl = [...document.querySelectorAll('.dlg-ctl button')].filter(vis);
  const back = document.querySelector('.scene-top .iconbtn');
  const bg = document.querySelector('.scene-bg');
  const bgR = bg ? R(bg) : null, bgCs = bg ? getComputedStyle(bg) : null;
  const optSizes = opts.map((x) => R(x).w), qSizes = qs.map((x) => R(x).w), goalSizes = goals.map((x) => R(x).w);
  return {
    on: document.body.classList.contains('wide-on'), W: innerWidth, H: innerHeight,
    availH: availB - availT, innerW: st.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), group: g && { w: g.r - g.l, h: g.b - g.t, cx: (g.l + g.r) / 2, l: g.l, r: g.r, t: g.t, b: g.b },
    opt: optSizes.length ? Math.min(...optSizes) : 0, optMax: optSizes.length ? Math.max(...optSizes) : 0,
    q: qSizes.length ? Math.min(...qSizes) : 0, qMax: qSizes.length ? Math.max(...qSizes) : 0, nq: qSizes.length,
    goal: goalSizes.length ? Math.min(...goalSizes) : 0,
    rowCounts, nopt: optBoxes.length,
    done: dr && { l: dr.l, r: dr.r, t: dr.t, b: dr.b, w: dr.w, h: dr.h, dx: dr.l - cr.r, dy: (dr.t + dr.b) / 2 - cards.mid, ch: cr.h },
    npc: nr, top: top.b, dlgTop: dg.t,
    text: txt ? parseFloat(getComputedStyle(txt).fontSize) : 0, ctl: ctl.map((x) => R(x).w), back: back ? R(back).w : 0,
    bg: bg && { url: /url\(|gradient/.test(bgCs.backgroundImage), covers: bgR.w >= innerWidth - 1 && bgR.h >= innerHeight - 1, size: bgCs.backgroundSize },
    scrollX: document.documentElement.scrollWidth > innerWidth + 1, stageScroll: st.scrollHeight > st.clientHeight + 2,
    cutOff: [...document.querySelectorAll('#choices .opt, #visual .slot, #visual .seq')].filter(vis).some((x) => { const r = x.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }),
  };
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  const doneRef = [];   // the position of the tick on every level of every big size: it must not move from level to level
  for (const [W, H] of SIZES) {
    const big = W >= 1200 && H >= 520;
    const ctx = await b.newContext({ viewport: { width: W, height: H } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(W + 'x' + H + ' ' + e.message));
    await p.addInitScript((s) => { window.__LE_NO_OPENING = true; localStorage.setItem('explorer-v8', s); Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); }, seed.before('final'));
    await p.goto('http://127.0.0.1:' + port + '/index.html'); await p.waitForTimeout(1000);
    const ticks = [];
    for (const c of CHS) {
      for (let i = 0; i < 4; i++) {
        if (!big && i > 0 && c !== 'ch01') continue;   // the small windows are only looked at (one level per chapter): the old checks own them
        const id = await open(p, c, i); if (!id) continue;
        const m = await p.evaluate(measure);
        const tag = W + 'x' + H + ' ' + c + '-' + (i + 1) + ' ';
        if (i === 0) {   // a screen that stands still: fit() ten times and a resize write nothing to the body (bgm-wire.js watches its class and puts the place's music back at every write)
          const writes = await p.evaluate(async () => {
            let n = 0; const mo = new MutationObserver((r) => { n += r.length; }); mo.observe(document.body, { attributes: true, childList: false });
            for (let k = 0; k < 10; k++) LE.wideLayout.fit();
            window.dispatchEvent(new Event('resize')); await new Promise((r) => setTimeout(r, 300));
            for (let k = 0; k < 10; k++) LE.wideLayout.fit();
            n += mo.takeRecords().length; mo.disconnect(); return n;
          });
          chk(tag + 'a screen that stands still: fit() and a resize write nothing to the body (' + writes + ' writes)', writes === 0, writes);
        }
        if (!big) {
          chk(tag + 'small window: no big layout', !m.on);
          chk(tag + 'no sideways scroll, nothing cut off at the sides', !m.scrollX && !m.cutOff, { sx: m.scrollX, cut: m.cutOff });
          continue;
        }
        chk(tag + 'big layout on', m.on);
        if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + c + '-' + (i + 1) + '-' + W + '.png' });
        const hasCards = m.nopt > 0;
        if (hasCards) { const tickHeld = m.done && m.npc && m.npc.l - m.done.r <= 24, need = (tickHeld ? 0.10 : ((m.rowCounts && m.rowCounts.length >= 4) || /ch01-4 /.test(tag) || H < 800) ? 0.11 : H < 900 ? 0.125 : 0.14) * H; chk(tag + 'card picture >= 14 % of the height (11 % in four rows or more, 11 % in a window under 800 high, 10 % when the tick is held 8 px from the character, 12.5 % under 900: more would scroll)', m.opt >= need - 1, { opt: m.opt, need, rows: m.rowCounts }); }
        // 60-85 % of the room (a row of five ordered places that fills the width cannot grow; it is not asked to); a level with so many rows that even the smallest allowed card (14 %) is taller than 85 % may fill the room (never more)
        const fr = m.group ? m.group.h / m.availH : 0, widthLimited = m.group && (m.group.w >= 0.88 * m.innerW || (m.done && m.npc && m.npc.l - m.done.r <= 24)),   // (or the tick is as near the character as allowed: 8 px + the step of the search)
        atMin = hasCards && m.opt <= 0.14 * H * 1.03;
        chk(tag + 'group is 60-85 % of the room', (fr >= 0.6 || widthLimited) && (fr <= 0.86 || (atMin && fr <= 1)), { h: m.group && m.group.h, avail: m.availH });
        chk(tag + 'group in the middle (left/right)', m.group && Math.abs(m.group.cx - W / 2) <= 0.06 * W, { cx: m.group && m.group.cx });
        chk(tag + 'group under the top bar and over the box', m.group && m.group.t >= m.top - 1 && m.group.b <= m.dlgTop + 1, { t: m.group && m.group.t, b: m.group && m.group.b, top: m.top, dlg: m.dlgTop });
        chk(tag + 'group does not cover the character', !m.npc || !m.group || m.group.r <= m.npc.l + 4 || m.group.l >= m.npc.r - 4 || m.group.b <= m.npc.t || m.group.t >= m.npc.b, { g: m.group, npc: m.npc });
        if (m.nq) {
          chk(tag + 'the question\'s pictures are one size (5 %)', m.qMax <= m.q * 1.05 + 0.5, { min: m.q, max: m.qMax });
          if (hasCards) chk(tag + 'a card is 1 to 1.25 times a picture of the question', m.opt / m.q >= 0.99 && m.opt / m.q <= 1.26, { opt: m.opt, q: m.q });
        }
        if (m.goal) chk(tag + 'the list pictures >= 70 % of a card', m.goal >= 0.7 * m.opt - 0.5, { goal: m.goal, opt: m.opt });
        if (m.rowCounts.length > 1) chk(tag + 'even rows of cards', Math.max(...m.rowCounts) - Math.min(...m.rowCounts) <= 1 || (m.rowCounts[m.rowCounts.length - 1] >= 2 && Math.max(...m.rowCounts) - Math.min(...m.rowCounts) <= 2), m.rowCounts);
        chk(tag + 'no card alone on the last row', m.rowCounts.length < 2 || m.rowCounts[m.rowCounts.length - 1] >= 2, m.rowCounts);
        if (!hasCards) { /* no cards, no tick on this level */ }
        else if (m.done) { chk(tag + 'tick >= 70 % of a card', Math.min(m.done.w, m.done.h) >= 0.7 * m.opt - 0.5, { done: m.done, opt: m.opt }); ticks.push({ id: tag, dx: m.done.dx, dy: m.done.dy, ch: m.done.ch, w: m.done.w }); }
        else chk(tag + 'the tick is on the screen', false);
        if (hasCards && m.done && m.npc && m.done.l !== undefined) chk(tag + 'the tick is 8 px or more from the character', m.done.r + 8 <= m.npc.l || m.npc.r + 8 <= m.done.l || m.done.b + 8 <= m.npc.t || m.npc.b + 8 <= m.done.t, { done: m.done, npc: m.npc });
        chk(tag + 'words of the box >= 24 px', m.text >= 24, m.text);
        chk(tag + 'buttons of the box and the way back are bigger', m.ctl.every((w) => w >= 64) && m.back >= 70, { ctl: m.ctl, back: m.back });
        chk(tag + 'the background picture fills the window', m.bg && m.bg.url && m.bg.covers, m.bg);
        chk(tag + 'no sideways scroll', !m.scrollX);
        const jm = c === 'ch06' ? null : await jump(p);   // (chapter 6 puts a picture on a thing of the room itself: door, chimes; there is no place that stays)
        if (jm) chk(tag + 'a card going into its place: the place keeps its size and its spot (2 px), the others do not move', jm.self <= 2 && jm.worst <= 2, jm);
        if (WINS.includes(W + 'x' + H)) {
          await p.evaluate(() => { round.reset && 0; });
          const id2 = await open(p, c, i);
          const pre = await p.evaluate(() => { const r = document.getElementById('visual').getBoundingClientRect(); return { h: r.height }; });
          const w = await win(p, pre);
          const onstage = await p.evaluate(() => !!document.querySelector('#visual.ch06-onstage'));   // chapter 6's door, chimes and room keep the old end screen (the chapter is to be replaced): only that the two pictures are there
          if (!w || w.noBox) chk(tag + 'after a win the two pictures are there', false, w);
          else if (onstage) {
            if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/win-' + c + '-' + (i + 1) + '-' + W + '.png' });
            const six = w.six, ov = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
            chk(tag + 'win (chapter 6): the two pictures overlap the character by 0 px', !six.npc || ov(w.box, six.npc) === 0, { box: w.box, npc: six.npc });
            chk(tag + 'win (chapter 6): the work is in the middle, 12 px under the top bar, above the two pictures', Math.abs((six.vis.l + six.vis.r) / 2 - W / 2) <= 0.06 * W && six.vis.t >= w.topBar + 12 - 1 && six.vis.b <= w.box.t + 1, { vis: six.vis, topBar: w.topBar, box: w.box });
            chk(tag + 'win (chapter 6): every part is within 4 px of the middle of its place', six.parts.every((x) => x.dx <= 4 && x.dy <= 4), six.parts);
            chk(tag + 'win (chapter 6): the yellow frames of the places are gone', six.won && six.frames.every((d) => d === 'none'), { won: six.won, frames: six.frames });
            if (/ch06-2 /.test(tag)) chk(tag + 'win (chapter 6): the chime is 50 % of the work frame\'s width or more', six.barW >= 0.5 * six.vis.w, { bar: six.barW, vis: six.vis.w });
            // the window changes its size after the win: drawn again from the box's own size, not from the frozen one
            await p.setViewportSize({ width: W - 120, height: H }); await p.waitForTimeout(900);
            const w2 = await p.evaluate(() => { const v = document.getElementById('visual'), r = v.getBoundingClientRect(), b = document.querySelector('.storyend').getBoundingClientRect(); return { cx: (r.left + r.right) / 2, W: innerWidth, inl: v.style.getPropertyValue('width'), bl: b.left, br: b.right }; });
            chk(tag + 'win (chapter 6): after the window changes its width the work is in the middle again', Math.abs(w2.cx - w2.W / 2) <= 0.06 * w2.W && w2.br <= w2.W, w2);
            await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(700);
            // "play again" clears them too (the stage is drawn from the start, at the size the page gives it)
            await p.evaluate(() => { const a = document.querySelector('.storyend').firstElementChild; a && a.click(); }); await p.waitForTimeout(1800);
            const again = await p.evaluate(() => { const v = document.getElementById('visual'); return { won: v.classList.contains('ch06-won'), frozen: v.style.getPropertyPriority('width') === 'important' || v.style.getPropertyPriority('height') === 'important' }; });
            chk(tag + 'win (chapter 6): "again" clears the frozen size and the hidden-frames class', !again.won && !again.frozen, again);
            // leaving the screen clears the frozen size and the class
            await p.evaluate(() => { LE.scene.leave(); }); await p.waitForTimeout(1300);
            const left = await p.evaluate(() => { const v = document.getElementById('visual'); return { frozen: v.style.getPropertyPriority('width') === 'important' || v.style.getPropertyPriority('height') === 'important', won: v.classList.contains('ch06-won'), on: v.classList.contains('ch06-onstage') }; });
            chk(tag + 'win (chapter 6): leaving clears the inline size and the hidden-frames class', !left.frozen && !left.won && !left.on, left);
            await p.reload(); await p.waitForTimeout(1200);
          }
          else {
            chk(tag + 'win: the two pictures are in the middle (6 %), not at an edge', Math.abs((w.box.l + w.box.r) / 2 - W / 2) <= 0.06 * W && w.box.l >= 24 && w.box.r <= W - 24, w.box);
            chk(tag + 'win: the work is in the middle (6 %) and as big as before or bigger', w.work && Math.abs(w.work.cx - W / 2) <= 0.06 * W && w.work.h >= 0.65 * w.pre.h, { work: w.work, pre: w.pre });
            chk(tag + 'win: the whole work (its frames too) is 12 px or more under the top bar and above the pictures', w.work && w.work.t >= w.topBar + 12 - 1 && w.work.b <= w.box.t + 1, { work: w.work, topBar: w.topBar, box: w.box });
            chk(tag + 'win: the pictures are right under the work (not over it, not far)', w.work && w.box.t >= w.work.b - 2 && w.box.t - w.work.b <= 0.12 * H, { box: w.box, work: w.work });
            chk(tag + 'win: both pictures inside the window above the box of words', w.box.b <= w.dlgTop + 2, { b: w.box.b, dlg: w.dlgTop });
            if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/win-' + c + '-' + (i + 1) + '-' + W + '.png' });
          }
        }
      }
    }
    if (big) {
      // the tick: one place for all levels (beside the box, in the middle of its height), one size relative to the cards
      const ok = ticks.every((t) => Math.abs(t.dx - ticks[0].dx) <= 6 && Math.abs(t.dy) <= 6);
      chk(W + 'x' + H + ' the tick stands at the same place on every level', ok, ticks.filter((t) => Math.abs(t.dx - ticks[0].dx) > 6 || Math.abs(t.dy) > 6).slice(0, 4));
    }
    await ctx.close();
  }
  chk('no page error', errs.length === 0, errs.slice(0, 3));
  await b.close();
  // the four levels of the finale (they have a layout of their own, finale-ui / finale-levels): the same play as check-finale-levels.js, at the big sizes.
  // FINALE=none skips it. That check ends the game with a heavy ending that has crashed a headless Chrome on develop too ("Page crashed" after level 4's
  // checks): only the checks of the four levels count here, the two closing lines (ran to the end / no console errors) are left out.
  if (process.env.FINALE !== 'none') {
    const cp = require('child_process');
    for (const [w, h] of SIZES.filter(([w, h]) => w >= 1200 && h >= 520).filter(([w, h]) => [[2000, 1022], [1536, 864], [1366, 768]].some(([a, c]) => a === w && c === h))) {
      let lines = [], bad = [];
      for (let attempt = 1; attempt <= 2; attempt++) {   // (a second try: the held-card timing of level 1 gave one red in about three runs when the machine was busy; a real fault is red both times)
        const o = cp.spawnSync(process.execPath, [require('path').join(__dirname, 'check-finale-levels.js'), String(process.argv[2])], { env: Object.assign({}, process.env, { SIZES: w + 'x' + h }), encoding: 'utf8', timeout: 110000 });
        lines = String(o.stdout || '').split('\n').filter((l) => /^(PASS|FAIL) /.test(l) && !/ran to the end|no console errors/.test(l));
        bad = lines.filter((l) => /^FAIL/.test(l));
        if (lines.length >= 70 && !bad.length) break;
      }
      chk(w + 'x' + h + ' finale: the four levels (' + lines.length + ' checks of check-finale-levels.js)', lines.length >= 70 && bad.length === 0, bad.slice(0, 3).map((l) => l.slice(0, 200)));
    }
  }
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
