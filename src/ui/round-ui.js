/* UI: playing a level (round rendering, win/fail panels), starting an area, the map. */
// ---- a round of a level (rules: src/game/round.js, content: src/content/levels.js) ----
let round=null,lvl=null,seedUsed=0;
function needText(v){return lvl.answer.type==='count'?'還要放 '+v.need+' 顆':'請先選一個'}
function itemButton(it,inSlot){const b=document.createElement('button');b.className='item'+(inSlot?' sel':'');b.setAttribute('aria-label',it.label+(inSlot?'（已選，再按一下拿出來）':''));b.dataset.item=it.id;b.innerHTML=(it.glyph?'<span class="g">'+it.glyph+'</span>':'')+'<small>'+it.label+'</small>';b.onclick=()=>onItem(it.id);return b}
function renderRound(){const v=round.view();roundView=v;$('visual').replaceChildren();$('choices').replaceChildren();
 if(lvl.sequence){const q=document.createElement('div');q.className='fruit';q.setAttribute('aria-label','寶石順序');q.textContent=lvl.sequence.join(' ')+' ❓';$('visual').append(q)}
 v.slots.forEach(s=>{const def=lvl.slots.find(x=>x.id===s.id);const d=document.createElement('div');d.className='slot';d.dataset.slot=s.id;d.setAttribute('aria-label',def.glyph==='🧺'?'籃子':'答案');const g=document.createElement('span');g.className='g';g.textContent=def.glyph;d.append(g);s.items.forEach(it=>d.append(itemButton(it,true)));for(let i=s.items.length;i<s.capacity;i++){const e=document.createElement('span');e.className='empty';e.setAttribute('aria-hidden','true');d.append(e)}
  if(lvl.answer.type==='count'){const c=document.createElement('span');c.className='dots';c.setAttribute('aria-label','籃子裡有 '+s.items.length+' 顆');c.textContent='●'.repeat(s.items.length)+'○'.repeat(s.capacity-s.items.length);d.append(c)}
  $('visual').append(d)});
 v.tray.forEach(it=>$('choices').append(itemButton(it,false)));
 const done=document.createElement('button');done.id='done';done.textContent='完成';done.disabled=!v.canComplete;done.onclick=onDone;$('choices').append(done);
 const why=document.createElement('span');why.id='why';why.textContent=v.canComplete?'':needText(v);why.style.cssText='font-size:16px;align-self:center';$('choices').append(why)}
function onItem(id){if(!round)return;const r=round.tap(id);if(r.speak.length)say(r.speak);const msg=r.action==='full'?'已經夠了，可以拿出一個再換。':'';renderRound();$('feedback').textContent=msg}
function onDone(){if(!round)return;const c=round.complete();if(c.outcome==='ignored')return;
 if(c.outcome==='not-ready'){$('feedback').textContent=needText(round.view());return}
 if(c.outcome==='correct')return win(c);
 if(c.outcome==='failed')return fail();
 renderRound();$('feedback').textContent=c.speak.length?LE.voiceLines.textOf(c.speak[0]):'再試一次，慢慢想就好。';say(c.speak)}
function win(c){const area=current.area;renderRound();$('choices').replaceChildren();const r=store.commitWin(state,current,c.wrongCount,new Date().toISOString());
 if(r.settled){state=r.state;if(r.saved==='failed')warnSave();balance();$('feedback').textContent=winText(r)}else $('feedback').textContent='任務完成！目前存檔無法使用，這次先不計分。';
 say(c.speak);button('再玩一次',()=>start(area));button('回村莊',welcome)}
function fail(){const area=current.area,id=current.levelId,sd=seedUsed;$('choices').replaceChildren();$('feedback').textContent='沒關係，我們再試一次。';say(['common.fail']);
 button('再試一次',()=>play(id,sd));button('回村莊',welcome)}
function play(levelId,seed){const L=LE.tasks.getLevel(levelId);lvl=LE.levels.get(levelId);active=L.area;seedUsed=seed===undefined?Math.floor(Math.random()*4294967296):seed;
 current=instances.make(L,{seed:seedUsed});clear(lvl.title,lvl.prompt,[lvl.voice.instruction]);round=LE.round.createRound(lvl,{seed:seedUsed});renderRound();say(spoken,false)}
function start(area){active=area;if(store.mode()==='blocked'){active='';clear('需要更新遊戲','這份存檔來自較新版本，請家長先更新遊戲。');return}
 if(area==='home'){clear('我的家園','使用探險獲得的金幣布置房間。',['common.home']);say(spoken,false);$('visual').textContent='🏡 '+state.furniture.join(' ');$('visual').className='fruit';if(!store.canSettle())$('feedback').textContent='目前存檔無法使用，暫時不能買家具。';LE.shop.FURNITURE.forEach(f=>{const b=button(f+' '+LE.shop.PRICE+' 金幣',()=>{if(!store.canSettle())return;const r=LE.shop.buyFurniture(state,f);if(r.ok){state=r.state;save();start('home')}});b.disabled=!store.canSettle()||!LE.shop.canBuy(state,f)});return}
 const id=LE.levels.startLevelFor(area);if(id)play(id)}
document.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{$('hero').style.left=b.style.left;$('hero').style.top=b.style.top;start(b.dataset.place)});$('map').addEventListener('click',e=>{if(e.target!==$('map'))return;const r=$('map').getBoundingClientRect();$('hero').style.left=(e.clientX-r.left)/r.width*100+'%';$('hero').style.top=(e.clientY-r.top)/r.height*100+'%'});function confirmButton(label,fn){let armed=false;const b=button(label,()=>{if(!armed){armed=true;b.textContent='再按一次確認：'+label;return}fn()});return b}
