// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-fruit.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html?scene=off';
const OUT=process.env.SHOTS||'';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const settle=async p=>{await p.waitForSelector('#choices button',{timeout:4000}).catch(()=>{});return p.textContent('#choices')};
const F='math.count.fruit';
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // force: the picked place wiggles, so it is never "stable"
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const open=async(seed,opt)=>{opt=opt||{};const c=await b.newContext({viewport:opt.vp||{width:1024,height:1200},hasTouch:!!opt.touch});const p=await c.newPage();p.cons=[];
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
const lv=n=>`[data-level="${F}.L${n}"]`;
const tray=p=>p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item));
const inSlot=(p,slot)=>p.$$eval(`[data-slot="${slot}"] [data-item]`,e=>e.map(x=>x.dataset.item));
const tap=(p,id)=>p.click(`[data-item="${id}"]`);
const v4=lv=>JSON.stringify({schemaVersion:4,coins:0,stars:0,records:[],furniture:[],levels:lv,certificates:[],placements:{},migration:null});

let p=await open({});
await enterPlace(p, '[data-place=math]');
chk('A list: only L1 open',await p.isEnabled(lv(1))&&await p.isDisabled(lv(2))&&await p.isDisabled(lv(3))&&await p.isDisabled(lv(4)));

// ---- L1 ----
await p.click(lv(1));
chk('L1 instruction spoken',(await said(p)).includes('兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。'));
chk('L1 eight things (4 apples, 2 bananas, 2 leaves), goal = three apple pictures, no counter',(await tray(p)).length===8&&(await p.$$eval('#choices [data-item]',e=>e.filter(x=>x.dataset.item.startsWith('apple-')).length))===4&&(await p.$$('.dots')).length===0&&(await p.textContent('.goal')).split(' ').length===3);
chk('L1 done disabled while empty',await p.isDisabled('#done'));
const order0=await tray(p);
await p.evaluate(()=>{window.__sets.length=0});
const before=await p.evaluate(()=>(localStorage.getItem('explorer-v8')??localStorage.getItem('explorer-v4')));
await tap(p,'apple-1');tap;await p.click('#done');
chk('L1 one apple: judged wrong, says the not-enough line (hint 2)',(await fb(p)).includes('籃子裡要剛好三顆蘋果，其他東西不要放進去'),await fb(p));
await tap(p,'banana-1');await p.click('#done');
chk('L1 apple + banana: wrong, says the wrong-kind line (hint 1)',(await fb(p)).includes('先找長得一樣的蘋果'),await fb(p));
await p.click('#done');
chk('L1 pressing done again with the same thing costs nothing (same hint)',(await fb(p)).includes('先找長得一樣的蘋果'));
await tap(p,'apple-2');await p.click('#done');
chk('L1 third different wrong: gentle fail, nothing written',(await fb(p))==='沒關係，我們再試一次。'&&(await sets(p)).length===0&&await p.evaluate(()=>(localStorage.getItem('explorer-v8')??localStorage.getItem('explorer-v4')))===before,await fb(p));
await p.click('button:text-is("再試一次")');
chk('L1 retry: same table order, empty basket',JSON.stringify(await tray(p))===JSON.stringify(order0)&&(await inSlot(p,'basket')).length===0);
for(const id of ['apple-1','apple-3','apple-4'])await tap(p,id);
await tap(p,'leaf-1');await tap(p,'leaf-1');                  // put a leaf in and take it out again: free
await p.click('#done');
let t=await fb(p);
chk('L1 three apples win, 3 stars 5 coins (the failed round left no mark)',t.includes('本輪 3 顆星')&&t.includes('獲得 5 枚金幣'),t);
if(OUT)await p.screenshot({path:OUT+'FRUIT-L1.png'});
noErr('L1',p);

// ---- L2 ----
await p.click('text=下一關');
chk('L2 two baskets, six things',(await p.$$('[data-slot]')).length===2&&(await tray(p)).length===6);
await tap(p,'apple-1');
chk('L2 an item that could go into two baskets is picked up first',(await p.$$('.item.held')).length===1);
await p.click('[data-slot="basket-apple"]');
for(const id of ['apple-2','apple-3','apple-4']){await tap(p,id);await p.click('[data-slot="basket-apple"]')}
await tap(p,'banana-1');
chk('L2 apple basket full (4): a banana is still picked up first (the level plays one way to the end), only the basket with room glows',(await p.$$('.item.held')).length===1&&(await p.$$('.slot.target')).length===1&&(await inSlot(p,'basket-banana')).length===0,[await inSlot(p,'basket-apple'),await inSlot(p,'basket-banana')]);
await p.click('[data-slot="basket-banana"]');
await tap(p,'banana-2');await p.click('[data-slot="basket-banana"]');
await p.click('#done');
t=await fb(p);
chk('L2 4 apples + 2 bananas win',t.includes('本輪 3 顆星'),t);
// drag into a basket on a fresh L2 round
await p.click('text=再玩一次');
let a=await p.locator('[data-item="banana-1"]').boundingBox(),g=await p.locator('[data-slot="basket-banana"]').boundingBox();
await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();await p.mouse.move(g.x+g.width/2,g.y+g.height/2,{steps:6});await p.mouse.up();
chk('L2 drag a banana into the banana basket',(await inSlot(p,'basket-banana')).join()==='banana-1');
noErr('L2',p);

// ---- L3 ----
await enterPlace(p, '[data-place=math]');await p.click(lv(3));
chk('L3 two red apples already on the shelf, disabled',(await p.$$('[data-slot="shelf"] .item.fixed')).length===2&&await p.isDisabled('[data-slot="shelf"] [data-item="shelf-apple-1"]'));
chk('L3 eight in the box (5 red apples, 3 bananas); no goal counter',(await tray(p)).length===8&&(await p.$$('.dots')).length===0);
await tap(p,'shelf-apple-1').catch(()=>{});
chk('L3 shelf apples cannot be taken out',(await p.$$('[data-slot="shelf"] .item.fixed')).length===2);
for(const id of ['apple-1','apple-2','apple-3','banana-1'])await tap(p,id);
await p.click('#done');
chk('L3 3 apples + banana: wrong, says the banana line (hint 2)',(await fb(p)).includes('還要四顆紅蘋果，香蕉不能放上架'),await fb(p));
await tap(p,'banana-1');await tap(p,'apple-4');await p.click('#done');
t=await fb(p);
chk('L3 four added red apples: win with 2 stars (one wrong)',t.includes('本輪 2 顆星'),t);
noErr('L3',p);

// ---- L4 ----
await p.click('text=下一關');
chk('L4 goal pictures: 3 apples and 2 bananas; ten things on the table',(await p.textContent('.goal')).split(' ').length===5&&(await tray(p)).length===10);
for(const id of ['apple-1','apple-2','apple-3','banana-1','leaf-1'])await tap(p,id);
await tap(p,'apple-4');
chk('L4 basket full at five: a sixth says enough',(await fb(p)).includes('已經夠了')&&(await inSlot(p,'basket')).length===5);
chk('L4 done still works when full',!(await p.isDisabled('#done')));
await p.click('#done');
chk('L4 3 apples + banana + leaf is wrong',(await fb(p)).includes('五個裡面要剛好三顆蘋果和兩根香蕉'),await fb(p));
await tap(p,'leaf-1');await tap(p,'banana-2');await p.click('#done');
t=await fb(p);
chk('L4 3 apples + 2 bananas win with 2 stars',t.includes('本輪 2 顆星'),t);
let s=await J(p,'explorer-v4');
chk('stored: four fruit levels, no certificate (L3 and L4 only 2 stars)',Object.keys(s.levels).length===4&&s.certificates.length===0&&s.coins===5+5+3+3,s);
// replay L3 for three stars: pays the difference, then L4, certificate comes with the last 3rd star
await enterPlace(p, '[data-place=math]');await p.click(lv(3));
for(const id of ['apple-1','apple-2','apple-3','apple-4'])await tap(p,id);
await p.click('#done');
t=await fb(p);
chk('L3 replay at 3 stars pays only the 2 coins difference',t.includes('獲得 2 枚金幣')&&t.includes('這一關累計 5 / 5'),t);
await p.click('text=下一關');
for(const id of ['apple-1','apple-2','apple-3','banana-1','banana-2'])await tap(p,id);
await p.click('#done');
t=await fb(p);
s=await J(p,'explorer-v4');
chk('L4 replay at 3 stars: certificate for the fruit shop is given with the fourth 3-star level',t.includes('獎狀')&&s.certificates.length===1&&s.certificates[0].taskId===F&&s.coins===20,[t,s.certificates,s.coins]);
if(OUT)await p.screenshot({path:OUT+'FRUIT-cert.png'});
noErr('L4',p);

// ---- portrait touch layout on L1 ----
p=await open({},{vp:{width:768,height:1024},touch:true});
await enterPlace(p, '[data-place=math]');await p.tap(lv(1));
chk('P 768 portrait: no horizontal overflow with 8 things',await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
if(OUT)await p.screenshot({path:OUT+'FRUIT-L1-portrait.png',fullPage:true});
console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
