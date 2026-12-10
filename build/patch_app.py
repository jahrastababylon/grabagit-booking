"""Turns the demo-only app (app2.js) into src/app.js with a Supabase adapter.
Every replacement must match exactly once, so a drifted source fails loudly."""
import re, sys
src = open('/home/claude/grabagit/app2.js').read()
P = []
def rep(a, b, n=1):
    P.append((a, b, n))

# ---------- roles: studio -> admin; mode from page ----------
rep("'studio'", "'admin'", n=6)
rep("const isAdminRoute=()=>location.hash==='#admin';",
    "const isAdminRoute=()=>window.GAG_MODE?window.GAG_MODE==='admin':location.hash==='#admin';")
rep("const KEY='gag.db.v2';", "const KEY='gag.db.v3';")

# ---------- adapter + boot state ----------
rep("""const store={get(k){""", """/* ================= backend =================
   With GAG_CONFIG (config.js) the app talks to Supabase; without it, it runs as a self-contained demo. */
const CFG=window.GAG_CONFIG||{};
const LIVE=!!(CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase);
const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey):null;
const store={get(k){""")

rep("""db=store.get(KEY)||seed();""", """db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},settings:JSON.parse(JSON.stringify(DEF))}:(store.get(KEY)||seed());""")
rep("""const save=()=>store.set(KEY,db);
save();""", """const save=()=>{if(!LIVE)store.set(KEY,db)};
save();""")

LIVE_MOD = r"""
const hm=s=>s?String(s).slice(0,5):s;
const mapUser=u=>({id:u.id,role:u.role,name:u.name,phone:u.phone,email:u.email,credit:u.credit,lang:u.lang,created:String(u.created_at||'').slice(0,10)});
const R=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args);if(error)throw error;return data};
const T=async q=>{const {data,error}=await q;if(error)throw error;return data};
const Live={
 async me(){const {data:{session}}=await sb.auth.getSession();if(!session)return null;return mapUser(await T(sb.from('profiles').select('*').eq('id',session.user.id).single()))},
 async load(){
  const adm=me&&me.role==='admin',t0=ymd(addD(new Date(),-7)),t1=ymd(addD(new Date(),80)),none=Promise.resolve({data:[]});
  const r=await Promise.all([sb.from('settings').select('*').single(),sb.from('teachers').select('*').order('sort'),sb.from('groups').select('*').order('name'),sb.from('kids').select('*').order('created_at'),sb.from('enrollments').select('*'),sb.from('lessons').select('*'),sb.from('session_overrides').select('*'),sb.from('absences').select('*'),sb.from('payments').select('*').order('created_at'),sb.from('paid_items').select('*'),adm?sb.from('profiles').select('*'):sb.from('profiles').select('*').eq('id',me.id),adm?none:sb.rpc('busy_slots',{p_from:t0,p_to:t1}),adm?none:sb.rpc('group_counts',{p_from:addM(curM(),-1),p_to:addM(curM(),2)})]);
  const bad=r.find(x=>x.error);if(bad)throw bad.error;
  const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr,bu,co]=r.map(x=>x.data||[]);
  db={settings:{price:st.price,rent:st.rent,cancelH:st.cancel_h,dueDay:st.due_day,stub:st.stub_payments},
   teachers:te.filter(x=>x.active).map(x=>({id:x.id,name:x.name,instr:x.instr||[],color:x.color,hours:x.hours||{},bio:x.bio||''})),
   groups:gr.map(g=>({id:g.id,name:g.name,instrument:g.instrument,teacherId:g.teacher_id,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days||[],active:g.active})),
   kids:ki.map(k=>({id:k.id,parentId:k.parent_id,name:k.name,year:k.birth_year||'',instrument:k.instrument,color:k.color})),
   enr:en.map(e=>({id:e.id,groupId:e.group_id,kidId:e.kid_id,from:e.from_month,since:e.since,to:e.to_month})),
   lessons:le.map(l=>({id:l.id,kidId:l.kid_id,teacherId:l.teacher_id,instrument:l.instrument,date:l.date,start:hm(l.start),dur:l.dur,price:l.price,status:l.status,paid:l.paid})),
   ovr:Object.fromEntries(ov.map(o=>[o.session_id,Object.assign({},o.date?{date:o.date}:{},o.start?{start:hm(o.start)}:{},o.cancelled?{cancelled:true}:{})])),
   abs:Object.fromEntries(ab.map(a=>[a.session_id+':'+a.kid_id,true])),
   payments:pa.map(p=>({id:p.id,parentId:p.parent_id,date:p.date,items:p.items||[],rent:p.rent,total:p.total,credit:p.credit,method:p.method,invoice:p.invoice||false})),
   paid:Object.fromEntries(pi.map(p=>[p.key,p.payment_id||1])),
   users:pr.map(mapUser),busy:[],counts:{}};
  const own=new Map(db.lessons.map(l=>[l.id,l]));
  db.busy=bu.map(b=>({id:b.id,teacherId:b.teacher_id,date:b.date,start:hm(b.start),dur:b.dur,status:'booked',kidId:own.get(b.id)?.kidId||null}));
  co.forEach(c=>{db.counts[c.group_id+'|'+c.month]=c.n});
  me=db.users.find(u=>u.id===me.id)||me;
 },
 book:(kid,tch,ins,dur,start,dates)=>R('book_lessons',{p_kid:kid,p_teacher:tch,p_instrument:ins,p_dur:dur,p_start:start,p_dates:dates}),
 move:(id,date,start,tch)=>R('move_lesson',{p_id:id,p_date:date,p_start:start,p_teacher:tch}),
 cancel:id=>R('cancel_lesson',{p_id:id}),
 join:(g,kid,m)=>R('join_group',{p_group:g,p_kid:kid,p_month:m}),
 leave:e=>R('leave_group',{p_enr:e}),
 absence:(sid,kid,on)=>on?T(sb.from('absences').insert({session_id:sid,kid_id:kid})):T(sb.from('absences').delete().eq('session_id',sid).eq('kid_id',kid)),
 async pay(keys,rent){
  if(CFG.stripe){const {data,error}=await sb.functions.invoke('create-checkout',{body:{keys,rent,return_url:location.origin+location.pathname}});if(error)throw error;if(data.error)throw new Error(data.error);return data}
  return R('pay_stub',{p_keys:keys,p_rent:rent});
 },
 invoice:id=>R('request_invoice',{p_payment:id}),
 invoiceDone:id=>T(sb.from('payments').update({invoice:'done'}).eq('id',id)),
 cash:(pid,keys)=>R('cash_payment',{p_parent:pid,p_keys:keys}),
 saveTeacher:(id,x)=>T(sb.from('teachers').update({name:x.name,instr:x.instr,hours:x.hours,bio:x.bio}).eq('id',id)),
 addTeacher:x=>T(sb.from('teachers').insert({name:x.name,instr:x.instr,color:x.color,hours:x.hours,sort:x.sort})),
 saveGroup:(id,g)=>{const row={name:g.name,instrument:g.instrument,teacher_id:g.teacherId,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days,active:g.active};return id==='new'?T(sb.from('groups').insert(row)):T(sb.from('groups').update(row).eq('id',id))},
 moveSession:(sid,date,start)=>T(sb.from('session_overrides').upsert({session_id:sid,date,start,cancelled:false})),
 cancelSession:sid=>R('cancel_session',{p_session:sid}),
 restoreSession:sid=>T(sb.from('session_overrides').update({cancelled:false}).eq('session_id',sid)),
 saveSettings:s=>T(sb.from('settings').update({price:s.price,rent:s.rent,cancel_h:s.cancelH,due_day:s.dueDay}).eq('id',1)),
 updateMe:x=>T(sb.from('profiles').update({name:x.name,phone:x.phone,lang:x.lang}).eq('id',me.id)),
 saveKid:(id,k)=>{const row={name:k.name,birth_year:k.year||null,instrument:k.instrument,color:k.color};return id==='new'?T(sb.from('kids').insert({...row,parent_id:me.id})):T(sb.from('kids').update(row).eq('id',id))}
};
const ERRS=[['slot taken','e_slot'],['group is full','full'],['already in group','inGroup'],['too late to move','lateNote'],['already paid','e_paid'],['Invalid login','errBad'],['already registered','errExists'],['Password should','e_pass'],['Email not confirmed','confirmEmail'],['rate limit','e_rate'],['Failed to fetch','offline']];
const errText=e=>{const m=String(e?.message||e||'');const hit=ERRS.find(([k])=>m.includes(k));return hit?t(hit[1]):t('e_generic')+(m?': '+m.slice(0,120):'')};
async function liveDo(fn,msg,after){
 try{const r=await fn();await Live.load();if(after)after(r);else closeSheet();if(msg)toast(typeof msg==='function'?msg(r):msg);render();return r}
 catch(e){console.error(e);toast(errText(e));return null}
}
async function liveBoot(){
 sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY'){S.recover=true;render()}});
 const qs=new URLSearchParams(location.search);
 try{
  me=await Live.me();
  if(me&&((isAdminRoute()&&me.role!=='admin')||(!isAdminRoute()&&me.role==='admin'))){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null}
  if(me){lang=me.lang||lang;await Live.load()}
 }catch(e){console.error(e);S.err=errText(e);me=null}
 S.booting=false;render();
 if(qs.get('paid')==='1'){toast(t('paidOk'));history.replaceState(null,'',location.pathname)}
}
async function liveSignIn(email,pass){
 S.err='';S.info='';
 const {error}=await sb.auth.signInWithPassword({email,password:pass});
 if(error){S.err=errText(error);render();return}
 me=await Live.me();
 if(isAdminRoute()!==(me.role==='admin')){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null;render();return}
 lang=me.lang||lang;S.view='cal';S.aview='a_dash';S.sel=todayK();
 try{await Live.load()}catch(e){toast(errText(e))}
 render();
}
"""
rep("""const price=d=>+db.settings.price[d];""", """const price=d=>+db.settings.price[d];""" + LIVE_MOD)
rep("""const S={view:'cal',""", """const S={booting:LIVE,recover:false,info:'',view:'cal',""")
rep("""const syncMe=()=>{""", """const syncMe=()=>{if(LIVE)return;""")

# counts and busy for parents in live mode
rep("""const memberOf=(gid,kidId,mk)=>""", """const memberCount=(gid,mk)=>LIVE&&!isStudio()?(db.counts[gid+'|'+mk]||0):members(gid,mk).length;
const memberOf=(gid,kidId,mk)=>""")
rep("""function groupState(g,kidId,mk){const n=members(g.id,mk).length;""", """function groupState(g,kidId,mk){const n=memberCount(g.id,mk);""")
rep("""const gs=db.groups.filter(g=>g.active),mk=curM();
 return `<div class="pt"><h1>${t('nav_teach')}</h1></div>""", """const gs=db.groups.filter(g=>g.active),mk=curM();
 return `<div class="pt"><h1>${t('nav_teach')}</h1></div>""")
rep("""${gs.map(g=>{const n=members(g.id,mk).length,te=teacher(g.teacherId);""", """${gs.map(g=>{const n=memberCount(g.id,mk),te=teacher(g.teacherId);""")
rep("""function busyOn(date,tid,kidId,ex){
 const a=db.lessons.filter(""", """function busyOn(date,tid,kidId,ex){
 const src=LIVE&&!isStudio()?db.busy:db.lessons;
 const a=src.filter(""")

# ---------- render: loading + password recovery ----------
rep("""function render(){
 document.documentElement.lang=lang;syncMe();""", """function render(){
 document.documentElement.lang=lang;syncMe();
 if(S.booting){root.innerHTML=`<div class="alog"><div class="lock"><span class="logo" style="height:64px"></span><div class="wm">GRAB A GIT<small>${t('loading')}</small></div></div></div>`;return}
 if(S.recover){renderRecover();return}""")
rep("""function login(u){""", """function renderRecover(){
 root.innerHTML=`<div class="alog"><div class="af">${lockup('',52)}<h1 style="font-size:22px">${t('newPass')}</h1><form id="fnewpass" class="form"><label>${t('pass')}<input id="np-pass" name="pass" type="password" autocomplete="new-password" minlength="8" required></label><p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('setPass')}</button></form></div></div>`;
}
function login(u){""")

# auth screen: demo only in demo mode; forgot password + info in live mode
rep(""" <p class="err">${esc(S.err)}</p>
 <button class="btn pri wide" type="submit">${reg?t('doReg'):t('doLogin')}</button></form>
 <p class="note" style="margin:0">${t('demo')}</p>
 <div class="demo"><button class="btn ghost" data-a="demo:marta@example.com">${t('demoP')}</button></div>
 <p class="note">${t('demoNote')}</p></div></section></div>`;""", """ <p class="err">${esc(S.err)}</p>${S.info?`<div class="box">${esc(S.info)}</div>`:''}
 <button class="btn pri wide" type="submit">${reg?t('doReg'):t('doLogin')}</button></form>
 ${LIVE?(reg?'':`<button class="lnk" data-a="forgot">${t('forgot')}</button>`):`<p class="note" style="margin:0">${t('demo')}</p>
 <div class="demo"><button class="btn ghost" data-a="demo:marta@example.com">${t('demoP')}</button></div>
 <p class="note">${t('demoNote')}</p>`}</div></section></div>`;""")
rep(""" <p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('doLogin')}</button></form>
 <button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button>""", """ <p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('doLogin')}</button></form>
 ${LIVE?`<button class="lnk" data-a="forgot">${t('forgot')}</button>`:`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button>`}""")

# ---------- mutations ----------
rep("""function joinGroup(){
 const g=group(bk.gid);if(!g)return;const st=groupState(g,bk.kidId,bk.gm);if(st.full||st.inG)return;""", """function joinGroup(){
 const g=group(bk.gid);if(!g)return;const st=groupState(g,bk.kidId,bk.gm);if(st.full||st.inG)return;
 if(LIVE)return liveDo(()=>Live.join(g.id,bk.kidId,bk.gm),t('joined')+': '+g.name);""")
rep("""function saveBook(){
 if(bk.editId){""", """function saveBook(){
 if(LIVE){
  if(bk.editId){const d=bk.date;return liveDo(()=>Live.move(bk.editId,bk.date,bk.start,bk.teacherId),t('moved'),()=>{jumpTo(d);closeSheet()})}
  const ds=bookDates().map(ymd),b=bk;
  return liveDo(()=>Live.book(b.kidId,b.teacherId,b.instrument,b.dur,b.start,ds),r=>`${t('booked')}: ${lessonsN(r.made)}${r.skipped?' · '+t('skipped')+': '+r.skipped:''}`,()=>{jumpTo(ds[0]);closeSheet();if(!isStudio())S.view='cal';S.pick=null});
 }
 if(bk.editId){""")
rep("""function doCancel(id){
""", """function doCancel(id){
 if(LIVE)return liveDo(()=>Live.cancel(id),t('cancelledT'),()=>{closeSheet();S.pick=null});
""")
rep("""function leaveGroup(eid){""", """function leaveGroup(eid){if(LIVE)return liveDo(()=>Live.leave(eid),t('left'));""")
rep("""async function doPay(){
 co.state='busy';renderCO();
 const keys=co.items.map(c=>c.key);""", """async function doPay(){
 co.state='busy';renderCO();
 const keys=co.items.map(c=>c.key);
 if(LIVE){
  try{const r=await Live.pay(keys,co.rent);if(r&&r.url){location.href=r.url;return}await Live.load();S.pick=null;if(co){co.state='done';renderCO()}render()}
  catch(e){console.error(e);if(co){co.state='idle';renderCO()}toast(errText(e))}
  return;
 }""")
# checkout button text when real Stripe is on
rep("""t('paySim')+' · '+zl(co.total)""", """(LIVE&&CFG.stripe?t('goPay'):t('paySim'))+' · '+zl(co.total)""")
rep("""<span class="tag test">Stripe · test</span>""", """${LIVE&&CFG.stripe?'':'<span class="tag test">Stripe · test</span>'}""")
rep("""<div class="sumr"><span>${t('total')}</span><b>${zl(co.total)}</b></div><p class="note">${t('stripeNote')}</p>""", """<div class="sumr"><span>${t('total')}</span><b>${zl(co.total)}</b></div><p class="note">${LIVE&&CFG.stripe?t('stripeLive'):t('stripeNote')}</p>""")
rep("""function cancelSession(sid){
""", """function cancelSession(sid){
 if(LIVE)return liveDo(()=>Live.cancelSession(sid),t('cancelledT'),()=>openGroupAdmin(sid));
""")
rep("""function cashPay(pid,items){
 if(!items.length)return;""", """function cashPay(pid,items){
 if(!items.length)return;
 if(LIVE)return liveDo(()=>Live.cash(pid,items.map(c=>c.key)),t('saved'),()=>{});""")
rep(""" cash:id=>{const k=kid(lesson(id).kidId),p=parentOf(k);const c=charges(p.id,'9999-12').find(x=>x.key==='les:'+id);if(c)cashPay(p.id,[c]);closeSheet();render()},
 cashall:pid=>{cashPay(pid,dueOf(pid));if(!ov.hidden)openFam(pid);render()},""", """ cash:async id=>{const k=kid(lesson(id).kidId),p=parentOf(k);const c=charges(p.id,'9999-12').find(x=>x.key==='les:'+id);if(c)await cashPay(p.id,[c]);closeSheet();render()},
 cashall:async pid=>{const open=!ov.hidden;await cashPay(pid,dueOf(pid));if(open)openFam(pid);render()},""")
rep(""" absent:a=>{const[sid,kidId]=a.split('~'),k=sid+':'+kidId;""", """ absent:a=>{const[sid,kidId]=a.split('~'),k=sid+':'+kidId;if(LIVE)return liveDo(()=>Live.absence(sid,kidId,!db.abs[k]),db.abs[k]?t('saved'):t('absentSaved'),()=>openGroupParent(a));""")
rep(""" grestore:sid=>{""", """ grestore:sid=>{if(LIVE)return liveDo(()=>Live.restoreSession(sid),t('saved'),()=>openGroupAdmin(sid));""")
rep(""" inv:id=>{""", """ inv:id=>{if(LIVE)return liveDo(()=>Live.invoice(id),t('invReq'),()=>{});""")
rep(""" invdone:id=>{""", """ invdone:id=>{if(LIVE)return liveDo(()=>Live.invoiceDone(id),t('saved'),()=>{});""")
rep(""" addteach:()=>{const used=db.teachers.length;""", """ addteach:()=>{const used=db.teachers.length;if(LIVE)return liveDo(()=>Live.addTeacher({name:t('teacher')+' '+(used+1),instr:['guitar'],color:TCOL[used%TCOL.length],hours:{1:[15,20],3:[15,20]},sort:used+1}),t('saved'),()=>{});""")
rep(""" logout:()=>{""", """ forgot:async()=>{const em=($('#a-email')||$('#ad-email'))?.value?.trim();if(!em){S.err=t('errFill');render();return}const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});S.err=error?errText(error):'';S.info=error?'':t('resetSent');render()},
 logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;S.amode='login';S.err='';S.info='';render();return}""")

# ---------- forms ----------
rep(""" if(f.id==='fauth'){
  if(S.amode==='reg'){""", """ if(f.id==='fnewpass'){(async()=>{const {error}=await sb.auth.updateUser({password:v.pass});if(error){S.err=errText(error);render();return}S.recover=false;S.err='';toast(t('passChanged'));history.replaceState(null,'',location.pathname);await liveBoot()})();return}
 if(LIVE&&(f.id==='fauth'||f.id==='fadm')){
  if(f.id==='fauth'&&S.amode==='reg'){
   if(!v.name?.trim()||!email||!v.pass){S.err=t('errFill');render();return}
   (async()=>{const {data,error}=await sb.auth.signUp({email,password:v.pass,options:{data:{name:v.name.trim(),phone:(v.phone||'').trim(),lang},emailRedirectTo:location.origin+location.pathname}});
    if(error){S.err=errText(error);render();return}
    if(!data.session){S.err='';S.info=t('confirmEmail');S.amode='login';render();return}
    await liveSignInDone()})();
   return;
  }
  if(!email||!v.pass){S.err=t('errFill');render();return}
  liveSignIn(email,v.pass);return;
 }
 if(f.id==='fauth'){
  if(S.amode==='reg'){""")
rep(""" if(f.id==='fme'){me.name""", """ if(LIVE&&f.id==='fme'){lang=v.lang;store.set('gag.lang',lang);liveDo(()=>Live.updateMe({name:v.name.trim()||me.name,phone:(v.phone||'').trim(),lang:v.lang}),t('saved'),()=>{});return}
 if(f.id==='fme'){me.name""")
rep("""  const data={name:v.name.trim(),year:v.year?+v.year:'',instrument:v.instrument,color:+(v.color??0)};
  if(f.dataset.id==='new')db.kids.push""", """  const data={name:v.name.trim(),year:v.year?+v.year:'',instrument:v.instrument,color:+(v.color??0)};
  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data),t('saved'));return}
  if(f.dataset.id==='new')db.kids.push""")
rep(""" if(f.dataset.tid){
  const x=teacher(f.dataset.tid);""", """ if(f.dataset.tid&&LIVE){
  const ins=INSTR.filter(i=>v['in_'+i]),hours={};DAYS.forEach(d=>{const a=+v['f'+d],b=+v['t'+d];if(v['on'+d]&&b>a)hours[d]=[a,b]});
  const x=teacher(f.dataset.tid);liveDo(()=>Live.saveTeacher(x.id,{name:(v.name||'').trim()||x.name,instr:ins.length?ins:x.instr,hours,bio:(v.bio||'').trim()}),t('saved'),()=>{});return;
 }
 if(f.dataset.tid){
  const x=teacher(f.dataset.tid);""")
rep("""  if(f.dataset.id==='new')db.groups.push""", """  if(LIVE){liveDo(()=>Live.saveGroup(f.dataset.id,data),t('saved'));return}
  if(f.dataset.id==='new')db.groups.push""")
rep("""  const g=group(f.dataset.gadd),k=v.kid;if(!k||members(g.id,curM()).length>=g.cap)return;""", """  const g=group(f.dataset.gadd),k=v.kid;if(!k||members(g.id,curM()).length>=g.cap)return;
  if(LIVE){liveDo(()=>Live.join(g.id,k,curM()),t('joined')+': '+g.name,()=>{});return}""")
rep("""  const sid=f.dataset.sid;if(!v.date||!v.start)return;""", """  const sid=f.dataset.sid;if(!v.date||!v.start)return;
  if(LIVE){liveDo(()=>Live.moveSession(sid,v.date,v.start),t('movedS'),()=>{S.mv=null;openGroupAdmin(sid)});return}""")
rep(""" if(f.id==='fset'){
  const s=db.settings;""", """ if(f.id==='fset'&&LIVE){
  const s={price:{...db.settings.price},rent:Math.max(0,+v.rent||0),cancelH:Math.max(0,+v.cancelH||0),dueDay:Math.min(28,Math.max(1,+v.dueDay||10))};
  [30,45,60].forEach(n=>{if(v['p'+n]!=='')s.price[n]=Math.max(0,+v['p'+n])});
  lang=v.lang||lang;store.set('gag.lang',lang);liveDo(()=>Live.saveSettings(s),t('saved'),()=>{});return;
 }
 if(f.id==='fset'){
  const s=db.settings;""")
# demo reset only in demo mode
rep("""<section class="panel"><h2>${t('s_demo')}</h2>""", """${LIVE?'':`<section class="panel"><h2>${t('s_demo')}</h2>""")
rep("""<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section></form>`;""", """<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section>`}</form>`;""")
# boot
rep("""});
render();
}""", """});
async function liveSignInDone(){me=await Live.me();S.view='prof';await Live.load();render()}
if(LIVE){render();liveBoot()}else render();
}""")

# ---------- new texts ----------
rep("""i_vocal:'Wokal',lw:""", """i_vocal:'Wokal',loading:'Ładowanie…',forgot:'Nie pamiętasz hasła?',resetSent:'Wysłaliśmy link do zmiany hasła na Twój e-mail.',newPass:'Ustaw nowe hasło',setPass:'Zapisz hasło',passChanged:'Hasło zmienione',confirmEmail:'Sprawdź skrzynkę: wysłaliśmy link potwierdzający konto. Po kliknięciu zaloguj się tutaj.',goPay:'Przejdź do płatności',stripeLive:'Zapłacisz na bezpiecznej stronie Stripe: karta, BLIK lub Przelewy24.',e_slot:'Ten termin jest już zajęty. Wybierz inny.',e_paid:'Ta pozycja jest już opłacona.',e_pass:'Hasło musi mieć co najmniej 8 znaków.',e_rate:'Za dużo prób. Spróbuj za chwilę.',offline:'Brak połączenia z serwerem.',e_generic:'Coś poszło nie tak',lw:""")
rep("""i_vocal:'Вокал',lw:""", """i_vocal:'Вокал',loading:'Загрузка…',forgot:'Забыли пароль?',resetSent:'Мы отправили ссылку для смены пароля на ваш e-mail.',newPass:'Новый пароль',setPass:'Сохранить пароль',passChanged:'Пароль изменён',confirmEmail:'Проверьте почту: мы отправили ссылку для подтверждения аккаунта. После неё войдите здесь.',goPay:'Перейти к оплате',stripeLive:'Оплата на защищённой странице Stripe: карта, BLIK или Przelewy24.',e_slot:'Это время уже занято. Выберите другое.',e_paid:'Эта позиция уже оплачена.',e_pass:'Пароль должен быть не короче 8 символов.',e_rate:'Слишком много попыток. Попробуйте чуть позже.',offline:'Нет связи с сервером.',e_generic:'Что-то пошло не так',lw:""")

out = src
for a, b, n in P:
    c = out.count(a)
    if c != n:
        print(f'MISMATCH ({c} != {n}):', a[:90].replace('\n', '⏎')); sys.exit(1)
    out = out.replace(a, b)
open('/home/claude/gag/src/app.js', 'w').write(out)
print('patched', len(P), 'blocks ->', len(out), 'chars')
