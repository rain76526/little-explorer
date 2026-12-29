/* UI: the parent page (records, levels, certificates, save problems and rebuild). */
const reasonText={'v9-damaged':'目前的進度檔損壞，原檔已保留不動。','v8-damaged':'上一版（v8）的進度檔損壞，已保留不動。','v7-damaged':'舊版（v7）的進度檔損壞，已保留不動。','v6-damaged':'舊版（v6）的進度檔損壞，已保留不動。','v5-damaged':'舊版（v5）的進度檔損壞，已保留不動。','v4-damaged':'舊版（v4）的進度檔損壞，已保留不動。','v3-damaged':'舊版（v3）的進度檔損壞，已保留不動。','v2-damaged':'舊版（v2）的進度檔損壞，已保留不動。','unsupported':'進度檔含有這個版本看不懂的內容，已保留不動。','v1-damaged':'舊的進度檔損壞，已保留不動。','v1-unmigratable':'舊進度檔無法轉換，已保留不動。','read-failed':'讀不到舊的進度檔，先不動它。','quota':'儲存空間不足，升級後的進度沒有保存，舊進度保持原樣。','write-failed':'無法寫入存檔，升級後的進度沒有保存，舊進度保持原樣。','verify-failed':'存檔寫入後檢查不一致，升級後的進度沒有保存，舊進度保持原樣。'};
const fieldName={coins:'金幣',stars:'累計星數',furniture:'家具',records:'完成紀錄',levels:'關卡進度',certificates:'獎狀',placements:'家具擺放',hero:'角色與衣服',gems:'智慧寶石',tree:'智慧之樹'},statusText={same:'相同','candidate-more':'重建後較多',loss:'⚠ 損壞檔有重建後沒有的內容',unreadable:'⚠ 讀不到，無法比較'},planFail={unavailable:'暫時讀不到存檔。','no-source':'找不到完整的舊進度。',changed:'存檔剛剛有變動。','not-allowed':''},rebuildFail={changed:'存檔在確認期間有變動，已停止，沒有改動任何東西。請重新進入家長紀錄再看一次。','backup-mismatch':'已有一份內容不同的備份佔用了位置，已停止，沒有改動任何東西。','backup-full':'備份空間已滿，已停止，沒有改動任何東西。','backup-failed':'無法備份損壞的存檔，已停止，沒有改動任何東西。'};
const showVal=v=>v===null?'讀不到':Array.isArray(v)?v.length+' 項':String(v);
function rebuildSection(note){const p=store.rebuildPlan();if(!p.ok){note('目前無法重建。'+(planFail[p.reason]||''));return}
note('可以用'+({v7:'上一版（v7）',v6:'更早的版本（v6）',v5:'更早的版本（v5）',v4:'更早的版本（v4）',v3:'更早的版本（v3）',v2:'更早的版本（v2）',v1:'最舊版（v1）'}[p.source])+'的進度重建。下面是損壞的存檔和重建後的比較：');
p.rows.forEach(r=>note(fieldName[r.field]+'：損壞檔 '+showVal(r.damaged)+' → 重建後 '+showVal(r.candidate)+'　'+statusText[r.status]));
note(p.overwrites?'重建後，損壞檔的內容在遊戲內無法還原。原文會先備份保留，但需要請人協助才能取出。':'損壞的舊版存檔原檔保留、不會被改動，但沒有另外備份；重建後遊戲只使用新的存檔。');
if(!p.defaultRebuild)note('⚠ 重建可能讓損壞檔裡比較新的進度消失，建議先不要重建。');
const keep=()=>button('先不要重建',welcome),go=()=>confirmButton(p.defaultRebuild?'用舊進度重建':'仍要重建（無法在遊戲內還原）',()=>{const r=store.rebuild();if(r.ok){info=Object.assign({},info,{reason:null,actions:{rebuild:false,startFresh:false,continueWithoutSaving:false}});state=r.state;balance();showModeNotice();parentPage()}else $('feedback').textContent=rebuildFail[r.reason]||'重建沒有成功，原檔沒有被改動。'});
if(p.defaultRebuild){go();keep()}else{keep();go()}}
function parentPage(){active='';clear('家長學習紀錄','以下為遊戲內完成紀錄，並非兒童發展評估。');for(const [a,n]of [['math','數學'],['logic','邏輯'],['story','語文與社交'],['forest','森林'],['storyhouse','故事屋'],['garden','花園'],['farm','農場'],['sea','海邊'],['cloudhouse','雲屋']].filter(x=>LE.tasks.LEGACY_AREAS.includes(x[0])||state.records.some(r=>r.area===x[0])||LE.home.areaReleased(x[0]))){const r=state.records.filter(x=>x.area===a);const p=document.createElement('p');p.textContent=n+'：完成 '+r.length+' 次；一次全對 '+r.filter(x=>x.attempts===1).length+' 次';$('visual').append(p)}
const note=t=>{const p=document.createElement('p');p.textContent=t;p.style.fontSize='16px';$('visual').append(p)};
if(window.LE&&LE.bgmWire)LE.bgmWire.parentRow(note,$('visual'));
{const gv=LE.gems.view(state),got=gv.filter(g=>g.owned);note('智慧寶石：'+got.length+' / 6'+(got.length?'（'+got.map(g=>g.name).join('、')+'）':'')+'；智慧之樹：'+(LE.gems.restored(state)?'已復甦':'還沒復甦'))}
const cs=state.certificates||[];note('獲得的獎狀（四關全部三顆星才有）：'+(cs.length?'':'還沒有'));cs.map(c=>c.taskId==='home.make-together'?'sea.concert':c.taskId).filter((t,i,a)=>a.indexOf(t)===i).forEach(t=>note(taskTitle(t)));   /* chapter 6 is the sea: the old home certificate is listed as that place, once */
const lk=Object.keys(state.levels||{}).filter(k=>!/^home\.make-together\./.test(k));   /* the old four levels of chapter 6 (my home) stay in the save but are not shown any more */note('關卡進度：'+(lk.length?'':'還沒有'));lk.forEach(k=>{const l=LE.tasks.getLevel(k),e=state.levels[k];note(taskTitle(l.taskId)+' 第 '+l.order+' 關　最佳 '+starsText(e.bestStars)+'　金幣 '+e.coinsEarned+' / 5')});
if(info.v1Changed||info.v2Changed||info.v3Changed||info.v4Changed||info.v5Changed||info.v6Changed||info.v7Changed||info.v8Changed)note('偵測到舊版存檔在升級後又被改過，兩邊的進度可能不同。目前顯示的是新版進度，尚未合併。');
const m=store.mode();
if(m==='blocked')note('這份存檔來自較新版本，請先更新遊戲。存檔沒有被改動。');
else if(m==='readonly'){note((reasonText[info.reason]||'存檔暫時無法使用。')+'現在玩的不會計分、也不會保存。');
if(info.actions.rebuild)rebuildSection(note);
if(info.actions.startFresh)confirmButton('開始全新進度（舊檔不會被改動）',()=>{const r=store.startFresh();if(r.ok){state=r.state;balance();showModeNotice();parentPage()}else $('feedback').textContent='無法建立新進度，舊檔沒有被改動。'});
if(info.actions.continueWithoutSaving)confirmButton('不保存繼續（這次進度不會留下）',()=>{if(store.continueWithoutSaving()){showModeNotice();parentPage()}})}
else if(m==='ephemeral')note('目前是不保存模式：這次的進度關掉就會消失。');
button('返回',welcome)}
$('parent').onclick=parentPage;
