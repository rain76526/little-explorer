// Browser check: the wardrobe's "change explorer" button (who she is can be changed after the first choice; the voice names every
// button by what it looks like; two taps to confirm; the save keeps what was bought) and the picture that flies to her when an outfit
// is bought (real picture, none with reduced motion, nothing left on the page). Same made-up pictures as check-outfit (tests/fixtures/hero).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-wardrobe-polish.js <port>   (static server on the repo folder running)
require('../helpers/answer-pick.js');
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
const T = { hint: '點一件衣服，穿上它。想換成另一位探險家，就按藍色框、有小人的那顆。', title: '想換成哪一位探險家？', nowGirl: '你現在是女孩探險家。', nowBoy: '你現在是男孩探險家。', cancel: '不想換，就按藍色、往左的箭頭。', stay: '好，不換了。', done: '換好了！', girl: '女孩探險家', boy: '男孩探險家', again: '再點一下，就是這一位。', current: '你現在就是這一位。' };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(opts) {
    opts = opts || {};
    const ctx = await b.newContext({ viewport: { width: opts.w || 375, height: opts.h || 667 }, reducedMotion: opts.reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; });   // the opening story is not what this script is about
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript((seed) => {
      window.__writes = []; window.__said = []; window.__fl = [];
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { window.__writes.push(k); return set.call(this, k, v); };
      if (!sessionStorage.getItem('__seeded')) { sessionStorage.setItem('__seeded', '1'); Object.keys(seed || {}).forEach((k) => localStorage.setItem(k, seed[k])); window.__writes.length = 0; }
      Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      // every picture that is set flying: what it is made of and where its picture comes from (kept even after it is removed)
      new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('flier')) window.__fl.push({ cls: n.className, img: n.tagName === 'IMG' ? n.getAttribute('src') : ((n.querySelector('img.art') || {}).src || null), svg: !!n.querySelector('svg'), text: n.textContent.trim() }); }))).observe(document, { childList: true, subtree: true });
    }, opts.seed || {});
    const sets = opts.sets || [];
    await p.route('**/assets/art/manifest.js', async (route) => {
      const res = await route.fetch();
      let body = await res.text();
      body = body.replace(/^\s*"hero\.[a-z-]+\.[a-z0-9-]+": .*$/gm, '');
      const add = [];
      sets.forEach((s) => FRAMES.forEach((f) => add.push('f["hero.' + s + '.' + f + '"]={file:"tests/fixtures/hero/' + s + '/' + f + '.png",w:' + WIDTH[s] + ',h:300};')));
      body += '\n;(function(){var f=window.LE.art.files;' + add.join('') + '})();';
      await route.fulfill({ response: res, body, headers: Object.assign({}, res.headers(), { 'content-length': String(Buffer.byteLength(body)) }) });
    });
    await p.goto(base, { waitUntil: 'load' });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.__base = window.__writes.length; window.__said.length = 0; });
    return p;
  }
  const stored = (p) => p.evaluate((k) => localStorage.getItem(k), KEY).then((t) => { try { return JSON.parse(t); } catch (e) { return t; } });
  const writes = (p) => p.evaluate((k) => window.__writes.slice(window.__base).filter((x) => x === k).length, KEY);
  const said = (p) => p.evaluate(() => window.__said.slice());
  const clearSaid = (p) => p.evaluate(() => { window.__said.length = 0; });
  const goHome = async (p) => { await p.evaluate(() => document.querySelector('[data-place=home]').click()); await p.waitForTimeout(300); };
  const openWardrobe = async (p) => { await p.evaluate(() => document.querySelector('[data-wardrobe-open]').click()); await p.waitForTimeout(300); };
  const items = (p) => p.evaluate(() => [...document.querySelectorAll('#wardrobe .outfitbtn')].map((x) => x.dataset.outfit + (x.classList.contains('owned') ? '*' : '')));
  const swapBtn = (p) => p.evaluate(() => { const s = document.querySelector('#choices .ib-swap'); if (!s) return null; const r = s.getBoundingClientRect(), i = s.querySelector('img'); return { w: r.width, h: r.height, set: i && i.dataset.set, ih: i ? i.getBoundingClientRect().height : 0, word: s.textContent.trim() }; });
  const picker = (p) => p.evaluate(() => { const o = document.getElementById('rolepick'); return o ? { title: o.querySelector('h2').textContent, cards: [...o.querySelectorAll('.rolecard')].map((c) => c.dataset.role + (c.classList.contains('current') ? '!' : '') + (c.classList.contains('picked') ? '^' : '')), cancel: (() => { const c = o.querySelector('.ib-back'); if (!c) return null; const r = c.getBoundingClientRect(); return { w: r.width, h: r.height, word: c.textContent.trim(), pic: !!c.querySelector('svg,img') }; })() } : null; });
  const clickCard = async (p, role) => { await p.click('#rolepick .rolecard[data-role="' + role + '"]'); await p.waitForTimeout(350); };
  const shot = async (p, name) => { if (OUT) await p.screenshot({ path: OUT + '/' + name + '.png', fullPage: true }); };
  const girlSeed = (coins, extra) => ({ 'explorer-v8': saveHero(Object.assign({ gender: 'girl' }, extra || {}), coins) });

  // ---- W. the swap button and the choosing screen from the wardrobe ----
  {
    const p = await open({ sets: ALL, seed: girlSeed(20) });
    await goHome(p); await clearSaid(p); await openWardrobe(p);
    const s = await swapBtn(p);
    chk('W1 the girl\'s wardrobe has a swap button with the BOY\'s face and the words 換角色, at least 72 x 88', s && s.set === 'boy' && s.word === '換角色' && s.w >= 72 && s.h >= 88 && s.ih >= 44, s);
    chk('W2 entering the wardrobe says what to do and where the swap button is (blue box, little person)', JSON.stringify(await said(p)) === JSON.stringify([T.hint]), await said(p));
    await shot(p, 'swap-wardrobe-375');
    await clearSaid(p);
    await p.click('#choices .ib-swap'); await p.waitForTimeout(300);
    const k = await picker(p);
    chk('W3 the choosing screen opens: the swap question, both characters, the girl marked as the one she is now', k && k.title === T.title && k.cards.join() === 'girl!,boy', k);
    chk('W4 it has a "不換了" button with a picture, at least 72 x 88', k && k.cancel && k.cancel.word === '不換了' && k.cancel.pic && k.cancel.w >= 72 && k.cancel.h >= 88, k && k.cancel);
    chk('W5 it says the question, who she is now, and how to go back (arrow, blue, pointing left)', JSON.stringify(await said(p)) === JSON.stringify([T.title, T.nowGirl, T.cancel]), await said(p));
    await shot(p, 'swap-picker-375');
    const w0 = await writes(p);
    await clearSaid(p); await clickCard(p, 'boy');
    chk('W6 first tap on the boy says his name and "tap again", nothing is changed or saved', JSON.stringify(await said(p)) === JSON.stringify([T.boy, T.again]) && (await stored(p)).hero.gender === 'girl' && (await writes(p)) === w0, { said: await said(p) });
    await clearSaid(p); await clickCard(p, 'girl');
    chk('W7 first tap on the one she already is says her name and "you are this one now"', JSON.stringify(await said(p)) === JSON.stringify([T.girl, T.current]), await said(p));
    await clearSaid(p); await clickCard(p, 'girl');
    chk('W8 second tap on her own card just goes back: nothing saved, "好，不換了"', (await picker(p)) === null && (await writes(p)) === w0 && JSON.stringify(await said(p)) === JSON.stringify([T.stay]) && (await stored(p)).hero.gender === 'girl', await said(p));
    await p.click('#choices .ib-swap'); await p.waitForTimeout(300); await clearSaid(p);
    await p.click('#rolepick .ib-back'); await p.waitForTimeout(300);
    chk('W9 the "不換了" button closes the screen, says so, saves nothing, the wardrobe is still there', (await picker(p)) === null && JSON.stringify(await said(p)) === JSON.stringify([T.stay]) && (await writes(p)) === w0 && (await items(p)).join() === 'explorer*,princess-a,princess-b', { said: await said(p), items: await items(p) });
    await p.click('#choices .ib-swap'); await p.waitForTimeout(300);
    await clickCard(p, 'boy'); await clearSaid(p);
    await clickCard(p, 'boy');
    const s1 = await stored(p);
    chk('W10 second tap on the boy changes it: boy, coins and outfits as before, in ONE write', s1.hero.gender === 'boy' && s1.hero.worn === null && s1.coins === 20 && (await writes(p)) - w0 === 1, { s1, w: (await writes(p)) - w0 });
    chk('W11 back in the wardrobe with the boy\'s clothes; the swap button shows the GIRL\'s face; "換好了！"', (await picker(p)) === null && (await items(p)).join() === 'explorer*,prince-a,prince-b' && (await swapBtn(p)).set === 'girl' && JSON.stringify(await said(p)) === JSON.stringify([T.done]), { items: await items(p), said: await said(p) });
    chk('W12 the preview and the hero are the boy', await p.evaluate(() => document.querySelector('.wpic').dataset.set === 'boy' && document.querySelector('#hero img').dataset.set === 'boy'));
    await shot(p, 'swap-boy-375');
    await p.reload(); await p.waitForTimeout(600);
    chk('W13 after a reload he is still the boy', (await stored(p)).hero.gender === 'boy' && await p.evaluate(() => document.querySelector('#hero img').dataset.set === 'boy'));
    await p.context().close();
  }
  // bought outfits survive a swap and come back
  {
    const p = await open({ sets: ALL, seed: girlSeed(30, { outfits: ['princess-a'], worn: 'princess-a' }) });
    await goHome(p); await openWardrobe(p);
    await p.click('#choices .ib-swap'); await p.waitForTimeout(300); await clickCard(p, 'boy'); await clickCard(p, 'boy');
    const s1 = await stored(p);
    chk('W14 swapping while wearing princess-a: it is taken off, still bought, coins untouched', s1.hero.gender === 'boy' && s1.hero.worn === null && s1.hero.outfits.join() === 'princess-a' && s1.coins === 30, s1);
    chk('W15 the boy\'s wardrobe shows nothing of the princess', (await items(p)).join() === 'explorer*,prince-a,prince-b', await items(p));
    await p.click('#choices .ib-swap'); await p.waitForTimeout(300); await clickCard(p, 'girl'); await clickCard(p, 'girl');
    chk('W16 swapping back: princess-a is still hers (owned, wearing it costs nothing)', (await items(p)).join() === 'explorer*,princess-a*,princess-b', await items(p));
    await p.context().close();
  }
  // a double tap on the swap button opens one screen; a save that cannot be written does not swap
  {
    const p = await open({ sets: ALL, seed: girlSeed(0) });
    await goHome(p); await openWardrobe(p);
    await p.evaluate(() => { const s = document.querySelector('#choices .ib-swap'); s.click(); s.click(); });
    await p.waitForTimeout(300);
    chk('W17 a double tap on the swap button opens ONE choosing screen', await p.evaluate(() => document.querySelectorAll('#rolepick').length) === 1);
    await p.click('#rolepick .ib-back'); await p.waitForTimeout(200);
    await p.evaluate(() => { store.canSettle = () => false; });
    await p.click('#choices .ib-swap'); await p.waitForTimeout(300);
    chk('W18 a save that cannot be written: the screen does not open, the message says why', (await picker(p)) === null && (await p.evaluate(() => document.getElementById('feedback').textContent)).includes('存檔無法使用'));
    await p.context().close();
  }
  // only one character has pictures: no swap button
  {
    const p = await open({ sets: ['princess-a'], seed: girlSeed(0) });
    await goHome(p); await openWardrobe(p);
    chk('W19 the boy has no pictures: no swap button, the wardrobe still works', (await swapBtn(p)) === null && (await items(p)).includes('princess-a'), await items(p));
    await p.context().close();
  }
  // the picture of the other face is lost while the wardrobe is open: the swap button goes away, nothing breaks
  {
    const p = await open({ sets: ALL, seed: girlSeed(0) });
    await goHome(p); await openWardrobe(p);
    await p.evaluate(() => { LE.hero.markFailed('boy'); outfitRefresh(); });
    await p.waitForTimeout(200);
    chk('W20 the boy\'s pictures fail while the wardrobe is open: the swap button is gone', (await swapBtn(p)) === null && (await items(p)).length === 3, await items(p));
    await p.context().close();
  }

  // ---- F. the flying picture ----
  {
    const p = await open({ sets: ALL, seed: girlSeed(20) });
    await goHome(p); await openWardrobe(p);
    await p.evaluate(() => { window.__fl.length = 0; });
    await p.evaluate(() => document.querySelector('#wardrobe [data-outfit="princess-a"]').click());
    await p.waitForTimeout(120);
    const fl = await p.evaluate(() => ({ live: [...document.querySelectorAll('.flier')].map((n) => [n.tagName, n.getAttribute('src'), n.getBoundingClientRect().width > 0]), seen: window.__fl.slice() }));
    chk('F1 buying an outfit sends a real picture of it flying (an image of princess-a, not an emoji)', fl.live.length === 1 && fl.live[0][0] === 'IMG' && fl.live[0][1].includes('princess-a') && fl.live[0][2] && fl.seen.every((x) => !x.text), fl);
    await p.waitForTimeout(900);
    chk('F2 it is removed when it has landed, and the explorer wears the outfit', (await p.evaluate(() => document.querySelectorAll('.flier').length)) === 0 && await p.evaluate(() => document.querySelector('.wpic').dataset.set === 'princess-a'));
    await p.evaluate(() => { window.__fl.length = 0; });
    await p.waitForTimeout(450);
    await p.evaluate(() => document.querySelector('#wardrobe [data-outfit="explorer"]').click()); await p.waitForTimeout(450);
    await p.evaluate(() => document.querySelector('#wardrobe [data-outfit="princess-a"]').click()); await p.waitForTimeout(120);
    chk('F3 wearing an outfit she already has does not fly (only buying does)', (await p.evaluate(() => window.__fl.length)) === 0);
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, seed: girlSeed(20), reduce: true });
    await goHome(p); await openWardrobe(p);
    await p.evaluate(() => document.querySelector('#wardrobe [data-outfit="princess-a"]').click());
    await p.waitForTimeout(700);
    chk('F4 reduced motion: nothing flies at all, the outfit is simply worn', (await p.evaluate(() => window.__fl.length)) === 0 && (await stored(p)).hero.worn === 'princess-a');
    await p.context().close();
  }
  {
    const p = await open({ sets: ALL, seed: girlSeed(20) });
    await goHome(p); await openWardrobe(p);
    await p.evaluate(() => { Element.prototype.animate = () => { throw new Error('no animation here'); }; });
    await p.evaluate(() => document.querySelector('#wardrobe [data-outfit="princess-a"]').click());
    await p.waitForTimeout(400);
    chk('F5 an animation that throws changes nothing: bought, worn, no copy left on the page', (await stored(p)).hero.worn === 'princess-a' && (await p.evaluate(() => document.querySelectorAll('.flier').length)) === 0);
    await p.context().close();
  }
  {   // furniture: the flying piece is its real picture
    const p = await open({ seed: { 'explorer-v8': saveHero({ gender: 'girl' }, 30) } });
    await goHome(p);
    await p.evaluate(() => { window.__fl.length = 0; });
    await p.click('.style[data-furniture="chair.red"]'); await p.waitForTimeout(150);
    const fl = await p.evaluate(() => window.__fl.slice());
    chk('F6 buying furniture flies its real picture, not the emoji', fl.length === 1 && !!fl[0].img && /furn/.test(fl[0].img) && fl[0].text === '', fl);
    await p.waitForTimeout(900);
    chk('F7 and it is gone afterwards', (await p.evaluate(() => document.querySelectorAll('.flier').length)) === 0);
    await p.context().close();
  }

  chk('no page error and no console error', errs.length === 0, errs.slice(0, 5));
  await b.close();
  console.log('\nPASS ' + pass + '  FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
