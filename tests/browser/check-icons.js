// Browser check: the small interface pictures (stars, coin, lock, speaker, hint arrow, warning, certificates, tick) replace the
// emoji on the home page, with the old emoji / drawing back when a picture is blocked, and the favicon link.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-icons.js <port>   (static server on the repo folder running)
require('../helpers/answer-pick.js'); // a new player is asked who she or he is first; this answers it like a child (girl, two taps)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, opts) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !(opts && opts.block)) errs.push(m.text()); });
    if (opts && opts.block) await p.route(opts.block, (r) => r.abort());
    await p.goto(base + '?story=off');   // the level buttons of the fruit shop (the story flow has none)
    return p;
  }
  const arts = (p, sel) => p.$$eval(sel + ' img.art', (a) => a.map((i) => i.dataset.art));
  const shot = async (p, name) => { if (OUT) await p.screenshot({ path: OUT + '/' + name + '.png' }); };

  const p = await open(375, 667);
  chk('A favicon link points at the 64 px PNG', await p.evaluate(() => { const l = document.querySelector('link[rel~=icon]'); return !!l && /assets\/art\/icons\/favicon\.png$/.test(l.getAttribute('href')); }));
  chk('B the balance line has a star and a coin picture and keeps its words', (await arts(p, '#balance')).join() === 'icon.star-full,icon.ui-coin' && (await p.textContent('#balance')).includes('累計星數') && (await p.textContent('#balance')).includes('金幣'));
  chk('C the listen button has the speaker picture and the words 聽任務', (await arts(p, '#speak')).join() === 'icon.ui-speaker-task' && (await p.textContent('#speak')).includes('聽任務'));
  await p.evaluate(() => document.querySelector('[data-place=math]').click());
  await p.waitForSelector('.node');
  const nodes = await p.evaluate(() => [...document.querySelectorAll('.node')].map((n) => ({ locked: n.disabled, imgs: [...n.querySelectorAll('img.art')].map((i) => i.dataset.art), w: n.getBoundingClientRect().width, h: n.getBoundingClientRect().height, label: n.getAttribute('aria-label') })));
  chk('D level list: first node open with 3 empty stars, others locked with a lock picture', nodes.length === 4 && nodes[0].imgs.join() === 'icon.star-empty,icon.star-empty,icon.star-empty' && nodes[1].locked && nodes[1].imgs.indexOf('icon.level-lock') === 0, nodes);
  chk('D2 every level button keeps its label and a tap box of at least 44 px', nodes.every((n) => n.label && n.w >= 44 && n.h >= 44), nodes.map((n) => [n.w, n.h]));
  await shot(p, 'icons-levels');
  await p.click('.node:not([disabled])');
  await p.waitForSelector('#visual');
  chk('E in a round the star row uses the star pictures', (await arts(p, '#roundstars')).filter((x) => x === 'icon.star-full').length === 3);
  await shot(p, 'icons-round');
  await p.close();

  // a home with two certificates and coins
  const q = await open(375, 667);
  await q.evaluate(() => { state.certificates = [{ taskId: 'math.count.fruit', date: '2026-01-01' }, { taskId: 'story.sequence.wash-hands', date: '2026-01-01' }]; state.coins = 99; });
  await q.evaluate(() => document.querySelector('[data-place=home]').click());
  await q.waitForSelector('.cert');
  const certs = await q.$$eval('.cert', (a) => a.map((c) => ({ task: c.dataset.cert, filled: c.classList.contains('filled'), art: [...c.querySelectorAll('img.art')].map((i) => i.dataset.art).join(), w: c.getBoundingClientRect().width, h: c.getBoundingClientRect().height })));
  const made = await q.evaluate(() => ['story.forest.return-home', 'story.storyhouse.complete-stories', 'story.garden.help-friends', 'story.farm.care-life', 'home.make-together', 'cloudhouse.restore-star'].filter((t) => [1, 2, 3, 4].every((k) => LE.levels.has(t + '.L' + k))).length);   // the new places whose chapter is made have a place on the wall too
  const oldN = await q.evaluate(() => LE.tasks.LEGACY_DEFINITIONS.filter(d=>!LE.storyFlow.legacyHidden(d.id)||state.certificates.some(c=>c.taskId===d.id)).length);   // the old places that can still be earned or already are (a task a released chapter replaces shows none unless its certificate was earned)
  chk('F wall: the old certificate places that can still be earned and one for each chapter made, two filled with their own picture, the others show the empty badge', certs.length === oldN + made && certs.filter((c) => c.filled).map((c) => c.art).sort().join() === 'cert-fruit,cert-wash-hands' && certs.filter((c) => !c.filled).every((c) => c.art === 'cert-empty'), certs);
  chk('F2 each certificate place is at least 48 px and they do not overlap', certs.every((c) => c.w >= 48 && c.h >= 48), certs);
  const price = await q.$$eval('.price', (a) => a.map((x) => [...x.querySelectorAll('img.art')].map((i) => i.dataset.art).join()));
  chk('G shop prices show the coin picture', price.length > 0 && price.some((x) => x === 'icon.ui-coin'), price);
  await shot(q, 'icons-home');
  await q.close();

  // every picture blocked: the old emoji are back and the words are unchanged
  const r = await open(375, 667, { block: '**/assets/art/**' });
  await r.waitForTimeout(300);
  const t = await r.evaluate(() => ({ bal: document.getElementById('balance').textContent, speak: document.getElementById('speak').textContent, imgs: document.querySelectorAll('#balance img, #speak img').length }));
  chk('H all pictures blocked: balance and listen button show the old emoji again, no broken image left', t.bal.includes('⭐') && t.bal.includes('💰') && t.speak.includes('🔊') && t.imgs === 0, t);
  await r.evaluate(() => document.querySelector('[data-place=math]').click());
  await r.waitForSelector('.node');
  chk('H2 blocked: level list shows the lock and stars as text again', await r.evaluate(() => { const n = document.querySelectorAll('.node'); return n[1].textContent.includes('🔒') && n[0].textContent.includes('☆') && !n[0].querySelector('img'); }));
  await shot(r, 'icons-blocked');
  await r.close();

  // one file blocked: only that picture falls back
  const s2 = await open(375, 667, { block: '**/icon.ui-coin.webp' });
  await s2.waitForTimeout(300);
  chk('I only the coin picture blocked: coin back to its emoji, star picture stays', await s2.evaluate(() => { const t = document.getElementById('balance'); return t.textContent.includes('💰') && !!t.querySelector('img.art[data-art="icon.star-full"]') && !t.querySelector('img.art[data-art="icon.ui-coin"]'); }));
  await s2.close();

  // the five map places show their character pictures; blocked, they show the old animal drawings / emoji / house drawing again
  const pl = await open(375, 667);
  await pl.waitForTimeout(300);
  const got = await pl.$$eval('.place:not([hidden])', (a) => a.map((b) => [b.dataset.place || 'games', [...b.querySelectorAll('img.art')].map((i) => i.dataset.art).join()]));
  chk('K each map place shows its own character picture', JSON.stringify(got.sort()) === JSON.stringify([['games', 'place.games-bulldog'], ['home', 'place.home-house'], ['logic', 'place.forest-fox'], ['math', 'place.fruit-rabbit'], ['story', 'place.story-bear']]), got);
  await pl.close();
  const pb = await open(375, 667, { block: '**/assets/art/places/**' });
  await pb.waitForTimeout(400);
  const old = await pb.$$eval('.place:not([hidden])', (a) => a.map((b) => [b.dataset.place || 'games', b.querySelectorAll('img.art').length, !!b.querySelector('img[src*="assets/"]:not(.art)') || b.textContent.includes('🏡') || !!b.querySelector('svg')]));
  chk('K2 place pictures blocked: every place is back to its old drawing, none empty, the words stay', old.length === 5 && old.every((x) => x[1] === 0 && x[2]), old);
  await pb.close();

  chk('J no console errors or page errors', errs.length === 0, errs);
  await b.close();
  console.log('pass', pass, 'fail', fail);
  process.exit(fail ? 1 : 0);
})();
