// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-motion.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html?scene=off';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const D='2026-12-20T00:00:00.000Z';
const certs=(...ids)=>({levels:Object.fromEntries(ids.flatMap(t=>[1,2,3,4].map(n=>[t+'.L'+n,{bestStars:3,coinsEarned:5}]))),certificates:ids.map(t=>({taskId:t,date:D}))});
const v4=o=>JSON.stringify(Object.assign({schemaVersion:4,coins:0,stars:0,records:[],furniture:[],levels:{},certificates:[],placements:{},migration:null},o));
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // force: the picked place wiggles, so it is never "stable"
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const open=async(seed,opt)=>{opt=opt||{};const c=await b.newContext({viewport:{width:1024,height:1400},reducedMotion:opt.reduce?'reduce':'no-preference'});const p=await c.newPage();p.cons=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type()))p.cons.push(m.type()+': '+m.text())});p.on('pageerror',e=>p.cons.push('pageerror: '+e.message));
 await p.addInitScript(({seed,breakAnim})=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');for(const [k,v] of Object.entries(seed||{}))localStorage.setItem(k,v)}
  if(breakAnim){Element.prototype.animate=function(){throw new Error('no animation here')}}
  window.__seen=new Set();new MutationObserver(ms=>ms.forEach(m=>{if(m.type==='attributes'&&m.attributeName==='class'){m.target.classList.forEach(c=>window.__seen.add(c))}if(m.type==='childList')m.addedNodes.forEach(n=>{if(n.classList)n.classList.forEach(c=>window.__seen.add(c))})})).observe(document,{subtree:true,childList:true,attributes:true});
  window.speechSynthesis&&0},{seed,breakAnim:opt.breakAnim});
 await p.goto(URL);return p};
const J=async(p,k)=>JSON.parse(await p.evaluate(k=>(k==='explorer-v4'?localStorage.getItem('explorer-v8'):null)??localStorage.getItem(k),k)); // the head key is explorer-v8 now; an unsaved seed is still read from its v4 key
const seen=(p,c)=>p.evaluate(c=>window.__seen.has(c),c);

let p=await open({'explorer-v4':v4({coins:30})});
await enterPlace(p, '[data-place=home]');
await p.click('[data-furniture="plant.sunflower"]');
await wait(120);
chk('normal: a flying copy exists right after buying',(await p.$$('.flier')).length===1||await seen(p,'flier'));
await wait(900);
chk('normal: the flier is gone, grow class came and went',(await p.$$('.flier')).length===0&&await seen(p,'grow')&&(await p.$$('.g.grow')).length===0);
await p.click('[data-furniture="lamp.sun"]');await wait(900);
chk('normal: lamp glows then stops',await seen(p,'glow')&&(await p.$$('.glow')).length===0);
await p.click('[data-furniture="plant.sprout"]');await wait(150);await p.click('[data-furniture="plant.sunflower"]');await wait(700);
let s=await J(p,'explorer-v4');
chk('normal: results correct (sunflower 4, lamp 2, sprout 2 paid): coins 22',s.coins===22&&s.placements.plant==='plant.sunflower'&&s.placements.lamp==='lamp.sun',s);
chk('normal: console clean',p.cons.length===0,p.cons);

p=await open({'explorer-v4':v4({coins:30})},{reduce:true});
await enterPlace(p, '[data-place=home]');
await p.click('[data-furniture="plant.sunflower"]');await p.click('[data-furniture="lamp.sun"]');await wait(300);
await p.click('[data-furniture="plant.sprout"]');await wait(300);
chk('reduced: nothing flies, grows, fades or glows',!(await seen(p,'flier'))&&!(await seen(p,'grow'))&&!(await seen(p,'fade'))&&!(await seen(p,'glow')));
s=await J(p,'explorer-v4');
chk('reduced: same results, pieces just appear',s.coins===30-4-2-2&&s.placements.plant==='plant.sprout'&&(await p.$('[data-room="plant"] img[data-art="furn.plant.sprout"]'))!==null,s);

p=await open({'explorer-v4':v4({coins:30})},{breakAnim:true});
await enterPlace(p, '[data-place=home]');
await p.click('[data-furniture="rug.star"]');await wait(300);
s=await J(p,'explorer-v4');
chk('a throwing animation does not stop the purchase',s.coins===24&&s.placements.rug==='rug.star'&&(await p.$('[data-room="rug"] img[data-art="furn.rug.star"]'))!==null&&(await p.textContent('#balance')).includes('金幣 24'),s);
await p.click('[data-furniture="rug.cloud"]');await wait(300);
chk('and a second one still works; no flier left behind',(await J(p,'explorer-v4')).coins===15&&(await p.$$('.flier')).length===0);

// certificates
p=await open({'explorer-v4':v4(certs('math.count.fruit'))});
await p.evaluate(()=>motion.queueCert('math.count.fruit'));
chk('a waiting certificate is in memory only, nothing saved for it',JSON.stringify(await p.evaluate(()=>motion.pending()))==='["math.count.fruit"]');
await enterPlace(p, '[data-place=home]');await wait(150);
chk('next visit: the certificate hangs up once',await seen(p,'hang'));
await wait(900);
chk('hang class gone after, pending list empty',(await p.$$('.cert.hang')).length===0&&(await p.evaluate(()=>motion.pending())).length===0);
await enterPlace(p, '[data-place=math]');await enterPlace(p, '[data-place=home]');await wait(150);
chk('visiting again does not repeat it',(await p.$$('.cert.hang')).length===0);
p=await open({'explorer-v4':v4(certs('math.count.fruit'))});
await enterPlace(p, '[data-place=home]');await wait(150);
chk('after a reload there is nothing to play',!(await seen(p,'hang')));
p=await open({'explorer-v4':v4(certs('math.count.fruit'))},{reduce:true});
await p.evaluate(()=>motion.queueCert('math.count.fruit'));await enterPlace(p, '[data-place=home]');await wait(150);
chk('reduced: the certificate is just there, no hang class, list cleared',!(await seen(p,'hang'))&&(await p.evaluate(()=>motion.pending())).length===0&&(await p.$$('.cert.filled')).length===1);
// weak devices
const weak=async(props)=>{const c=await b.newContext({viewport:{width:1024,height:1400}});const p=await c.newPage();
 await p.addInitScript(({props,seed})=>{localStorage.setItem('explorer-v4',seed);for(const [k,v] of Object.entries(props))Object.defineProperty(Navigator.prototype,k,{get:()=>v,configurable:true});
  window.__seen=new Set();new MutationObserver(ms=>ms.forEach(m=>{if(m.type==='attributes')m.target.classList.forEach(c=>window.__seen.add(c));m.addedNodes&&m.addedNodes.forEach(n=>n.classList&&n.classList.forEach(c=>window.__seen.add(c)))})).observe(document,{subtree:true,childList:true,attributes:true})},{props,seed:v4({coins:30})});
 await p.goto(URL);await enterPlace(p, '[data-place=home]');await p.click('[data-furniture="plant.sunflower"]');await wait(300);
 const r={fly:await seen(p,'flier')||await seen(p,'grow'),on:await p.evaluate(()=>motion.motionOn()),coins:(await J(p,'explorer-v4')).coins};await c.close();return r};
let r=await weak({hardwareConcurrency:2});
chk('2 cores: no decoration, purchase works',!r.fly&&!r.on&&r.coins===26,r);
r=await weak({hardwareConcurrency:8,deviceMemory:1});
chk('1 GB memory: no decoration, purchase works',!r.fly&&!r.on&&r.coins===26,r);
r=await weak({hardwareConcurrency:8,deviceMemory:8});
chk('8 cores / 8 GB: decoration on',r.fly&&r.on&&r.coins===26,r);
r=await weak({hardwareConcurrency:undefined,deviceMemory:undefined});
chk('numbers not reported: counts as not weak (decoration on)',r.fly&&r.on,r);
console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
