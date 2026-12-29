// Browser check: the story entry of the fruit shop (step 2 of the story flow). Entering the place: the rabbit tells the story (what is
// wrong, what he needs, a pointer) and the level starts by itself; no list, no lock, no "not yet" word. Again in one visit: the short
// line. A win: the answer, thanks, the result, the stars of the round (Ryder's words), the question; then two pictures without words.
// Third wrong answer: Butter's line and only the way to try again. Other places and ?scene=off / ?story=off keep their lists.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir>] node tests/browser/check-story-entry.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
const OUT = process.env.SHOTS || '';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const sel = (id) => '[data-place=' + id + ']';
const NAME1 = '松鼠果果', NAME2 = '刺蝟球球';   // the guests of story 1 and 2 (src/content/story-ch01.js VILLAGERS)
const E1 = ['風把水果吹得到處都是，有客人在等著我的水果，我一時找不到它們，如果沒辦法拿水果給他們，他們可是會餓肚子的。', NAME1 + '需要三顆紅蘋果，可以請你幫我挑出三顆紅蘋果嗎？',
  '客人想要三顆紅蘋果。', '碰一碰紅蘋果，再碰一碰籃子，蘋果就會跳進去唷。', '蘋果放好了，就碰一碰綠色勾勾吧。'];
const R1 = E1[1];   // the short line: the request, then the last sentence
const INSTR1 = null;   // the level's own instruction is not said in a story
const BAD = /少|扣|失去|沒拿到|失敗/;

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(q, vp, ms, seeded) {
    const ctx = await b.newContext({ viewport: vp || { width: 375, height: 667 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript((speechMs) => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), speechMs); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; }, ms || 40);
    if (seeded === 'all') await require('../helpers/seed-all.js').install(p);   // every released chapter done: the map is free
    else if (seeded) await require('../helpers/seed-ch12.js').install(p);   // a child who has finished chapters 1 and 2
    await p.goto(base + (q || '')); await p.waitForTimeout(900);
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const mark = (p) => p.evaluate(() => window.__said.length);
  const since = async (p, n) => (await said(p)).slice(n);
  const title = (p) => p.textContent('#title');
  const enter = async (p, id) => { await p.click(sel(id)); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 }); };
  const inLevel = (p) => p.evaluate(() => !!round);
  const picBtns = (p) => p.$$eval('.story-pic', (a) => a.map((e) => ({ label: e.getAttribute('aria-label'), text: e.textContent.trim(), w: e.offsetWidth, h: e.offsetHeight })));   // layout size: a button that pops in is measured at its real size, not part way through the scale
  const solve1 = async (p) => { for (let i = 1; i <= 3; i++) await p.click('#choices [data-item="apple-' + i + '"]'); await p.click('#done'); };
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: OUT + '/' + n + '.png' }); };

  // ---- first entry (a slow voice, so that what is on screen while he is still talking can be looked at)
  let p = await open('', null, 400);
  const m0 = await mark(p);
  await enter(p, 'math');
  await p.waitForTimeout(400);
  const midEntry = { items: await p.$$eval('#choices [data-item]', (a) => a.length), level: await inLevel(p), nodes: await p.$$eval('.node', (a) => a.length) };
  await shot(p, 'entry-' + (await p.viewportSize()).width);
  await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  const s1 = (await since(p, m0)).filter((t) => t !== '我們去' && t !== '水果商店');
  chk('S1 first entry: the four sentences of the story in order (the last one waits until all is placed), and not the level\'s own instruction', JSON.stringify(s1.slice(0, 4)) === JSON.stringify(E1.slice(0, 4)) && !s1.includes('兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。'), s1);
  chk('S2 while he tells it there is no level on screen and no list', midEntry.items === 0 && midEntry.nodes === 0, midEntry);
  const txt = await p.evaluate(() => document.body.innerText);
  chk('S3 no list, no lock, no "not yet" word anywhere in the story entry or the level', (await p.$$eval('.node,.taskrow', (a) => a.length)) === 0 && !/還沒開|尚未開放|🔒|還沒解鎖/.test(txt), txt.slice(0, 200));
  chk('S4 the level has started by itself (the items are there)', (await p.$$eval('#choices [data-item]', (a) => a.length)) === 8);
  await shot(p, 'level-' + (await p.viewportSize()).width);

  // ---- a win: answer, thanks, result, stars (3 here), question; then two pictures
  const m1 = await mark(p);
  await solve1(p);
  await p.waitForTimeout(2300);   // past the 1.6 s: the pictures are there now, they do not wait for the words (the question goes on being said)
  const early = await picBtns(p);
  await p.waitForSelector('.story-pic', { timeout: 12000 });
  await p.waitForTimeout(9000);   // (the voice goes on to the end of the question)
  const s2 = await since(p, m1);
  chk('S5 after the win: his answer, the thanks, the result, the three stars, the question', s2.includes('太棒了，謝謝你的幫忙。') && s2.includes('訂單籃裝好了，我可以把它交給' + NAME1 + '了。') && s2.includes('三顆星都拿到了，你好厲害！') && s2[s2.length - 1] === '想再玩一次，就碰圓箭頭；想繼續，就碰發光腳印，跟我往前走。', s2);
  chk('S6 the two pictures are there 2.3 s after the win, before the question is over (a press cuts the voice)', early.length === 2, early);
  const pics = await picBtns(p);
  chk('S7 two pictures, no words on them: again (round arrow) and go on (footprints), labels for screen readers, big enough', pics.length === 2 && pics.every((x) => x.text === '' && x.w >= 72 && x.h >= 72) && pics[0].label === '再玩一次' && pics[1].label === '往前走', pics);
  chk('S8 no "next level" / "back to levels" buttons any more', (await p.$$eval('#choices .ib-levels, #choices .ib-next:not(.ib-forward)', (a) => a.length)) === 0);
  chk('S9 nothing of the result takes anything away (少、扣、失去、沒拿到、失敗)', !BAD.test(await p.evaluate(() => document.body.innerText)) && !BAD.test(s2.join('')), s2);
  await shot(p, 'result-' + (await p.viewportSize()).width);

  // ---- go on: the second story; again: the short line
  const m2 = await mark(p);
  await p.click('.story-pic.ib-forward');
  await p.waitForFunction(() => !!round && lvl.levelId === 'math.count.fruit.L2', null, { timeout: 15000 });
  const s3 = await since(p, m2);
  chk('S10 go on: the second story is told in full (its problem and request), then its level', s3.includes('風把水果牌吹歪了，蘋果和香蕉混在一起，' + NAME2 + '找不到自己的水果。') && s3.includes('我有兩個籃子，一個裝蘋果，一個裝香蕉。') && s3.includes('可以請你幫我把水果分到籃子裡嗎？'), s3);
  await p.evaluate(() => welcome()); await p.waitForTimeout(300);
  const m3 = await mark(p);
  await enter(p, 'math');
  await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  await p.waitForTimeout(1500);   // (the cards are there at once; the short line is said while the child may already touch them)
  const s4 = (await since(p, m3)).filter((t) => t !== '我們去' && t !== '水果商店');
  chk('S11 the same story again in this visit: only the short line (the last sentence waits until all is placed), then the level', s4[0] === '我有兩個籃子，一個裝蘋果，一個裝香蕉。' && s4[s4.length - 1] === '可以請你幫我把水果分到籃子裡嗎？' && !s4.includes('水果分好了，就碰一碰綠色勾勾吧。') && !s4.includes('風把水果牌吹歪了，蘋果和香蕉混在一起，' + NAME2 + '找不到自己的水果。'), s4);
  chk('S12 the place now opens at the second story (the first is done), not the first', await p.evaluate(() => lvl.levelId) === 'math.count.fruit.L2');
  await p.context().close();

  // ---- again from the result: the short line, the same level
  p = await open();
  await enter(p, 'math'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  await solve1(p); await p.waitForSelector('.story-pic', { timeout: 12000 });
  const m4 = await mark(p);
  await p.click('.story-pic.ib-again');
  await p.waitForFunction(() => !!round && round.view().tray.length === 8, null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  const s5 = await since(p, m4);
  chk('S13 again: the short line of the story, the same level', s5[0] === R1 && (await p.evaluate(() => lvl.levelId)) === 'math.count.fruit.L1', s5);
  await p.context().close();

  // ---- two stars: one different wrong answer first
  p = await open();
  await enter(p, 'math'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  await p.click('#choices [data-item="banana-1"]'); await p.click('#done'); await p.waitForTimeout(1700);
  await p.click('#visual [data-item="banana-1"]');
  const m5 = await mark(p);
  await solve1(p); await p.waitForSelector('.story-pic', { timeout: 12000 });
  const s6 = await since(p, m5);
  chk('S14 two stars: Ryder\'s sentence, word for word', s6.includes('你這次拿到兩顆星，好棒唷！我們再加油，再玩一次。'), s6);
  await p.context().close();

  // ---- third different wrong answer: Butter's line (he is the speaker), only the way to try again and the way home
  p = await open();
  await enter(p, 'math'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  await p.evaluate(() => { window.__names = []; new MutationObserver(() => { const n = document.querySelector('.dlg-name'); if (n) window.__names.push(n.textContent); }).observe(document.getElementById('scene'), { subtree: true, childList: true, characterData: true }); });
  const tries = [['banana-1'], ['leaf-1'], ['apple-1']];
  for (const t of tries) {
    for (const id of t) await p.click('#choices [data-item="' + id + '"]');
    await p.click('#done'); await p.waitForTimeout(1700);
    if (await p.$('.failpanel')) break;
    for (const id of t) await p.click('#visual [data-item="' + id + '"]');
  }
  await p.waitForSelector('.failpanel', { timeout: 5000 });
  await p.waitForTimeout(200);
  const sf = await said(p);
  const names = await p.evaluate(() => window.__names);
  chk('S15 third wrong answer: "沒關係，我們再試一次。" is said, by Butter (his name in the box)', sf.includes('沒關係，我們再試一次。') && names.includes('奶油') && names[names.length - 1] === '兔子跳跳', { names, last: sf.slice(-3) });
  await p.waitForTimeout(2200);
  const failBtns = await p.$$eval('#choices button', (a) => a.map((e) => e.textContent.trim()));
  chk('S16 only the way to try again (and the way home): no "back to levels"', failBtns.some((t) => t.includes('再試一次')) && !failBtns.some((t) => t.includes('回關卡')), failBtns);
  chk('S17 the panel says nothing that takes away (少、扣、失去、沒拿到、失敗)', !BAD.test(await p.evaluate(() => document.body.innerText)));
  await p.context().close();

  // ---- leaving in the middle of the story: nothing starts, nothing is written
  p = await open();
  await p.click(sel('math')); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
  await p.waitForTimeout(100);
  const saveBefore = await p.evaluate(() => localStorage.getItem('explorer-v8'));
  await p.click('#scene-top .ib-map');
  await p.waitForFunction(() => !document.body.classList.contains('in-scene'), null, { timeout: 6000 });
  await p.waitForTimeout(1500);
  chk('S18 leaving during the story: back at the map, no level was started, the save is unchanged', (await title(p)) === '歡迎來到星光島' && !(await inLevel(p)) && (await p.evaluate(() => localStorage.getItem('explorer-v8'))) === saveBefore);
  await p.context().close();

  // ---- the last story: go on = back to the village (the ceremony comes later)
  p = await open();
  await p.evaluate(() => { ['L1', 'L2', 'L3'].forEach((l) => { state.levels['math.count.fruit.' + l] = { bestStars: 1, coinsEarned: 0 }; }); });
  await enter(p, 'math'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  chk('S19 with three done the place opens at the fourth story', (await p.evaluate(() => lvl.levelId)) === 'math.count.fruit.L4');
  for (const id of ['apple-1', 'apple-2', 'apple-3', 'banana-1', 'banana-2']) await p.click('#choices [data-item="' + id + '"]');
  await p.click('#done'); await p.waitForSelector('.story-pic', { timeout: 15000 });
  const sl = await said(p);
  chk('S20 the last story asks the same final question as the others (circle arrow / footprints)', sl[sl.length - 1] === '想再玩一次，就碰圓箭頭；想繼續，就碰發光腳印，跟我往前走。', sl.slice(-2));
  await p.click('.story-pic.ib-forward'); await p.waitForTimeout(600);
  chk('S21 go on after the last story: back to the village', (await title(p)) === '歡迎來到星光島' || !(await p.evaluate(() => document.body.classList.contains('in-scene'))), await title(p));
  await p.context().close();

  // ---- the places without a story and the switches keep their lists
  for (const [q, area, expectNodes, what, seeded] of [['', 'logic', 4, 'the forest keeps its list after chapter 2', true], ['', 'story', 4, 'the story house lists the old stories that no chapter has replaced yet (12 minus the four of the social story, which chapter 4 replaced, and the four of the plant story, which chapter 5 replaced)', 'all'], ['?scene=off', 'math', 4, '?scene=off: the old page'], ['?story=off', 'math', 4, '?story=off: the list in the scene']]) {
    p = await open(q, undefined, undefined, seeded);
    await p.click(sel(area)); await p.waitForFunction(() => document.getElementById('title').textContent !== '歡迎來到星光島', null, { timeout: 15000 });
    await p.waitForTimeout(500);
    const n = await p.$$eval('.node', (a) => a.length);
    chk('S22 ' + what + ' (' + n + ' level buttons)', n === expectNodes, n);
    await p.context().close();
  }

  // ---- a reload tells it in full again
  p = await open();
  await enter(p, 'math'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  await p.reload(); await p.waitForTimeout(900);
  const m6 = await mark(p);
  await enter(p, 'math'); await p.waitForFunction(() => !!round, null, { timeout: 15000 });
  chk('S23 after a reload the story is told in full again', (await since(p, m6)).includes('客人想要三顆紅蘋果。'));
  await p.context().close();

  // ---- the old page, last level, 2 stars: "play again" is said once (in the star line), not a second time
  p = await open('?story=off');
  await p.evaluate(() => { ['L1', 'L2', 'L3'].forEach((l) => { state.levels['math.count.fruit.' + l] = { bestStars: 1, coinsEarned: 0 }; }); play('math.count.fruit.L4'); });
  await p.waitForTimeout(400);
  await p.click('#choices [data-item="leaf-1"]'); await p.click('#done'); await p.waitForTimeout(1700); await p.click('#visual [data-item="leaf-1"]');
  for (const id of ['apple-1', 'apple-2', 'apple-3', 'banana-1', 'banana-2']) await p.click('#choices [data-item="' + id + '"]');
  const m7 = await mark(p);
  await p.click('#done'); await p.waitForTimeout(2300);
  const s7 = await since(p, m7);
  chk('S24 old page, last level, 2 stars: the star line says "play again" and the voice does not say it a second time', s7.includes('你這次拿到兩顆星，好棒唷！我們再加油，再玩一次。') && !s7.includes('好棒！想再玩，就碰黃色轉圈圈的箭頭吧。'), s7);
  await p.context().close();

  chk('no page errors', errs.length === 0, errs);
  await b.close();
  console.log('\n' + pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
