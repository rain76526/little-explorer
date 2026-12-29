// Browser check: "my home" opens as a full-screen scene (no character): the room and the way back to the village are in sight at once,
// without scrolling, in four window sizes; the row of styles scrolls by itself; messages are seen and said; going in and out leaves nothing behind.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-home-scene.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[1280, 632], [1024, 768], [375, 667], [667, 375]];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, q) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 40); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await p.goto(base + (q || '')); await p.waitForTimeout(900);
    return p;
  }
  const goHome = async (p) => { await p.click('[data-place=home]'); await p.waitForFunction(() => document.body.classList.contains('in-scene') || document.body.classList.contains('in-home'), null, { timeout: 15000 }); await p.waitForTimeout(500); };
  const box = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
  const inView = (r, p) => r && r.l >= -0.5 && r.t >= -0.5 && r.r <= p.w + 0.5 && r.b <= p.h + 0.5 && r.w > 0 && r.h > 0;
  const give = (p, n) => p.evaluate((c) => { state.coins = c; save(); renderHome(); }, n);
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: OUT + '/' + n + '.png' }); };

  for (const [w, h] of SIZES) {
    const T = w + 'x' + h + ' ';
    const p = await open(w, h);
    await goHome(p);
    const vp = { w, h };
    chk(T + 'H1 the home is a scene (the page behind is switched off)', await p.evaluate(() => document.body.classList.contains('in-scene') && !!document.getElementById('scene')));
    const room = await box(p, '#scene .room');   // the wall of certificates and the floor
    chk(T + 'H2 the whole room picture is on the screen', inView(room, vp), { room, vp });
    const back = await box(p, '#scene-top .ib-map');
    chk(T + 'H3 the way back to the village is on the screen, at least 48 px', inView(back, vp) && back.w >= 48 && back.h >= 48, back);
    const wb = await box(p, '[data-wardrobe-open]');
    chk(T + 'H12 the wardrobe button is in sight at once (no scrolling), at least 48 px, and does not cover the room', inView(wb, vp) && wb.w >= 48 && wb.h >= 48 && (wb.r <= room.l || wb.l >= room.r || wb.b <= room.t || wb.t >= room.b), { wb, room });
    const dlg = await box(p, '.scene-dialog');
    chk(T + 'H4 nothing of the room or the styles is hidden behind the box', room.b <= dlg.t + 1, { room, dlg });
    const ch = await p.evaluate(() => { const c = document.getElementById('choices'); const rows = [...c.querySelectorAll('.style')].map((e) => e.getBoundingClientRect()); const cr = c.getBoundingClientRect(); return { sh: c.scrollHeight, ch: c.clientHeight, top: cr.top, bottom: cr.bottom, oy: getComputedStyle(c).overflowY, n: rows.length, peek: rows.some((r) => r.top < cr.bottom - 4 && r.bottom > cr.bottom + 4) }; });
    chk(T + 'H5 the styles list scrolls by itself and shows a half item at its edge when there is more (or fits whole)', ch.n >= 15 && (ch.sh <= ch.ch + 1 || (/auto|scroll/.test(ch.oy) && ch.peek)), ch);
    const st = await p.evaluate(() => { const s = document.getElementById('scene-stage'); return s.scrollHeight <= s.clientHeight + 1; });
    chk(T + 'H6 the middle itself does not scroll (only the styles list does)', st);
    if (h > w) {   // a tall window: the room is wide enough that the pieces' touch boxes (>= 48 px) do not overlap each other
      const pc = await p.evaluate(() => { const bs = [...document.querySelectorAll('#scene .floor .roompiece')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }); let over = 0; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) if (bs[i].l < bs[j].r - 0.5 && bs[i].r > bs[j].l + 0.5 && bs[i].t < bs[j].b - 0.5 && bs[i].b > bs[j].t + 0.5) over++; return { n: bs.length, over, minW: Math.min(...bs.map((x) => x.w)), minH: Math.min(...bs.map((x) => x.h)) }; });
      chk(T + 'H11 the five piece boxes are >= 48 px and do not overlap', pc.n === 5 && pc.over === 0 && pc.minW >= 47.5 && pc.minH >= 47.5, pc);
    }
    await shot(p, 'home-' + w + 'x' + h + '-a');

    // buy and place: the piece appears in the room and the room stays whole
    await give(p, 50);
    const before = await p.evaluate(() => state.coins);
    await p.evaluate(() => document.querySelector('[data-furniture="rug.rainbow"]').scrollIntoView({ block: 'nearest' }));
    await p.click('[data-furniture="rug.rainbow"]'); await p.waitForTimeout(900);
    const after = await p.evaluate(() => ({ c: state.coins, placed: JSON.stringify(state.placements) }));
    const piece = await box(p, '#scene .floor .roompiece.pic');
    chk(T + 'H7 a tap on a style puts it in the room, in sight, and the coins are paid', after.c < before && inView(piece, vp), { before, after, piece });
    chk(T + 'H8 the room is still whole after that', inView(await box(p, '#scene .floor'), vp));
    await shot(p, 'home-' + w + 'x' + h + '-b');

    // not enough coins: the message is seen and said
    await give(p, 0);
    const m0 = await p.evaluate(() => window.__said.length);
    await p.evaluate(() => document.querySelector('[data-furniture="lamp.star"]').scrollIntoView({ block: 'nearest' }));
    await p.click('[data-furniture="lamp.star"]'); await p.waitForTimeout(1500);
    const seen = await p.evaluate(() => document.querySelector('.dlg-text').textContent);
    const said = await p.evaluate((n) => window.__said.slice(n), m0);
    chk(T + 'H9 "not enough coins": the words are in the box and the same sentence is said aloud', /金幣/.test(seen) && said.length > 0, { seen, said });
    const dt = await box(p, '.dlg-text');
    chk(T + 'H10 the box with the message is on the screen', inView(dt, vp), dt);
    // the wardrobe in the same scene: the preview is whole, the list of clothes scrolls, the way back to the home is on the screen
    await give(p, 50);
    const hasW = await p.evaluate(() => !!document.querySelector('[data-wardrobe-open]'));
    if (hasW) {
      await p.evaluate(() => document.querySelector('[data-wardrobe-open]').click()); await p.waitForTimeout(500);
      const pv = await box(p, '#wardrobe .wpreview'), back2 = await box(p, '#choices .iconbtn.ib-map, #choices button');
      const wl = await p.evaluate(() => { const l = document.querySelector('#wardrobe .wlist'), s = document.getElementById('scene-stage'); return { lh: l.clientHeight, ls: l.scrollHeight, stage: s.scrollHeight <= s.clientHeight + 1 }; });
      chk(T + 'W1 wardrobe: the preview is whole on the screen, the middle does not scroll, the list of clothes may', inView(pv, vp) && wl.stage && wl.lh >= 60, { pv, wl });
      chk(T + 'W2 wardrobe: the button back to the home is on the screen', inView(back2, vp), back2);
      await shot(p, 'wardrobe-' + w + 'x' + h);
      await p.evaluate(() => [...document.querySelectorAll('#choices button')].filter((e) => /回我的家/.test(e.textContent)).forEach((e) => e.click())); await p.waitForTimeout(500);
      chk(T + 'W3 back in the home the room is whole again', inView(await box(p, '#scene .room'), vp) && (await p.evaluate(() => !document.getElementById('scene').classList.contains('scene-wardrobe'))));
    } else chk(T + 'W0 (no wardrobe in this state: not checked)', true);
    await p.context().close();
  }

  // in and out twice: everything goes back, nothing changes in the save
  {
    const p = await open(375, 667);
    await p.evaluate(() => { state.coins = 20; save(); });
    const snap = () => p.evaluate(() => ({ coins: state.coins, home: JSON.stringify(state.placements), save: localStorage.getItem('explorer-v9'), parents: ['visual', 'choices', 'feedback', 'roundhud'].map((id) => document.getElementById(id).parentElement.id) }));
    const s0 = await snap();
    for (let i = 0; i < 2; i++) {
      await goHome(p);
      await p.click('#scene-top .ib-map');
      await p.waitForFunction(() => !document.body.classList.contains('in-scene'), null, { timeout: 8000 });
      await p.waitForTimeout(600);
    }
    const s1 = await snap();
    chk('R1 in and out twice: the page parts are back where they were (and no scene, not inert)', JSON.stringify(s1.parents) === JSON.stringify(s0.parents) && (await p.evaluate(() => !document.getElementById('scene') && !document.querySelector('main').inert && !document.body.classList.contains('in-home'))), { s0: s0.parents, s1: s1.parents });
    chk('R2 coins, home and the save are unchanged by only looking', s0.coins === s1.coins && s0.home === s1.home && s0.save === s1.save, { s0, s1 });
    chk('R3 the title is the village welcome again', (await p.textContent('#title')) === '歡迎來到星光島');
    await p.click('[data-place=math]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    await p.waitForFunction(() => document.querySelectorAll('.node, #choices [data-item]').length > 0, null, { timeout: 20000 });
    chk('R4 after the home another place still opens (the fruit shop scene, with its levels or story)', await p.evaluate(() => !!document.querySelector('#scene .scene-npc') && !!document.querySelector('.scene-math')));
    await p.context().close();
  }

  // the old page (?scene=off): the content scrolls into sight, and a way back is there
  {
    const p = await open(1280, 632, '?scene=off');
    await p.click('[data-place=home]'); await p.waitForFunction(() => document.body.classList.contains('in-home'), null, { timeout: 15000 });
    await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const e = document.querySelector('#scene, .room'); const x = document.querySelector('.room').getBoundingClientRect(); return { top: x.top, bottom: x.bottom, vh: innerHeight, scene: !!document.getElementById('scene') }; });
    chk('O1 ?scene=off: the old page scrolls to the room (it is in sight), no scene', !r.scene && r.top < r.vh && r.bottom > 0 && r.top >= 0, r);
    await p.context().close();
  }

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
