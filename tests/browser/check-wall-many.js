'use strict';
// Browser check: the certificate wall with ten and eleven places (a save that earned the old help-friend and grow-plant certificates too, chapters 1 to 6 done).
// Ten: 5 + 5 at 44 px or more, the whole room above the dialogue box on a short wide window (667x375), nothing hidden. Eleven: 6 + 5; where the room does not fit
// the middle scrolls and the last row can be reached by scrolling.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wall-many.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const base = 'http://127.0.0.1:' + process.argv[2] + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of [[667, 375], [320, 568], [390, 844], [1024, 768]]) for (const k of [10, 11]) {
    const T = w + 'x' + h + ' ' + k + ' places: ';
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(T + e.message));
    await require('../helpers/seed-all.js').install(p);
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; });
    await p.goto(base); await p.waitForTimeout(900);
    await p.evaluate((k) => { const old = LE.tasks.LEGACY_DEFINITIONS.map((d) => d.id), ids = (k === 11 ? old : old.filter((x) => x !== 'story.social.help-friend')).concat(LE.home.MAINLINE_TASKS); state.certificates = ids.map((id) => ({ taskId: id, date: '2026-01-01' })); }, k);
    await p.click('[data-place=home]'); await p.waitForFunction(() => document.querySelector('.certs .cert'), null, { timeout: 20000 }); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const st = document.getElementById('scene-stage'), cells = [...document.querySelectorAll('.certs .cert')].map((c) => c.getBoundingClientRect()), room = document.querySelector('#scene .room').getBoundingClientRect(), d = document.querySelector('.scene-dialog').getBoundingClientRect();
      return { n: cells.length, min: Math.min.apply(null, cells.map((c) => Math.min(c.width, c.height))), inside: cells.every((c) => c.left >= -0.5 && c.right <= innerWidth + 0.5), rows: new Set(cells.map((c) => Math.round(c.top / 4))).size, scroll: st.scrollHeight - st.clientHeight, oy: getComputedStyle(st).overflowY, roomB: room.bottom, dlgT: d.top, sw: document.documentElement.scrollWidth <= innerWidth }; });
    chk(T + 'every cell 44 px or more, inside the screen, two rows at most (one row on a wide window is fine), no sideways scroll', r.n === k && r.min >= 43.5 && r.inside && r.rows <= 2 && r.sw, r);
    if (k === 10 && w === 667) chk(T + 'the whole room is above the dialogue box (nothing hidden)', r.roomB <= r.dlgT + 1, r);
    if (r.scroll > 6) {   // does not fit: the middle scrolls, and its end shows the whole room
      const end = await p.evaluate(() => { const st = document.getElementById('scene-stage'); st.scrollTop = st.scrollHeight; const room = document.querySelector('#scene .room').getBoundingClientRect(), d = document.querySelector('.scene-dialog').getBoundingClientRect(); return { oy: getComputedStyle(st).overflowY, roomB: room.bottom, dlgT: d.top }; });
      chk(T + 'the middle scrolls (it does not fit) and scrolled to the end the room is whole above the box', /auto|scroll/.test(end.oy) && end.roomB <= end.dlgT + 1, end);
    }
    await p.context().close();
  }
  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
