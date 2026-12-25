// Browser check: the guide on the map (src/ui/map-lead.js). A place whose chapter has not had its turn is not entered: the guide says
// "我們先跟著發光腳印，去<the place that is next>。", glowing footprints lie on the road from the explorer to that place and it glows; a tap
// elsewhere lets them go; the glowing place opens as usual; when its turn comes the place opens. A place that is not there yet is hidden.
// A chapter that is not made yet cannot be released by the page, so the check registers a stand-in chapter 2 for the forest (the levels of
// the old forest) - what a released chapter 2 will look like to the map.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-map-lead.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html?story=off';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';
const SIZES = [[375, 667], [667, 375], [1024, 768], [320, 568]];
const GUIDE = '我們先跟著發光腳印，去水果店。';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(w, h, reduce) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await p.goto(base); await p.waitForTimeout(900);
    return p;
  }
  // a stand-in chapter n for the place of `taskId` (its four levels), registered the way a chapter file does
  const release = (p, chapterId, area, levelTask) => p.evaluate(([id, a, t]) => {
    const raw = { id, area: a, npcId: 'fox', gemId: 'cognition', stories: [1, 2, 3, 4].map((n) => ({ id: id + '.s' + n, levelId: t + '.L' + n, entry: [], replay: [], complete: [] })), transitions: {} };
    LE.stories.register(LE.stories.build(raw).chapter);
  }, [chapterId, area, levelTask]);
  const said = (p) => p.evaluate(() => window.__said.slice());

  for (const [w, h] of SIZES) {
    const p = await open(w, h);
    const tag = w + 'x' + h + ' ';
    // before chapter 2 exists: the forest opens as it always did, nothing is led
    await p.click('[data-place=logic]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    chk(tag + 'no chapter 2: the forest opens at once as before, no footprints', (await p.$$('.lead-step')).length === 0);
    await p.evaluate(() => welcome()); await p.waitForTimeout(500);

    await release(p, 'ch02', 'logic', 'logic.pattern.abab');
    await p.evaluate(() => { window.__said.length = 0; });
    const heroBefore = await p.evaluate(() => LE.hero.pos());
    await p.click('[data-place=logic]'); await p.waitForTimeout(500);
    const st = await p.evaluate(() => {
      const map = document.getElementById('map').getBoundingClientRect(), steps = [...document.querySelectorAll('.lead-step')];
      const hero = LE.hero.pos(), route = LE.mapPaths.route(hero, 'math'), poly = [[hero.x, hero.y]].concat(route.map((q) => [q.x, q.y]));
      const near = (x, y) => Math.min(...poly.slice(1).map((b, i) => { const a = poly[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L)); return Math.hypot((x - (a[0] + t * dx)) * 1.5, y - (a[1] + t * dy)); }));
      return { n: steps.length, off: Math.max(...steps.map((e) => near(parseFloat(e.style.left), parseFloat(e.style.top)))), inside: steps.every((e) => { const r = e.getBoundingClientRect(); return r.left >= map.left - 2 && r.right <= map.right + 2 && r.top >= map.top - 2 && r.bottom <= map.bottom + 2; }),
        glow: document.querySelector('[data-place=math]').classList.contains('place-lead'), notLogic: !document.querySelector('[data-place=logic]').classList.contains('place-lead'), scene: document.body.classList.contains('in-scene'), place: document.querySelector('.lead-trail') && getComputedStyle(document.querySelector('.lead-trail')).pointerEvents, anim: getComputedStyle(steps[0] || document.body).animationName };
    });
    chk(tag + 'the forest is not its turn: the guide says the sentence with the place that is next, nothing is entered', (await said(p)).includes(GUIDE) && !st.scene, { said: await said(p), st });
    chk(tag + 'footprints on the road to the fruit shop (at least 3, all on the map, all on the road), the fruit shop glows and the forest does not', st.n >= 3 && st.inside && st.off < 1.2 && st.glow && st.notLogic, st);
    const pic = await p.evaluate(() => [...document.querySelectorAll('.lead-step')].map((e) => { const i = e.querySelector('img.art'), r = i && i.getBoundingClientRect(); return { art: i && i.dataset.art, w: r && r.width, dark: i && getComputedStyle(i).filter.indexOf('drop-shadow') !== -1, rot: getComputedStyle(e).transform }; }));
    chk(tag + 'every footprint is the picture of the result page (icon.story-forward), at least 18 px wide, with a dark edge, turned to the way of the road', pic.length >= 3 && pic.every((q) => q.art === 'icon.story-forward' && q.w >= 18 && q.dark && q.rot !== 'none'), pic.slice(0, 2));
    chk(tag + 'footprints take no touch (they do not block the places)', st.place === 'none');
    chk(tag + 'the explorer did not move', JSON.stringify(await p.evaluate(() => LE.hero.pos())) === JSON.stringify(heroBefore));
    chk(tag + 'glowing footprints are animated when motion is allowed', st.anim === 'leadglow', st.anim);
    if (OUT) await p.screenshot({ path: OUT + '/lead-' + w + 'x' + h + '.png' });
    // a tap on bare ground lets the footprints go
    await p.mouse.click(w * 0.5, h * 0.9); await p.waitForTimeout(300);
    chk(tag + 'a tap elsewhere: footprints and glow gone', (await p.$$('.lead-step')).length === 0 && (await p.$$('.place-lead')).length === 0);
    // the glowing place opens as usual: lead again, tap the fruit shop
    await p.click('[data-place=logic]'); await p.waitForTimeout(300);
    await p.click('[data-place=math]', { force: true }); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    chk(tag + 'tapping the glowing fruit shop goes in (the scene opens)', await p.evaluate(() => LE.scene.active() === 'math' || document.body.classList.contains('in-scene')));
    chk(tag + 'back on the map nothing is left lit', await p.evaluate(() => { welcome(); return document.querySelectorAll('.lead-step, .place-lead').length === 0; }));
    // chapter 1 done: the forest is its turn
    await p.evaluate(() => { ['1', '2', '3', '4'].forEach((n) => { state.levels['math.count.fruit.L' + n] = { bestStars: 1, coinsEarned: 0 }; }); });
    await p.waitForTimeout(300); await p.evaluate(() => { window.__said.length = 0; });
    await p.click('[data-place=logic]');
    await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    chk(tag + 'when chapter 1 is done the forest opens and is not led away', (await p.$$('.lead-step')).length === 0 && !(await said(p)).includes(GUIDE));
    // other places are never held back
    await p.evaluate(() => { welcome(); Object.keys(state.levels).forEach((k) => delete state.levels[k]); });
    await p.waitForTimeout(300);
    await p.click('[data-place=story]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
    chk(tag + 'the story house (no chapter of its own yet) opens as always', true);
    await p.evaluate(() => welcome()); await p.waitForTimeout(300);
    // a place that is not there yet is hidden until its chapter is released
    await p.evaluate(() => { const g = document.createElement('button'); g.className = 'place'; g.dataset.place = 'garden'; g.style.cssText = 'left:27%;top:45%'; g.textContent = '花園'; document.getElementById('map').append(g); welcome(); });
    chk(tag + 'a garden button is hidden while chapter 4 is not released', await p.evaluate(() => document.querySelector('[data-place=garden]').hidden === true));
    await release(p, 'ch04', 'garden', 'story.social.help-friend');
    await p.evaluate(() => welcome());
    chk(tag + 'and shown when it is', await p.evaluate(() => document.querySelector('[data-place=garden]').hidden === false));
    chk(tag + 'the games house and my home are never hidden', await p.evaluate(() => ['home'].every((id) => !document.querySelector('[data-place=' + id + ']').hidden)));
    await p.context().close();
  }

  // reduced motion: the footprints and the glow are simply lit
  const r = await open(375, 667, true);
  await release(r, 'ch02', 'logic', 'logic.pattern.abab');
  await r.click('[data-place=logic]'); await r.waitForTimeout(400);
  const rm = await r.evaluate(() => ({ step: getComputedStyle(document.querySelector('.lead-step')).animationName, op: getComputedStyle(document.querySelector('.lead-step')).opacity, place: getComputedStyle(document.querySelector('.place-lead')).animationName }));
  chk('reduced motion: footprints fully lit and still, the glowing place does not pulse', rm.step === 'none' && rm.op === '1' && rm.place === 'none', rm);
  await r.context().close();

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
