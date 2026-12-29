// Legacy regression script (was outside the repo, C:\temp\phase1-dev). PLAYWRIGHT_CORE=<playwright-core> CHROME=<chrome> [SHOTS=<dir/>] node tests/browser/check-legacy-layout.js <port>
require('../helpers/answer-pick.js');
const {chromium}=require(process.env.PLAYWRIGHT_CORE); require('../helpers/static-question.js')(chromium);
const URL='http://127.0.0.1:'+process.argv[2]+'/index.html';
let pass=0,fail=0;const chk=(n,c,extra)=>{if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra===undefined?'':JSON.stringify(extra))}};
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true});
const c=await b.newContext({viewport:{width:768,height:1024},hasTouch:true});
const p=await c.newPage();const cons=[];
p.on('console',m=>{if(['error','warning'].includes(m.type()))cons.push(m.text())});p.on('pageerror',e=>cons.push(e.message));
await p.goto(URL);
const ids=(await p.evaluate(()=>LE.levels.ids())).filter(id=>!/^(story\.(forest\.return-home|storyhouse|garden|farm)|home\.make-together|sea\.concert|cloudhouse)/.test(id));   // the chapters' levels are another matter (check-ch02 and the like)
chk('20 older levels found',ids.length===20,ids.length);
for(const id of ids){
  // open every level directly, with the gate bypassed by a save that has stars everywhere
  await p.evaluate(id=>{const lv={};LE.levels.ids().forEach(x=>{lv[x]={bestStars:1,coinsEarned:0}});state.levels=lv;play(id,1)},id);
  const r=await p.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {t:r.top,b:r.bottom,l:r.left,r:r.right}};
    const slots=[...document.querySelectorAll('[data-slot]')].map(e=>({id:e.dataset.slot,...rect(e),sec:e.closest('.part')?e.closest('.part').querySelector('.traygroup').dataset.group:null}));
    const tray=[...document.querySelectorAll('.opt')].map(e=>({...rect(e),sec:e.closest('.part')?e.closest('.part').querySelector('.traygroup').dataset.group:null}));
    const bad=[];
    slots.forEach(s=>{tray.filter(t=>s.sec===null||t.sec===s.sec).forEach(t=>{if(s.b>t.t+1)bad.push(s.id)})});
    // any candidate of ANOTHER part sitting between a slot and its own candidates?
    const sections=[...document.querySelectorAll('.part')].map(e=>({h:e.querySelector('.parthead').textContent,order:[...e.children].map(x=>x.className.split(' ')[0])}));
    return {slots:slots.length,tray:tray.length,bad,sections,overflowX:document.documentElement.scrollWidth>document.documentElement.clientWidth,hasNum:/[1-2]\uFE0F?\u20E3/.test(document.body.innerText)}
  });
  chk(id+': slot is above its candidates ('+r.slots+' slots, '+r.tray+' cards)',r.slots>0&&r.tray>0&&r.bad.length===0,r.bad);
  chk(id+': fits 768 wide',!r.overflowX);
  if(r.sections.length){
    chk(id+': no number box in the two-part question',!r.hasNum);
    chk(id+': two parts, each heading -> slot -> its candidates',r.sections.length===2&&r.sections.every(s=>s.order.join()==='parthead,slot,traygroup'),r.sections);
  }
  if(process.env.SHOTS&&/L1$/.test(id)&&r.sections.length){await p.screenshot({path:process.env.SHOTS+'LAYOUT-'+id.replace(/\./g,'-')+'.png',fullPage:true})}
}
chk('console clean',cons.length===0,cons);
console.log(pass+' pass, '+fail+' fail');
await b.close();process.exit(fail?1:0)})();
