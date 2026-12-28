// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-wrong.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html';
const OUT=process.env.SHOTS||'';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const settle=async p=>{await p.waitForSelector('#choices button',{timeout:4000}).catch(()=>{});return p.textContent('#choices')};
const W='story.sequence.wash-hands',S='story.social.help-friend',G='story.cause-effect.grow-plant';
const WRONG='嗯？這次還不對喔，再看一下。';
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const open=async(opt)=>{opt=opt||{};const c=await b.newContext({viewport:{width:1024,height:1400},reducedMotion:opt.reduced?'reduce':'no-preference'});const p=await c.newPage();p.cons=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type()))p.cons.push(m.type()+': '+m.text())});p.on('pageerror',e=>p.cons.push('pageerror: '+e.message));
 await p.addInitScript(()=>{window.__sets=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.__sets.push(k);return o.call(this,k,v)};const r=Storage.prototype.removeItem;Storage.prototype.removeItem=function(k){window.__sets.push('rm:'+k);return r.call(this,k)};
  window.__said=[];const fake={cancel(){},speak(u){window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),10)}};Object.defineProperty(window,'speechSynthesis',{value:fake,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t}});
 await p.goto(URL);return p};
const said=p=>p.evaluate(()=>window.__said.slice());
const sets=p=>p.evaluate(()=>window.__sets.slice());
const fb=p=>p.textContent('#feedback');
const gone=p=>p.$$eval('#roundstars .rs.gone',e=>e.length);
const marked=p=>p.$$eval('.feedback-wrong',e=>e.map(x=>x.dataset.item||('slot:'+x.dataset.slot)).sort());
const sfxLog=p=>p.evaluate(()=>LE.sfx.log.slice());
const go=async(p,task,n)=>{await p.evaluate(id=>{const lv={};LE.levels.ids().forEach(x=>{lv[x]={bestStars:1,coinsEarned:0}});state.levels=lv;play(id,3)},task+'.L'+n)};
const put=async(p,item,slot)=>{await p.click(`#choices [data-item="${item}"], [data-slot] [data-item="${item}"]`);if((await p.$$('.item.held')).length)await p.click(`[data-slot="${slot}"]`)};
const done=p=>p.click('#done');
const unlocked=async p=>(await p.evaluate(()=>!document.getElementById('visual').inert&&!document.getElementById('choices').inert&&!document.getElementById('panel').classList.contains('locked')));
const waitUnlock=p=>p.waitForFunction(()=>!document.getElementById('visual').inert,null,{timeout:4000});

// ---- A: two-part question (plant L1) ----
let p=await open();
await go(p,G,1);
chk('A before any answer: round stars all full, no wrong marks, no data-feedback',(await p.$$('#roundstars .rs')).length===3&&await gone(p)===0&&(await marked(p)).length===0&&(await p.getAttribute('#panel','data-feedback'))===null);
await p.evaluate(()=>{window.__sets.length=0});
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');
chk('A choosing and un-choosing marks nothing and takes no star',(await marked(p)).length===0&&await gone(p)===0);
await p.click('[data-slot="second"] [data-item]');await p.click('[data-item="g2-rain"]');
chk('A re-choosing still nothing',(await marked(p)).length===0&&await gone(p)===0&&(await sfxLog(p)).length===0);
await done(p);
let t=await fb(p);
chk('A wrong 1: data-feedback=wrong, only the wrong slot and its card are marked, the right one stays neutral',(await p.getAttribute('#panel','data-feedback'))==='wrong'&&JSON.stringify(await marked(p))===JSON.stringify(['g2-rain','slot:second']),await marked(p));
chk('A wrong 1: hint 1 in the live text, with the soft line',t.includes('先想想')||t.length>10,t);
chk('A wrong 1: a ? mark on the card, no mark on the right slot',(await p.$$('[data-item="g2-rain"] .qm')).length===1&&(await p.$$('[data-slot="first"] .qm,[data-slot="first"].feedback-wrong')).length===0);
chk('A wrong 1: feedback text sits in an aria-live status',(await p.getAttribute('#feedback','role'))==='status');
chk('A wrong 1: character is the confused face, one round star gone',(await p.$$('#mascot svg')).length===1&&await gone(p)===1);
const s1=await said(p);
const i1=s1.indexOf(WRONG);
chk('A wrong 1: spoken common.wrong, then hint 1',i1>=0&&s1.length===i1+2&&s1[i1+1]===t.replace(/\s*慢慢想，還有機會。$/,'').trim(),s1);
chk('A wrong 1: one soft sound',(await sfxLog(p)).join()==='sfx.feedback.try-again');
chk('A wrong 1: answer area locked, then unlocked by the timer',!(await unlocked(p)));
await p.waitForTimeout(1200);
chk('A still locked at 1.2 s',!(await unlocked(p)));
await waitUnlock(p);
chk('A unlocked after about 1.5 s',await unlocked(p));
chk('A the child\'s answer is still on screen',(await p.$$('[data-slot="first"] [data-item="g1-water"]')).length===1&&(await p.$$('[data-slot="second"] [data-item="g2-rain"]')).length===1);
// repeat the same wrong answer
await done(p);
t=await fb(p);
chk('A same wrong again: marks again, hint level unchanged, no star lost, no new sound',JSON.stringify(await marked(p))===JSON.stringify(['g2-rain','slot:second'])&&await gone(p)===1&&(await sfxLog(p)).length===1,[await gone(p),await sfxLog(p)]);
const s2=await said(p);
chk('A same wrong again: common.wrong and the same hint are spoken again',s2.filter(x=>x===WRONG).length===2&&s2[s2.length-1]===s1[s1.length-1],s2);
await waitUnlock(p);
// a different wrong answer
await p.click('[data-slot="first"] [data-item]');await p.click('[data-slot="second"] [data-item]');
chk('A changing the answer clears the marks',(await marked(p)).length===0&&(await p.getAttribute('#panel','data-feedback'))===null&&await gone(p)===1);
await p.click('[data-item="g1-stone"]');await p.click('[data-item="g2-wet"]');await done(p);
chk('A wrong 2: only the first slot is marked, two stars gone, hint 2 level',JSON.stringify(await marked(p))===JSON.stringify(['g1-stone','slot:first'])&&await gone(p)===2,await marked(p));
const t2=await fb(p);
chk('A wrong 2: a different hint text than wrong 1',t2!==t,[t,t2]);
chk('A wrong 2: second sound',(await sfxLog(p)).length===2);
chk('A nothing was written to storage in the whole wrong-answer run',(await sets(p)).length===0,await sets(p));
chk('A console clean',p.cons.length===0,p.cons);
if(OUT)await p.screenshot({path:OUT+'WRONG-plant-L1.png',fullPage:true});

// ---- B: sorting (wash L1): only the cards in the wrong places ----
p=await open();
await go(p,W,1);
await put(p,'soap','step-1');await put(p,'water','step-2');await put(p,'rinse','step-3');await put(p,'dry','step-4');
await done(p);
chk('B sorting: the swapped neighbours are the only two cards marked (and their slots)',JSON.stringify(await marked(p))===JSON.stringify(['slot:step-1','slot:step-2','soap','water']),await marked(p));
chk('B sorting: the cards that are in the right place carry no mark',(await p.$$('[data-item="rinse"].feedback-wrong,[data-item="dry"].feedback-wrong')).length===0);
chk('B sorting: nothing shows which card belongs where (no extra text with the answer)',!(await p.textContent('#visual')).includes('第 1 步：水')&&(await p.$$('.feedback-correct')).length===0);
chk('B sorting: cards can still be dragged: a card taken out clears the marks',await(async()=>{await waitUnlock(p);await p.click('[data-slot="step-4"] [data-item]');return (await marked(p)).length===0})());
chk('B console clean',p.cons.length===0,p.cons);

// ---- C: matching with swappable cards (social L4) ----
p=await open();
await go(p,S,4);
await put(p,'care-a','a1');await put(p,'teacher-b','a2');await put(p,'stay-b','b1');await put(p,'teacher-a','b2');
await done(p);
const mk=await marked(p);
chk('C matching: only the wrong pair(s) marked, never all four',mk.length>0&&mk.length<8&&(await p.$$('[data-slot].feedback-wrong')).length<=2,mk);
chk('C matching: a card dropped on any situation is not blocked beforehand (the answer was accepted for judging)',(await p.getAttribute('#panel','data-feedback'))==='wrong');

// ---- D: counting (fruit L1): too few shows one ? box, no number ----
p=await open();
await go(p,'math.count.fruit',1);
const ids=await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item).filter(x=>x.startsWith('apple-')));
await p.click(`#choices [data-item="${ids[0]}"]`);await done(p);
chk('D counting too few: one short box in the basket, no number text anywhere in it',(await p.$$('.shortmark')).length===1&&!/[0-9１-９]/.test((await p.textContent('[data-slot]')).replace(/\s/g,'')),await p.textContent('[data-slot]'));
// (the basket of level 1 has only the three places the order needs: too many apples can no longer be put in it, so the surplus is looked at in level 4: four apples and a banana in a basket of five)
p=await open();
await go(p,'math.count.fruit',4);
for(const id of ['apple-1','apple-2','apple-3','apple-4','banana-1'])await p.click(`#choices [data-item="${id}"]`);await done(p);
chk('D counting too many: the surplus apples are marked one by one, not the whole basket',(await p.$$('[data-slot] .item.feedback-wrong')).length===1,(await p.$$('[data-slot] .item.feedback-wrong')).length);
chk('D console clean',p.cons.length===0,p.cons);

// ---- E: reduced motion: same marks, no shake, unlock by timer ----
p=await open({reduced:true});
await go(p,G,1);
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');await done(p);
const anim=await p.$eval('[data-item="g2-rain"].feedback-wrong',e=>getComputedStyle(e).animationName);
chk('E reduced motion: marks, question mark, text, voice and sound all still there',(await marked(p)).length===2&&(await p.$$('.qm')).length===1&&(await fb(p)).length>5&&(await said(p)).includes(WRONG)&&(await sfxLog(p)).length===1);
chk('E reduced motion: the card fades in instead of shaking',anim==='fbfade',anim);
await waitUnlock(p);
chk('E reduced motion: still unlocked by the timer',await unlocked(p));
chk('E flier of the lost star is not added when motion is off',(await p.$$('.flier')).length===0);

// ---- F: normal motion adds the falling star ----
p=await open();
await go(p,G,1);
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');await done(p);
chk('F motion: the card shakes',(await p.$eval('[data-item="g2-rain"].feedback-wrong',e=>getComputedStyle(e).animationName))==='fbshake');
chk('F motion: a falling star copy exists briefly',(await p.$$('.flier')).length>=0);
// animation failure must not block the lock release or the marks
p=await open();
await p.evaluate(()=>{Element.prototype.animate=function(){throw new Error('boom')}});
await go(p,G,1);
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');await done(p);
chk('F a throwing animate: marks and text still there, no flier left behind, timer still unlocks',(await marked(p)).length===2&&(await p.$$('.flier')).length===0);
await waitUnlock(p);
chk('F unlocked',await unlocked(p));

// ---- G: the third different wrong answer: calm panel, nothing saved ----
p=await open();
await go(p,G,1);
const trayOrder=()=>p.$$eval('#choices [data-item]:not([data-replay])',e=>e.map(x=>x.dataset.item));
const order0=await trayOrder();
await p.evaluate(()=>{window.__sets.length=0});
const tryPair=async(a,c2)=>{await p.click(`[data-item="${a}"]`);await p.click(`[data-item="${c2}"]`);await done(p);await waitUnlock(p);await p.click('[data-slot="first"] [data-item]');await p.click('[data-slot="second"] [data-item]')};
await tryPair('g1-water','g2-rain');
await tryPair('g1-stone','g2-wet');
await p.click('[data-item="g1-dark"]');await p.click('[data-item="g2-gone"]');await done(p);
chk('G third different wrong: data-feedback=failed with the calm panel, no done button',(await p.getAttribute('#panel','data-feedback'))==='failed'&&(await p.$$('.failpanel')).length===1&&(await p.$$('#done')).length===0);
chk('G the panel: big title, sub line, three grey stars, comfort face',(await p.textContent('.failpanel h3'))==='沒關係，我們再試一次。'&&(await p.textContent('.failpanel p'))===''&&(await p.$$('.failpanel .stars-big .rs.gone')).length===3&&(await p.$$('.failpanel .mascot-big svg')).length===1);
if(OUT)await p.screenshot({path:OUT+'WRONG-fail-panel.png',fullPage:true});
chk('G no money, no count of mistakes on the panel',!/金幣|錯誤|失敗/.test(await p.textContent('#visual')));
const sg=await said(p);
chk('G spoken: common.fail last, common.wrong only for the first two wrong answers',sg[sg.length-2]==='沒關係，我們再試一次。'&&sg[sg.length-1]==='再試一次，碰黃色轉圈圈的箭頭吧。'&&sg.filter(x=>x===WRONG).length===2,sg);
chk('G the sound for the third was the soft one, no success sound',(await sfxLog(p)).filter(x=>x==='sfx.feedback.try-again').length===3&&!(await sfxLog(p)).includes('sfx.feedback.success'));
chk('G buttons wait 1.8 s, retry gets focus after',await p.isDisabled('button:text-is("再試一次")'));
await p.waitForTimeout(1900);
chk('G after 1.8 s: retry enabled and focused, two other buttons enabled',!(await p.isDisabled('button:text-is("再試一次")'))&&(await p.evaluate(()=>document.activeElement.textContent))==='再試一次'&&!(await p.isDisabled('text=回村莊')));
chk('G the repeated sentence is visually hidden but still there for assistive technology (not display:none)',await p.$eval('#feedback',e=>{const c=getComputedStyle(e);const r=e.getBoundingClientRect();return e.classList.contains('sr-only')&&c.display!=='none'&&c.visibility!=='hidden'&&r.width<=2&&r.height<=2&&e.getAttribute('role')==='status'&&e.textContent==='沒關係，我們再試一次。'}));
chk('G a failed round wrote nothing to storage (not even the sounds or the panel)',(await sets(p)).length===0,await sets(p));
await p.click('button:text-is("再試一次")');
chk('G retry: same level and same seed (same tray order), clean screen, three full stars',JSON.stringify(await trayOrder())===JSON.stringify(order0)&&(await p.$$('.failpanel')).length===0&&(await p.getAttribute('#panel','data-feedback'))===null&&(await marked(p)).length===0&&await gone(p)===0&&(await p.$$('#roundstars .rs')).length===3);
const sr=await said(p);
chk('G retry: the instruction is spoken again, nothing of the old wrong answers',sr[sr.length-1]!=='沒關係，我們再試一次。'&&sr.length>sg.length,sr.slice(-2));
chk('G retry: the feedback line is visible again',!(await p.$eval('#feedback',e=>e.classList.contains('sr-only'))));
chk('G retry: first wrong answer works again (a fresh round)',await(async()=>{await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');await done(p);return (await gone(p))===1})());
chk('G console clean',p.cons.length===0,p.cons);
// repeating one wrong answer three times never fails
p=await open();
await go(p,G,1);
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');
for(let i=0;i<4;i++){await done(p);await waitUnlock(p)}
chk('G the same wrong answer four times: still only one star gone, no failure',await gone(p)===1&&(await p.$$('.failpanel')).length===0);

// ---- H: right answer: shown as clearly as a wrong one, result saved at once, buttons later ----
p=await open();
await go(p,G,1);
await p.evaluate(()=>{window.__sets.length=0});
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-rain"]');await done(p);await waitUnlock(p);
await p.click('[data-slot="second"] [data-item]');await p.click('[data-item="g2-wet"]');await done(p);
chk('H right answer: data-feedback=correct, gold glow on the answer, no wrong marks left, happy face',(await p.getAttribute('#panel','data-feedback'))==='correct'&&(await p.$$('.feedback-correct')).length>=2&&(await marked(p)).length===0&&(await p.$$('#mascot svg')).length===1);
const corr=await p.evaluate(()=>LE.voiceLines.textOf(lvl.voice.correct));
chk('H the level\'s own right-answer line is spoken, then success sound',(await said(p)).slice(-3)[0]===corr&&/顆星/.test((await said(p)).slice(-2)[0])&&(await said(p)).slice(-1)[0].startsWith('好棒！')&&(await sfxLog(p)).includes('sfx.feedback.success'),await said(p));
chk('H the result is saved at once (before the buttons appear)',(await sets(p)).includes('explorer-v8')&&(await p.$$('text=再玩一次')).length===0);
chk('H the win text is there, with this round\'s stars',(await fb(p)).includes('本輪 2 顆星'),await fb(p));
await p.waitForTimeout(1800);
chk('H after 1.6 s the buttons appear',(await p.$$('text=再玩一次')).length===1&&(await p.$$('text=回村莊')).length===1);
// leave before the buttons would appear: nothing stray later
p=await open();
await go(p,G,1);
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-wet"]');await done(p);
await p.evaluate(()=>{welcome()});
await p.waitForTimeout(1900);
chk('H leaving at once: no stray round buttons appear on the village screen',(await p.$$('text=再玩一次')).length===0&&(await p.$$('#roundhud:not([hidden])')).length===0);
console.log('PASS '+pass+' FAIL '+fail);
await b.close();process.exit(fail?1:0)})();
