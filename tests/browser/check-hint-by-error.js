// The hint of a wrong answer follows where it went wrong (voice.hintsBy), incl. the instruction said again as the hint (level 2). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> node tests/browser/check-hint-by-error.js <port>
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
await p.click(lv(1));
for(const id of ['apple-1','apple-3','apple-4'])await tap(p,id);
await p.click('#done');
await p.waitForTimeout(300);
await p.click('text=下一關');
// L2: three apples in the apple basket and both bananas = not enough apples -> the instruction is said again as the hint
await p.evaluate(()=>{window.__said.length=0});
for(const id of ['apple-1','apple-2','apple-3']){await tap(p,id);await p.click('[data-slot="basket-apple"]').catch(()=>{})}
for(const id of ['banana-1','banana-2'])await tap(p,id);
await p.waitForTimeout(500);await p.evaluate(()=>{window.__said.length=0});
await p.click('#done');await p.waitForTimeout(600);
const INST='蘋果放蘋果籃，香蕉放香蕉籃。蘋果四顆，香蕉兩根，放好了就按綠色的勾勾。';
chk('L2 three apples: the caption is the instruction again (as the hint) and the soft line follows',(await fb(p)).includes(INST)&&(await fb(p)).includes('慢慢想'),await fb(p));
const sa=await said(p);
chk('L2 the queue: the wrong line first, then the instruction, in that order, once each',sa.length===2&&sa[1]===INST&&sa[0]!==INST,sa);
await p.evaluate(()=>{window.__said.length=0});
await p.click('#speak');await p.waitForTimeout(400);
chk('L2 "listen again" still says the instruction',(await said(p)).includes(INST),await said(p));
await p.click('#done');await p.waitForTimeout(600);
chk('L2 the same mistake again: the same line, not counted again (still two stars left to lose)',(await fb(p)).includes(INST)&&(await p.$$('#roundstars .rs:not(.gone)')).length>=2);
noErr('L2',p);
await b.close();console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
})();
