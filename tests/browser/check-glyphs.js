'use strict';
// Browser check: every picture drawn on the 20 level screens and in the home is really drawn (not an empty box).
// Needs a local static server on the repo and playwright-core:
//   PLAYWRIGHT_CORE=<path to playwright-core> CHROME=<path to chrome> node tests/browser/check-glyphs.js <port>
// Method: each emoji is drawn on a canvas and compared pixel by pixel with a character no font has (U+10FFFE, always
// the "missing glyph" box) and with an empty canvas. Equal to either = the device font cannot draw it. This only tells
// about the fonts of the machine it runs on; an older device with older fonts is covered by the list in
// src/content/emoji-allowlist.js, not by this script.
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'); require('../helpers/static-question.js')(chromium);
const port = process.argv[2];
let pass = 0, fail = 0;
const chk = (n, c, extra) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, extra === undefined ? '' : JSON.stringify(extra)); } };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const p = await (await b.newContext({ viewport: { width: 768, height: 1024 } })).newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('http://127.0.0.1:' + port + '/index.html');

  // helper that runs inside the page
  await p.evaluate(() => {
    window.__pix = (g) => {
      const c = document.createElement('canvas'); c.width = 80; c.height = 80;
      const x = c.getContext('2d'); x.font = '48px system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; x.textBaseline = 'top'; x.fillText(g, 4, 4);
      return Array.from(x.getImageData(0, 0, 80, 80).data).join(',');
    };
    window.__pictures = (text) => {
      const seg = new Intl.Segmenter('en', { granularity: 'grapheme' }); const out = [];
      for (const s of seg.segment(text)) if (/\p{Extended_Pictographic}|⃣/u.test(s.segment)) out.push(s.segment);
      return out;
    };
  });
  const tofu = await p.evaluate(() => window.__pix('\u{10FFFE}'));
  const blank = await p.evaluate(() => window.__pix(' '));
  chk('the reference "missing glyph" differs from blank (the method can tell)', tofu !== blank);

  chk('the detector flags another character no font has', (await p.evaluate(() => window.__pix('\u{10FFFD}'))) === tofu);

  const seen = new Map();
  const collect = async (where) => {
    const gs = await p.evaluate(() => window.__pictures(document.body.innerText));
    gs.forEach((g) => { if (!seen.has(g)) seen.set(g, where); });
    const svgs = await p.evaluate(() => [...document.querySelectorAll('svg.gsvg')].map((s) => { const r = s.getBoundingClientRect(); return r.width > 4 && r.height > 4; }));
    chk(where + ': every inline picture has a size (' + svgs.length + ')', svgs.every(Boolean));
  };
  const ids = await p.evaluate(() => LE.levels.ids());
  for (const id of ids) {
    await p.evaluate((id) => { const lv = {}; LE.levels.ids().forEach((x) => { lv[x] = { bestStars: 1, coinsEarned: 0 }; }); state.levels = lv; play(id, 1); }, id);
    await collect(id);
    chk(id + ': no raw "svg:" text on screen', !(await p.evaluate(() => document.body.innerText)).includes('svg:'));
  }
  await p.evaluate(() => { state.coins = 200; });
  await p.evaluate(() => { document.querySelector('[data-place=home]').click(); });
  await collect('home');
  chk('home: the five pieces that used inline drawings (wood table, picnic table, three chairs) show a picture (the furniture picture, or its drawing)', (await p.evaluate(() => ['table.wood', 'table.picnic', 'chair.red', 'chair.blue', 'chair.yellow'].filter((id) => document.querySelector('.style[data-furniture="' + id + '"] .g img.art[data-art^="furn."], .style[data-furniture="' + id + '"] .g svg.gsvg')).length)) === 5);
  chk('home: no raw "svg:" text on screen', !(await p.evaluate(() => document.body.innerText)).includes('svg:'));

  const bad = [];
  for (const [g, where] of seen) {
    const px = await p.evaluate((g) => window.__pix(g), g);
    if (px === tofu || px === blank) bad.push(g + ' (' + where + ')');
  }
  chk(seen.size + ' distinct emoji all drawn by this machine\'s fonts', bad.length === 0, bad);
  chk('no page error', errors.length === 0, errors);
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
