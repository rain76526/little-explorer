// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-p2a.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html?scene=off';
const OUT=process.env.SHOTS||'';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const settle=async p=>{await p.waitForSelector('#choices button',{timeout:4000}).catch(()=>{});return p.textContent('#choices')};
const F='logic.pattern.abab';
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // force: the picked place wiggles, so it is never "stable"
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const open=async(seed,opt)=>{opt=opt||{};const c=await b.newContext({viewport:opt.vp||{width:1024,height:768},hasTouch:!!opt.touch});const p=await c.newPage();p.cons=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type()))p.cons.push(m.type()+': '+m.text())});p.on('pageerror',e=>p.cons.push('pageerror: '+e.message));
 await p.addInitScript(({seed})=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');for(const [k,v] of Object.entries(seed||{}))localStorage.setItem(k,v)}
  window.__sets=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.__sets.push(k);return o.call(this,k,v)};
  window.__said=[];const fake={cancel(){},speak(u){window.__said.push(u.text);setTimeout(()=>u.onend&&u.onend(),30)}};Object.defineProperty(window,'speechSynthesis',{value:fake,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t}},{seed});
 await p.goto(URL);return p};
const J=async(p,k)=>JSON.parse(await p.evaluate(k=>(k==='explorer-v4'?localStorage.getItem('explorer-v8'):null)??localStorage.getItem(k),k)); // the head key is explorer-v8 now; an unsaved seed is still read from its v4 key
const sets=p=>p.evaluate(()=>window.__sets.filter(k=>k!=='__seeded'));
const said=p=>p.evaluate(()=>window.__said.slice());
const fb=p=>p.textContent('#feedback');
const noErr=(n,p)=>chk(n+' console clean',p.cons.length===0,p.cons);
const lvl=n=>`[data-level="${F}.L${n}"]`;
const inSlot=(p,slot)=>p.$$eval(`[data-slot="${slot}"] [data-item]`,e=>e.map(x=>x.dataset.item));
const v4=lv=>JSON.stringify({schemaVersion:4,coins:0,stars:0,records:[],furniture:[],levels:lv,certificates:[],placements:{},migration:null});

// ---- A: level list and unlocking ----
let p=await open({});
await enterPlace(p, '[data-place=logic]');
chk('A forest list: one task row, four nodes',(await p.$$('.node')).length===4);
chk('A only level 1 is open on a fresh save',await p.isEnabled(lvl(1))&&await p.isDisabled(lvl(2))&&await p.isDisabled(lvl(3))&&await p.isDisabled(lvl(4)));
chk('A locked node says why in its label',(await p.getAttribute(lvl(2),'aria-label')).includes('還沒解鎖'),await p.getAttribute(lvl(2),'aria-label'));
await enterPlace(p, '[data-place=math]');
chk('A fruit list: L1 open, L2-L4 "not yet" (no content)',await p.isEnabled('[data-level="math.count.fruit.L1"]')&&(await p.getAttribute('[data-level="math.count.fruit.L2"]','aria-label')).includes('還沒解鎖'));
await p.click('text=回村莊');
await enterPlace(p, '[data-place=logic]');

// ---- B: level 1 through the list, then the next level opens ----
await p.click(lvl(1));
chk('B level 1 starts: instruction spoken once',(await said(p)).filter(x=>x.includes('寶石火車')).length===1,await said(p));
chk('B the row shows four fixed jewels and one gap',(await p.$$('#visual .seq .cell')).length===4&&(await p.$$('#visual .seq .slot')).length===1);
await p.click('[data-item="gem-red"]');
chk('B one gap: a tap places it straight in (no hold step)',(await inSlot(p,'gap')).join()==='gem-red');
await p.click('#done');
let t=await fb(p);
chk('B win text and the panel offers next level, replay, back to list',t.includes('本輪 3 顆星')&&(await settle(p)).includes('下一關')&&(await settle(p)).includes('回關卡'),t);
let s=await J(p,'explorer-v4');
chk('B saved L1 {3,5}',JSON.stringify(s.levels)===JSON.stringify({[F+'.L1']:{bestStars:3,coinsEarned:5}}),s.levels);
await p.click('text=下一關');
chk('B 下一關 opens level 2 (AABB, two gaps)',(await p.textContent('#prompt')).includes('兩個黃色')&&(await p.$$('#visual .seq .slot')).length===2);
await enterPlace(p, '[data-place=logic]');
chk('B back on the list: L2 open, L3 still closed, L1 shows 3 stars',await p.isEnabled(lvl(2))&&await p.isDisabled(lvl(3))&&(await p.$$eval(lvl(1)+' img[data-art="icon.star-full"]',a=>a.length))===3);
noErr('B',p);

// ---- C: level 2, hold and place, swap, take out ----
await p.click(lvl(2));
chk('C L2: two gaps, four stones, done disabled "還要放 2 個"',(await p.$$('#choices [data-item]')).length===4&&await p.isDisabled('#done')&&(await p.textContent('#why')).includes('還要放 2 個'),await p.textContent('#why'));
await p.click('[data-item="gem-green-1"]');
chk('C two gaps: tapping a stone picks it up (held), nothing placed yet',(await p.$$('#visual [data-item]')).length===0&&(await p.$$('.item.held')).length===1&&(await fb(p)).includes('選一個空格'),await fb(p));
chk('C picking it up says what to do, not its name',!(await said(p)).includes('綠色寶石')&&(await said(p)).includes('再碰要放的位置。'),await said(p));
await p.click('[data-slot="gap2"]');
chk('C tapping the gap puts it there',(await inSlot(p,'gap2')).join()==='gem-green-1'&&(await inSlot(p,'gap1')).length===0);
await p.click('[data-item="gem-green-1"]');
chk('C tapping a placed stone takes it out again',(await p.$$('#visual [data-item]')).length===0&&(await p.$$('#choices [data-item]')).length===4);
await p.click('[data-item="gem-blue"]');await p.click('[data-item="gem-blue"]');
chk('C tapping the held stone again puts it down (cancel)',(await p.$$('.item.held')).length===0&&(await p.$$('#visual [data-item]')).length===0);
await p.click('[data-item="gem-blue"]');await p.click('[data-slot="gap1"]');
await p.click('[data-item="gem-green-1"]');await p.click('[data-slot="gap1"]');
chk('C dropping on an occupied gap swaps: blue back on the tray, green in gap 1',(await inSlot(p,'gap1')).join()==='gem-green-1'&&(await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item))).includes('gem-blue'));
await p.click('[data-item="gem-green-2"]');await p.click('[data-slot="gap2"]');
await p.click('#done');
t=await fb(p);
chk('C two greens (either) win, 3 stars, unlocks level 3',t.includes('本輪 3 顆星')&&(await settle(p)).includes('下一關'),t);
noErr('C',p);

// ---- D: level 3 wrong x3 fails, writes nothing, retry same tray ----
await p.click('text=下一關');
chk('D L3 is the 3-colour level, single gap: a tap places straight away',(await p.textContent('#prompt')).includes('紅、黃、藍，紅、黃，下一顆是什麼')&&(await p.$$('#visual .seq .slot')).length===1);
const order0=await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item));
await p.evaluate(()=>{window.__sets.length=0});
const before=await p.evaluate(()=>(localStorage.getItem('explorer-v8')??localStorage.getItem('explorer-v4')));
await p.click('[data-item="berry-red"]');await p.click('#done');
chk('D wrong 1: first hint text',(await fb(p)).includes('從紅色重新開始數三種顏色'),await fb(p));
await p.click('[data-item="berry-yellow"]');await p.click('#done');
chk('D wrong 2: second hint',(await fb(p)).includes('紅、黃、藍，接下來還是藍'),await fb(p));
await p.click('[data-item="berry-green"]');await p.click('#done');
chk('D wrong 3: gentle fail, retry + back to list',(await fb(p))==='沒關係，我們再試一次。'&&(await settle(p)).includes('回關卡'));
chk('D failed round wrote nothing',(await sets(p)).length===0&&await p.evaluate(()=>(localStorage.getItem('explorer-v8')??localStorage.getItem('explorer-v4')))===before);
await p.click('button:text-is("再試一次")');
chk('D retry: same tray order, empty gap, instruction spoken again',JSON.stringify(await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item)))===JSON.stringify(order0)&&(await inSlot(p,'gap')).length===0&&(await said(p)).filter(x=>x.includes('紅、黃、藍，紅、黃，下一顆是什麼')).length===2);
await p.click('[data-item="berry-blue"]');await p.click('#done');
chk('D then the right berry wins',(await fb(p)).includes('本輪 3 顆星'),await fb(p));

// ---- E: level 4, two ordered gaps ----
await p.click('text=下一關');
chk('E L4 bridge: two gaps between fixed jewels',(await p.$$('#visual .seq .cell')).length===4&&(await p.$$('#visual .seq .slot')).length===2);
await p.click('[data-item="gem-blue"]');await p.click('[data-slot="gap1"]');
await p.click('[data-item="gem-red"]');await p.click('[data-slot="gap2"]');
await p.click('#done');
chk('E blue,red is wrong (right colours, wrong gaps)',(await fb(p)).includes('先找紅、藍的循環'),await fb(p));
await p.click('[data-item="gem-red"]');                       // placed in gap 2: a tap takes it out
await p.click('[data-item="gem-red"]');await p.click('[data-slot="gap1"]');   // pick it up again, put it on gap 1 (occupied by blue)
chk('E holding red onto the occupied gap 1 swaps: red in gap 1, blue back on the tray',(await inSlot(p,'gap1')).join()==='gem-red'&&(await inSlot(p,'gap2')).length===0&&(await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item))).includes('gem-blue'),[await inSlot(p,'gap1'),await inSlot(p,'gap2')]);
await p.click('[data-item="gem-blue"]');await p.click('[data-slot="gap2"]');
await p.click('#done');
chk('E red,blue wins with 2 stars (one wrong)',(await fb(p)).includes('本輪 2 顆星')&&!(await settle(p)).includes('下一關'),await fb(p));
s=await J(p,'explorer-v4');
chk('E saved four forest levels; certificate NOT given (needs 3 stars on all four)',Object.keys(s.levels).length===4&&s.levels[F+'.L4'].bestStars===2&&s.certificates.length===0,s);
noErr('E',p);

// ---- F: drag (mouse pointer events) ----
p=await open({'explorer-v4':v4({[F+'.L1']:{bestStars:3,coinsEarned:5}})},{vp:{width:1024,height:1200}});
await enterPlace(p, '[data-place=logic]');await p.click(lvl(2));
const box=async sel=>{const r=await p.locator(sel).boundingBox();return {x:r.x+r.width/2,y:r.y+r.height/2}};
let a=await box('[data-item="gem-green-1"]'),g=await box('[data-slot="gap1"]');
await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(a.x+20,a.y-20,{steps:3});
console.log('DBG',JSON.stringify(a),JSON.stringify(g),await p.evaluate(()=>JSON.stringify(drag&&{m:drag.moved})),await p.title());
chk('F a drag in progress shows the ghost at 1.1x',(await p.$$('.item.ghost')).length===1);
await p.mouse.move(g.x,g.y,{steps:5});
chk('F the gap under the pointer is highlighted',(await p.$$('.slot.over')).length===1);
await p.mouse.up();
chk('F dropping on the gap places the stone; ghost gone; click after drag did not toggle it',(await inSlot(p,'gap1')).join()==='gem-green-1'&&(await p.$$('.item.ghost')).length===0&&(await p.$$('.item.held')).length===0);
a=await box('[data-slot="gap1"] [data-item]');g=await box('[data-slot="gap2"]');
await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(g.x,g.y,{steps:6});await p.mouse.up();
chk('F dragging a placed stone to the other gap moves it',(await inSlot(p,'gap2')).join()==='gem-green-1'&&(await inSlot(p,'gap1')).length===0);
a=await box('[data-slot="gap2"] [data-item]');
await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(a.x+10,a.y+300>700?a.y+10:a.y+300,{steps:6});
await p.mouse.move(40,40,{steps:4});await p.mouse.up();
chk('F dragging a placed stone away from every gap takes it out (not a mistake)',(await inSlot(p,'gap2')).length===0&&(await p.$$('#choices [data-item]')).length===4&&(await fb(p))==='',await fb(p));
a=await box('[data-item="gem-blue"]');
await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(40,40,{steps:6});await p.mouse.up();
chk('F dropping a tray stone nowhere springs it back',(await p.$$('#visual [data-item]')).length===0&&(await p.$$('#choices [data-item]')).length===4);
// a plain click still works after a drag
await p.click('[data-item="gem-blue"]');
chk('F a click after dragging still picks the stone up',(await p.$$('.item.held')).length===1);
noErr('F',p);

// ---- G: stored levels open later ones; keyboard; 768 portrait touch ----
p=await open({'explorer-v4':v4({[F+'.L1']:{bestStars:1,coinsEarned:1},[F+'.L2']:{bestStars:3,coinsEarned:5}})},{vp:{width:768,height:1024},touch:true});
await enterPlace(p, '[data-place=logic]');
chk('G a save with L1 (1 star) and L2 opens L3 but not L4',await p.isEnabled(lvl(3))&&await p.isDisabled(lvl(4))&&(await p.$$eval(lvl(1)+' img[data-art="icon.star-full"]',a=>a.length))===1&&(await p.$$eval(lvl(1)+' img[data-art="icon.star-empty"]',a=>a.length))===2);
chk('G nodes are touch sized (>=44px)',(await p.$$eval('.node',n=>n.filter(x=>{const r=x.getBoundingClientRect();return r.width<44||r.height<44}).length))===0);
await p.tap(lvl(4)).catch(()=>{});
await p.tap(lvl(3));
chk('G 768 portrait: no horizontal overflow on L3',await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
await p.tap('[data-item="berry-blue"]');await p.tap('#done');
chk('G touch: tap the berry, tap done wins',(await fb(p)).includes('任務完成'),await fb(p));
if(OUT)await p.screenshot({path:OUT+'P2A-L3-portrait.png'});
await p.tap('text=回關卡');
chk('G 回關卡 returns to the list',(await p.$$('.node')).length===4);
noErr('G',p);
p=await open({'explorer-v4':v4({[F+'.L1']:{bestStars:3,coinsEarned:5}})});
await enterPlace(p, '[data-place=logic]');await p.click(lvl(2));
await p.focus('[data-item="gem-green-1"]');await p.keyboard.press('Enter');
await p.focus('[data-slot="gap1"]');
chk('G keyboard: Enter picks a stone up',(await p.$$('.item.held')).length===1);
if(OUT)await p.screenshot({path:OUT+'P2A-L2-held.png'});

console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
