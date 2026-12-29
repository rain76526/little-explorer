// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-story.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html?scene=off';
const OUT=process.env.SHOTS||'';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const settle=async p=>{await p.waitForSelector('#choices button',{timeout:4000}).catch(()=>{});return p.textContent('#choices')};
const W='story.sequence.wash-hands',S='story.social.help-friend',G='story.cause-effect.grow-plant';
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // force: the picked place wiggles, so it is never "stable"
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const open=async(seed,opt)=>{opt=opt||{};const c=await b.newContext({viewport:opt.vp||{width:1024,height:1400},hasTouch:!!opt.touch});const p=await c.newPage();p.cons=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type()))p.cons.push(m.type()+': '+m.text())});p.on('pageerror',e=>p.cons.push('pageerror: '+e.message));
 await p.addInitScript(({seed})=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');for(const [k,v] of Object.entries(seed||{}))localStorage.setItem(k,v)}
  window.__sets=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.__sets.push(k);return o.call(this,k,v)};
  window.__said=[];const fake={cancel(){},speak(u){window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)}};Object.defineProperty(window,'speechSynthesis',{value:fake,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t}},{seed});
 await p.goto(URL);return p};
const J=async(p,k)=>JSON.parse(await p.evaluate(k=>(k==='explorer-v4'?localStorage.getItem('explorer-v9'):null)??localStorage.getItem(k),k)); // the head key is explorer-v8 now; an unsaved seed is still read from its v4 key
const sets=p=>p.evaluate(()=>window.__sets.filter(k=>k!=='__seeded'));
const said=p=>p.evaluate(()=>window.__said.slice());
const fb=p=>p.textContent('#feedback');
const noErr=(n,p)=>chk(n+' console clean',p.cons.length===0,p.cons);
const inSlot=(p,slot)=>p.$$eval(`[data-slot="${slot}"] [data-item]`,e=>e.map(x=>x.dataset.item));
const tray=p=>p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item));
// pick a card up and put it on a slot (when it has a single place to go it goes there by itself)
const put=async(p,item,slot)=>{await p.click(`#choices [data-item="${item}"], [data-slot] [data-item="${item}"]`);if((await p.$$('.item.held')).length)await p.click(`[data-slot="${slot}"]`)};
const sortIt=async(p,kinds,prefix)=>{for(let i=0;i<kinds.length;i++)await put(p,kinds[i],(prefix||'step-')+(i+1))};
const done=p=>p.click('#done');
const go=async(p,task,n)=>{await enterPlace(p, '[data-place=story]');await p.click(`[data-level="${task}.L${n}"]`)};
const next=p=>p.click('text=下一關');
const v4=lv=>JSON.stringify({schemaVersion:4,coins:0,stars:0,records:[],furniture:[],levels:lv,certificates:[],placements:{},migration:null});

// ---- A: area list ----
let p=await open({});
await enterPlace(p, '[data-place=story]');
chk('A three tasks, 12 nodes, only the three level 1s open',(await p.$$('.taskrow')).length===3&&(await p.$$('.node')).length===12&&(await p.$$('.node:not([disabled])')).length===3);

// ---- B: wash hands L1-L4 ----
await p.click(`[data-level="${W}.L1"]`);
chk('B L1: four position slots numbered, four cards, done disabled with reason',(await p.$$('[data-slot]')).length===4&&(await tray(p)).length===4&&await p.isDisabled('#done')&&(await p.textContent('#why')).includes('還要放 4 張'),await p.textContent('#why'));
chk('B L1 instruction spoken',(await said(p)).includes('小熊要吃點心。請排出洗手的四個步驟，排好了就按綠色的勾勾。'));
await p.evaluate(()=>{window.__sets.length=0});
const before=await p.evaluate(()=>(localStorage.getItem('explorer-v9')??localStorage.getItem('explorer-v4')));
await sortIt(p,['soap','water','rinse','dry']);
await done(p);
chk('B L1 wrong order: hint 1, cards stay put',(await fb(p)).includes('先找開始的動作')&&(await inSlot(p,'step-1')).join()==='soap',await fb(p));
await p.click('[data-slot="step-4"] [data-item]');
chk('B L1 taking a card out is free and blocks done again',await p.isDisabled('#done')&&(await tray(p)).includes('dry'));
await sortIt(p,['dry'].slice(0,0));
// build a second different wrong order and a third to fail
for(const k of ['step-1','step-2','step-3'])await p.click(`[data-slot="${k}"] [data-item]`);
await sortIt(p,['dry','soap','water','rinse']);await done(p);
chk('B L1 second different wrong order: hint 2',(await fb(p)).includes('肥皂要在水後面，擦乾要最後'),await fb(p));
for(const s of ['step-1','step-2','step-3','step-4'])await p.click(`[data-slot="${s}"] [data-item]`);
await sortIt(p,['rinse','dry','soap','water']);await done(p);
chk('B L1 third different wrong order fails gently and writes nothing',(await fb(p))==='沒關係，我們再試一次。'&&(await sets(p)).length===0&&await p.evaluate(()=>(localStorage.getItem('explorer-v9')??localStorage.getItem('explorer-v4')))===before,await fb(p));
await p.click('button:text-is("再試一次")');
await sortIt(p,['water','soap','rinse','dry']);await done(p);
let t=await fb(p);
chk('B L1 right order wins 3 stars 5 coins',t.includes('本輪 3 顆星')&&t.includes('獲得 5 枚金幣'),t);
await next(p);
chk('B L2: five cards five slots',(await tray(p)).length===5&&(await p.$$('[data-slot]')).length===5);
await sortIt(p,['sleeve','wet','soap','rinse','dry']);await done(p);
chk('B L2 wins',(await fb(p)).includes('本輪 3 顆星'),await fb(p));
await next(p);
chk('B L3: six cards, four slots',(await tray(p)).length===6&&(await p.$$('[data-slot]')).length===4);
await sortIt(p,['water','soap','rinse','bread']);await done(p);
chk('B L3 a card that is not washing is judged wrong (hint 1)',(await fb(p)).includes('不是每張圖都屬於洗手'),await fb(p));
await put(p,'dry','step-4');
chk('B L3 the bread went back to the box',(await tray(p)).includes('bread'));
await done(p);
chk('B L3 then wins with 2 stars',(await fb(p)).includes('本輪 2 顆星'),await fb(p));
await next(p);
chk('B L4: six cards six slots',(await tray(p)).length===6&&(await p.$$('[data-slot]')).length===6);
await sortIt(p,['sleeve','water','soap','rinse2','off','dry']);await done(p);
chk('B L4 wins with 3 stars; no next level, no certificate yet (L3 had 2 stars)',(await fb(p)).includes('本輪 3 顆星')&&!(await fb(p)).includes('獎狀')&&!(await settle(p)).includes('下一關'),await fb(p));
if(OUT)await p.screenshot({path:OUT+'STORY-wash-L4.png',fullPage:true});
await enterPlace(p, '[data-place=story]');await p.click(`[data-level="${W}.L3"]`);
await sortIt(p,['water','soap','rinse','dry']);await done(p);
t=await fb(p);
let s=await J(p,'explorer-v4');
chk('B L3 replay at 3 stars pays the 2-coin difference and brings the certificate',t.includes('獲得 2 枚金幣')&&t.includes('獎狀')&&s.certificates.length===1&&s.certificates[0].taskId===W&&s.coins===20,[t,s.certificates,s.coins]);
noErr('B',p);

// ---- C: help a friend ----
p=await open({});
await go(p,S,1);
chk('C L1: two slots, two candidate rows of four, both questions spoken',(await p.$$('[data-slot]')).length===2&&(await p.$$('.traygroup')).length===2&&(await p.$$('.traygroup [data-item]')).length===8&&(await said(p)).filter(x=>x.includes('朋友跌倒了，第一步')||x.includes('關心朋友後')).length===2,await said(p));
await p.click('[data-item="s1-ask"]');
chk('C L1: a candidate has only one slot to go to, so a tap places it',(await inSlot(p,'first')).join()==='s1-ask'&&await p.isDisabled('#done')&&(await p.textContent('#why')).includes('還要放 1 個'),await p.textContent('#why'));
await p.click('[data-item="s1-laugh"]');
chk('C L1: changing the first answer swaps inside its own slot, free',(await inSlot(p,'first')).join()==='s1-laugh'&&(await p.$$('.traygroup[data-group="first"] [data-item="s1-ask"]')).length===1);
await p.click('[data-item="s1-ask"]');await p.click('[data-item="s2-far"]');await done(p);
chk('C L1: right first, wrong second: wrong, hint 1, both choices kept',(await fb(p)).includes('先看看朋友的臉')&&(await inSlot(p,'second')).join()==='s2-far',await fb(p));
await p.click('[data-item="s2-teacher"]');await done(p);
chk('C L1 wins with 2 stars',(await fb(p)).includes('本輪 2 顆星'),await fb(p));
await next(p);
await sortIt(p,['ask','adult']);await done(p);
chk('C L2: right two in order win',(await fb(p)).includes('本輪 3 顆星'),await fb(p));
await next(p);
chk('C L3: three situations (with names), four action cards',(await p.$$('[data-slot]')).length===3&&(await tray(p)).length===4&&(await p.textContent('#visual')).includes('擦傷'));
await put(p,'runaway','cry');await put(p,'findadult','scrape');await put(p,'standup','fine');await done(p);
chk('C L3: run away on a situation is wrong at done (not blocked): hint 1',(await fb(p)).includes('先看他的表情和身體'),await fb(p));
await put(p,'hello','cry');
chk('C L3: swapping run away out of the situation sends it back to the box',(await tray(p)).includes('runaway'));
await done(p);
chk('C L3 wins',(await fb(p)).includes('本輪 2 顆星'),await fb(p));
await next(p);
chk('C L4: two situation blocks with two slots each; four cards',(await p.$$('.block')).length===2&&(await p.$$('.block [data-slot]')).length===4&&(await tray(p)).length===4);
await put(p,'care-a','a1');await put(p,'teacher-b','a2');await put(p,'stay-b','b1');await put(p,'teacher-a','b2');
chk('C L4: nothing stops the wrong teacher card from going into a situation',(await inSlot(p,'a2')).join()==='teacher-b');
await done(p);
chk('C L4: wrong at done, hint 1',(await fb(p)).includes('兩位朋友需要的幫忙不一樣'),await fb(p));
await p.click('[data-slot="b2"] [data-item]');await put(p,'teacher-a','a2');await put(p,'teacher-b','b2');
chk('C L4: the teacher cards swap places',(await inSlot(p,'a2')).join()==='teacher-a'&&(await inSlot(p,'b2')).join()==='teacher-b',[await inSlot(p,'a2'),await inSlot(p,'b2')]);
await done(p);
chk('C L4 wins with 2 stars',(await fb(p)).includes('本輪 2 顆星'),await fb(p));
if(OUT)await p.screenshot({path:OUT+'STORY-social-L4.png',fullPage:true});
noErr('C',p);

// ---- D: grow a plant ----
p=await open({});
await go(p,G,1);
chk('D L1: cause row and result row',(await p.$$('.traygroup')).length===2&&(await p.textContent('.traygroup[data-group="second"]')).includes('泥土變濕'));
await p.click('[data-item="g1-water"]');await p.click('[data-item="g2-wet"]');await done(p);
chk('D L1 wins',(await fb(p)).includes('本輪 3 顆星'),await fb(p));
await next(p);
await sortIt(p,['soil','g-water','sprout']);
const leftOut=(await tray(p)).join();await done(p);
chk('D L2 wins; the fourth card (take the seed away) stays out',(await fb(p)).includes('本輪 3 顆星')&&leftOut==='remove',leftOut);
await next(p);
await put(p,'g-water','dry');await put(p,'sun','dark');await put(p,'pull2','bug');await done(p);
chk('D L3: pulling out the seed is wrong: hint 1 then 2',(await fb(p)).includes('先觀察哪裡不一樣'),await fb(p));
await put(p,'g3-adult','bug');await done(p);
chk('D L3 wins with 2 stars',(await fb(p)).includes('本輪 2 顆星'),await fb(p));
await next(p);
chk('D L4: six cards, five slots',(await tray(p)).length===6&&(await p.$$('[data-slot]')).length===5);
await sortIt(p,['seedin','g-water','wetsoil','sprout','bloom']);await done(p);
chk('D L4 wins',(await fb(p)).includes('本輪 3 顆星'),await fb(p));
s=await J(p,'explorer-v4');
chk('D four plant levels saved; no certificate (L3 only 2 stars)',Object.keys(s.levels).length===4&&s.certificates.length===0);
noErr('D',p);

// ---- E: drag a card onto a slot, drag away takes it out ----
p=await open({'explorer-v4':v4({[W+'.L1']:{bestStars:3,coinsEarned:5}})});
await go(p,W,2);
let a=await p.locator('#choices [data-item="soap"]').boundingBox(),g=await p.locator('[data-slot="step-3"]').boundingBox();
await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(g.x+g.width/2,g.y+g.height/2,{steps:6});await p.mouse.up();
chk('E drag a card to slot 3',(await inSlot(p,'step-3')).join()==='soap');
a=await p.locator('[data-slot="step-3"] [data-item]').boundingBox();g=await p.locator('[data-slot="step-5"]').boundingBox();
await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(g.x+g.width/2,g.y+g.height/2,{steps:6});await p.mouse.up();
chk('E drag a placed card to another slot moves it',(await inSlot(p,'step-5')).join()==='soap'&&(await inSlot(p,'step-3')).length===0);
noErr('E',p);

// ---- F: 768 portrait, touch ----
p=await open({'explorer-v4':v4({[W+'.L1']:{bestStars:3,coinsEarned:5},[W+'.L2']:{bestStars:3,coinsEarned:5},[W+'.L3']:{bestStars:3,coinsEarned:5},[S+'.L1']:{bestStars:3,coinsEarned:5},[S+'.L2']:{bestStars:3,coinsEarned:5},[S+'.L3']:{bestStars:3,coinsEarned:5}})},{vp:{width:768,height:1024},touch:true});
await enterPlace(p, '[data-place=story]');await p.tap(`[data-level="${W}.L4"]`);
chk('F wash L4 (six slots) fits 768px wide without sideways scrolling',await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
chk('F touch targets at least 44px',(await p.$$eval('#choices button, [data-slot] button',bs=>bs.filter(x=>{const r=x.getBoundingClientRect();return r.width<44||r.height<44}).length))===0);
if(OUT)await p.screenshot({path:OUT+'STORY-wash-L4-portrait.png',fullPage:true});
await enterPlace(p, '[data-place=story]');await p.tap(`[data-level="${S}.L4"]`);
chk('F social L4 fits too',await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
if(OUT)await p.screenshot({path:OUT+'STORY-social-L4-portrait.png',fullPage:true});
noErr('F',p);

console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
