// Browser check: chapter 1 as Ryder's script says it. What the child hears on the way through the fruit shop: the story's own words (not the level's
// instruction), a line when a placement makes something true (first apple; the shelf with three, four, five), the helper's hints (first hint after a long
// quiet before any mistake; second hint for a wrong kind), the pointer again for "listen again" and "not ready", the end of the chapter.
// Speech is mocked (every sentence is logged and ends at once). The villager's name is the placeholder until Ryder has chosen it.
// PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-ch1-script.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const P1 = '客人想要三顆紅蘋果。', P2 = '碰一碰紅蘋果，再碰一碰籃子，蘋果就會跳進去唷。', FIN1 = '蘋果放好了，就碰一碰綠色勾勾吧。';
const INSTR = '兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  const ctx = await b.newContext({ viewport: { width: 375, height: 667 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => { window.__said = []; Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 40); } }, configurable: true }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
  await p.goto(base); await p.waitForTimeout(900);
  let m = 0;
  const mark = () => p.evaluate(() => window.__said.length);
  const since = async (n) => (await p.evaluate(() => window.__said.slice())).slice(n);
  const tap = async (id) => { await p.click('#choices [data-item="' + id + '"]'); };
  const put = async (id, slot) => { await tap(id); await p.waitForTimeout(250); m = await mark(); await p.click('#visual [data-slot="' + slot + '"]'); await p.waitForTimeout(600); };   // a level with two baskets: pick it up, then the basket
  const waitRound = (lv) => p.waitForFunction((l) => !!round && lvl.levelId === l, lv, { timeout: 15000 });

  await p.click('[data-place=math]'); await p.waitForFunction(() => document.body.classList.contains('in-scene'), null, { timeout: 15000 });
  await waitRound('math.count.fruit.L1'); await p.waitForTimeout(500);

  // ---- level 1
  const box = await p.evaluate(() => (document.querySelector('.dlg-text') || {}).textContent || '');
  chk('C0 once the story is told the box keeps the pointer (the last sentence waits until all is placed)', box === P2 || box === P1 + P2, box);
  m = await mark();
  await p.evaluate(() => speak()); await p.waitForTimeout(2500);
  let s = await since(m);
  chk('C1 "listen again" says the pointer (two sentences) and not the last sentence, not the level\'s instruction', JSON.stringify(s.slice(0, 2)) === JSON.stringify([P1, P2]) && !s.includes(FIN1) && !s.includes(INSTR), s);

  m = await mark(); await p.evaluate(() => onDone()); await p.waitForTimeout(500); s = await since(m);
  chk('C2 "done" with nothing on the table: the pointer again, not the page\'s "put some in first"', s.includes(P1) && !s.includes(LEAVE_OUT()), s);
  function LEAVE_OUT() { return '先放一些進去喔。'; }

  m = await mark(); await tap('apple-1'); await p.waitForTimeout(600); s = await since(m);
  chk('C3 the first apple in: 找到一顆了！ then 再看看，還需要幾顆？', JSON.stringify(s) === JSON.stringify(['找到一顆了！', '再看看，還需要幾顆？']), s);
  m = await mark(); await tap('apple-2'); await p.waitForTimeout(500); s = await since(m);
  chk('C4 the second apple: nothing is said (no line at every tap)', s.length === 0, s);

  // a wrong kind: the second hint, by the helper, and not the old "wrong" line
  await tap('banana-1'); await tap('apple-3');
  m = await mark(); await p.evaluate(() => onDone()); await p.waitForTimeout(600); s = await since(m);
  chk('C5 wrong (a banana among the apples): the story\'s second hint (butter), no common wrong line', JSON.stringify(s) === JSON.stringify(['嗯……客人要的是紅蘋果喔。你看看桌上，哪些是紅蘋果呀？']), s);
  const who = await p.evaluate(() => (LE.stories.speakerOf('npc.rabbit.m01.hint.kind')));
  chk('C6 the hint lines are the helper\'s (butter)', who === 'butter' && (await p.evaluate(() => LE.stories.speakerOf('npc.rabbit.m01.hint.idle'))) === 'butter', who);

  // the first hint: a long quiet before any mistake (a new round)
  await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(400);
  await p.evaluate(() => { LE.coach.setIdleMs(300); LE.coach.arm(() => spoken); LE.coach.use(levelIdle); });
  m = await mark(); await p.waitForTimeout(1500); s = await since(m);
  chk('C7 quiet for long, no mistake yet: the helper\'s first hint', s[0] === '慢慢看喔，紅紅的蘋果就在這裡。', s);
  await p.evaluate(() => LE.coach.setIdleMs(8000));

  // win
  await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(400);
  m = await mark(); for (const i of [1, 2, 3]) await tap('apple-' + i); await p.click('#done'); await p.waitForSelector('.story-pic', { timeout: 15000 });
  s = await since(m);
  chk('C8 the win: the story\'s thanks (two sentences + the result), the stars, the new question; the level\'s own "correct" line is not said',
    s.includes('水果準備好了，松鼠果果可以來拿了。') && s.includes('太棒了，謝謝你的幫忙。') && s[s.length - 1] === '想再玩一次，就碰圓箭頭；想繼續，就碰發光腳印，跟我往前走。' && !s.includes('做得好，蘋果送到了。'), s);

  // ---- level 2: one line per kind
  await p.click('.story-pic.ib-forward'); await waitRound('math.count.fruit.L2'); await p.waitForTimeout(500);
  await put('apple-1', 'basket-apple'); await p.waitForTimeout(400); s = await since(m);
  chk('C9 level 2, first apple in its basket: 蘋果放進籃子了！', JSON.stringify(s) === JSON.stringify(['蘋果放進籃子了！']), s);
  await put('banana-1', 'basket-banana'); await p.waitForTimeout(400); s = await since(m);
  chk('C10 level 2, first banana: 香蕉也放進籃子了！', JSON.stringify(s) === JSON.stringify(['香蕉也放進籃子了！']), s);
  await p.evaluate(() => { [1, 2, 3, 4].forEach((i) => round.place('apple-' + i, 'basket-apple')); [1, 2].forEach((i) => round.place('banana-' + i, 'basket-banana')); renderRound(); onDone(); });   // the rest of the level, straight through
  await p.waitForSelector('.story-pic', { timeout: 15000 });
  await p.click('.story-pic.ib-forward'); await waitRound('math.count.fruit.L3'); await p.waitForTimeout(500);

  // ---- level 3: the shelf says its number, from the data
  m = await mark(); await tap('apple-1'); await p.waitForTimeout(500); s = await since(m);
  chk('C11 level 3, one apple put (2 fixed): 找到紅蘋果了！ 架上有三顆了！', JSON.stringify(s) === JSON.stringify(['找到紅蘋果了！', '架上有三顆了！']), s);
  m = await mark(); await tap('apple-2'); await tap('apple-3'); await p.waitForTimeout(700); s = await since(m);   // two taps at once: the newest line is the one that ends the run
  chk('C12 two quick taps: the last thing said is the newest count (五), nothing is queued after it', s[s.length - 1] === '架上有五顆了！' && s.filter((t) => /^架上有/.test(t)).length <= 2, s);
  m = await mark(); await tap('apple-4'); await p.waitForTimeout(500); s = await since(m);
  chk('C13 the apple that fills the shelf: no count line, only the last sentence (touch the green tick), then the story answers after the tick', JSON.stringify(s) === JSON.stringify(['蘋果架補好了，就碰一碰綠色勾勾吧。']), s);
  await p.click('#done'); await p.waitForSelector('.story-pic', { timeout: 15000 });
  s = await since(m);
  chk('C14 the win of level 3 goes straight to the thanks', s.includes('紅蘋果整齊排好，客人可以清楚看到每一顆。') && s.includes('你真棒！！'), s);
  chk('C15 no console error in the whole walk', errs.length === 0, errs);
  console.log('PASS ' + pass + ' FAIL ' + fail);
  await b.close();
  process.exit(fail ? 1 : 0);
})();
