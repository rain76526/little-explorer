// Browser check: story levels of the main story. (1) a story with its own `hints.wrong` line: every wrong answer says that one line, by the
// helper, never "common.wrong"; the third different mistake says the comfort sentence (common.fail: 沒關係，我們再試一次。); a story without it keeps
// the old routes. (2) the "look again / listen again" button of a level (story-ui.js addReplay): 48 px, says the operation sentence, then runs
// what the chapter registered, adds no mistake. The stand-in story uses the levels of the old forest (a chapter that is not made yet).
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-story-gate.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const SIZES = [[375, 667], [667, 375], [1024, 768]];
const WRONG = '測試用的提示句', ENTRY = ['測試問題一。', '測試請求二。', '測試操作三。'];

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  for (const [w, h] of SIZES) {
    const tag = w + 'x' + h + ' ';
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { window.__LE_NO_OPENING = true; window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
    await require('../helpers/seed-all.js').install(p);   // every released chapter is done, so the stand-in chapter on the story house is the one told
    await p.goto(base); await p.waitForTimeout(900);
    // a stand-in chapter for the forest: three entry lines, a wrong-answer line by the helper (butter), no other hints
    await p.evaluate(([entry, wrong]) => {
      const mk = (id, t, role) => ({ id: 'test.' + id, text: t, pose: 'talk', role });
      const raw = { id: 'ch09', area: 'story', npcId: 'fox', gemId: 'cognition', helper: 'butter', stories: [1, 2, 3, 4].map((n) => ({
        id: 'ch09.s' + n, levelId: 'logic.pattern.abab.L' + n,
        entry: [mk('e' + n + '.1', entry[0], 'problem'), mk('e' + n + '.2', entry[1], 'request'), mk('e' + n + '.3', entry[2], 'point')],
        replay: [mk('e' + n + '.3', entry[2])], complete: [mk('c' + n, '測試完成。', 'thanks'), mk('r' + n, '測試結果。', 'result')],
        hints: n === 1 ? { wrong: { id: 'test.w' + n, text: wrong, pose: 'wonder' } } : {} })), transitions: {} };
      const built = LE.stories.build(raw); LE.voiceLines.register(built.lines); LE.stories.register(built.chapter);
      state.levels['math.count.fruit.L1'] = state.levels['math.count.fruit.L2'] = state.levels['math.count.fruit.L3'] = state.levels['math.count.fruit.L4'] = { bestStars: 1, coinsEarned: 0 };
    }, [ENTRY, WRONG]);
    await p.click('[data-place=story]'); await p.waitForFunction(() => document.body.classList.contains('in-scene') && !!document.querySelector('#choices [data-item]'), null, { timeout: 20000 });
    const wrongTry = async (item) => {
      await p.evaluate(() => { window.__said.length = 0; });
      await p.click('#choices [data-item="' + item + '"]'); await p.waitForTimeout(150);
      if (!(await p.$('#visual [data-slot] [data-item]'))) { await p.click('#visual [data-slot]'); await p.waitForTimeout(250); }   // a single gap takes the picture at once
      await p.click('#done'); await p.waitForTimeout(700);
      return p.evaluate(() => window.__said.slice());
    };
    const items = await p.$$eval('#choices [data-item]', (e) => e.map((x) => x.dataset.item));
    const lv = await p.evaluate(() => ({ id: lvl.levelId, n: (round.view().wrongCount) }));
    chk(tag + 'the stand-in story is told and its level started', lv.id === 'logic.pattern.abab.L1' && items.length >= 3, { lv, items });
    const wrongs = items.filter((i) => !/red/.test(i));
    const s1 = await wrongTry(wrongs[0] || items[0]);
    chk(tag + 'a wrong answer: the story\'s own hint line is said, "common.wrong" is not', s1.includes(WRONG) && !s1.includes('再試試看') , s1);
    const speaker = await p.evaluate(() => LE.stories.speakerOf('test.w1'));
    chk(tag + 'that line is said by the helper (butter)', speaker === 'butter', speaker);
    // a different wrong answer: the same line again; the third different one: the comfort sentence
    const s2 = await wrongTry(wrongs[1] || wrongs[0] || items[1]);
    chk(tag + 'another wrong answer: the same hint again', s2.includes(WRONG), s2);
    // a story without the line keeps the old behaviour: level 2 of the stand-in chapter has none (checked on the data)
    chk(tag + 'a story without `hints.wrong` has none (the old routes stay)', await p.evaluate(() => LE.stories.story('ch09.s2').hints.wrong === null && LE.stories.story('ch09.s1').hints.wrong !== null));

    // the replay button of a level
    const rp = await p.evaluate(() => {
      window.__ran = 0; LE.storyUi.registerReplay('test-key', (c) => { window.__ran++; window.__ctx = { level: c.level.levelId, story: c.story.id }; setTimeout(c.done, 50); });
      const fake = Object.assign({}, lvl, { replay: { key: 'test-key', kind: 'look' } });
      const before = round.view().wrongCount;
      const btn = LE.storyUi.addReplay(fake);
      window.__before = before;
      return { has: !!btn, label: btn && btn.getAttribute('aria-label') };
    });
    chk(tag + 'addReplay puts a labelled button in the round ("再看一次")', rp.has && rp.label === '再看一次', rp);
    const size = await p.evaluate(() => { const r = document.querySelector('.story-replay').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
    chk(tag + 'the button is at least 48 px', size[0] >= 47.5 && size[1] >= 47.5, size);
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('.story-replay'); await p.waitForTimeout(900);
    const rs = await p.evaluate(() => ({ said: window.__said.slice(), ran: window.__ran, ctx: window.__ctx, wrong: round.view().wrongCount, before: window.__before }));
    chk(tag + 'it hushes the box and runs what the chapter registered for its key at once (the clue by itself, no spoken sentence before it)', rs.ran === 1 && !rs.said.includes(ENTRY[2]) && rs.ctx.level === 'logic.pattern.abab.L1', rs);
    chk(tag + 'it is no mistake and no answer', rs.wrong === rs.before);
    await p.evaluate(() => { window.__said.length = 0; });
    await p.click('.story-replay'); await p.click('.story-replay'); await p.waitForTimeout(900);
    chk(tag + 'tapped twice in a row the clue runs once (not stacked twice, not missing), and no sentence is said over it', (await p.evaluate(() => window.__ran)) === 2 && (await p.evaluate(() => window.__said.filter((t) => t === '測試操作三。').length)) === 0, await p.evaluate(() => window.__said.slice()));
    const kind = await p.evaluate(() => { const e = LE.storyUi.addReplay(Object.assign({}, lvl, { replay: { key: 'x', kind: 'listen' } })); return e.getAttribute('aria-label'); });
    chk(tag + 'kind "listen" says 再聽一次', kind === '再聽一次', kind);
    const s3 = await wrongTry(wrongs[2]);
    chk(tag + 'the third different mistake: the comfort sentence (common.fail)', s3.includes('沒關係，我們再試一次。'), s3);
    await ctx.close();
  }
  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
