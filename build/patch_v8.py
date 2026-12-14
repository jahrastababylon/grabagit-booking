"""v8 frontend: the account decides the studio; the studio adds its families and their students."""
import pathlib, sys, json
root = pathlib.Path(__file__).resolve().parent.parent
p = root / 'src/app.js'; s = p.read_text()
if 'function pickStudio' in s: sys.exit('already patched')
def rep(old, new, count=1):
    global s
    n = s.count(old)
    if n != count: sys.exit(f'expected {count}x, found {n}: {old[:100]}')
    s = s.replace(old, new)

# --- after sign-in: go to the studio of this account
rep(" async myStudios(){return T(sb.from('studio_members').select('role,studios(slug,name)').eq('user_id',me.id))},",
    """ async myStudios(){return T(sb.from('studio_members').select('role,studios(slug,name)').eq('user_id',me.id))},
 addFamily:x=>R('admin_add_family',{p_email:x.email,p_name:x.name,p_phone:x.phone||null,p_password:x.pass||null}),
 newPass:pass=>sb.auth.updateUser({password:pass}).then(({error})=>{if(error)throw error}),""")
rep("function renderNoStudio(){", r"""// the account decides the studio: a family or a team member who signs in somewhere else is taken to their own studio
async function pickStudio(){
 let l=[];try{l=(await Live.myStudios()).filter(x=>x.studios)}catch(e){return false}
 const fit=l.filter(x=>isAdminRoute()?isStaffRole(x.role):!isStaffRole(x.role));
 if(fit.length===1){store.set('gag.studio',fit[0].studios.slug);location.replace(location.pathname+'?s='+encodeURIComponent(fit[0].studios.slug));return true}
 if(fit.length>1){S.choose=fit;S.booting=false;render();return true}
 return false;
}
function renderChoose(){
 root.innerHTML=`<div class="alog"><div class="af">${langBtns()}<h1 style="font-size:22px">${t('chooseT')}</h1><p class="note">${t('chooseS')}</p>
 <ul class="al">${S.choose.map(x=>`<li><span>${esc(x.studios.name)}<small>${t('role_'+x.role)}</small></span><a class="btn pri" href="${esc(location.pathname)}?s=${esc(x.studios.slug)}">${t('goTo')}</a></li>`).join('')}</ul>
 <button class="lnk" data-a="logout">${t('logout')}</button></div></div>`;
}
function renderNoStudio(){""")
rep(" if(S.nostudio){renderNoStudio();return}", " if(S.nostudio){renderNoStudio();return}\n if(S.choose){renderChoose();return}")
# boot
rep("""  if(!await Live.studio()){S.nostudio=true;S.booting=false;render();return}
  me=await Live.me();""",
"""  if(!await Live.studio()){
   // a remembered studio that is gone: fall back to the default one; a typed link that is wrong: say so
   if(!new URLSearchParams(location.search).get('s')&&SLUG!==(CFG.defaultStudio||'grab')){store.set('gag.studio',null);location.replace(location.pathname);return}
   S.nostudio=true;S.booting=false;render();return}
  me=await Live.me();
  if(me&&!me.member&&await pickStudio())return;""")
rep(""" me=await Live.me();
 if(isAdminRoute()?!(me.member&&isStaffRole(me.role)):(me.member&&isStaffRole(me.role))){""",
""" me=await Live.me();
 if(!me.member&&await pickStudio())return;
 if(isAdminRoute()?!(me.member&&isStaffRole(me.role)):(me.member&&isStaffRole(me.role))){""")
rep(" logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;S.owner=undefined;", " logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;S.owner=undefined;S.choose=null;")

# --- the studio adds a family (and its students)
rep("function aFam(){return abar(t('a_fam'),`<input class=\"search\" id=\"q\" type=\"search\" placeholder=\"${t('search')}\" value=\"${esc(S.q)}\" data-q>`)",
    "function aFam(){return abar(t('a_fam'),`<input class=\"search\" id=\"q\" type=\"search\" placeholder=\"${t('search')}\" value=\"${esc(S.q)}\" data-q>${isTeacher()?'':`<button class=\"btn pri\" data-a=\"addfam\">${ic('plus')} ${t('famAdd')}</button>`}`)")
rep("<button class=\"btn ghost\" data-a=\"bookfam:${pid}\">${ic('plus')} ${t('bookFor')}</button></div></footer>`,true);",
    "<button class=\"btn ghost\" data-a=\"kidfor:${pid}\">${ic('plus')} ${t('addKid')}</button><button class=\"btn ghost\" data-a=\"bookfam:${pid}\">${ic('plus')} ${t('bookFor')}</button></div></footer>`,true);")
rep("function openKid(id){\n const k=id==='new'?{id:'new',name:'',year:'',instrument:'piano',color:myKids().length%KC.length}:kid(id);",
    "function openKid(id,forParent){\n const k=id==='new'?{id:'new',name:'',year:'',instrument:activeSubj()[0]?.id||'piano',color:(forParent?db.kids.filter(x=>x.parentId===forParent).length:myKids().length)%KC.length}:kid(id);")
rep("<form id=\"fkid\" class=\"form\" data-id=\"${esc(k.id)}\">", "<form id=\"fkid\" class=\"form\" data-id=\"${esc(k.id)}\" data-parent=\"${esc(forParent||'')}\">")
rep("${id==='new'?'':`<button type=\"button\" class=\"btn ghost red\" data-a=\"kiddel:${esc(k.id)}\">${t('kidDel')}</button>`}",
    "${id==='new'||forParent?'':`<button type=\"button\" class=\"btn ghost red\" data-a=\"kiddel:${esc(k.id)}\">${t('kidDel')}</button>`}")
rep("saveKid:(id,k)=>{const row={name:k.name,birth_year:k.year||null,instrument:k.instrument,color:k.color};return id==='new'?T(sb.from('kids').insert({...row,parent_id:me.id}))",
    "saveKid:(id,k,pid)=>{const row={name:k.name,birth_year:k.year||null,instrument:k.instrument,color:k.color};return id==='new'?T(sb.from('kids').insert({...row,parent_id:pid||me.id}))")
rep("  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data),t('saved'));return}\n  if(f.dataset.id==='new')db.kids.push({id:uid(),parentId:me.id,...data});",
    "  const pid=f.dataset.parent||'';\n  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data,pid),t('saved'),pid?()=>{closeSheet();openFam(pid)}:undefined);return}\n  if(f.dataset.id==='new')db.kids.push({id:uid(),parentId:pid||me.id,...data});")
rep("Object.assign(kid(f.dataset.id),data);\n  save();closeSheet();toast(t('saved'));render();\n", "Object.assign(kid(f.dataset.id),data);\n  save();closeSheet();toast(t('saved'));render();if(pid)openFam(pid);\n")
rep("function showCreds(email,pass){", r"""function openAddFam(){
 openSheet(head(t('famAdd'))+`<form id="faddfam"><div class="shb form"><p class="note" style="margin-top:0">${t('famAddHint')}</p>
 <label>${t('name')}<input name="name" type="text" required autocomplete="off"></label>
 <label>${t('email')}<input name="email" type="email" required autocomplete="off"></label>
 <label>${t('phone')}<input name="phone" type="tel" autocomplete="off"></label>
 <label>${t('passL')}<span class="pw"><input name="pass" type="text" minlength="8" value="${genPass()}" required autocomplete="off" spellcheck="false"><button type="button" class="btn ghost" data-a="genpass">${t('genPass')}</button></span></label>
 <p class="err"></p></div><footer class="shf"><button class="btn pri wide" type="submit">${t('famAdd')}</button></footer></form>`,true);
}
function famCreds(pid,name,email,pass,created){
 const link=studioLink(false);
 S.creds=`${ST.name}\n${t('famLink')}: ${link}\n${t('email')}: ${email}${created?`\n${t('passL')}: ${pass}`:''}`;
 openSheet(head(t('famAdded'))+`<div class="shb"><p><b>${esc(name)}</b></p><div class="creds"><dl class="kv"><dt>${t('famLink')}</dt><dd>${esc(link)}</dd><dt>${t('email')}</dt><dd><b>${esc(email)}</b></dd>${created?`<dt>${t('passL')}</dt><dd><code>${esc(pass)}</code></dd>`:''}</dl></div>
 <p class="note">${created?t('famCredsHint'):t('famExisted')}</p></div>
 <footer class="shf"><div class="row"><button class="btn ghost" data-a="copycreds">${t('copyCreds')}</button><button class="btn pri" data-a="kidfor:${esc(pid)}">${ic('plus')} ${t('addKid')}</button></div></footer>`,true);
}
async function addFamily(v,ferr){
 const name=(v.name||'').trim(),email=(v.email||'').trim().toLowerCase(),phone=(v.phone||'').trim(),pass=v.pass||'';
 if(!name||!email){ferr(t('errFill'));return}
 track('family_added');
 if(LIVE){try{const r=await Live.addFamily({name,email,phone,pass});await Live.load();render();famCreds(r.user,name,email,pass,r.created)}catch(e){ferr(errText(e))}return}
 let u=db.users.find(x=>x.email===email),created=false;
 if(!u){u={id:uid(),role:'parent',name,phone,email,pass:hash(pass),credit:0,created:todayK()};db.users.push(u);created=true}
 save();render();famCreds(u.id,u.name,email,pass,created);
}
function showCreds(email,pass){""")
rep(" logodel:()=>saveStudio({logo_url:''}),", """ logodel:()=>saveStudio({logo_url:''}),
 addfam:()=>openAddFam(),
 kidfor:pid=>openKid('new',pid),""")
rep(" if(f.id==='fjoin'){", " if(f.id==='faddfam'){addFamily(v,ferr);return}\n if(f.id==='fpass'){if((v.pass||'').length<8){ferr(t('e_pass'));return}if(!LIVE){toast(t('passChanged'));f.reset();return}Live.newPass(v.pass).then(()=>{toast(t('passChanged'));f.reset()}).catch(x=>ferr(errText(x)));return}\n if(f.id==='fjoin'){")

# --- profile: change the starting password
rep(" <section class=\"panel\"><h2>${t('consT')}</h2>${consForm()}</section>",
    " <section class=\"panel\"><h2>${t('consT')}</h2>${consForm()}</section>\n <section class=\"panel\"><h2>${t('passT')}</h2><form id=\"fpass\" class=\"form\"><label>${t('newPass')}<input name=\"pass\" type=\"password\" minlength=\"8\" autocomplete=\"new-password\" required></label><p class=\"err\"></p><button class=\"btn ghost\" type=\"submit\">${t('setPass')}</button></form></section>")

rep("const ERRS=[", "const ERRS=[['bad e-mail','errMail'],['name required','errFill'],")
TX = {
 'pl': dict(chooseT='Wybierz szkołę', chooseS='To konto należy do kilku szkół.', famAdd='Dodaj rodzinę', famAddHint='Założymy rodzicowi konto z tym hasłem startowym. Potem dodasz uczniów, a rodzic po zalogowaniu od razu zobaczy Waszą szkołę. Hasło zmieni w Profilu.',
   famAdded='Rodzina dodana', famLink='Logowanie', famCredsHint='Przekaż te dane rodzicowi (SMS, wiadomość, osobiście). Hasło widać tylko teraz. Zgodę RODO rodzic potwierdzi przy pierwszym logowaniu albo zaznaczysz ją z papieru.',
   famExisted='Ta osoba miała już konto: loguje się swoim dotychczasowym hasłem i teraz widzi też Waszą szkołę.', passT='Hasło', errMail='Sprawdź adres e-mail.'),
 'en': dict(chooseT='Choose a studio', chooseS='This account belongs to several studios.', famAdd='Add family', famAddHint='We create the parent\'s account with this starting password. Then add the students; after signing in the parent sees your studio straight away. They can change the password in Profile.',
   famAdded='Family added', famLink='Sign in at', famCredsHint='Pass these details to the parent (text, message, in person). The password is shown only now. The parent confirms the RODO consent at first sign-in, or you tick it from the paper form.',
   famExisted='This person already had an account: they sign in with their existing password and now see your studio too.', passT='Password', errMail='Check the e-mail address.'),
 'uk': dict(chooseT='Оберіть школу', chooseS='Цей акаунт належить до кількох шкіл.', famAdd='Додати родину', famAddHint='Ми створимо акаунт батьків із цим стартовим паролем. Потім додайте учнів — після входу батьки одразу побачать вашу школу. Пароль можна змінити в Профілі.',
   famAdded='Родину додано', famLink='Вхід', famCredsHint='Передайте ці дані батькам (SMS, повідомлення, особисто). Пароль видно лише зараз. Згоду RODO батьки підтвердять під час першого входу, або ви позначите її з паперу.',
   famExisted='У цієї людини вже був акаунт: вона входить своїм паролем і тепер бачить і вашу школу.', passT='Пароль', errMail='Перевірте адресу e-mail.'),
}
tx = ''.join(f"Object.assign(TX.{l},{json.dumps(d, ensure_ascii=False)});\n" for l, d in TX.items())
rep("const tl=k=>", tx + "const tl=k=>")
p.write_text(s); print('patched')
