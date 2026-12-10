"""v3 features on src/app.js: staff role, onboarding, multi-day booking, news, analytics + crash log,
student removal, email-link verification. Each anchor must match exactly once."""
import sys
P = '/home/claude/grabagit-booking/src/app.js'
s = open(P).read()
R = []
def rep(a, b, n=1): R.append((a, b, n))

# ---------------- roles ----------------
rep("const isStudio=()=>!!me&&me.role==='admin';",
    "const isStaffRole=r=>r==='admin'||r==='staff';\nconst isStudio=()=>!!me&&isStaffRole(me.role);\nconst canMoney=()=>!!me&&me.role==='admin';")
rep("me=u&&(isAdminRoute()?u.role==='admin':u.role==='parent')?u:null", "me=u&&(isAdminRoute()?isStaffRole(u.role):u.role==='parent')?u:null")
rep("if(me&&((isAdminRoute()&&me.role!=='admin')||(!isAdminRoute()&&me.role==='admin'))){", "if(me&&isAdminRoute()!==isStaffRole(me.role)){")
rep("if(isAdminRoute()!==(me.role==='admin')){", "if(isAdminRoute()!==isStaffRole(me.role)){")
rep("function login(u){store.set(u.role==='admin'?'gag.admin':'gag.session',u.id);",
    "function login(u){track('login',{role:u.role});store.set(isStaffRole(u.role)?'gag.admin':'gag.session',u.id);")
rep("   if(u.role==='admin'){S.err=t('isAdmin');render();return}", "   if(isStaffRole(u.role)){S.err=t('isAdmin');render();return}")
rep("  if(u.role!=='admin'){S.err=t('notAdmin');render();return}", "  if(!isStaffRole(u.role)){S.err=t('notAdmin');render();return}")
rep(" lang=me.lang||lang;S.view='cal';", " lang=me.lang||lang;track('login',{role:me.role});S.view='cal';", 0)  # may not exist after langs patch
rep(" if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;S.view='cal';", " if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;track('login',{role:me.role});S.view='cal';")
rep("async function liveSignInDone(){me=await Live.me();S.view='prof';", "async function liveSignInDone(){me=await Live.me();track('signup');S.view='cal';")

# ---------------- demo seed: staff, news, sample events ----------------
rep("const KEY='gag.db.v3';", "const KEY='gag.db.v4';")
rep("  {id:'s1',role:'admin',name:'Anna Hrabovska',email:'studio@grabagit.pl',phone:'+48 667 932 476',pass:hash('demo'),created:ago(160)}];",
    "  {id:'s1',role:'admin',name:'Anna Hrabovska',email:'studio@grabagit.pl',phone:'+48 667 932 476',pass:hash('demo'),created:ago(160)},\n  {id:'s2',role:'staff',name:'Ola (obsługa)',email:'obsluga@grabagit.pl',phone:'+48 555 090 100',pass:hash('demo'),created:ago(30)}];")
rep(" return {teachers,users,kids,lessons,payments,groups,enr,ovr:{},abs,paid,settings:JSON.parse(JSON.stringify(DEF))};",
    """ const news=[{id:'n1',title:'Koncert uczniów 14 czerwca',body:'Zapraszamy wszystkie rodziny na koncert w studiu. Zgłoszenia do występu u nauczycieli do końca maja.',pinned:true,published:true,created:ago(2)+'T10:00:00'},
  {id:'n2',title:'Przerwa świąteczna',body:'Od 24 grudnia do 1 stycznia studio jest zamknięte. Lekcje z tych dni przełożymy w porozumieniu z rodzinami.',pinned:false,published:true,created:ago(9)+'T09:00:00'}];
 const evNames=['view','login','booking_created','checkout_started','payment_succeeded','group_joined','lesson_cancelled','absence_reported'],events=[];
 for(let i=0;i<14;i++)for(let j=0;j<(3+((i*7)%5));j++){const nm=evNames[(i+j)%evNames.length];events.push({id:uid(),name:nm,userId:['u1','u2','u3'][j%3],app:'parent',props:{},path:'/',ua:'demo',at:ago(i)+'T1'+(j%9)+':00:00'})}
 events.push({id:uid(),name:'error',userId:'u2',app:'parent',props:{msg:'Przykładowy błąd: brak połączenia',src:'app.js',line:120},path:'/',ua:'demo',at:ago(1)+'T18:20:00'});
 return {teachers,users,kids,lessons,payments,groups,enr,ovr:{},abs,paid,news,events,settings:JSON.parse(JSON.stringify(DEF))};""")
rep("db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},",
    "db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},news:[],events:[],")
rep("for(const k of ['groups','enr']) db[k]??=[];", "for(const k of ['groups','enr','news','events']) db[k]??=[];")

# ---------------- live load: staff without money, news, events ----------------
a = s.index(" async load(){"); b = s.index("  me=db.users.find(u=>u.id===me.id)||me;\n },", a) + len("  me=db.users.find(u=>u.id===me.id)||me;\n },")
LOAD = r""" async load(){
  const role=me&&me.role,adm=role==='admin',stf=role==='staff',studio=adm||stf,t0=ymd(addD(new Date(),-7)),t1=ymd(addD(new Date(),80)),none=Promise.resolve({data:[]});
  const r=await Promise.all([sb.from('settings').select('*').single(),sb.from('teachers').select('*').order('sort'),sb.from('groups').select('*').order('name'),sb.from('kids').select('*').order('created_at'),sb.from('enrollments').select('*'),
   stf?sb.rpc('staff_lessons',{p_from:ymd(addD(new Date(),-150)),p_to:ymd(addD(new Date(),200))}):sb.from('lessons').select('*'),
   sb.from('session_overrides').select('*'),sb.from('absences').select('*'),
   stf?none:sb.from('payments').select('*').order('created_at'),stf?none:sb.from('paid_items').select('*'),
   adm?sb.from('profiles').select('*'):stf?sb.rpc('staff_people'):sb.from('profiles').select('*').eq('id',me.id),
   studio?none:sb.rpc('busy_slots',{p_from:t0,p_to:t1}),studio?none:sb.rpc('group_counts',{p_from:addM(curM(),-1),p_to:addM(curM(),2)}),
   sb.from('news').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60),
   adm?sb.from('app_events').select('*').gte('created_at',new Date(Date.now()-30*864e5).toISOString()).order('created_at',{ascending:false}).limit(3000):none]);
  const bad=r.find(x=>x.error);if(bad)throw bad.error;
  const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr,bu,co,nw,evs]=r.map(x=>x.data||[]);
  db={settings:{price:st.price,rent:st.rent,cancelH:st.cancel_h,dueDay:st.due_day,stub:st.stub_payments},
   teachers:te.filter(x=>x.active).map(x=>({id:x.id,name:x.name,instr:x.instr||[],color:x.color,hours:x.hours||{},bio:x.bio||''})),
   groups:gr.map(g=>({id:g.id,name:g.name,instrument:g.instrument,teacherId:g.teacher_id,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days||[],active:g.active})),
   kids:ki.map(k=>({id:k.id,parentId:k.parent_id,name:k.name,year:k.birth_year||'',instrument:k.instrument,color:k.color,archived:!!k.archived_at})),
   enr:en.map(e=>({id:e.id,groupId:e.group_id,kidId:e.kid_id,from:e.from_month,since:e.since,to:e.to_month})),
   lessons:le.map(l=>({id:l.id,kidId:l.kid_id,teacherId:l.teacher_id,instrument:l.instrument,date:l.date,start:hm(l.start),dur:l.dur,price:l.price||0,status:l.status,paid:stf?true:l.paid})),
   ovr:Object.fromEntries(ov.map(o=>[o.session_id,Object.assign({},o.date?{date:o.date}:{},o.start?{start:hm(o.start)}:{},o.cancelled?{cancelled:true}:{})])),
   abs:Object.fromEntries(ab.map(a=>[a.session_id+':'+a.kid_id,true])),
   payments:pa.map(p=>({id:p.id,parentId:p.parent_id,date:p.date,items:p.items||[],rent:p.rent,total:p.total,credit:p.credit,method:p.method,invoice:p.invoice||false})),
   paid:Object.fromEntries(pi.map(p=>[p.key,p.payment_id||1])),
   users:pr.map(mapUser),busy:[],counts:{},
   news:nw.map(n=>({id:n.id,title:n.title,body:n.body,pinned:n.pinned,published:n.published,created:n.created_at})),
   events:evs.map(e=>({id:e.id,name:e.name,userId:e.user_id,app:e.app,props:e.props||{},path:e.path,ua:e.ua,at:e.created_at}))};
  const own=new Map(db.lessons.map(l=>[l.id,l]));
  db.busy=bu.map(b=>({id:b.id,teacherId:b.teacher_id,date:b.date,start:hm(b.start),dur:b.dur,status:'booked',kidId:own.get(b.id)?.kidId||null}));
  co.forEach(c=>{db.counts[c.group_id+'|'+c.month]=c.n});
  me=db.users.find(u=>u.id===me.id)||me;
 },"""
s = s[:a] + LOAD + s[b:]
rep(" saveKid:(id,k)=>{", """ archiveKid:id=>R('archive_kid',{p_kid:id}),
 setRole:(email,role)=>R('set_role',{p_email:email,p_role:role}),
 saveNews:(id,n)=>{const row={title:n.title,body:n.body,pinned:n.pinned,published:n.published};return id==='new'?T(sb.from('news').insert(row)):T(sb.from('news').update({...row,updated_at:new Date().toISOString()}).eq('id',id))},
 delNews:id=>T(sb.from('news').delete().eq('id',id)),
 saveKid:(id,k)=>{""")
rep(" catch(e){console.error(e);toast(errText(e));return null}\n}", " catch(e){console.error(e);track('action_failed',{msg:String(e?.message||e).slice(0,200)});toast(errText(e));return null}\n}")

# confirmation / reset links from branded e-mails land on the site with ?token_hash=
rep(""" try{
  me=await Live.me();""", """ try{
  const th=qs.get('token_hash'),ty=qs.get('type');
  if(th&&ty){const {error}=await sb.auth.verifyOtp({token_hash:th,type:ty});history.replaceState(null,'',location.pathname);
   if(error)S.err=errText(error);else if(ty==='recovery')S.recover=true;else{S.welcome=true;track('email_confirmed')}}
  me=await Live.me();""")
rep(""" S.booting=false;render();""", """ S.booting=false;render();
 if(S.welcome&&me)toast(t('emailOk'));""")

# ---------------- analytics + crash log ----------------
rep("const kid=id=>db.kids.find(k=>k.id===id);", r"""/* events and crash reports (Supabase table app_events; demo keeps them in this browser) */
const SID=Math.random().toString(36).slice(2,10);let evN=0,errN=0;
function track(name,props={}){
 try{
  if(++evN>400)return;
  const row={name,props:{...props,s:SID,lang},app:isAdminRoute()?'admin':'parent',path:location.pathname+location.hash,ua:navigator.userAgent.slice(0,160)};
  if(LIVE){sb.from('app_events').insert(row).then(()=>{},()=>{});return}
  db.events.unshift({...row,id:uid(),userId:me?me.id:null,at:new Date().toISOString()});if(db.events.length>3000)db.events.length=3000;save();
 }catch(e){}
}
window.addEventListener('error',e=>{if(errN++<15)track('error',{msg:String(e.message||'').slice(0,300),src:String(e.filename||'').split('/').pop(),line:e.lineno,col:e.colno,stack:String(e.error&&e.error.stack||'').slice(0,900)})});
window.addEventListener('unhandledrejection',e=>{if(errN++<15)track('error',{kind:'promise',msg:String(e.reason&&e.reason.message||e.reason).slice(0,300),stack:String(e.reason&&e.reason.stack||'').slice(0,900)})});
const kid=id=>db.kids.find(k=>k.id===id);""")
rep("const myKids=()=>isStudio()?db.kids:db.kids.filter(k=>k.parentId===me.id);",
    "const myKids=()=>(isStudio()?db.kids:db.kids.filter(k=>k.parentId===me.id)).filter(k=>!k.archived);")
rep(" nav:v=>{S.view=v;render();window.scrollTo(0,0)},", " nav:v=>{S.view=v;track('view',{v});render();window.scrollTo(0,0)},")
rep(" anav:v=>{S.aview=v;render();window.scrollTo(0,0)},", " anav:v=>{S.aview=v;track('view',{v});render();window.scrollTo(0,0)},")

# ---------------- onboarding + news on home ----------------
rep("""function vHome(){
 const now=new Date(),y=S.month.getFullYear(),mo=S.month.getMonth();""", """function onboard(step){
 if(!S.obShown){S.obShown=true;track('onboarding_shown',{step})}
 const st=[['ob_s1','ob_s1d','kidedit:new','addKid'],['ob_s2','ob_s2d','book','book'],['ob_s3','ob_s3d','nav:pay','nav_pay']];
 return `<section class="panel ob"><div class="obh"><span class="logo"></span><div><h2>${t('ob_title')}</h2><p class="note">${t('ob_text')}</p></div></div>
 <ol class="obs">${st.map((x,i)=>`<li class="${i<step?'done':i===step?'cur':''}"><span class="obn">${i<step?ic('check',18):i+1}</span><div><b>${t(x[0])}</b><small>${t(x[1])}</small></div>${i===step?`<button class="btn ${i===0?'hot':'pri'}" data-a="${x[2]}">${i===0?ic('plus'):''} ${t(x[3])}</button>`:''}</li>`).join('')}</ol></section>`;
}
function newsStrip(){
 const ns=db.news.filter(n=>n.published);if(!ns.length)return '';
 const fresh=n=>Date.now()-Date.parse(n.created)<7*864e5;
 return `<section class="news">${ns.slice(0,2).map(n=>`<button class="nw" data-a="news:${n.id}"><span class="nwh">${n.pinned?ic('pin',15):ic('megaphone',15)} ${esc(fmt(new Date(n.created),{day:'numeric',month:'short'}))}${fresh(n)?`<i class="dot"></i>`:''}</span><b>${esc(n.title)}</b><small>${esc(n.body.slice(0,130))}${n.body.length>130?'…':''}</small></button>`).join('')}${ns.length>2?`<button class="nw more" data-a="newsall">${t('newsAll')} (${ns.length})</button>`:''}</section>`;
}
function vHome(){
 const ks0=myKids();
 if(!ks0.length)return newsStrip()+onboard(0);
 const now=new Date(),y=S.month.getFullYear(),mo=S.month.getMonth();""")
rep(""" return `<div class="cards">${cards}</div><div class="home"><section class="panel">${calHTML(all)}</section><section class="panel dayp">${dayHTML(all)}</section></div>`;""",
    """ const started=soon.length||db.enr.some(e=>ks0.some(k=>k.id===e.kidId)&&(!e.to||e.to>=curM()));
 return `<div class="cards">${cards}</div>${started?'':onboard(1)}${newsStrip()}<div class="home"><section class="panel">${calHTML(all)}</section><section class="panel dayp">${dayHTML(all)}</section></div>`;""")

# ---------------- multi-day booking ----------------
rep("""function bookDates(){
 const b=pd(bk.date),out=[b];""", """function bookDates(){return datesFrom(bk.date)}
const terms=()=>bk.extra.concat(bk.start?[{date:bk.date,start:bk.start}]:[]);
function datesFrom(date){
 const b=pd(date),out=[b];""")
rep(" bk={mode:o.mode||'indiv',", " bk={extra:[],mode:o.mode||'indiv',")
rep(""" const sl=te?slots(te.id,bk.date,bk.dur,bk.kidId,bk.editId):[];
 if(bk.start&&!sl.includes(bk.start))bk.start=null;
 const days=[...Array(28)].map((_,i)=>addD(pd(todayK()),i));
 const n=ed?1:bookDates().length;""", """ const sl=(te?slots(te.id,bk.date,bk.dur,bk.kidId,bk.editId):[]).filter(x=>!bk.extra.some(e=>e.date===bk.date&&toMin(x)<toMin(e.start)+bk.dur&&toMin(e.start)<toMin(x)+bk.dur));
 if(bk.start&&!sl.includes(bk.start))bk.start=null;
 const days=[...Array(28)].map((_,i)=>addD(pd(todayK()),i));
 const n=ed?1:terms().reduce((a,x)=>a+datesFrom(x.date).length,0);""")
rep(""" ${ed?'':`<fieldset><legend>${t('repeat')}</legend>""", """ ${ed?'':`<div class="terms">${bk.extra.map((x,i)=>`<span class="term">${esc(cap(fmt(pd(x.date),{weekday:'short'})))} ${fmt(pd(x.date),{day:'numeric',month:'short'})} · ${x.start}<button type="button" data-a="brm:${i}" aria-label="${t('delete')}">${ic('x',14)}</button></span>`).join('')}${bk.start?`<button type="button" class="btn ghost" data-a="badd">${ic('plus')} ${t('addDay')}</button>`:''}</div>${bk.extra.length?`<p class="note">${t('termsHint')}</p>`:''}`}
 ${ed?'':`<fieldset><legend>${t('repeat')}</legend>""")
rep("""<button class="btn pri" data-a="bsave"${bk.start?'':' disabled'}>${ed?t('saveNew'):t('confirmBook')}</button></footer>`;""",
    """<button class="btn pri" data-a="bsave"${(ed?bk.start:terms().length)?'':' disabled'}>${ed?t('saveNew'):t('confirmBook')}</button></footer>`;""")
rep("""  const ds=bookDates().map(ymd),b=bk;
  return liveDo(()=>Live.book(b.kidId,b.teacherId,b.instrument,b.dur,b.start,ds),r=>`${t('booked')}: ${lessonsN(r.made)}${r.skipped?' · '+t('skipped')+': '+r.skipped:''}`,()=>{jumpTo(ds[0]);closeSheet();if(!isStudio())S.view='cal';S.pick=null});""",
    """  const b=bk,plan=terms().map(x=>({start:x.start,dates:datesFrom(x.date).map(ymd)}));if(!plan.length)return;
  return liveDo(async()=>{let made=0,skipped=0;for(const p of plan){const r=await Live.book(b.kidId,b.teacherId,b.instrument,b.dur,p.start,p.dates);made+=r.made;skipped+=r.skipped}return {made,skipped}},
   r=>`${t('booked')}: ${lessonsN(r.made)}${r.skipped?' · '+t('skipped')+': '+r.skipped:''}`,
   r=>{track('booking_created',{n:r.made,skipped:r.skipped,days:plan.length,repeat:b.repeat,by:me.role});jumpTo(plan[0].dates[0]);closeSheet();if(!isStudio())S.view='cal';S.pick=null});""")
rep("""  if(bk.editId){const d=bk.date;return liveDo(()=>Live.move(bk.editId,bk.date,bk.start,bk.teacherId),t('moved'),()=>{jumpTo(d);closeSheet()})}""",
    """  if(bk.editId){const d=bk.date;return liveDo(()=>Live.move(bk.editId,bk.date,bk.start,bk.teacherId),t('moved'),()=>{track('lesson_moved');jumpTo(d);closeSheet()})}""")
rep(""" let made=0,skip=0,firstK=null;
 for(const d of bookDates()){
  const k=ymd(d);
  if(slots(bk.teacherId,k,bk.dur,bk.kidId).includes(bk.start)){db.lessons.push({id:uid(),kidId:bk.kidId,teacherId:bk.teacherId,instrument:bk.instrument,date:k,start:bk.start,dur:bk.dur,price:price(bk.dur),status:'booked',paid:false});made++;firstK??=k}else skip++;
 }
 save();if(firstK)jumpTo(firstK);""", """ let made=0,skip=0,firstK=null;const tl=terms();
 for(const x of tl)for(const d of datesFrom(x.date)){
  const k=ymd(d);
  if(slots(bk.teacherId,k,bk.dur,bk.kidId).includes(x.start)){db.lessons.push({id:uid(),kidId:bk.kidId,teacherId:bk.teacherId,instrument:bk.instrument,date:k,start:x.start,dur:bk.dur,price:price(bk.dur),status:'booked',paid:false});made++;firstK??=k}else skip++;
 }
 track('booking_created',{n:made,skipped:skip,days:tl.length,repeat:bk.repeat,by:me.role});
 save();if(firstK)jumpTo(firstK);""")

# ---------------- tracking on other actions ----------------
rep(" if(LIVE)return liveDo(()=>Live.join(g.id,bk.kidId,bk.gm),t('joined')+': '+g.name);",
    " track('group_joined',{group:g.name});\n if(LIVE)return liveDo(()=>Live.join(g.id,bk.kidId,bk.gm),t('joined')+': '+g.name);")
rep("function doCancel(id){\n", "function doCancel(id){\n track('lesson_cancelled',{by:me.role});\n")
rep("function leaveGroup(eid){", "function leaveGroup(eid){track('group_left');")
rep(" co={items,rent,cr,total:subT-cr,state:'idle'};openSheet('');renderCO();", " co={items,rent,cr,total:subT-cr,state:'idle'};track('checkout_started',{items:items.length,total:subT-cr});openSheet('');renderCO();")
rep("  try{const r=await Live.pay(keys,co.rent);if(r&&r.url){location.href=r.url;return}await Live.load();",
    "  try{const r=await Live.pay(keys,co.rent);if(r&&r.url){track('stripe_redirect',{total:co.total});location.href=r.url;return}track('payment_succeeded',{total:co.total,mode:'stub'});await Live.load();")
rep("  catch(e){console.error(e);if(co){co.state='idle';renderCO()}toast(errText(e))}", "  catch(e){console.error(e);track('payment_failed',{msg:String(e?.message||e).slice(0,200)});if(co){co.state='idle';renderCO()}toast(errText(e))}")
rep(" markPaid(keys,pay.id);me.credit=(me.credit||0)-co.cr;db.payments.push(pay);", " markPaid(keys,pay.id);me.credit=(me.credit||0)-co.cr;db.payments.push(pay);track('payment_succeeded',{total:co.total,mode:'demo'});track('payment_recorded',{total:pay.total,method:pay.method,items:keys.length});")
rep(" absent:a=>{const[sid,kidId]=a.split('~'),k=sid+':'+kidId;", " absent:a=>{const[sid,kidId]=a.split('~'),k=sid+':'+kidId;if(!db.abs[k])track('absence_reported');")

# ---------------- student removal ----------------
rep("""${i===k.color?' checked':''}>`).join('')}</div></fieldset>
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`);
}""", """${i===k.color?' checked':''}>`).join('')}</div></fieldset>
 </div><footer class="shf">${id==='new'?'':`<button type="button" class="btn ghost red" data-a="kiddel:${esc(k.id)}">${t('kidDel')}</button>`}<button class="btn pri${id==='new'?' wide':''}" type="submit" style="flex:1">${t('save')}</button></footer></form>`);
}
function openKidDel(id){
 const k=kid(id),now=new Date(),fut=db.lessons.filter(l=>l.kidId===id&&l.status==='booked'&&dtOf(l)>now).length;
 openSheet(head(t('kidDel'))+`<div class="shb"><p><b>${esc(k.name)}</b></p><div class="box hot"><p>${t('kidDelQ')}</p>${fut?`<p>${t('kidDelLessons')}: ${fut}</p>`:''}</div></div><footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('keep')}</button><button class="btn hot" data-a="kiddo:${esc(id)}">${t('kidDel')}</button></div></footer>`);
}
function archiveKid(id){
 track('kid_removed');
 const msg=r=>t('kidRemoved')+(r&&r.cancelled?' · '+t('cancelledT')+': '+r.cancelled:'');
 if(LIVE)return liveDo(()=>Live.archiveKid(id),msg);
 const k=kid(id),now=new Date(),cur=curM();let cancelled=0;
 db.lessons.filter(l=>l.kidId===id&&l.status==='booked'&&dtOf(l)>now).forEach(l=>{if(isStudio()||(dtOf(l)-now)/36e5>=db.settings.cancelH){l.status='cancelled';if(l.paid){const p=parentOf(k);p.credit=(p.credit||0)+l.price;l.paid=false}cancelled++}});
 db.enr=db.enr.filter(e=>!(e.kidId===id&&e.from>cur));db.enr.filter(e=>e.kidId===id&&(!e.to||e.to>cur)).forEach(e=>e.to=cur);
 k.archived=true;save();closeSheet();toast(msg({cancelled}));render();
}""")
rep("  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data),t('saved'));return}", "  if(f.dataset.id==='new')track('kid_added');\n  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data),t('saved'));return}")

# ---------------- staff: hide money ----------------
rep("function badge(x){\n", "function badge(x){\n if(isStudio()&&!canMoney()&&!isGrp(x))return x.status==='cancelled'?`<span class=\"bd mute\">${t('st_cancelled')}</span>`:x.status==='late'?`<span class=\"bd warn\">${t('st_late')}</span>`:'';\n")
rep("  if(live(l)&&!l.paid)b.push(st?", "  if(live(l)&&!l.paid&&(!st||canMoney()))b.push(st?")
rep(" <dt>${t('price')}</dt><dd>${zl(l.price)} · ${l.dur} ${t('min')} &nbsp;${badge(l)}</dd>", " ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${l.dur} ${t('min')} ${badge(l)}</dd>`:`<dt>${t('price')}</dt><dd>${zl(l.price)} · ${l.dur} ${t('min')} &nbsp;${badge(l)}</dd>`}")
rep("${!l.paid&&live(l)?' unpaid':''}", "${canMoney()&&!l.paid&&live(l)?' unpaid':''}")
rep("""<span class="bd ${p?'ok':'warn'}">${p?t('st_paid'):t('st_unpaid')}</span></span></div>`}).join('');""",
    """${canMoney()?`<span class="bd ${p?'ok':'warn'}">${p?t('st_paid'):t('st_unpaid')}</span>`:''}</span></div>`}).join('');""")
rep(""" return abar(fLong(new Date()))+`<div class="kpis">${kpi(t('k_today'),today.length)}${kpi(t('k_week'),week)}${kpi(t('k_rev'),zl(rev))}${kpi(t('k_due'),zl(dueAll),dueAll?'warn':'')}${kpi(t('k_over'),over.length,over.length?'warn':'')}</div>""",
    """ const M=canMoney();
 return abar(fLong(new Date()))+`<div class="kpis">${kpi(t('k_today'),today.length)}${kpi(t('k_week'),week)}${M?kpi(t('k_rev'),zl(rev))+kpi(t('k_due'),zl(dueAll),dueAll?'warn':'')+kpi(t('k_over'),over.length,over.length?'warn':''):kpi(t('a_news'),db.news.filter(n=>n.published).length)}</div>""")
rep(""" ${box(t('at_over'),debt.map(""", """ ${M?box(t('at_over'),debt.map(""")
rep("""`<button class="btn ghost" data-a="cashall:${x.u.id}">${t('cashAll')}</button>`)))}""", """`<button class="btn ghost" data-a="cashall:${x.u.id}">${t('cashAll')}</button>`))):''}""")
rep(""" ${box(t('at_inv'),invs.map(""", """ ${M?box(t('at_inv'),invs.map(""")
rep("""`<button class="btn ghost" data-a="invdone:${p.id}">${t('invIssued')}</button>`)))}""", """`<button class="btn ghost" data-a="invdone:${p.id}">${t('invIssued')}</button>`))):''}""")
rep("""<th class="num">${t('groupsT')}</th><th class="num">${t('f_due')}</th>""", """<th class="num">${t('groupsT')}</th>${canMoney()?`<th class="num">${t('f_due')}</th>`:''}""")
rep("""<td class="num" data-l="${t('f_due')}">${f.due.length?`<span class="bd warn">${zl(sumP(f.due))}</span>`:'0 zł'}</td>""", """${canMoney()?`<td class="num" data-l="${t('f_due')}">${f.due.length?`<span class="bd warn">${zl(sumP(f.due))}</span>`:'0 zł'}</td>`:''}""")
rep("""${f.ks.map(k=>esc(k.name)+' ('+t('i_'+k.instrument)+')').join(', ')||'—'}""", """${f.ks.filter(k=>!k.archived).map(k=>esc(k.name)+' ('+t('i_'+k.instrument)+')').join(', ')||'—'}""")
rep("""${u.credit?`<dt>${t('credit')}</dt><dd>${zl(u.credit)}</dd>`:''}</dl>""", """${canMoney()&&u.credit?`<dt>${t('credit')}</dt><dd>${zl(u.credit)}</dd>`:''}</dl>""")
rep(""" ${sec(t('unpaidL')+' · '+zl(sumP(due)))}""", """ ${canMoney()?sec(t('unpaidL')+' · '+zl(sumP(due))):''}${canMoney()?'':'<!--'}""")
rep(""" ${sec(t('upcoming'))}${up.length?""", """${canMoney()?'':'-->'} ${sec(t('upcoming'))}${up.length?""")
rep(""" ${sec(t('history'))}${pays.length?""", """ ${canMoney()?sec(t('history')):''}${!canMoney()?'':pays.length?""")
rep("""<div class="row">${due.length?`<button class="btn pri" data-a="cashall:${pid}">""", """<div class="row">${canMoney()&&due.length?`<button class="btn pri" data-a="cashall:${pid}">""")
rep(" const nav=['a_dash','a_week','a_groups','a_fam','a_pays','a_teach','a_set'];\n const V={a_dash:aDash,a_week:aWeek,a_groups:aGroups,a_fam:aFam,a_pays:aPays,a_teach:aTeach,a_set:aSet};",
    " const nav=canMoney()?['a_dash','a_week','a_groups','a_fam','a_news','a_pays','a_stats','a_teach','a_set']:['a_dash','a_week','a_groups','a_fam','a_news','a_teach'];\n const V={a_dash:aDash,a_week:aWeek,a_groups:aGroups,a_fam:aFam,a_news:aNews,a_pays:aPays,a_stats:aStats,a_teach:aTeach,a_set:aSet};")
rep("""<div class="who"><b>${esc(me.name)}</b><span>${esc(me.email)}</span><button class="lnk" data-a="logout">""",
    """<div class="who"><b>${esc(me.name)}</b><span>${esc(me.email)}</span><span class="tag">${t('role_'+me.role)}</span><button class="lnk" data-a="logout">""")
rep("""`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button>`}""",
    """`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button><button class="btn ghost wide" data-a="demo:obsluga@grabagit.pl">${t('admDemoStaff')}</button>`}""")

# ---------------- team (admin) ----------------
rep("""<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section>`}</form>`;""",
    """<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section>`}</form>
 <div class="sgrid" style="margin-top:16px"><section class="panel"><h2>${t('team')}</h2>${db.users.filter(u=>isStaffRole(u.role)).map(u=>`<div class="mem"><span><b>${esc(u.name||u.email)}</b><small>${esc(u.email)}</small></span><span class="tag">${t('role_'+u.role)}</span></div>`).join('')}
 <form id="frole" class="form" style="margin-top:14px"><label>${t('email')}<input name="email" type="email" required></label><label>${t('role')}<select name="role"><option value="staff">${t('role_staff')}</option><option value="admin">${t('role_admin')}</option><option value="parent">${t('role_parent')}</option></select></label><button class="btn pri" type="submit">${t('setRole')}</button><p class="note">${t('teamHint')}</p></form></section></div>`;""")

# ---------------- news admin + analytics views ----------------
rep("/* ================= toast + cash ================= */", r"""/* ================= news (studio) ================= */
function aNews(){
 const ns=db.news;
 return abar(t('a_news'),`<button class="btn ghost" data-a="nedit:new">${ic('plus')} ${t('newsNew')}</button>`)+`<section class="panel">${ns.length?ns.map(n=>`<div class="mem"><span><b>${n.pinned?ic('pin',14)+' ':''}${esc(n.title)}</b><small>${esc(fmt(new Date(n.created),{day:'numeric',month:'long',year:'numeric'}))}${n.published?'':' · '+t('draft')} · ${esc(n.body.slice(0,90))}${n.body.length>90?'…':''}</small></span><span style="display:flex;gap:6px"><button class="btn ghost" data-a="nedit:${n.id}">${t('edit')}</button><button class="btn ghost red" data-a="ndel:${n.id}">${t('delete')}</button></span></div>`).join(''):`<p class="note">${t('noNews')}</p>`}</section>`;
}
function openNewsForm(id){
 const n=id==='new'?{id:'new',title:'',body:'',pinned:false,published:true}:db.news.find(x=>x.id===id);
 openSheet(head(id==='new'?t('newsNew'):t('edit'))+`<form id="fnews" data-id="${esc(n.id)}"><div class="shb form">
 <label>${t('newsTitle')}<input name="title" type="text" maxlength="160" value="${esc(n.title)}" required></label>
 <label>${t('newsBody')}<textarea name="body" maxlength="4000" style="min-height:180px">${esc(n.body)}</textarea></label>
 <label class="ckl"><span style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="pinned"${n.pinned?' checked':''}>${t('pinned')}</span></label>
 <label class="ckl"><span style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="published"${n.published?' checked':''}>${t('published')}</span></label>
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`,true);
}
function openNews(id){
 const list=id?db.news.filter(n=>n.id===id):db.news.filter(n=>n.published);
 if(id)track('news_opened');
 openSheet(head(id?esc(list[0]?.title||''):t('newsAll'))+`<div class="shb">${list.map(n=>`<article class="art"><small class="note">${esc(fmt(new Date(n.created),{day:'numeric',month:'long',year:'numeric'}))}</small>${id?'':`<h3>${esc(n.title)}</h3>`}<p>${esc(n.body).replace(/\n/g,'<br>')}</p></article>`).join('')||`<p class="note">${t('noNews')}</p>`}</div>`);
}

/* ================= analytics (admin) ================= */
function aStats(){
 const ev=db.events||[],now=Date.now(),D=864e5,in7=ev.filter(e=>now-Date.parse(e.at)<7*D);
 const users7=new Set(in7.filter(e=>e.userId).map(e=>e.userId)).size,errs=ev.filter(e=>e.name==='error'),errs7=errs.filter(e=>now-Date.parse(e.at)<7*D);
 const pays30=db.payments.filter(p=>now-Date.parse(p.date)<30*D),sum30=pays30.reduce((a,p)=>a+p.total,0);
 const ps=parents(),has=f=>ps.filter(f).length,ksOf=u=>kidSet(u.id);
 const fun=[[t('f_acc'),ps.length],[t('f_kid'),has(u=>db.kids.some(k=>k.parentId===u.id))],[t('f_book'),has(u=>{const ks=ksOf(u);return db.lessons.some(l=>ks.has(l.kidId))||db.enr.some(e=>ks.has(e.kidId))})],[t('f_pay'),has(u=>db.payments.some(p=>p.parentId===u.id))]];
 const max=Math.max(1,fun[0][1]);
 const days=[...Array(14)].map((_,i)=>{const d=ymd(addD(new Date(),i-13));const all=ev.filter(e=>String(e.at).slice(0,10)===d);return {d,n:all.length,e:all.filter(e=>e.name==='error').length}});
 const dmax=Math.max(1,...days.map(x=>x.n));
 const names=[...new Set(ev.map(e=>e.name))].map(n=>({n,w:in7.filter(e=>e.name===n).length,m:ev.filter(e=>e.name===n).length})).sort((a,b)=>b.m-a.m);
 const eg={};errs.forEach(e=>{const k=String(e.props.msg||'?');(eg[k]??={msg:k,n:0,last:e.at,src:e.props.src?e.props.src+':'+(e.props.line||''):'',app:e.app}).n++});
 const uname=id=>{const u=user(id);return u?u.name:'—'};
 return abar(t('a_stats'))+`<p class="note" style="margin-top:-8px">${t('s_note')}</p>
 <div class="kpis">${kpi(t('s_active'),users7)}${kpi(t('s_events'),in7.length)}${kpi(t('s_errors'),errs7.length,errs7.length?'warn':'')}${kpi(t('s_payments'),zl(sum30)+' · '+pays30.length)}</div>
 <div class="two"><section class="panel"><h2>${t('s_funnel')}</h2>${fun.map(([l,v])=>`<div class="fbar"><span>${l}</span><div><i style="width:${v/max*100}%"></i></div><b>${v}</b></div>`).join('')}</section>
 <section class="panel"><h2>${t('s_daily')}</h2><div class="days">${days.map(x=>`<div class="dcol" title="${x.d}: ${x.n}"><div class="dbar"><i style="height:${x.n/dmax*100}%"></i>${x.e?`<em style="height:${x.e/dmax*100}%"></em>`:''}</div><small>${pd(x.d).getDate()}</small></div>`).join('')}</div><p class="note">${t('s_dailyNote')}</p></section></div>
 <div class="two"><section class="panel"><h2>${t('s_byEvent')}</h2><div class="scroll"><table><thead><tr><th>${t('s_event')}</th><th class="num">${t('last7')}</th><th class="num">${t('last30')}</th></tr></thead><tbody>${names.map(x=>`<tr><td>${esc(x.n)}</td><td class="num">${x.w}</td><td class="num">${x.m}</td></tr>`).join('')||`<tr><td colspan="3" class="note">${t('none')}</td></tr>`}</tbody></table></div></section>
 <section class="panel"><h2>${t('s_recentErr')}</h2>${Object.values(eg).length?`<ul class="al">${Object.values(eg).sort((a,b)=>b.n-a.n).slice(0,12).map(g=>`<li><span>${esc(g.msg)}<small>${esc(g.src)} · ${esc(g.app||'')} · ${esc(fmt(new Date(g.last),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</small></span><b>×${g.n}</b></li>`).join('')}</ul>`:`<p class="note">${t('s_noErr')}</p>`}</section></div>
 <section class="panel"><h2>${t('s_recent')}</h2><div class="scroll"><table class="stack"><thead><tr><th>${t('h_date')}</th><th>${t('s_event')}</th><th>${t('family')}</th><th>App</th></tr></thead><tbody>${ev.slice(0,30).map(e=>`<tr><td data-l="${t('h_date')}">${esc(fmt(new Date(e.at),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))}</td><td data-l="${t('s_event')}">${esc(e.name)}${e.props&&e.props.total!=null?' · '+zl(+e.props.total):''}</td><td data-l="${t('family')}">${esc(e.userId?uname(e.userId):'—')}</td><td data-l="App">${esc(e.app||'')}</td></tr>`).join('')}</tbody></table></div></section>`;
}

/* ================= toast + cash ================= */""")

# ---------------- actions ----------------
rep(" bsave:()=>saveBook(),", """ bsave:()=>saveBook(),
 badd:()=>{if(!bk.start)return;bk.extra.push({date:bk.date,start:bk.start});bk.start=null;renderBook()},
 brm:i=>{bk.extra.splice(+i,1);renderBook()},
 kiddel:id=>openKidDel(id),
 kiddo:id=>archiveKid(id),
 news:id=>openNews(id),
 newsall:()=>openNews(null),
 nedit:id=>openNewsForm(id),
 ndel:id=>{const n=db.news.find(x=>x.id===id);openSheet(head(t('delete'))+`<div class="shb"><p><b>${esc(n.title)}</b></p><div class="box hot">${t('delQ')}</div></div><footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('keep')}</button><button class="btn hot" data-a="ndo:${id}">${t('delete')}</button></div></footer>`)},
 ndo:id=>{if(LIVE)return liveDo(()=>Live.delNews(id),t('saved'));db.news=db.news.filter(x=>x.id!==id);save();closeSheet();toast(t('saved'));render()},""")

# ---------------- forms ----------------
rep(""" if(f.id==='fset'&&LIVE){""", """ if(f.id==='fnews'){
  const d={title:(v.title||'').trim(),body:(v.body||'').trim(),pinned:!!v.pinned,published:!!v.published};if(!d.title){toast(t('errFill'));return}
  track('news_saved',{published:d.published});
  if(LIVE){liveDo(()=>Live.saveNews(f.dataset.id,d),t('saved'));return}
  if(f.dataset.id==='new')db.news.unshift({id:uid(),...d,created:new Date().toISOString()});else Object.assign(db.news.find(x=>x.id===f.dataset.id),d);
  db.news.sort((a,b)=>(b.pinned-a.pinned)||String(b.created).localeCompare(String(a.created)));save();closeSheet();toast(t('saved'));render();return;
 }
 if(f.id==='frole'){
  const em=(v.email||'').trim().toLowerCase();if(!em)return;
  if(LIVE){liveDo(()=>Live.setRole(em,v.role),t('saved'),()=>{});return}
  const u=db.users.find(x=>x.email.toLowerCase()===em);if(!u){toast(t('noAccount'));return}
  if(u.id===me.id&&v.role!=='admin'){toast(t('ownRole'));return}
  u.role=v.role;save();toast(t('saved'));render();return;
 }
 if(f.id==='fset'&&LIVE){""")
rep("   db.users.push(u);save();login(u);S.view='prof';render();", "   db.users.push(u);save();track('signup');login(u);")

# ---------------- icons ----------------
rep("Object.assign(IC,{a_dash:IC.dash,", """IC.megaphone='<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>';IC.pin='<path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3z"/>';IC.chart='<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
Object.assign(IC,{a_news:IC.megaphone,a_stats:IC.chart,a_dash:IC.dash,""")

out = s
for a, b, n in R:
    c = out.count(a)
    if n == 0:
        out = out.replace(a, b); continue
    if c != n:
        print(f'MISMATCH ({c} != {n}):', a[:100].replace('\n', '⏎')); sys.exit(1)
    out = out.replace(a, b)
open(P, 'w').write(out)
print('patched', len(R))
