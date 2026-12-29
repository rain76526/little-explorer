// Browser check: the choosing screen (once, two-stage tap), the wardrobe in my home (buy / wear / take off, one write), the hero
// wearing the chosen set, and every way the pictures can be missing or fail. The boy and the four outfits have no real pictures yet,
// so most of this check swaps the real pictures of the boy and the outfits for made-up ones (tests/fixtures/hero) in the manifest while the
// page loads (opts.sets = which made-up sets exist; [] = only the girl) and can make any of them missing or broken. Section R uses the real pictures.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-outfit.js <port>   (static server on the repo folder running)
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';
const FRAMES = ['stand', 'cheer', 'walk-1', 'walk-2', 'walk-3', 'walk-4'];
const WIDTH = { boy: 150, 'princess-a': 190, 'princess-b': 200, 'prince-a': 160, 'prince-b': 170 };
const ALL = Object.keys(WIDTH);
const KEY = 'explorer-v9';
const save5 = (o) => JSON.stringify(Object.assign({ schemaVersion: 8, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, coins: 0, stars: 0, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: null, outfits: [], worn: null }, migration: null }, o));
const saveHero = (hero, coins) => save5({ coins: coins || 0, hero: Object.assign({ gender: null, outfits: [], worn: null }, hero) });
const real4 = () => JSON.stringify({ schemaVersion: 4, coins: 12, stars: 9, furniture: ['rug.rainbow'], records: [], levels: {}, certificates: [], placements: { rug: 'rug.rainbow' }, migration: { v1Fingerprint: null, v2Fingerprint: null, v3Fingerprint: 'abcdef12-55', v4Fingerprint: null, v5Fingerprint: null, v6Fingerprint: null, at: '2026-12-20T00:00:00.000Z' } });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  // opts: sets (when given: the real pictures of the boy and the outfits are taken out of the manifest and these made-up sets put in; leave it out for the real ones), without ({set: [frames missing]}), seed ({key: text}), w, reduce, block (url pattern), expectErrors
  async function open(opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 667 }, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; });   // the opening story is not what this script is about
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error' && !opts.expectErrors) errs.push(m.text()); });
    await p.addInitScript((seed) => {
      window.__writes = [];
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { window.__writes.push(k); return set.call(this, k, v); };
      if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); Object.keys(seed || {}).forEach((k) => localStorage.setItem(k, seed[k])); window.__writes.length = 0; }
    }, opts.seed || {});
    if (opts.speech) await p.addInitScript(() => {   // a fake voice: every utterance asked for is kept, in order
      window.__said = [];
      Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    const sets = opts.sets || [];
    if (Array.isArray(opts.sets)) await p.route('**/assets/art/manifest.js', async (route) => {
      const res = await route.fetch();
      let body = await res.text();
      body = body.replace(/^\s*"hero\.[a-z-]+\.[a-z0-9-]+": .*$/gm, ''); // the real boy and outfit pictures: out
      const add = [];
      sets.forEach((s) => FRAMES.forEach((f) => { if ((opts.without && opts.without[s] || []).indexOf(f) === -1) add.push('f["hero.' + s + '.' + f + '"]={file:"tests/fixtures/hero/' + s + '/' + f + '.png",w:' + WIDTH[s] + ',h:256,bytes:1};'); }));
      body += '\n;(function(){var f=window.LE.art.files;' + add.join('') + '})();';
      await route.fulfill({ response: res, body, headers: Object.assign({}, res.headers(), { 'content-length': String(Buffer.byteLength(body)) }) });
    });
    if (opts.block) await p.route(opts.block, (r) => r.abort());
    if (opts.delay) await p.route(opts.delay, async (r) => { await new Promise((res) => setTimeout(res, 1500)); r.continue(); });
    await p.goto(base, { waitUntil: opts.delay ? 'domcontentloaded' : 'load' }); // a slow picture would hold the load event back
    await p.waitForTimeout(opts.delay ? 500 : 600);
    await p.evaluate(() => { window.__base = window.__writes.length; }); // a fresh visit writes its empty save once (old behaviour); count from here
    return p;
  }
  const stored = (p) => p.evaluate((k) => localStorage.getItem(k), KEY).then((t) => { try { return JSON.parse(t); } catch (e) { return t; } });
  const writes = (p) => p.evaluate((k) => window.__writes.slice(window.__base).filter((x) => x === k).length, KEY);
  const heroSet = (p) => p.evaluate(() => { const i = document.querySelector('#hero img'); return [i.dataset.set || null, i.getAttribute('src')]; });
  const picker = (p) => p.evaluate(() => { const o = document.getElementById('rolepick'); return o ? [...o.querySelectorAll('.rolecard')].map((c) => c.dataset.role) : null; });
  const goHome = async (p) => { await p.evaluate(() => document.querySelector('[data-place=home]').click()); await p.waitForTimeout(300); };
  const wardrobeBtn = (p) => p.evaluate(() => !!document.querySelector('[data-wardrobe-open]'));
  const openWardrobe = async (p) => { await p.evaluate(() => document.querySelector('[data-wardrobe-open]').click()); await p.waitForTimeout(300); };
  const items = (p) => p.evaluate(() => [...document.querySelectorAll('#wardrobe .outfitbtn')].map((x) => x.dataset.outfit));
  const tapItem = async (p, id) => { await p.evaluate((i) => document.querySelector('#wardrobe [data-outfit="' + i + '"]').click(), id); await p.waitForTimeout(400); };
  const msg = (p) => p.evaluate(() => document.getElementById('feedback').textContent);
  const shot = async (p, name) => { if (OUT) await p.screenshot({ path: OUT + '/' + name + '.png', fullPage: true }); };

  // ---- A. today's pictures: only the girl exists, so nothing is asked and nothing is sold ----
  {
    const p = await open({ sets: [] });
    chk('A1 only the girl has pictures: no choosing screen', (await picker(p)) === null, await picker(p));
    chk('A2 she is drawn with her old pictures (set girl, hero.stand)', (await heroSet(p)).join().includes('girl') && (await heroSet(p))[1].includes('hero.stand'), await heroSet(p));
    await goHome(p);
    chk('A3 my home has no wardrobe button (nothing to buy)', !(await wardrobeBtn(p)));
    chk('A4 nothing was written (a fresh visit changes no storage)', (await writes(p)) === 0, await writes(p));
    chk('A5 the hero says boy and the outfits are unavailable', await p.evaluate(() => ['boy', 'princess-a', 'prince-b', 'girl'].map((s) => LE.hero.available(s)).join()) === 'false,false,false,true');
    await p.context().close();
  }

  // ---- B. a new player with every set: the choosing screen, two-stage tap, saved, remembered ----
  {
    const p = await open({ sets: ALL });
    chk('B1 a new player sees the choosing screen with both characters', (await picker(p)).join() === 'girl,boy', await picker(p));
    chk('B2 the screen is a dialog and the rest of the page is inert', await p.evaluate(() => { const o = document.getElementById('rolepick'); return o.getAttribute('role') === 'dialog' && o.getAttribute('aria-modal') === 'true' && document.querySelector('main').inert && document.querySelector('header').inert; }));
    chk('B3 both cards show a picture and are at least 48 px', await p.evaluate(() => [...document.querySelectorAll('.rolecard')].every((c) => { const r = c.getBoundingClientRect(), i = c.querySelector('img'); return r.width >= 48 && r.height >= 48 && i && i.complete && i.naturalWidth > 0; })));
    await shot(p, 'pick-375');
    await p.click('.rolecard[data-role=boy]');
    await p.waitForTimeout(100);
    chk('B4 the first tap only picks: still open, boy pressed, nothing chosen or written', await p.evaluate(() => document.querySelector('.rolecard[data-role=boy]').getAttribute('aria-pressed') === 'true' && document.querySelector('.rolecard[data-role=girl]').getAttribute('aria-pressed') === 'false' && !!document.getElementById('rolepick')) && (await writes(p)) === 0, { w: await writes(p) });
    await p.waitForTimeout(300);
    await p.click('.rolecard[data-role=boy]');
    await p.waitForTimeout(500);
    chk('B5 the second tap chooses: the screen is gone, the page is usable again', (await picker(p)) === null && await p.evaluate(() => !document.querySelector('main').inert && !document.querySelector('header').inert));
    const s = await stored(p);
    chk('B6 the choice is saved in one write: hero.gender boy, plain explorer, no outfits', s && s.schemaVersion === 9 && s.hero.gender === 'boy' && s.hero.worn === null && s.hero.outfits.length === 0 && (await writes(p)) === 1, { s, w: await writes(p) });
    chk('B7 the hero is drawn with the boy pictures', (await heroSet(p)).join() === 'boy,tests/fixtures/hero/boy/stand.png', await heroSet(p));
    await p.reload(); await p.waitForTimeout(600);
    chk('B8 next visit: no choosing screen, the boy is still the boy', (await picker(p)) === null && (await heroSet(p))[0] === 'boy', { pk: await picker(p), h: await heroSet(p) });
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL });
    await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(100); await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(400);
    chk('B9 tapping one and then the other picks the other one: still open', (await picker(p)) !== null && await p.evaluate(() => document.querySelector('.rolecard[data-role=boy]').getAttribute('aria-pressed') === 'true' && document.querySelector('.rolecard[data-role=girl]').getAttribute('aria-pressed') === 'false'));
    await p.click('.rolecard[data-role=girl]', { clickCount: 2, delay: 20 });
    chk('B10 a quick double tap is not a choice (second tap needs 250 ms)', (await writes(p)) === 0 && (await picker(p)) !== null, { w: await writes(p) });
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL });
    await p.focus('.rolecard[data-role=girl]');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
    chk('B11 keyboard: Enter on a card chooses at once', (await picker(p)) === null && (await stored(p)).hero.gender === 'girl', await stored(p));
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, reduce: true });
    chk('B12 reduced motion: the choosing screen shows and works the same', (await picker(p)).length === 2);
    await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(400);
    chk('B13 reduced motion: chosen', (await stored(p)).hero.gender === 'boy');
    await p.context().close();
  }

  // ---- C. the boy's pictures are not all there: she is just the girl, no question asked ----
  {
    const p = await open({ sets: ['boy'], without: { boy: ['walk-3'] } });
    chk('C1 the boy is missing one frame: no choosing screen, nothing written', (await picker(p)) === null && (await writes(p)) === 0);
    chk('C2 she stays the old girl', (await heroSet(p))[0] === 'girl');
    await p.context().close();
  }
  {
    const p = await open({ sets: ['boy'], without: { boy: ['cheer', 'walk-1', 'walk-2', 'walk-3', 'walk-4'] } });
    chk('C3 only a stand picture of the boy: not offered', (await picker(p)) === null);
    await p.context().close();
  }

  // ---- D. the wardrobe: buy, wear, take off, coins and outfit in one write ----
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 20) } });
    chk('D1 a chosen girl is not asked again', (await picker(p)) === null);
    await goHome(p);
    chk('D2 my home has a wardrobe button', await wardrobeBtn(p));
    await openWardrobe(p);
    chk('D3 the girl\'s wardrobe: explorer, princess-a, princess-b only', (await items(p)).join() === 'explorer,princess-a,princess-b', await items(p));
    chk('D4 prices shown: free, 8, 12; the explorer is worn', await p.evaluate(() => [...document.querySelectorAll('#wardrobe .outfitbtn')].map((x) => x.getAttribute('aria-label')).join('|')) === '探險家，穿著（再點換回探險家）|公主服 A，8 枚金幣|公主服 B，12 枚金幣');
    chk('D5 every outfit button is at least 48 px and shows its picture', await p.evaluate(() => [...document.querySelectorAll('#wardrobe .outfitbtn')].every((x) => { const r = x.getBoundingClientRect(), i = x.querySelector('img'); return r.width >= 48 && r.height >= 48 && i && i.complete && i.naturalWidth > 0; })));
    await shot(p, 'wardrobe-375');
    const w0 = await writes(p);
    await tapItem(p, 'princess-a');
    const s = await stored(p);
    chk('D6 buying princess-a: 8 coins paid, bought and worn, in ONE write', s.coins === 12 && s.hero.outfits.join() === 'princess-a' && s.hero.worn === 'princess-a' && (await writes(p)) - w0 === 1, { s, w: (await writes(p)) - w0 });
    chk('D7 the hero wears it at once', (await heroSet(p))[0] === 'princess-a' && (await heroSet(p))[1].includes('/princess-a/'), await heroSet(p));
    chk('D8 the preview and the balance follow, a message says it is bought', await p.evaluate(() => document.querySelector('.wpic').getAttribute('src').includes('princess-a') && document.getElementById('balance').textContent.includes('金幣 12')) && (await msg(p)) === '買好了，已經換上！', { m: await msg(p) });
    await tapItem(p, 'princess-a');
    const s2 = await stored(p);
    chk('D9 tapping the worn outfit takes it off for free (still owned)', s2.hero.worn === null && s2.hero.outfits.join() === 'princess-a' && s2.coins === 12 && (await heroSet(p))[0] === 'girl', s2);
    await p.waitForTimeout(400);
    await tapItem(p, 'princess-a');
    const s3 = await stored(p);
    chk('D10 tapping an owned outfit wears it again, no coins move', s3.hero.worn === 'princess-a' && s3.coins === 12, s3);
    await tapItem(p, 'princess-b');
    const s4 = await stored(p);
    chk('D11 12 coins buy princess-b exactly: 0 coins left, both owned, b worn', s4.coins === 0 && s4.hero.outfits.join() === 'princess-a,princess-b' && s4.hero.worn === 'princess-b', s4);
    await tapItem(p, 'explorer');
    chk('D12 the plain explorer can always be put back on', (await stored(p)).hero.worn === null && (await heroSet(p))[0] === 'girl');
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 5) } });
    await goHome(p); await openWardrobe(p);
    const w0 = await writes(p);
    await tapItem(p, 'princess-a');
    chk('D13 not enough coins: nothing bought, nothing written, the message says how many are missing', (await writes(p)) === w0 && (await p.evaluate(() => state.coins)) === 5 && (await p.evaluate(() => state.hero.outfits.length)) === 0 && (await msg(p)) === '金幣還不夠，還差 3 枚。', { m: await msg(p) });
    chk('D14 the button of an outfit she cannot afford is marked short, not disabled', await p.evaluate(() => { const x = document.querySelector('[data-outfit="princess-a"]'); return x.classList.contains('short') && !x.disabled; }));
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'boy' }, 30) } });
    await goHome(p); await openWardrobe(p);
    chk('D15 the boy\'s wardrobe: explorer, prince-a, prince-b (no princess outfits)', (await items(p)).join() === 'explorer,prince-a,prince-b', await items(p));
    await tapItem(p, 'prince-b');
    const s = await stored(p);
    chk('D16 the boy buys prince-b: 12 coins, worn, drawn', s.coins === 18 && s.hero.worn === 'prince-b' && (await heroSet(p))[0] === 'prince-b', { s, h: await heroSet(p) });
    chk('D17 the other character\'s outfit cannot be worn even by asking the page', await p.evaluate(() => { const before = JSON.stringify(state.hero); const r = LE.outfit.tap(state, 'princess-a', outfitAvail); return !r.ok && r.reason === 'wrong-gender' && JSON.stringify(state.hero) === before; }));
    await p.context().close();
  }
  {
    // an outfit with a missing frame is neither shown nor sold
    const p = await open({ sets: ALL, without: { 'princess-b': ['walk-3'] }, seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 30) } });
    await goHome(p); await openWardrobe(p);
    chk('D18 princess-b has only five frames: not in the wardrobe, princess-a is', (await items(p)).join() === 'explorer,princess-a', await items(p));
    await p.context().close();
  }
  {
    // nothing complete to sell: no wardrobe button at all
    const p = await open({ sets: ['princess-a'], without: { 'princess-a': ['cheer'] }, seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 30) } });
    await goHome(p);
    chk('D19 the only outfit is incomplete: no wardrobe button', !(await wardrobeBtn(p)));
    await p.context().close();
  }

  // ---- E. what is saved is respected: worn outfit at start, not-owned / wrong-gender / unknown ids ----
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }, 3) } });
    chk('E1 she starts the game wearing what she wore', (await heroSet(p))[0] === 'princess-a', await heroSet(p));
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'girl', outfits: [], worn: 'princess-a' }, 3) } });
    chk('E2 worn but never bought: she is the plain explorer, the save is not touched', (await heroSet(p))[0] === 'girl' && (await writes(p)) === 0);
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'girl', outfits: ['prince-a', 'a-newer-outfit'], worn: 'a-newer-outfit' }, 3) } });
    chk('E3 an id this version does not know, or the other character\'s outfit: plain explorer, no crash, nothing rewritten', (await heroSet(p))[0] === 'girl' && (await writes(p)) === 0);
    await goHome(p); await openWardrobe(p);
    chk('E4 the wardrobe does not show ids it does not know', (await items(p)).join() === 'explorer,princess-a,princess-b');
    await p.context().close();
  }

  // ---- F. an old save becomes v7 only when something is really saved ----
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v4': real4() } });
    chk('F1 a real v4 save: the choosing screen shows (nobody was chosen yet), nothing is written yet', (await picker(p)) !== null && (await writes(p)) === 0 && (await stored(p)) === null);
    chk('F2 the migrated coins are on the page', await p.evaluate(() => document.getElementById('balance').textContent.includes('金幣 12')));
    await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(500);
    const s = await stored(p);
    chk('F3 choosing writes v9 with everything from v4 (coins, furniture, placements) and the hero', s && s.schemaVersion === 9 && s.coins === 12 && s.furniture.join() === 'rug.rainbow' && s.placements.rug === 'rug.rainbow' && s.hero.gender === 'girl' && s.migration && s.migration.v4Fingerprint, s);
    chk('F4 the v4 key is untouched (never written)', await p.evaluate((raw) => localStorage.getItem('explorer-v4') === raw && window.__writes.filter((k) => k === 'explorer-v4').length === 0, real4()));
    await p.context().close();
  }

  // ---- G. storage that cannot be used ----
  {
    const p = await open({ sets: ALL, seed: { 'explorer-v8': '{bad' } });
    chk('G1 a damaged save (read only): no choosing screen is forced on a child who cannot be saved', (await picker(p)) === null);
    await goHome(p); await openWardrobe(p);
    await tapItem(p, 'princess-a');
    chk('G2 the wardrobe says it cannot save, buys nothing, writes nothing', (await msg(p)) === '目前存檔無法使用，暫時不能買或換衣服。' && (await p.evaluate(() => localStorage.getItem('explorer-v8'))) === '{bad' && (await stored(p)) === null && (await writes(p)) === 0, { m: await msg(p) });
    await p.context().close();
  }

  // ---- H. a picture fails while she wears it ----
  {
    const p = await open({ sets: ALL, expectErrors: true, block: '**/hero/princess-a/walk-2.png', seed: { 'explorer-v8': saveHero({ gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }, 3) } });
    chk('H1 one frame of the worn outfit cannot load: she is the plain explorer, the page works', (await heroSet(p))[0] === 'girl', await heroSet(p));
    chk('H2 the save still says she owns and wears it (a network problem is not a loss)', (await stored(p)) === null || (await stored(p)).hero.worn === 'princess-a', await stored(p));
    await goHome(p);
    chk('H3 and it is not offered while its pictures are broken', !(await wardrobeBtn(p)) || (await (async () => { await openWardrobe(p); return (await items(p)).indexOf('princess-a') === -1; })()));
    await p.context().close();
  }
  {
    // the walk with an outfit: every frame of the set, never a frame of another set
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'boy', outfits: ['prince-a'], worn: 'prince-a' }, 3) } });
    await p.evaluate(() => { window.__seen = []; const i = document.querySelector('#hero img'); new MutationObserver(() => window.__seen.push([i.dataset.set, i.dataset.frame, i.getAttribute('src')])).observe(i, { attributes: true, attributeFilter: ['src'] }); });
    await p.evaluate(() => document.querySelector('[data-place=math]').click());
    await p.waitForTimeout(1500);
    const seen = await p.evaluate(() => window.__seen);
    chk('H4 walking in prince-a: only prince-a pictures, walk frames and a cheer appear', seen.length > 4 && seen.every((x) => x[0] === 'prince-a' && x[2].includes('/prince-a/')) && seen.some((x) => x[1] === 'walk-1') && seen.some((x) => x[1] === 'cheer'), seen.slice(0, 8));
    await p.context().close();
  }

  {
    // the standing picture of an outfit cannot load (the one shown in the wardrobe and the choosing screen): that set is dropped everywhere
    const p = await open({ sets: ALL, expectErrors: true, block: '**/hero/princess-b/stand.png', seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 30) } });
    await goHome(p);
    await p.waitForTimeout(300);
    let there = await wardrobeBtn(p);
    if (there) { await openWardrobe(p); await p.waitForTimeout(500); }
    chk('H5 an outfit whose standing picture cannot load is not offered any more, the others still are', there && (await items(p)).join() === 'explorer,princess-a', there ? await items(p) : 'no wardrobe');
    chk('H6 and the hero is still drawn', (await heroSet(p))[0] === 'girl');
    await p.context().close();
  }
  {
    // the boy's standing picture cannot load on the choosing screen: the choice is taken away instead of showing a hole
    const p = await open({ sets: ALL, expectErrors: true, block: '**/hero/boy/stand.png' });
    await p.waitForTimeout(500);
    chk('H7 the boy\'s picture fails on the choosing screen: no choice is left, the screen closes, nothing is saved', (await picker(p)) === null && (await stored(p)).hero.gender === null, { pk: await picker(p) });
    await p.context().close();
  }

  {
    // she changes only when every picture of the new set is there: while the last one is still coming she keeps her old look
    const p = await open({ sets: ALL, delay: '**/hero/princess-a/walk-4.png', seed: { 'explorer-v8': saveHero({ gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }, 3) } });
    const early = (await heroSet(p))[0];
    await p.waitForTimeout(1600);
    const late = (await heroSet(p))[0];
    chk('H8 one picture of the outfit is slow: she keeps her old look until all six are loaded, then changes', early === 'girl' && late === 'princess-a', { early, late });
    await p.context().close();
  }
  {
    // a picture of the worn outfit fails AFTER she put it on: she goes back to the plain explorer (not the old drawing) and the outfit is not offered
    const p = await open({ sets: ALL, seed: { 'explorer-v8': saveHero({ gender: 'girl', outfits: ['princess-a'], worn: 'princess-a' }, 3) } });
    const before = (await heroSet(p))[0];
    await p.evaluate(() => document.querySelector('#hero img').dispatchEvent(new Event('error')));
    await p.waitForTimeout(300);
    const after = await p.evaluate(() => { const i = document.querySelector('#hero img'); return [i.dataset.set, i.classList.contains('hero-img'), document.getElementById('hero').classList.contains('hero-old'), LE.hero.available('princess-a'), LE.hero.currentSet()]; });
    chk('H9 a worn picture fails later: back to the plain explorer pictures (not the old drawing), the outfit is marked failed', before === 'princess-a' && after.join() === 'girl,true,false,false,girl', { before, after });
    await goHome(p);
    chk('H10 and the home screen still works, the wardrobe offers the other outfit only', (await wardrobeBtn(p)) && (await (async () => { await openWardrobe(p); return (await items(p)).join(); })()) === 'explorer,princess-b');
    await p.context().close();
  }

  // ---- R. the real pictures (the boy and the four outfits made by the artist) ----
  {
    const p = await open();
    chk('R1 the real manifest has the boy and all four outfits, six frames each', await p.evaluate(() => ['boy', 'prince-a', 'prince-b', 'princess-a', 'princess-b'].every((s) => LE.hero.available(s))));
    chk('R2 a new player sees the choosing screen with the real girl and boy pictures loaded', (await picker(p)).join() === 'girl,boy' && await p.evaluate(() => [...document.querySelectorAll('.rolecard img')].every((i) => i.complete && i.naturalWidth > 0 && /assets\/art\/hero\//.test(i.getAttribute('src')))));
    await shot(p, 'real-pick-375');
    await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(500);
    chk('R3 the boy is chosen and drawn with his real pictures', (await heroSet(p)).join() === 'boy,assets/art/hero/boy/hero.boy.stand.webp', await heroSet(p));
    await p.evaluate(() => { window.__seen = []; const i = document.querySelector('#hero img'); new MutationObserver(() => window.__seen.push([i.dataset.set, i.dataset.frame, i.getAttribute('src')])).observe(i, { attributes: true, attributeFilter: ['src'] }); });
    await p.evaluate(() => document.querySelector('[data-place=math]').click());
    await p.waitForTimeout(1500);
    const seen = await p.evaluate(() => window.__seen);
    chk('R4 the boy walks with his four walk frames and cheers on arrival, and only his pictures appear', seen.every((x) => x[0] === 'boy' && x[2].includes('/boy/hero.boy.')) && ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'cheer'].every((f) => seen.some((x) => x[1] === f)), seen.slice(0, 6));
    await p.context().close();
  }
  {
    // feet: in every one of the 36 real frames the lowest solid row of the drawing is the bottom row of its 256 px canvas, so the feet are
    // on one line inside a set and across all sets (the hero image is one height for every set)
    const p = await open();
    const rows = await p.evaluate(async () => {
      const out = [];
      const ids = Object.keys(LE.art.files).filter((id) => /^hero\./.test(id) && !/^hero\.head\./.test(id));   // the round heads of the scenes are not frames
      for (const id of ids) {
        const f = LE.art.files[id];
        const im = new Image(); im.src = f.file; await im.decode();
        const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let bottom = -1, top = -1;
        for (let y = 0; y < c.height && top < 0; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { top = y; break; }
        for (let y = c.height - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { bottom = y; break; }
        out.push([id, c.width, c.height, top, bottom, f.file]);
      }
      return out;
    });
    chk('R5 36 real hero frames are in the manifest', rows.length === 36, rows.length);
    chk('R6 every real frame is 256 px high and its lowest drawn row is the last row of the canvas (feet on one line, in a set and between sets)', rows.every((r) => r[2] === 256 && r[4] >= 254), rows.filter((r) => !(r[2] === 256 && r[4] >= 254)));
    const bySet = {};
    rows.forEach((r) => { const k = r[0].replace(/^hero\.(?:([a-z]+(?:-[a-z])?)\.)?.*$/, (m, s) => s || 'girl'); (bySet[k] = bySet[k] || []).push(r); });
    chk('R7 six sets of six frames, one canvas size inside each set', Object.keys(bySet).length === 6 && Object.values(bySet).every((l) => l.length === 6 && l.every((r) => r[1] === l[0][1] && r[2] === l[0][2])), Object.keys(bySet).map((k) => [k, bySet[k].length]));
    chk('R8 nothing is drawn above the canvas top by more than the head: the highest frame of each set touches the top rows (top <= 3)', Object.values(bySet).every((l) => Math.min(...l.map((r) => r[3])) <= 3), Object.values(bySet).map((l) => Math.min(...l.map((r) => r[3]))));
    if (OUT) {
      // a sheet of all 36 frames on one ground line, for the eyes
      await p.setViewportSize({ width: 1220, height: 1760 });
      await p.evaluate((list) => {
        document.body.innerHTML = '<div id="s" style="display:grid;grid-template-columns:repeat(6,1fr);width:1200px;background:#f4ecd0;font:12px sans-serif"></div>';
        const g = document.getElementById('s');
        list.sort((x, y) => x[0].localeCompare(y[0])).forEach((r) => { const d = document.createElement('div'); d.style.cssText = 'height:280px;border-bottom:3px solid #c33;display:flex;align-items:flex-end;justify-content:center;position:relative'; const i = document.createElement('img'); i.src = r[5]; i.style.cssText = 'height:256px;display:block'; d.append(i); const t = document.createElement('span'); t.textContent = r[0]; t.style.cssText = 'position:absolute;left:2px;top:0'; d.append(t); g.append(d); });
      }, rows);
      await p.waitForTimeout(800);
      await shot(p, 'hero-sets-sheet');
    }
    await p.context().close();
  }
  {
    // the wardrobe and every outfit worn, with the real pictures
    const p = await open({ seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 40) } });
    await goHome(p); await openWardrobe(p);
    chk('R9 real wardrobe: explorer + two princess outfits, all pictures loaded', (await items(p)).join() === 'explorer,princess-a,princess-b' && await p.evaluate(() => [...document.querySelectorAll('#wardrobe img')].every((i) => i.complete && i.naturalWidth > 0)));
    await shot(p, 'real-wardrobe-girl-375');
    await tapItem(p, 'princess-a'); await shot(p, 'real-wardrobe-princess-a-375');
    await tapItem(p, 'princess-b');
    chk('R10 buying with the real pictures: 20 coins paid, both owned, b worn and drawn', (await stored(p)).coins === 20 && (await stored(p)).hero.worn === 'princess-b' && (await heroSet(p))[1].includes('/princess-b/hero.princess-b.'), await stored(p));
    await shot(p, 'real-wardrobe-princess-b-375');
    await p.context().close();
  }
  {
    const p = await open({ seed: { 'explorer-v8': saveHero({ gender: 'boy' }, 40) } });
    await goHome(p); await openWardrobe(p);
    chk('R11 real boy wardrobe: explorer + two prince outfits, pictures loaded', (await items(p)).join() === 'explorer,prince-a,prince-b' && await p.evaluate(() => [...document.querySelectorAll('#wardrobe img')].every((i) => i.complete && i.naturalWidth > 0)));
    await shot(p, 'real-wardrobe-boy-375');
    await tapItem(p, 'prince-a'); await shot(p, 'real-wardrobe-prince-a-375');
    await tapItem(p, 'prince-b'); await shot(p, 'real-wardrobe-prince-b-375');
    chk('R12 the boy buys both: 20 coins paid, b worn', (await stored(p)).coins === 20 && (await stored(p)).hero.worn === 'prince-b', await stored(p));
    await p.context().close();
  }
  for (const w of [320, 375, 768, 1280]) {
    const p = await open({ w, h: w >= 768 ? 900 : 667 });
    chk('R' + w + 'a real choosing screen fits: no sideways scroll, cards inside the screen', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('.rolecard')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight; })));
    await shot(p, 'real-pick-' + w);
    await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(400);
    await p.evaluate(() => { state = Object.assign({}, state, { coins: 40 }); save(); });
    await goHome(p); await openWardrobe(p);
    await tapItem(p, 'princess-a');
    chk('R' + w + 'b real wardrobe fits: no sideways scroll, buttons inside', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('#wardrobe .outfitbtn')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; })));
    await shot(p, 'real-wardrobe-' + w);
    await p.context().close();
  }
  {
    // her pictures (the first set) fail while the choosing screen is open: the screen closes by itself instead of trapping the child
    const p = await open({ expectErrors: true, block: '**/hero/hero.walk-2.webp' });
    await p.waitForTimeout(600);
    chk('R13 the girl\'s own set breaks while the choosing screen is open: the screen goes away (nobody is trapped), the old drawing is used', (await picker(p)) === null && await p.evaluate(() => document.getElementById('hero').classList.contains('hero-old') && !document.querySelector('main').inert), { pk: await picker(p) });
    await p.context().close();
  }

  {
    // a set becomes unusable without the page being told (the hero module knows, the screen does not yet): choosing it is refused and the screen redraws
    const p = await open();
    await p.evaluate(() => LE.hero.markFailed('boy'));
    await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(400);
    chk('R14 choosing a set that has just become unusable is refused: nothing saved, the screen is not left open with a dead card', (await stored(p)).hero.gender === null && (await picker(p)) === null, { pk: await picker(p), s: await stored(p) });
    await p.context().close();
  }

  {
    // what a child who cannot read hears: the first tap on a card says who it is AND that one more tap chooses; the wardrobe says what to do, not its own name
    const p = await open({ speech: true });
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(200);
    chk('V1 first tap on a card says its name, then "tap once more, that is the one"', JSON.stringify(await p.evaluate(() => window.__said)) === JSON.stringify(await p.evaluate(() => [LE.voiceLines.textOf('outfit.girl'), '再點一下，就是這一位。'])), await p.evaluate(() => window.__said));
    await p.waitForTimeout(300); await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(400);
    await goHome(p);
    await p.evaluate(() => { window.__said.length = 0; });
    await openWardrobe(p);
    const wsaid = await p.evaluate(() => window.__said);
    chk('V2 the wardrobe says what to do (wear an outfit, and where the swap button is), not its own name', wsaid.length >= 1 && wsaid[wsaid.length - 1] === '點一件衣服，穿上它。想換成另一位探險家，就按藍色框、有小人的那顆。' && !wsaid.includes('衣櫃'), wsaid);
    await p.context().close();
  }

  {
    // the reminder while the choosing screen is open is about choosing (not about the map behind it)
    const p = await open({ speech: true });
    await p.evaluate(() => { LE.coach.setIdleMs(400); LE.coach.touch(); });   // (touch: the wait that was started with the old value starts again with the new one)
    await p.evaluate(() => { window.__said.length = 0; });
    await p.waitForTimeout(650);
    chk('V3 after a quiet time the choosing screen says its own title again, not the map sentence', JSON.stringify(await p.evaluate(() => window.__said)) === JSON.stringify(await p.evaluate(() => [LE.voiceLines.textOf('outfit.pick.title')])), await p.evaluate(() => window.__said));
    await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=girl]'); await p.waitForTimeout(500);
    await p.evaluate(() => { window.__said.length = 0; });
    await p.waitForTimeout(650);
    chk('V4 once chosen, the map behind is a calm screen again: no reminder (the choosing screen\'s own reminder is gone, the map sentence is not said again either)', (await p.evaluate(() => window.__said)).length === 0, await p.evaluate(() => window.__said));
    await p.context().close();
  }

  // ---- I. sizes ----
  for (const w of [320, 375, 768, 1280]) {
    const p = await open({ w, h: w >= 768 ? 900 : 667, sets: ALL });
    chk('I' + w + 'a choosing screen fits: no sideways scroll, both cards fully inside', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('.rolecard')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth && r.top >= 0 && r.bottom <= window.innerHeight; })));
    await shot(p, 'pick-' + w);
    await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(300); await p.click('.rolecard[data-role=boy]'); await p.waitForTimeout(400);
    await goHome(p); await openWardrobe(p);
    chk('I' + w + 'b wardrobe fits: no sideways scroll, buttons inside the page', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && [...document.querySelectorAll('#wardrobe .outfitbtn')].every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth; })));
    await shot(p, 'wardrobe-' + w);
    await p.context().close();
  }

  chk('no page error and no console error', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('\nPASS ' + pass + '  FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
