// Browser check: the three places open as scenes (a full-screen picture, the character, the page's content in the middle, a dialogue
// box that says what the character says). Fake speech records what is said and ends each utterance after 30 ms.
// No scene pictures exist yet, so this also checks the plain-colour fallback. PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-scene.js <port>
require('../helpers/answer-pick.js');
const { chromium } = require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const port = process.argv[2], base = 'http://127.0.0.1:' + port + '/index.html';
let pass = 0, fail = 0;
const chk = (n, c, x) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const OUT = process.env.SHOTS || '';
const KEY = 'explorer-v8';
const SAVE = JSON.stringify({ schemaVersion: 8, gems: {}, tree: { restoredOn: null }, story: { prologueSeen: true, chapters: {} }, coins: 12, stars: 5, records: [], furniture: [], levels: {}, certificates: [], placements: {}, hero: { gender: 'girl', outfits: [], worn: null }, migration: null });

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const errs = [];
  async function open(o) {
    o = o || {};
    const ctx = await b.newContext({ viewport: { width: o.w || 375, height: o.h || 667 }, reducedMotion: o.reduce ? 'reduce' : 'no-preference' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(({ seed, nospeech }) => {
      window.__said = []; window.__nospeech = nospeech;
      // no voice = no speech in the browser at all (the page's own helper otherwise gives every page a fake that ends at once)
      Object.defineProperty(window, 'speechSynthesis', { value: window.__nospeech ? undefined : { cancel() {}, speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 30); } }, configurable: true });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      if (!sessionStorage.getItem('__s')) { sessionStorage.setItem('__s', '1'); localStorage.setItem('explorer-v8', seed); }
    }, { seed: o.seed || SAVE, nospeech: !!o.nospeech });
    await p.goto(base + (o.query || '?story=off'), { waitUntil: 'load' });   // these checks are about the scene and its list of levels; the story flow has check-story-entry
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.__said.length = 0; });
    return p;
  }
  const said = (p) => p.evaluate(() => window.__said.slice());
  const enter = async (p, place) => { await p.evaluate((x) => document.querySelector('[data-place=' + x + ']').click(), place); await p.waitForTimeout(250); };   // a programmatic click enters at once (no hand to pick first)
  const boxText = (p) => p.evaluate(() => document.querySelector('.dlg-text') && document.querySelector('.dlg-text').textContent);
  const pose = (p) => p.evaluate(() => document.querySelector('.scene-npc') && document.querySelector('.scene-npc').dataset.pose);
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: OUT + '/' + n + '.png' }); };
  const rectOf = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
  const fill = async (p, n) => { for (let k = 0; k < n; k++) { await p.evaluate(() => { const t = document.querySelector('button.item:not(:disabled):not([data-item^="apple"])'); if (t) t.click(); }); await p.waitForTimeout(90); await p.evaluate(() => { const s = document.querySelector('.empty'); if (s) (s.closest('button') || s).click(); }); await p.waitForTimeout(140); } };
  const applesIn = async (p) => { const ids = await p.evaluate(() => [...document.querySelectorAll('button.item')].map((x) => x.dataset.item)); for (const it of ids.filter((x) => x.startsWith('apple')).slice(0, 3)) { await p.evaluate((x) => document.querySelector('button.item[data-item="' + x + '"]').click(), it); await p.waitForTimeout(100); await p.evaluate(() => { const s = document.querySelector('.empty'); if (s) (s.closest('button') || s).click(); }); await p.waitForTimeout(160); } };

  // ---- S. the fruit shop scene (phone, upright)
  {
    const p = await open();
    await enter(p, 'math');
    chk('S1 a scene opens over the page: rabbit shopkeeper, name tag, dialogue box, on the right', await p.evaluate(() => { const s = document.getElementById('scene'); return !!s && s.classList.contains('npc-right') && s.querySelector('.dlg-name').textContent === '兔子跳跳' && !!s.querySelector('.dlg-text') && document.body.classList.contains('in-scene'); }));
    chk('S2 the page\'s own places moved into the scene (same ids), the header and the map behind are inert', await p.evaluate(() => ['visual', 'choices', 'feedback', 'roundhud'].every((i) => document.getElementById(i).closest('#scene')) && document.querySelector('header').inert && document.querySelector('main').inert));
    chk('S3 the scene picture of the place (upright one on a phone) is the background, no broken image', await p.evaluate(() => { const bg = document.querySelector('.scene-bg'); return bg.dataset.art === 'scene.fruit-shop.port' && bg.style.backgroundImage.includes('scene.fruit-shop.port') && !document.querySelector('#scene img[src=""]'); }));
    await p.waitForTimeout(1500);
    const s1 = await said(p);
    chk('S4 he greets, asks which level, and (the first scene of the visit) says what the three buttons are; one sentence after the other, no tap', s1.slice(-3).join('|') === '歡迎光臨！我是兔子跳跳。|想做哪一關？點一個。|綠圓箭頭，整段重聽。藍雙箭頭，跳過這段。橘小箭頭，上一句。', s1);
    chk('S5 the box shows the last thing said; the four level buttons are in the middle', (await boxText(p)) === '想做哪一關？點一個。' && (await p.evaluate(() => document.querySelectorAll('#scene-stage .node').length)) === 4);
    await shot(p, 'scene-list-375');
    // the level starts: he says the question; the box shows it; nothing had to be tapped in the dialogue
    await p.click('.node[data-level="math.count.fruit.L1"]'); await p.waitForTimeout(500);
    const s2 = await said(p);
    chk('S6 starting a level: he says the question (the old sentences, unchanged) and the box shows it', s2.includes('兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。') && ['兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。', '碰一張圖卡。'].includes(await boxText(p)), { s2, t: await boxText(p) });
    chk('S7 the pictures to choose from, the places and the done button are in the middle, none of them below the box', await p.evaluate(() => { const d = document.querySelector('.scene-dialog').getBoundingClientRect(); const st = document.getElementById('scene-stage').getBoundingClientRect(); return st.bottom <= d.top + 1 && !!document.querySelector('#scene-stage .item') && !!document.querySelector('#scene-stage .slot, #scene-stage [data-slot]') && !!document.querySelector('#scene-stage #done'); }));
    await shot(p, 'scene-level-375');
    // wrong, then right
    await fill(p, 3);
    await p.evaluate(() => { const d = document.getElementById('done'); if (!d.disabled) d.click(); }); await p.waitForTimeout(700);
    const wrongPose = await pose(p), wrongText = await boxText(p);
    chk('S8 a wrong answer: he looks unsure (pose), says the old wrong sentence aloud, and the box shows the hint', wrongPose === 'wonder' && (await said(p)).includes('嗯？這次還不對喔，再看一下。') && wrongText.includes('先找長得一樣的蘋果。'), { wrongPose, wrongText });
    await p.waitForTimeout(1800);
    await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(500);
    await applesIn(p);
    await p.evaluate(() => document.getElementById('done').click()); await p.waitForTimeout(2300);
    chk('S9 a right answer: he is happy (pose), says the praise and which button to press, the box shows it', (await pose(p)) === 'happy' && (await boxText(p)).includes('碰綠色箭頭') , { pose: await pose(p), t: await boxText(p) });
    chk('S10 the result buttons are in the middle, all in view and above the box', await p.evaluate(() => { const d = document.querySelector('.scene-dialog').getBoundingClientRect(), st = document.getElementById('scene-stage'); const bs = [...document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)')]; return bs.length === 3 && bs.every((x) => { const r = x.getBoundingClientRect(), sr = st.getBoundingClientRect(); return r.bottom <= d.top + 1 && r.top >= sr.top - 1 && r.width >= 72 && r.height >= 88; }); }));
    await shot(p, 'scene-win-375');
    chk('S11 the coin and star counts are in the top bar; the old long line is not', await p.evaluate(() => { const h = document.getElementById('scene-hud'); return !!h.querySelector('.scene-balance .hud-n') && !h.textContent.includes('累計星數'); }));
    // leave
    const top = await rectOf(p, '#scene-top .iconbtn');
    chk('S12 the map button is in the top bar (at least 56 px)', top && top.w >= 56 && top.h >= 56, top);
    await p.click('#scene-top .iconbtn'); await p.waitForTimeout(500);
    chk('S13 leaving puts everything back: no scene, the elements are in the panel in their old order, nothing inert', await p.evaluate(() => !document.getElementById('scene') && !document.body.classList.contains('in-scene') && [...document.getElementById('panel').children].map((e) => e.id).filter(Boolean).join() === 'title,prompt,speak,roundhud,visual,choices,feedback' && !document.querySelector('header').inert && !document.querySelector('main').inert));
    await p.context().close();
  }
  // ---- skip, replay, leave while he talks
  {
    const p = await open();
    await enter(p, 'math');
    await p.evaluate(() => { window.__said.length = 0; });
    await p.evaluate(() => LE.scene.say(['npc.math.intro', 'npc.math.pick'])); await p.waitForTimeout(100);
    await p.click('.dlg-next'); await p.waitForTimeout(100);
    const sk = await said(p);
    chk('T1 the double arrow skips the whole talk: nothing more is said after it, the box keeps its last words', sk.length === 1 && (await p.evaluate(() => !LE.scene.talking())) && !!(await boxText(p)), sk);
    await p.click('.dlg-replay'); await p.waitForTimeout(700);
    chk('T2 the speaker button says all of it again from the first sentence (not only the one on screen)', (await said(p)).slice(-2).join('|') === '歡迎光臨！我是兔子跳跳。|想做哪一關？點一個。' && (await boxText(p)) === '想做哪一關？點一個。', await said(p));
    await p.click('.dlg-prev'); await p.waitForTimeout(100);
    chk('T2b the left arrow goes back one sentence (box and voice)', (await boxText(p)) === '歡迎光臨！我是兔子跳跳。' && (await said(p)).slice(-1)[0] === '歡迎光臨！我是兔子跳跳。', { t: await boxText(p), s: await said(p) });
    await p.waitForTimeout(900);
    await p.click('.dlg-prev'); await p.click('.dlg-prev'); await p.waitForTimeout(100);
    chk('T2c on the first sentence the left arrow says it again, it does not go anywhere else', (await boxText(p)) === '歡迎光臨！我是兔子跳跳。');
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__ends = 0; LE.scene.say(['npc.math.intro', 'npc.math.pick'], () => { window.__ends++; }, true); });
    await p.waitForTimeout(1500);
    chk('T2d he finishes: the page hears it once and the box keeps the last sentence', (await p.evaluate(() => window.__ends)) === 1 && (await boxText(p)) === '想做哪一關？點一個。');
    await p.click('.dlg-prev'); await p.waitForTimeout(1200);
    chk('T2e after the end the left arrow runs the sentences again, but the page is not told "finished" a second time', (await p.evaluate(() => window.__ends)) === 1 && (await boxText(p)) === '想做哪一關？點一個。' && (await said(p)).slice(-2).join('|') === '歡迎光臨！我是兔子跳跳。|想做哪一關？點一個。', await said(p));
    await p.click('.dlg-replay'); await p.waitForTimeout(100);
    chk('T2f the speaker from the very first sentence, even after the end', (await boxText(p)) === '歡迎光臨！我是兔子跳跳。');
    await p.waitForTimeout(1200);
    // pick without waiting for him to finish: the page must not need the dialogue
    await p.evaluate(() => LE.scene.say(['npc.math.intro', 'npc.math.pick']));
    await p.click('.node[data-level="math.count.fruit.L1"]'); await p.waitForTimeout(1500);
    const sa = await said(p);
    chk('T3 tapping a level while he is still talking starts it; his old sentences do not come back', ['兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。', '碰一張圖卡。'].includes(await boxText(p)) && (() => { const all = [...sa]; const q = all.indexOf('兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。'); return q >= 0 && !all.slice(q).includes('想做哪一關？點一個。'); })(), { t: await boxText(p), s: (await said(p)).slice(-3) });
    await p.evaluate(() => { window.__said.length = 0; LE.scene.say(['npc.math.intro', 'npc.math.pick']); });
    await p.click('#scene-top .iconbtn'); await p.waitForTimeout(1500);
    chk('T4 leaving while he talks: he stops, nothing is said after, no scene, no error', !(await p.evaluate(() => !!document.getElementById('scene'))) && (await said(p)).length <= 1, await said(p));
    await p.context().close();
  }
  // ---- no voice at all (the device cannot speak): the box paces itself; leaving the page's line must stop his old lines
  {
    const p = await open({ nospeech: true });
    await enter(p, 'math');
    await p.evaluate(() => LE.scene.say(['npc.math.intro', 'npc.math.pick'])); await p.waitForTimeout(100);
    await p.click('.node[data-level="math.count.fruit.L1"]'); await p.waitForTimeout(6500);
    chk('T5 no voice: starting a level while he is in his first line, the box keeps the question and his old second line never comes', ['兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。', '碰一張圖卡。'].includes(await boxText(p)), await boxText(p));
    await p.evaluate(() => play('math.count.fruit.L1')); await p.waitForTimeout(500);
    await p.evaluate(() => fail()); await p.waitForTimeout(400);
    chk('T6 three different wrong answers (the comfort panel): he looks unsure and the box says the encouragement', (await pose(p)) === 'wonder' && (await boxText(p)).includes('沒關係'), { pose: await pose(p), t: await boxText(p) });
    await p.context().close();
  }
  // ---- the skip button is not there when there is nothing to skip, and never covers a face
  for (const [vw, vh] of [[390, 844], [568, 320], [1280, 800]]) {
    const p = await open({ w: vw, h: vh });
    await enter(p, 'math');
    await p.evaluate(() => LE.scene.say(['npc.math.intro', 'npc.math.pick'])); await p.waitForTimeout(150);
    const geo = () => p.evaluate(() => { const nx = document.querySelector('.dlg-next'), rp = document.querySelector('.dlg-replay'), img = document.querySelector('.scene-npc img'), q = (e) => e.getBoundingClientRect();
      const n = q(nx), r = q(rp), f = img ? q(img) : null, face = f ? { l: f.left, r: f.right, t: f.top, b: f.top + f.height * 0.4 } : null;
      const hit = face && getComputedStyle(nx).visibility !== 'hidden' ? !(n.right < face.l || n.left > face.r || n.bottom < face.t || n.top > face.b) : false;
      return { vis: getComputedStyle(nx).visibility, rx: Math.round(r.left), ry: Math.round(r.top), nx: Math.round(n.left), onFace: hit }; });
    const talk = await geo();
    chk(vw + 'x' + vh + ' V1 while he talks the double arrow is shown and covers no face', talk.vis === 'visible' && !talk.onFace, talk);
    await p.evaluate(() => LE.scene.hush()); await p.waitForTimeout(200);
    const rest = await geo();
    chk(vw + 'x' + vh + ' V2 when nothing is said it is not there at all (hidden, no touch) and the green arrow did not move', rest.vis === 'hidden' && rest.rx === talk.rx && rest.ry === talk.ry && rest.nx === talk.nx, { talk, rest });
    await p.context().close();
  }

  // ---- the idle reminder, buttons sizes, other places
  {
    const p = await open();
    await enter(p, 'math'); await p.waitForTimeout(1500); await p.evaluate(() => { window.__said.length = 0; });
    await p.waitForTimeout(8600);
    chk('U1 8 seconds of quiet in the list of levels: nothing is said again (a choosing screen is calm; check-calm-voice waits 31 s)', (await said(p)).length === 0, await said(p));
    const sizes = await p.evaluate(() => ['.dlg-prev', '.dlg-replay', '.dlg-next'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
    chk('U2 the replay and the skip button are at least 48 x 48 (the small left arrow may stay small, at least 36)', sizes.length === 3 && sizes.slice(1).every(([w, h]) => w >= 48 && h >= 48) && sizes[0][0] >= 36, sizes);
    const hit = await p.evaluate(() => { const e = document.querySelector('.dlg-prev'), r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; return [[-23, 0], [23, 0], [0, -23], [0, 23]].map(([dx, dy]) => { const t = document.elementFromPoint(cx + dx, cy + dy); return !!t && (t === e || e.contains(t)); }); });
    chk('U2b a finger can hit a 48 x 48 square around the small left arrow (23 px each way from its centre)', hit.every(Boolean), hit);
    await p.evaluate(() => welcome()); await p.waitForTimeout(300);
    await enter(p, 'logic'); await p.waitForTimeout(1500);
    chk('U3 the forest: the fox stands on the left and says his own welcome', await p.evaluate(() => document.getElementById('scene').classList.contains('npc-left') && document.querySelector('.dlg-name').textContent === '狐狸橘尾') && (await said(p)).slice(-2).join('|') === '歡迎來到智慧森林！我是狐狸橘尾。|想做哪一關？點一個。', await said(p));
    await p.evaluate(() => welcome()); await p.waitForTimeout(300);
    await enter(p, 'story'); await p.waitForTimeout(1500);
    chk('U4 the story house: the bear asks "今天聽哪個故事？" and the three stories are in the middle', (await boxText(p)) === '今天聽哪個故事？點一個。' && (await p.evaluate(() => document.querySelectorAll('#scene-stage .taskrow').length)) === 3, await boxText(p));
    await shot(p, 'scene-story-375');
    await p.context().close();
  }
  // ---- wide screens
  for (const [w, h, n] of [[768, 1024, '768'], [1024, 768, '1024']]) {
    const p = await open({ w, h });
    await enter(p, 'math'); await p.click('.node[data-level="math.count.fruit.L1"]'); await p.waitForTimeout(500);
    const ok = await p.evaluate(() => { const d = document.querySelector('.scene-dialog').getBoundingClientRect(), st = document.getElementById('scene-stage').getBoundingClientRect(); return st.bottom <= d.top + 1 && d.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; });
    chk('V ' + n + ' the box is inside the screen, the middle is above it, nothing scrolls sideways', ok);
    await shot(p, 'scene-level-' + n);
    await p.context().close();
  }
  // ---- an answer screen fits one screen on a phone: no scrolling, no big board, the replay speaker is a small picture on its card, one sentence in a one-or-two-line box
  for (const [w, h] of [[375, 667], [390, 844], [320, 568]]) {
    for (const [pl, lv] of [['math', 'math.count.fruit.L1'], ['math', 'math.count.fruit.L3'], ['logic', 'logic.pattern.abab.L1'], ['story', 'story.sequence.wash-hands.L1']]) {
      const p = await open({ w, h });
      await enter(p, pl); await p.evaluate((l) => play(l), lv); await p.waitForTimeout(1800);
      const m = await p.evaluate(() => {
        const st = document.getElementById('scene-stage'), d = document.querySelector('.scene-dialog').getBoundingClientRect();
        const opts = [...document.querySelectorAll('#choices .opt')];
        const rp = [...document.querySelectorAll('#choices .opt .replay')].map((r) => getComputedStyle(r).position);
        const vis = document.getElementById('visual'), ch = document.getElementById('choices');
        const text = document.querySelector('.dlg-text').textContent;
        return { over: st.scrollHeight - st.clientHeight, dh: Math.round(d.height), cards: opts.length, rpAbs: rp.every((x) => x === 'absolute') || document.body.classList.contains('card-big'),   // (big picture cards put the speaker under the picture)
           board: getComputedStyle(vis).backgroundColor + '|' + getComputedStyle(ch).backgroundColor, text, done: !!document.getElementById('done') && document.getElementById('done').getBoundingClientRect().right <= innerWidth + 1 };
      });
      chk('V3 ' + w + 'x' + h + ' ' + lv + ': the answer screen needs no scrolling', m.over <= 0, m.over);
      chk('V3 ' + w + 'x' + h + ' ' + lv + ': the box is at most 120 px high and shows one sentence; the speakers sit on their cards; no board behind the content', m.dh <= 120 && m.rpAbs && /rgba\(0, 0, 0, 0\)\|rgba\(0, 0, 0, 0\)/.test(m.board) && !/。.*。/.test(m.text.replace(/。$/, '。')) , m);
      await p.context().close();
    }
  }
  // ---- reduced motion, old pages, hooks
  {
    const p = await open({ reduce: true });
    await enter(p, 'math');
    chk('W1 reduced motion: the scene does not fade in', await p.evaluate(() => getComputedStyle(document.getElementById('scene')).animationName === 'none' || parseFloat(getComputedStyle(document.getElementById('scene')).animationDuration) < 0.01));
    await p.context().close();
  }
  {
    const p = await open({ query: '?scene=off' });
    await enter(p, 'math'); await p.waitForTimeout(400);
    chk('W2 ?scene=off: the old page, no scene', await p.evaluate(() => !document.getElementById('scene') && document.getElementById('title').textContent === '兔子的水果商店' && !!document.querySelector('#visual .taskrow')));
    await p.context().close();
  }
  {   // a reward drawn into the scene before the buttons come (what explorer-b's gems will use)
    const p = await open();
    await p.evaluate(() => { window.__hook = []; LE.sceneHooks.onTaskComplete = ((info) => { window.__hook.push([info.taskId, info.area, info.npcId, !!info.container && info.container.id, !!info.result && info.result.settled === true, info.narrated]); info.container.textContent = 'GEM'; return new Promise((res) => { window.__finish = res; }); }); });
    await enter(p, 'math'); await p.click('.node[data-level="math.count.fruit.L1"]'); await p.waitForTimeout(500);
    await applesIn(p); await p.evaluate(() => document.getElementById('done').click()); await p.waitForTimeout(2400);
    chk('X1 the reward hook is called once for a settled win (not only for a certificate), with the task, the place, the character, the container in the middle, the settled result and narrated=false', JSON.stringify(await p.evaluate(() => window.__hook)) === JSON.stringify([['math.count.fruit', 'math', 'rabbit', 'scene-reward', true, false]]), await p.evaluate(() => window.__hook));
    chk('X2 while the reward shows the result buttons wait (none yet)', (await p.evaluate(() => document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length)) === 0 && (await p.evaluate(() => document.getElementById('scene-reward').textContent)) === 'GEM');
    await p.evaluate(() => window.__finish()); await p.waitForTimeout(400);
    chk('X3 when the reward ends the buttons come', (await p.evaluate(() => document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length)) === 3);
    await p.context().close();
    const q = await open();
    await q.evaluate(() => { LE.sceneHooks.onTaskComplete = () => new Promise(() => {}); });
    await enter(q, 'math'); await q.click('.node[data-level="math.count.fruit.L1"]'); await q.waitForTimeout(500);
    await applesIn(q); await q.evaluate(() => document.getElementById('done').click()); await q.waitForTimeout(2400);
    const early = await q.evaluate(() => document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length);
    await q.waitForTimeout(4200);
    chk('X4 a reward that never ends cannot lock the page: the buttons come after at most 4 seconds', early === 0 && (await q.evaluate(() => document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length)) === 3, early);
    await q.context().close();
    const r = await open();
    await enter(r, 'math'); await r.click('.node[data-level="math.count.fruit.L1"]'); await r.waitForTimeout(500);
    await applesIn(r); await r.evaluate(() => document.getElementById('done').click()); await r.waitForTimeout(2300);
    chk('X5 no hook registered: the buttons come at once, as before', (await r.evaluate(() => document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length)) === 3 && !(await r.evaluate(() => !!document.getElementById('scene-reward'))));
    await r.context().close();
  }
  {   // the real gem (gems-ui.js): the other three levels of the task done, then a win gives the gem; the scene shows it before the buttons
    const L = {}; ['L2', 'L3', 'L4'].forEach((k) => { L['math.count.fruit.' + k] = { bestStars: 1, coinsEarned: 1 }; });
    const p = await open({ seed: JSON.stringify(Object.assign(JSON.parse(SAVE), { levels: L })) });
    await enter(p, 'math'); await p.click('.node[data-level="math.count.fruit.L1"]'); await p.waitForTimeout(500);
    await applesIn(p); await p.evaluate(() => { window.__said.length = 0; document.getElementById('done').click(); }); await p.waitForTimeout(900);
    const early = await p.evaluate(() => ({ gem: !!document.querySelector('#scene-reward .gembig'), btn: document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length, said: window.__said.slice() }));
    chk('X6 a win that gives a gem: the gem shows in the middle first, the buttons wait, the gem sentence is said once', early.gem && early.btn === 0 && early.said.filter((t) => t === '你得到了數學寶石！').length === 1, early);
    await p.waitForTimeout(2500);
    chk('X7 then the gem is gone from the middle, the buttons come, and the gem was not shown twice', (await p.evaluate(() => document.querySelectorAll('#scene-stage .iconbtn:not(.ib-map)').length)) === 3 && (await said(p)).filter((t) => t === '你得到了數學寶石！').length === 1);
    await p.context().close();
  }
  // ---- a picture that is there is used; one that cannot load leaves no hole
  {
    const p = await open();
    await p.route('**/assets/art/manifest.js', async (route) => {
      const res = await route.fetch(); let body = await res.text();
      body += '\n;(function(){var f=window.LE.art.files;f["scene.fruit-shop.port"]={file:"assets/art/icons/icon.ui-map.webp",w:192,h:192};f["npc.rabbit.talk"]={file:"assets/art/nope-404.webp",w:192,h:192};})();';
      await route.fulfill({ response: res, body, headers: Object.assign({}, res.headers(), { 'content-length': String(Buffer.byteLength(body)) }) });
    });
    await p.reload(); await p.waitForTimeout(700);
    await enter(p, 'math'); await p.waitForTimeout(1200);
    chk('Y1 a background picture is used (upright screen: the upright one)', await p.evaluate(() => document.querySelector('.scene-bg').dataset.art === 'scene.fruit-shop.port' && document.querySelector('.scene-bg').style.backgroundImage.includes('icon.ui-map')));
    const y2 = await p.evaluate(() => ({ npc: document.querySelector('.scene-npc').innerHTML.slice(0, 150), face: document.querySelector('.dlg-face').innerHTML.slice(0, 100) })); chk('Y2 a character picture that cannot load is removed (no broken image icon); the box still has his face', !y2.npc.includes('<img') && y2.face.includes('<img'), y2);
    await p.context().close();
  }

  chk('no page error and no console error (404 of the one picture I broke on purpose excepted)', errs.filter((e) => !/nope-404|404|Failed to load resource/.test(e)).length === 0, errs.slice(0, 5));
  await b.close();
  console.log('\nPASS ' + pass + '  FAIL ' + fail);
  process.exit(fail ? 1 : 0);
})();
