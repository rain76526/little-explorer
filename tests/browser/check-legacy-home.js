// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-home.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html?story=off';   // the level buttons of the fruit shop (the story flow has none)
const OUT=process.env.SHOTS||'';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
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
const bal=p=>p.textContent('#balance');
const v4=o=>JSON.stringify(Object.assign({schemaVersion:4,coins:0,stars:0,records:[],furniture:[],levels:{},certificates:[],placements:{},migration:null},o));
const noErr=(n,p)=>chk(n+' console clean',p.cons.length===0,p.cons);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const tapF=async(p,id)=>{await p.click(`[data-furniture="${id}"]`);await wait(400)};
const D='2026-12-20T00:00:00.000Z';
const certs=(...ids)=>({levels:Object.fromEntries(ids.flatMap(t=>[1,2,3,4].map(n=>[t+'.L'+n,{bestStars:3,coinsEarned:5}]))),certificates:ids.map(t=>({taskId:t,date:D}))});

// A: empty home
let p=await open({'explorer-v4':v4({})});
await enterPlace(p, '[data-place=home]');
const madeN=await p.evaluate(()=>['story.forest.return-home','story.storyhouse.complete-stories','story.garden.help-friends','story.farm.care-life','home.make-together','cloudhouse.restore-star'].filter(t=>[1,2,3,4].every(k=>LE.levels.has(t+'.L'+k))).length);   // the wall has a place for each chapter that is made, after the five older ones
const oldN=await p.evaluate(()=>LE.tasks.LEGACY_DEFINITIONS.filter(d=>!LE.storyFlow.legacyHidden(d.id)||state.certificates.some(c=>c.taskId===d.id)).length);   // older places that can still be earned
chk('A six positions in the room, 18 styles, the older empty certificate places that can still be earned and one for each chapter made',(await p.$$('[data-room]')).length===5&&(await p.$$('.stylerow')).length===6&&(await p.$$('[data-furniture]')).length===18&&(await p.$$('.cert')).length===oldN+madeN&&(await p.$$('.cert.filled')).length===0);
chk('A default wall stands, every style shows its price',(await p.getAttribute('.wall','data-wall'))==='wall.default'&&(await p.textContent('[data-furniture="rug.cloud"]')).includes('9')&&(await p.textContent('[data-furniture="wall.star"]')).includes('8'));
chk('A nothing written just by looking',(await sets(p)).length===0);
chk('A one tap walks home (the name is said on the way) and the home line is said once on arrival',(await said(p)).length===3&&(await said(p))[1]==='我的家'&&(await said(p))[2]==='點一個家具，放進房間。',await said(p));

// B: buy, replace, recall
p=await open({'explorer-v4':v4({coins:20})});
await enterPlace(p, '[data-place=home]');
await tapF(p,'rug.rainbow');
let s=await J(p,'explorer-v4');
chk('B buy rainbow rug: coins 17, owned, placed, balance shown',s.coins===17&&JSON.stringify(s.furniture)==='["rug.rainbow"]'&&s.placements.rug==='rug.rainbow'&&(await bal(p)).includes('金幣 17'),s);
chk('B the rug stands in the room',!!(await p.$('[data-room="rug"] img[data-art="furn.rug.rainbow"]')));
await tapF(p,'rug.star');
s=await J(p,'explorer-v4');
chk('B buy star rug: coins 11, star stands, both owned',s.coins===11&&s.furniture.length===2&&s.placements.rug==='rug.star');
await tapF(p,'rug.rainbow');
s=await J(p,'explorer-v4');
chk('B owned rainbow rug replaces for free (coins 11)',s.coins===11&&s.placements.rug==='rug.rainbow',s);
await p.click('[data-room="rug"]');await wait(400);
s=await J(p,'explorer-v4');
chk('B tapping the placed piece in the room recalls it: free, no refund',s.coins===11&&!('rug' in s.placements)&&s.furniture.length===2&&(await p.$$('[data-room="rug"].vacant')).length===1,s);
await tapF(p,'rug.rainbow');
s=await J(p,'explorer-v4');
chk('B and puts it out again for free',s.coins===11&&s.placements.rug==='rug.rainbow');
await p.reload();await enterPlace(p, '[data-place=home]');
chk('B reload keeps it',!!(await p.$('[data-room="rug"] img[data-art="furn.rug.rainbow"]'))&&(await bal(p)).includes('金幣 11'));
noErr('B',p);

// C: not enough coins
p=await open({'explorer-v4':v4({coins:1})});
await enterPlace(p, '[data-place=home]');
await p.click('[data-furniture="lamp.sun"]');
chk('C not enough: message, nothing written, coins unchanged',(await fb(p)).includes('還差 1 枚')&&(await sets(p)).length===0&&(await bal(p)).includes('金幣 1'),await fb(p));

// D: double tap
p=await open({'explorer-v4':v4({coins:20})});
await enterPlace(p, '[data-place=home]');
await p.dblclick('[data-furniture="table.round"]');await wait(500);
s=await J(p,'explorer-v4');
chk('D double tap on an unowned piece charges once and leaves it standing',s.coins===13&&s.placements.table==='table.round',s);
await p.click('[data-furniture="table.round"]',{clickCount:3,delay:20});await wait(500);
s=await J(p,'explorer-v4');
chk('D triple tap never charges again',s.coins===13&&s.furniture.length===1,s);

// E: wall
p=await open({'explorer-v4':v4({coins:20})});
await enterPlace(p, '[data-place=home]');
await tapF(p,'wall.wood');
chk('E wall style changes',(await p.getAttribute('.wall','data-wall'))==='wall.wood'&&(await J(p,'explorer-v4')).coins===16);
await tapF(p,'wall.wood');
s=await J(p,'explorer-v4');
chk('E recalled wall goes back to the free default, no refund',(await p.getAttribute('.wall','data-wall'))==='wall.default'&&s.coins===16&&!('wall' in s.placements),s);

// F: certificates on the wall
p=await open({'explorer-v4':v4(certs('story.sequence.wash-hands','math.count.fruit'))});
await enterPlace(p, '[data-place=home]');
const filled=await p.$$eval('.cert',e=>e.map(x=>x.classList.contains('filled')));
chk('F two certificates fill their own places, in task order',JSON.stringify(filled)===JSON.stringify([true,true].concat(Array(madeN).fill(false))),filled);   // the two old places whose certificates were earned, then one empty place for each chapter made),filled);
await p.click('[data-cert="story.sequence.wash-hands"]');
chk('F tapping a hung certificate says its task',(await said(p)).some(x=>x.includes('洗手順序')&&x.includes('獎狀')),await said(p));
chk('F empty places cannot be pressed',(await p.$$('.cert:disabled')).length===madeN);

// G: unknown pieces kept
p=await open({'explorer-v4':v4({coins:10,furniture:['🪴','future.sofa'],placements:{plant:'🪴',sofa:'future.sofa'}})});
await enterPlace(p, '[data-place=home]');
chk('G unknown pieces are not drawn',(await p.$$('[data-room].vacant')).length===5&&!(await p.textContent('#visual')).includes('🪴'));
await tapF(p,'chair.red');
s=await J(p,'explorer-v4');
chk('G buying keeps the unknown pieces and their placements',JSON.stringify(s.furniture)==='["🪴","future.sofa","chair.red"]'&&s.placements.plant==='🪴'&&s.placements.sofa==='future.sofa'&&s.placements.chair==='chair.red'&&s.coins===7,s);

// H: a save that fails the sense check is not used
p=await open({'explorer-v4':v4({coins:5,furniture:[],placements:{rug:'rug.star'}})});
await enterPlace(p, '[data-place=home]');
await p.click('[data-furniture="lamp.sun"]');await wait(400);
chk('H a save with a piece placed but not owned is read-only: nothing is bought or written',(await sets(p)).length===0&&(await J(p,'explorer-v4')).coins===5,[await sets(p),await fb(p)]);

// I: lamp glows, look
p=await open({'explorer-v4':v4(Object.assign({coins:30},certs('math.count.fruit')))});
await enterPlace(p, '[data-place=home]');
for(const id of ['rug.star','table.wood','chair.blue','lamp.moon','plant.sunflower','wall.rainbow'])await tapF(p,id);
s=await J(p,'explorer-v4');
chk('I all six positions filled: 6 placements, coins 30-(6+4+5+4+4+6)=1',Object.keys(s.placements).length===6&&s.coins===1,s);
if(OUT)await p.screenshot({path:OUT+'HOME-full.png',fullPage:true});
noErr('I',p);

// J: replay speaker on level candidates
p=await open({});
await enterPlace(p, '[data-place=math]').catch(()=>{});
await enterPlace(p, '[data-place=fruit]').catch(()=>{});
await p.evaluate(()=>{});
const area=await p.$$('[data-place]');
await p.goto(URL);
await enterPlace(p, '[data-place=logic]');
await p.click('[data-level="logic.pattern.abab.L1"]');
const before=(await said(p)).length;
const r=await p.$('[data-replay]');
const box=await r.boundingBox();
await r.click();
const said2=await said(p);
chk('J speaker is at least 44px and says the name',box.width>=44&&box.height>=44&&said2.length===before+1,[box,said2]);
chk('J speaker does not select, place or count a mistake',(await p.$$('.item.held')).length===0&&(await p.$$('.slot .item')).length===0&&(await fb(p))==='');
await p.click('#choices [data-item]:not([data-replay])');
const placed=(await p.$$('.slot .item')).length;
chk('J the card itself still works',placed===1,placed);
noErr('J',p);

// K: portrait touch
p=await open({'explorer-v4':v4(Object.assign({coins:30},certs('math.count.fruit')))},{vp:{width:768,height:1024},touch:true});
await enterPlace(p, '[data-place=home]');
chk('K fits 768 wide, targets at least 44px',await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)&&(await p.$$eval('#choices button, .roompiece:not(.vacant), .cert.filled',bs=>bs.filter(x=>{const r=x.getBoundingClientRect();return r.width<44||r.height<44}).length))===0);
if(OUT)await p.screenshot({path:OUT+'HOME-portrait.png',fullPage:true});
console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
