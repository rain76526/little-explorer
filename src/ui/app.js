/* UI shell: storage, save state, notices, voice helper, the welcome screen. Classic script: the top-level
   const/let/function names are shared with the other src/ui files (load order: app, round-ui, parent). */
const $=id=>document.getElementById(id);function warnSave(){if($('savewarn'))return;const w=document.createElement('div');w.id='savewarn';w.setAttribute('role','status');w.style.cssText='background:#fff3c4;padding:8px 16px;text-align:center;font-size:16px';w.innerHTML=LE.glyphs.html('⚠',LE.artMap.icon('warn'))+' 家長請留意：進度可能無法保存。';document.body.prepend(w)}const store=LE.saveStore.createSaveStore(LE.saveStore.createLocalStorageAdapter(window)),instances=LE.tasks.createInstanceFactory();let info=store.load(),state=info.state,current=null;
function notice(id,text){let n=$(id);if(!n){n=document.createElement('div');n.id=id;n.setAttribute('role','status');n.style.cssText='background:#fff3c4;padding:8px 16px;text-align:center;font-size:16px';document.body.prepend(n)}n.textContent=text}
function showModeNotice(){const m=store.mode();if(m==='readonly')notice('modenote','家長請看：存檔暫時無法使用，現在玩的不會計分，也不會保存。詳情在「家長紀錄」。');else if(m==='blocked')notice('modenote','家長請看：這份存檔來自較新版本，請先更新遊戲。目前無法開始任務。');else if(m==='ephemeral'&&info.status!=='unavailable')notice('modenote','家長已選擇不保存繼續：這次的進度關掉就會消失。');else if($('modenote'))$('modenote').remove()}
if(info.status==='unavailable')warnSave();showModeNotice();
let active='';function balance(){$('balance').innerHTML=LE.glyphs.html('⭐',LE.artMap.icon('star'))+' 累計星數 '+state.stars+'（歷程，非貨幣）　'+LE.glyphs.html('💰',LE.artMap.icon('coin'))+' 金幣 '+state.coins}function save(){if(store.save(state)==='failed')warnSave();balance()}if(info.status==='new')save();else balance();
const voice=LE.voice.createVoicePlayer({speech:window.speechSynthesis,Utterance:window.SpeechSynthesisUtterance,createAudio:()=>new Audio(),setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window)});
const gate=LE.voiceGateFactory.create({busy:()=>voice.busy(),setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window),now:()=>Date.now()});LE.gate=gate;
let spoken=['common.welcome'];
// the reminder: after a while of quiet, say again what to do (coach.js); every screen is armed in clear(), a screen may change what is said with LE.coach.use()
LE.coach=LE.coachFactory.create({setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window),speak:ids=>say(ids,false),busy:()=>voice.busy()||!!(window.LE&&LE.opening&&LE.opening.playing()),hidden:()=>document.hidden});   // the opening story is being told: the reminder waits (it would cut a sentence)
['pointerdown','keydown'].forEach(t=>document.addEventListener(t,()=>LE.coach.touch(),true));
function say(ids,showMissing){const rest=()=>{if(window.LE&&LE.coach)LE.coach.rest()};if(window.LE&&LE.scene&&LE.scene.active()&&ids&&ids.length){const sp=id=>(window.LE&&LE.stories&&LE.stories.speakerOf(id))||undefined;if(ids.some(sp)){LE.scene.say(ids.map(id=>({ids:[id],speaker:sp(id),pose:sp(id)?'wonder':undefined})),rest,true);return{via:'scene'}}return LE.scene.sayIds(ids,rest)}const r=ids&&ids.length?voice.play(ids,{onDone:rest,onUnavailable:()=>{if(showMissing)$('feedback').textContent='此瀏覽器不支援語音朗讀。'}}):voice.speakText($('prompt').textContent,{onDone:rest,onUnavailable:()=>{if(showMissing)$('feedback').textContent='此瀏覽器不支援語音朗讀。'}});return r}
function speak(){say(spoken,true)}$('speak').innerHTML=LE.glyphs.html('🔊',LE.artMap.icon('speaker-task'))+' 聽任務';$('speak').onclick=speak;
function clear(title,prompt,ids){document.body.classList.remove('card-big','card-stack','story-won');if(window.LE&&LE.hintHand)LE.hintHand.clear();voice.stop();if(window.LE&&LE.scene)LE.scene.screenChanged();if(window.LE&&LE.coach)LE.coach.arm(()=>spoken);document.body.classList.remove('in-home');if(window.LE&&LE.placeSelect)LE.placeSelect.clear();if(window.LE&&LE.minigame&&LE.minigame.zone)LE.minigame.zone.onClear();spoken=ids||[];round=null;$('title').textContent=title;$('prompt').textContent=prompt;$('visual').replaceChildren();$('visual').className='';$('choices').replaceChildren();$('feedback').textContent='';$('feedback').classList.remove('sr-only');$('roundhud').hidden=true;$('roundstars').replaceChildren();$('mascot').replaceChildren();$('panel').removeAttribute('data-feedback');if(typeof cancelRoundTimers==='function')cancelRoundTimers();if(window.LE&&LE.bgmWire)LE.bgmWire.screen()}
function button(label,fn,where='choices'){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$(where).append(b);return b}
// a button a child has to find: a big picture with the word under it (the word stays for readers and parents). icon: art-map icon name; fallback: a drawn svg token used if the picture cannot load.
function iconButton(label,icon,fallback,fn,cls,where='choices'){const b=document.createElement('button');b.className='iconbtn '+(cls||'');b.innerHTML='<span class="ib">'+LE.glyphs.html(fallback,LE.artMap.icon(icon))+'</span>';b.append(document.createTextNode(label));b.onclick=fn;$(where).append(b);return b}
const starsText=n=>'★'.repeat(n)+'☆'.repeat(3-n)+'（'+n+' 顆星）';
const taskTitle=id=>LE.tasks.getDefinition(id).title;
// star pictures for the result page (icon.star-full / icon.star-empty; the old ★☆ stay as the fallback); the picture row is hidden from
// screen readers and the words "n 顆星" are read instead
const starsHtml=n=>'<span class="starline" aria-hidden="true">'+LE.glyphs.html('★',LE.artMap.icon('star')).repeat(n)+LE.glyphs.html('☆',LE.artMap.icon('star-empty')).repeat(3-n)+'</span><span class="sr-only">'+n+' 顆星</span>';
const escHtml=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function winParts(r,stars,esc){const t=['任務完成！本輪 '+stars(r.starsGained)];
 if(r.coinsGiven>0)t.push('獲得 '+r.coinsGiven+' 枚金幣（這一關累計 '+r.level.coinsEarned+' / 5）');else t.push('這一關的金幣，星星拿得更多還會再補，最多 5 枚');
 t.push('這一關最佳 '+stars(r.level.bestStars));
 if(r.certificate)t.push('四關全部三顆星！得到「'+esc(taskTitle(r.certificate.taskId))+'」獎狀');
 return t.join('。')+'。'}
function winHtml(r){return winParts(r,starsHtml,escHtml)}
function welcome(){active='';if(window.LE&&LE.scene)LE.scene.leave();if(window.LE&&LE.mapLead){LE.mapLead.clear();LE.mapLead.sync()}clear('歡迎來到星光島','點選地圖上的居民，開始探險！',['common.welcome']);if(window.LE&&LE.coach)LE.coach.calm()}
