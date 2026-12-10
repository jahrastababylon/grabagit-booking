"""v4 app patch: trial lesson, teacher cabinet + logins, rehearsal room, consents, due-date emphasis."""
import re, pathlib
P = pathlib.Path('/home/claude/grabagit-booking/src/app.js')
s = P.read_text()

def rep(old, new, n=1):
    global s
    c = s.count(old)
    assert c == n, f'{c}x: {old[:90]!r}'
    s = s.replace(old, new)

# ---------------------------------------------------------------- texts
TXT = r"""
Object.assign(TX.pl,{
 trialOn:'Pierwsza lekcja próbna — gratis',trialD:'Pierwsza lekcja nowego ucznia jest bezpłatna. Odwołana min. {h} h wcześniej — wraca do wykorzystania.',trialIncl:'w tym lekcja próbna gratis',st_trial:'Próbna · gratis',f4:'Pierwsza lekcja gratis',ob_trial:'Umów lekcję próbną',
 e_trial:'Lekcja próbna przysługuje tylko nowemu uczniowi',e_trialOff:'Lekcje próbne są wyłączone',e_open:'Poza godzinami otwarcia sali',
 room:'Sala prób',roomD:'Sala do prób dla zespołów i do ćwiczeń solo. Rezerwacja na pełne godziny, odwołanie do {h} h przed.',roomBook:'Zarezerwuj salę',hoursL:'Ile godzin',perH:'zł/h',band:'Zespół / nazwa (opcjonalnie)',promo:'Kod promocyjny',promoOk:'Kod przyjęty',promoHint:'Ćwiczysz sam? Kod „{c}” obniża cenę do {p} zł/h.',roomMine:'Twoje rezerwacje sali',roomBooked:'Sala zarezerwowana',roomFree:'Wolne godziny',roomCancel:'Odwołanie min. {h} h przed — opłacona kwota wraca na saldo. Później rezerwacja pozostaje płatna.',noRoom:'Brak rezerwacji sali',a_room:'Sala prób',roomWeek:'Godzin w tym tygodniu',roomRev:'Sala · przychód w miesiącu',upcomingR:'Najbliższe rezerwacje',pastR:'Ostatnie 2 tygodnie',solo:'solo',
 s_room:'Sala prób i lekcja próbna',s_roomPrice:'Cena za godzinę (zł)',s_roomPromo:'Cena z kodem (zł/h)',s_roomCode:'Kod promocyjny',s_open:'Otwarcie (godz.)',s_close:'Zamknięcie (godz.)',s_trial:'Pierwsza lekcja nowego ucznia gratis',
 role_teacher:'Nauczyciel',tCab:'Panel nauczyciela',t_today:'Moje zajęcia',t_students:'Moi uczniowie',attended:'Obecność',wasHere:'Był(a)',wasNot:'Nieobecny(a)',noteL:'Notatka i zadanie domowe',noteHint:'Rodzina zobaczy notatkę w szczegółach zajęć.',noteFromT:'Od nauczyciela',groupNote:'Notatka dla grupy',toFill:'Do uzupełnienia',toFillD:'Zajęcia z ostatnich dni bez zaznaczonej obecności',k_students:'Uczniów',
 teachLogin:'Konto do logowania',giveLogin:'Utwórz login',newPassBtn:'Nowe hasło',credsT:'Dane do logowania',credsHint:'Przekaż je nauczycielowi osobiście. Hasło widać tylko teraz — później można nadać nowe.',hasLogin:'Login',noLogin:'Bez konta — nauczyciel nie widzi jeszcze swojego panelu.',passL:'Hasło',copyCreds:'Kopiuj dane',admDemoTeacher:'Demo: nauczyciel',genPass:'Wygeneruj',loginUrl:'Adres panelu',
 rodoL:'Akceptuję {a}regulamin studia{/a} i przetwarzanie danych moich i ucznia w celu prowadzenia zajęć (RODO). *',photoL:'Zgadzam się na publikację zdjęć i nagrań z zajęć i koncertów w mediach studia (opcjonalnie).',needRodo:'Zaznacz zgodę RODO — bez niej nie możemy założyć konta.',consT:'Zgody',consAsk:'Potwierdź zgody',consAskD:'Regulamin studia wymaga zgody na przetwarzanie danych. Zgoda na zdjęcia jest dobrowolna i możesz ją zmienić w profilu.',rodoAt:'RODO zaakceptowane',photoYes:'Zdjęcia: tak',photoNo:'Zdjęcia: nie',
 dueBy:'Termin płatności',dueDate:'do {x}',dueWas:'minął {x}',dueHint:'Zajęcia z bieżącego miesiąca i zaległe.'
});
Object.assign(TX.en,{
 trialOn:'First lesson is a free trial',trialD:'A new student\'s first lesson is free. Cancel at least {h} h ahead and you keep it.',trialIncl:'incl. free trial lesson',st_trial:'Trial · free',f4:'First lesson free',ob_trial:'Book a free trial',
 e_trial:'The trial lesson is for new students only',e_trialOff:'Trial lessons are switched off',e_open:'Outside the room\'s opening hours',
 room:'Rehearsal room',roomD:'A room for band rehearsals and solo practice. Booked by the full hour, cancel up to {h} h before.',roomBook:'Book the room',hoursL:'How many hours',perH:'zł/h',band:'Band / name (optional)',promo:'Promo code',promoOk:'Code accepted',promoHint:'Practising alone? Code “{c}” brings it down to {p} zł/h.',roomMine:'Your room bookings',roomBooked:'Room booked',roomFree:'Free times',roomCancel:'Cancel at least {h} h before and any payment goes to your balance. Later, the booking stays payable.',noRoom:'No room bookings',a_room:'Rehearsal room',roomWeek:'Hours this week',roomRev:'Room · revenue this month',upcomingR:'Upcoming bookings',pastR:'Last 2 weeks',solo:'solo',
 s_room:'Rehearsal room & trial lesson',s_roomPrice:'Price per hour (zł)',s_roomPromo:'Price with code (zł/h)',s_roomCode:'Promo code',s_open:'Opens (hour)',s_close:'Closes (hour)',s_trial:'First lesson of a new student is free',
 role_teacher:'Teacher',tCab:'Teacher panel',t_today:'My classes',t_students:'My students',attended:'Attendance',wasHere:'Attended',wasNot:'Absent',noteL:'Note & homework',noteHint:'The family sees this note in the class details.',noteFromT:'From the teacher',groupNote:'Note for the group',toFill:'To fill in',toFillD:'Recent classes without attendance',k_students:'Students',
 teachLogin:'Login',giveLogin:'Create login',newPassBtn:'New password',credsT:'Login details',credsHint:'Hand them to the teacher in person. The password is shown only now — you can set a new one later.',hasLogin:'Login',noLogin:'No login yet — the teacher can\'t see their panel.',passL:'Password',copyCreds:'Copy details',admDemoTeacher:'Demo: teacher',genPass:'Generate',loginUrl:'Panel address',
 rodoL:'I accept the {a}studio rules{/a} and the processing of my and the student\'s data to run the classes (GDPR). *',photoL:'I agree to photos and videos from classes and concerts being published in the studio\'s media (optional).',needRodo:'Please tick the GDPR consent — we can\'t create the account without it.',consT:'Consents',consAsk:'Confirm consents',consAskD:'The studio rules require consent to data processing. Photo consent is optional and you can change it in your profile.',rodoAt:'GDPR accepted',photoYes:'Photos: yes',photoNo:'Photos: no',
 dueBy:'Payment due',dueDate:'by {x}',dueWas:'was {x}',dueHint:'This month\'s classes and anything overdue.'
});
Object.assign(TX.uk,{
 trialOn:'Перший урок — пробний, безкоштовно',trialD:'Перший урок нового учня безкоштовний. Скасуєте щонайменше за {h} год — він залишиться за вами.',trialIncl:'з них пробний безкоштовно',st_trial:'Пробний · безкоштовно',f4:'Перший урок безкоштовно',ob_trial:'Записатися на пробний',
 e_trial:'Пробний урок лише для нового учня',e_trialOff:'Пробні уроки вимкнено',e_open:'Поза годинами роботи кімнати',
 room:'Репетиційна кімната',roomD:'Кімната для репетицій гуртів і самостійних занять. Бронювання на повні години, скасування до {h} год.',roomBook:'Забронювати кімнату',hoursL:'Скільки годин',perH:'зл/год',band:'Гурт / назва (необов\'язково)',promo:'Промокод',promoOk:'Код прийнято',promoHint:'Займаєтесь самі? Код «{c}» знижує ціну до {p} зл/год.',roomMine:'Ваші бронювання кімнати',roomBooked:'Кімнату заброньовано',roomFree:'Вільний час',roomCancel:'Скасування щонайменше за {h} год — оплата повертається на баланс. Пізніше бронювання залишається платним.',noRoom:'Немає бронювань кімнати',a_room:'Репетиційна',roomWeek:'Годин цього тижня',roomRev:'Кімната · дохід за місяць',upcomingR:'Найближчі бронювання',pastR:'Останні 2 тижні',solo:'solo',
 s_room:'Репетиційна кімната і пробний урок',s_roomPrice:'Ціна за годину (зл)',s_roomPromo:'Ціна з кодом (зл/год)',s_roomCode:'Промокод',s_open:'Відкриття (год)',s_close:'Закриття (год)',s_trial:'Перший урок нового учня безкоштовно',
 role_teacher:'Викладач',tCab:'Кабінет викладача',t_today:'Мої заняття',t_students:'Мої учні',attended:'Присутність',wasHere:'Був(ла)',wasNot:'Не було',noteL:'Нотатка і домашнє завдання',noteHint:'Родина побачить нотатку в деталях заняття.',noteFromT:'Від викладача',groupNote:'Нотатка для групи',toFill:'Заповнити',toFillD:'Заняття останніх днів без позначеної присутності',k_students:'Учнів',
 teachLogin:'Логін',giveLogin:'Створити логін',newPassBtn:'Новий пароль',credsT:'Дані для входу',credsHint:'Передайте їх викладачу особисто. Пароль видно лише зараз — пізніше можна задати новий.',hasLogin:'Логін',noLogin:'Немає акаунта — викладач ще не бачить свого кабінету.',passL:'Пароль',copyCreds:'Копіювати',admDemoTeacher:'Демо: викладач',genPass:'Згенерувати',loginUrl:'Адреса панелі',
 rodoL:'Приймаю {a}правила студії{/a} та обробку моїх даних і даних учня для проведення занять (RODO). *',photoL:'Погоджуюсь на публікацію фото й відео із занять і концертів у медіа студії (необов\'язково).',needRodo:'Позначте згоду RODO — без неї ми не можемо створити акаунт.',consT:'Згоди',consAsk:'Підтвердіть згоди',consAskD:'Правила студії вимагають згоди на обробку даних. Згода на фото добровільна, її можна змінити в профілі.',rodoAt:'RODO прийнято',photoYes:'Фото: так',photoNo:'Фото: ні',
 dueBy:'Термін оплати',dueDate:'до {x}',dueWas:'минув {x}',dueHint:'Заняття поточного місяця та борги.'
});
const RULES_URL='https://grabagitstudio.pl/';
const tl=k=>t(k).replace('{a}',`<a href="${RULES_URL}" target="_blank" rel="noopener">`).replace('{/a}','</a>');
"""
rep("const KEY='gag.db.v4';", TXT + "const KEY='gag.db.v5';")

# ---------------------------------------------------------------- data model
rep("const DEF={price:{30:70,45:100,60:130},rent:50,cancelH:24,dueDay:10};",
    "const DEF={price:{30:70,45:100,60:130},rent:50,cancelH:24,dueDay:10,trial:true,room:{price:50,promo:30,code:'solo',open:9,close:22}};\nconst ROOMC='#56607a';")
rep("""  {id:'s2',role:'staff',name:'Ola (obsługa)',email:'obsluga@grabagit.pl',phone:'+48 555 090 100',pass:hash('demo'),created:ago(30)}];""",
    """  {id:'s2',role:'staff',name:'Ola (obsługa)',email:'obsluga@grabagit.pl',phone:'+48 555 090 100',pass:hash('demo'),created:ago(30)},
  {id:'t1',role:'teacher',teacherId:'ed',name:'Ed Romanov',email:'ed@grabagit.pl',phone:'',pass:hash('demo'),created:ago(20),rodo:ago(20)}];
 users[0].rodo=ago(90);users[0].photo=true;users[1].rodo=ago(6);users[1].photo=false;""")
rep(""" for(const pid of ['u1','u2']){""",
    """ {const ol=lessons.filter(l=>l.kidId==='k4').sort(cmp)[0];if(ol)Object.assign(ol,{trial:true,price:0,paid:true})}
 {const kb=lessons.filter(l=>l.kidId==='k2'&&l.date<tk).sort(cmp);kb.forEach(l=>l.attended=true);const lst=kb[kb.length-1];if(lst)lst.note='Groove ósemkowy 80 BPM + przejścia na tom. Ćwiczyć z metronomem 10 min dziennie.'}
 for(const pid of ['u1','u2']){""")
rep(""" return {teachers,users,kids,lessons,payments,groups,enr,ovr:{},abs,paid,news,events,settings:JSON.parse(JSON.stringify(DEF))};""",
    """ const nxt=dw=>{let d=addD(now,3);while(d.getDay()!==dw)d=addD(d,1);return ymd(d)};
 const rooms=[{id:uid(),parentId:'u2',date:nxt(6),start:'14:00',hours:2,price:100,promo:false,band:'Olek & Friends',status:'booked',paid:false},
  {id:uid(),parentId:'u1',date:nxt(3),start:'19:00',hours:1,price:30,promo:true,band:'',status:'booked',paid:false}];
 return {teachers,users,kids,lessons,payments,groups,enr,ovr:{},abs,paid,news,events,rooms,snotes:{},settings:JSON.parse(JSON.stringify(DEF))};""")
rep("db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},news:[],events:[],settings",
    "db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},news:[],events:[],rooms:[],roomBusy:[],snotes:{},settings")
rep("for(const k of ['groups','enr','news','events']) db[k]??=[];\nfor(const k of ['ovr','abs','paid']) db[k]??={};",
    "for(const k of ['groups','enr','news','events','rooms','roomBusy']) db[k]??=[];\nfor(const k of ['ovr','abs','paid','snotes']) db[k]??={};")
rep("db.settings??=JSON.parse(JSON.stringify(DEF));",
    "db.settings??=JSON.parse(JSON.stringify(DEF));db.settings.room??={...DEF.room};db.settings.trial??=true;")
rep("const mapUser=u=>({id:u.id,role:u.role,name:u.name,phone:u.phone,email:u.email,credit:u.credit,lang:u.lang,created:String(u.created_at||'').slice(0,10)});",
    "const mapUser=u=>({id:u.id,role:u.role,name:u.name,phone:u.phone,email:u.email,credit:u.credit,lang:u.lang,created:String(u.created_at||'').slice(0,10),teacherId:u.teacher_id||null,consKnown:'rodo_at' in u,rodo:u.rodo_at?String(u.rodo_at).slice(0,10):null,photo:!!u.photo_consent});\n"
    "const mapSet=st=>({price:st.price,rent:st.rent,cancelH:st.cancel_h,dueDay:st.due_day,stub:st.stub_payments,trial:st.trial_enabled!==false,room:{price:st.room_price??DEF.room.price,promo:st.room_promo_price??DEF.room.promo,code:st.room_promo_code??DEF.room.code,open:st.room_open??DEF.room.open,close:st.room_close??DEF.room.close}});\n"
    "const mapLes=(l,stf)=>({id:l.id,kidId:l.kid_id,teacherId:l.teacher_id,instrument:l.instrument,date:l.date,start:hm(l.start),dur:l.dur,price:l.price||0,status:l.status,paid:stf?true:l.paid,trial:!!l.trial,attended:l.attended??null,note:l.note||''});\n"
    "const mapRoom=x=>({id:x.id,parentId:x.user_id,date:x.date,start:hm(x.start),hours:x.hours,price:x.price,promo:x.promo,band:x.band||'',status:x.status,paid:x.paid});")

# Live.load: teacher branch + optional rooms / notes
rep("""  const role=me&&me.role,adm=role==='admin',stf=role==='staff',studio=adm||stf,t0=ymd(addD(new Date(),-7)),t1=ymd(addD(new Date(),80)),none=Promise.resolve({data:[]});""",
    """  const role=me&&me.role,adm=role==='admin',stf=role==='staff',studio=adm||stf,t0=ymd(addD(new Date(),-7)),t1=ymd(addD(new Date(),80)),none=Promise.resolve({data:[]});
  if(role==='teacher')return Live.loadTeacher();""")
rep("""   adm?sb.from('app_events').select('*').gte('created_at',new Date(Date.now()-30*864e5).toISOString()).order('created_at',{ascending:false}).limit(3000):none]);
  // news (13) and events (14) are optional: a missing table must not block the app""",
    """   adm?sb.from('app_events').select('*').gte('created_at',new Date(Date.now()-30*864e5).toISOString()).order('created_at',{ascending:false}).limit(3000):none,
   sb.from('room_bookings').select('*').gte('date',ymd(addD(new Date(),-120))),sb.from('session_notes').select('*'),studio?none:sb.rpc('room_busy',{p_from:todayK(),p_to:ymd(addD(new Date(),40))})]);
  // news, events, room bookings, notes (13+) are optional: a missing table must not block the app""")
rep("""  const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr,bu,co,nw,evs]=r.map(x=>x.data||[]);
  db={settings:{price:st.price,rent:st.rent,cancelH:st.cancel_h,dueDay:st.due_day,stub:st.stub_payments},""",
    """  const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr,bu,co,nw,evs,rb,sn,rbz]=r.map(x=>x.data||[]);
  db={settings:mapSet(st),rooms:rb.map(mapRoom),snotes:Object.fromEntries(sn.map(n=>[n.session_id,n.note])),roomBusy:rbz.map(x=>({id:x.id,date:x.date,start:hm(x.start),hours:x.hours,status:'booked'})),""")
rep("""   lessons:le.map(l=>({id:l.id,kidId:l.kid_id,teacherId:l.teacher_id,instrument:l.instrument,date:l.date,start:hm(l.start),dur:l.dur,price:l.price||0,status:l.status,paid:stf?true:l.paid})),""",
    """   lessons:le.map(l=>mapLes(l,stf)),""")
rep("""  me=db.users.find(u=>u.id===me.id)||me;
 },""",
    """  me=db.users.find(u=>u.id===me.id)||me;
 },
 async loadTeacher(){
  const r=await Promise.all([sb.from('settings').select('*').single(),sb.from('teachers').select('*').order('sort'),sb.from('groups').select('*').order('name'),sb.from('session_overrides').select('*'),
   sb.rpc('teacher_data',{p_from:ymd(addD(new Date(),-150)),p_to:ymd(addD(new Date(),200))}),
   sb.from('news').select('*').eq('published',true).order('pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60)]);
  if(r[5].error){r[5].data=[];r[5].error=null}
  const bad=r.find(x=>x.error);if(bad)throw bad.error;
  const [st,te,gr,ov,d,nw]=r.map(x=>x.data||[]);
  db={settings:mapSet(st),teacherId:d.teacher_id,
   teachers:te.filter(x=>x.active).map(x=>({id:x.id,name:x.name,instr:x.instr||[],color:x.color,hours:x.hours||{},bio:x.bio||''})),
   groups:gr.map(g=>({id:g.id,name:g.name,instrument:g.instrument,teacherId:g.teacher_id,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days||[],active:g.active})),
   kids:(d.kids||[]).map(k=>({id:k.id,parentId:k.parent_id,name:k.name,year:k.birth_year||'',instrument:k.instrument,color:k.color})),
   enr:(d.enrollments||[]).map(e=>({id:e.id,groupId:e.group_id,kidId:e.kid_id,from:e.from_month,since:e.since,to:e.to_month})),
   lessons:(d.lessons||[]).map(l=>mapLes(l,true)),
   ovr:Object.fromEntries(ov.map(o=>[o.session_id,Object.assign({},o.date?{date:o.date}:{},o.start?{start:hm(o.start)}:{},o.cancelled?{cancelled:true}:{})])),
   abs:Object.fromEntries((d.absences||[]).map(a=>[a.session_id+':'+a.kid_id,true])),
   snotes:Object.fromEntries((d.notes||[]).map(n=>[n.session_id,n.note])),
   users:(d.parents||[]).map(p=>({id:p.id,role:'parent',name:p.name,phone:p.phone,email:p.email,photo:!!p.photo_consent,consKnown:true})).concat([me]),
   payments:[],paid:{},busy:[],counts:{},events:[],rooms:[],roomBusy:[],
   news:nw.map(n=>({id:n.id,title:n.title,body:n.body,pinned:n.pinned,published:n.published,created:n.created_at}))};
 },""")
rep(" book:(kid,tch,ins,dur,start,dates)=>R('book_lessons',{p_kid:kid,p_teacher:tch,p_instrument:ins,p_dur:dur,p_start:start,p_dates:dates}),",
    """ book:(kid,tch,ins,dur,start,dates,trial)=>R('book_lessons',{p_kid:kid,p_teacher:tch,p_instrument:ins,p_dur:dur,p_start:start,p_dates:dates,...(trial?{p_trial:true}:{})}),
 note:(id,att,note)=>R('set_lesson_note',{p_id:id,p_attended:att,p_note:note}),
 snote:(sid,note)=>R('set_session_note',{p_session:sid,p_note:note}),
 bookRoom:x=>R('book_room',{p_date:x.date,p_start:x.start,p_hours:x.hours,p_promo:x.promo||'',p_band:x.band||''}),
 cancelRoom:id=>R('cancel_room',{p_id:id}),
 createUser:(email,pass,name,role,tid)=>R('admin_create_user',{p_email:email,p_password:pass,p_name:name,p_role:role,p_teacher:tid}),
 setPass:(uid,pass)=>R('admin_set_password',{p_user:uid,p_password:pass}),
 consent:(rodo,photo)=>T(sb.from('profiles').update(Object.assign({photo_consent:photo},rodo?{rodo_at:new Date().toISOString()}:{})).eq('id',me.id)),""")
rep(" saveSettings:s=>T(sb.from('settings').update({price:s.price,rent:s.rent,cancel_h:s.cancelH,due_day:s.dueDay}).eq('id',1)),",
    " saveSettings:s=>T(sb.from('settings').update({price:s.price,rent:s.rent,cancel_h:s.cancelH,due_day:s.dueDay,trial_enabled:s.trial,room_price:s.room.price,room_promo_price:s.room.promo,room_promo_code:s.room.code,room_open:s.room.open,room_close:s.room.close}).eq('id',1)),")
rep("['rate limit','e_rate'],['Failed to fetch','offline']];",
    "['rate limit','e_rate'],['Failed to fetch','offline'],['trial only','e_trial'],['switched off','e_trialOff'],['opening hours','e_open']];")

# ---------------------------------------------------------------- roles
rep("const isStaffRole=r=>r==='admin'||r==='staff';",
    "const isStaffRole=r=>r==='admin'||r==='staff'||r==='teacher';\nconst isTeacher=()=>!!me&&me.role==='teacher';\nconst isAdmin=()=>!!me&&me.role==='admin';")

# ---------------------------------------------------------------- parent items, money
rep(""" genSessions(from,to).forEach(s=>db.enr.filter(e=>ks.has(e.kidId)&&e.groupId===s.groupId&&inM(e,s.orig.slice(0,7))&&s.orig>=sinceOf(e)).forEach(e=>gs.push({...s,kidId:e.kidId,enrId:e.id})));
 return ls.concat(gs);""",
    """ genSessions(from,to).forEach(s=>db.enr.filter(e=>ks.has(e.kidId)&&e.groupId===s.groupId&&inM(e,s.orig.slice(0,7))&&s.orig>=sinceOf(e)).forEach(e=>gs.push({...s,kidId:e.kidId,enrId:e.id})));
 const rs=db.rooms.filter(r=>r.parentId===me.id&&r.date>=from&&r.date<=to).map(roomItem);
 return ls.concat(gs,rs);""")
rep("const isGrp=x=>x.kind==='group';",
    "const isGrp=x=>x.kind==='group';\nconst isRoom=x=>x.kind==='room';\nconst roomItem=r=>({...r,kind:'room',dur:r.hours*60});")
rep("function itemPaid(x){if(!isGrp(x))return x.paid;",
    "function itemPaid(x){if(!isGrp(x))return x.paid;")
rep("""  out.push({key:'les:'+l.id,price:l.price,date:l.date,title:`${kid(l.kidId).name} · ${t('i_'+l.instrument)}`,sub:`${fShort(l.date)}, ${l.start} · ${teacher(l.teacherId).name}`,paid:l.paid,lesson:l});
 });""",
    """  out.push({key:'les:'+l.id,price:l.price,date:l.date,title:`${kid(l.kidId).name} · ${t('i_'+l.instrument)}`,sub:`${fShort(l.date)}, ${l.start} · ${teacher(l.teacherId).name}`,paid:l.paid,lesson:l});
 });
 db.rooms.forEach(r=>{
  if(r.parentId!==pid||!live(r))return;const m=r.date.slice(0,7);if(onlyM?m!==onlyM:m>uptoM)return;
  out.push({key:'room:'+r.id,price:r.price,date:r.date,title:t('room')+(r.band?' · '+r.band:''),sub:`${fShort(r.date)}, ${r.start}–${fromMin(toMin(r.start)+r.hours*60)}${r.promo?' · '+t('solo'):''}`,paid:r.paid,room:r});
 });""")
rep("const aheadOf=(pid,mk)=>charges(pid,null,mk).filter(c=>!c.paid&&(!c.lesson||c.lesson.status==='booked'));",
    "const aheadOf=(pid,mk)=>charges(pid,null,mk).filter(c=>!c.paid&&(!c.lesson||c.lesson.status==='booked')&&(!c.room||c.room.status==='booked'));\n"
    "function dueInfo(){const n=new Date(),d=new Date(n.getFullYear(),n.getMonth(),db.settings.dueDay);return {date:d,late:n.getDate()>db.settings.dueDay}}")
rep("function markPaid(keys,payId){keys.forEach(k=>{if(k.startsWith('les:')){const l=lesson(k.slice(4));if(l)l.paid=true}else db.paid[k]=payId})}",
    "function markPaid(keys,payId){keys.forEach(k=>{if(k.startsWith('les:')){const l=lesson(k.slice(4));if(l)l.paid=true}else if(k.startsWith('room:')){const r=db.rooms.find(x=>x.id===k.slice(5));if(r)r.paid=true}else db.paid[k]=payId})}")

# ---------------------------------------------------------------- icons
rep("Object.assign(IC,{a_news:IC.megaphone,",
    "IC.room='<rect x=\"5\" y=\"2.5\" width=\"14\" height=\"19\" rx=\"2.5\"/><circle cx=\"12\" cy=\"14.5\" r=\"3.6\"/><circle cx=\"12\" cy=\"6.8\" r=\"1.3\"/>';IC.gift='<rect x=\"3\" y=\"8\" width=\"18\" height=\"5\" rx=\"1\"/><path d=\"M5 13v8h14v-8M12 8v13M12 8c-1.5-3-5-4-5-1.5S10 8 12 8zm0 0c1.5-3 5-4 5-1.5S14 8 12 8z\"/>';IC.shield='<path d=\"M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z\"/><path d=\"M8.5 12l2.5 2.5 4.5-5\"/>';IC.key='<circle cx=\"8\" cy=\"15\" r=\"4\"/><path d=\"M11 12l9-9M17 6l3 3M15 8l2 2\"/>';IC.note='<path d=\"M5 3h10l4 4v14H5z\"/><path d=\"M14 3v5h5M8 12h8M8 16h6\"/>';\n"
    "Object.assign(IC,{a_room:IC.room,t_today:IC.cal,t_students:IC.fam,a_news:IC.megaphone,")

# ---------------------------------------------------------------- parent shell / auth
rep("""<ul><li>${ic('cal')} ${t('f1')}</li><li>${ic('grp')} ${t('f2')}</li><li>${ic('pay')} ${t('f3')}</li></ul>""",
    """<ul><li>${ic('cal')} ${t('f1')}</li><li>${ic('grp')} ${t('f2')}</li><li>${ic('pay')} ${t('f3')}</li>${db.settings.trial!==false?`<li>${ic('gift')} ${t('f4')}</li>`:''}</ul>""")
rep("""<label>${t('pass')}<input id="a-pass" name="pass" type="password" autocomplete="${reg?'new-password':'current-password'}"></label>""",
    """<label>${t('pass')}<input id="a-pass" name="pass" type="password" autocomplete="${reg?'new-password':'current-password'}"></label>
 ${reg?`<label class="cons"><input type="checkbox" name="rodo" id="a-rodo"><span>${tl('rodoL')}</span></label><label class="cons"><input type="checkbox" name="photo" id="a-photo"><span>${t('photoL')}</span></label>`:''}""")

# home: consent prompt, trial-aware onboarding, room-safe "next" card, due date on card
rep(""" const st=[['ob_s1','ob_s1d','kidedit:new','addKid'],['ob_s2','ob_s2d','book','book'],['ob_s3','ob_s3d','nav:pay','nav_pay']];""",
    """ const tr=db.settings.trial!==false&&myKids()[0]&&trialOk(myKids()[0].id);
 const st=[['ob_s1','ob_s1d','kidedit:new','addKid'],['ob_s2',tr?'trialD':'ob_s2d','book',tr?'ob_trial':'book'],['ob_s3','ob_s3d','nav:pay','nav_pay']];""")
rep(""" const ks0=myKids();
 if(!ks0.length)return newsStrip()+onboard(0);""",
    """ const ks0=myKids(),cons=consPanel();
 if(!ks0.length)return cons+newsStrip()+onboard(0);""")
rep(""" const nx=soon[0],due=dueOf(me.id),ahead=soon.filter(x=>!isGrp(x)&&x.paid).length;""",
    """ const nx=soon.find(x=>!isRoom(x)),due=dueOf(me.id),ahead=soon.filter(x=>!isGrp(x)&&!isRoom(x)&&x.paid).length,di=dueInfo();""")
rep("""  +card('nav:pay','pay',t('c_due'),`<big>${zl(sumP(due))}</big><small>${due.length?pN(due.length):t('allPaid')}</small>`,due.length?'warn':'')""",
    """  +card('nav:pay','pay',t('c_due'),`<big>${zl(sumP(due))}</big><small>${due.length?pN(due.length):t('allPaid')}</small>${due.length?`<em class="ddl${di.late?' late':''}">${ic('cal',14)} ${t(di.late?'dueWas':'dueDate').replace('{x}',fmt(di.date,{day:'numeric',month:'long'}))}</em>`:''}`,due.length?'warn':'')""")
rep(""" return `<div class="cards">${cards}</div>${started?'':onboard(1)}${newsStrip()}""",
    """ return `${cons}<div class="cards">${cards}</div>${started?'':onboard(1)}${newsStrip()}""")

# calendar items
rep("const colorOf=x=>isStudio()?teacher(x.teacherId).color:kc(kid(x.kidId));",
    "const colorOf=x=>isRoom(x)?ROOMC:isStudio()?teacher(x.teacherId).color:kc(kid(x.kidId));")
rep("""function badge(x){
 if(isStudio()&&!canMoney()&&!isGrp(x))""",
    """function badge(x){
 if(!isGrp(x)&&!isRoom(x)&&x.trial&&x.status==='booked')return `<span class="bd trial">${ic('gift',13)} ${t('st_trial')}</span>`;
 if(isStudio()&&!canMoney()&&!isGrp(x))""")
rep("""function itemHTML(x){
 const te=teacher(x.teacherId);""",
    """function itemHTML(x){
 if(isRoom(x))return `<button class="les room ${x.status}" data-a="room:${x.id}" style="--c:${ROOMC}"><span class="tm">${x.start}<small>${x.hours} h</small></span><span class="inf"><b>${t('room')}${x.band?' · '+esc(x.band):''}</b><small>${isStudio()?esc(user(x.parentId)?.name||''):fromMin(toMin(x.start)+x.hours*60)}${x.promo?' · '+t('solo'):''}</small></span>${badge(x)}</button>`;
 const te=teacher(x.teacherId);""")
rep(""" const k=kid(x.kidId);
 const sub=isStudio()?esc(parentOf(k).name):esc(te.name);""",
    """ const k=kid(x.kidId);
 const sub=isTeacher()?(x.attended===true?'✓ '+t('wasHere'):x.attended===false?t('wasNot'):esc(parentOf(k).name)):isStudio()?esc(parentOf(k).name):esc(te.name)+(x.note?' · '+t('noteFromT'):'');""")

# ---------------------------------------------------------------- booking: trial + room mode
rep(""" const modeSeg=ed?'':`<div class="seg" style="margin-top:4px"><button class="${bk.mode==='indiv'?'on':''}" data-a="bmode:indiv">${t('indiv')}</button><button class="${bk.mode==='group'?'on':''}" data-a="bmode:group">${t('groupT')}</button></div>`;
 if(bk.mode==='group'){renderBookGroup(modeSeg);return}""",
    """ const modeSeg=ed?'':bookSeg();
 if(bk.mode==='group'){renderBookGroup(modeSeg);return}
 if(bk.mode==='room'){renderRoom(modeSeg);return}""")
rep(""" const n=ed?1:terms().reduce((a,x)=>a+datesFrom(x.date).length,0);""",
    """ const n=ed?1:terms().reduce((a,x)=>a+datesFrom(x.date).length,0),trial=!ed&&bk.trial&&trialOk(bk.kidId),tot=price(bk.dur)*n-(trial&&n?price(bk.dur):0);""")
rep(""" <fieldset><legend>${t('teacher')}</legend><div class="chips">${ts.map(x=>chip('tch',x.id,esc(x.name),x.id===bk.teacherId,x.color)).join('')}</div></fieldset>
 ${ed?'':`<fieldset><legend>${t('length')}</legend>""",
    """ ${!ed&&trialOk(bk.kidId)?`<label class="trialck"><input type="checkbox" data-trial${bk.trial?' checked':''}><span class="ti">${ic('gift',22)}</span><span><b>${t('trialOn')}</b><small>${t('trialD')}</small></span></label>`:''}
 <fieldset><legend>${t('teacher')}</legend><div class="chips">${ts.map(x=>chip('tch',x.id,esc(x.name),x.id===bk.teacherId,x.color)).join('')}</div></fieldset>
 ${ed?'':`<fieldset><legend>${t('length')}</legend>""")
rep(""" </div><footer class="shf"><div>${ed?'':`<small>${t('total')} · ${lessonsN(n)}</small><b>${zl(price(bk.dur)*n)}</b>`}</div>""",
    """ </div><footer class="shf"><div>${ed?'':`<small>${t('total')} · ${lessonsN(n)}${trial&&n?' · '+t('trialIncl'):''}</small><b>${zl(tot)}</b>`}</div>""")
rep(""" bk={extra:[],mode:o.mode||'indiv',kidId:k.id,""",
    """ bk={trial:!o.edit&&trialOk(k.id),extra:[],mode:o.mode||'indiv',kidId:k.id,""")
rep("""  return liveDo(async()=>{let made=0,skipped=0;for(const p of plan){const r=await Live.book(b.kidId,b.teacherId,b.instrument,b.dur,p.start,p.dates);made+=r.made;skipped+=r.skipped}return {made,skipped}},""",
    """  let tr=b.trial&&trialOk(b.kidId);if(tr)track('trial_booked');
  return liveDo(async()=>{let made=0,skipped=0;for(const p of plan){const r=await Live.book(b.kidId,b.teacherId,b.instrument,b.dur,p.start,p.dates,tr);if(r.made)tr=false;made+=r.made;skipped+=r.skipped}return {made,skipped}},""")
rep(""" let made=0,skip=0,firstK=null;const tl=terms();""",
    """ let made=0,skip=0,firstK=null,tr=bk.trial&&trialOk(bk.kidId);const tl=terms();if(tr)track('trial_booked');""")
rep("""db.lessons.push({id:uid(),kidId:bk.kidId,teacherId:bk.teacherId,instrument:bk.instrument,date:k,start:x.start,dur:bk.dur,price:price(bk.dur),status:'booked',paid:false});made++;firstK??=k}""",
    """db.lessons.push({id:uid(),kidId:bk.kidId,teacherId:bk.teacherId,instrument:bk.instrument,date:k,start:x.start,dur:bk.dur,price:tr?0:price(bk.dur),status:'booked',paid:!!tr,trial:!!tr});tr=false;made++;firstK??=k}""")

# ---------------------------------------------------------------- lesson sheet: notes, teacher view, trial price
rep("""function openLesson(id,mode){
 const l=lesson(id),k=kid(l.kidId),te=teacher(l.teacherId),st=isStudio();""",
    """function openLesson(id,mode){
 if(isTeacher())return openLessonT(id);
 const l=lesson(id),k=kid(l.kidId),te=teacher(l.teacherId),st=isStudio();""")
rep(""" ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${l.dur} ${t('min')} ${badge(l)}</dd>`:`<dt>${t('price')}</dt><dd>${zl(l.price)} · ${l.dur} ${t('min')} &nbsp;${badge(l)}</dd>`}
 <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${note}</div>""",
    """ ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${l.dur} ${t('min')} ${badge(l)}</dd>`:`<dt>${t('price')}</dt><dd>${l.trial?t('st_trial'):zl(l.price)} · ${l.dur} ${t('min')} &nbsp;${l.trial?'':badge(l)}</dd>`}
 <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${noteBox(l.note,l.attended)}${note}</div>""")
rep(""" <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${fut&&live(s)?`<div class="box">${t('absentNote')}</div>`:''}</div>""",
    """ <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${noteBox(db.snotes[sid])}${fut&&live(s)?`<div class="box">${t('absentNote')}</div>`:''}</div>""")

# group session (studio/teacher): teacher writes a note instead of moving/cancelling
rep(""" const foot=mv?`<form id="fmove" """, """ const foot=isTeacher()?`<form id="fsnote" class="form" data-sid="${sid}" style="width:100%"><label>${t('groupNote')}<textarea name="note" maxlength="2000" placeholder="${t('noteHint')}">${esc(db.snotes[sid]||'')}</textarea></label><button class="btn pri" type="submit">${t('save')}</button></form>`:mv?`<form id="fmove" """)
rep(""" ${live(s)?`<p class="note">${t('grpCancelNote')}</p>`:''}</div><footer class="shf">${foot}</footer>`,true);""",
    """ ${isTeacher()?'':noteBox(db.snotes[sid])}${live(s)&&!isTeacher()?`<p class="note">${t('grpCancelNote')}</p>`:''}</div><footer class="shf">${foot}</footer>`,true);""")

# ---------------------------------------------------------------- payments: visible due date
rep(""" <div class="two"><section class="panel"><h2>${t('dueTitle')}</h2><div class="big${tot?' warn':''}">${zl(tot)}</div>""",
    """ <div class="two"><section class="panel"><h2>${t('dueTitle')}</h2><div class="big${tot?' warn':''}">${zl(tot)}</div>${due.length?dueLine():''}""")

# parent "classes" tab: rehearsal room
rep(""" <h3 class="sec">${t('teachers')}</h3>
 <div class="tgrid">${db.teachers.map(""",
    """ ${roomPanel()}
 <h3 class="sec">${t('teachers')}</h3>
 <div class="tgrid">${db.teachers.map(""")

# profile: consents
rep(""" <section class="panel"><h2>GRAB A GIT</h2><p style="margin:0 0 10px">""",
    """ <section class="panel"><h2>${t('consT')}</h2>${consForm()}</section>
 <section class="panel"><h2>GRAB A GIT</h2><p style="margin:0 0 10px">""")

# ---------------------------------------------------------------- admin shell
rep("""${LIVE?`<button class="lnk" data-a="forgot">${t('forgot')}</button>`:`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button><button class="btn ghost wide" data-a="demo:obsluga@grabagit.pl">${t('admDemoStaff')}</button>`}""",
    """${LIVE?`<button class="lnk" data-a="forgot">${t('forgot')}</button>`:`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button><button class="btn ghost wide" data-a="demo:obsluga@grabagit.pl">${t('admDemoStaff')}</button><button class="btn ghost wide" data-a="demo:ed@grabagit.pl">${t('admDemoTeacher')}</button>`}""")
rep(""" const nav=canMoney()?['a_dash','a_week','a_groups','a_fam','a_news','a_pays','a_stats','a_teach','a_set']:['a_dash','a_week','a_groups','a_fam','a_news','a_teach'];
 const V={a_dash:aDash,a_week:aWeek,a_groups:aGroups,a_fam:aFam,a_news:aNews,a_pays:aPays,a_stats:aStats,a_teach:aTeach,a_set:aSet};
 if(!nav.includes(S.aview))S.aview='a_dash';
 root.innerHTML=`<div class="adm"><aside class="aside">${lockup(t('adm'))}""",
    """ const nav=isTeacher()?['t_today','a_week','t_students','a_news']:canMoney()?['a_dash','a_week','a_groups','a_room','a_fam','a_news','a_pays','a_stats','a_teach','a_set']:['a_dash','a_week','a_groups','a_room','a_fam','a_news','a_teach'];
 const V={a_dash:aDash,a_week:aWeek,a_groups:aGroups,a_room:aRoom,a_fam:aFam,a_news:aNews,a_pays:aPays,a_stats:aStats,a_teach:aTeach,a_set:aSet,t_today:tToday,t_students:tStudents};
 if(!nav.includes(S.aview))S.aview=nav[0];
 root.innerHTML=`<div class="adm"><aside class="aside">${lockup(isTeacher()?t('tCab'):t('adm'))}""")
rep("""const abar=(title,extra='')=>`<div class="abar"><h1>${title}</h1>${extra}<button class="btn hot" data-a="book">${ic('plus')} ${t('book')}</button></div>`;""",
    """const abar=(title,extra='')=>`<div class="abar"><h1>${title}</h1>${extra}${isTeacher()?'':`<button class="btn hot" data-a="book">${ic('plus')} ${t('book')}</button>`}</div>`;""")

# week grid: teacher sees only own column set
rep(""" const H0=8,H1=22,PX=48,ws=S.week,tk=todayK();""",
    """ const H0=8,H1=22,PX=48,ws=S.week,tk=todayK();if(isTeacher())S.tf=db.teacherId||me.teacherId;""")
rep(""" +`<div class="ch-row">${chip('tf','all',t('all'),S.tf==='all')}${db.teachers.map(x=>chip('tf',x.id,esc(x.name),S.tf===x.id,x.color)).join('')}</div>""",
    """ +`${isTeacher()?'':`<div class="ch-row">${chip('tf','all',t('all'),S.tf==='all')}${db.teachers.map(x=>chip('tf',x.id,esc(x.name),S.tf===x.id,x.color)).join('')}</div>`}""")
rep("""<div class="wkw"><div class="wk"><div class="wh"></div>${heads}<div class="tl" style="height:${(H1-H0)*PX}px">${times}</div>${cols}</div></div><p class="note">${t('clickSlot')}</p>`;""",
    """<div class="wkw"><div class="wk"><div class="wh"></div>${heads}<div class="tl" style="height:${(H1-H0)*PX}px">${times}</div>${cols}</div></div>${isTeacher()?'':`<p class="note">${t('clickSlot')}</p>`}`;""")

# news: read-only for teachers
rep("""return abar(t('a_news'),`<button class="btn ghost" data-a="nedit:new">${ic('plus')} ${t('newsNew')}</button>`)+`<section class="panel">${ns.length?ns.map(n=>`<div class="mem"><span><b>""",
    """if(isTeacher())return abar(t('a_news'))+`<section class="panel">${ns.length?ns.map(n=>`<article class="art"><small class="note">${esc(fmt(new Date(n.created),{day:'numeric',month:'long',year:'numeric'}))}</small><h3>${n.pinned?ic('pin',14)+' ':''}${esc(n.title)}</h3><p>${esc(n.body).replace(/\\n/g,'<br>')}</p></article>`).join(''):`<p class="note">${t('noNews')}</p>`}</section>`;
 return abar(t('a_news'),`<button class="btn ghost" data-a="nedit:new">${ic('plus')} ${t('newsNew')}</button>`)+`<section class="panel">${ns.length?ns.map(n=>`<div class="mem"><span><b>""")

# families: consents
rep("""<th class="num">${t('groupsT')}</th>${canMoney()?`<th class="num">${t('f_due')}</th>`:''}<th>${t('since')}</th></tr></thead><tbody>""",
    """<th class="num">${t('groupsT')}</th>${canMoney()?`<th class="num">${t('f_due')}</th>`:''}<th>${t('consT')}</th><th>${t('since')}</th></tr></thead><tbody>""")
rep("""<span class="bd warn">${zl(sumP(f.due))}</span>`:'0 zł'}</td>`:''}<td data-l="${t('since')}">""",
    """<span class="bd warn">${zl(sumP(f.due))}</span>`:'0 zł'}</td>`:''}<td data-l="${t('consT')}">${consTags(f.u)}</td><td data-l="${t('since')}">""")
rep("""<dt>${t('since')}</dt><dd>${esc(fShort(u.created))}</dd>${canMoney()&&u.credit?""",
    """<dt>${t('since')}</dt><dd>${esc(fShort(u.created))}</dd><dt>${t('consT')}</dt><dd>${consTags(u)}</dd>${canMoney()&&u.credit?""")

# teachers tab: logins (admin only)
rep(""" <label>${t('bio')}<textarea name="bio">${esc(bioOf(x))}</textarea></label>
 <button class="btn pri" type="submit">${t('save')}</button></form></section>`).join('')}</div>`;""",
    """ <label>${t('bio')}<textarea name="bio">${esc(bioOf(x))}</textarea></label>
 <button class="btn pri" type="submit">${t('save')}</button></form>${isAdmin()?tLoginRow(x):''}</section>`).join('')}</div>`;""")

# settings: trial + room
rep(""" <label>${t('lang')}<select name="lang">${langOpts()}</select></label>
 <button class="btn pri" type="submit">${t('save')}</button></section>""",
    """ <label>${t('lang')}<select name="lang">${langOpts()}</select></label>
 <button class="btn pri" type="submit">${t('save')}</button></section>
 <section class="panel form"><h2>${t('s_room')}</h2><label class="cons"><input type="checkbox" name="trial"${s.trial!==false?' checked':''}><span>${t('s_trial')}</span></label>
 <div class="row2"><label>${t('s_roomPrice')}<input name="rprice" type="number" min="0" value="${s.room.price}"></label><label>${t('s_roomPromo')}<input name="rpromo" type="number" min="0" value="${s.room.promo}"></label></div>
 <label>${t('s_roomCode')}<input name="rcode" type="text" maxlength="30" value="${esc(s.room.code)}"></label>
 <div class="row2"><label>${t('s_open')}<input name="ropen" type="number" min="0" max="23" value="${s.room.open}"></label><label>${t('s_close')}<input name="rclose" type="number" min="1" max="24" value="${s.room.close}"></label></div>
 <button class="btn pri" type="submit">${t('save')}</button></section>""")
rep("""<option value="staff">${t('role_staff')}</option><option value="admin">${t('role_admin')}</option><option value="parent">${t('role_parent')}</option>""",
    """<option value="staff">${t('role_staff')}</option><option value="admin">${t('role_admin')}</option><option value="parent">${t('role_parent')}</option>""")

# ---------------------------------------------------------------- new functions (before actions)
FUN = r"""
/* ================= v4: trial, room, consents, teacher cabinet ================= */
const trialOk=kidId=>db.settings.trial!==false&&!!kidId&&!db.lessons.some(l=>l.kidId===kidId&&l.status!=='cancelled');
function bookSeg(){
 const m=[['indiv',t('indiv')],['group',t('groupT')]];if(!isStudio())m.push(['room',t('room')]);
 return `<div class="seg" style="margin-top:4px">${m.map(([v,l])=>`<button class="${bk.mode===v?'on':''}" data-a="bmode:${v}">${l}</button>`).join('')}</div>`;
}
function noteBox(note,att){
 if(!note&&att==null)return '';
 return `<div class="tnote">${ic('note',18)}<div><b>${t('noteFromT')}</b>${att===true?`<span class="bd ok">✓ ${t('wasHere')}</span>`:att===false?`<span class="bd mute">${t('wasNot')}</span>`:''}${note?`<p>${esc(note).replace(/\n/g,'<br>')}</p>`:''}</div></div>`;
}
function dueLine(){
 const d=dueInfo(),late=d.late||overdue(me.id);
 return `<div class="due${late?' late':''}">${ic('cal',18)}<span>${t('dueBy')}</span><b>${t(d.late?'dueWas':'dueDate').replace('{x}',fmt(d.date,{day:'numeric',month:'long'}))}</b></div>`;
}
/* consents */
const consTags=u=>u.consKnown===false?'—':`<span class="bd ${u.rodo?'ok':'warn'}">RODO${u.rodo?' ✓':' ✗'}</span> <span class="bd ${u.photo?'ok':'mute'}">${u.photo?t('photoYes'):t('photoNo')}</span>`;
function consForm(){
 if(me.consKnown===false)return `<p class="note">—</p>`;
 return `<form id="fcons" class="form"><label class="cons"><input type="checkbox" name="rodo"${me.rodo?' checked disabled':''}><span>${tl('rodoL')}${me.rodo?`<small>${t('rodoAt')} ${esc(fShort(me.rodo))}</small>`:''}</span></label>
 <label class="cons"><input type="checkbox" name="photo"${me.photo?' checked':''}><span>${t('photoL')}</span></label><button class="btn pri" type="submit">${t('save')}</button></form>`;
}
function consPanel(){
 if(me.consKnown===false||me.rodo)return '';
 return `<section class="panel consp"><div class="obh"><span class="ti">${ic('shield',22)}</span><div><h2>${t('consAsk')}</h2><p class="note">${t('consAskD')}</p></div></div>${consForm()}</section>`;
}
/* rehearsal room */
let rm=null;
const RS=()=>db.settings.room||DEF.room;
const promoOk=c=>!!c&&!!RS().code&&c.trim().toLowerCase()===String(RS().code).toLowerCase();
const roomRate=c=>promoOk(c)?RS().promo:RS().price;
const roomBusyList=()=>LIVE&&!isStudio()?db.roomBusy.concat(db.rooms.filter(live)):db.rooms.filter(live);
function roomStarts(date,hours){
 const s=RS(),bz=roomBusyList().filter(b=>b.date===date),out=[],nowM=date===todayK()?new Date().getHours()*60+new Date().getMinutes():-1;
 for(let h=s.open;h+hours<=s.close;h++){const a=h*60,b=a+hours*60;if(a<=nowM)continue;if(bz.some(x=>{const xs=toMin(x.start);return a<xs+x.hours*60&&xs<b}))continue;out.push(pad(h)+':00')}
 return out;
}
function roomPanel(){
 const s=RS(),mine=db.rooms.filter(r=>r.parentId===me.id&&live(r)&&r.date>=todayK()).sort(cmp);
 return `<h3 class="sec">${t('room')}</h3><section class="panel roomc"><div class="rh"><span class="ti">${ic('room',24)}</span><div><h2>${t('room')}</h2><p class="note">${t('roomD')}</p></div>
 <div class="rp"><b>${zl(s.price)}<small>/h</small></b>${s.code?`<span>${t('promoHint').replace('{c}',esc(s.code)).replace('{p}',s.promo)}</span>`:''}</div></div>
 ${mine.length?`<div class="list">${mine.map(r=>itemHTML(roomItem(r))).join('')}</div>`:''}<button class="btn pri" data-a="roomnew">${ic('plus')} ${t('roomBook')}</button></section>`;
}
function openRoom(seg){
 rm={date:todayK(),hours:1,start:null,band:'',promo:'',seg:!!seg};
 for(let i=0;i<21;i++){const k=ymd(addD(new Date(),i));if(roomStarts(k,1).length){rm.date=k;break}}
 if(!seg)openSheet('');renderRoom(seg?bookSeg():'');
}
function renderRoom(modeSeg=''){
 const body=sh.querySelector('.shb'),top=body?body.scrollTop:0,strip=sh.querySelector('.strip'),sl0=strip?strip.scrollLeft:null;
 const st=roomStarts(rm.date,rm.hours);if(rm.start&&!st.includes(rm.start))rm.start=null;
 const days=[...Array(28)].map((_,i)=>addD(pd(todayK()),i)),rate=roomRate(rm.promo);
 sh.innerHTML=head(t('roomBook'))+`<div class="shb">${modeSeg}<p class="note">${t('roomD')}</p>
 <fieldset><legend>${t('hoursL')}</legend><div class="chips">${[1,2,3,4].map(h=>chip('rhrs',h,h+' h',h===rm.hours)).join('')}</div></fieldset>
 <fieldset><legend>${t('day')}</legend><div class="strip">${days.map(d=>{const k=ymd(d);return `<button type="button" class="dy${k===rm.date?' on':''}" data-a="rday:${k}"><small>${fmt(d,{weekday:'short'})}</small><b>${d.getDate()}</b><small>${fmt(d,{month:'short'})}</small></button>`}).join('')}</div></fieldset>
 <fieldset><legend>${t('roomFree')} · ${esc(fLong(pd(rm.date)))}</legend>${st.length?`<div class="chips tms">${st.map(x=>chip('rst',x,x+'–'+fromMin(toMin(x)+rm.hours*60),x===rm.start)).join('')}</div>`:`<p class="note">${t('noSlots')}</p>`}</fieldset>
 <div class="row2 form"><label>${t('band')}<input type="text" data-rm="band" maxlength="80" value="${esc(rm.band)}"></label><label>${t('promo')}<input type="text" data-rm="promo" maxlength="30" value="${esc(rm.promo)}" autocomplete="off"><small class="promo${promoOk(rm.promo)?' on':''}" id="rmpromo">${promoOk(rm.promo)?'✓ '+t('promoOk')+' · '+RS().promo+' '+t('perH'):RS().code?t('promoHint').replace('{c}',esc(RS().code)).replace('{p}',RS().promo):''}</small></label></div>
 <div class="box">${t('roomCancel')}</div>
 </div><footer class="shf"><div><small id="rmsub">${rm.hours} h × ${rate} ${t('perH')}</small><b id="rmtot">${zl(rate*rm.hours)}</b></div><button class="btn pri" data-a="rsave"${rm.start?'':' disabled'}>${t('roomBook')}</button></footer>`;
 sh.querySelector('.shb').scrollTop=top;
 const ns=sh.querySelector('.strip');if(sl0!==null)ns.scrollLeft=sl0;else{const on=ns.querySelector('.on');if(on)ns.scrollLeft=on.offsetLeft-ns.offsetLeft-8}
}
const reRoom=()=>renderRoom(rm.seg?bookSeg():'');
function roomTotals(){
 const rate=roomRate(rm.promo),a=$('#rmtot'),b=$('#rmsub'),c=$('#rmpromo');
 if(a)a.textContent=zl(rate*rm.hours);if(b)b.textContent=`${rm.hours} h × ${rate} ${t('perH')}`;
 if(c){c.className='promo'+(promoOk(rm.promo)?' on':'');c.textContent=promoOk(rm.promo)?'✓ '+t('promoOk')+' · '+RS().promo+' '+t('perH'):RS().code?t('promoHint').replace('{c}',RS().code).replace('{p}',RS().promo):''}
}
function saveRoom(){
 if(!rm.start)return;const x={...rm};track('room_booked',{hours:x.hours,promo:promoOk(x.promo)});
 const done=()=>{jumpTo(x.date);closeSheet();S.view='cal'};
 if(LIVE)return liveDo(()=>Live.bookRoom(x),t('roomBooked'),done);
 if(!roomStarts(x.date,x.hours).includes(x.start)){toast(t('e_slot'));reRoom();return}
 db.rooms.push({id:uid(),parentId:me.id,date:x.date,start:x.start,hours:x.hours,price:roomRate(x.promo)*x.hours,promo:promoOk(x.promo),band:x.band.trim(),status:'booked',paid:false});
 save();done();toast(t('roomBooked'));render();
}
function openRoomDetail(id,mode){
 const r=db.rooms.find(x=>x.id===id);if(!r)return;
 const st=isStudio(),h=(dtOf(r)-new Date())/36e5,fut=h>0,free=h>=db.settings.cancelH,u=user(r.parentId);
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
 openSheet(head(t('room')+(r.band?' · '+esc(r.band):''))+`<div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(r.date)))}, ${r.start}–${fromMin(toMin(r.start)+r.hours*60)}</dd>
 ${st&&u?`<dt>${t('family')}</dt><dd><button class="lnk" data-a="fam:${u.id}">${esc(u.name)}</button><br>${esc(u.phone||'')} · ${esc(u.email||'')}</dd>`:''}
 ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${r.hours} h ${badge(r)}</dd>`:`<dt>${t('price')}</dt><dd>${zl(r.price)} · ${r.hours} h${r.promo?' · '+t('solo'):''} &nbsp;${badge(r)}</dd>`}
 <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${note}</div><footer class="shf">${foot}</footer>`,st);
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
 const row=r=>`<tr class="trc" data-a="room:${r.id}"><td data-l="${t('when')}"><b>${esc(fShort(r.date))}</b> ${r.start}–${fromMin(toMin(r.start)+r.hours*60)}</td><td data-l="${t('family')}">${esc(user(r.parentId)?.name||'—')}${r.band?`<br><small class="note">${esc(r.band)}</small>`:''}</td><td class="num" data-l="h">${r.hours} h</td>${canMoney()?`<td class="num" data-l="${t('price')}">${zl(r.price)}${r.promo?` <small class="note">${t('solo')}</small>`:''}</td>`:''}<td data-l="">${badge(r)}</td></tr>`;
 const tbl=rs=>rs.length?`<div class="scroll"><table class="stack"><thead><tr><th>${t('when')}</th><th>${t('family')}</th><th class="num">h</th>${canMoney()?`<th class="num">${t('price')}</th>`:''}<th></th></tr></thead><tbody>${rs.map(row).join('')}</tbody></table></div>`:`<p class="note">${t('noRoom')}</p>`;
 return abar(t('a_room'))+`<div class="kpis">${kpi(t('roomWeek'),wh)}${kpi(t('upcomingR'),up.filter(live).length)}${canMoney()?kpi(t('roomRev'),zl(rev))+kpi(t('s_roomPrice'),`${RS().price} / ${RS().promo}`):''}</div>
 <section class="panel"><h2>${t('upcomingR')}</h2>${tbl(up)}</section><section class="panel" style="margin-top:16px"><h2>${t('pastR')}</h2>${tbl(past)}</section>`;
}
/* teacher cabinet */
const myKidsT=()=>{const tid=db.teacherId||me.teacherId,ids=new Set(db.lessons.filter(l=>l.teacherId===tid).map(l=>l.kidId).concat(db.enr.filter(e=>group(e.groupId)?.teacherId===tid).map(e=>e.kidId)));return db.kids.filter(k=>ids.has(k.id)&&!k.archived)};
const myItems=(from,to)=>adminItems(from,to).filter(x=>x.teacherId===(db.teacherId||me.teacherId));
function tToday(){
 S.tday??=todayK();const k=S.tday,items=myItems(k,k).filter(live).sort(cmp),tk=todayK();
 const week=myItems(ymd(monday(new Date())),ymd(addD(monday(new Date()),6))).filter(live).length;
 const fill=db.lessons.filter(l=>l.teacherId===(db.teacherId||me.teacherId)&&l.status==='booked'&&l.attended==null&&l.date<=tk&&l.date>=ymd(addD(new Date(),-14))&&dtOf(l)<new Date()).sort(cmp).reverse();
 return abar(cap(fLong(pd(k))),`<button class="btn ghost" data-a="tday:0">${t('today')}</button><button class="ib" data-a="tday:-1" aria-label="‹">${ic('left')}</button><button class="ib" data-a="tday:1" aria-label="›">${ic('right')}</button>`)
 +`<div class="kpis">${kpi(t('k_today'),myItems(tk,tk).filter(live).length)}${kpi(t('k_week'),week)}${kpi(t('k_students'),myKidsT().length)}${kpi(t('toFill'),fill.length,fill.length?'warn':'')}</div>
 <div class="two"><section class="panel"><h2>${cap(fLong(pd(k)))}</h2>${items.length?`<div class="list">${items.map(itemHTML).join('')}</div>`:`<p class="empty">${t('noLessons')}</p>`}</section>
 <section class="panel"><h2>${t('toFill')}</h2><p class="note">${t('toFillD')}</p>${fill.length?`<div class="list">${fill.map(itemHTML).join('')}</div>`:`<p class="note">${t('none')}</p>`}</section></div>`;
}
function tStudents(){
 const tk=todayK(),next=k=>myItems(tk,ymd(addD(new Date(),60))).filter(x=>live(x)&&(x.kidId===k.id||(isGrp(x)&&memberOf(x.groupId,k.id,x.orig.slice(0,7))))).sort(cmp)[0];
 const ks=myKidsT().sort((a,b)=>a.name.localeCompare(b.name));
 return abar(t('t_students'))+`<section class="panel"><div class="scroll"><table class="stack"><thead><tr><th>${t('kidName')}</th><th>${t('family')}</th><th>${t('contact')}</th><th>${t('consT')}</th><th>${t('c_next')}</th></tr></thead><tbody>
 ${ks.map(k=>{const p=parentOf(k),n=next(k),gs=db.enr.filter(e=>e.kidId===k.id&&inM(e,curM())).map(e=>group(e.groupId)?.name).filter(Boolean);return `<tr><td data-l="${t('kidName')}"><span class="kn"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><span><b>${esc(k.name)}</b><small class="note">${t('i_'+k.instrument)}${k.year?' · '+esc(k.year):''}${gs.length?' · '+esc(gs.join(', ')):''}</small></span></span></td><td data-l="${t('family')}">${esc(p.name)}</td><td data-l="${t('contact')}">${p.phone?`<a href="tel:${esc(p.phone.replace(/\s/g,''))}">${esc(p.phone)}</a><br>`:''}${p.email?`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`:''}</td><td data-l="${t('consT')}"><span class="bd ${p.photo?'ok':'mute'}">${p.photo?t('photoYes'):t('photoNo')}</span></td><td data-l="${t('c_next')}">${n?`<button class="lnk" data-a="${isGrp(n)?'gs:'+n.id:'les:'+n.id}">${esc(fShort(n.date))}, ${n.start}</button>`:'—'}</td></tr>`}).join('')||`<tr><td colspan="5" class="note">${t('none')}</td></tr>`}
 </tbody></table></div></section>`;
}
function openLessonT(id){
 const l=lesson(id),k=kid(l.kidId),p=parentOf(k);
 openSheet(head(esc(k.name)+' · '+t('i_'+l.instrument))+`<form id="fnote" data-id="${id}"><div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(l.date)))}, ${l.start}–${fromMin(toMin(l.start)+l.dur)} ${badge(l)}</dd>
 <dt>${t('family')}</dt><dd>${esc(p.name)}<br>${p.phone?`<a href="tel:${esc(String(p.phone).replace(/\s/g,''))}">${esc(p.phone)}</a> · `:''}${esc(p.email||'')}</dd>
 <dt>${t('consT')}</dt><dd><span class="bd ${p.photo?'ok':'mute'}">${p.photo?t('photoYes'):t('photoNo')}</span></dd></dl>
 ${live(l)?`<fieldset><legend>${t('attended')}</legend><div class="seg att"><label><input type="radio" name="att" value="1"${l.attended===true?' checked':''}><span>✓ ${t('wasHere')}</span></label><label><input type="radio" name="att" value="0"${l.attended===false?' checked':''}><span>${t('wasNot')}</span></label></div></fieldset>
 <div class="form" style="margin-top:14px"><label>${t('noteL')}<textarea name="note" maxlength="2000" placeholder="${t('noteHint')}">${esc(l.note||'')}</textarea></label></div>`:''}
 </div><footer class="shf">${live(l)?`<button class="btn pri wide" type="submit">${t('save')}</button>`:`<button type="button" class="btn ghost wide" data-a="close">${t('close')}</button>`}</footer></form>`,true);
}
/* teacher logins (admin) */
const genPass=()=>{const a='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=crypto.getRandomValues(new Uint32Array(12));return [...r].map(x=>a[x%a.length]).join('').replace(/(.{4})(?=.)/g,'$1-')};
const adminUrl=()=>LIVE?location.origin+location.pathname.replace(/[^/]*$/,'')+'admin.html':location.origin+location.pathname+'#admin';
function tLoginRow(x){
 const u=db.users.find(v=>v.role==='teacher'&&v.teacherId===x.id);
 return `<div class="tlog">${ic('key',18)}<div><b>${t('teachLogin')}</b>${u?`<small>${esc(u.email)}</small>`:`<small>${t('noLogin')}</small>`}</div>${u?`<button class="btn ghost" data-a="tpass:${u.id}">${t('newPassBtn')}</button>`:`<button class="btn pri" data-a="tlogin:${x.id}">${t('giveLogin')}</button>`}</div>`;
}
function openTLogin(tid,uid0){
 const x=teacher(tid),u=uid0&&user(uid0);
 openSheet(head(u?t('newPassBtn'):t('giveLogin'))+`<form id="ftlogin" data-tid="${esc(tid||'')}" data-uid="${esc(uid0||'')}"><div class="shb form">
 <p><b>${esc(u?u.name:x.name)}</b></p>
 <label>${t('email')}<input name="email" type="email" value="${esc(u?u.email:'')}"${u?' readonly':''} required autocomplete="off"></label>
 <label>${t('passL')}<span class="pw"><input name="pass" type="text" minlength="8" value="${genPass()}" required autocomplete="off" spellcheck="false"><button type="button" class="btn ghost" data-a="genpass">${t('genPass')}</button></span></label>
 <p class="note">${t('credsHint')}</p></div><footer class="shf"><button class="btn pri wide" type="submit">${u?t('save'):t('giveLogin')}</button></footer></form>`,true);
}
function showCreds(email,pass){
 const txt=`GRAB A GIT\n${t('loginUrl')}: ${adminUrl()}\n${t('email')}: ${email}\n${t('passL')}: ${pass}`;
 openSheet(head(t('credsT'))+`<div class="shb"><div class="creds"><dl class="kv"><dt>${t('loginUrl')}</dt><dd>${esc(adminUrl())}</dd><dt>${t('email')}</dt><dd><b>${esc(email)}</b></dd><dt>${t('passL')}</dt><dd><code>${esc(pass)}</code></dd></dl></div><p class="note">${t('credsHint')}</p></div>
 <footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('close')}</button><button class="btn pri" data-a="copycreds">${t('copyCreds')}</button></div></footer>`,true);
 S.creds=txt;
}
"""
rep("/* ================= actions ================= */", FUN + "\n/* ================= actions ================= */")

# ---------------------------------------------------------------- actions
rep(" slot:(k,e,el)=>{if(e.target!==el)return;", " slot:(k,e,el)=>{if(e.target!==el||isTeacher())return;")
rep(" bmode:m=>{bk.mode=m;renderBook()},",
    " bmode:m=>{bk.mode=m;if(m==='room'){openRoom(true);return}renderBook()},\n"
    " roomnew:()=>openRoom(false),\n"
    " rhrs:h=>{rm.hours=+h;reRoom()},\n rday:k=>{rm.date=k;reRoom()},\n rst:s=>{rm.start=s;reRoom()},\n rsave:()=>saveRoom(),\n"
    " room:id=>openRoomDetail(id),\n rcancel:id=>openRoomDetail(id,'cancel'),\n rdocancel:id=>doCancelRoom(id),\n"
    " rcash:async id=>{const r=db.rooms.find(x=>x.id===id);const c=charges(r.parentId,'9999-12').find(x=>x.key==='room:'+id);if(c)await cashPay(r.parentId,[c]);closeSheet();render()},\n"
    " tday:d=>{S.tday=+d===0?todayK():ymd(addD(pd(S.tday||todayK()),+d));render()},\n"
    " tlogin:id=>openTLogin(id),\n tpass:uid=>{const u=user(uid);openTLogin(u.teacherId,uid)},\n"
    " genpass:()=>{const i=sh.querySelector('input[name=pass]');if(i)i.value=genPass()},\n"
    " copycreds:async()=>{try{await navigator.clipboard.writeText(S.creds||'');toast(t('copied'))}catch(e){toast(t('copyFail'))}},")
rep(" kid:id=>{bk.kidId=id;bk.instrument=kid(id).instrument;if(bk.mode==='indiv')fixBook();renderBook()},",
    " kid:id=>{bk.kidId=id;bk.instrument=kid(id).instrument;bk.trial=trialOk(id);if(bk.mode==='indiv')fixBook();renderBook()},")

# change / input listeners
rep(""" if(el.dataset&&el.dataset.bkid!==undefined&&bk){A.kid(el.value);return}""",
    """ if(el.dataset&&el.dataset.bkid!==undefined&&bk){A.kid(el.value);return}
 if(el.dataset&&el.dataset.trial!==undefined&&bk){bk.trial=el.checked;renderBook();return}""")
rep("""document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.q!==undefined){""",
    """document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.rm&&rm){rm[e.target.dataset.rm]=e.target.value;roomTotals();return}if(e.target.dataset&&e.target.dataset.q!==undefined){""")

# ---------------------------------------------------------------- submits
rep(""" e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f));
 const email=(v.email||'').trim().toLowerCase();""",
    """ e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f));
 const email=(v.email||'').trim().toLowerCase();
 const ferr=m=>{const x=f.querySelector('.err');if(x)x.textContent=m;else toast(m)};
 if(f.id==='fauth'&&S.amode==='reg'){if(!v.name?.trim()||!email||!v.pass){ferr(t('errFill'));return}if(!v.rodo){ferr(t('needRodo'));f.querySelector('#a-rodo')?.focus();return}}""")
rep("""const {data,error}=await sb.auth.signUp({email,password:v.pass,options:{data:{name:v.name.trim(),phone:(v.phone||'').trim(),lang},""",
    """const {data,error}=await sb.auth.signUp({email,password:v.pass,options:{data:{name:v.name.trim(),phone:(v.phone||'').trim(),lang,rodo:'1',photo:v.photo?'1':'0'},""")
rep("""   const u={id:uid(),role:'parent',name:v.name.trim(),phone:(v.phone||'').trim(),email,pass:hash(v.pass),credit:0,created:todayK()};""",
    """   const u={id:uid(),role:'parent',name:v.name.trim(),phone:(v.phone||'').trim(),email,pass:hash(v.pass),credit:0,created:todayK(),rodo:todayK(),photo:!!v.photo};""")
rep(""" if(LIVE&&f.id==='fme'){""",
    """ if(f.id==='fcons'){
  const rodo=!me.rodo&&!!v.rodo,photo=!!v.photo;if(!me.rodo&&!rodo){toast(t('needRodo'));return}
  track('consent_saved',{photo});
  if(LIVE){liveDo(()=>Live.consent(rodo,photo),t('saved'),()=>{});return}
  if(rodo)me.rodo=todayK();me.photo=photo;save();toast(t('saved'));render();return;
 }
 if(f.id==='fnote'){
  const id=f.dataset.id,att=v.att==null?null:v.att==='1',note=(v.note||'').trim();track('lesson_note',{att});
  if(LIVE){liveDo(()=>Live.note(id,att,note),t('saved'));return}
  Object.assign(lesson(id),{attended:att,note});save();closeSheet();toast(t('saved'));render();return;
 }
 if(f.id==='fsnote'){
  const sid=f.dataset.sid,note=(v.note||'').trim();track('group_note');
  if(LIVE){liveDo(()=>Live.snote(sid,note),t('saved'));return}
  db.snotes[sid]=note;save();closeSheet();toast(t('saved'));render();return;
 }
 if(f.id==='ftlogin'){
  const tid=f.dataset.tid,uid0=f.dataset.uid,pass=(v.pass||'').trim(),x=teacher(tid);
  if(pass.length<8){toast(t('e_pass'));return}
  if(!uid0&&!email){toast(t('errFill'));return}
  track(uid0?'teacher_password_reset':'teacher_login_created');
  const em=uid0?user(uid0).email:email;
  if(LIVE){liveDo(()=>uid0?Live.setPass(uid0,pass):Live.createUser(em,pass,x?.name||em,'teacher',tid),null,()=>showCreds(em,pass));return}
  if(uid0){user(uid0).pass=hash(pass)}
  else{if(db.users.some(u=>u.email===em)){toast(t('errExists'));return}db.users.push({id:uid(),role:'teacher',teacherId:tid,name:x?.name||em,email:em,phone:'',pass:hash(pass),created:todayK(),rodo:todayK()})}
  save();render();showCreds(em,pass);return;
 }
 if(LIVE&&f.id==='fme'){""")
rep("""  const s={price:{...db.settings.price},rent:Math.max(0,+v.rent||0),cancelH:Math.max(0,+v.cancelH||0),dueDay:Math.min(28,Math.max(1,+v.dueDay||10))};""",
    """  const s={price:{...db.settings.price},rent:Math.max(0,+v.rent||0),cancelH:Math.max(0,+v.cancelH||0),dueDay:Math.min(28,Math.max(1,+v.dueDay||10)),trial:!!v.trial,room:roomSet(v)};""")
rep("""  s.rent=Math.max(0,+v.rent||0);s.cancelH=Math.max(0,+v.cancelH||0);s.dueDay=Math.min(28,Math.max(1,+v.dueDay||10));""",
    """  s.rent=Math.max(0,+v.rent||0);s.cancelH=Math.max(0,+v.cancelH||0);s.dueDay=Math.min(28,Math.max(1,+v.dueDay||10));s.trial=!!v.trial;s.room=roomSet(v);""")
rep("async function liveSignInDone(){",
    "function roomSet(v){const o=RS(),op=Math.min(23,Math.max(0,+v.ropen||o.open)),cl=Math.min(24,Math.max(op+1,+v.rclose||o.close));return {price:Math.max(0,+v.rprice||0),promo:Math.max(0,+v.rpromo||0),code:(v.rcode||'').trim(),open:op,close:cl}}\nasync function liveSignInDone(){")
# local login: teacher accounts go to the panel
P.write_text(s)
print('patched OK')
