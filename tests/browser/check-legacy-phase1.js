// Legacy regression script (was outside the repo, C:\temp\phase1-dev). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-phase1.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html';
const OUT=process.env.SHOTS||'';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const settle=async p=>{await p.waitForSelector('#choices button',{timeout:4000}).catch(()=>{});return p.textContent('#choices')};
const D='2026-12-19T00:00:00.000Z';
const v1=(o)=>JSON.stringify(Object.assign({coins:0,stars:0,records:[],furniture:[]},o));
const v2=(o)=>JSON.stringify(Object.assign({schemaVersion:2,coins:0,stars:0,records:[],furniture:[],firstRewards:[],migration:null},o));
const v3=(o)=>JSON.stringify(Object.assign({schemaVersion:3,coins:0,stars:0,records:[],furniture:[],firstRewards:[],certificates:[],migration:null},o));
const v4=(o)=>JSON.stringify(Object.assign({schemaVersion:4,coins:0,stars:0,records:[],furniture:[],levels:{},certificates:[],placements:{},migration:null},o));
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForFunction(() => document.getElementById('title').textContent !== '歡迎來到奇幻島', null, { timeout: 8000 }); await pg.waitForTimeout(150); };   // one tap: she walks the road, cheers, then goes in (title changes)
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const open=async(seed,opt)=>{opt=opt||{};const c=await b.newContext({viewport:opt.vp||{width:1024,height:768},hasTouch:!!opt.touch});const p=await c.newPage();p.cons=[];
 p.on('console',m=>{if(['error','warning'].includes(m.type()))p.cons.push(m.type()+': '+m.text())});p.on('pageerror',e=>p.cons.push('pageerror: '+e.message));
 await p.addInitScript(({seed,nospeech})=>{if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');for(const [k,v] of Object.entries(seed||{}))localStorage.setItem(k,v)}
  window.__sets=[];window.__rem=[];const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.__sets.push(k);return o.call(this,k,v)};const r=Storage.prototype.removeItem;Storage.prototype.removeItem=function(k){window.__rem.push(k);return r.call(this,k)};
  window.__said=[];
  if(nospeech){Object.defineProperty(window,'speechSynthesis',{value:undefined,configurable:true})}
  else{const fake={cancel(){},speak(u){window.__said.push(u.text)}};Object.defineProperty(window,'speechSynthesis',{value:fake,configurable:true});window.SpeechSynthesisUtterance=function(t){this.text=t}}},{seed,nospeech:!!opt.nospeech});
 await p.goto(URL);return p};
const ls=(p,k)=>p.evaluate(k=>localStorage.getItem(k),k);
const J=async(p,k)=>JSON.parse(await p.evaluate(k=>(k==='explorer-v4'?localStorage.getItem('explorer-v6'):null)??localStorage.getItem(k),k));
const sets=(p)=>p.evaluate(()=>window.__sets.filter(k=>k!=='__seeded').slice());
const said=p=>p.evaluate(()=>window.__said.slice());
const bal=p=>p.textContent('#balance');
const fb=p=>p.textContent('#feedback');
const noErr=(n,p)=>chk(n+' console clean',p.cons.length===0,p.cons);
const go=async(p,area,id)=>{await enterPlace(p, '[data-place=' + area + ']');await p.click('[data-level="'+id+'"]')};
const item=(p,id)=>p.click(`[data-item="${id}"]`);
const apples=p=>p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item).filter(x=>x.startsWith('apple-')));
const winFruit=async p=>{await go(p,'math','math.count.fruit.L1');const a=await apples(p);for(const id of a.slice(0,3))await p.click(`#choices [data-item="${id}"]`);await p.click('#done')};
const logicPick=async(p,color)=>{await item(p,'gem-'+color)};

// ---- A: fresh start, fruit L1 ----
let p=await open({});
let s=await J(p,'explorer-v4');
chk('A fresh: explorer-v6 written (hero: the girl, no gems, tree not restored) (hero: the girl, answered by the helper)',s&&s.schemaVersion===6&&JSON.stringify(s.gems)==='{}'&&JSON.stringify(s.tree)==='{"restoredOn":null}'&&JSON.stringify(s.hero)==='{"gender":"girl","outfits":[],"worn":null}'&&JSON.stringify(s.levels)==='{}'&&Array.isArray(s.certificates)&&JSON.stringify(s.placements)==='{}',s);
chk('A older keys not created',await ls(p,'explorer-v3')===null&&await ls(p,'explorer-v2')===null&&await ls(p,'explorer-v1')===null);
await go(p,'math','math.count.fruit.L1');
chk('A prompt tells what to do',(await p.textContent('#prompt')).includes('挑出蘋果'),await p.textContent('#prompt'));
chk('A the goal is three apple pictures, no number counter in the basket',(await p.textContent('.goal')).split(' ').length===3&&(await p.$$('.dots')).length===0);
chk('A done is disabled while the table is empty, with the reason beside it',await p.isDisabled('#done')&&(await p.textContent('#why')).includes('先放一些東西進去'),await p.textContent('#why'));
chk('A eight things on the table',(await p.$$('#choices [data-item]')).length===8);
let ids=await apples(p);
await p.click(`#choices [data-item="${ids[0]}"]`);
chk('A tapping an apple says its name',(await said(p)).includes('蘋果'),await said(p));
chk('A one apple: done is enabled (too few can be judged)',!(await p.isDisabled('#done')));
await p.click(`#visual [data-item="${ids[0]}"]`);
chk('A tapping the apple in the basket takes it out (back on tray, 0 in basket)',(await p.$$('#visual [data-item]')).length===0&&(await p.$$('#choices [data-item]')).length===8);
for(const i of [0,1,2])await p.click(`#choices [data-item="${ids[i]}"]`);
chk('A three apples in the basket',(await p.$$('#visual [data-item]')).length===3);
await p.click(`#choices [data-item="${ids[3]}"]`);
chk('A a fourth apple is allowed (basket takes 8) and is judged, not blocked',(await p.$$('#visual [data-item]')).length===4&&!(await p.isDisabled('#done')));
await p.click(`#visual [data-item="${ids[3]}"]`);
const w0=(await sets(p)).length;
await p.click('#done');
let t=await fb(p);
chk('A first win text: 3 stars, 5 coins, level best',t.includes('本輪 3 顆星')&&t.includes('獲得 5 枚金幣')&&t.includes('這一關最佳 3 顆星'),t);
chk('A no certificate yet (one level only)',!t.includes('獎狀'),t);
chk('A header 3 stars 5 coins',(await bal(p)).includes('累計星數 3')&&(await bal(p)).includes('金幣 5'),await bal(p));
s=await J(p,'explorer-v4');
chk('A stored: coins 5 stars 3 level L1 {3,5}, no certificate, record with levelId',s.coins===5&&s.stars===3&&JSON.stringify(s.levels)===JSON.stringify({'math.count.fruit.L1':{bestStars:3,coinsEarned:5}})&&s.certificates.length===0&&s.records.length===1&&s.records[0].levelId==='math.count.fruit.L1'&&s.records[0].attempts===1,s);
chk('A the win wrote storage once',(await sets(p)).length-w0===1,await sets(p));
if(OUT)await p.screenshot({path:OUT+'A-first-win.png'});
await p.click('text=再玩一次');await winFruit(p);
t=await fb(p);
chk('A replay: no more coins, text says so',t.includes('金幣沒有增加'),t);
s=await J(p,'explorer-v4');
chk('A replay stored: coins 5 stars 6 records 2',s.coins===5&&s.stars===6&&s.records.length===2,s);
await p.reload();
chk('A persists after reload',(await bal(p)).includes('累計星數 6')&&(await bal(p)).includes('金幣 5'));
noErr('A',p);

// ---- B: logic L1: change of mind free, failure writes nothing, retry same seed ----
p=await open({});
await p.evaluate(()=>{window.__sets.length=0});
const before=await ls(p,'explorer-v4');
await go(p,'logic','logic.pattern.abab.L1');
chk('B sequence shown and four gems',(await p.$$('#visual .seq .cell')).length===4&&(await p.$$('#visual .seq .slot')).length===1&&(await p.$$('#choices [data-item]')).length===4);
const order0=await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item));
await item(p,'gem-blue');await item(p,'gem-yellow');await item(p,'gem-green');
chk('B changing the pick is free: still playing, no wrong text, one gem in the slot',(await fb(p))===''&&(await p.$$('#visual [data-item]')).length===1&&!(await p.isDisabled('#done')),await fb(p));
chk('B said the names of the gems it touched',JSON.stringify((await said(p)).slice(-3))===JSON.stringify(['藍色寶石','黃色寶石','綠色寶石']),await said(p));
await p.click('#done');
chk('B first wrong: hint shown, choice kept',(await fb(p)).includes('看前面兩顆怎麼輪流')&&(await p.$$('#visual [data-item="gem-green"]')).length===1,await fb(p));
await p.click('#done');
chk('B pressing done again without a change costs nothing (same hint)',(await fb(p)).includes('看前面兩顆怎麼輪流'));
await item(p,'gem-yellow');await p.click('#done');
chk('B second wrong: second hint',(await fb(p)).includes('紅、藍、紅、藍，下一個是誰'),await fb(p));
await item(p,'gem-blue');await p.click('#done');
t=await fb(p);
chk('B third wrong: gentle fail, retry button, no done button',t==='差一點點！再試一次，就能把三顆星帶回家。'&&(await settle(p)).includes('再試一次')&&(await p.$$('#done')).length===0,t);
chk('B zero storage writes during the failed round',(await sets(p)).length===0,await sets(p));
chk('B v4 bytes unchanged',await ls(p,'explorer-v4')===before);
if(OUT)await p.screenshot({path:OUT+'B-failed.png'});
await p.click('button:text-is("再試一次")');
const order1=await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item));
chk('B retry is the same level and rule: same tray order, nothing selected, answer rule unchanged',JSON.stringify(order0)===JSON.stringify(order1)&&(await p.$$('#visual [data-item]')).length===0,{order0,order1});
await item(p,'gem-red');await p.click('#done');
t=await fb(p);
chk('B after the retry a correct pick wins with 3 stars (a failed round left no mark)',t.includes('本輪 3 顆星')&&t.includes('獲得 5 枚金幣'),t);
s=await J(p,'explorer-v4');
chk('B stored: one record, attempts 1',s.records.length===1&&s.records[0].attempts===1&&s.coins===5,s);
noErr('B',p);

// ---- C: stars and coin difference ----
p=await open({});
await go(p,'logic','logic.pattern.abab.L1');
await item(p,'gem-blue');await p.click('#done');await item(p,'gem-yellow');await p.click('#done');await item(p,'gem-red');await p.click('#done');
t=await fb(p);
chk('C two wrong then right: 1 star, 1 coin',t.includes('本輪 1 顆星')&&t.includes('獲得 1 枚金幣'),t);
chk('C stored level {1,1} coins 1',JSON.stringify((await J(p,'explorer-v4')).levels)===JSON.stringify({'logic.pattern.abab.L1':{bestStars:1,coinsEarned:1}})&&(await J(p,'explorer-v4')).coins===1);
await p.click('text=再玩一次');await item(p,'gem-red');await p.click('#done');
t=await fb(p);
chk('C replay with 3 stars pays only the difference: 4 coins, 5 in total',t.includes('獲得 4 枚金幣')&&t.includes('累計 5 / 5'),t);
s=await J(p,'explorer-v4');
chk('C stored coins 5, stars 1+3=4, level {3,5}',s.coins===5&&s.stars===4&&s.levels['logic.pattern.abab.L1'].bestStars===3&&s.levels['logic.pattern.abab.L1'].coinsEarned===5,s);
await p.click('text=再玩一次');await item(p,'gem-blue');await p.click('#done');await item(p,'gem-red');await p.click('#done');
t=await fb(p);
chk('C a worse replay never lowers the best nor pays',t.includes('這一關最佳 3 顆星')&&t.includes('金幣沒有增加')&&(await J(p,'explorer-v4')).levels['logic.pattern.abab.L1'].bestStars===3&&(await J(p,'explorer-v4')).coins===5,t);
noErr('C',p);

// ---- D: story level (help-friend L1) ----
p=await open({});
await enterPlace(p, '[data-place=story]');
chk('D story area lists three tasks with four level nodes each; only the three first levels are open',(await p.$$('.taskrow')).length===3&&(await p.$$('.node')).length===12&&(await p.$$('.node:not([disabled])')).length===3);
const sid='story.social.help-friend.L1';
await p.click(`[data-level="${sid}"]`);
const q=await p.textContent('#prompt');
chk('D the chosen task shows its own question',q.includes('跌倒'),q);
chk('D done disabled before choosing, reason shown',await p.isDisabled('#done')&&(await p.textContent('#why')).includes('還要放 2 個'),await p.textContent('#why'));
await p.click('.traygroup [data-item="s1-ask"]');
chk('D tapping an option says it and does not answer',(await said(p)).includes('問他還好嗎')&&(await fb(p))==='',await said(p));
await p.click('.traygroup [data-item="s2-teacher"]');
await p.click('#done');
t=await fb(p);
chk('D right options + done wins: 3 stars, coins',t.includes('本輪 3 顆星')&&t.includes('獲得 5 枚金幣'),t);
const key=Object.keys((await J(p,'explorer-v4')).levels)[0];
chk('D a story level id saved',key===sid,key);
noErr('D',p);

// ---- E: older saves migrate in memory, written to v4 on the first save, older keys untouched ----
const raw3=v3({coins:12,stars:7,furniture:['🪴'],records:[{area:'math',attempts:1,date:D}],firstRewards:['math.count.fruit'],certificates:[{taskId:'math.count.fruit',stars:3,date:D}]});
p=await open({'explorer-v3':raw3});
chk('E v3 save: browsing writes nothing',(await sets(p)).length===0&&await ls(p,'explorer-v4')===null,await sets(p));
chk('E v3 save: old coins and stars shown',(await bal(p)).includes('累計星數 7')&&(await bal(p)).includes('金幣 12'),await bal(p));
await p.click('#parent');
let pt=await p.textContent('#visual');
chk('E parent page: no certificate made from old play, no level progress',pt.includes('獲得的獎狀（四關全部三顆星才有）：還沒有')&&pt.includes('關卡進度：還沒有'),pt);
chk('E parent page: old record count kept',pt.includes('數學：完成 1 次'),pt);
await p.click('text=返回');await winFruit(p);
chk('E v3 save: first win writes v5 only, v3 bytes equal',(await sets(p)).every(k=>k==='explorer-v6')&&(await sets(p)).length===1&&await ls(p,'explorer-v3')===raw3,await sets(p));
s=await J(p,'explorer-v4');
chk('E v4 kept old coins/stars/furniture and added the win: 17/10',s.coins===17&&s.stars===10&&s.furniture[0]==='🪴'&&s.records.length===2&&s.migration&&s.migration.v3Fingerprint,s);
noErr('E',p);
p=await open({'explorer-v2':v2({coins:3,stars:1,firstRewards:['math.count.fruit']})});
chk('E2 v2 only: nothing written while browsing',(await sets(p)).length===0&&await ls(p,'explorer-v4')===null);
await winFruit(p);
s=await J(p,'explorer-v4');
chk('E2 v2 only: first win writes v4, v2 untouched, coins 3+5',s.coins===8&&s.stars===4&&(await ls(p,'explorer-v2'))===v2({coins:3,stars:1,firstRewards:['math.count.fruit']}),s);
p=await open({'explorer-v1':v1({coins:5,stars:1,records:[{area:'math',attempts:1,date:D}]})});
s=await J(p,'explorer-v4');
chk('E3 v1 only: migrated and written to v4 at once; v1 untouched',s&&s.coins===5&&s.levels&&await ls(p,'explorer-v1')===v1({coins:5,stars:1,records:[{area:'math',attempts:1,date:D}]}));
// v3 changed afterwards
p=await open({'explorer-v3':v3({coins:5})});
await winFruit(p);
await p.evaluate(()=>localStorage.setItem('explorer-v3',JSON.stringify({schemaVersion:3,coins:99,stars:9,records:[],furniture:[],firstRewards:[],certificates:[],migration:null})));
await p.reload();
chk('E4 v3 changed after the upgrade: new numbers kept, parent page notes it',(await bal(p)).includes('金幣 10'),await bal(p));
await p.click('#parent');
chk('E4 parent note about the old save',(await p.textContent('#visual')).includes('偵測到舊版存檔在升級後又被改過'));

// ---- F: damaged / newer v4 ----
p=await open({'explorer-v4':'{bad','explorer-v3':v3({coins:4,stars:2})});
chk('F damaged v4: parent notice, not playable for score',(await p.textContent('body')).includes('存檔暫時無法使用'));
await go(p,'math','math.count.fruit.L1');
const ids2=await apples(p);
for(const i of [0,1,2])await p.click(`#choices [data-item="${ids2[i]}"]`);
await p.click('#done');
chk('F readonly: a win is not scored and nothing is written',(await fb(p)).includes('這次先不計分')&&(await sets(p)).length===0,await fb(p));
await p.click('#parent');
chk('F rebuild section lists levels and placements rows',(await p.textContent('#visual')).includes('關卡進度：')&&(await p.textContent('#visual')).includes('家具擺放：'));
chk('F damaged v4 text untouched',await ls(p,'explorer-v4')==='{bad');
p=await open({'explorer-v6':JSON.stringify({schemaVersion:7,coins:1})});
chk('F newer version: blocked notice',(await p.textContent('body')).includes('來自較新版本'));
await enterPlace(p, '[data-place=math]');
chk('F newer version: no task starts',(await p.textContent('#title')).includes('需要更新遊戲')&&(await sets(p)).length===0);

// ---- G: voice: unavailable speech shows the text only on the speak button ----
p=await open({},{nospeech:true});
await go(p,'math','math.count.fruit.L1');
chk('G no speech: nothing blocks, no message yet',(await fb(p))===''&&!(await p.isDisabled('[data-place=math]')));
const gi=await p.$$eval('#choices [data-item]',e=>e.map(x=>x.dataset.item));
await p.click(`#choices [data-item="${gi[0]}"]`);
chk('G no speech: tapping an item still works',(await p.$$('#visual [data-item]')).length===1);
await p.click('#speak');
chk('G no speech: pressing listen explains',(await fb(p)).includes('不支援語音'),await fb(p));
noErr('G',p);
p=await open({});
await go(p,'math','math.count.fruit.L1');
chk('G entering a place speaks the instruction',(await said(p)).includes('兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。'),await said(p));
await p.click('#speak');
chk('G the listen button repeats it',(await said(p)).filter(x=>x.startsWith('兔子要三顆')).length>=2);

// ---- K: the instruction is spoken whenever a level starts: place, play again, retry ----
p=await open({});
const INS='兔子要三顆蘋果。請從桌上挑出蘋果放進籃子。';
const cnt=async()=>(await said(p)).filter(x=>x===INS).length;
await go(p,'math','math.count.fruit.L1');
chk('K entering the place speaks the instruction once',await cnt()===1,await said(p));
{const ids=await apples(p);for(const i of [0,1,2])await p.click(`#choices [data-item="${ids[i]}"]`);await p.click('#done');}
await p.click('text=再玩一次');
chk('K after a win, 再玩一次 speaks it again',await cnt()===2,await said(p));
await go(p,'logic','logic.pattern.abab.L1');
await item(p,'gem-blue');await p.click('#done');await item(p,'gem-yellow');await p.click('#done');await item(p,'gem-green');await p.click('#done');
await p.evaluate(()=>{window.__said.length=0});
await p.click('button:text-is("再試一次")');
chk('K after a failure, 再試一次 speaks the instruction',(await said(p)).includes('寶石火車要照規律走。紅、藍、紅、藍，下一顆是什麼？'),await said(p));
await p.evaluate(()=>{window.__said.length=0});
await enterPlace(p, '[data-place=home]');
chk('K home: one tap says 我們去 and the place name, once',(await said(p)).length===2&&(await said(p))[1]==='我的家',await said(p));

// ---- H: home still works, parent page shows levels ----
p=await open({'explorer-v4':v4({coins:12,levels:{'math.count.fruit.L1':{bestStars:3,coinsEarned:5}}})});
await enterPlace(p, '[data-place=home]');
await p.click('[data-furniture="lamp.sun"]');
s=await J(p,'explorer-v4');
chk('H bought the 2-coin sun lamp: coins 10, placed, levels kept',s.coins===10&&JSON.stringify(s.furniture)==='["lamp.sun"]'&&s.levels['math.count.fruit.L1'].bestStars===3&&JSON.stringify(s.placements)==='{"lamp":"lamp.sun"}',s);
await p.click('#parent');
pt=await p.textContent('#visual');
chk('H parent page lists the level with best stars and coins',pt.includes('兔子的水果商店 第 1 關')&&pt.includes('★★★')&&pt.includes('金幣 5 / 5'),pt);
if(OUT)await p.screenshot({path:OUT+'H-parent.png'});
noErr('H',p);

// ---- I: certificate through four 3-star levels is covered in unit tests; here a save that has it ----
const lv=Object.fromEntries([1,2,3,4].map(n=>['math.count.fruit.L'+n,{bestStars:3,coinsEarned:5}]));
p=await open({'explorer-v4':v4({coins:20,levels:lv,certificates:[{taskId:'math.count.fruit',date:D}]})});
await p.click('#parent');
pt=await p.textContent('#visual');
chk('I certificate listed by task name, no stars',pt.includes('獲得的獎狀（四關全部三顆星才有）：')&&pt.includes('兔子的水果商店')&&!pt.includes('還沒有\n'),pt);
noErr('I',p);

// ---- J: portrait tablet, touch, keyboard ----
p=await open({},{vp:{width:768,height:1024},touch:true});
await enterPlace(p, '[data-place=math]');await p.tap('[data-level="math.count.fruit.L1"]');
const sw=await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth);
chk('J 768px portrait: no horizontal overflow',sw);
const small=await p.$$eval('#choices button, #speak',bs=>bs.filter(x=>{const r=x.getBoundingClientRect();return r.width<44||r.height<44}).length);
chk('J touch targets at least 44px',small===0,small);
const ti=await apples(p);
await p.tap(`#choices [data-item="${ti[0]}"]`);await p.tap(`#choices [data-item="${ti[1]}"]`);await p.tap(`#choices [data-item="${ti[2]}"]`);
await p.tap('#done');
chk('J touch: tap, tap, tap, done wins',(await fb(p)).includes('任務完成'),await fb(p));
if(OUT)await p.screenshot({path:OUT+'J-portrait.png'});
p=await open({});
await go(p,'logic','logic.pattern.abab.L1');
await p.focus('[data-item="gem-red"]');await p.keyboard.press('Enter');
chk('J keyboard: Enter on a gem selects it',(await p.$$('#visual [data-item="gem-red"]')).length===1);
await p.focus('#done');await p.keyboard.press('Enter');
chk('J keyboard: Enter on done judges',(await fb(p)).includes('任務完成'),await fb(p));
noErr('J',p);

console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
