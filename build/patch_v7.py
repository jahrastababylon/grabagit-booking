"""v7 frontend: one app for many studios. Applied once to src/app.js and src/style.css."""
import pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
p = root / 'src/app.js'; s = p.read_text()
if 'const SLUG=' in s: sys.exit('already patched')
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: sys.exit(f'expected {count}x, found {n}: {old[:90]}')
    s = s.replace(old, new)

# --- which studio: ?s=<slug> in the link, else the last one used here, else the default
rep("const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey):null;",
"""const SLUG=(()=>{let q='',last='';try{q=new URLSearchParams(location.search).get('s')||'';last=JSON.parse(localStorage.getItem('gag.studio')||'""')||''}catch(e){}
 const v=String(q||last||CFG.defaultStudio||'grab').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,31)||'grab';
 if(q)try{localStorage.setItem('gag.studio',JSON.stringify(v))}catch(e){}
 return v})();
const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{global:{headers:{'x-studio':SLUG}}}):null;""")

# --- studio name in texts, links
rep("const t=k=>{const v=TX[lang][k]??TX.pl[k]??k;return typeof v==='string'?v.replaceAll('{h}',db.settings.cancelH).replaceAll('{d}',db.settings.dueDay):v};",
    "const t=k=>{const v=TX[lang][k]??TX.pl[k]??k;return typeof v==='string'?v.replaceAll('{h}',db.settings.cancelH).replaceAll('{d}',db.settings.dueDay).replaceAll('GRAB STUDIO',ST.name).replaceAll('{studio}',ST.name):v};")
rep("const tl=k=>t(k).replace('{a}',`<a href=\"${RULES_URL}\" target=\"_blank\" rel=\"noopener\">`)",
    "const tl=k=>t(k).replace('{a}',`<a href=\"${esc(rulesUrl())}\" target=\"_blank\" rel=\"noopener\">`)")
rep("const RULES_URL='https://grabagitstudio.pl/';", """const RULES_URL='https://grabagitstudio.pl/';
const rulesUrl=()=>ST.rules_url||ST.website||(ST.slug==='grab'?RULES_URL:'#');""")

# --- the studio, its look
rep("const lockup=(sub,h)=>`<div class=\"lock\"><span class=\"logo\" style=\"height:${h||40}px\"></span><div class=\"wm\">GRAB STUDIO${sub?`<small>${sub}</small>`:''}</div></div>`;",
r"""const DEF_STUDIO={slug:'grab',name:'GRAB STUDIO',subtitle:'Muzyka i plastyka · Kraków',logo_url:'',brand:'#1e2f23',accent:'#f2ab26',email:'grabagitstudio@gmail.com',phone:'+48 667 932 476',website:'https://grabagitstudio.pl/',rules_url:'https://grabagitstudio.pl/'};
let ST={...DEF_STUDIO,...(LIVE?{slug:SLUG}:(db.studio||{}))};
const HEX=/^#[0-9a-f]{6}$/i;
function applyStudio(){
 const r=document.documentElement.style,b=HEX.test(ST.brand)?ST.brand:'#1e2f23',a=HEX.test(ST.accent)?ST.accent:'#f2ab26';
 r.setProperty('--forest',b);r.setProperty('--forest2',`color-mix(in srgb,${b} 84%,#fff)`);r.setProperty('--brand',`light-dark(${b},#eceee9)`);r.setProperty('--acc',a);
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=b;
}
const grabMark=()=>ST.slug==='grab'&&/^grab/i.test(ST.name||'');   // the built-in GRAB mark only for GRAB itself
const logoEl=(h,cls)=>{const st=h?` style="height:${h}px${ST.logo_url||grabMark()?'':`;font-size:${Math.round(h*.52)}px`}"`:'';
 return ST.logo_url?`<img class="logo img${cls?' '+cls:''}" src="${esc(ST.logo_url)}" alt=""${st}>`:grabMark()?`<span class="logo${cls?' '+cls:''}" aria-hidden="true"${st}></span>`:`<span class="logo ini${cls?' '+cls:''}" aria-hidden="true"${st}>${esc((ST.name||'?').trim().charAt(0).toUpperCase())}</span>`};
const lockup=(sub,h)=>`<div class="lock">${logoEl(h||40)}<div class="wm">${esc(ST.name)}${sub?`<small>${sub}</small>`:''}</div></div>`;
const studioLink=admin=>{const base=location.origin+location.pathname.replace(/[^/]*$/,'');return LIVE?base+(admin?'admin.html':'')+'?s='+ST.slug:location.origin+location.pathname+(admin?'#admin':'')};
const keepUrl=()=>location.pathname+(new URLSearchParams(location.search).get('s')?'?s='+SLUG:'');""")

rep("""if(S.booting){root.innerHTML=`<div class="alog"><div class="lock"><span class="logo" style="height:64px"></span><div class="wm">GRAB STUDIO<small>${t('loading')}</small></div></div></div>`;return}""",
    """applyStudio();
 if(S.booting){root.innerHTML=`<div class="alog">${lockup(t('loading'),64)}</div>`;return}
 if(S.nostudio){renderNoStudio();return}""")
rep("document.title=isAdminRoute()?'GRAB STUDIO · '+t('adm'):'Kalendarz GRAB STUDIO';",
    "document.title=isAdminRoute()?ST.name+' · '+t('adm'):t('calOf').replace('{studio}',ST.name);")
rep("if(isAdminRoute()){me?renderAdmin():renderAdminLogin()}else{me?renderParent():renderAuth()}",
    "if(isAdminRoute()){me?renderAdmin():renderAdminLogin()}else{me?(me.member===false?renderJoin():renderParent()):renderAuth()}")
rep("""<span class="logo mark" aria-hidden="true"></span><div class="wm">GRAB<br>A GIT</div>""",
    """${logoEl(0,'mark')}<div class="wm">${esc(ST.name).replace(' ','<br>')}</div>""")
rep("""return `<section class="panel ob"><div class="obh"><span class="logo"></span>""",
    """return `<section class="panel ob"><div class="obh">${logoEl(0)}""")
rep("${lockup(t('sub'))}", "${lockup(esc(ST.subtitle||''))}")
rep("""<section class="panel"><h2>GRAB STUDIO</h2><p style="margin:0 0 10px">${LOCS().map(L=>esc(L.address)).join('<br>')||'ul. Friedleina 3/1a, 30-009 Kraków'}<br>grabagitstudio@gmail.com · +48 667 932 476</p>""",
    """${myStudios()}<section class="panel"><h2>${esc(ST.name)}</h2><p style="margin:0 0 10px">${LOCS().map(L=>esc(L.address)).join('<br>')}${LOCS().length?'<br>':''}${[ST.email,ST.phone].filter(Boolean).map(esc).join(' · ')}${ST.website?`<br><a href="${esc(ST.website)}" target="_blank" rel="noopener">${esc(ST.website.replace(/^https?:\\/\\//,'').replace(/\\/$/,''))}</a>`:''}</p>""")
rep("const adminUrl=()=>LIVE?location.origin+location.pathname.replace(/[^/]*$/,'')+'admin.html':location.origin+location.pathname+'#admin';",
    "const adminUrl=()=>studioLink(true);")
rep("const txt=`GRAB STUDIO\\n${t('loginUrl')}", "const txt=`${ST.name}\\n${t('loginUrl')}")

# --- urls keep the studio
s = s.replace("history.replaceState(null,'',location.pathname)", "history.replaceState(null,'',keepUrl())")
rep("redirectTo:location.origin+location.pathname}", "redirectTo:location.origin+keepUrl()}")
rep("emailRedirectTo:location.origin+location.pathname}", "emailRedirectTo:location.origin+location.pathname+'?s='+SLUG}")
rep("rodo:'1',photo:v.photo?'1':'0'}", "rodo:'1',photo:v.photo?'1':'0',studio:SLUG,studio_name:ST.name}")
rep("return_url:location.origin+location.pathname}", "return_url:location.origin+location.pathname+'?s='+SLUG}")

# --- who am I in this studio: profile is global, role/balance/consents are per studio
rep("async me(){const {data:{session}}=await sb.auth.getSession();if(!session)return null;return mapUser(await T(sb.from('profiles').select('*').eq('id',session.user.id).single()))},",
"""async me(){const {data:{session}}=await sb.auth.getSession();if(!session)return null;const id=session.user.id;
  const [p,m]=await Promise.all([T(sb.from('profiles').select('*').eq('id',id).single()),T(sb.from('studio_members').select('*').eq('user_id',id).eq('studio_id',ST.id))]);
  const u=mapUser(memberRow(p,m[0]));u.member=!!m[0];return u},
 async studio(){const r=await T(sb.from('studios').select('*').eq('slug',SLUG).maybeSingle());if(!r)return null;ST={...r,subtitle:r.subtitle||'',logo_url:r.logo_url||''};return ST},
 joinStudio:rodo=>R('join_studio',{p_rodo:!!rodo}),
 async saveStudio(x){await T(sb.from('studios').update(x).eq('id',ST.id));await Live.studio()},
 async myStudios(){return T(sb.from('studio_members').select('role,studios(slug,name)').eq('user_id',me.id))},
 isOwner:()=>R('is_platform_admin',{}),
 studios:()=>T(sb.from('studios').select('*').order('created_at')),
 createStudio:x=>R('create_studio',{p_slug:x.slug,p_name:x.name,p_admin_email:x.email,p_password:x.pass||null}),
 async upload(path,file,type){const {error}=await sb.storage.from('rooms').upload(`${SLUG}/${path}`,file,{contentType:type,upsert:true});if(error)throw error;return sb.storage.from('rooms').getPublicUrl(`${SLUG}/${path}`).data.publicUrl},""")
rep("const mapUser=u=>(", """const memberRow=(p,m)=>({...p,role:m?m.role:null,credit:m?m.credit:0,teacher_id:m?m.teacher_id:null,rodo_at:m?m.rodo_at:null,photo_consent:m?m.photo_consent:false});
const mapUser=u=>(""")
rep("adm?sb.from('profiles').select('*'):stf?sb.rpc('staff_people'):sb.from('profiles').select('*').eq('id',me.id),",
    "adm?sb.from('profiles').select('*'):stf?sb.rpc('staff_people'):sb.from('profiles').select('*').eq('id',me.id),adm?sb.from('studio_members').select('*').eq('studio_id',ST.id):none,")
rep("const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr,bu,co,nw,evs,rb,sn,rbz]=r.map(x=>x.data||[]);",
    """const mem=r.splice(11,1)[0];if(mem.error)throw mem.error;
  const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr0,bu,co,nw,evs,rb,sn,rbz]=r.map(x=>x.data||[]);
  const byId=new Map(pr0.map(x=>[x.id,x])),pr=adm?(mem.data||[]).filter(m=>byId.has(m.user_id)).map(m=>memberRow(byId.get(m.user_id),m)):stf?pr0:[memberRow(pr0[0]||{id:me.id},{role:me.role,credit:me.credit,teacher_id:me.teacherId,rodo_at:me.rodo,photo_consent:me.photo})];""")
rep("consent:(rodo,photo)=>T(sb.from('profiles').update(Object.assign({photo_consent:photo},rodo?{rodo_at:new Date().toISOString()}:{})).eq('id',me.id)),",
    "consent:(rodo,photo)=>T(sb.from('studio_members').update(Object.assign({photo_consent:photo},rodo?{rodo_at:new Date().toISOString()}:{})).eq('user_id',me.id).eq('studio_id',ST.id)),")
rep(".eq('id',1)),\n updateMe", ".eq('studio_id',ST.id)),\n updateMe")
rep("const path=`${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;const {error}=await sb.storage.from('rooms').upload(path,b,{contentType:'image/jpeg'});if(error)throw error;S.photos.push(sb.storage.from('rooms').getPublicUrl(path).data.publicUrl)",
    "S.photos.push(await Live.upload(`${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`,b,'image/jpeg'))")

# --- boot: find the studio first, then the person in it
rep("""  me=await Live.me();
  if(me&&isAdminRoute()!==isStaffRole(me.role)){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null}
  if(me){if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;await Live.load()}""",
"""  if(!await Live.studio()){S.nostudio=true;S.booting=false;render();return}
  me=await Live.me();
  if(me&&me.member&&isAdminRoute()!==isStaffRole(me.role)){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null}
  if(me&&!me.member&&isAdminRoute()){S.err=t('notAdmin');await sb.auth.signOut();me=null}
  if(me){if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;if(me.member)await Live.load()}""")
rep(""" me=await Live.me();
 if(isAdminRoute()!==isStaffRole(me.role)){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null;render();return}""",
""" me=await Live.me();
 if(isAdminRoute()?!(me.member&&isStaffRole(me.role)):(me.member&&isStaffRole(me.role))){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null;render();return}
 if(!me.member){render();return}""")
rep("async function liveSignInDone(){me=await Live.me();track('signup');S.view='cal';await Live.load();render()}",
    "async function liveSignInDone(){me=await Live.me();track('signup');S.view='cal';if(me.member)await Live.load();render()}")

# --- new screens and panels
rep("/* ================= BACK OFFICE (#admin) ================= */", r"""function renderNoStudio(){
 root.innerHTML=`<div class="alog"><div class="af">${langBtns()}<h1 style="font-size:22px">${t('noStudioT')}</h1><p class="note">${t('noStudioS')}</p><a class="btn ghost wide" href="${esc(location.pathname)}?s=${esc(CFG.defaultStudio||'grab')}">${t('noStudioGo')}</a></div></div>`;
}
function renderJoin(){
 root.innerHTML=`<div class="alog"><div class="af">${langBtns()}${lockup(esc(ST.subtitle||''),52)}<h1 style="font-size:22px">${t('joinT')}</h1><p class="note">${t('joinS')}</p>
 <form id="fjoin" class="form"><p class="note" style="margin:0">${esc(me.email)}</p><label class="cons"><input type="checkbox" name="rodo"><span>${tl('rodoL')}</span></label><p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('joinBtn')}</button></form>
 <button class="lnk" data-a="logout">${t('logout')}</button></div></div>`;
}
function myStudios(){
 const l=(db.myStudios||[]).filter(x=>x.studios);if(l.length<2)return '';
 return `<section class="panel"><h2>${t('myStudios')}</h2><ul class="al">${l.map(x=>`<li><span>${esc(x.studios.name)}<small>${t('role_'+x.role)}</small></span>${x.studios.slug===ST.slug?`<b>✓</b>`:`<a class="btn ghost" href="${esc(location.pathname)}?s=${esc(x.studios.slug)}">${t('goTo')}</a>`}</li>`).join('')}</ul></section>`;
}
function studioPanel(){
 const c=x=>HEX.test(x)?x:'#000000';
 return `<form id="fstudio" class="sgrid"><section class="panel form"><h2>${t('st_T')}</h2>
 <label>${t('st_name')}<input name="name" type="text" maxlength="60" required value="${esc(ST.name)}"></label>
 <label>${t('st_sub')}<input name="subtitle" type="text" maxlength="80" value="${esc(ST.subtitle||'')}"></label>
 <div class="row2"><label>${t('st_brandC')}<input name="brand" type="color" value="${c(ST.brand)}"></label><label>${t('st_accC')}<input name="accent" type="color" value="${c(ST.accent)}"></label></div>
 <div class="stlogo"><div class="stprev" style="--b:${c(ST.brand)}">${logoEl(48)}<b>${esc(ST.name)}</b></div>
 <label class="btn ghost">${t('st_logo')}<input type="file" accept="image/png,image/svg+xml,image/webp,image/jpeg" data-logo hidden></label>${ST.logo_url?`<button type="button" class="lnk" data-a="logodel">${t('st_logoDel')}</button>`:''}</div>
 <p class="note">${t('st_logoHint')}</p></section>
 <section class="panel form"><h2>${t('st_contact')}</h2>
 <label>${t('st_mail')}<input name="email" type="email" value="${esc(ST.email||'')}"></label>
 <label>${t('phone')}<input name="phone" type="tel" value="${esc(ST.phone||'')}"></label>
 <label>${t('st_web')}<input name="website" type="url" placeholder="https://" value="${esc(ST.website||'')}"></label>
 <label>${t('st_rules')}<input name="rules_url" type="url" placeholder="https://" value="${esc(ST.rules_url||'')}"></label>
 <button class="btn pri" type="submit">${t('save')}</button></section>
 <section class="panel"><h2>${t('st_links')}</h2><p class="note" style="margin-top:0">${t('st_linksHint')}</p>
 <dl class="kv"><dt>${t('st_parentL')}</dt><dd><code>${esc(studioLink(false))}</code></dd><dt>${t('st_adminL')}</dt><dd><code>${esc(studioLink(true))}</code></dd></dl>
 <button type="button" class="btn ghost" data-a="copylinks">${t('st_copy')}</button></section></form>`;
}
function platformPanel(){
 if(!S.owner)return '';
 const l=S.studios||[];
 return `<div class="sgrid" style="margin-top:16px"><section class="panel"><h2>${t('pf_T')}</h2><p class="note" style="margin-top:0">${t('pf_hint')}</p>
 <ul class="al">${l.map(x=>`<li><span>${esc(x.name)}<small>?s=${esc(x.slug)}${x.active?'':' · '+t('pf_off')}</small></span><a class="btn ghost" href="${esc(location.pathname)}?s=${esc(x.slug)}">${t('goTo')}</a></li>`).join('')}</ul></section>
 <form id="fnewstudio" class="panel form"><h2>${t('pf_new')}</h2>
 <label>${t('st_name')}<input name="name" type="text" maxlength="60" required></label>
 <label>${t('pf_slug')}<input name="slug" type="text" pattern="[a-z0-9][a-z0-9\\-]{1,30}" required placeholder="nova-art"><small class="note">${t('pf_slugHint')}</small></label>
 <label>${t('pf_admin')}<input name="email" type="email" required></label>
 <label>${t('pf_pass')}<input name="pass" type="text" minlength="8" autocomplete="off"><small class="note">${t('pf_passHint')}</small></label>
 <p class="err"></p><button class="btn pri" type="submit">${t('pf_create')}</button></form></div>`;
}
async function saveStudio(x){
 x.name=String(x.name||'').trim()||ST.name;
 if(LIVE)return liveDo(()=>Live.saveStudio(x),t('saved'),()=>{});
 ST={...ST,...x};db.studio=ST;save();toast(t('saved'));render();
}
async function uploadLogo(file){
 if(!file)return;if(file.size>1024*1024){toast(t('st_logoBig'));return}
 try{
  let url;
  if(LIVE){toast(t('uploading'));const ext=({'image/svg+xml':'svg','image/webp':'webp','image/jpeg':'jpg'})[file.type]||'png';url=await Live.upload(`logo-${Date.now()}.${ext}`,file,file.type||'image/png')}
  else url=await new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(file)});
  await saveStudio({logo_url:url});
 }catch(e){toast(errText(e))}
}

/* ================= BACK OFFICE (#admin) ================= */""")

# settings page: studio first; platform panel for the owner
rep("return abar(t('a_set'))+`<form id=\"fset\" class=\"sgrid\">", "if(LIVE&&S.owner===undefined){S.owner=false;Live.isOwner().then(async o=>{S.owner=!!o;if(o)S.studios=await Live.studios();if(S.aview==='a_set')render()}).catch(()=>{})}\n return abar(t('a_set'))+studioPanel()+`<form id=\"fset\" class=\"sgrid\" style=\"margin-top:16px\">")
rep("<button type=\"submit\">${t('setRole')}</button><p class=\"note\">${t('teamHint')}</p></form></section></div>`;",
    "<button type=\"submit\">${t('setRole')}</button><p class=\"note\">${t('teamHint')}</p></form></section></div>`+platformPanel();", 0)
s = re.sub(r"(<p class=\"note\">\$\{t\('teamHint'\)\}</p></form></section></div>`)(;\n\})", r"\1+platformPanel()\2", s, count=1)
assert '+platformPanel()' in s

# actions
rep(" logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;",
""" copylinks:async()=>{try{await navigator.clipboard.writeText(`${ST.name}\\n${t('st_parentL')}: ${studioLink(false)}\\n${t('st_adminL')}: ${studioLink(true)}`);toast(t('copied'))}catch(e){toast(t('copyFail'))}},
 logodel:()=>saveStudio({logo_url:''}),
 logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;S.owner=undefined;""")
rep(" if(el.dataset&&el.dataset.photo!==undefined){addPhotos(el.files);el.value='';return}",
    " if(el.dataset&&el.dataset.photo!==undefined){addPhotos(el.files);el.value='';return}\n if(el.dataset&&el.dataset.logo!==undefined){uploadLogo(el.files[0]);el.value='';return}")
rep(" if(f.id==='fset'&&LIVE){", """ if(f.id==='fstudio'){const ok=u=>!u||/^https?:\\/\\//.test(u);if(!ok(v.website)||!ok(v.rules_url)){toast(t('st_badUrl'));return}
  saveStudio({name:v.name,subtitle:(v.subtitle||'').trim(),brand:v.brand,accent:v.accent,email:(v.email||'').trim(),phone:(v.phone||'').trim(),website:(v.website||'').trim(),rules_url:(v.rules_url||'').trim()});return}
 if(f.id==='fjoin'){if(!v.rodo){ferr(t('joinRodo'));return}(async()=>{try{await Live.joinStudio(true);track('studio_joined');me=await Live.me();if(!me.member)throw new Error('studio not found');await Live.load();render()}catch(x){ferr(errText(x))}})();return}
 if(f.id==='fnewstudio'){const slug=(v.slug||'').trim().toLowerCase();
  (async()=>{try{const r=await Live.createStudio({slug,name:v.name.trim(),email,pass:v.pass});S.studios=await Live.studios();
   S.creds=`${v.name.trim()}\\n${t('st_adminL')}: ${location.origin+location.pathname.replace(/[^/]*$/,'')}admin.html?s=${slug}\\n${t('st_parentL')}: ${location.origin+location.pathname.replace(/[^/]*$/,'')}?s=${slug}\\n${t('email')}: ${email}${r.created_account?`\\n${t('passL')}: ${v.pass}`:''}`;
   track('studio_created');render();openSheet(head(t('pf_done'))+`<div class="shb"><pre class="creds" style="white-space:pre-wrap">${esc(S.creds)}</pre><p class="note">${r.created_account?t('pf_doneNew'):t('pf_doneOld')}</p></div><footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('close')}</button><button class="btn pri" data-a="copycreds">${t('copyCreds')}</button></div></footer>`,true)}
  catch(x){ferr(errText(x))}})();return}
 if(f.id==='fset'&&LIVE){""")

# load my studios for the parent profile
rep(" async load(){await Live.load0();await Live.loadV5()},",
    " async load(){await Live.load0();await Live.loadV5();try{db.myStudios=await Live.myStudios()}catch(e){db.myStudios=[]}},")

rep("const ERRS=[", "const ERRS=[['slug taken','pf_exists'],['bad slug','pf_slugHint'],['studio not found','noStudioT'],['platform admins only','notAdmin'],")

# texts
rep("/* ================= backend =================", "/* ================= backend =================")
TX = {
 'pl': dict(joinRodo='Zaznacz zgodę RODO dla tej szkoły — bez niej szkoła nie może prowadzić zajęć.', calOf='Kalendarz {studio}', noStudioT='Nie znaleźliśmy tej szkoły', noStudioS='Link może być niepełny albo szkoła nie korzysta już z aplikacji. Poproś szkołę o aktualny link.', noStudioGo='Przejdź do GRAB STUDIO',
   joinT='Dołącz do {studio}', joinS='Masz już konto w aplikacji. Dołącz do tej szkoły tym samym loginem — uczniowie, zapisy, saldo i płatności są osobne w każdej szkole.', joinBtn='Dołącz',
   myStudios='Moje szkoły', goTo='Otwórz', st_T='Studio i wygląd', st_name='Nazwa', st_sub='Podpis pod nazwą', st_brandC='Kolor marki', st_accC='Kolor akcentu', st_logo='Wgraj logo', st_logoDel='Usuń logo',
   st_logoHint='PNG, SVG lub WebP do 1 MB. Logo stoi na kolorze marki, więc najlepiej jasne na przezroczystym tle. Bez logo pokazujemy pierwszą literę nazwy.', st_logoBig='Plik jest większy niż 1 MB.',
   st_contact='Kontakt', st_mail='E-mail studia (tu trafiają odpowiedzi rodziców)', st_web='Strona www', st_rules='Link do regulaminu', st_badUrl='Linki muszą zaczynać się od https://',
   st_links='Linki do aplikacji', st_linksHint='Rodziny dodasz w zakładce Rodziny albo wyślesz im pierwszy link, żeby zarejestrowały się same. Każdy po zalogowaniu trafia do swojej szkoły. Drugi link jest dla zespołu.', st_parentL='Aplikacja dla rodzin', st_adminL='Panel studia', st_copy='Kopiuj linki',
   pf_T='Platforma: szkoły', pf_hint='Widzisz to, bo zarządzasz platformą. Każda szkoła ma osobne dane, zespół, cennik i wygląd.', pf_off='wyłączona', pf_new='Nowa szkoła', pf_slug='Adres w linku', pf_slugHint='Małe litery, cyfry i myślnik, 2–31 znaków, np. nova-art.',
   pf_admin='E-mail administratora szkoły', pf_pass='Hasło startowe', pf_passHint='Potrzebne tylko, gdy ta osoba nie ma jeszcze konta. Co najmniej 8 znaków.', pf_create='Utwórz szkołę', pf_done='Szkoła utworzona', pf_exists='Ten adres jest już zajęty.',
   pf_doneNew='Konto administratora założone. Przekaż dane bezpiecznie i poproś o zmianę hasła po pierwszym logowaniu.', pf_doneOld='Ta osoba miała już konto: loguje się swoim hasłem i teraz jest administratorem nowej szkoły.'),
 'en': dict(joinRodo='Tick the RODO consent for this studio — the studio cannot run classes without it.', calOf='{studio} calendar', noStudioT='We could not find this studio', noStudioS='The link may be incomplete, or the studio no longer uses the app. Ask the studio for the current link.', noStudioGo='Go to GRAB STUDIO',
   joinT='Join {studio}', joinS='You already have an account in the app. Join this studio with the same login — students, bookings, balance and payments are separate for each studio.', joinBtn='Join',
   myStudios='My studios', goTo='Open', st_T='Studio and look', st_name='Name', st_sub='Line under the name', st_brandC='Brand colour', st_accC='Accent colour', st_logo='Upload logo', st_logoDel='Remove logo',
   st_logoHint='PNG, SVG or WebP up to 1 MB. The logo sits on the brand colour, so a light logo on a transparent background works best. Without a logo we show the first letter of the name.', st_logoBig='The file is larger than 1 MB.',
   st_contact='Contact', st_mail='Studio e-mail (parents\' replies go here)', st_web='Website', st_rules='Link to the rules', st_badUrl='Links must start with https://',
   st_links='Links to the app', st_linksHint='Add families in Families, or send them the first link to sign up themselves. Everyone lands in their own studio after signing in. The second link is for the team.', st_parentL='App for families', st_adminL='Studio panel', st_copy='Copy links',
   pf_T='Platform: studios', pf_hint='You see this because you run the platform. Each studio has its own data, team, prices and look.', pf_off='switched off', pf_new='New studio', pf_slug='Address in the link', pf_slugHint='Lowercase letters, digits and hyphens, 2–31 characters, e.g. nova-art.',
   pf_admin='Studio administrator e-mail', pf_pass='Starting password', pf_passHint='Only needed if this person has no account yet. At least 8 characters.', pf_create='Create studio', pf_done='Studio created', pf_exists='This address is already taken.',
   pf_doneNew='Administrator account created. Share the details safely and ask them to change the password after the first sign-in.', pf_doneOld='This person already had an account: they sign in with their own password and now run the new studio.'),
 'uk': dict(joinRodo='Позначте згоду RODO для цієї школи — без неї школа не може проводити заняття.', calOf='Календар {studio}', noStudioT='Ми не знайшли цю школу', noStudioS='Посилання може бути неповним, або школа більше не користується застосунком. Попросіть у школи актуальне посилання.', noStudioGo='Перейти до GRAB STUDIO',
   joinT='Приєднатися до {studio}', joinS='У вас уже є акаунт у застосунку. Приєднайтеся до цієї школи з тим самим логіном — учні, записи, баланс і оплати окремі в кожній школі.', joinBtn='Приєднатися',
   myStudios='Мої школи', goTo='Відкрити', st_T='Студія та вигляд', st_name='Назва', st_sub='Підпис під назвою', st_brandC='Колір бренду', st_accC='Колір акценту', st_logo='Завантажити логотип', st_logoDel='Видалити логотип',
   st_logoHint='PNG, SVG або WebP до 1 МБ. Логотип стоїть на кольорі бренду, тож найкраще світлий на прозорому тлі. Без логотипа показуємо першу літеру назви.', st_logoBig='Файл більший за 1 МБ.',
   st_contact='Контакти', st_mail='E-mail студії (сюди приходять відповіді батьків)', st_web='Сайт', st_rules='Посилання на правила', st_badUrl='Посилання мають починатися з https://',
   st_links='Посилання на застосунок', st_linksHint='Додайте родини у вкладці «Сім\'ї» або надішліть їм перше посилання, щоб вони зареєструвалися самі. Після входу кожен потрапляє до своєї школи. Друге посилання — для команди.', st_parentL='Застосунок для родин', st_adminL='Панель студії', st_copy='Копіювати посилання',
   pf_T='Платформа: школи', pf_hint='Ви бачите це, бо керуєте платформою. Кожна школа має окремі дані, команду, ціни та вигляд.', pf_off='вимкнена', pf_new='Нова школа', pf_slug='Адреса в посиланні', pf_slugHint='Малі літери, цифри та дефіс, 2–31 символ, напр. nova-art.',
   pf_admin='E-mail адміністратора школи', pf_pass='Стартовий пароль', pf_passHint='Потрібен, лише якщо в цієї людини ще немає акаунта. Щонайменше 8 символів.', pf_create='Створити школу', pf_done='Школу створено', pf_exists='Ця адреса вже зайнята.',
   pf_doneNew='Акаунт адміністратора створено. Передайте дані безпечно й попросіть змінити пароль після першого входу.', pf_doneOld='У цієї людини вже був акаунт: вона входить своїм паролем і тепер керує новою школою.'),
}
import json
tx = ''.join(f"Object.assign(TX.{l},{json.dumps(d, ensure_ascii=False)});\n" for l, d in TX.items())
rep("const tl=k=>", tx + "const tl=k=>")
p.write_text(s)

c = root / 'src/style.css'; css = c.read_text()
css += """
/* v7: studio look — logo as an image or the first letter, settings preview */
.logo.img{background:none;-webkit-mask:none;mask:none;aspect-ratio:auto;width:auto;max-width:180px;object-fit:contain}
.logo.ini{-webkit-mask:none;mask:none;background:var(--acc);color:#1b1404;aspect-ratio:1;border-radius:24%;display:inline-grid;place-items:center;font-weight:800;line-height:1;font-size:20px}
.hero .logo.img.mark{max-width:none;opacity:.22}
.hero .logo.ini.mark{background:none;color:#fff;opacity:.12;font-size:clamp(180px,26vw,420px);border-radius:0;right:-2%;top:-14%}
.alog .lock .logo.ini,.obh .logo.ini{color:#1b1404}
.obh .logo.ini{height:58px;font-size:30px}
.stlogo{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.stprev{display:flex;align-items:center;gap:10px;background:var(--b);color:#fff;border-radius:14px;padding:10px 16px;min-height:68px}
.stprev .logo{color:#fff}
.stlogo label.btn{cursor:pointer}
.kv code{word-break:break-all;font-size:13px}
/* (url inputs share the text input style in style.css) */
"""
c.write_text(css)
print('patched')
