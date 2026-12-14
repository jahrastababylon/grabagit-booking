"""v6 app patch: GRAB STUDIO — addresses & rooms, subjects, series moves with confirmation, room calendar,
rehearsal tab, teacher hours per address + pay %, payments entry, paper consents, Google blocks."""
import re, pathlib
R = pathlib.Path('/home/claude/grabagit-booking')
P = R/'src/app.js'; s = P.read_text()
def rep(o, n, c=1):
    global s
    k = s.count(o); assert k == c, (k, o[:100]); s = s.replace(o, n)
def drop_fn(name):
    global s
    m = re.search(r'^function %s\(.*?^}\n' % re.escape(name), s, re.S | re.M)
    assert m, name; s = s[:m.start()] + s[m.end():]
def drop_line(prefix):
    global s
    m = re.search(r'^%s.*\n' % re.escape(prefix), s, re.M)
    assert m, prefix; s = s[:m.start()] + s[m.end():]

for fn in ['renderParent','vTeach','aWeek','aTeach','aPays','aSet','roomPanel','openRoom','renderRoom','roomTotals','saveRoom','roomStarts',
           'slots','busyOn','doCancel','saveBook','openGroupForm','aRoom','openRoomDetail','doCancelRoom','openLesson']:
    drop_fn(fn)
for ln in ['function roomSet(','const works=','const reRoom=','const promoOk=','const roomRate=','const roomBusyList=','const RS=','let rm=null;']:
    drop_line(ln)

TXT = r"""
Object.assign(TX.pl,{sub:'Muzyka i plastyka · Kraków',instrument:'Przedmiot',mainInstr:'Główny przedmiot',instrs:'Przedmioty',
 nav_room:'Sala prób',roomL:'Sala',autoRoom:'Automatycznie',scopeL:'Które lekcje?',scOne:'Tylko ta lekcja',scFollow:'Ta i następne ({n})',
 mvNoteL:'Wiadomość (nieobowiązkowo)',mvNow:'Zmień od razu, bez prośby o potwierdzenie',mvInfoS:'Rodzina dostanie prośbę o potwierdzenie. Do tego czasu lekcja zostaje w starym terminie, a nowy jest zarezerwowany.',mvInfoP:'Studio potwierdzi zmianę. Do tego czasu lekcja zostaje w starym terminie, a nowy termin jest zarezerwowany dla Ciebie.',
 reqSent:'Prośba wysłana — czekamy na potwierdzenie',sendReq:'Wyślij prośbę',e_noroom:'Brak wolnej sali',e_amount:'Kwota nie może być mniejsza niż wybrane pozycje',
 mvStudio:'Studio proponuje nowy termin',mvFamily:'Rodzina prosi o nowy termin',andNext:'i {n} kolejne',decline:'Odrzuć',accept:'Akceptuj',withdraw:'Wycofaj prośbę',waitConfirm:'Czeka na potwierdzenie',
 mvAccepted:'Nowy termin potwierdzony',mvDeclined:'Prośba odrzucona',mvTitle:'Prośby o zmianę terminu',answerL:'Odpowiedź (nieobowiązkowo)',st_req:'Prośba',
 wkWeek:'Tydzień',wkDay:'Dzień · sale',byT:'Nauczyciele',byR:'Sale',rehearsal:'Próba',gBlock:'Zajęte (Google)',noRoomCol:'Bez sali',clickRoom:'Kliknij wolne miejsce w kolumnie sali, aby zapisać ucznia do tej sali.',noRoomsYet:'Dodaj sale w zakładce Adresy i sale.',
 pSmall:'1–2 osoby',pGroup:'Zespół (3+ os.)',capL:'Maks. osób',noRooms:'Studio nie udostępnia jeszcze sal do prób.',peopleL:'Ile osób',
 a_room:'Rezerwacje sal',a_kids:'Uczniowie',docReg:'Regulamin',docImg:'Zgoda na wizerunek',docHint:'Zaznacz, gdy rodzic podpisze papierowy dokument. Zmieniać może tylko administrator.',signed:'podpisane',docImgYes:'Wizerunek: tak',docImgNo:'Wizerunek: nie',
 a_places:'Adresy i sale',addLoc:'Dodaj adres',addRoom:'Dodaj salę',placesHint:'Sale przypisujesz do lekcji i grup. Sale oznaczone „do prób” rodziny widzą w zakładce Sala prób — ze zdjęciami, opisem i cenami.',
 rehTag:'Próby',noRoomsLoc:'Brak sal pod tym adresem.',inactiveLocs:'Ukryte adresy',locName:'Nazwa',locAddr:'Adres',activeLoc:'Adres aktywny',activeRoom:'Sala aktywna',removeHint:'Odznacz, aby ukryć. Historia zajęć zostaje.',
 roomName:'Nazwa sali',roomColor:'Kolor w kalendarzu',roomDesc:'Opis',roomDescPh:'Wyposażenie, wielkość, dla kogo',photos:'Zdjęcia',addPhoto:'Dodaj zdjęcia',photoDel:'Usuń zdjęcie',noPhotos:'Brak zdjęć',uploading:'Wysyłanie zdjęcia…',
 roomReh:'Do wynajęcia na próby (widoczna dla rodzin)',priceSmall:'Cena za godzinę, 1–2 os. (zł)',priceGroup:'Cena za godzinę, zespół (zł)',gcalId:'ID kalendarza Google',gcalHint:'Np. abc123@group.calendar.google.com. Kalendarz musi być udostępniony kontu synchronizacji. Puste = bez synchronizacji.',
 subjects:'Przedmioty',subjHint:'Przedmioty muzyczne i plastyczne. Nieaktywne nie pojawiają się przy zapisie.',k_music:'Muzyka',k_art:'Plastyka',k_other:'Inne',off:'wyłączony',addSubj:'Dodaj przedmiot',subjId:'Kod (a–z, bez spacji)',namePl:'Nazwa (PL)',nameEn:'Nazwa (EN)',nameUk:'Nazwa (UA)',subjKind:'Rodzaj',subjActive:'Aktywny — można zapisywać',
 tColor:'Kolor',tLocs:'Adresy i godziny pracy',remAddr:'Usuń adres',noAddr:'Brak adresów — nauczyciel nie przyjmuje zapisów.',addAddr:'Dodaj adres',payL:'Udział w przychodzie',payIndiv:'Lekcje indywidualne (%)',payGroup:'Grupy (%)',
 a_tstats:'Rozliczenia',ts_note:'Naliczenia za miesiąc: nieodwołane lekcje indywidualne (bez próbnych) i grupy według zapisów. Procent ustawiasz w zakładce Nauczyciele.',ts_rev:'Przychód',ts_pay:'Do wypłaty',ts_studio:'Zostaje w studiu',ts_lessons:'Lekcje · zajęcia grup',ts_hours:'Godziny',ts_indiv:'Indywidualne',ts_group:'Grupy',ts_share:'Udział',ts_done:'odbyte',ts_sessions:'gr.',ts_paidShare:'opłacone',ts_total:'Razem',
 recPay:'Zarejestruj wpłatę',recPayT:'Nowa wpłata',p_transfer:'Przelewem',topUp:'Wpłata na saldo',payItems:'Za co',noItems:'Brak nieopłaconych pozycji — wpłata trafi na saldo.',methodL:'Sposób płatności',m_transfer:'Przelew',m_card:'Karta (terminal)',m_other:'Inne',
 amountL:'Kwota (zł)',payDate:'Data wpłaty',amountHint:'Nadwyżka ponad wybrane pozycje trafi na saldo rodziny.',payNote:'Notatka',payNotePh:'Np. tytuł przelewu',recorded:'Wpłata zapisana',
 gcalSet:'Lekcje trafiają do kalendarzy Google sal i nauczycieli, a wydarzenia dodane w Google blokują ten czas tutaj. Instrukcja: README → Google Calendar.',
 demoRoom:'Przykładowy opis — zmień go w panelu studia (Adresy i sale): wyposażenie, wielkość, dla kogo.'});
Object.assign(TX.en,{sub:'Music & art · Kraków',instrument:'Subject',mainInstr:'Main subject',instrs:'Subjects',
 nav_room:'Rehearsal',roomL:'Room',autoRoom:'Automatic',scopeL:'Which lessons?',scOne:'This lesson only',scFollow:'This and following ({n})',
 mvNoteL:'Message (optional)',mvNow:'Change now, without asking for confirmation',mvInfoS:'The family gets a request to confirm. Until then the lesson stays at the old time and the new time is held.',mvInfoP:'The studio will confirm. Until then the lesson stays at the old time and the new time is held for you.',
 reqSent:'Request sent — waiting for confirmation',sendReq:'Send request',e_noroom:'No free room',e_amount:'The amount can\'t be lower than the selected items',
 mvStudio:'The studio suggests a new time',mvFamily:'The family asks for a new time',andNext:'and {n} more',decline:'Decline',accept:'Accept',withdraw:'Withdraw request',waitConfirm:'Waiting for confirmation',
 mvAccepted:'New time confirmed',mvDeclined:'Request declined',mvTitle:'Requests to change the time',answerL:'Reply (optional)',st_req:'Request',
 wkWeek:'Week',wkDay:'Day · rooms',byT:'Teachers',byR:'Rooms',rehearsal:'Rehearsal',gBlock:'Busy (Google)',noRoomCol:'No room',clickRoom:'Click a free spot in a room column to book a student into that room.',noRoomsYet:'Add rooms in Addresses & rooms.',
 pSmall:'1–2 people',pGroup:'Band (3+)',capL:'Max people',noRooms:'The studio has no rehearsal rooms to rent yet.',peopleL:'How many people',
 a_room:'Room bookings',a_kids:'Students',docReg:'Studio rules',docImg:'Image consent',docHint:'Tick once the parent signs the paper document. Only the admin can change it.',signed:'signed',docImgYes:'Image: yes',docImgNo:'Image: no',
 a_places:'Addresses & rooms',addLoc:'Add address',addRoom:'Add room',placesHint:'Rooms are assigned to lessons and groups. Rooms marked “for rehearsals” are shown to families in the Rehearsal tab, with photos, description and prices.',
 rehTag:'Rehearsals',noRoomsLoc:'No rooms at this address.',inactiveLocs:'Hidden addresses',locName:'Name',locAddr:'Address',activeLoc:'Address active',activeRoom:'Room active',removeHint:'Untick to hide it. Class history stays.',
 roomName:'Room name',roomColor:'Calendar colour',roomDesc:'Description',roomDescPh:'Equipment, size, who it suits',photos:'Photos',addPhoto:'Add photos',photoDel:'Remove photo',noPhotos:'No photos',uploading:'Uploading photo…',
 roomReh:'For rent as a rehearsal room (shown to families)',priceSmall:'Price per hour, 1–2 people (zł)',priceGroup:'Price per hour, band (zł)',gcalId:'Google Calendar ID',gcalHint:'E.g. abc123@group.calendar.google.com. Share the calendar with the sync account. Empty = no sync.',
 subjects:'Subjects',subjHint:'Music and art subjects. Inactive ones are hidden when booking.',k_music:'Music',k_art:'Art',k_other:'Other',off:'off',addSubj:'Add subject',subjId:'Code (a–z, no spaces)',namePl:'Name (PL)',nameEn:'Name (EN)',nameUk:'Name (UA)',subjKind:'Kind',subjActive:'Active — open for booking',
 tColor:'Colour',tLocs:'Addresses and working hours',remAddr:'Remove address',noAddr:'No addresses — the teacher takes no bookings.',addAddr:'Add address',payL:'Revenue share',payIndiv:'Individual lessons (%)',payGroup:'Groups (%)',
 a_tstats:'Teacher pay',ts_note:'Month totals: individual lessons not cancelled (trials excluded) and groups by enrolment. Set the % in Teachers.',ts_rev:'Revenue',ts_pay:'To pay out',ts_studio:'Stays with the studio',ts_lessons:'Lessons · group classes',ts_hours:'Hours',ts_indiv:'Individual',ts_group:'Groups',ts_share:'Share',ts_done:'held',ts_sessions:'gr.',ts_paidShare:'paid',ts_total:'Total',
 recPay:'Record payment',recPayT:'New payment',p_transfer:'By transfer',topUp:'Balance top-up',payItems:'For',noItems:'No unpaid items — the payment goes to the balance.',methodL:'Method',m_transfer:'Bank transfer',m_card:'Card (terminal)',m_other:'Other',
 amountL:'Amount (zł)',payDate:'Payment date',amountHint:'Anything above the selected items goes to the family balance.',payNote:'Note',payNotePh:'E.g. transfer title',recorded:'Payment recorded',
 gcalSet:'Lessons go to the Google calendars of rooms and teachers, and events added in Google block that time here. Setup: README → Google Calendar.',
 demoRoom:'Sample description — change it in the studio panel (Addresses & rooms): equipment, size, who it suits.'});
Object.assign(TX.uk,{sub:'Музика і мистецтво · Краків',instrument:'Предмет',mainInstr:'Основний предмет',instrs:'Предмети',
 nav_room:'Репточка',roomL:'Кабінет',autoRoom:'Автоматично',scopeL:'Які уроки?',scOne:'Лише цей урок',scFollow:'Цей і наступні ({n})',
 mvNoteL:'Повідомлення (необов\'язково)',mvNow:'Змінити одразу, без запиту на підтвердження',mvInfoS:'Родина отримає запит на підтвердження. До того урок лишається в старий час, а новий час заброньовано.',mvInfoP:'Студія підтвердить зміну. До того урок лишається в старий час, а новий час заброньовано для вас.',
 reqSent:'Запит надіслано — чекаємо на підтвердження',sendReq:'Надіслати запит',e_noroom:'Немає вільного кабінету',e_amount:'Сума не може бути меншою за вибрані позиції',
 mvStudio:'Студія пропонує новий час',mvFamily:'Родина просить новий час',andNext:'і ще {n}',decline:'Відхилити',accept:'Прийняти',withdraw:'Відкликати запит',waitConfirm:'Чекає на підтвердження',
 mvAccepted:'Новий час підтверджено',mvDeclined:'Запит відхилено',mvTitle:'Запити на зміну часу',answerL:'Відповідь (необов\'язково)',st_req:'Запит',
 wkWeek:'Тиждень',wkDay:'День · кабінети',byT:'Викладачі',byR:'Кабінети',rehearsal:'Репетиція',gBlock:'Зайнято (Google)',noRoomCol:'Без кабінету',clickRoom:'Клацніть вільне місце в колонці кабінету, щоб записати учня туди.',noRoomsYet:'Додайте кабінети в «Адреси і кабінети».',
 pSmall:'1–2 особи',pGroup:'Гурт (3+)',capL:'Макс. осіб',noRooms:'Студія ще не здає кабінети для репетицій.',peopleL:'Скільки осіб',
 a_room:'Бронювання кабінетів',a_kids:'Учні',docReg:'Правила студії',docImg:'Згода на зображення',docHint:'Позначте, коли батьки підпишуть паперовий документ. Змінювати може лише адміністратор.',signed:'підписано',docImgYes:'Зображення: так',docImgNo:'Зображення: ні',
 a_places:'Адреси і кабінети',addLoc:'Додати адресу',addRoom:'Додати кабінет',placesHint:'Кабінети призначаються урокам і групам. Кабінети «для репетицій» родини бачать у вкладці «Репточка» — з фото, описом і цінами.',
 rehTag:'Репетиції',noRoomsLoc:'За цією адресою немає кабінетів.',inactiveLocs:'Приховані адреси',locName:'Назва',locAddr:'Адреса',activeLoc:'Адреса активна',activeRoom:'Кабінет активний',removeHint:'Зніміть позначку, щоб приховати. Історія занять лишається.',
 roomName:'Назва кабінету',roomColor:'Колір у календарі',roomDesc:'Опис',roomDescPh:'Обладнання, розмір, для кого',photos:'Фото',addPhoto:'Додати фото',photoDel:'Видалити фото',noPhotos:'Немає фото',uploading:'Завантаження фото…',
 roomReh:'Здається для репетицій (видно родинам)',priceSmall:'Ціна за годину, 1–2 особи (зл)',priceGroup:'Ціна за годину, гурт (зл)',gcalId:'ID календаря Google',gcalHint:'Напр. abc123@group.calendar.google.com. Календар треба надати акаунту синхронізації. Порожньо = без синхронізації.',
 subjects:'Предмети',subjHint:'Музичні та художні предмети. Неактивні не показуються під час запису.',k_music:'Музика',k_art:'Мистецтво',k_other:'Інше',off:'вимкнено',addSubj:'Додати предмет',subjId:'Код (a–z, без пробілів)',namePl:'Назва (PL)',nameEn:'Назва (EN)',nameUk:'Назва (UA)',subjKind:'Вид',subjActive:'Активний — можна записуватись',
 tColor:'Колір',tLocs:'Адреси та години роботи',remAddr:'Прибрати адресу',noAddr:'Немає адрес — викладач не приймає записів.',addAddr:'Додати адресу',payL:'Частка доходу',payIndiv:'Індивідуальні уроки (%)',payGroup:'Групи (%)',
 a_tstats:'Розрахунки',ts_note:'Нарахування за місяць: нескасовані індивідуальні уроки (без пробних) і групи за записами. Відсоток задається у вкладці «Викладачі».',ts_rev:'Дохід',ts_pay:'До виплати',ts_studio:'Лишається студії',ts_lessons:'Уроки · групові заняття',ts_hours:'Години',ts_indiv:'Індивідуальні',ts_group:'Групи',ts_share:'Частка',ts_done:'проведено',ts_sessions:'гр.',ts_paidShare:'оплачено',ts_total:'Разом',
 recPay:'Записати оплату',recPayT:'Нова оплата',p_transfer:'Переказом',topUp:'Поповнення балансу',payItems:'За що',noItems:'Немає неоплачених позицій — оплата піде на баланс.',methodL:'Спосіб оплати',m_transfer:'Переказ',m_card:'Картка (термінал)',m_other:'Інше',
 amountL:'Сума (зл)',payDate:'Дата оплати',amountHint:'Сума понад вибрані позиції піде на баланс родини.',payNote:'Нотатка',payNotePh:'Напр. призначення переказу',recorded:'Оплату записано',
 gcalSet:'Уроки потрапляють у Google-календарі кабінетів і викладачів, а події, додані в Google, блокують цей час тут. Інструкція: README → Google Calendar.',
 demoRoom:'Приклад опису — змініть його в панелі студії (Адреси і кабінети): обладнання, розмір, для кого.'});
"""
rep("const RULES_URL=", TXT + "const RULES_URL=")
rep("const KEY='gag.db.v6';", "const KEY='gag.db.v7';")

# brand
s = s.replace("GRAB A GIT", "GRAB STUDIO")

# subjects instead of fixed instruments
s = s.replace("t('i_'+", "subj(")
rep("INSTR.map(i=>chip('ins'", "activeSubj().map(x=>x.id).map(i=>chip('ins'")
rep("${INSTR.map(i=>`<option value=\"${i}\"${i===k.instrument?' selected':''}>", "${activeSubj().map(x=>x.id).map(i=>`<option value=\"${i}\"${i===k.instrument?' selected':''}>")

# group sessions carry their room
rep("status:ov.cancelled?'cancelled':'booked',orig,moved:!!ov.date});", "status:ov.cancelled?'cancelled':'booked',orig,moved:!!ov.date,roomId:g.roomId||null});")

# mappings
rep("hours:x.hours||{},bio:x.bio||''})", "hours:x.hours||{},bio:x.bio||'',locHours:x.loc_hours||{}})", 2)
rep("days:g.days||[],active:g.active})", "days:g.days||[],active:g.active,roomId:g.room_id||null})", 2)
rep("archived:!!k.archived_at})", "archived:!!k.archived_at,docImage:!!k.doc_image,docReg:!!k.doc_regulamin})")
rep("instrument:k.instrument,color:k.color})),\n   enr:(d.enrollments", "instrument:k.instrument,color:k.color,docImage:!!k.doc_image,docReg:!!k.doc_regulamin})),\n   enr:(d.enrollments")
rep("const mapLes=(l,stf)=>({cancelNote:", "const mapLes=(l,stf)=>({roomId:l.room_id||null,seriesId:l.series_id||null,cancelNote:")
rep("const mapRoom=x=>({id:x.id,", "const mapRoom=x=>({roomId:x.room_id||null,people:x.people||1,id:x.id,")
rep("method:p.method,invoice:p.invoice||false}))", "method:p.method,note:p.note||'',invoice:p.invoice||false}))")
rep("roomBusy:rbz.map(x=>({id:x.id,date:x.date,start:hm(x.start),hours:x.hours,status:'booked'})),", "roomBusy:rbz.map(x=>({roomId:x.room_id,date:x.date,start:hm(x.start),dur:x.dur||x.hours*60})),")
rep("db.busy=bu.map(b=>({id:b.id,teacherId:b.teacher_id,", "db.busy=bu.map(b=>({roomId:b.room_id||null,id:b.id,teacherId:b.teacher_id,")

# Live: v5 data + new calls
rep(" async load(){\n", " async load(){await Live.load0();await Live.loadV5()},\n async load0(){\n")
rep(" async loadTeacher(){", r""" async loadV5(){
  const role=me&&me.role,adm=role==='admin',studio=isStaffRole(role),none=Promise.resolve({data:[]}),since=new Date(Date.now()-14*864e5).toISOString();
  const r=await Promise.all([sb.from('subjects').select('*'),sb.from('locations').select('*'),sb.from('rooms').select('*'),
   sb.from('move_requests').select('*,move_items(*)').or(`status.eq.pending,decided_at.gte.${since}`).order('created_at',{ascending:false}).limit(300),
   studio?sb.from('gcal_blocks').select('*').gte('ends_at',since):none,adm?sb.from('teacher_pay').select('*'):none,adm?sb.from('gcal_calendars').select('*'):none]);
  r.forEach(x=>{if(x.error){console.warn('v5 data unavailable',x.error.message);x.data=null;x.error=null}});
  const [su,lo,ro,mv,bl,tp,gc]=r.map(x=>x.data);
  db.subjects=(su||[]).map(x=>({id:x.id,name_pl:x.name_pl,name_en:x.name_en,name_uk:x.name_uk,kind:x.kind,sort:x.sort,active:x.active}));
  db.locs=(lo||[]).map(x=>({id:x.id,name:x.name,address:x.address,sort:x.sort,active:x.active}));
  db.spaces=(ro||[]).map(x=>({id:x.id,locationId:x.location_id,name:x.name,color:x.color,description:x.description||'',photos:x.photos||[],rehearsal:x.rehearsal,priceSmall:x.price_small,priceGroup:x.price_group,capacity:x.capacity,sort:x.sort,active:x.active}));
  db.moves=(mv||[]).map(m=>({id:m.id,lessonId:m.lesson_id,scope:m.scope,byRole:m.by_role,by:m.requested_by,note:m.note||'',status:m.status,created:m.created_at,decided:m.decided_at,answer:m.answer||'',
   items:(m.move_items||[]).map(i=>({lessonId:i.lesson_id,oldDate:i.old_date,oldStart:hm(i.old_start),oldRoom:i.old_room,oldTeacher:i.old_teacher,newDate:i.new_date,newStart:hm(i.new_start),newRoom:i.new_room,newTeacher:i.new_teacher})).sort((a,b)=>a.newDate.localeCompare(b.newDate))}));
  db.blocks=(bl||[]).map(b=>({id:b.id,roomId:b.room_id,teacherId:b.teacher_id,title:b.title,start:b.starts_at,end:b.ends_at}));
  db.tpay=Object.fromEntries((tp||[]).map(x=>[x.teacher_id,{indiv:+x.pay_indiv,group:+x.pay_group}]));
  db.gcal=Object.fromEntries((gc||[]).map(x=>[x.entity+':'+x.entity_id,x.calendar_id]));
 },
 requestMove:(id,scope,date,start,room,tch,note,now)=>R('request_move',{p_lesson:id,p_scope:scope,p_date:date,p_start:start,p_room:room||null,p_teacher:tch||null,p_note:note||null,p_now:!!now}),
 decideMove:(id,acc,ans)=>R('decide_move',{p_request:id,p_accept:acc,p_answer:ans||null}),
 recordPayment:(pid,keys,method,amount,note,date)=>R('record_payment',{p_parent:pid,p_keys:keys,p_method:method,p_amount:amount,p_note:note||null,p_date:date}),
 setDocs:(kid,row)=>T(sb.from('kids').update(row).eq('id',kid)),
 saveLoc:(id,x)=>id==='new'?T(sb.from('locations').insert(x)):T(sb.from('locations').update(x).eq('id',id)),
 setGcal:(e,id,cal)=>cal?T(sb.from('gcal_calendars').upsert({entity:e,entity_id:id,calendar_id:cal})):T(sb.from('gcal_calendars').delete().eq('entity',e).eq('entity_id',id)),
 async saveSpace(id,x,gcal){
  const row={location_id:x.locationId,name:x.name,color:x.color,description:x.description,photos:x.photos,rehearsal:x.rehearsal,price_small:x.priceSmall,price_group:x.priceGroup,capacity:x.capacity,active:x.active,sort:x.sort};
  let rid=id;if(id==='new'){const d=await T(sb.from('rooms').insert(row).select('id').single());rid=d.id}else await T(sb.from('rooms').update(row).eq('id',id));
  if(gcal!==undefined)await Live.setGcal('room',rid,gcal);
 },
 saveSubj:(id,x)=>id==='new'?T(sb.from('subjects').insert(x)):T(sb.from('subjects').update(x).eq('id',id)),
 async saveTeacher5(id,x,pay,gcal){
  await T(sb.from('teachers').update({name:x.name,instr:x.instr,loc_hours:x.locHours,hours:x.hours,bio:x.bio,color:x.color}).eq('id',id));
  if(pay)await T(sb.from('teacher_pay').upsert({teacher_id:id,pay_indiv:pay.indiv,pay_group:pay.group}));
  if(gcal!==undefined)await Live.setGcal('teacher',id,gcal);
 },
 async loadTeacher(){""")
rep(" book:(kid,tch,ins,dur,start,dates,trial)=>R('book_lessons',{p_kid:kid,p_teacher:tch,p_instrument:ins,p_dur:dur,p_start:start,p_dates:dates,...(trial?{p_trial:true}:{})}),",
    " book:(kid,tch,ins,dur,start,dates,trial,room)=>R('book_lessons',{p_kid:kid,p_teacher:tch,p_instrument:ins,p_dur:dur,p_start:start,p_dates:dates,...(trial?{p_trial:true}:{}),...(room?{p_room:room}:{})}),")
rep(" bookRoom:x=>R('book_room',{p_date:x.date,p_start:x.start,p_hours:x.hours,p_promo:x.promo||'',p_band:x.band||''}),",
    " bookRoom:x=>R('book_room',{p_room:x.roomId,p_date:x.date,p_start:x.start,p_hours:x.hours,p_people:x.people,p_band:x.band||''}),")
drop_line(" move:(id,date,start,tch)=>R('move_lesson'")
rep(" cancel:(id,note)=>R('cancel_lesson',{p_id:id,...(note?{p_note:note}:{})}),",
    " cancel:(id,note,scope)=>R('cancel_lesson',{p_id:id,...(note?{p_note:note}:{}),...(scope&&scope!=='one'?{p_scope:scope}:{})}),")
rep("price:g.price,days:g.days,active:g.active};return id==='new'", "price:g.price,days:g.days,active:g.active,room_id:g.roomId||null};return id==='new'")

# errors
rep("['trial only','e_trial'],", "['trial only','e_trial'],['no free room','e_noroom'],['room taken','e_slot'],['another address','e_addr'],['amount is lower','e_amount'],['request is closed','mvClosed'],['only the studio','e_studio'],")
rep("Object.assign(TX.pl,{cnoteL:", "Object.assign(TX.pl,{e_addr:'Sala jest pod innym adresem',mvClosed:'Ta prośba jest już zamknięta',e_studio:'Salę wybiera studio',cnoteL:")
rep("Object.assign(TX.en,{cnoteL:", "Object.assign(TX.en,{e_addr:'The room is at another address',mvClosed:'This request is already closed',e_studio:'The studio picks rooms',cnoteL:")
rep("Object.assign(TX.uk,{cnoteL:", "Object.assign(TX.uk,{e_addr:'Кабінет за іншою адресою',mvClosed:'Цей запит уже закрито',e_studio:'Кабінет обирає студія',cnoteL:")

# icons
rep("Object.assign(IC,{a_room:IC.room,", "IC.pin='<path d=\"M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/>';IC.swap='<path d=\"M7 4 3 8l4 4M3 8h13M17 20l4-4-4-4M21 16H8\"/>';IC.lock='<rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path d=\"M8 11V8a4 4 0 0 1 8 0v3\"/>';IC.kid='<circle cx=\"12\" cy=\"7\" r=\"4\"/><path d=\"M5 21v-1a7 7 0 0 1 14 0v1\"/>';IC.coins='<ellipse cx=\"9\" cy=\"7\" rx=\"6\" ry=\"3\"/><path d=\"M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M9 15v2c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3\"/>';\n"
    "Object.assign(IC,{room:IC.room,a_kids:IC.kid,a_places:IC.pin,a_tstats:IC.coins,a_room:IC.room,")

# admin navigation
rep("const nav=isTeacher()?['t_today','a_week','t_students','a_news']:canMoney()?['a_dash','a_week','a_groups','a_room','a_fam','a_news','a_pays','a_stats','a_teach','a_set']:['a_dash','a_week','a_groups','a_room','a_fam','a_news','a_teach'];",
    "const nav=isTeacher()?['t_today','a_week','t_students','a_news']:canMoney()?['a_dash','a_week','a_kids','a_fam','a_groups','a_room','a_pays','a_tstats','a_news','a_stats','a_teach','a_places','a_set']:['a_dash','a_week','a_kids','a_fam','a_groups','a_room','a_news','a_teach'];")
rep("a_teach:aTeach,a_set:aSet,t_today:tToday,t_students:tStudents};", "a_teach:aTeach,a_set:aSet,t_today:tToday,t_students:tStudents,a_kids:aKids,a_places:aPlaces,a_tstats:aTStats};")

# lists: room names, pending badge, request panels
rep("<b>${t('room')}${x.band?' · '+esc(x.band):''}</b>", "<b>${esc(spaceOf(x.roomId)?.name||t('room'))}${x.band?' · '+esc(x.band):''}</b>")
rep("title:t('room')+(r.band?' · '+r.band:'')", "title:(spaceOf(r.roomId)?.name||t('room'))+(r.band?' · '+r.band:'')")
rep(" if(!isGrp(x)&&!isRoom(x)&&x.trial&&x.status==='booked')", " if(!isGrp(x)&&!isRoom(x)&&x.status==='booked'&&moveFor(x.id))return `<span class=\"bd req\">${ic('swap',13)} ${t('st_req')}</span>`;\n if(!isGrp(x)&&!isRoom(x)&&x.trial&&x.status==='booked')")
rep(" return `${cons}<div class=\"cards\">", " return `${cons}${movesPanel()}<div class=\"cards\">")
rep("<dd>ul. Friedleina 3/1a, Kraków</dd></dl>${noteBox(db.snotes[sid])}", "<dd>${gplace(g)}</dd></dl>${noteBox(db.snotes[sid])}")
rep("<p style=\"margin:0 0 10px\">ul. Friedleina 3/1a, 30-009 Kraków<br>", "<p style=\"margin:0 0 10px\">${LOCS().map(L=>esc(L.address)).join('<br>')||'ul. Friedleina 3/1a, 30-009 Kraków'}<br>")
s = re.sub(r"(function aDash\(\)\{\n(?:.*\n)*?\s*return abar\([^\n]*?\)\+)", lambda m: m.group(1) + "movesPanel()+", s, count=1)
rep(" return abar(cap(fLong(pd(k))),`<button class=\"btn ghost\" data-a=\"tday:0\">", " return movesPanel()+abar(cap(fLong(pd(k))),`<button class=\"btn ghost\" data-a=\"tday:0\">")
rep("<span class=\"bd ${p.photo?'ok':'mute'}\">${p.photo?t('photoYes'):t('photoNo')}</span>", "<span class=\"bd ${k.docImage?'ok':'mute'}\">${k.docImage?t('docImgYes'):t('docImgNo')}</span>", 2)

# registration/profile: photo consent is now the paper one (admin)
rep("<label class=\"cons\"><input type=\"checkbox\" name=\"photo\" id=\"a-photo\"><span>${t('photoL')}</span></label>", "")
rep(" <label class=\"cons\"><input type=\"checkbox\" name=\"photo\"${me.photo?' checked':''}><span>${t('photoL')}</span></label>", "")
rep("const rodo=!me.rodo&&!!v.rodo,photo=!!v.photo;", "const rodo=!me.rodo&&!!v.rodo,photo=!!me.photo;")

# booking sheet: room + scope + message
rep(" if(o.edit){const l=lesson(o.edit);Object.assign(bk,{kidId:l.kidId,instrument:l.instrument,teacherId:l.teacherId,dur:l.dur,date:l.date>=todayK()?l.date:todayK(),editId:l.id})}",
    " if(o.edit){const l=lesson(o.edit);Object.assign(bk,{kidId:l.kidId,instrument:l.instrument,teacherId:l.teacherId,dur:l.dur,date:l.date>=todayK()?l.date:todayK(),editId:l.id,scope:'one',note:'',now:false,exIds:[l.id],room:isStudio()?l.roomId||null:null,want:l.start})}\n if(o.room)bk.room=o.room;")
rep("const sl=(te?slots(te.id,bk.date,bk.dur,bk.kidId,bk.editId):[])", "const sl=(te?slots(te.id,bk.date,bk.dur,bk.kidId,bk.exIds||bk.editId):[])")
rep(" <fieldset><legend>${t('time')} · ${esc(fLong(pd(bk.date)))}</legend>${sl.length?`<div class=\"chips tms\">${sl.map(s=>chip('bt',s,s,s===bk.start)).join('')}</div>`:`<p class=\"note\">${t('noSlots')}</p>`}</fieldset>",
    " <fieldset><legend>${t('time')} · ${esc(fLong(pd(bk.date)))}</legend>${sl.length?`<div class=\"chips tms\">${sl.map(s=>chip('bt',s,s,s===bk.start)).join('')}</div>`:`<p class=\"note\">${t('noSlots')}</p>`}</fieldset>\n ${locBlock()}${ed?moveExtras():''}")
rep("${ed?t('saveNew'):t('confirmBook')}</button></footer>`;", "${ed?(bk.now?t('saveNew'):t('sendReq')):t('confirmBook')}</button></footer>`;")

# insert module
mod = (R/'build/v5_module.js').read_text()
rep("/* ================= actions ================= */", mod + "\n/* ================= actions ================= */")

# actions
rep(" bmode:m=>{bk.mode=m;if(m==='room'){openRoom(true);return}renderBook()},", " bmode:m=>{bk.mode=m;if(m==='room'){openRoom(null,true);return}renderBook()},")
rep(" roomnew:()=>openRoom(false),", r""" roomnew:id=>openRoom(id||null,false),
 rroom:id=>{rm.roomId=id;rm.start=null;reRoom()},
 rppl:d=>{rm.people+=+d;reRoom()},
 broom:id=>{bk.room=id||null;renderBook()},
 bscope:sc=>{bk.scope=sc;bk.exIds=moveSet(lesson(bk.editId),sc).map(x=>x.id);renderBook()},
 cscope:sc=>{const id=sh.querySelector('[data-a^="docancel:"]')?.dataset.a.split(':')[1];S.cnote=$('#cnote')?.value||'';S.cscope=sc;if(id)openLesson(id,'cancel')},
 mvyes:id=>decideMove(id,true,''),
 mvno:id=>openDecide(id),
 mvdo:id=>decideMove(id,false,($('#mvans')?.value||'').trim()),
 wview:v=>{S.wview=v;render()},
 wby:v=>{S.wby=v;render()},
 rf:id=>{S.rf=id;render()},
 dday:d=>{S.dsel=+d===0?todayK():ymd(addD(pd(S.dsel||todayK()),+d));render()},
 rslot:(rid,e,el)=>{if(e.target!==el||isTeacher())return;const r=el.getBoundingClientRect(),m=8*60+Math.round((e.clientY-r.top)/48*60/15)*15,sp=spaceOf(rid);
  const te=db.teachers.find(x=>dayHours(x,S.dsel||todayK()).some(h=>h.loc===sp.locationId&&m>=h.from*60&&m<h.to*60));
  openBook({date:S.dsel||todayK(),start:fromMin(Math.min(m,21*60)),teacherId:te?te.id:undefined,room:rid})},
 locedit:id=>openLocForm(id),
 roomedit:(a)=>{const [id,loc]=a.split(':');openRoomForm(id,loc)},
 phdel:i=>{S.photos.splice(+i,1);const b=$('#phs');if(b)b.innerHTML=photoEdit()},
 subjedit:id=>openSubjForm(id),
 tlocadd:tid=>{const f=$('#ft-'+tid),sel=$('#tl-'+tid);if(!f||!sel)return;const x=teacher(tid);x.locHours=readLocHours(Object.fromEntries(new FormData(f)),tid);S.tlocs[tid]=[...S.tlocs[tid],sel.value];x.locHours[sel.value]={};render()},
 tlocdel:(a)=>{const [tid,lid]=a.split(':'),f=$('#ft-'+tid),x=teacher(tid);x.locHours=readLocHours(Object.fromEntries(new FormData(f)),tid);delete x.locHours[lid];S.tlocs[tid]=S.tlocs[tid].filter(v=>v!==lid);render()},
 tsm:d=>{S.tsM=(S.tsM||0)+ +d;render()},
 recpay:pid=>openRecPay(pid||null),""")
rep(" reset:v=>{if(v==='ask')S.reset=true;else if(v==='no')S.reset=false;else{db=seed();save();", " reset:v=>{if(v==='ask')S.reset=true;else if(v==='no')S.reset=false;else{db=seed();upgradeV5();save();")

# listeners
rep(" if(el.dataset&&el.dataset.trial!==undefined&&bk){bk.trial=el.checked;renderBook();return}",
    r""" if(el.dataset&&el.dataset.trial!==undefined&&bk){bk.trial=el.checked;renderBook();return}
 if(el.dataset&&el.dataset.bknow!==undefined&&bk){bk.now=el.checked;renderBook();return}
 if(el.dataset&&el.dataset.doc){const [id,f]=el.dataset.doc.split(':');setDoc(id,f,el.checked);return}
 if(el.dataset&&el.dataset.rp!==undefined){S.rp=el.value;openRecPay(el.value);return}
 if(el.dataset&&el.dataset.amt!==undefined){rpSum(false);return}
 if(el.dataset&&el.dataset.photo!==undefined){addPhotos(el.files);el.value='';return}""")
rep("document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.rm&&rm){rm[e.target.dataset.rm]=e.target.value;roomTotals();return}if(e.target.dataset&&e.target.dataset.q!==undefined){S.q=e.target.value;const w=$('#famt');if(w)w.innerHTML=famTable()}});",
    "document.addEventListener('input',e=>{const d=e.target.dataset||{};if(d.rm&&rm){rm[d.rm]=e.target.value;return}if(d.bk&&bk){bk[d.bk]=e.target.value;return}if(d.q!==undefined){S.q=e.target.value;const w=$('#famt');if(w){w.innerHTML=famTable();return}if(S.aview==='a_kids'){const p=e.target.selectionStart;render();const q=$('#q');if(q){q.focus();q.setSelectionRange(p,p)}}}});")

# submit handlers
rep(""" if(f.dataset.tid&&LIVE){
  const ins=INSTR.filter(i=>v['in_'+i]),hours={};DAYS.forEach(d=>{const a=+v['f'+d],b=+v['t'+d];if(v['on'+d]&&b>a)hours[d]=[a,b]});
  const x=teacher(f.dataset.tid);liveDo(()=>Live.saveTeacher(x.id,{name:(v.name||'').trim()||x.name,instr:ins.length?ins:x.instr,hours,bio:(v.bio||'').trim()}),t('saved'),()=>{});return;
 }
 if(f.dataset.tid){
  const x=teacher(f.dataset.tid);x.name=(v.name||'').trim()||x.name;
  const ins=INSTR.filter(i=>v['in_'+i]);if(ins.length)x.instr=ins;
  x.hours={};DAYS.forEach(d=>{const a=+v['f'+d],b=+v['t'+d];if(v['on'+d]&&b>a)x.hours[d]=[a,b]});
  x.bio=(v.bio||'').trim();save();toast(t('saved'));render();
 }""", r""" if(f.dataset.tid&&f.id.startsWith('ft-')){
  const x=teacher(f.dataset.tid),ins=subjects().map(z=>z.id).filter(i=>v['in_'+i]),lh=readLocHours(v,x.id);
  const data={name:(v.name||'').trim()||x.name,instr:ins.length?ins:x.instr,locHours:lh,hours:Object.values(lh)[0]||{},bio:(v.bio||'').trim(),color:v.color||x.color};
  const pay=isAdmin()?{indiv:Math.min(100,Math.max(0,+v.payIndiv||0)),group:Math.min(100,Math.max(0,+v.payGroup||0))}:null,gcal=isAdmin()?(v.gcal||'').trim():undefined;
  track('teacher_saved');
  if(LIVE){liveDo(()=>Live.saveTeacher5(x.id,data,pay,gcal),t('saved'),()=>{S.tlocs[x.id]=null});return}
  Object.assign(x,data);if(pay)db.tpay[x.id]=pay;if(gcal!==undefined){if(gcal)db.gcal['teacher:'+x.id]=gcal;else delete db.gcal['teacher:'+x.id]}
  S.tlocs[x.id]=null;save();toast(t('saved'));render();return;
 }
 if(f.id==='floc'){
  const id=f.dataset.id,d={name:(v.name||'').trim(),address:(v.address||'').trim(),active:id==='new'?true:!!v.active};if(!d.name){toast(t('errFill'));return}
  if(LIVE){liveDo(()=>Live.saveLoc(id,id==='new'?{...d,sort:(db.locs||[]).length+1}:d),t('saved'));return}
  if(id==='new')db.locs.push({id:uid(),...d,sort:db.locs.length+1});else Object.assign(locOf(id),d);save();closeSheet();toast(t('saved'));render();return;
 }
 if(f.id==='froom'){
  const id=f.dataset.id,o=id==='new'?null:spaceOf(id);
  const d={locationId:v.locationId,name:(v.name||'').trim(),color:v.color||'#56607a',description:(v.description||'').trim(),photos:[...(S.photos||[])],rehearsal:!!v.rehearsal,priceSmall:Math.max(0,+v.priceSmall||0),priceGroup:Math.max(0,+v.priceGroup||0),capacity:Math.max(1,+v.capacity||1),active:id==='new'?true:!!v.active,sort:o?o.sort:spacesAt(v.locationId).length+1};
  if(!d.name){toast(t('errFill'));return}const gcal=isAdmin()?(v.gcal||'').trim():undefined;track('room_saved');
  if(LIVE){liveDo(()=>Live.saveSpace(id,d,gcal),t('saved'));return}
  let rid=id;if(id==='new'){rid=uid();db.spaces.push({id:rid,...d})}else Object.assign(o,d);
  if(gcal!==undefined){if(gcal)db.gcal['room:'+rid]=gcal;else delete db.gcal['room:'+rid]}
  save();closeSheet();toast(t('saved'));render();return;
 }
 if(f.id==='fsubj'){
  const id=f.dataset.id,d={name_pl:(v.name_pl||'').trim(),name_en:(v.name_en||'').trim(),name_uk:(v.name_uk||'').trim(),kind:v.kind,active:!!v.active};
  const nid=id==='new'?(v.id||'').trim().toLowerCase():id;if(!d.name_pl||!/^[a-z0-9_-]{2,30}$/.test(nid)){toast(t('errFill'));return}
  if(id==='new'&&subjects().some(z=>z.id===nid)){toast(t('errExists'));return}
  if(LIVE){liveDo(()=>Live.saveSubj(id,id==='new'?{id:nid,...d,sort:subjects().length+1}:d),t('saved'));return}
  if(!db.subjects||!db.subjects.length)db.subjects=SUBJ0.slice();
  if(id==='new')db.subjects.push({id:nid,...d,sort:db.subjects.length+1});else Object.assign(db.subjects.find(z=>z.id===id),d);
  save();closeSheet();toast(t('saved'));render();return;
 }
 if(f.id==='fpay'){recordPay(v);return}""")
rep("price:Math.max(0,+v.price||0),days,active:!!v.active};", "price:Math.max(0,+v.price||0),days,active:!!v.active,roomId:v.roomId||null};")

# local demo upgrade on start
rep("if(LIVE){render();liveBoot()}else render();", "if(LIVE){render();liveBoot()}else{upgradeV5();save();render()}")
P.write_text(s)
print('patched')
