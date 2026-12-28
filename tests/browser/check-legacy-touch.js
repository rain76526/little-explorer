// Legacy regression script (was outside the repo, C:\temp\little-explorer-verify\phase1). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-touch.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html?scene=off';
const MIN=48,GAP=8;
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
const D='2026-12-20T00:00:00.000Z';
const certs=(...ids)=>({levels:Object.fromEntries(ids.flatMap(t=>[1,2,3,4].map(n=>[t+'.L'+n,{bestStars:3,coinsEarned:5}]))),certificates:ids.map(t=>({taskId:t,date:D}))});
const v4=o=>JSON.stringify(Object.assign({schemaVersion:4,coins:30,stars:0,records:[],furniture:[],levels:{},certificates:[],placements:{},migration:null},o));
const ALLDONE=Object.assign({},...['math.count.fruit','logic.pattern.abab','story.sequence.wash-hands','story.social.help-friend','story.cause-effect.grow-plant'].map(t=>[1,2,3].map(n=>({[t+'.L'+n]:{bestStars:3,coinsEarned:5}})).reduce((a,b)=>Object.assign(a,b))));
// measure every visible interactive element: min side, and the gap to the nearest other one
const measure=()=>{const els=[...document.querySelectorAll('button,[role=button],a,input,select')].filter(e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'});
 const rs=els.map(e=>({e,r:e.getBoundingClientRect()}));const bad=[];
 rs.forEach(({e,r})=>{const label=(e.dataset.item&&'item:'+e.dataset.item)||(e.dataset.level&&'level:'+e.dataset.level)||e.dataset.furniture||e.dataset.cert||e.dataset.replay&&'replay'||e.id||e.className||e.textContent.slice(0,12);
  if(Math.min(r.width,r.height)<48)bad.push({kind:'small',label,w:Math.round(r.width),h:Math.round(r.height)});});
 for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){const a=rs[i].r,b=rs[j].r;
  if(rs[i].e.contains(rs[j].e)||rs[j].e.contains(rs[i].e))continue;
  const dx=Math.max(b.left-a.right,a.left-b.right),dy=Math.max(b.top-a.bottom,a.top-b.bottom);const gap=Math.max(dx,dy);
  if(gap<8&&gap>=-0.5)bad.push({kind:'tight',a:rs[i].e.dataset.item||rs[i].e.id||rs[i].e.textContent.slice(0,8),b:rs[j].e.dataset.item||rs[j].e.id||rs[j].e.textContent.slice(0,8),gap:Math.round(gap)});
  else if(gap<-0.5&&!(rs[i].e.closest('.slot')&&rs[j].e.closest('.slot')))bad.push({kind:'overlap',a:rs[i].e.dataset.item||rs[i].e.id||rs[i].e.textContent.slice(0,8),b:rs[j].e.dataset.item||rs[j].e.id||rs[j].e.textContent.slice(0,8)});}
 return bad};
// a map place takes two taps now: the first picks it, the second (after the 250 ms guard) goes in
const enterPlace = async (pg, sel) => { await pg.click(sel); await pg.waitForTimeout(320); await pg.click(sel, { force: true }); await pg.waitForTimeout(900); };   // force: the picked place wiggles, so it is never "stable"
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const sizes=[[768,1024],[1024,768]];
for(const [w,h] of sizes){
 const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true});const p=await c.newPage();
 await p.addInitScript(({s})=>{if(!localStorage.getItem('__s')){localStorage.setItem('__s','1');localStorage.setItem('explorer-v4',s)}},{s:v4({levels:ALLDONE})});
 await p.goto(URL);
 const screens=[];
 const shot=async(name)=>{const bad=await p.evaluate(measure);screens.push([name,bad])};
 await shot('map');
 for(const area of ['math','logic','story']){await enterPlace(p, '[data-place=' + area + ']');await shot('list '+area);}
 for(const id of ['math.count.fruit.L1','math.count.fruit.L4','logic.pattern.abab.L2','story.sequence.wash-hands.L4','story.social.help-friend.L1','story.social.help-friend.L4','story.cause-effect.grow-plant.L3']){
   const area=id.startsWith('math')?'math':id.startsWith('logic')?'logic':'story';await enterPlace(p, '[data-place=' + area + ']');await p.tap('[data-level="'+id+'"]');await shot('play '+id);}
 await enterPlace(p, '[data-place=math]');await p.tap('[data-level="math.count.fruit.L1"]');await p.tap('#choices [data-item]:not([data-replay])');await p.tap('#done');await shot('fruit L1 after one wrong');
 await enterPlace(p, '[data-place=story]');await p.tap('[data-level="story.sequence.wash-hands.L1"]');
 for(const [i,k] of [['soap',1],['water',2],['rinse',3],['dry',4]]){await p.tap('#choices [data-item="'+i+'"]');await p.tap('[data-slot="step-'+k+'"]').catch(()=>{});}
 await shot('sorting, cards placed');
 await p.tap('#done');await shot('sorting wrong order feedback');
 await enterPlace(p, '[data-place=home]');await shot('home');
 await p.tap('#parent');await shot('parent');
 screens.forEach(([n,bad])=>chk(w+'x'+h+' '+n+': targets >=48px, gaps >=8px',bad.length===0,bad.slice(0,6)));
 await c.close();}
console.log('\nPASS',pass,'FAIL',fail);await b.close();process.exit(fail?1:0)})();
