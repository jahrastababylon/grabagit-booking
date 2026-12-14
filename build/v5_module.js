/* ================= v5: addresses, rooms, subjects, series, requests, pay ================= */
const bySort=(a,b)=>(a.sort||0)-(b.sort||0)||String(a.name||a.id).localeCompare(String(b.name||b.id));
const LOCS=()=>(db.locs||[]).filter(l=>l.active!==false).sort(bySort);
const locOf=id=>(db.locs||[]).find(l=>l.id===id);
const spaceOf=id=>(db.spaces||[]).find(r=>r.id===id);
const spacesAt=loc=>(db.spaces||[]).filter(r=>r.locationId===loc&&r.active!==false).sort((a,b)=>(a.rehearsal-b.rehearsal)||bySort(a,b));
const SUBJ0=INSTR.map((id,i)=>({id,name_pl:TX.pl['i_'+id],name_en:TX.en['i_'+id],name_uk:TX.uk['i_'+id],kind:'music',sort:i+1,active:true}));
const subjects=()=>(db.subjects&&db.subjects.length?db.subjects:SUBJ0);
const activeSubj=()=>subjects().filter(s=>s.active!==false).sort(bySort);
const subj=id=>{const s=subjects().find(x=>x.id===id);return s?(s['name_'+lang]||s.name_pl||id):(TX[lang]['i_'+id]||TX.pl['i_'+id]||id)};
const locHoursOf=te=>te&&te.locHours&&Object.keys(te.locHours).length?te.locHours:(te?{[LOCS()[0]?.id||'_']:te.hours||{}}:{});
function dayHours(te,k){
 const dow=pd(k).getDay();
 return Object.entries(locHoursOf(te)).map(([loc,h])=>h&&h[dow]?{loc,from:+h[dow][0],to:+h[dow][1]}:null).filter(x=>x&&(x.loc==='_'||!locOf(x.loc)||locOf(x.loc).active!==false));
}
const works=(te,k)=>dayHours(te,k).length>0;
function teacherLoc(te,k,s,e){const h=dayHours(te,k).find(x=>s>=x.from*60&&e<=x.to*60);return h?h.loc:null}
const placeTxt=rid=>{const sp=spaceOf(rid),L=sp?locOf(sp.locationId):null;return sp?`${esc(sp.name)} · ${esc(L?(L.address||L.name):'')}`:(L?esc(L.address):esc(LOCS()[0]?.address||'ul. Friedleina 3/1a, Kraków'))};
const gplace=g=>g&&g.roomId?placeTxt(g.roomId):esc(LOCS()[0]?.address||'ul. Friedleina 3/1a, Kraków');

/* pending move requests hold the new time; Google events block time */
const pendingMoves=()=>(db.moves||[]).filter(m=>m.status==='pending');
function holds(){
 const out=[];pendingMoves().forEach(m=>m.items.forEach(i=>{const l=lesson(i.lessonId);out.push({id:'h:'+i.lessonId,lessonId:i.lessonId,teacherId:i.newTeacher,kidId:l?l.kidId:null,roomId:i.newRoom,date:i.newDate,start:i.newStart,dur:l?l.dur:45,status:'booked',hold:true})}));
 return out;
}
function blockDays(b){
 const out=[];let s=new Date(b.start),g=0;const e=new Date(b.end);
 while(s<e&&g++<40){const de=new Date(s.getFullYear(),s.getMonth(),s.getDate()+1),end=e<de?e:de;out.push({id:b.id,title:b.title,teacherId:b.teacherId,roomId:b.roomId,date:ymd(s),start:fromMin(s.getHours()*60+s.getMinutes()),dur:Math.max(5,Math.round((end-s)/6e4)),block:true,status:'booked'});s=end}
 return out;
}
const blocksOn=date=>(db.blocks||[]).flatMap(blockDays).filter(x=>x.date===date);
const overl=(m,dur,o)=>{const s=toMin(o.start);return m<s+o.dur&&s<m+dur};

function busyOn(date,tid,kidId,ex){
 const exs=new Set([].concat(ex||[]));
 const pub=LIVE&&!isStudio();
 const src=pub?db.busy:db.lessons.concat(holds());
 const a=src.filter(l=>l.date===date&&live(l)&&!exs.has(l.id)&&!(l.lessonId&&exs.has(l.lessonId))&&(l.teacherId===tid||(kidId&&l.kidId===kidId)));
 const b=genSessions(date,date).filter(s=>live(s)&&(s.teacherId===tid||(kidId&&memberOf(s.groupId,kidId,s.orig.slice(0,7)))));
 const c=pub?[]:blocksOn(date).filter(x=>x.teacherId===tid);
 return a.concat(b,c);
}
function roomUse(date){
 if(LIVE&&!isStudio())return (db.roomBusy||[]).filter(x=>x.date===date);
 const ls=db.lessons.filter(l=>l.date===date&&live(l)&&l.roomId).map(l=>({id:l.id,roomId:l.roomId,start:l.start,dur:l.dur}));
 const gs=genSessions(date,date).filter(live).map(s=>({id:s.id,roomId:s.roomId,start:s.start,dur:s.dur})).filter(x=>x.roomId);
 const rb=db.rooms.filter(r=>r.date===date&&live(r)&&r.roomId).map(r=>({id:'rb:'+r.id,bookingId:r.id,roomId:r.roomId,start:r.start,dur:r.hours*60}));
 const hs=holds().filter(h=>h.date===date&&h.roomId).map(h=>({id:h.id,lessonId:h.lessonId,roomId:h.roomId,start:h.start,dur:h.dur}));
 const bl=blocksOn(date).filter(b=>b.roomId).map(b=>({id:'b:'+b.id,roomId:b.roomId,start:b.start,dur:b.dur}));
 return ls.concat(gs,rb,hs,bl);
}
function roomOk(rid,date,start,dur,ex,exBooking){
 if(!rid)return true;const sp=spaceOf(rid);if(!sp||sp.active===false)return false;
 const exs=new Set([].concat(ex||[])),m=toMin(start);
 return !roomUse(date).some(u=>u.roomId===rid&&!exs.has(u.id)&&!(u.lessonId&&exs.has(u.lessonId))&&!(exBooking&&u.bookingId===exBooking)&&overl(m,dur,u));
}
/* null: the address has no rooms (allowed) · false: no room is free */
function pickRoom(loc,date,start,dur,ex){const rs=spacesAt(loc);if(!rs.length)return null;const r=rs.find(x=>roomOk(x.id,date,start,dur,ex));return r?r.id:false}

function slots(tid,date,dur,kidId,ex){
 const te=teacher(tid);if(!te)return[];const hs=dayHours(te,date);if(!hs.length)return[];
 const busy=busyOn(date,tid,kidId,ex);
 const n=new Date(),min=date===todayK()?n.getHours()*60+n.getMinutes()+(isStudio()?0:60):-1;
 const cand=new Set();hs.forEach(h=>{for(let m=h.from*60;m<h.to*60;m+=30)cand.add(m)});
 busy.filter(l=>l.teacherId===tid).forEach(l=>cand.add(toMin(l.start)+l.dur));
 if(bk&&bk.want)cand.add(toMin(bk.want));
 return [...cand].sort((a,b)=>a-b).filter(m=>{
  if(m<min)return false;const loc=teacherLoc(te,date,m,m+dur);if(!loc)return false;
  if(busy.some(l=>overl(m,dur,l)))return false;
  return pickRoom(loc,date,fromMin(m),dur,ex)!==false;
 }).map(fromMin);
}
function locBlock(){
 if(!bk||!bk.start)return '';
 const te=teacher(bk.teacherId),m=toMin(bk.start),loc=teacherLoc(te,bk.date,m,m+bk.dur),L=locOf(loc),rs=spacesAt(loc),ex=bk.exIds||(bk.editId?[bk.editId]:[]);
 const free=rs.filter(r=>roomOk(r.id,bk.date,bk.start,bk.dur,ex));
 if(bk.room&&!free.some(r=>r.id===bk.room))bk.room=null;
 const auto=free[0];
 return (L?`<div class="locl">${ic('pin',16)}<span><b>${esc(L.name)}</b> · ${esc(L.address)}</span></div>`:'')
 +(isStudio()&&rs.length?`<fieldset><legend>${t('roomL')}</legend><div class="chips">${chip('broom','',t('autoRoom')+(auto?' · '+esc(auto.name):''),!bk.room)}${rs.map(r=>`<button type="button" class="ch${bk.room===r.id?' on':''}" data-a="broom:${r.id}" style="--c:${r.color}"${free.includes(r)?'':' disabled'}><i></i>${esc(r.name)}</button>`).join('')}</div></fieldset>`:'');
}
/* lessons of the same series from this one on */
const moveSet=(l,scope)=>scope==='following'&&l.seriesId?db.lessons.filter(x=>x.seriesId===l.seriesId&&x.status==='booked'&&x.date>=l.date).sort(cmp):[l];
function scopeSeg(l,cur,act){
 const n=moveSet(l,'following').length;if(n<2)return '';
 return `<fieldset><legend>${t('scopeL')}</legend><div class="seg">${['one','following'].map(s=>`<button type="button" class="${cur===s?'on':''}" data-a="${act}:${s}">${s==='one'?t('scOne'):t('scFollow').replace('{n}',n)}</button>`).join('')}</div></fieldset>`;
}
function moveExtras(){
 const l=lesson(bk.editId);
 return `${scopeSeg(l,bk.scope||'one','bscope')}
 <div class="form" style="margin-top:12px"><label>${t('mvNoteL')}<textarea data-bk="note" maxlength="500" placeholder="${t('cnotePh')}">${esc(bk.note||'')}</textarea></label></div>
 ${isAdmin()?`<label class="cons" style="margin-top:12px"><input type="checkbox" data-bknow${bk.now?' checked':''}><span>${t('mvNow')}</span></label>`:''}
 <div class="box" style="margin-top:12px">${isStudio()?t('mvInfoS'):t('mvInfoP')}</div>`;
}
const voidMoves=ids=>(db.moves||[]).forEach(m=>{if(m.status==='pending'&&m.items.some(i=>ids.includes(i.lessonId))){m.status='void';m.decided=new Date().toISOString()}});
function saveMove(){
 const b=bk,l=lesson(b.editId),scope=b.scope||'one',note=(b.note||'').trim(),now=!!b.now&&isAdmin();
 track('move_requested',{scope,by:me.role,now});
 if(LIVE)return liveDo(()=>Live.requestMove(l.id,scope,b.date,b.start,b.room||null,b.teacherId!==l.teacherId?b.teacherId:null,note,now),r=>r&&r.applied?t('moved'):t('reqSent'),()=>{jumpTo(b.date);closeSheet()});
 const set=moveSet(l,scope),ids=set.map(x=>x.id),delta=Math.round((pd(b.date)-pd(l.date))/864e5),te=teacher(b.teacherId),m=toMin(b.start);
 const direct=now||(isStudio()&&delta===0&&b.start===l.start&&b.teacherId===l.teacherId);
 const items=[];
 for(const x of set){
  const nd=ymd(addD(pd(x.date),delta)),loc=teacherLoc(te,nd,m,m+x.dur);
  if(!loc||busyOn(nd,te.id,x.kidId,ids).some(o=>overl(m,x.dur,o))){toast(t('e_slot')+': '+fShort(nd));return}
  let nr;
  if(b.room&&spaceOf(b.room)?.locationId===loc&&roomOk(b.room,nd,b.start,x.dur,ids))nr=b.room;
  else if(x.roomId&&spaceOf(x.roomId)?.locationId===loc&&roomOk(x.roomId,nd,b.start,x.dur,ids))nr=x.roomId;
  else nr=pickRoom(loc,nd,b.start,x.dur,ids);
  if(nr===false){toast(t('e_noroom')+': '+fShort(nd));return}
  items.push({lessonId:x.id,oldDate:x.date,oldStart:x.start,oldRoom:x.roomId||null,oldTeacher:x.teacherId,newDate:nd,newStart:b.start,newRoom:nr||null,newTeacher:te.id});
 }
 voidMoves(ids);
 if(direct){items.forEach(i=>Object.assign(lesson(i.lessonId),{date:i.newDate,start:i.newStart,roomId:i.newRoom,teacherId:i.newTeacher}));save();jumpTo(b.date);closeSheet();toast(t('moved'));render();return}
 db.moves.unshift({id:uid(),lessonId:l.id,scope,byRole:isStudio()?'studio':'parent',by:me.id,note,status:'pending',created:new Date().toISOString(),answer:'',items});
 save();jumpTo(l.date);closeSheet();toast(t('reqSent'));render();
}
function saveBook(){
 if(bk.editId)return saveMove();
 if(LIVE){
  const b=bk,plan=terms().map(x=>({start:x.start,dates:datesFrom(x.date).map(ymd)}));if(!plan.length)return;
  let tr=b.trial&&trialOk(b.kidId);if(tr)track('trial_booked');
  return liveDo(async()=>{let made=0,skipped=0;for(const p of plan){const r=await Live.book(b.kidId,b.teacherId,b.instrument,b.dur,p.start,p.dates,tr,b.room);if(r.made)tr=false;made+=r.made;skipped+=r.skipped}return {made,skipped}},
   r=>`${t('booked')}: ${lessonsN(r.made)}${r.skipped?' · '+t('skipped')+': '+r.skipped:''}`,
   r=>{track('booking_created',{n:r.made,skipped:r.skipped,days:plan.length,repeat:b.repeat,by:me.role});jumpTo(plan[0].dates[0]);closeSheet();if(!isStudio())S.view='cal';S.pick=null});
 }
 let made=0,skip=0,firstK=null,tr=bk.trial&&trialOk(bk.kidId);const tl=terms(),te=teacher(bk.teacherId);if(tr)track('trial_booked');
 for(const x of tl){
  const sid=uid();
  for(const d of datesFrom(x.date)){
   const k=ymd(d),m=toMin(x.start),loc=teacherLoc(te,k,m,m+bk.dur);
   if(!loc||!slots(bk.teacherId,k,bk.dur,bk.kidId).includes(x.start)){skip++;continue}
   let room=bk.room&&spaceOf(bk.room)?.locationId===loc&&roomOk(bk.room,k,x.start,bk.dur)?bk.room:pickRoom(loc,k,x.start,bk.dur);
   if(room===false){skip++;continue}
   db.lessons.push({id:uid(),kidId:bk.kidId,teacherId:bk.teacherId,instrument:bk.instrument,date:k,start:x.start,dur:bk.dur,price:tr?0:price(bk.dur),status:'booked',paid:!!tr,trial:!!tr,roomId:room||null,seriesId:sid});
   tr=false;made++;firstK??=k;
  }
 }
 track('booking_created',{n:made,skipped:skip,days:tl.length,repeat:bk.repeat,by:me.role});
 save();if(firstK)jumpTo(firstK);
 closeSheet();if(!isStudio())S.view='cal';S.pick=null;toast(`${t('booked')}: ${lessonsN(made)}${skip?' · '+t('skipped')+': '+skip:''}`);render();
}

/* ---------- requests: who decides, how they look ---------- */
const myTid=()=>db.teacherId||(me&&me.teacherId);
const moveFor=lid=>pendingMoves().find(m=>m.items.some(i=>i.lessonId===lid));
function canDecide(m){
 if(!me)return false;const l=lesson(m.lessonId);
 if(m.byRole==='parent')return isStudio()&&(me.role!=='teacher'||(l&&l.teacherId===myTid())||m.items.some(i=>i.newTeacher===myTid()));
 return !isStudio()&&!!l&&db.kids.some(k=>k.id===l.kidId&&k.parentId===me.id);
}
const mineMove=m=>!!me&&m.by===me.id;
const dS=k=>cap(fmt(pd(k),{weekday:'short',day:'numeric',month:'short'}));
function moveBox(m,ro){
 const it=m.items,f=it[0];if(!f)return '';
 const te=teacher(f.newTeacher),sp=spaceOf(f.newRoom),L=sp?locOf(sp.locationId):null;
 const btns=ro?'':canDecide(m)?`<button class="btn ghost" data-a="mvno:${m.id}">${t('decline')}</button><button class="btn pri" data-a="mvyes:${m.id}">${t('accept')}</button>`
  :mineMove(m)?`<span class="note">${t('waitConfirm')}</span><button class="btn ghost" data-a="mvno:${m.id}">${t('withdraw')}</button>`:`<span class="note">${t('waitConfirm')}</span>`;
 return `<div class="mvbox">${ic('swap',18)}<div><b>${m.byRole==='studio'?t('mvStudio'):t('mvFamily')}</b>
 <p>${esc(dS(f.oldDate))} ${f.oldStart} → <b>${esc(dS(f.newDate))} ${f.newStart}</b>${it.length>1?' · '+t('andNext').replace('{n}',it.length-1):''}</p>
 <small>${esc(te?te.name:'')}${sp?' · '+esc(sp.name):''}${L?' · '+esc(L.name):''}</small>${m.note?`<p class="q">„${esc(m.note)}”</p>`:''}
 ${btns?`<div class="row">${btns}</div>`:''}</div></div>`;
}
function lastAnswer(lid){
 const m=(db.moves||[]).filter(x=>['declined','withdrawn','accepted'].includes(x.status)&&x.items.some(i=>i.lessonId===lid)&&x.decided&&Date.now()-Date.parse(x.decided)<14*864e5)[0];
 if(!m||(!m.answer&&m.status==='accepted'))return '';
 return `<div class="tnote cn">${ic('swap',18)}<div><b>${t(m.status==='accepted'?'mvAccepted':'mvDeclined')}</b>${m.answer?`<p>${esc(m.answer)}</p>`:''}</div></div>`;
}
function movesPanel(){
 const ms=pendingMoves().filter(m=>{const l=lesson(m.lessonId);return l&&(isStudio()||db.kids.some(k=>k.id===l.kidId&&k.parentId===me.id))});
 if(!ms.length)return '';
 const ord=ms.filter(canDecide).concat(ms.filter(m=>!canDecide(m)));
 return `<section class="panel mvp"><h2>${ic('swap',20)} ${t('mvTitle')}</h2>${ord.map(m=>{const l=lesson(m.lessonId),k=kid(l.kidId);return `<div class="mvrow"><span class="mvk">${esc(k?k.name:'')} · ${esc(subj(l.instrument))}${isStudio()&&k?` · <small>${esc(parentOf(k).name)}</small>`:''}</span>${moveBox(m)}</div>`}).join('')}</section>`;
}
function decideMove(id,acc,answer){
 track('move_decided',{acc});
 if(LIVE)return liveDo(()=>Live.decideMove(id,acc,answer),acc?t('mvAccepted'):t('mvDeclined'),()=>closeSheet());
 const m=db.moves.find(x=>x.id===id);if(!m||m.status!=='pending')return;
 const wd=mineMove(m)&&!canDecide(m);
 if(acc){
  const ids=m.items.map(i=>i.lessonId);m.status='void';
  for(const i of m.items){const l=lesson(i.lessonId);if(!l||l.status!=='booked')continue;
   if(busyOn(i.newDate,i.newTeacher,l.kidId,ids).some(o=>overl(toMin(i.newStart),l.dur,o))||!roomOk(i.newRoom,i.newDate,i.newStart,l.dur,ids)){m.status='pending';toast(t('e_slot'));return}}
  m.items.forEach(i=>{const l=lesson(i.lessonId);if(l&&l.status==='booked')Object.assign(l,{date:i.newDate,start:i.newStart,roomId:i.newRoom,teacherId:i.newTeacher})});
 }
 Object.assign(m,{status:acc?'accepted':wd?'withdrawn':'declined',answer:answer||'',decided:new Date().toISOString()});
 save();closeSheet();toast(acc?t('mvAccepted'):t('mvDeclined'));render();
}
function openDecide(id){
 const m=(db.moves||[]).find(x=>x.id===id);if(!m)return;const wd=mineMove(m)&&!canDecide(m);
 openSheet(head(wd?t('withdraw'):t('decline'))+`<div class="shb">${moveBox(m,true)}${wd?'':`<div class="form" style="margin-top:12px"><label>${t('answerL')}<textarea id="mvans" maxlength="500"></textarea></label></div>`}</div>
 <footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('keep')}</button><button class="btn hot" data-a="mvdo:${id}">${wd?t('withdraw'):t('decline')}</button></div></footer>`,isStudio());
}

/* ---------- lesson sheet (family + studio) ---------- */
function openLesson(id,mode){
 if(isTeacher())return openLessonT(id);
 const l=lesson(id);if(!l)return;const k=kid(l.kidId),te=teacher(l.teacherId),st=isStudio(),mv=moveFor(id);
 const h=(dtOf(l)-new Date())/36e5,fut=h>0,free=h>=db.settings.cancelH;
 let foot='',note='';
 if(mode==='cancel'){
  S.cscope=S.cscope||'one';
  note=`${scopeSeg(l,S.cscope,'cscope')}<div class="box${free||st?'':' hot'}"><p>${st?t('cancelTeacher'):free?t('cancelFree'):t('cancelLate')}</p>${l.paid&&(free||st)?`<p>${t('creditNote')}</p>`:''}</div>
  <div class="form" style="margin-top:12px"><label>${st?t('cnoteLS'):t('cnoteL')}<textarea id="cnote" maxlength="500" placeholder="${t('cnotePh')}">${esc(S.cnote||'')}</textarea></label></div>`;
  foot=`<div class="row"><button class="btn ghost" data-a="les:${id}">${t('keep')}</button><button class="btn hot" data-a="docancel:${id}">${t('confirmCancel')}</button></div>`;
 }else{
  S.cscope=null;S.cnote='';
  const b=[];
  if(live(l)&&!l.paid&&l.price&&(!st||canMoney()))b.push(st?`<button class="btn pri" data-a="cash:${id}">${t('markCash')}</button>`:`<button class="btn pri" data-a="payone:les:${id}">${t('pay')} ${zl(l.price)}</button>`);
  if(fut&&(l.status==='booked'||(st&&l.status==='cancelled'))&&(st||free))b.push(`<button class="btn ghost" data-a="resch:${id}">${t('reschedule')}</button>`);
  if(fut&&l.status==='booked')b.push(`<button class="btn ghost red" data-a="cancel:${id}">${st?t('studioCancel'):t('cancel')}</button>`);
  if(fut&&!free&&!st&&l.status==='booked')note=`<div class="box">${t('lateNote')}</div>`;
  foot=b.length?`<div class="row">${b.join('')}</div>`:`<div class="row"><button class="btn ghost" data-a="close">${t('close')}</button></div>`;
 }
 const p=parentOf(k);
 openSheet(head(esc(k.name)+' · '+esc(subj(l.instrument)))+`<div class="shb">${mv&&mode!=='cancel'?moveBox(mv):''}<dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(l.date)))}, ${l.start}–${fromMin(toMin(l.start)+l.dur)}</dd>
 <dt>${t('teacher')}</dt><dd>${esc(te?te.name:'')}</dd>
 ${st?`<dt>${t('family')}</dt><dd><button class="lnk" data-a="fam:${p.id}">${esc(p.name)}</button><br>${esc(p.phone||'')} · ${esc(p.email||'')}</dd>`:''}
 ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${l.dur} ${t('min')} ${badge(l)}</dd>`:`<dt>${t('price')}</dt><dd>${l.trial?t('st_trial'):zl(l.price)} · ${l.dur} ${t('min')} &nbsp;${l.trial?'':badge(l)}</dd>`}
 <dt>${t('place')}</dt><dd>${placeTxt(l.roomId)}</dd></dl>${lastAnswer(id)}${cancelBox(l)}${noteBox(l.note,l.attended)}${note}</div><footer class="shf">${foot}</footer>`,st);
}
function doCancel(id){
 const msg=($('#cnote')?.value||'').trim().slice(0,500),scope=S.cscope||'one';S.cscope=null;S.cnote='';
 track('lesson_cancelled',{by:me.role,msg:!!msg,scope});
 if(LIVE)return liveDo(()=>Live.cancel(id,msg,scope),t('cancelledT'),()=>{closeSheet();S.pick=null});
 const l=lesson(id),set=moveSet(l,scope);voidMoves(set.map(x=>x.id));
 set.forEach(x=>{const h=(dtOf(x)-new Date())/36e5;
  if(isStudio()||h>=db.settings.cancelH){x.status='cancelled';if(x.paid&&x.price){const p=parentOf(kid(x.kidId));p.credit=(p.credit||0)+x.price}x.paid=false}else x.status='late';
  Object.assign(x,{cancelNote:msg,cancelledBy:isStudio()?'studio':'parent',cancelledAt:new Date().toISOString()})});
 save();closeSheet();S.pick=null;toast(t('cancelledT'));render();
}

/* ---------- week grid: by teacher or by room; day view with a column per room ---------- */
const itemRoom=x=>isGrp(x)?(group(x.groupId)?.roomId||null):x.roomId||null;
function wkTools(){
 if(isTeacher())return '';
 const rf=LOCS().map(L=>spacesAt(L.id).map(r=>chip('rf',r.id,esc(r.name)+` <small>${esc(L.name)}</small>`,S.rf===r.id,r.color)).join('')).join('');
 return `<div class="wtools"><div class="seg">${[['week',t('wkWeek')],['day',t('wkDay')]].map(([v,l])=>`<button class="${S.wview===v?'on':''}" data-a="wview:${v}">${l}</button>`).join('')}</div>
 ${S.wview==='week'?`<div class="seg">${[['t',t('byT')],['r',t('byR')]].map(([v,l])=>`<button class="${S.wby===v?'on':''}" data-a="wby:${v}">${l}</button>`).join('')}</div>`:''}</div>
 ${S.wview==='week'?(S.wby==='t'?`<div class="ch-row">${chip('tf','all',t('all'),S.tf==='all')}${db.teachers.map(x=>chip('tf',x.id,esc(x.name),S.tf===x.id,x.color)).join('')}</div>`
  :`<div class="ch-row">${chip('rf','all',t('all'),S.rf==='all')}${rf}</div>`):''}`;
}
function blkHTML(l,pos,byRoom){
 const c=byRoom?(spaceOf(itemRoom(l))?.color||'#8a8f98'):teacher(l.teacherId)?.color||'#8a8f98';
 const st=`--c:${c};${pos}`,sp=spaceOf(itemRoom(l)),rn=sp?`<small>${esc(sp.name)}</small>`:'',hold=!isGrp(l)&&moveFor(l.id)?' req':'';
 if(isGrp(l)){const g=group(l.groupId);return `<button class="blk grp ${l.status}" data-a="gs:${l.id}" style="${st}"><b>${l.start} ${esc(g.name)}</b>${members(g.id,l.orig.slice(0,7)).length}/${g.cap} ${rn}</button>`}
 return `<button class="blk ${l.status}${hold}${canMoney()&&!l.paid&&live(l)&&l.price?' unpaid':''}" data-a="les:${l.id}" style="${st}"><b>${l.start} ${esc(kid(l.kidId)?.name||'')}</b>${esc(subj(l.instrument))} ${rn}</button>`;
}
function aWeek(){
 S.wview=S.wview||'week';S.wby=S.wby||'t';S.rf=S.rf||'all';
 if(isTeacher()){S.tf=myTid();S.wview='week';S.wby='t'}
 if(S.wview==='day')return aDayRooms();
 const H0=8,H1=22,PX=48,ws=S.week,tk=todayK(),byR=S.wby==='r';
 const days=[...Array(7)].map((_,i)=>addD(ws,i));
 const keep=l=>byR?(S.rf==='all'||itemRoom(l)===S.rf):(S.tf==='all'||l.teacherId===S.tf);
 const ls=adminItems(ymd(days[0]),ymd(days[6])).filter(keep);
 const rbk=byR?db.rooms.filter(r=>r.roomId&&(S.rf==='all'||r.roomId===S.rf)&&r.date>=ymd(days[0])&&r.date<=ymd(days[6])&&live(r)):[];
 const tf=!byR&&S.tf!=='all'?teacher(S.tf):null;
 const title=`${fmt(days[0],{day:'numeric',month:'short'})} – ${fmt(days[6],{day:'numeric',month:'short',year:'numeric'})}`;
 const heads=days.map(d=>`<div class="wh${ymd(d)===tk?' now':''}">${fmt(d,{weekday:'short'})}<b>${d.getDate()}</b></div>`).join('');
 const times=[...Array(H1-H0)].map((_,i)=>`<span style="top:${i*PX}px">${i?pad(H0+i)+':00':''}</span>`).join('');
 const cols=days.map(d=>{
  const k=ymd(d),arr=ls.filter(l=>l.date===k).concat(rbk.filter(r=>r.date===k).map(r=>({...r,kind:'room',dur:r.hours*60}))).sort(cmp),lanes=[],lane=new Map();
  const gb=blocksOn(k).filter(b=>byR?(b.roomId&&(S.rf==='all'||b.roomId===S.rf)):(b.teacherId&&(S.tf==='all'||b.teacherId===S.tf)));
  arr.forEach(l=>{const s=toMin(l.start);let i=lanes.findIndex(e=>e<=s);if(i<0){i=lanes.length;lanes.push(0)}lanes[i]=s+l.dur;lane.set(l,i)});
  const n=Math.max(1,lanes.length);
  let off='';if(tf){const hs=dayHours(tf,k);if(!hs.length)off=`<div class="off" style="top:0;height:100%"></div>`;else{const a=Math.min(...hs.map(h=>h.from)),b=Math.max(...hs.map(h=>h.to));off=`<div class="off" style="top:0;height:${Math.max(0,a-H0)*PX}px"></div><div class="off" style="top:${(b-H0)*PX}px;bottom:0"></div>`}}
  const pos=l=>{const s=toMin(l.start)-H0*60;return `top:${s/60*PX+1}px;height:${Math.max(18,l.dur/60*PX-2)}px;left:calc(${lane.get(l)}*100%/${n} + 2px);width:calc(100%/${n} - 4px)`};
  const blks=arr.map(l=>isRoom(l)?`<button class="blk rb" data-a="room:${l.id}" style="--c:${spaceOf(l.roomId)?.color||ROOMC};${pos(l)}"><b>${l.start} ${t('rehearsal')}</b>${esc(spaceOf(l.roomId)?.name||'')}</button>`:blkHTML(l,pos(l),byR)).join('')
   +gb.map(b=>`<div class="blk gblock" style="top:${(toMin(b.start)-H0*60)/60*PX+1}px;height:${Math.max(14,b.dur/60*PX-2)}px;left:2px;right:2px" title="${esc(b.title)}"><b>${ic('lock',12)} ${esc(b.title||t('gBlock'))}</b></div>`).join('');
  return `<div class="col${k===tk?' now':''}" data-a="slot:${k}" style="height:${(H1-H0)*PX}px">${off}${blks}</div>`;
 }).join('');
 return abar(title,`<button class="btn ghost" data-a="wtoday">${t('today')}</button><button class="ib" data-a="wprev" aria-label="‹">${ic('left')}</button><button class="ib" data-a="wnext" aria-label="›">${ic('right')}</button>`)
 +wkTools()+`<div class="wkw"><div class="wk"><div class="wh"></div>${heads}<div class="tl" style="height:${(H1-H0)*PX}px">${times}</div>${cols}</div></div>${isTeacher()?'':`<p class="note">${t('clickSlot')}</p>`}`;
}
function aDayRooms(){
 const H0=8,H1=22,PX=48,k=S.dsel||todayK(),tk=todayK();
 const items=adminItems(k,k).filter(live),rbk=db.rooms.filter(r=>r.date===k&&live(r)&&r.roomId),gb=blocksOn(k).filter(b=>b.roomId);
 const cols=[];LOCS().forEach(L=>spacesAt(L.id).forEach(r=>cols.push({r,L})));
 const loose=items.filter(x=>!itemRoom(x)||!spaceOf(itemRoom(x)));
 const times=[...Array(H1-H0)].map((_,i)=>`<span style="top:${i*PX}px">${i?pad(H0+i)+':00':''}</span>`).join('');
 const colHTML=(arr,rid,c)=>{const lanes=[],lane=new Map();arr.sort(cmp).forEach(l=>{const s=toMin(l.start);let i=lanes.findIndex(e=>e<=s);if(i<0){i=lanes.length;lanes.push(0)}lanes[i]=s+l.dur;lane.set(l,i)});const n=Math.max(1,lanes.length);
  const pos=l=>`top:${(toMin(l.start)-H0*60)/60*PX+1}px;height:${Math.max(18,l.dur/60*PX-2)}px;left:calc(${lane.get(l)}*100%/${n} + 2px);width:calc(100%/${n} - 4px)`;
  return `<div class="col" ${rid?`data-a="rslot:${rid}"`:''} style="height:${(H1-H0)*PX}px">${arr.map(l=>isRoom(l)?`<button class="blk rb" data-a="room:${l.id}" style="--c:${c};${pos(l)}"><b>${l.start} ${t('rehearsal')}</b>${esc(user(l.parentId)?.name||l.band||'')}</button>`:blkHTML(l,pos(l),false)).join('')}
  ${rid?gb.filter(b=>b.roomId===rid).map(b=>`<div class="blk gblock" style="top:${(toMin(b.start)-H0*60)/60*PX+1}px;height:${Math.max(14,b.dur/60*PX-2)}px;left:2px;right:2px" title="${esc(b.title)}"><b>${ic('lock',12)} ${esc(b.title||t('gBlock'))}</b></div>`).join(''):''}</div>`};
 const heads=cols.map(({r,L})=>`<div class="wh rh" style="--c:${r.color}"><i></i>${esc(r.name)}<small>${esc(L.name)}</small></div>`).join('')+(loose.length?`<div class="wh rh">${t('noRoomCol')}</div>`:'');
 const body=cols.map(({r})=>colHTML(items.filter(x=>itemRoom(x)===r.id).concat(rbk.filter(b=>b.roomId===r.id).map(b=>({...b,kind:'room',dur:b.hours*60}))),r.id,r.color)).join('')+(loose.length?colHTML(loose,null):'');
 const n=cols.length+(loose.length?1:0);
 return abar(cap(fLong(pd(k))),`<button class="btn ghost" data-a="dday:0">${t('today')}</button><button class="ib" data-a="dday:-1" aria-label="‹">${ic('left')}</button><button class="ib" data-a="dday:1" aria-label="›">${ic('right')}</button>`)
 +wkTools()+(n?`<div class="wkw"><div class="wk" style="grid-template-columns:52px repeat(${n},minmax(120px,1fr));min-width:${52+n*130}px"><div class="wh"></div>${heads}<div class="tl" style="height:${(H1-H0)*PX}px">${times}</div>${body}</div></div><p class="note">${t('clickRoom')}</p>`:`<p class="note">${t('noRoomsYet')}</p>`);
}

/* ---------- rehearsal rooms (family tab) ---------- */
let rm=null;
const RS=()=>db.settings.room||DEF.room;
const rehRooms=()=>(db.spaces||[]).filter(r=>r.rehearsal&&r.active!==false).sort((a,b)=>bySort(locOf(a.locationId)||{},locOf(b.locationId)||{})||bySort(a,b));
const rate=(r,people)=>people<=2?r.priceSmall:r.priceGroup;
function roomStarts(rid,date,hours){
 const s=RS(),out=[],nowM=date===todayK()?new Date().getHours()*60+new Date().getMinutes():-1;
 for(let h=s.open;h+hours<=s.close;h++){const a=h*60;if(a<=nowM)continue;if(!roomOk(rid,date,pad(h)+':00',hours*60))continue;out.push(pad(h)+':00')}
 return out;
}
function photoBox(r,big){
 const ph=(r.photos||[]).filter(Boolean);
 if(!ph.length)return `<div class="ph none" style="--c:${r.color}">${ic('room',big?44:28)}</div>`;
 return `<div class="ph${big?' big':''}"><img src="${esc(ph[0])}" alt="${esc(r.name)}" loading="lazy">${ph.length>1?`<div class="thumbs">${ph.slice(1,5).map(u=>`<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</div>`:''}</div>`;
}
function vRoom(){
 const rs=rehRooms(),mine=db.rooms.filter(r=>r.parentId===me.id&&live(r)&&r.date>=todayK()).sort(cmp);
 return `<div class="pt"><h1>${t('nav_room')}</h1></div><p class="note" style="margin-top:-6px;max-width:60ch">${t('roomD')}</p>
 ${mine.length?`<section class="panel"><h2>${t('roomMine')}</h2><div class="list">${mine.map(r=>itemHTML(roomItem(r))).join('')}</div></section>`:''}
 ${rs.length?`<div class="rgrid">${rs.map(r=>{const L=locOf(r.locationId);return `<article class="panel rcard">${photoBox(r,true)}<div class="rb"><div class="rt"><h2>${esc(r.name)}</h2><span class="rdot" style="--c:${r.color}"></span></div>
 <p class="addr">${ic('pin',15)} ${esc(L?L.name+' · '+L.address:'')}</p>${r.description?`<p>${esc(r.description).replace(/\n/g,'<br>')}</p>`:''}
 <dl class="prices"><div><dt>${t('pSmall')}</dt><dd>${zl(r.priceSmall)}<small>/h</small></dd></div><div><dt>${t('pGroup')}</dt><dd>${zl(r.priceGroup)}<small>/h</small></dd></div><div><dt>${t('capL')}</dt><dd>${r.capacity}</dd></div></dl>
 <button class="btn pri" data-a="roomnew:${r.id}">${ic('plus')} ${t('roomBook')}</button></div></article>`}).join('')}</div>`:`<section class="panel"><p class="empty">${t('noRooms')}</p></section>`}`;
}
function openRoom(rid,seg){
 const rs=rehRooms();if(!rs.length){toast(t('noRooms'));return}
 rm={roomId:rid&&spaceOf(rid)?rid:rs[0].id,date:todayK(),hours:1,start:null,band:'',people:1,seg:!!seg};
 for(let i=0;i<21;i++){const k=ymd(addD(new Date(),i));if(roomStarts(rm.roomId,k,1).length){rm.date=k;break}}
 if(!seg)openSheet('');renderRoom(seg?bookSeg():'');
}
function renderRoom(modeSeg=''){
 const body=sh.querySelector('.shb'),top=body?body.scrollTop:0,strip=sh.querySelector('.strip'),sl0=strip?strip.scrollLeft:null;
 const r=spaceOf(rm.roomId),L=locOf(r.locationId),st=roomStarts(r.id,rm.date,rm.hours);if(rm.start&&!st.includes(rm.start))rm.start=null;
 rm.people=Math.min(Math.max(1,rm.people),r.capacity);
 const days=[...Array(28)].map((_,i)=>addD(pd(todayK()),i)),pr=rate(r,rm.people);
 sh.innerHTML=head(t('roomBook'))+`<div class="shb">${modeSeg}
 ${rehRooms().length>1?`<fieldset><legend>${t('roomL')}</legend><div class="chips">${rehRooms().map(x=>chip('rroom',x.id,esc(x.name)+` <small>${esc(locOf(x.locationId)?.name||'')}</small>`,x.id===r.id,x.color)).join('')}</div></fieldset>`:''}
 <div class="locl">${ic('pin',16)}<span><b>${esc(r.name)}</b> · ${esc(L?L.address:'')}</span></div>
 <fieldset><legend>${t('peopleL')}</legend><div class="stepper"><button type="button" class="ib" data-a="rppl:-1" aria-label="−"${rm.people<=1?' disabled':''}>−</button><b>${rm.people}</b><button type="button" class="ib" data-a="rppl:1" aria-label="+"${rm.people>=r.capacity?' disabled':''}>+</button><span class="note">${rm.people<=2?t('pSmall'):t('pGroup')} · ${zl(pr)}/h</span></div></fieldset>
 <fieldset><legend>${t('hoursL')}</legend><div class="chips">${[1,2,3,4].map(h=>chip('rhrs',h,h+' h',h===rm.hours)).join('')}</div></fieldset>
 <fieldset><legend>${t('day')}</legend><div class="strip">${days.map(d=>{const k=ymd(d);return `<button type="button" class="dy${k===rm.date?' on':''}" data-a="rday:${k}"><small>${fmt(d,{weekday:'short'})}</small><b>${d.getDate()}</b><small>${fmt(d,{month:'short'})}</small></button>`}).join('')}</div></fieldset>
 <fieldset><legend>${t('roomFree')} · ${esc(fLong(pd(rm.date)))}</legend>${st.length?`<div class="chips tms">${st.map(x=>chip('rst',x,x+'–'+fromMin(toMin(x)+rm.hours*60),x===rm.start)).join('')}</div>`:`<p class="note">${t('noSlots')}</p>`}</fieldset>
 <div class="form"><label>${t('band')}<input type="text" data-rm="band" maxlength="80" value="${esc(rm.band)}"></label></div>
 <div class="box" style="margin-top:12px">${t('roomCancel')}</div>
 </div><footer class="shf"><div><small>${rm.hours} h × ${zl(pr)}</small><b>${zl(pr*rm.hours)}</b></div><button class="btn pri" data-a="rsave"${rm.start?'':' disabled'}>${t('roomBook')}</button></footer>`;
 sh.querySelector('.shb').scrollTop=top;
 const ns=sh.querySelector('.strip');if(sl0!==null)ns.scrollLeft=sl0;else{const on=ns.querySelector('.on');if(on)ns.scrollLeft=on.offsetLeft-ns.offsetLeft-8}
}
const reRoom=()=>renderRoom(rm.seg?bookSeg():'');
function saveRoom(){
 if(!rm.start)return;const x={...rm},r=spaceOf(x.roomId);track('room_booked',{hours:x.hours,people:x.people});
 const done=()=>{jumpTo(x.date);closeSheet();S.view='room'};
 if(LIVE)return liveDo(()=>Live.bookRoom(x),t('roomBooked'),done);
 if(!roomStarts(x.roomId,x.date,x.hours).includes(x.start)){toast(t('e_slot'));reRoom();return}
 db.rooms.push({id:uid(),parentId:me.id,roomId:x.roomId,people:x.people,date:x.date,start:x.start,hours:x.hours,price:rate(r,x.people)*x.hours,promo:false,band:x.band.trim(),status:'booked',paid:false});
 save();done();toast(t('roomBooked'));render();
}
function openRoomDetail(id,mode){
 const r=db.rooms.find(x=>x.id===id);if(!r)return;
 const st=isStudio(),h=(dtOf(r)-new Date())/36e5,fut=h>0,free=h>=db.settings.cancelH,u=user(r.parentId),sp=spaceOf(r.roomId);
 let foot,note='';
 if(mode==='cancel'){
  note=`<div class="box${free||st?'':' hot'}"><p>${st?t('cancelTeacher'):free?t('cancelFree'):t('cancelLate')}</p>${r.paid&&(free||st)?`<p>${t('creditNote')}</p>`:''}</div>`;
  foot=`<div class="row"><button class="btn ghost" data-a="room:${id}">${t('keep')}</button><button class="btn hot" data-a="rdocancel:${id}">${t('confirmCancel')}</button></div>`;
 }else{
  const b=[];
  if(live(r)&&!r.paid&&(!st||canMoney()))b.push(st?`<button class="btn pri" data-a="rcash:${id}">${t('markCash')}</button>`:`<button class="btn pri" data-a="payone:room:${id}">${t('pay')} ${zl(r.price)}</button>`);
  if(fut&&r.status==='booked'&&!isTeacher())b.push(`<button class="btn ghost red" data-a="rcancel:${id}">${st?t('studioCancel'):t('cancel')}</button>`);
  foot=`<div class="row">${b.join('')||`<button class="btn ghost" data-a="close">${t('close')}</button>`}</div>`;
 }
 openSheet(head(esc(sp?sp.name:t('room'))+(r.band?' · '+esc(r.band):''))+`<div class="shb">${sp?photoBox(sp):''}<dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(r.date)))}, ${r.start}–${fromMin(toMin(r.start)+r.hours*60)}</dd>
 ${st&&u?`<dt>${t('family')}</dt><dd><button class="lnk" data-a="fam:${u.id}">${esc(u.name)}</button><br>${esc(u.phone||'')} · ${esc(u.email||'')}</dd>`:''}
 <dt>${t('peopleL')}</dt><dd>${r.people||1}</dd>
 ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${r.hours} h ${badge(r)}</dd>`:`<dt>${t('price')}</dt><dd>${zl(r.price)} · ${r.hours} h &nbsp;${badge(r)}</dd>`}
 <dt>${t('place')}</dt><dd>${placeTxt(r.roomId)}</dd></dl>${note}</div><footer class="shf">${foot}</footer>`,st);
}
function doCancelRoom(id){
 track('room_cancelled',{by:me.role});
 if(LIVE)return liveDo(()=>Live.cancelRoom(id),t('cancelledT'));
 const r=db.rooms.find(x=>x.id===id),h=(dtOf(r)-new Date())/36e5;
 if(isStudio()||h>=db.settings.cancelH){r.status='cancelled';if(r.paid){const p=user(r.parentId);p.credit=(p.credit||0)+r.price;r.paid=false}}else r.status='late';
 save();closeSheet();toast(t('cancelledT'));render();
}
function aRoom(){
 const tk=todayK(),from=ymd(addD(new Date(),-14)),ws=ymd(monday(new Date())),we=ymd(addD(monday(new Date()),6)),mk=curM();
 const all=db.rooms.filter(r=>r.date>=from).sort(cmp),up=all.filter(r=>r.date>=tk),past=all.filter(r=>r.date<tk).reverse();
 const wh=db.rooms.filter(r=>live(r)&&r.date>=ws&&r.date<=we).reduce((a,r)=>a+r.hours,0);
 const rev=db.rooms.filter(r=>r.paid&&r.date.slice(0,7)===mk).reduce((a,r)=>a+r.price,0);
 const row=r=>{const sp=spaceOf(r.roomId);return `<tr class="trc" data-a="room:${r.id}"><td data-l="${t('when')}"><b>${esc(fShort(r.date))}</b> ${r.start}–${fromMin(toMin(r.start)+r.hours*60)}</td><td data-l="${t('roomL')}"><span class="rdot" style="--c:${sp?sp.color:ROOMC}"></span> ${esc(sp?sp.name:'—')}</td><td data-l="${t('family')}">${esc(user(r.parentId)?.name||'—')}${r.band?`<br><small class="note">${esc(r.band)}</small>`:''}</td><td class="num" data-l="${t('peopleL')}">${r.people||1}</td><td class="num" data-l="h">${r.hours} h</td>${canMoney()?`<td class="num" data-l="${t('price')}">${zl(r.price)}</td>`:''}<td data-l="">${badge(r)}</td></tr>`};
 const tbl=rs=>rs.length?`<div class="scroll"><table class="stack"><thead><tr><th>${t('when')}</th><th>${t('roomL')}</th><th>${t('family')}</th><th class="num">${t('peopleL')}</th><th class="num">h</th>${canMoney()?`<th class="num">${t('price')}</th>`:''}<th></th></tr></thead><tbody>${rs.map(row).join('')}</tbody></table></div>`:`<p class="note">${t('noRoom')}</p>`;
 return abar(t('a_room'))+`<div class="kpis">${kpi(t('roomWeek'),wh)}${kpi(t('upcomingR'),up.filter(live).length)}${canMoney()?kpi(t('roomRev'),zl(rev)):''}</div>
 <section class="panel"><h2>${t('upcomingR')}</h2>${tbl(up)}</section><section class="panel" style="margin-top:16px"><h2>${t('pastR')}</h2>${tbl(past)}</section>`;
}

/* ---------- students: paper documents ---------- */
function aKids(){
 const q=(S.q||'').trim().toLowerCase(),mk=curM(),adm=isAdmin();
 const ks=db.kids.filter(k=>!k.archived).map(k=>({k,p:parentOf(k)})).filter(({k,p})=>!q||(k.name+' '+p.name+' '+subj(k.instrument)).toLowerCase().includes(q)).sort((a,b)=>a.k.name.localeCompare(b.k.name));
 const tch=k=>[...new Set(db.lessons.filter(l=>l.kidId===k.id&&live(l)&&l.date>=ymd(addD(new Date(),-30))).map(l=>teacher(l.teacherId)?.name).filter(Boolean))].join(', ');
 const grs=k=>db.enr.filter(e=>e.kidId===k.id&&inM(e,mk)).map(e=>group(e.groupId)?.name).filter(Boolean).join(', ');
 const ck=(k,f,lb)=>`<label class="dock"><input type="checkbox" data-doc="${k.id}:${f}"${k[f]?' checked':''}${adm?'':' disabled'}><span>${lb}</span></label>`;
 const nReg=db.kids.filter(k=>!k.archived&&k.docReg).length,nImg=db.kids.filter(k=>!k.archived&&k.docImage).length,n=db.kids.filter(k=>!k.archived).length;
 return abar(t('a_kids'),`<input class="search" id="q" type="search" placeholder="${t('search')}" value="${esc(S.q||'')}" data-q>`)
 +`<div class="kpis">${kpi(t('a_kids'),n)}${kpi(t('docReg'),nReg+' / '+n,nReg<n?'warn':'')}${kpi(t('docImg'),nImg+' / '+n)}</div>
 <section class="panel"><p class="note" style="margin-top:0">${t('docHint')}</p><div class="scroll"><table class="stack"><thead><tr><th>${t('kidName')}</th><th>${t('family')}</th><th>${t('teachers')}</th><th>${t('groupsT')}</th><th>${t('docReg')}</th><th>${t('docImg')}</th></tr></thead><tbody>
 ${ks.map(({k,p})=>`<tr><td data-l="${t('kidName')}"><span class="kn"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><span><b>${esc(k.name)}</b><small class="note">${esc(subj(k.instrument))}${k.year?' · '+esc(k.year):''}</small></span></span></td>
 <td data-l="${t('family')}"><button class="lnk" data-a="fam:${p.id}">${esc(p.name)}</button><br><small class="note">${esc(p.phone||'')}</small></td><td data-l="${t('teachers')}">${esc(tch(k))||'—'}</td><td data-l="${t('groupsT')}">${esc(grs(k))||'—'}</td>
 <td data-l="${t('docReg')}">${ck(k,'docReg',t('signed'))}</td><td data-l="${t('docImg')}">${ck(k,'docImage',t('signed'))}</td></tr>`).join('')||`<tr><td colspan="6" class="note">${t('none')}</td></tr>`}</tbody></table></div></section>`;
}
function setDoc(kidId,field,on){
 const k=kid(kidId);if(!k||!isAdmin())return;track('kid_doc',{field,on});
 if(LIVE){liveDo(()=>Live.setDocs(kidId,{[field==='docReg'?'doc_regulamin':'doc_image']:on}),t('saved'),()=>{});return}
 k[field]=on;save();toast(t('saved'));render();
}

/* ---------- addresses, rooms, subjects (admin) ---------- */
function aPlaces(){
 return abar(t('a_places'),`<button class="btn ghost" data-a="locedit:new">${ic('plus')} ${t('addLoc')}</button>`)
 +`<p class="note" style="margin-top:-8px;max-width:70ch">${t('placesHint')}</p>`
 +LOCS().map(L=>`<section class="panel loc"><div class="loch"><span class="ti">${ic('pin',22)}</span><div><h2>${esc(L.name)}</h2><p class="note">${esc(L.address)}</p></div><button class="btn ghost" data-a="locedit:${L.id}">${t('edit')}</button><button class="btn pri" data-a="roomedit:new:${L.id}">${ic('plus')} ${t('addRoom')}</button></div>
 ${spacesAt(L.id).length?`<div class="rgrid sm">${spacesAt(L.id).map(r=>`<button class="rcard sm" data-a="roomedit:${r.id}">${photoBox(r)}<span class="rb"><span class="rt"><b>${esc(r.name)}</b><span class="rdot" style="--c:${r.color}"></span></span>
 <small class="note">${r.rehearsal?`<span class="tag">${t('rehTag')}</span> ${zl(r.priceSmall)} / ${zl(r.priceGroup)} · `:''}${t('capL')}: ${r.capacity}${db.gcal&&db.gcal['room:'+r.id]?' · Google ✓':''}</small></span></button>`).join('')}</div>`:`<p class="note">${t('noRoomsLoc')}</p>`}</section>`).join('')
 +((db.locs||[]).some(l=>l.active===false)?`<p class="note">${t('inactiveLocs')}: ${(db.locs||[]).filter(l=>l.active===false).map(l=>esc(l.name)).join(', ')}</p>`:'');
}
function openLocForm(id){
 const L=id==='new'?{id:'new',name:'',address:'',active:true,sort:(db.locs||[]).length+1}:locOf(id);
 openSheet(head(id==='new'?t('addLoc'):esc(L.name))+`<form id="floc" data-id="${esc(L.id)}"><div class="shb form">
 <label>${t('locName')}<input name="name" type="text" value="${esc(L.name)}" required maxlength="60"></label>
 <label>${t('locAddr')}<input name="address" type="text" value="${esc(L.address)}" maxlength="140"></label>
 ${id==='new'?'':`<label class="cons"><input type="checkbox" name="active"${L.active!==false?' checked':''}><span>${t('activeLoc')}</span></label><p class="note">${t('removeHint')}</p>`}
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`,true);
}
function openRoomForm(id,locId){
 const r=id==='new'?{id:'new',locationId:locId,name:'',color:TCOL[(db.spaces||[]).length%TCOL.length],description:'',photos:[],rehearsal:false,priceSmall:30,priceGroup:50,capacity:6,active:true,sort:spacesAt(locId).length+1}:spaceOf(id);
 S.photos=[...(r.photos||[])];
 openSheet(head(id==='new'?t('addRoom'):esc(r.name))+`<form id="froom" data-id="${esc(r.id)}"><div class="shb form">
 <label>${t('roomName')}<input name="name" type="text" value="${esc(r.name)}" required maxlength="60"></label>
 <label>${t('locAddr')}<select name="locationId">${LOCS().map(L=>`<option value="${L.id}"${L.id===r.locationId?' selected':''}>${esc(L.name)} · ${esc(L.address)}</option>`).join('')}</select></label>
 <label>${t('roomColor')}<input name="color" type="color" value="${esc(r.color)}"></label>
 <label>${t('roomDesc')}<textarea name="description" maxlength="1500" placeholder="${t('roomDescPh')}">${esc(r.description)}</textarea></label>
 <fieldset><legend>${t('photos')}</legend><div class="phs" id="phs">${photoEdit()}</div><label class="btn ghost upl">${ic('plus')} ${t('addPhoto')}<input type="file" accept="image/*" data-photo multiple hidden></label></fieldset>
 <label class="cons"><input type="checkbox" name="rehearsal"${r.rehearsal?' checked':''}><span>${t('roomReh')}</span></label>
 <div class="row2"><label>${t('priceSmall')}<input name="priceSmall" type="number" min="0" value="${r.priceSmall}"></label><label>${t('priceGroup')}<input name="priceGroup" type="number" min="0" value="${r.priceGroup}"></label></div>
 <label>${t('capL')}<input name="capacity" type="number" min="1" max="60" value="${r.capacity}"></label>
 ${isAdmin()?`<label>${t('gcalId')}<input name="gcal" type="text" value="${esc(db.gcal&&db.gcal['room:'+r.id]||'')}" placeholder="…@group.calendar.google.com" spellcheck="false"><small class="note">${t('gcalHint')}</small></label>`:''}
 ${id==='new'?'':`<label class="cons"><input type="checkbox" name="active"${r.active!==false?' checked':''}><span>${t('activeRoom')}</span></label><p class="note">${t('removeHint')}</p>`}
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`,true);
}
const photoEdit=()=>(S.photos||[]).map((u,i)=>`<span class="phe"><img src="${esc(u)}" alt=""><button type="button" class="ib" data-a="phdel:${i}" aria-label="${t('photoDel')}">${ic('x',14)}</button></span>`).join('')||`<span class="note">${t('noPhotos')}</span>`;
function shrink(file){return new Promise((ok,no)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const s=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):no(new Error('image')),'image/jpeg',.82)};img.onerror=()=>no(new Error('image'));img.src=u})}
async function addPhotos(files){
 for(const f of [...files].slice(0,6)){
  try{const b=await shrink(f);
   if(LIVE){toast(t('uploading'));const path=`${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;const {error}=await sb.storage.from('rooms').upload(path,b,{contentType:'image/jpeg'});if(error)throw error;S.photos.push(sb.storage.from('rooms').getPublicUrl(path).data.publicUrl)}
   else{const s=Math.min(1,640/1400);S.photos.push(await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(b)}))}
  }catch(e){toast(errText(e))}
 }
 const box=$('#phs');if(box)box.innerHTML=photoEdit();
}
function subjPanel(){
 return `<section class="panel"><h2>${t('subjects')}</h2><p class="note" style="margin-top:0">${t('subjHint')}</p>
 <div class="subj">${subjects().slice().sort(bySort).map(s=>`<div class="mem"><span><b>${esc(s['name_'+lang]||s.name_pl)}</b><small>${t('k_'+s.kind)} · ${esc(s.id)}</small></span><span style="display:flex;gap:8px;align-items:center">${s.active===false?`<span class="tag">${t('off')}</span>`:''}<button class="btn ghost" data-a="subjedit:${s.id}">${t('edit')}</button></span></div>`).join('')}</div>
 <button class="btn ghost" data-a="subjedit:new" style="margin-top:12px">${ic('plus')} ${t('addSubj')}</button></section>`;
}
function openSubjForm(id){
 const s=id==='new'?{id:'',name_pl:'',name_en:'',name_uk:'',kind:'art',active:true,sort:subjects().length+1}:subjects().find(x=>x.id===id);
 openSheet(head(id==='new'?t('addSubj'):esc(s.name_pl))+`<form id="fsubj" data-id="${esc(id)}"><div class="shb form">
 ${id==='new'?`<label>${t('subjId')}<input name="id" type="text" pattern="[a-z0-9_\\-]{2,30}" required placeholder="ceramika" spellcheck="false"></label>`:''}
 <label>${t('namePl')}<input name="name_pl" type="text" value="${esc(s.name_pl)}" required></label>
 <label>${t('nameEn')}<input name="name_en" type="text" value="${esc(s.name_en||'')}"></label>
 <label>${t('nameUk')}<input name="name_uk" type="text" value="${esc(s.name_uk||'')}"></label>
 <label>${t('subjKind')}<select name="kind">${['music','art','other'].map(k=>`<option value="${k}"${s.kind===k?' selected':''}>${t('k_'+k)}</option>`).join('')}</select></label>
 <label class="cons"><input type="checkbox" name="active"${s.active!==false?' checked':''}><span>${t('subjActive')}</span></label>
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`,true);
}

/* ---------- teachers: subjects, hours per address, pay % ---------- */
function aTeach(){
 const hs=[...Array(17)].map((_,i)=>i+7);
 const sel=(nm,v,lb)=>`<select name="${nm}" aria-label="${lb}">${hs.map(h=>`<option value="${h}"${h===v?' selected':''}>${pad(h)}:00</option>`).join('')}</select>`;
 S.tlocs=S.tlocs||{};
 return abar(t('a_teach'),isAdmin()||me.role==='staff'?`<button class="btn ghost" data-a="addteach">${ic('plus')} ${t('addTeacher')}</button>`:'')+`<div class="ted">${db.teachers.map(x=>{
  const lh=x.locHours&&Object.keys(x.locHours).length?x.locHours:(LOCS()[0]?{[LOCS()[0].id]:x.hours||{}}:{});
  const ids=S.tlocs[x.id]||Object.keys(lh).filter(id=>locOf(id));S.tlocs[x.id]=ids;
  const rest=LOCS().filter(L=>!ids.includes(L.id)),pay=(db.tpay||{})[x.id]||{indiv:0,group:0};
  return `<section class="panel"><form id="ft-${x.id}" class="form" data-tid="${x.id}">
 <div style="display:flex;gap:12px;align-items:end"><span class="ini" style="--c:${x.color}">${esc(ini(x.name))}</span><label style="flex:1">${t('tName')}<input name="name" type="text" value="${esc(x.name)}"></label><label style="width:64px">${t('tColor')}<input name="color" type="color" value="${esc(x.color)}"></label></div>
 <fieldset><legend>${t('instrs')}</legend><div class="ckl">${activeSubj().concat(subjects().filter(s=>s.active===false&&x.instr.includes(s.id))).map(s=>`<label><input type="checkbox" name="in_${s.id}"${x.instr.includes(s.id)?' checked':''}>${esc(subj(s.id))}</label>`).join('')}</div></fieldset>
 <fieldset><legend>${t('tLocs')}</legend>${ids.map(lid=>{const L=locOf(lid),h=lh[lid]||{};return `<div class="tloc"><div class="tlh">${ic('pin',16)}<b>${esc(L.name)}</b><small class="note">${esc(L.address)}</small><button type="button" class="lnk red" data-a="tlocdel:${x.id}:${lid}">${t('remAddr')}</button></div>
  ${DAYS.map(d=>{const v=h[d];return `<div class="hrow"><label><input type="checkbox" name="h_${lid}_on${d}"${v?' checked':''}>${wdS(d)}</label><span class="tt">${sel(`h_${lid}_f${d}`,v?+v[0]:15,wdS(d))} – ${sel(`h_${lid}_t${d}`,v?+v[1]:20,wdS(d))}</span></div>`}).join('')}</div>`}).join('')||`<p class="note">${t('noAddr')}</p>`}
  ${rest.length?`<div class="tladd"><select id="tl-${x.id}" aria-label="${t('addAddr')}">${rest.map(L=>`<option value="${L.id}">${esc(L.name)}</option>`).join('')}</select><button type="button" class="btn ghost" data-a="tlocadd:${x.id}">${ic('plus')} ${t('addAddr')}</button></div>`:''}</fieldset>
 ${isAdmin()?`<fieldset><legend>${t('payL')}</legend><div class="row2" style="margin-top:0"><label>${t('payIndiv')}<input name="payIndiv" type="number" min="0" max="100" step="0.5" value="${pay.indiv}"></label><label>${t('payGroup')}<input name="payGroup" type="number" min="0" max="100" step="0.5" value="${pay.group}"></label></div></fieldset>
 <label>${t('gcalId')}<input name="gcal" type="text" value="${esc(db.gcal&&db.gcal['teacher:'+x.id]||'')}" placeholder="…@group.calendar.google.com" spellcheck="false"><small class="note">${t('gcalHint')}</small></label>`:''}
 <label>${t('bio')}<textarea name="bio">${esc(bioOf(x))}</textarea></label>
 <button class="btn pri" type="submit">${t('save')}</button></form>${isAdmin()?tLoginRow(x):''}</section>`}).join('')}</div>`;
}
function readLocHours(v,tid){
 const lh={};(S.tlocs[tid]||[]).forEach(lid=>{const h={};DAYS.forEach(d=>{const a=+v[`h_${lid}_f${d}`],b=+v[`h_${lid}_t${d}`];if(v[`h_${lid}_on${d}`]&&b>a)h[d]=[a,b]});lh[lid]=h});
 return lh;
}

/* ---------- teacher pay & analytics ---------- */
function teacherMonth(tid,mk){
 const from=mk+'-01',to=mEnd(mk),tk=todayK(),pay=(db.tpay||{})[tid]||{indiv:0,group:0};
 const ls=db.lessons.filter(l=>l.teacherId===tid&&l.date>=from&&l.date<=to&&l.status!=='cancelled');
 const done=ls.filter(l=>l.date<tk||(l.date===tk&&toMin(l.start)+l.dur<=new Date().getHours()*60+new Date().getMinutes()));
 const indiv=ls.reduce((a,l)=>a+(l.trial?0:l.price),0),indivPaid=ls.filter(l=>l.paid).reduce((a,l)=>a+(l.trial?0:l.price),0);
 let grp=0,grpPaid=0,sess=0;
 db.groups.filter(g=>g.teacherId===tid).forEach(g=>{
  const ss=genSessions(from,to).filter(s=>s.groupId===g.id&&live(s));sess+=ss.length;
  if(g.billing==='month')members(g.id,mk).forEach(e=>{grp+=g.price;if(isPaid(subKey(e.id,mk)))grpPaid+=g.price});
  else ss.forEach(s=>members(g.id,s.orig.slice(0,7)).filter(e=>s.orig>=sinceOf(e)).forEach(e=>{grp+=g.price;if(isPaid(sesKey(s.id,e.kidId)))grpPaid+=g.price}));
 });
 const pi=Math.round(indiv*pay.indiv/100),pg=Math.round(grp*pay.group/100);
 return {ls:ls.length,done:done.length,hours:Math.round(ls.reduce((a,l)=>a+l.dur,0)/6)/10,sess,indiv,indivPaid,grp,grpPaid,pay,payout:pi+pg,pi,pg};
}
function aTStats(){
 const mk=addM(curM(),S.tsM||0),rows=db.teachers.map(x=>({x,m:teacherMonth(x.id,mk)}));
 const sum=k=>rows.reduce((a,r)=>a+r.m[k],0),rev=sum('indiv')+sum('grp'),pay=sum('payout');
 const max=Math.max(1,...rows.map(r=>r.m.indiv+r.m.grp));
 return abar(cap(mName(mk))+' '+mk.slice(0,4),`<button class="ib" data-a="tsm:-1" aria-label="‹">${ic('left')}</button><button class="ib" data-a="tsm:1" aria-label="›">${ic('right')}</button>`)
 +`<p class="note" style="margin-top:-8px;max-width:75ch">${t('ts_note')}</p>
 <div class="kpis">${kpi(t('ts_rev'),zl(rev))}${kpi(t('ts_pay'),zl(pay))}${kpi(t('ts_studio'),zl(rev-pay))}${kpi(t('ts_lessons'),sum('ls')+' · '+sum('sess'))}</div>
 <section class="panel"><div class="scroll"><table class="stack"><thead><tr><th>${t('teacher')}</th><th class="num">${t('ts_lessons')}</th><th class="num">${t('ts_hours')}</th><th class="num">${t('ts_indiv')}</th><th class="num">${t('ts_group')}</th><th class="num">${t('ts_pay')}</th><th>${t('ts_share')}</th></tr></thead><tbody>
 ${rows.map(({x,m})=>`<tr><td data-l="${t('teacher')}"><span class="kn"><span class="ini" style="--c:${x.color}">${esc(ini(x.name))}</span><span><b>${esc(x.name)}</b><small class="note">${m.pay.indiv}% / ${m.pay.group}%</small></span></span></td>
 <td class="num" data-l="${t('ts_lessons')}">${m.ls}<small class="note"> (${m.done} ${t('ts_done')})</small> · ${m.sess} ${t('ts_sessions')}</td><td class="num" data-l="${t('ts_hours')}">${m.hours}</td>
 <td class="num" data-l="${t('ts_indiv')}">${zl(m.indiv)}<br><small class="note">${t('ts_paidShare')}: ${zl(m.indivPaid)}</small></td><td class="num" data-l="${t('ts_group')}">${zl(m.grp)}<br><small class="note">${t('ts_paidShare')}: ${zl(m.grpPaid)}</small></td>
 <td class="num" data-l="${t('ts_pay')}"><b>${zl(m.payout)}</b><br><small class="note">${zl(m.pi)} + ${zl(m.pg)}</small></td>
 <td data-l="${t('ts_share')}"><div class="sbar" title="${zl(m.indiv+m.grp)}"><i style="width:${(m.indiv)/max*100}%;--c:${x.color}"></i><i class="g" style="width:${m.grp/max*100}%;--c:${x.color}"></i></div></td></tr>`).join('')}
 <tr class="tot"><td><b>${t('ts_total')}</b></td><td class="num">${sum('ls')} · ${sum('sess')}</td><td class="num">${Math.round(rows.reduce((a,r)=>a+r.m.hours,0)*10)/10}</td><td class="num">${zl(sum('indiv'))}</td><td class="num">${zl(sum('grp'))}</td><td class="num"><b>${zl(pay)}</b></td><td></td></tr>
 </tbody></table></div><p class="note"><span class="sw"></span> ${t('ts_indiv')} &nbsp; <span class="sw g"></span> ${t('ts_group')}</p></section>`;
}

/* ---------- payments recorded by the studio ---------- */
function aPays(){
 const mk=addM(curM(),S.payM);
 const ps=db.payments.filter(p=>p.date.slice(0,7)===mk).sort((a,b)=>b.date.localeCompare(a.date));
 const by=m=>ps.filter(p=>m.includes(p.method)).reduce((s,p)=>s+p.total,0),tot=ps.reduce((s,p)=>s+p.total,0);
 const debt=parents().map(u=>({u,d:dueOf(u.id)})).filter(x=>x.d.length);
 const inv=p=>p.invoice==='done'?t('invIssued'):p.invoice?`<button class="lnk" data-a="invdone:${p.id}">${t('invReq')} → ${t('invIssued')}</button>`:'—';
 return abar(cap(mName(mk))+' '+mk.slice(0,4),`<button class="ib" data-a="pmv:-1" aria-label="‹">${ic('left')}</button><button class="ib" data-a="pmv:1" aria-label="›">${ic('right')}</button><button class="btn ghost" data-a="csv">${t('copyCsv')}</button>${canMoney()?`<button class="btn pri" data-a="recpay">${ic('plus')} ${t('recPay')}</button>`:''}`)
 +`<div class="kpis">${kpi(t('p_total'),zl(tot))}${kpi(t('p_card'),zl(by(['stripe','stripe_test','card'])))}${kpi(t('p_transfer'),zl(by(['transfer'])))}${kpi(t('p_cash'),zl(by(['cash','other'])))}${kpi(t('p_out'),zl(debt.reduce((s,x)=>s+sumP(x.d),0)),debt.length?'warn':'')}</div>
 <div class="two" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"><section class="panel"><h2>${t('history')}</h2>${ps.length?`<div class="scroll"><table class="stack"><thead><tr><th>${t('h_date')}</th><th>${t('family')}</th><th>${t('h_desc')}</th><th>${t('h_method')}</th><th class="num">${t('h_sum')}</th><th>${t('h_inv')}</th></tr></thead><tbody>
 ${ps.map(p=>`<tr><td data-l="${t('h_date')}">${esc(fShort(p.date))}</td><td data-l="${t('family')}"><button class="lnk" data-a="fam:${p.parentId}">${esc(user(p.parentId)?.name)}</button></td><td data-l="${t('h_desc')}">${p.items.length?pN(p.items.length):t('topUp')}${p.rent?' + '+t('plusRent'):''}${p.note?`<br><small class="note">${esc(p.note)}</small>`:''}</td><td data-l="${t('h_method')}">${t('m_'+p.method)}</td><td class="num" data-l="${t('h_sum')}">${zl(p.total)}</td><td data-l="${t('h_inv')}">${inv(p)}</td></tr>`).join('')}</tbody></table></div>`:`<p class="note">${t('noPays')}</p>`}</section>
 <section class="panel"><h2>${t('debtors')}</h2>${debt.length?`<ul class="al">${debt.map(x=>`<li><span><button class="lnk" data-a="fam:${x.u.id}">${esc(x.u.name)}</button><small>${pN(x.d.length)}${overdue(x.u.id)?' · '+t('overdue'):''}</small></span><b>${zl(sumP(x.d))}</b>${canMoney()?`<button class="btn ghost" data-a="recpay:${x.u.id}">${t('recPay')}</button>`:''}</li>`).join('')}</ul>`:`<p class="note">${t('none')}</p>`}</section></div>`;
}
function openRecPay(pid){
 const ps=parents().sort((a,b)=>a.name.localeCompare(b.name));pid=pid||S.rp||ps[0]?.id;S.rp=pid;
 const ch=pid?charges(pid,addM(curM(),1)).filter(c=>!c.paid&&(!c.lesson||c.lesson.status!=='cancelled')):[];
 openSheet(head(t('recPayT'))+`<form id="fpay"><div class="shb form">
 <label>${t('family')}<select name="pid" data-rp>${ps.map(u=>`<option value="${u.id}"${u.id===pid?' selected':''}>${esc(u.name)}${dueOf(u.id).length?' · '+zl(sumP(dueOf(u.id))):''}</option>`).join('')}</select></label>
 <fieldset><legend>${t('payItems')}</legend>${ch.length?`<div class="pitems">${ch.map(c=>`<label class="cons"><input type="checkbox" name="k_${esc(c.key)}" data-amt="${c.price}"${c.date.slice(0,7)<=curM()?' checked':''}><span><b>${esc(c.title)}</b> · ${zl(c.price)}<small>${esc(c.sub)}</small></span></label>`).join('')}</div>`:`<p class="note">${t('noItems')}</p>`}</fieldset>
 <fieldset><legend>${t('methodL')}</legend><div class="seg mth">${['cash','transfer','card','other'].map((m,i)=>`<label><input type="radio" name="method" value="${m}"${i===0?' checked':''}><span>${t('m_'+m)}</span></label>`).join('')}</div></fieldset>
 <div class="row2"><label>${t('amountL')}<input name="amount" type="number" min="1" id="rpamt"></label><label>${t('payDate')}<input name="date" type="date" value="${todayK()}"></label></div>
 <small class="note">${t('amountHint')}</small>
 <label>${t('payNote')}<input name="note" type="text" maxlength="300" placeholder="${t('payNotePh')}"></label>
 </div><footer class="shf"><div><small>${t('payItems')}</small><b id="rpsum">0 zł</b></div><button class="btn pri" type="submit">${t('recPay')}</button></footer></form>`,true);
 rpSum(true);
}
function rpSum(fill){const f=$('#fpay');if(!f)return;const s=[...f.querySelectorAll('input[data-amt]')].filter(i=>i.checked).reduce((a,i)=>a+ +i.dataset.amt,0);$('#rpsum').textContent=zl(s);const a=$('#rpamt');if(a&&(fill||+a.value<s))a.value=s||'';a.min=Math.max(1,s)}
function recordPay(v){
 const pid=v.pid,keys=Object.keys(v).filter(k=>k.startsWith('k_')).map(k=>k.slice(2)),amount=Math.round(+v.amount||0),method=v.method||'cash',note=(v.note||'').trim(),date=v.date||todayK();
 const items=charges(pid,addM(curM(),1)).filter(c=>keys.includes(c.key)),sub=sumP(items);
 if(amount<Math.max(1,sub)){toast(t('e_amount'));return}
 track('payment_recorded_manual',{method,n:keys.length});
 if(LIVE){liveDo(()=>Live.recordPayment(pid,keys,method,amount,note,date),t('recorded'));return}
 const pay={id:uid(),parentId:pid,date,items:keys,rent:false,total:amount,credit:0,method,note,invoice:false};
 db.payments.push(pay);markPaid(keys,pay.id);if(amount>sub){const u=user(pid);u.credit=(u.credit||0)+(amount-sub)}
 save();closeSheet();toast(t('recorded'));render();
}

/* ---------- family app shell: separate rehearsal tab ---------- */
function renderParent(){
 const nav=['cal','pay','teach','room','prof'];
 const views={cal:vHome,pay:vPay,teach:vTeach,room:vRoom,prof:vProf};
 if(!nav.includes(S.view))S.view='cal';
 const nb=v=>`<button class="nv${S.view===v?' on':''}" data-a="nav:${v}">${ic(v)} ${t('nav_'+v)}</button>`;
 const tb=v=>`<button class="tb${S.view===v?' on':''}" data-a="nav:${v}">${ic(v,22)}<span>${t('nav_'+v)}</span></button>`;
 root.innerHTML=`<div class="app">
 <aside class="side">${lockup(t('sub'))}${nav.map(nb).join('')}
 <button class="btn hot" data-a="book" style="margin-top:14px">${ic('plus')} ${t('book')}</button>
 <div class="who"><b>${esc(me.name)}</b>${esc(me.email)}</div></aside>
 <div><header class="top">${lockup('',34)}<button class="av" data-a="nav:prof" aria-label="${t('nav_prof')}">${esc(ini(me.name))}</button></header>
 <main>${views[S.view]()}</main></div>
 <nav class="tabs">${tb('cal')}${tb('pay')}<button class="fab" data-a="book" aria-label="${t('book')}">${ic('plus')}</button>${tb('teach')}${tb('room')}</nav></div>`;
}
function vTeach(){
 const gs=db.groups.filter(g=>g.active),mk=curM();
 return `<div class="pt"><h1>${t('nav_teach')}</h1></div>
 <h3 class="sec" style="margin-top:0">${t('groupT')}</h3><p class="note" style="margin-top:-6px">${t('grpHint')}</p>
 <div class="tgrid">${gs.map(g=>{const n=memberCount(g.id,mk),te=teacher(g.teacherId);return `<section class="panel tc"><div class="hd"><span class="ini" style="--c:${te.color}">${ic('grp',24)}</span><div><h2>${esc(g.name)}</h2><small class="note">${esc(subj(g.instrument))} · ${esc(te.name)}</small></div></div>
 <div class="price">${priceTxt(g)}</div><p class="hrs">${schedTxt(g)}</p>${g.roomId?`<p class="hrs">${ic('pin',14)} ${placeTxt(g.roomId)}</p>`:''}<div class="seats" aria-label="${n}/${g.cap}"><i style="width:${Math.min(100,n/g.cap*100)}%"></i></div><p class="hrs">${n>=g.cap?t('full'):`${t('free')}: ${g.cap-n} ${plw(g.cap-n,'sw')}`}</p>
 <button class="btn pri" data-a="bookg:${g.id}">${ic('plus')} ${t('join')}</button></section>`}).join('')||`<p class="note">${t('noGroups')}</p>`}</div>
 <h3 class="sec">${t('teachers')}</h3>
 <div class="tgrid">${db.teachers.map(x=>`<section class="panel tc"><div class="hd"><span class="ini" style="--c:${x.color}">${esc(ini(x.name))}</span><h2>${esc(x.name)}</h2></div>
 <div class="tags">${x.instr.map(i=>`<span class="tag">${esc(subj(i))}</span>`).join('')}</div><p style="margin:0">${esc(bioOf(x))}</p>
 ${hoursByLoc(x)}<button class="btn ghost" data-a="bookt:${x.id}">${ic('plus')} ${t('bookWith')}</button></section>`).join('')}</div><p class="note">${t('teachHint')}</p>`;
}
function hoursByLoc(x){
 const lh=locHoursOf(x);
 return Object.entries(lh).map(([lid,h])=>{const L=locOf(lid),tx=DAYS.filter(d=>h&&h[d]).map(d=>`${wdS(d)} ${h[d][0]}–${h[d][1]}`).join(' · ');return tx?`<p class="hrs">${L?`${ic('pin',14)} <b>${esc(L.name)}</b> · `:''}${tx}</p>`:''}).join('');
}
function openGroupForm(id){
 const s0=activeSubj()[0]?.id||'guitar';
 const g=id==='new'?{id:'new',name:'',instrument:s0,teacherId:db.teachers[0].id,dur:45,cap:6,billing:'month',price:280,days:[{dow:2,start:'17:00'},{dow:4,start:'17:00'}],active:true,roomId:null}:group(id);
 openSheet(head(id==='new'?t('newGroup'):esc(g.name))+`<form id="fgrp" data-id="${esc(g.id)}"><div class="shb form">
 <label>${t('gName')}<input name="name" type="text" value="${esc(g.name)}" required></label>
 <label>${t('instrument')}<select name="instrument">${activeSubj().map(s=>`<option value="${s.id}"${s.id===g.instrument?' selected':''}>${esc(subj(s.id))}</option>`).join('')}</select></label>
 <label>${t('teacher')}<select name="teacherId">${db.teachers.map(x=>`<option value="${x.id}"${x.id===g.teacherId?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <label>${t('roomL')}<select name="roomId"><option value="">—</option>${LOCS().map(L=>`<optgroup label="${esc(L.name)}">${spacesAt(L.id).map(r=>`<option value="${r.id}"${r.id===g.roomId?' selected':''}>${esc(r.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
 <label>${t('length')}<select name="dur">${[30,45,60,90].map(d=>`<option value="${d}"${d===g.dur?' selected':''}>${d} ${t('min')}</option>`).join('')}</select></label>
 <label>${t('capN')}<input name="cap" type="number" min="1" max="30" value="${g.cap}"></label>
 <label>${t('billing')}<select name="billing"><option value="month"${g.billing==='month'?' selected':''}>${t('billMonth')}</option><option value="lesson"${g.billing==='lesson'?' selected':''}>${t('billLesson')}</option></select></label>
 <label>${t('gPrice')}<input name="price" type="number" min="0" value="${g.price}"></label>
 <fieldset><legend>${t('schedule')}</legend>${DAYS.map(d=>{const s=g.days.find(x=>x.dow===d);return `<div class="hrow"><label><input type="checkbox" name="on${d}"${s?' checked':''}>${wdS(d)}</label><span class="tt"><input type="time" name="s${d}" value="${s?s.start:'17:00'}" step="900" aria-label="${wdS(d)}"></span></div>`}).join('')}</fieldset>
 <label class="ckl"><span style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="active"${g.active?' checked':''}>${t('active')}</span></label>
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`);
}

/* ---------- settings (studio rules, subjects, Google) ---------- */
function aSet(){
 const s=db.settings;
 return abar(t('a_set'))+`<form id="fset" class="sgrid"><section class="panel form"><h2>${t('s_prices')}</h2>
 ${[30,45,60].map(n=>`<label>${t('s_lesson').replace('{n}',n)}<input name="p${n}" type="number" min="0" value="${s.price[n]}"></label>`).join('')}
 <label>${t('s_rent')}<input name="rent" type="number" min="0" value="${s.rent}"></label><p class="note">${t('s_pricesNote')}</p></section>
 <section class="panel form"><h2>${t('s_rules')}</h2><label>${t('s_cancel')}<input name="cancelH" type="number" min="0" max="168" value="${s.cancelH}"></label><label>${t('s_due')}<input name="dueDay" type="number" min="1" max="28" value="${s.dueDay}"></label>
 <label class="cons"><input type="checkbox" name="trial"${s.trial!==false?' checked':''}><span>${t('s_trial')}</span></label>
 <div class="row2"><label>${t('s_open')}<input name="ropen" type="number" min="0" max="23" value="${s.room.open}"></label><label>${t('s_close')}<input name="rclose" type="number" min="1" max="24" value="${s.room.close}"></label></div>
 <label>${t('lang')}<select name="lang">${langOpts()}</select></label>
 <button class="btn pri" type="submit">${t('save')}</button></section>
 ${LIVE?'':`<section class="panel"><h2>${t('s_demo')}</h2><p class="note">${t('demoNote')}</p>${S.reset?`<div class="box hot"><p>${t('s_resetQ')}</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn ghost" data-a="reset:no">${t('no')}</button><button type="button" class="btn hot" data-a="reset:yes">${t('yes')}</button></div>`:`<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section>`}</form>
 <div class="sgrid" style="margin-top:16px">${subjPanel()}
 <section class="panel"><h2>Google Calendar</h2><p class="note" style="margin-top:0">${t('gcalSet')}</p><ul class="al">${[...db.teachers.map(x=>['teacher',x.id,x.name]),...(db.spaces||[]).filter(r=>r.active!==false).map(r=>['room',r.id,r.name+' · '+(locOf(r.locationId)?.name||'')])].map(([e,id,n])=>`<li><span>${esc(n)}<small>${e==='room'?t('roomL'):t('teacher')}</small></span><b>${db.gcal&&db.gcal[e+':'+id]?'✓':'—'}</b></li>`).join('')}</ul></section>
 <section class="panel"><h2>${t('team')}</h2>${db.users.filter(u=>isStaffRole(u.role)).map(u=>`<div class="mem"><span><b>${esc(u.name||u.email)}</b><small>${esc(u.email)}</small></span><span class="tag">${t('role_'+u.role)}</span></div>`).join('')}
 <form id="frole" class="form" style="margin-top:14px"><label>${t('email')}<input name="email" type="email" required></label><label>${t('role')}<select name="role"><option value="staff">${t('role_staff')}</option><option value="admin">${t('role_admin')}</option><option value="parent">${t('role_parent')}</option></select></label><button class="btn pri" type="submit">${t('setRole')}</button><p class="note">${t('teamHint')}</p></form></section></div>`;
}
function roomSet(v){const o=RS(),op=Math.min(23,Math.max(0,+v.ropen||o.open)),cl=Math.min(24,Math.max(op+1,+v.rclose||o.close));return {...o,open:op,close:cl}}

/* ---------- demo data: rooms, addresses, series (local mode) ---------- */
function upgradeV5(){
 if(!db.subjects||!db.subjects.length)db.subjects=SUBJ0.concat([{id:'drawing',name_pl:'Rysunek i malarstwo',name_en:'Drawing & painting',name_uk:'Малювання і живопис',kind:'art',sort:20,active:false}]);
 if(!db.locs||!db.locs.length)db.locs=[{id:'fr',name:'Friedleina',address:'ul. Friedleina 3/1a, 30-009 Kraków',sort:1,active:true},{id:'ge',name:'Św. Gertrudy',address:'ul. Św. Gertrudy 19/9, Kraków',sort:2,active:true}];
 const demo=t('demoRoom');
 if(!db.spaces||!db.spaces.length)db.spaces=[
  {id:'r1',locationId:'fr',name:'Sala 1',color:'#2e7d5b',description:demo,photos:[],rehearsal:false,priceSmall:30,priceGroup:50,capacity:4,sort:1,active:true},
  {id:'r2',locationId:'fr',name:'Sala prób',color:'#c2552d',description:demo,photos:[],rehearsal:true,priceSmall:30,priceGroup:50,capacity:6,sort:2,active:true},
  {id:'r3',locationId:'ge',name:'Sala 1',color:'#3a62b8',description:demo,photos:[],rehearsal:false,priceSmall:30,priceGroup:50,capacity:4,sort:1,active:true},
  {id:'r4',locationId:'ge',name:'Sala zespołowa',color:'#8a4fb8',description:demo,photos:[],rehearsal:true,priceSmall:35,priceGroup:60,capacity:8,sort:2,active:true}];
 db.moves??=[];db.blocks??=[];db.tpay??={};db.gcal??={};
 db.teachers.forEach(x=>{if(!x.locHours||!Object.keys(x.locHours).length)x.locHours=x.id==='sofiia'?{ge:x.hours}:{fr:x.hours}});
 if(!db.tpay.anna)Object.assign(db.tpay,{anna:{indiv:60,group:45},ed:{indiv:55,group:40},sofiia:{indiv:60,group:50}});
 db.groups.forEach(g=>{if(g.roomId===undefined)g.roomId=g.teacherId==='sofiia'?'r4':'r2'});
 db.rooms.forEach(r=>{r.roomId??='r2';r.people??=(r.promo?1:4)});
 const ser=new Map();
 db.lessons.slice().sort(cmp).forEach(l=>{
  if(!l.seriesId){const k=[l.kidId,l.teacherId,l.start,pd(l.date).getDay()].join('|');if(!ser.has(k))ser.set(k,uid());l.seriesId=ser.get(k)}
  if(l.roomId===undefined){const te=teacher(l.teacherId),m=toMin(l.start),loc=teacherLoc(te,l.date,m,m+l.dur)||'fr';const r=live(l)?pickRoom(loc,l.date,l.start,l.dur,[l.id]):null;l.roomId=r||null}
 });
 db.kids.forEach((k,i)=>{if(k.docReg===undefined){k.docReg=i%3!==2;k.docImage=i%2===0}});
 if(!db.v5seeded){db.v5seeded=true;
  const fut=db.lessons.filter(l=>l.status==='booked'&&l.date>ymd(addD(new Date(),3))).sort(cmp);
  const z=fut.find(l=>kid(l.kidId)?.parentId==='u1');
  if(z){const nd=ymd(addD(pd(z.date),1)),te=teacher(z.teacherId);const s=slots(te.id,nd,z.dur,z.kidId,[z.id]);if(s.length){const r=pickRoom(teacherLoc(te,nd,toMin(s[0]),toMin(s[0])+z.dur),nd,s[0],z.dur,[z.id]);
   db.moves.push({id:uid(),lessonId:z.id,scope:'one',byRole:'studio',by:'s1',note:'Nauczycielka ma w tym dniu koncert — czy pasuje dzień później?',status:'pending',created:new Date().toISOString(),answer:'',items:[{lessonId:z.id,oldDate:z.date,oldStart:z.start,oldRoom:z.roomId,oldTeacher:z.teacherId,newDate:nd,newStart:s[0],newRoom:r||null,newTeacher:te.id}]})}}
  const p=fut.find(l=>kid(l.kidId)?.parentId==='u2');
  if(p){const nd=ymd(addD(pd(p.date),7)),te=teacher(p.teacherId),st=fromMin(toMin(p.start)+60);if(slots(te.id,nd,p.dur,p.kidId,[p.id]).includes(st)){const r=pickRoom(teacherLoc(te,nd,toMin(st),toMin(st)+p.dur),nd,st,p.dur,[p.id]);
   db.moves.push({id:uid(),lessonId:p.id,scope:'one',byRole:'parent',by:'u2',note:'Olek ma w tym tygodniu zawody, prosimy o godzinę później tydzień później.',status:'pending',created:new Date().toISOString(),answer:'',items:[{lessonId:p.id,oldDate:p.date,oldStart:p.start,oldRoom:p.roomId,oldTeacher:p.teacherId,newDate:nd,newStart:st,newRoom:r||null,newTeacher:te.id}]})}}
  const tm=addD(new Date(),1);db.blocks.push({id:'g1',roomId:'r1',teacherId:null,title:'Strojenie pianina',start:new Date(tm.getFullYear(),tm.getMonth(),tm.getDate(),12,0).toISOString(),end:new Date(tm.getFullYear(),tm.getMonth(),tm.getDate(),14,0).toISOString()});
 }
}
