'use strict';
// Browser check: the old four levels of chapter 6 (my home, home.make-together.L1-L4) have NO way in any more, and the words "第六章：我的家" are never shown,
// for each of the six kinds of save (A new child, B before chapter 6, C old chapter 6 half done, D old chapter 6 done with its gem and certificate,
// E furnished home before the update (v8, no purple gem), F furnished home after the update (v9, no purple gem)). The old records stay in the save.
// Entrances walked: the map (every place, tapped twice), the guide's footprints and sentences, 栗栗's next-place sentences, every area's list of levels, the certificate
// wall in my home, the story book, the cloud house, the parent page, the home place itself (opens the room, never a story at a door).
// A real browser with scrollbars (ignoreDefaultArgs --hide-scrollbars). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-sea-no-home-levels.js <port>
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const seed = require('../helpers/seed-all.js');
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const D = '2026-12-20T00:00:00.000Z', OLD = [1, 2, 3, 4].map((n) => 'home.make-together.L' + n);
const FURN = { furniture: ['rug.rainbow', 'table.wood', 'chair.red', 'lamp.sun', 'plant.sprout'], placements: { rug: 'rug.rainbow', table: 'table.wood', chair: 'chair.red', lamp: 'lamp.sun', plant: 'plant.sprout' } };
function without(v, re) { v.levels = Object.fromEntries(Object.entries(v.levels).filter(([k]) => !re.test(k))); v.certificates = v.certificates.filter((c) => !re.test(c.taskId)); return v; }
const before = () => JSON.parse(seed.before('ch06'));
const KINDS = {
  A: () => null,
  B: () => ({ raw: before(), key: 'explorer-v8' }),
  C: () => { const v = before(); OLD.slice(0, 2).forEach((id) => { v.levels[id] = { bestStars: 2, coinsEarned: 1 }; }); return { raw: v, key: 'explorer-v8' }; },
  D: () => { const v = without(JSON.parse(seed.SAVE), /^sea\./); OLD.forEach((id) => { v.levels[id] = { bestStars: 3, coinsEarned: 1 }; }); v.certificates.push({ taskId: 'home.make-together', date: D }); v.gems.creative = { date: D, source: 'chapter:home.make-together' }; v.story.chapters.ch06 = { ceremonyDone: null, mainlineCeremonyDone: D }; return { raw: v, key: 'explorer-v8' }; },
  E: () => { const v = before(); Object.assign(v, FURN); return { raw: v, key: 'explorer-v8' }; },
  F: () => { const v = before(); Object.assign(v, FURN, { schemaVersion: 9, song: null }); return { raw: v, key: 'explorer-v9' }; }
};
const FORBID = /第六章：我的家|home\.make-together/;

async function snap(p) {
  return p.evaluate(() => {
    const attrs = [...document.querySelectorAll('*')].flatMap((e) => ['id', 'data-level', 'data-task', 'data-cert', 'data-area', 'data-story', 'aria-label', 'title', 'alt'].map((a) => e.getAttribute(a)).filter(Boolean));
    return { text: document.body.innerText || '', attrs, levelsInDom: [...document.querySelectorAll('[data-level]')].map((e) => e.dataset.level), levelNow: (typeof lvl !== 'undefined' && lvl) ? lvl.levelId : null, scene: window.LE && LE.scene && LE.scene.active ? LE.scene.active() : null };
  });
}
function clean(tag, s, extra) {
  const bad = [s.text, ...s.attrs].filter((t) => FORBID.test(t)).map((t) => { const i = t.search(FORBID); return t.slice(Math.max(0, i - 40), i + 40); }).slice(0, 3);
  chk(tag + ' no "第六章：我的家" / old task id in the words, labels or ids on screen', bad.length === 0, bad);
  chk(tag + ' no old level on screen or being played', !s.levelsInDom.some((l) => /^home\.make-together/.test(l)) && !/^home\.make-together/.test(s.levelNow || ''), { dom: s.levelsInDom.filter((l) => /^home\./.test(l)), now: s.levelNow });
  chk(tag + ' not in the home door or room story scene', s.scene !== 'homedoor' && s.scene !== 'homeroom', s.scene);
}

(async () => {
  const errs = [];
  let b = null;
  for (const [w, h] of [[390, 664], [1366, 640]]) for (const k of Object.keys(KINDS)) {
    if (process.env.ONLY && process.env.ONLY !== w + 'x' + h + k) continue;
    if (b) await b.close();
    b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });   // (a fresh browser for each case: a long walk in one tab has crashed the tab)
    const T = w + 'x' + h + ' ' + k + ': ';
    const spec = KINDS[k](), p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', (e) => errs.push(T + e.message));
    await p.addInitScript(([s, key]) => { window.__LE_NO_OPENING = true; window.__says = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__says.push(u.text); setTimeout(() => u.onend && u.onend({}), 20); }, getVoices() { return []; }, addEventListener() {} }, configurable: true }); if (s && !sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem(key, s); } }, [spec ? JSON.stringify(spec.raw) : null, spec ? spec.key : '']);
    await p.goto(base); await p.waitForTimeout(1000);
    // the map and the guide
    clean(T + 'map', await snap(p));
    const places = await p.evaluate(() => [...document.querySelectorAll('#map .place')].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0).map((e) => e.dataset.place || 'games'));
    chk(T + 'the home place is on the map (the room), and the sea is too', places.includes('home') && places.includes('sea'), places);
    // the sentences: the guide for every place, 栗栗's next-place sentences, the voice list
    const words = await p.evaluate(() => {
      const out = []; const VL = LE.voiceLines;
      ['math', 'logic', 'story', 'garden', 'farm', 'sea', 'home', 'cloudhouse'].forEach((id) => { if (VL.has('guide.follow.' + id)) out.push(VL.textOf('guide.follow.' + id)); });
      LE.storyNext.KEYS.forEach((key) => LE.storyNext.idsFor(key).forEach((id) => out.push(VL.textOf(id))));
      return out;
    });
    chk(T + 'the guide and 栗栗 never send her to the old home levels (no sentence says chapter 6 is my home)', words.every((t) => !FORBID.test(t) && !/第六章/.test(t) || /海邊/.test(t)), words.filter((t) => FORBID.test(t)));
    const next = await p.evaluate(() => LE.storyNext.idsFor('ch06').map((id) => LE.voiceLines.textOf(id)).join(''));
    chk(T + '栗栗 names the sea for chapter 6, not the home', /海邊/.test(next) && !/我的家|在家/.test(next), next);
    // every place tapped twice
    for (const id of places) {
      await p.evaluate(() => { try { welcome(); } catch (e) { /* the map */ } }); await p.waitForTimeout(300);
      const sel = id === 'games' ? '[data-games-place]' : '[data-place=' + id + ']';
      await p.evaluate((q) => { const e = document.querySelector(q); e && e.click(); }, sel); await p.waitForTimeout(500);
      await p.evaluate((q) => { const e = document.querySelector(q); e && e.click(); }, sel); await p.waitForTimeout(1800);
      const s = await snap(p); clean(T + 'place ' + id, s);
      if (id === 'home') chk(T + 'the home place opens the room (the certificate wall and the furniture), not a story', await p.evaluate(() => !!document.querySelector('.certs, #scene .room, .room')), s.scene);
    }
    // the home room: the wall of certificates
    await p.evaluate(() => { try { showHome(); } catch (e) { /* none */ } }); await p.waitForTimeout(800);
    const wall = await p.evaluate(() => [...document.querySelectorAll('.certs .cert')].map((c) => (c.getAttribute('aria-label') || c.title || c.dataset.cert) + '|' + c.dataset.cert));
    clean(T + 'home wall', await snap(p));
    chk(T + 'the wall has chapter 6 once, as the sea concert, never as my home (' + wall.length + ' cells)', wall.filter((x) => /sea\.concert/.test(x)).length <= 1 && !wall.some((x) => /home\.make-together/.test(x)), wall);
    // every area's list of levels
    const areas = await p.evaluate(() => LE.tasks.AREAS.slice());
    for (const a of areas) {
      const ok = await p.evaluate((x) => { try { showArea(x); return true; } catch (e) { return false; } }, a); await p.waitForTimeout(600);
      if (ok) clean(T + 'list of area ' + a, await snap(p));
      await p.evaluate(() => { try { if (LE.scene.active()) LE.scene.leave(); welcome(); } catch (e) { /* ok */ } });
    }
    // not reachable by the story machine either: chapters, story of an old level, the story book, the next chapter
    const m = await p.evaluate(() => {
      const chs = LE.stories.chapters ? LE.stories.chapters() : [];
      const ids = [].concat(...chs.map((c) => c.levelIds));
      let book = []; try { book = LE.storyFlow.storybook(state) || []; } catch (e) { book = ['ERR ' + e.message]; }
      const cur = LE.storyFlow.currentMainline(state);
      return { ids, storyOfOld: !!LE.stories.storyOfLevel('home.make-together.L1'), book: JSON.stringify(book), cur, scenes: [!!LE.scenes.get('homedoor'), !!LE.scenes.get('homeroom')], ch06: LE.stories.chapter('ch06').area };
    });
    chk(T + 'no chapter, story, story-book page or guide step leads to an old level', !m.ids.some((x) => /^home\.make-together/.test(x)) && !m.storyOfOld && !FORBID.test(m.book) && m.cur.levelId !== null ? !/^home\./.test(m.cur.levelId) : true, m);
    chk(T + 'chapter 6 is the sea, and the door and room story scenes of the old chapter are not registered', m.ch06 === 'sea' && !m.scenes[0] && !m.scenes[1], m);
    // the cloud house and the parent page
    await p.evaluate(() => { try { showArea('cloudhouse'); } catch (e) { /* not there */ } }); await p.waitForTimeout(600); clean(T + 'cloud house', await snap(p));
    await p.evaluate(() => { try { if (LE.scene.active()) LE.scene.leave(); welcome(); } catch (e) { /* ok */ } });
    await p.evaluate(() => document.getElementById('parent').click()); await p.waitForTimeout(700);
    const par = await snap(p); clean(T + 'parent page', par);
    chk(T + 'the parent page has no "my home" row of the old levels', !/我的家：完成/.test(par.text), par.text.split('\n').filter((l) => /我的家/.test(l)));
    // the old records are still in the save (nothing was taken away): levels, certificates and the gem of kinds C and D
    if (k === 'C' || k === 'D') {   // nothing was taken away: the old stars, certificate and gem are still in what the page holds
      const st = await p.evaluate((ids) => ({ lv: ids.map((id) => !!(state.levels[id] && state.levels[id].bestStars)), gem: state.gems.creative ? state.gems.creative.source : null, cert: state.certificates.some((c) => c.taskId === 'home.make-together') }), OLD);
      chk(T + 'the old records are still in the save', k === 'C' ? st.lv.join() === 'true,true,false,false' : st.lv.every(Boolean) && st.cert && st.gem === 'chapter:home.make-together', st);
    }
    await p.context().close();
  }
  chk('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log('PASS ' + pass + ' FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
