{
/* ================= helpers ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const toMin=s=>{const[h,m]=s.split(':').map(Number);return h*60+m};
const fromMin=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const dtOf=l=>{const d=pd(l.date),m=toMin(l.start);d.setHours(Math.floor(m/60),m%60);return d};
const cmp=(a,b)=>(a.date+a.start).localeCompare(b.date+b.start);
const uid=()=>Math.random().toString(36).slice(2,10);
const hash=s=>{let x=5381;for(const c of s)x=((x*33)^c.charCodeAt(0))>>>0;return x.toString(36)};
const todayK=()=>ymd(new Date());
const curM=()=>todayK().slice(0,7);
const addM=(mk,n)=>{const d=new Date(+mk.slice(0,4),+mk.slice(5)-1+n,1);return ymd(d).slice(0,7)};
const mEnd=mk=>ymd(new Date(+mk.slice(0,4),+mk.slice(5),0));
const monthsBetween=(a,b)=>{const o=[];let m=a;while(m<=b&&o.length<60){o.push(m);m=addM(m,1)}return o};
const monday=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());return addD(x,-((x.getDay()+6)%7))};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const INSTR=['piano','violin','guitar','ukulele','drums','vocal'];
const KC=['#3b7dd8','#ef7d2c','#9b4dca','#169e86','#d03d7a','#7b8f22'];
const TCOL=['#2e8a62','#d2622a','#8a4fb8','#2f7fb0','#b23a5c','#7a6a2a'];
const DAYS=[1,2,3,4,5,6,0];
/* ================= backend =================
   With GAG_CONFIG (config.js) the app talks to Supabase; without it, it runs as a self-contained demo. */
const CFG=window.GAG_CONFIG||{};
const LIVE=!!(CFG.supabaseUrl&&CFG.supabaseKey&&window.supabase);
const SLUG=(()=>{let q='',last='';try{q=new URLSearchParams(location.search).get('s')||'';last=JSON.parse(localStorage.getItem('gag.studio')||'""')||''}catch(e){}
 const v=String(q||last||CFG.defaultStudio||'grab').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,31)||'grab';
 if(q)try{localStorage.setItem('gag.studio',JSON.stringify(v))}catch(e){}
 return v})();
const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey,{global:{headers:{'x-studio':SLUG}}}):null;
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* ================= texts ================= */
const TX={
pl:{heroT:'Kalendarz lekcji',heroS:'Zapisuj dziecko na lekcje i do grup, przekładaj i odwołuj zajęcia, płać za lekcję albo za cały miesiąc.',f1:'Wszystkie zajęcia dzieci w jednym kalendarzu',f2:'Lekcje indywidualne i zajęcia grupowe',f3:'Płatność online za lekcję lub miesiąc z góry',sub:'Szkoła muzyczna · Kraków',
login:'Logowanie',reg:'Nowe konto',email:'E-mail',pass:'Hasło',name:'Imię i nazwisko',phone:'Telefon',doLogin:'Zaloguj się',doReg:'Załóż konto',demo:'Albo zobacz wersję demo:',demoP:'Wejdź jako rodzic (demo)',demoNote:'Prototyp: konta i rezerwacje zapisują się tylko w tej przeglądarce. Rodziny, lekcje i ceny grup w demo są przykładowe.',errFill:'Uzupełnij wszystkie pola.',errExists:'Konto z tym adresem już istnieje.',errBad:'Nieprawidłowy e-mail lub hasło.',isAdmin:'To konto administratora. Panel studia ma osobny adres.',notAdmin:'To konto nie ma dostępu do panelu studia.',
adm:'Panel studia',admT:'Logowanie do panelu',admDemo:'Wejdź jako administrator (demo)',admNote:'Panel tylko dla właściciela i nauczycieli studia.',
nav_cal:'Kalendarz',nav_pay:'Płatności',nav_teach:'Zajęcia',nav_prof:'Profil',
c_next:'Najbliższe zajęcia',c_due:'Do zapłaty',c_ahead:'Opłacone z góry',noNext:'Brak zaplanowanych',
today:'Dziś',noLessons:'Brak zajęć w tym dniu.',bookDay:'Zapisz na ten dzień',book:'Zapisz na zajęcia',allPaid:'wszystko opłacone',legPaid:'opłacone',legUnpaid:'do zapłaty',all:'Wszyscy',
st_paid:'Opłacona',st_unpaid:'Do zapłaty',st_cancelled:'Odwołana',st_late:'Odwołana < {h} h',st_absent:'Nieobecność',st_subPaid:'Abonament opłacony',st_subDue:'Abonament do zapłaty',
indiv:'Lekcja indywidualna',groupT:'Zajęcia grupowe',grpHint:'Grupy działają w abonamencie miesięcznym, zwykle 2 razy w tygodniu. Nieobecność nie zmniejsza opłaty. Zajęcia w parze płaci się za każde spotkanie.',
who:'Uczeń',instrument:'Instrument',teacher:'Nauczyciel',length:'Długość',day:'Dzień',time:'Godzina',repeat:'Powtarzanie',rep_once:'Jednorazowo',rep_month:'Co tydzień do końca miesiąca',rep_4:'Co tydzień, 4 razy',rep_8:'Co tydzień, 8 razy',noSlots:'Nauczyciel nie ma wolnych terminów tego dnia. Wybierz inny dzień.',confirmBook:'Zapisz',total:'Razem',reschedule:'Przełóż',saveNew:'Zapisz nowy termin',
group:'Grupa',startFrom:'Od miesiąca',join:'Zapisz do grupy',joined:'Zapisano do grupy',full:'Brak miejsc',inGroup:'Już w grupie',free:'wolne',perMonth:'/ mies.',perSes:'/ zajęcia',noGroups:'Brak aktywnych grup.',
booked:'Zapisano',skipped:'pominięto zajęte terminy',moved:'Lekcja przełożona',cancelledT:'Zajęcia odwołane',
when:'Termin',price:'Cena',place:'Miejsce',family:'Rodzina',pay:'Zapłać',cancel:'Odwołaj',close:'Zamknij',keep:'Nie, zostaw',confirmCancel:'Tak, odwołaj',cancelFree:'Do lekcji zostało ponad {h} godzin, więc odwołanie jest bezpłatne.',cancelLate:'Do lekcji zostało mniej niż {h} godzin. Zgodnie z regulaminem studia lekcja zostanie policzona.',cancelTeacher:'Odwołanie przez studio jest bezpłatne dla rodziny. Nowy termin ustawisz przyciskiem Przełóż.',creditNote:'Opłata wróci na saldo rodziny i pomniejszy następną płatność.',lateNote:'Do lekcji zostało mniej niż {h} h, więc nie da się jej już przełożyć.',markCash:'Opłacona gotówką',studioCancel:'Odwołaj (studio)',
absent:'Zgłoś nieobecność',absentUndo:'Cofnij nieobecność',absentNote:'Nauczyciel będzie wiedział, że dziecka nie będzie. Nieobecność nie zmniejsza abonamentu.',absentSaved:'Nieobecność zgłoszona',leave:'Wypisz z grupy',leaveQ:'Uczeń zostanie wypisany z końcem bieżącego miesiąca. Do tego czasu zajęcia trwają.',left:'Wypisano z grupy',paySub:'Zapłać abonament',
dueTitle:'Do zapłaty teraz',dueHint:'Zajęcia z bieżącego miesiąca i zaległe. Opłatę miesięczną wnosimy do {d}. dnia miesiąca.',aheadTitle:'Opłać z góry',aheadHint:'Zaznacz pozycje do opłacenia. Zalecamy 4 lub 8 lekcji indywidualnych w miesiącu.',noAhead:'Brak zaplanowanych zajęć w tym miesiącu.',bookMore:'Zaplanuj zajęcia',rental:'Wypożyczenie instrumentu (miesiąc)',credit:'Saldo',history:'Historia płatności',noHistory:'Brak płatności.',h_date:'Data',h_desc:'Za co',h_sum:'Kwota',h_method:'Metoda',h_inv:'Faktura',invAsk:'Poproś',invReq:'Wysłano prośbę',invIssued:'Wystawiona',m_stripe_test:'Karta (test)',m_stripe:'Karta',m_cash:'Gotówka',checkout:'Płatność',stripeNote:'To zaślepka Stripe Checkout. Po uruchomieniu Stripe przycisk przekieruje na bezpieczną stronę płatności (karta, BLIK, Przelewy24), a zajęcia oznaczą się jako opłacone automatycznie.',paySim:'Zapłać (symulacja)',processing:'Przetwarzanie…',paidOk:'Płatność przyjęta',allPaidMsg:'Wszystko opłacone. Dziękujemy!',plusRent:'wypożyczenie',subT:'Abonament',
teachers:'Nauczyciele',teachHint:'Godziny pracy ustawia studio.',bookWith:'Zapisz się',groupsT:'Grupy',
bio_anna:'Założycielka studia. Gra na skrzypcach, pianinie, gitarze i ukulele; uczy dzieci, młodzież i dorosłych w ich własnym tempie.',bio_ed:'Perkusista z ponad 15-letnim stażem, uczy od 5 lat. Stawia na praktykę i dobrą atmosferę.',bio_sofiia:'Wokalistka z ponad 15-letnim doświadczeniem: oddech, intonacja, dykcja i praca z tremą.',
myData:'Moje dane',save:'Zapisz',saved:'Zapisano',lang:'Język',kids:'Uczniowie',kidsHint:'Dziecko albo Ty sam. Każdy uczeń ma swój kolor w kalendarzu.',addKid:'Dodaj ucznia',kidName:'Imię',year:'Rok urodzenia',mainInstr:'Główny instrument',color:'Kolor',edit:'Edytuj',logout:'Wyloguj',rules:'Najważniejsze zasady',r1:'Lekcję indywidualną można bezpłatnie odwołać najpóźniej {h} h wcześniej.',r2:'Opłata miesięczna do {d}. dnia miesiąca, jednorazowa najpóźniej w dniu zajęć.',r3:'Grupy: abonament miesięczny, nieobecność nie zmniejsza opłaty.',r4:'Fakturę wystawiamy na życzenie.',needKid:'Najpierw dodaj ucznia w profilu.',min:'min',
a_dash:'Dziś',a_week:'Kalendarz',a_groups:'Grupy',a_fam:'Rodziny',a_pays:'Płatności',a_teach:'Nauczyciele',a_set:'Ustawienia',
k_today:'Zajęcia dziś',k_week:'Zajęcia w tym tygodniu',k_rev:'Wpłaty w tym miesiącu',k_due:'Do zapłaty (wszyscy)',k_over:'Rodziny po terminie',
at_over:'Zaległe płatności',at_late:'Odwołania < {h} h w tym miesiącu',at_new:'Nowe konta (14 dni)',at_inv:'Prośby o fakturę',at_abs:'Zgłoszone nieobecności (7 dni)',none:'Brak',overdue:'po terminie',noToday:'Brak zajęć.',
clickSlot:'Kliknij wolne miejsce w siatce, aby zapisać ucznia. Kropka = nieopłacona lekcja, paski = grupa.',
search:'Szukaj rodziny lub ucznia',since:'Konto od',contact:'Kontakt',upcoming:'Najbliższe zajęcia',unpaidL:'Nieopłacone',bookFor:'Zapisz na zajęcia',cashAll:'Przyjmij gotówkę',f_kids:'Uczniowie',f_month:'Zajęcia w mies.',f_due:'Do zapłaty',
p_total:'Wpłaty',p_card:'Kartą',p_cash:'Gotówką',p_out:'Zaległości (bieżące)',copyCsv:'Kopiuj CSV',copied:'Skopiowano do schowka',copyFail:'Nie udało się skopiować',debtors:'Dłużnicy',noPays:'Brak wpłat w tym miesiącu.',
hours:'Godziny pracy',instrs:'Instrumenty',bio:'Opis dla rodziców',addTeacher:'Dodaj nauczyciela',tName:'Imię i nazwisko',
newGroup:'Nowa grupa',gName:'Nazwa grupy',capN:'Liczba miejsc',billing:'Rozliczenie',billMonth:'Abonament miesięczny',billLesson:'Za każde zajęcia (np. w parze)',gPrice:'Cena, zł',schedule:'Terminy w tygodniu',members:'Uczestnicy',addMember:'Dodaj',noMembers:'Brak uczestników.',active:'Aktywna (widoczna dla rodziców)',moveS:'Przenieś zajęcia',cancelS:'Odwołaj zajęcia',restoreS:'Przywróć zajęcia',newDate:'Nowa data',newTime:'Nowa godzina',movedS:'Zajęcia przeniesione',movedFrom:'przeniesione z',gPriceNote:'Ceny grup są przykładowe; ustawia je studio. Zajęcia w parze: 50 zł / osoba (cennik studia).',grpCancelNote:'Odwołanie zajęć grupowych: w zajęciach płatnych za spotkanie opłata wraca na saldo rodzin; w abonamencie ustal termin zastępczy przyciskiem Przenieś.',memberSince:'od',memberTo:'do',
s_prices:'Cennik lekcji indywidualnych',s_rules:'Zasady',s_cancel:'Bezpłatne odwołanie (godzin przed lekcją)',s_due:'Termin opłaty miesięcznej (dzień miesiąca)',s_rent:'Wypożyczenie instrumentu, zł / mies.',s_lesson:'Lekcja {n} min, zł',s_pricesNote:'Nowe ceny dotyczą nowych rezerwacji. Ceny grup ustawiasz w zakładce Grupy.',s_demo:'Dane demo',s_reset:'Przywróć dane demo',s_resetQ:'Usunąć wszystkie zmiany w tej przeglądarce i wczytać dane demo?',yes:'Tak, przywróć',no:'Nie',
i_piano:'Pianino',i_violin:'Skrzypce',i_guitar:'Gitara',i_ukulele:'Ukulele',i_drums:'Perkusja',i_vocal:'Wokal',loading:'Ładowanie…',forgot:'Nie pamiętasz hasła?',resetSent:'Wysłaliśmy link do zmiany hasła na Twój e-mail.',newPass:'Ustaw nowe hasło',setPass:'Zapisz hasło',passChanged:'Hasło zmienione',confirmEmail:'Sprawdź skrzynkę: wysłaliśmy link potwierdzający konto. Po kliknięciu zaloguj się tutaj.',goPay:'Przejdź do płatności',stripeLive:'Zapłacisz na bezpiecznej stronie Stripe: karta, BLIK lub Przelewy24.',e_slot:'Ten termin jest już zajęty. Wybierz inny.',e_paid:'Ta pozycja jest już opłacona.',e_pass:'Hasło musi mieć co najmniej 8 znaków.',e_rate:'Za dużo prób. Spróbuj za chwilę.',offline:'Brak połączenia z serwerem.',e_generic:'Coś poszło nie tak',ob_title:'Witaj w GRAB STUDIO!',ob_text:'Trzy kroki i gotowe. Zajmie to minutę.',ob_s1:'Dodaj ucznia',ob_s1d:'Dziecko albo Ty sam: imię, rok urodzenia i instrument.',ob_s2:'Zapisz na zajęcia',ob_s2d:'Lekcja indywidualna u wybranego nauczyciela albo grupa z abonamentem.',ob_s3:'Opłać online',ob_s3d:'Za lekcję lub za cały miesiąc z góry. Wszystko widać w zakładce Płatności.',addDay:'Dodaj kolejny dzień w tygodniu',termsHint:'Wybrane terminy zapiszemy razem. Powtarzanie dotyczy każdego z nich.',kidDel:'Usuń ucznia',kidDelQ:'Uczeń zniknie z konta. Przyszłe lekcje odwołamy: ponad {h} h wcześniej bezpłatnie, a opłacone wrócą na saldo; lekcje za mniej niż {h} h zostają. Udział w grupach kończy się z końcem miesiąca. Historia płatności zostaje.',kidDelLessons:'Zaplanowane lekcje',kidRemoved:'Uczeń usunięty',newsAll:'Wszystkie aktualności',newsNew:'Nowa wiadomość',noNews:'Brak aktualności.',a_news:'Aktualności',a_stats:'Analityka',newsTitle:'Tytuł',newsBody:'Treść',pinned:'Przypnij na górze',published:'Opublikowana (widoczna dla rodziców)',draft:'szkic',delete:'Usuń',delQ:'Usunąć tę wiadomość? Tego nie da się cofnąć.',team:'Zespół',teamHint:'Osoba musi najpierw założyć konto w aplikacji. Obsługa widzi kalendarz, grupy, rodziny i aktualności, ale nie widzi cen, płatności ani sald.',role:'Rola',role_parent:'Rodzic',role_staff:'Obsługa',role_admin:'Administrator',setRole:'Nadaj rolę',admDemoStaff:'Wejdź jako obsługa (demo)',emailOk:'Konto potwierdzone. Witamy!',noAccount:'Nie ma konta z tym adresem.',ownRole:'Nie możesz odebrać sobie roli administratora.',s_note:'Dane z ostatnich 30 dni.',s_active:'Aktywni użytkownicy (7 dni)',s_events:'Zdarzenia (7 dni)',s_errors:'Błędy (7 dni)',s_payments:'Płatności (30 dni)',s_funnel:'Lejek rodziców',f_acc:'Konto',f_kid:'Dodany uczeń',f_book:'Zapis na zajęcia',f_pay:'Płatność',s_daily:'Aktywność dzienna',s_dailyNote:'Zielone: wszystkie zdarzenia, pomarańczowe: błędy.',s_byEvent:'Zdarzenia',s_event:'Zdarzenie',last7:'7 dni',last30:'30 dni',s_recentErr:'Błędy aplikacji',s_noErr:'Brak błędów.',s_recent:'Ostatnie zdarzenia',lw:['lekcja','lekcje','lekcji'],zw:['zajęcia','zajęcia','zajęć'],pw:['pozycja','pozycje','pozycji'],sw:['miejsce','miejsca','miejsc']},
en:{heroT:'Lesson calendar',heroS:'Book your child into lessons and groups, move or cancel classes, pay per lesson or for the whole month.',f1:'All your children\'s classes in one calendar',f2:'Individual lessons and group classes',f3:'Pay online per lesson or a month ahead',sub:'Music school · Kraków',
login:'Sign in',reg:'New account',email:'E-mail',pass:'Password',name:'Full name',phone:'Phone',doLogin:'Sign in',doReg:'Create account',demo:'Or try the demo:',demoP:'Enter as a parent (demo)',demoNote:'Prototype: accounts and bookings are saved only in this browser. Families, lessons and group prices in the demo are examples.',errFill:'Please fill in all fields.',errExists:'An account with this e-mail already exists.',errBad:'Wrong e-mail or password.',isAdmin:'This is an administrator account. The studio panel has its own address.',notAdmin:'This account has no access to the studio panel.',
adm:'Studio panel',admT:'Sign in to the panel',admDemo:'Enter as administrator (demo)',admNote:'For the studio owner and teachers only.',
nav_cal:'Calendar',nav_pay:'Payments',nav_teach:'Classes',nav_prof:'Profile',
c_next:'Next class',c_due:'To pay',c_ahead:'Paid ahead',noNext:'Nothing booked',
today:'Today',noLessons:'No classes on this day.',bookDay:'Book this day',book:'Book a class',allPaid:'all paid',legPaid:'paid',legUnpaid:'to pay',all:'All',
st_paid:'Paid',st_unpaid:'To pay',st_cancelled:'Cancelled',st_late:'Cancelled < {h} h',st_absent:'Absent',st_subPaid:'Membership paid',st_subDue:'Membership due',
indiv:'Individual lesson',groupT:'Group classes',grpHint:'Groups run on a monthly membership, usually twice a week. Missed classes do not lower the fee. Pair lessons are paid per session.',
who:'Student',instrument:'Instrument',teacher:'Teacher',length:'Length',day:'Day',time:'Time',repeat:'Repeat',rep_once:'Once',rep_month:'Weekly until month end',rep_4:'Weekly, 4 times',rep_8:'Weekly, 8 times',noSlots:'The teacher has no free time on this day. Pick another day.',confirmBook:'Book',total:'Total',reschedule:'Reschedule',saveNew:'Save new time',
group:'Group',startFrom:'Starting month',join:'Join group',joined:'Joined group',full:'Full',inGroup:'Already in group',free:'free',perMonth:'/ month',perSes:'/ class',noGroups:'No active groups.',
booked:'Booked',skipped:'taken dates skipped',moved:'Lesson rescheduled',cancelledT:'Class cancelled',
when:'When',price:'Price',place:'Place',family:'Family',pay:'Pay',cancel:'Cancel',close:'Close',keep:'No, keep it',confirmCancel:'Yes, cancel',cancelFree:'The lesson is more than {h} hours away, so cancelling is free.',cancelLate:'The lesson is less than {h} hours away. Under the studio rules it will be charged.',cancelTeacher:'A cancellation by the studio is free for the family. Set a new time with Reschedule.',creditNote:'The payment goes back to the family balance and is taken off the next payment.',lateNote:'The lesson is less than {h} h away, so it can no longer be rescheduled.',markCash:'Paid in cash',studioCancel:'Cancel (studio)',
absent:'Report absence',absentUndo:'Undo absence',absentNote:'The teacher will know your child is not coming. Absence does not lower the membership fee.',absentSaved:'Absence reported',leave:'Leave group',leaveQ:'The student leaves the group at the end of this month. Classes continue until then.',left:'Left the group',paySub:'Pay membership',
dueTitle:'To pay now',dueHint:'This month\'s classes and anything overdue. The monthly fee is due by day {d} of the month.',aheadTitle:'Pay ahead',aheadHint:'Tick what you want to pay for. We recommend 4 or 8 individual lessons a month.',noAhead:'No classes booked this month.',bookMore:'Plan classes',rental:'Instrument rental (month)',credit:'Balance',history:'Payment history',noHistory:'No payments yet.',h_date:'Date',h_desc:'For',h_sum:'Amount',h_method:'Method',h_inv:'Invoice',invAsk:'Request',invReq:'Requested',invIssued:'Issued',m_stripe_test:'Card (test)',m_stripe:'Card',m_cash:'Cash',checkout:'Payment',stripeNote:'This is a Stripe Checkout placeholder. Once Stripe is live, this button opens a secure payment page (card, BLIK, Przelewy24) and classes are marked paid automatically.',paySim:'Pay (simulation)',processing:'Processing…',paidOk:'Payment received',allPaidMsg:'Everything is paid. Thank you!',plusRent:'rental',subT:'Membership',
teachers:'Teachers',teachHint:'Working hours are set by the studio.',bookWith:'Book',groupsT:'Groups',
bio_anna:'Founder of the studio. Plays violin, piano, guitar and ukulele; teaches children, teens and adults at their own pace.',bio_ed:'Drummer with over 15 years behind the kit, teaching for 5. Focuses on practice and a good atmosphere.',bio_sofiia:'Singer with over 15 years of experience: breathing, intonation, diction and stage nerves.',
myData:'My details',save:'Save',saved:'Saved',lang:'Language',kids:'Students',kidsHint:'Your child or yourself. Each student has their own colour in the calendar.',addKid:'Add student',kidName:'First name',year:'Year of birth',mainInstr:'Main instrument',color:'Colour',edit:'Edit',logout:'Sign out',rules:'Key rules',r1:'An individual lesson can be cancelled free of charge up to {h} h before.',r2:'Monthly fees are due by day {d}; single lessons on the day of the class at the latest.',r3:'Groups: monthly membership, absences do not lower the fee.',r4:'Invoices on request.',needKid:'Add a student in your profile first.',min:'min',
a_dash:'Today',a_week:'Calendar',a_groups:'Groups',a_fam:'Families',a_pays:'Payments',a_teach:'Teachers',a_set:'Settings',
k_today:'Classes today',k_week:'Classes this week',k_rev:'Received this month',k_due:'To pay (all)',k_over:'Families overdue',
at_over:'Overdue payments',at_late:'Cancellations < {h} h this month',at_new:'New accounts (14 days)',at_inv:'Invoice requests',at_abs:'Reported absences (7 days)',none:'None',overdue:'overdue',noToday:'No classes.',
clickSlot:'Click a free spot in the grid to book a student. Dot = unpaid lesson, stripes = group.',
search:'Search family or student',since:'Account since',contact:'Contact',upcoming:'Upcoming classes',unpaidL:'Unpaid',bookFor:'Book a class',cashAll:'Take cash',f_kids:'Students',f_month:'Classes this month',f_due:'To pay',
p_total:'Received',p_card:'By card',p_cash:'In cash',p_out:'Outstanding (current)',copyCsv:'Copy CSV',copied:'Copied to clipboard',copyFail:'Could not copy',debtors:'Debtors',noPays:'No payments this month.',
hours:'Working hours',instrs:'Instruments',bio:'Description for parents',addTeacher:'Add teacher',tName:'Full name',
newGroup:'New group',gName:'Group name',capN:'Places',billing:'Billing',billMonth:'Monthly membership',billLesson:'Per class (e.g. pairs)',gPrice:'Price, zł',schedule:'Days of the week',members:'Members',addMember:'Add',noMembers:'No members.',active:'Active (visible to parents)',moveS:'Move class',cancelS:'Cancel class',restoreS:'Restore class',newDate:'New date',newTime:'New time',movedS:'Class moved',movedFrom:'moved from',gPriceNote:'Group prices are examples; the studio sets them. Pair lessons: 50 zł per person (studio price list).',grpCancelNote:'Cancelling a group class: for per-class billing the fee goes back to family balances; for memberships set a make-up time with Move.',memberSince:'from',memberTo:'until',
s_prices:'Individual lesson prices',s_rules:'Rules',s_cancel:'Free cancellation (hours before lesson)',s_due:'Monthly payment due (day of month)',s_rent:'Instrument rental, zł / month',s_lesson:'Lesson {n} min, zł',s_pricesNote:'New prices apply to new bookings. Group prices are set in the Groups tab.',s_demo:'Demo data',s_reset:'Reset demo data',s_resetQ:'Delete all changes in this browser and load the demo data again?',yes:'Yes, reset',no:'No',
i_piano:'Piano',i_violin:'Violin',i_guitar:'Guitar',i_ukulele:'Ukulele',i_drums:'Drums',i_vocal:'Voice',loading:'Loading…',forgot:'Forgot your password?',resetSent:'We sent a password reset link to your e-mail.',newPass:'Set a new password',setPass:'Save password',passChanged:'Password changed',confirmEmail:'Check your inbox: we sent a link to confirm your account. After clicking it, sign in here.',goPay:'Go to payment',stripeLive:'You pay on Stripe\'s secure page: card, BLIK or Przelewy24.',e_slot:'This time is already taken. Pick another one.',e_paid:'This item is already paid.',e_pass:'The password needs at least 8 characters.',e_rate:'Too many attempts. Try again in a moment.',offline:'No connection to the server.',e_generic:'Something went wrong',ob_title:'Welcome to GRAB STUDIO!',ob_text:'Three steps and you are set. It takes a minute.',ob_s1:'Add a student',ob_s1d:'Your child or yourself: name, year of birth and instrument.',ob_s2:'Book a class',ob_s2d:'An individual lesson with the teacher you choose, or a group with a membership.',ob_s3:'Pay online',ob_s3d:'Per lesson or a whole month ahead. Everything is in Payments.',addDay:'Add another day of the week',termsHint:'We book the selected times together. Repeat applies to each of them.',kidDel:'Remove student',kidDelQ:'The student disappears from your account. Future lessons are cancelled: more than {h} h ahead for free, and paid ones go back to your balance; lessons less than {h} h away stay. Group membership ends at the end of the month. Payment history is kept.',kidDelLessons:'Booked lessons',kidRemoved:'Student removed',newsAll:'All news',newsNew:'New post',noNews:'No news yet.',a_news:'News',a_stats:'Analytics',newsTitle:'Title',newsBody:'Text',pinned:'Pin to top',published:'Published (visible to parents)',draft:'draft',delete:'Delete',delQ:'Delete this post? This cannot be undone.',team:'Team',teamHint:'The person needs an account in the app first. Staff see the calendar, groups, families and news, but no prices, payments or balances.',role:'Role',role_parent:'Parent',role_staff:'Staff',role_admin:'Administrator',setRole:'Give role',admDemoStaff:'Enter as staff (demo)',emailOk:'Account confirmed. Welcome!',noAccount:'No account with this e-mail.',ownRole:'You cannot remove your own administrator role.',s_note:'Data from the last 30 days.',s_active:'Active users (7 days)',s_events:'Events (7 days)',s_errors:'Errors (7 days)',s_payments:'Payments (30 days)',s_funnel:'Parent funnel',f_acc:'Account',f_kid:'Student added',f_book:'Booked a class',f_pay:'Paid',s_daily:'Daily activity',s_dailyNote:'Green: all events, orange: errors.',s_byEvent:'Events',s_event:'Event',last7:'7 days',last30:'30 days',s_recentErr:'App errors',s_noErr:'No errors.',s_recent:'Latest events',lw:['lesson','lessons','lessons'],zw:['class','classes','classes'],pw:['item','items','items'],sw:['place','places','places']},
uk:{heroT:'Календар уроків',heroS:'Записуйте дитину на уроки та до груп, переносьте й скасовуйте заняття, платіть за урок або за весь місяць.',f1:'Усі заняття дітей в одному календарі',f2:'Індивідуальні уроки та групові заняття',f3:'Оплата онлайн за урок або за місяць наперед',sub:'Музична школа · Краків',
login:'Вхід',reg:'Новий акаунт',email:'E-mail',pass:'Пароль',name:'Ім\'я та прізвище',phone:'Телефон',doLogin:'Увійти',doReg:'Створити акаунт',demo:'Або відкрийте демо:',demoP:'Увійти як батьки (демо)',demoNote:'Прототип: акаунти й записи зберігаються лише в цьому браузері. Сім\'ї, уроки й ціни груп у демо — приклади.',errFill:'Заповніть усі поля.',errExists:'Акаунт з цією адресою вже існує.',errBad:'Неправильний e-mail або пароль.',isAdmin:'Це акаунт адміністратора. Панель студії має окрему адресу.',notAdmin:'Цей акаунт не має доступу до панелі студії.',
adm:'Панель студії',admT:'Вхід до панелі',admDemo:'Увійти як адміністратор (демо)',admNote:'Лише для власниці та викладачів студії.',
nav_cal:'Календар',nav_pay:'Оплати',nav_teach:'Заняття',nav_prof:'Профіль',
c_next:'Найближче заняття',c_due:'До сплати',c_ahead:'Оплачено наперед',noNext:'Немає записів',
today:'Сьогодні',noLessons:'Цього дня занять немає.',bookDay:'Записатися на цей день',book:'Записатися',allPaid:'усе оплачено',legPaid:'оплачено',legUnpaid:'до сплати',all:'Усі',
st_paid:'Оплачено',st_unpaid:'До сплати',st_cancelled:'Скасовано',st_late:'Скасовано < {h} год',st_absent:'Відсутність',st_subPaid:'Абонемент оплачено',st_subDue:'Абонемент до сплати',
indiv:'Індивідуальний урок',groupT:'Групові заняття',grpHint:'Групи працюють за місячним абонементом, зазвичай двічі на тиждень. Пропуск не зменшує оплату. Заняття в парі оплачуються за кожне.',
who:'Учень',instrument:'Інструмент',teacher:'Викладач',length:'Тривалість',day:'День',time:'Час',repeat:'Повтор',rep_once:'Один раз',rep_month:'Щотижня до кінця місяця',rep_4:'Щотижня, 4 рази',rep_8:'Щотижня, 8 разів',noSlots:'У викладача немає вільного часу цього дня. Оберіть інший день.',confirmBook:'Записатися',total:'Разом',reschedule:'Перенести',saveNew:'Зберегти новий час',
group:'Група',startFrom:'З місяця',join:'Записати до групи',joined:'Записано до групи',full:'Місць немає',inGroup:'Вже в групі',free:'вільно',perMonth:'/ міс.',perSes:'/ заняття',noGroups:'Немає активних груп.',
booked:'Записано',skipped:'зайняті дати пропущено',moved:'Урок перенесено',cancelledT:'Заняття скасовано',
when:'Коли',price:'Ціна',place:'Місце',family:'Сім\'я',pay:'Оплатити',cancel:'Скасувати',close:'Закрити',keep:'Ні, залишити',confirmCancel:'Так, скасувати',cancelFree:'До уроку більше ніж {h} годин, тож скасування безкоштовне.',cancelLate:'До уроку менше ніж {h} годин. За правилами студії урок буде зараховано.',cancelTeacher:'Скасування з боку студії для сім\'ї безкоштовне. Новий час можна поставити кнопкою «Перенести».',creditNote:'Оплата повернеться на баланс сім\'ї та зменшить наступний платіж.',lateNote:'До уроку менше ніж {h} год, тож перенести його вже не можна.',markCash:'Оплачено готівкою',studioCancel:'Скасувати (студія)',
absent:'Повідомити про відсутність',absentUndo:'Скасувати відсутність',absentNote:'Викладач знатиме, що дитини не буде. Пропуск не зменшує абонемент.',absentSaved:'Відсутність зазначено',leave:'Виписати з групи',leaveQ:'Учня буде виписано наприкінці поточного місяця. До того часу заняття тривають.',left:'Виписано з групи',paySub:'Оплатити абонемент',
dueTitle:'До сплати зараз',dueHint:'Заняття поточного місяця та борги. Місячну оплату вносимо до {d}-го числа.',aheadTitle:'Оплатити наперед',aheadHint:'Позначте, що хочете оплатити. Радимо 4 або 8 індивідуальних уроків на місяць.',noAhead:'Цього місяця занять поки немає.',bookMore:'Запланувати заняття',rental:'Оренда інструмента (місяць)',credit:'Баланс',history:'Історія оплат',noHistory:'Оплат поки немає.',h_date:'Дата',h_desc:'За що',h_sum:'Сума',h_method:'Спосіб',h_inv:'Фактура',invAsk:'Запросити',invReq:'Запит надіслано',invIssued:'Виставлено',m_stripe_test:'Картка (тест)',m_stripe:'Картка',m_cash:'Готівка',checkout:'Оплата',stripeNote:'Це заглушка Stripe Checkout. Коли Stripe запрацює, кнопка відкриє захищену сторінку оплати (картка, BLIK, Przelewy24), а заняття позначаться оплаченими автоматично.',paySim:'Оплатити (симуляція)',processing:'Обробка…',paidOk:'Оплату прийнято',allPaidMsg:'Усе оплачено. Дякуємо!',plusRent:'оренда',subT:'Абонемент',
teachers:'Викладачі',teachHint:'Години роботи встановлює студія.',bookWith:'Записатися',groupsT:'Групи',
bio_anna:'Засновниця студії. Грає на скрипці, фортепіано, гітарі та укулеле; навчає дітей, підлітків і дорослих у їхньому власному темпі.',bio_ed:'Барабанщик із понад 15-річним досвідом гри, викладає 5 років. Робить ставку на практику й добру атмосферу.',bio_sofiia:'Вокалістка з понад 15-річним досвідом: дихання, інтонація, дикція та робота зі сценічним хвилюванням.',
myData:'Мої дані',save:'Зберегти',saved:'Збережено',lang:'Мова',kids:'Учні',kidsHint:'Дитина або ви самі. Кожен учень має свій колір у календарі.',addKid:'Додати учня',kidName:'Ім\'я',year:'Рік народження',mainInstr:'Основний інструмент',color:'Колір',edit:'Змінити',logout:'Вийти',rules:'Головні правила',r1:'Індивідуальний урок можна безкоштовно скасувати не пізніше ніж за {h} год.',r2:'Місячна оплата — до {d}-го числа, разова — не пізніше дня заняття.',r3:'Групи: місячний абонемент, пропуск не зменшує оплату.',r4:'Фактуру виставляємо на запит.',needKid:'Спочатку додайте учня в профілі.',min:'хв',
a_dash:'Сьогодні',a_week:'Календар',a_groups:'Групи',a_fam:'Сім\'ї',a_pays:'Оплати',a_teach:'Викладачі',a_set:'Налаштування',
k_today:'Занять сьогодні',k_week:'Занять цього тижня',k_rev:'Надходження за місяць',k_due:'До сплати (усі)',k_over:'Сімей із простроченням',
at_over:'Борги з оплати',at_late:'Скасування < {h} год цього місяця',at_new:'Нові акаунти (14 днів)',at_inv:'Запити фактур',at_abs:'Повідомлені пропуски (7 днів)',none:'Немає',overdue:'прострочено',noToday:'Занять немає.',
clickSlot:'Натисніть на вільне місце в сітці, щоб записати учня. Крапка = неоплачений урок, смужки = група.',
search:'Пошук сім\'ї або учня',since:'Акаунт з',contact:'Контакт',upcoming:'Найближчі заняття',unpaidL:'Не оплачено',bookFor:'Записати на заняття',cashAll:'Прийняти готівку',f_kids:'Учні',f_month:'Занять за міс.',f_due:'До сплати',
p_total:'Надходження',p_card:'Карткою',p_cash:'Готівкою',p_out:'Борги (поточні)',copyCsv:'Копіювати CSV',copied:'Скопійовано',copyFail:'Не вдалося скопіювати',debtors:'Боржники',noPays:'Цього місяця надходжень немає.',
hours:'Години роботи',instrs:'Інструменти',bio:'Опис для батьків',addTeacher:'Додати викладача',tName:'Ім\'я та прізвище',
newGroup:'Нова група',gName:'Назва групи',capN:'Кількість місць',billing:'Оплата',billMonth:'Місячний абонемент',billLesson:'За кожне заняття (напр. у парі)',gPrice:'Ціна, zł',schedule:'Дні тижня',members:'Учасники',addMember:'Додати',noMembers:'Учасників немає.',active:'Активна (видима батькам)',moveS:'Перенести заняття',cancelS:'Скасувати заняття',restoreS:'Відновити заняття',newDate:'Нова дата',newTime:'Новий час',movedS:'Заняття перенесено',movedFrom:'перенесено з',gPriceNote:'Ціни груп — приклади, їх встановлює студія. Заняття в парі: 50 zł з особи (прайс студії).',grpCancelNote:'Скасування групового заняття: при оплаті за заняття гроші повертаються на баланс сімей; для абонемента призначте заміну кнопкою «Перенести».',memberSince:'з',memberTo:'до',
s_prices:'Ціни індивідуальних уроків',s_rules:'Правила',s_cancel:'Безкоштовне скасування (за скільки годин)',s_due:'Термін місячної оплати (число місяця)',s_rent:'Оренда інструмента, zł / міс.',s_lesson:'Урок {n} хв, zł',s_pricesNote:'Нові ціни діють для нових записів. Ціни груп — у вкладці «Групи».',s_demo:'Демо-дані',s_reset:'Скинути демо-дані',s_resetQ:'Видалити всі зміни в цьому браузері й завантажити демо-дані знову?',yes:'Так, скинути',no:'Ні',
i_piano:'Фортепіано',i_violin:'Скрипка',i_guitar:'Гітара',i_ukulele:'Укулеле',i_drums:'Барабани',i_vocal:'Вокал',loading:'Завантаження…',forgot:'Забули пароль?',resetSent:'Ми надіслали посилання для зміни пароля на ваш e-mail.',newPass:'Новий пароль',setPass:'Зберегти пароль',passChanged:'Пароль змінено',confirmEmail:'Перевірте пошту: ми надіслали посилання для підтвердження акаунта. Після цього увійдіть тут.',goPay:'Перейти до оплати',stripeLive:'Оплата на захищеній сторінці Stripe: картка, BLIK або Przelewy24.',e_slot:'Цей час уже зайнятий. Оберіть інший.',e_paid:'Цю позицію вже оплачено.',e_pass:'Пароль має містити щонайменше 8 символів.',e_rate:'Забагато спроб. Спробуйте трохи згодом.',offline:'Немає зв\'язку з сервером.',e_generic:'Щось пішло не так',ob_title:'Вітаємо в GRAB STUDIO!',ob_text:'Три кроки — і готово. Це займе хвилину.',ob_s1:'Додайте учня',ob_s1d:'Дитина або ви самі: ім\'я, рік народження та інструмент.',ob_s2:'Запишіться на заняття',ob_s2d:'Індивідуальний урок в обраного викладача або група з абонементом.',ob_s3:'Оплатіть онлайн',ob_s3d:'За урок або за весь місяць наперед. Усе видно у вкладці «Оплати».',addDay:'Додати ще один день тижня',termsHint:'Обрані години запишемо разом. Повтор діє для кожної з них.',kidDel:'Видалити учня',kidDelQ:'Учень зникне з акаунта. Майбутні уроки скасуємо: більш ніж за {h} год — безкоштовно, а оплачені повернуться на баланс; уроки менш ніж за {h} год залишаються. Участь у групах завершується наприкінці місяця. Історія оплат зберігається.',kidDelLessons:'Заплановані уроки',kidRemoved:'Учня видалено',newsAll:'Усі новини',newsNew:'Нова публікація',noNews:'Новин поки немає.',a_news:'Новини',a_stats:'Аналітика',newsTitle:'Заголовок',newsBody:'Текст',pinned:'Закріпити вгорі',published:'Опубліковано (видно батькам)',draft:'чернетка',delete:'Видалити',delQ:'Видалити цю публікацію? Це не можна скасувати.',team:'Команда',teamHint:'Спершу людина має створити акаунт у застосунку. Персонал бачить календар, групи, сім\'ї та новини, але не бачить цін, оплат і балансів.',role:'Роль',role_parent:'Батьки',role_staff:'Персонал',role_admin:'Адміністратор',setRole:'Надати роль',admDemoStaff:'Увійти як персонал (демо)',emailOk:'Акаунт підтверджено. Вітаємо!',noAccount:'Немає акаунта з цією адресою.',ownRole:'Ви не можете забрати в себе роль адміністратора.',s_note:'Дані за останні 30 днів.',s_active:'Активні користувачі (7 днів)',s_events:'Події (7 днів)',s_errors:'Помилки (7 днів)',s_payments:'Оплати (30 днів)',s_funnel:'Воронка батьків',f_acc:'Акаунт',f_kid:'Доданий учень',f_book:'Запис на заняття',f_pay:'Оплата',s_daily:'Щоденна активність',s_dailyNote:'Зелене — усі події, помаранчеве — помилки.',s_byEvent:'Події',s_event:'Подія',last7:'7 днів',last30:'30 днів',s_recentErr:'Помилки застосунку',s_noErr:'Помилок немає.',s_recent:'Останні події',lw:['урок','уроки','уроків'],zw:['заняття','заняття','занять'],pw:['позиція','позиції','позицій'],sw:['місце','місця','місць']}};
const LANGS=[['pl','PL','Polski'],['en','EN','English'],['uk','UA','Українська']];
let lang=store.get('gag.lang');if(!LANGS.some(l=>l[0]===lang))lang='pl';
let db;
const t=k=>{const v=TX[lang][k]??TX.pl[k]??k;return typeof v==='string'?v.replaceAll('{h}',db.settings.cancelH).replaceAll('{d}',db.settings.dueDay).replaceAll('GRAB STUDIO',ST.name).replaceAll('{studio}',ST.name):v};
const loc=()=>({pl:'pl-PL',en:'en-GB',uk:'uk-UA'})[lang]||'pl-PL';
const plw=(n,key)=>{const f=t(key),a=n%10,b=n%100;if(lang==='en')return n===1?f[0]:f[1];if(lang==='uk'){if(a===1&&b!==11)return f[0]}else if(n===1)return f[0];if(a>=2&&a<=4&&!(b>=12&&b<=14))return f[1];return f[2]};
const lw=n=>plw(n,'lw');
const lessonsN=n=>n+' '+lw(n);
const zN=n=>n+' '+plw(n,'zw');
const pN=n=>n+' '+plw(n,'pw');
const fmt=(d,o)=>new Intl.DateTimeFormat(loc(),o).format(d);
const fLong=d=>cap(fmt(d,{weekday:'long',day:'numeric',month:'long'}));
const fShort=k=>fmt(pd(k),{weekday:'short',day:'numeric',month:'short'});
const mName=mk=>fmt(pd(mk+'-01'),{month:'long'});
const wdS=dow=>fmt(new Date(2024,0,dow===0?7:dow),{weekday:'short'});
const zl=n=>n.toLocaleString(loc())+' zł';
const sumP=a=>a.reduce((s,x)=>s+x.price,0);

/* ================= data =================
   Prototype storage: this browser's localStorage under one key.
   Production: the same shapes become tables in a hosted Postgres (users, kids, teachers,
   lessons, groups, enrollments, session_overrides, absences, payments, settings). */

Object.assign(TX.pl,{
 trialOn:'Pierwsza lekcja próbna — gratis',trialD:'Pierwsza lekcja nowego ucznia jest bezpłatna. Odwołana min. {h} h wcześniej — wraca do wykorzystania.',trialIncl:'w tym lekcja próbna gratis',st_trial:'Próbna · gratis',f4:'Pierwsza lekcja gratis',ob_trial:'Umów lekcję próbną',
 e_trial:'Lekcja próbna przysługuje tylko nowemu uczniowi',e_trialOff:'Lekcje próbne są wyłączone',e_open:'Poza godzinami otwarcia sali',
 room:'Sala prób',roomD:'Wynajmij salę na próbę zespołu albo ćwiczenia solo. Rezerwacja na pełne godziny, odwołanie do {h} h przed.',roomBook:'Zarezerwuj salę',hoursL:'Ile godzin',perH:'zł/h',band:'Zespół / nazwa (opcjonalnie)',promo:'Kod promocyjny',promoOk:'Kod przyjęty',promoHint:'Ćwiczysz sam? Kod „{c}” obniża cenę do {p} zł/h.',roomMine:'Twoje rezerwacje sali',roomBooked:'Sala zarezerwowana',roomFree:'Wolne godziny',roomCancel:'Odwołanie min. {h} h przed — opłacona kwota wraca na saldo. Później rezerwacja pozostaje płatna.',noRoom:'Brak rezerwacji sali',a_room:'Sala prób',roomWeek:'Godzin w tym tygodniu',roomRev:'Sala · przychód w miesiącu',upcomingR:'Najbliższe rezerwacje',pastR:'Ostatnie 2 tygodnie',solo:'solo',
 s_room:'Sala prób i lekcja próbna',s_roomPrice:'Cena za godzinę (zł)',s_roomPromo:'Cena z kodem (zł/h)',s_roomCode:'Kod promocyjny',s_open:'Otwarcie (godz.)',s_close:'Zamknięcie (godz.)',s_trial:'Pierwsza lekcja nowego ucznia gratis',
 role_teacher:'Nauczyciel',tCab:'Panel nauczyciela',t_today:'Moje zajęcia',t_students:'Moi uczniowie',attended:'Obecność',wasHere:'Był(a)',wasNot:'Nieobecny(a)',noteL:'Notatka i zadanie domowe',noteHint:'Rodzina zobaczy notatkę w szczegółach zajęć.',noteFromT:'Od nauczyciela',groupNote:'Notatka dla grupy',toFill:'Do uzupełnienia',toFillD:'Zajęcia z ostatnich dni bez zaznaczonej obecności',k_students:'Uczniów',
 teachLogin:'Konto do logowania',giveLogin:'Utwórz login',newPassBtn:'Nowe hasło',credsT:'Dane do logowania',credsHint:'Przekaż je nauczycielowi osobiście. Hasło widać tylko teraz — później można nadać nowe.',hasLogin:'Login',noLogin:'Bez konta — nauczyciel nie widzi jeszcze swojego panelu.',passL:'Hasło',copyCreds:'Kopiuj dane',admDemoTeacher:'Demo: nauczyciel',genPass:'Wygeneruj',loginUrl:'Adres panelu',
 rodoL:'Akceptuję {a}regulamin studia{/a} i przetwarzanie danych moich i ucznia w celu prowadzenia zajęć (RODO). *',photoL:'Zgadzam się na publikację zdjęć i nagrań z zajęć i koncertów w mediach studia (opcjonalnie).',needRodo:'Zaznacz zgodę RODO — bez niej nie możemy założyć konta.',consT:'Zgody',consAsk:'Potwierdź zgody',consAskD:'Regulamin studia wymaga zgody na przetwarzanie danych. Zgoda na zdjęcia jest dobrowolna i możesz ją zmienić w profilu.',rodoAt:'RODO zaakceptowane',photoYes:'Zdjęcia: tak',photoNo:'Zdjęcia: nie',
 dueBy:'Termin płatności',dueDate:'do {x}',dueWas:'minął {x}',dueHint:'Zajęcia z bieżącego miesiąca i zaległe.'
});
Object.assign(TX.en,{
 trialOn:'First lesson is a free trial',trialD:'A new student\'s first lesson is free. Cancel at least {h} h ahead and you keep it.',trialIncl:'incl. free trial lesson',st_trial:'Trial · free',f4:'First lesson free',ob_trial:'Book a free trial',
 e_trial:'The trial lesson is for new students only',e_trialOff:'Trial lessons are switched off',e_open:'Outside the room\'s opening hours',
 room:'Rehearsal room',roomD:'Rent a room for a band rehearsal or solo practice. Booked by the full hour, cancel up to {h} h before.',roomBook:'Book the room',hoursL:'How many hours',perH:'zł/h',band:'Band / name (optional)',promo:'Promo code',promoOk:'Code accepted',promoHint:'Practising alone? Code “{c}” brings it down to {p} zł/h.',roomMine:'Your room bookings',roomBooked:'Room booked',roomFree:'Free times',roomCancel:'Cancel at least {h} h before and any payment goes to your balance. Later, the booking stays payable.',noRoom:'No room bookings',a_room:'Rehearsal room',roomWeek:'Hours this week',roomRev:'Room · revenue this month',upcomingR:'Upcoming bookings',pastR:'Last 2 weeks',solo:'solo',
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
Object.assign(TX.pl,{notifT:'Powiadomienia',notifEmail:'E-mail, gdy studio odwoła zajęcia albo zaproponuje nowy termin',notifHint:'Wyślemy go na adres, którym logujesz się do aplikacji.',famMail:'Rodzina dostanie e-mail z tą informacją i Twoją wiadomością.',gsync:'Synchronizuj teraz',gsyncing:'Synchronizacja z Google…',gsyncOk:'Zsynchronizowano kalendarze: {n}',gsyncErr:'Błąd synchronizacji',e_addr:'Sala jest pod innym adresem',mvClosed:'Ta prośba jest już zamknięta',e_studio:'Salę wybiera studio',cnoteL:'Wiadomość dla studia (nieobowiązkowo)',cnoteLS:'Wiadomość dla rodziny (nieobowiązkowo)',cnotePh:'Np. choroba, wyjazd. Nie musisz podawać powodu.',cnoteT:'Wiadomość przy odwołaniu',byFam:'od rodziny',byStudio:'od studia',at_cancel:'Odwołania (7 dni)',t_cancelled:'Odwołane zajęcia',noMsg:'bez wiadomości',details:'Szczegóły'});
Object.assign(TX.en,{notifT:'Notifications',notifEmail:'E-mail me when the studio cancels a class or suggests a new time',notifHint:'Sent to the address you sign in with.',famMail:'The family gets an e-mail with this and your message.',gsync:'Sync now',gsyncing:'Syncing with Google…',gsyncOk:'Calendars synced: {n}',gsyncErr:'Sync error',e_addr:'The room is at another address',mvClosed:'This request is already closed',e_studio:'The studio picks rooms',cnoteL:'Message to the studio (optional)',cnoteLS:'Message to the family (optional)',cnotePh:'E.g. illness, a trip. You don\'t have to give a reason.',cnoteT:'Cancellation message',byFam:'from the family',byStudio:'from the studio',at_cancel:'Cancellations (7 days)',t_cancelled:'Cancelled classes',noMsg:'no message',details:'Details'});
Object.assign(TX.uk,{notifT:'Сповіщення',notifEmail:'Лист, коли студія скасовує заняття або пропонує новий час',notifHint:'Надішлемо на адресу, з якою ви входите в застосунок.',famMail:'Родина отримає лист із цією інформацією та вашим повідомленням.',gsync:'Синхронізувати зараз',gsyncing:'Синхронізація з Google…',gsyncOk:'Синхронізовано календарів: {n}',gsyncErr:'Помилка синхронізації',e_addr:'Кабінет за іншою адресою',mvClosed:'Цей запит уже закрито',e_studio:'Кабінет обирає студія',cnoteL:'Повідомлення студії (необов\'язково)',cnoteLS:'Повідомлення родині (необов\'язково)',cnotePh:'Напр. хвороба, поїздка. Причину вказувати не обов\'язково.',cnoteT:'Повідомлення при скасуванні',byFam:'від родини',byStudio:'від студії',at_cancel:'Скасування (7 днів)',t_cancelled:'Скасовані заняття',noMsg:'без повідомлення',details:'Деталі'});
function cancelBox(l){
 if(live(l)&&l.status!=='late'||(!l.cancelNote&&!l.cancelledBy))return '';
 return `<div class="tnote cn">${ic('x',18)}<div><b>${t('cnoteT')}</b>${l.cancelledBy?`<span class="bd mute">${t(l.cancelledBy==='studio'?'byStudio':'byFam')}</span>`:''}${l.cancelNote?`<p>${esc(l.cancelNote).replace(/\n/g,'<br>')}</p>`:`<p class="note" style="margin:6px 0 0">${t('noMsg')}</p>`}</div></div>`;
}

Object.assign(TX.pl,{sub:'Muzyka i plastyka · Kraków',instrument:'Przedmiot',mainInstr:'Główny przedmiot',instrs:'Przedmioty',
 nav_room:'Sala prób',roomL:'Sala',autoRoom:'Automatycznie',scopeL:'Które lekcje?',scOne:'Tylko ta lekcja',scFollow:'Ta i następne ({n})',
 mvNoteL:'Wiadomość (nieobowiązkowo)',mvNow:'Zmień od razu, bez prośby o potwierdzenie',mvInfoS:'Rodzina dostanie prośbę o potwierdzenie (także e-mailem). Do tego czasu lekcja zostaje w starym terminie, a nowy jest zarezerwowany.',mvInfoP:'Studio potwierdzi zmianę. Do tego czasu lekcja zostaje w starym terminie, a nowy termin jest zarezerwowany dla Ciebie.',
 reqSent:'Prośba wysłana — czekamy na potwierdzenie',sendReq:'Wyślij prośbę',e_noroom:'Brak wolnej sali',e_amount:'Kwota nie może być mniejsza niż wybrane pozycje',
 mvStudio:'Studio proponuje nowy termin',mvFamily:'Rodzina prosi o nowy termin',andNext:'i {n} kolejne',decline:'Odrzuć',accept:'Akceptuj',withdraw:'Wycofaj prośbę',waitConfirm:'Czeka na potwierdzenie',
 mvAccepted:'Nowy termin potwierdzony',mvDeclined:'Prośba odrzucona',mvTitle:'Prośby o zmianę terminu',answerL:'Odpowiedź (nieobowiązkowo)',st_req:'Prośba',
 wkWeek:'Tydzień',wkDay:'Dzień · sale',byT:'Nauczyciele',byR:'Sale',rehearsal:'Próba',gBlock:'Zajęte (Google)',noRoomCol:'Bez sali',clickRoom:'Kliknij wolne miejsce w kolumnie sali, aby zapisać ucznia do tej sali.',noRoomsYet:'Dodaj sale w zakładce Adresy i sale.',
 pSmall:'1–2 osoby',pGroup:'Zespół (3+ os.)',capL:'Maks. osób',noRooms:'Studio nie udostępnia jeszcze sal do prób.',peopleL:'Ile osób',
 a_room:'Rezerwacje sal',a_kids:'Uczniowie',docReg:'Regulamin',docImg:'Zgoda na wizerunek',docHint:'Zaznacz, gdy rodzic podpisze papierowy dokument. Zmieniać może tylko administrator.',signed:'podpisane',notSigned:'brak',docImgYes:'Wizerunek: tak',docImgNo:'Wizerunek: nie',
 a_places:'Adresy i sale',addLoc:'Dodaj adres',addRoom:'Dodaj salę',placesHint:'Sale przypisujesz do lekcji i grup. Każdą aktywną salę rodziny mogą też wynająć na próbę w zakładce Sala prób — widzą zdjęcia, opis i ceny.',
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
 mvNoteL:'Message (optional)',mvNow:'Change now, without asking for confirmation',mvInfoS:'The family gets a request to confirm (also by e-mail). Until then the lesson stays at the old time and the new time is held.',mvInfoP:'The studio will confirm. Until then the lesson stays at the old time and the new time is held for you.',
 reqSent:'Request sent — waiting for confirmation',sendReq:'Send request',e_noroom:'No free room',e_amount:'The amount can\'t be lower than the selected items',
 mvStudio:'The studio suggests a new time',mvFamily:'The family asks for a new time',andNext:'and {n} more',decline:'Decline',accept:'Accept',withdraw:'Withdraw request',waitConfirm:'Waiting for confirmation',
 mvAccepted:'New time confirmed',mvDeclined:'Request declined',mvTitle:'Requests to change the time',answerL:'Reply (optional)',st_req:'Request',
 wkWeek:'Week',wkDay:'Day · rooms',byT:'Teachers',byR:'Rooms',rehearsal:'Rehearsal',gBlock:'Busy (Google)',noRoomCol:'No room',clickRoom:'Click a free spot in a room column to book a student into that room.',noRoomsYet:'Add rooms in Addresses & rooms.',
 pSmall:'1–2 people',pGroup:'Band (3+)',capL:'Max people',noRooms:'The studio has no rehearsal rooms to rent yet.',peopleL:'How many people',
 a_room:'Room bookings',a_kids:'Students',docReg:'Studio rules',docImg:'Image consent',docHint:'Tick once the parent signs the paper document. Only the admin can change it.',signed:'signed',notSigned:'missing',docImgYes:'Image: yes',docImgNo:'Image: no',
 a_places:'Addresses & rooms',addLoc:'Add address',addRoom:'Add room',placesHint:'Rooms are assigned to lessons and groups. Families can also rent any active room for a rehearsal in the Rehearsal tab, with photos, description and prices.',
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
 mvNoteL:'Повідомлення (необов\'язково)',mvNow:'Змінити одразу, без запиту на підтвердження',mvInfoS:'Родина отримає запит на підтвердження (також листом). До того урок лишається в старий час, а новий час заброньовано.',mvInfoP:'Студія підтвердить зміну. До того урок лишається в старий час, а новий час заброньовано для вас.',
 reqSent:'Запит надіслано — чекаємо на підтвердження',sendReq:'Надіслати запит',e_noroom:'Немає вільного кабінету',e_amount:'Сума не може бути меншою за вибрані позиції',
 mvStudio:'Студія пропонує новий час',mvFamily:'Родина просить новий час',andNext:'і ще {n}',decline:'Відхилити',accept:'Прийняти',withdraw:'Відкликати запит',waitConfirm:'Чекає на підтвердження',
 mvAccepted:'Новий час підтверджено',mvDeclined:'Запит відхилено',mvTitle:'Запити на зміну часу',answerL:'Відповідь (необов\'язково)',st_req:'Запит',
 wkWeek:'Тиждень',wkDay:'День · кабінети',byT:'Викладачі',byR:'Кабінети',rehearsal:'Репетиція',gBlock:'Зайнято (Google)',noRoomCol:'Без кабінету',clickRoom:'Клацніть вільне місце в колонці кабінету, щоб записати учня туди.',noRoomsYet:'Додайте кабінети в «Адреси і кабінети».',
 pSmall:'1–2 особи',pGroup:'Гурт (3+)',capL:'Макс. осіб',noRooms:'Студія ще не здає кабінети для репетицій.',peopleL:'Скільки осіб',
 a_room:'Бронювання кабінетів',a_kids:'Учні',docReg:'Правила студії',docImg:'Згода на зображення',docHint:'Позначте, коли батьки підпишуть паперовий документ. Змінювати може лише адміністратор.',signed:'підписано',notSigned:'немає',docImgYes:'Зображення: так',docImgNo:'Зображення: ні',
 a_places:'Адреси і кабінети',addLoc:'Додати адресу',addRoom:'Додати кабінет',placesHint:'Кабінети призначаються урокам і групам. Будь-який активний кабінет родини можуть орендувати для репетиції у вкладці «Репточка» — з фото, описом і цінами.',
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
TX.pl.grpCancelNote+=' Rodziny dostaną e-mail.';TX.en.grpCancelNote+=' Families get an e-mail.';TX.uk.grpCancelNote+=' Родини отримають лист.';
const RULES_URL='https://grabagitstudio.pl/';
const rulesUrl=()=>ST.rules_url||ST.website||(ST.slug==='grab'?RULES_URL:'#');
Object.assign(TX.pl,{"joinRodo": "Zaznacz zgodę RODO dla tej szkoły — bez niej szkoła nie może prowadzić zajęć.", "calOf": "Kalendarz {studio}", "noStudioT": "Nie znaleźliśmy tej szkoły", "noStudioS": "Link może być niepełny albo szkoła nie korzysta już z aplikacji. Poproś szkołę o aktualny link.", "noStudioGo": "Otwórz aplikację", "joinT": "Dołącz do {studio}", "joinS": "Masz już konto w aplikacji. Dołącz do tej szkoły tym samym loginem — uczniowie, zapisy, saldo i płatności są osobne w każdej szkole.", "joinBtn": "Dołącz", "myStudios": "Moje szkoły", "goTo": "Otwórz", "st_T": "Studio i wygląd", "st_name": "Nazwa", "st_sub": "Podpis pod nazwą", "st_brandC": "Kolor marki", "st_accC": "Kolor akcentu", "st_logo": "Wgraj logo", "st_logoDel": "Usuń logo", "st_logoHint": "PNG, SVG lub WebP do 1 MB. Logo stoi na kolorze marki, więc najlepiej jasne na przezroczystym tle. Bez logo pokazujemy pierwszą literę nazwy.", "st_logoBig": "Plik jest większy niż 1 MB.", "st_contact": "Kontakt", "st_mail": "E-mail studia (tu trafiają odpowiedzi rodziców)", "st_web": "Strona www", "st_rules": "Link do regulaminu", "st_badUrl": "Linki muszą zaczynać się od https://", "st_links": "Linki do aplikacji", "st_linksHint": "Rodziny dodasz w zakładce Rodziny albo wyślesz im pierwszy link, żeby zarejestrowały się same. Każdy po zalogowaniu trafia do swojej szkoły. Drugi link jest dla zespołu.", "st_parentL": "Aplikacja dla rodzin", "st_adminL": "Panel studia", "st_copy": "Kopiuj linki", "pf_T": "Platforma: szkoły", "pf_hint": "Widzisz to, bo zarządzasz platformą. Każda szkoła ma osobne dane, zespół, cennik i wygląd.", "pf_off": "wyłączona", "pf_new": "Nowa szkoła", "pf_slug": "Adres w linku", "pf_slugHint": "Małe litery, cyfry i myślnik, 2–31 znaków, np. nova-art.", "pf_admin": "E-mail administratora szkoły", "pf_pass": "Hasło startowe", "pf_passHint": "Potrzebne tylko, gdy ta osoba nie ma jeszcze konta. Co najmniej 8 znaków.", "pf_create": "Utwórz szkołę", "pf_done": "Szkoła utworzona", "pf_exists": "Ten adres jest już zajęty.", "pf_doneNew": "Konto administratora założone. Przekaż dane bezpiecznie i poproś o zmianę hasła po pierwszym logowaniu.", "pf_doneOld": "Ta osoba miała już konto: loguje się swoim hasłem i teraz jest administratorem nowej szkoły."});
Object.assign(TX.en,{"joinRodo": "Tick the RODO consent for this studio — the studio cannot run classes without it.", "calOf": "{studio} calendar", "noStudioT": "We could not find this studio", "noStudioS": "The link may be incomplete, or the studio no longer uses the app. Ask the studio for the current link.", "noStudioGo": "Open the app", "joinT": "Join {studio}", "joinS": "You already have an account in the app. Join this studio with the same login — students, bookings, balance and payments are separate for each studio.", "joinBtn": "Join", "myStudios": "My studios", "goTo": "Open", "st_T": "Studio and look", "st_name": "Name", "st_sub": "Line under the name", "st_brandC": "Brand colour", "st_accC": "Accent colour", "st_logo": "Upload logo", "st_logoDel": "Remove logo", "st_logoHint": "PNG, SVG or WebP up to 1 MB. The logo sits on the brand colour, so a light logo on a transparent background works best. Without a logo we show the first letter of the name.", "st_logoBig": "The file is larger than 1 MB.", "st_contact": "Contact", "st_mail": "Studio e-mail (parents' replies go here)", "st_web": "Website", "st_rules": "Link to the rules", "st_badUrl": "Links must start with https://", "st_links": "Links to the app", "st_linksHint": "Add families in Families, or send them the first link to sign up themselves. Everyone lands in their own studio after signing in. The second link is for the team.", "st_parentL": "App for families", "st_adminL": "Studio panel", "st_copy": "Copy links", "pf_T": "Platform: studios", "pf_hint": "You see this because you run the platform. Each studio has its own data, team, prices and look.", "pf_off": "switched off", "pf_new": "New studio", "pf_slug": "Address in the link", "pf_slugHint": "Lowercase letters, digits and hyphens, 2–31 characters, e.g. nova-art.", "pf_admin": "Studio administrator e-mail", "pf_pass": "Starting password", "pf_passHint": "Only needed if this person has no account yet. At least 8 characters.", "pf_create": "Create studio", "pf_done": "Studio created", "pf_exists": "This address is already taken.", "pf_doneNew": "Administrator account created. Share the details safely and ask them to change the password after the first sign-in.", "pf_doneOld": "This person already had an account: they sign in with their own password and now run the new studio."});
Object.assign(TX.uk,{"joinRodo": "Позначте згоду RODO для цієї школи — без неї школа не може проводити заняття.", "calOf": "Календар {studio}", "noStudioT": "Ми не знайшли цю школу", "noStudioS": "Посилання може бути неповним, або школа більше не користується застосунком. Попросіть у школи актуальне посилання.", "noStudioGo": "Відкрити застосунок", "joinT": "Приєднатися до {studio}", "joinS": "У вас уже є акаунт у застосунку. Приєднайтеся до цієї школи з тим самим логіном — учні, записи, баланс і оплати окремі в кожній школі.", "joinBtn": "Приєднатися", "myStudios": "Мої школи", "goTo": "Відкрити", "st_T": "Студія та вигляд", "st_name": "Назва", "st_sub": "Підпис під назвою", "st_brandC": "Колір бренду", "st_accC": "Колір акценту", "st_logo": "Завантажити логотип", "st_logoDel": "Видалити логотип", "st_logoHint": "PNG, SVG або WebP до 1 МБ. Логотип стоїть на кольорі бренду, тож найкраще світлий на прозорому тлі. Без логотипа показуємо першу літеру назви.", "st_logoBig": "Файл більший за 1 МБ.", "st_contact": "Контакти", "st_mail": "E-mail студії (сюди приходять відповіді батьків)", "st_web": "Сайт", "st_rules": "Посилання на правила", "st_badUrl": "Посилання мають починатися з https://", "st_links": "Посилання на застосунок", "st_linksHint": "Додайте родини у вкладці «Сім'ї» або надішліть їм перше посилання, щоб вони зареєструвалися самі. Після входу кожен потрапляє до своєї школи. Друге посилання — для команди.", "st_parentL": "Застосунок для родин", "st_adminL": "Панель студії", "st_copy": "Копіювати посилання", "pf_T": "Платформа: школи", "pf_hint": "Ви бачите це, бо керуєте платформою. Кожна школа має окремі дані, команду, ціни та вигляд.", "pf_off": "вимкнена", "pf_new": "Нова школа", "pf_slug": "Адреса в посиланні", "pf_slugHint": "Малі літери, цифри та дефіс, 2–31 символ, напр. nova-art.", "pf_admin": "E-mail адміністратора школи", "pf_pass": "Стартовий пароль", "pf_passHint": "Потрібен, лише якщо в цієї людини ще немає акаунта. Щонайменше 8 символів.", "pf_create": "Створити школу", "pf_done": "Школу створено", "pf_exists": "Ця адреса вже зайнята.", "pf_doneNew": "Акаунт адміністратора створено. Передайте дані безпечно й попросіть змінити пароль після першого входу.", "pf_doneOld": "У цієї людини вже був акаунт: вона входить своїм паролем і тепер керує новою школою."});
Object.assign(TX.pl,{"chooseT": "Wybierz szkołę", "chooseS": "To konto należy do kilku szkół.", "famAdd": "Dodaj rodzinę", "famAddHint": "Założymy rodzicowi konto z tym hasłem startowym. Potem dodasz uczniów, a rodzic po zalogowaniu od razu zobaczy Waszą szkołę. Hasło zmieni w Profilu.", "famAdded": "Rodzina dodana", "famLink": "Logowanie", "famCredsHint": "Przekaż te dane rodzicowi (SMS, wiadomość, osobiście). Hasło widać tylko teraz. Zgodę RODO rodzic potwierdzi przy pierwszym logowaniu albo zaznaczysz ją z papieru.", "famExisted": "Ta osoba miała już konto: loguje się swoim dotychczasowym hasłem i teraz widzi też Waszą szkołę.", "passT": "Hasło", "errMail": "Sprawdź adres e-mail."});
Object.assign(TX.en,{"chooseT": "Choose a studio", "chooseS": "This account belongs to several studios.", "famAdd": "Add family", "famAddHint": "We create the parent's account with this starting password. Then add the students; after signing in the parent sees your studio straight away. They can change the password in Profile.", "famAdded": "Family added", "famLink": "Sign in at", "famCredsHint": "Pass these details to the parent (text, message, in person). The password is shown only now. The parent confirms the RODO consent at first sign-in, or you tick it from the paper form.", "famExisted": "This person already had an account: they sign in with their existing password and now see your studio too.", "passT": "Password", "errMail": "Check the e-mail address."});
Object.assign(TX.uk,{"chooseT": "Оберіть школу", "chooseS": "Цей акаунт належить до кількох шкіл.", "famAdd": "Додати родину", "famAddHint": "Ми створимо акаунт батьків із цим стартовим паролем. Потім додайте учнів — після входу батьки одразу побачать вашу школу. Пароль можна змінити в Профілі.", "famAdded": "Родину додано", "famLink": "Вхід", "famCredsHint": "Передайте ці дані батькам (SMS, повідомлення, особисто). Пароль видно лише зараз. Згоду RODO батьки підтвердять під час першого входу, або ви позначите її з паперу.", "famExisted": "У цієї людини вже був акаунт: вона входить своїм паролем і тепер бачить і вашу школу.", "passT": "Пароль", "errMail": "Перевірте адресу e-mail."});
const tl=k=>t(k).replace('{a}',`<a href="${esc(rulesUrl())}" target="_blank" rel="noopener">`).replace('{/a}','</a>');
const KEY='gag.db.v7';
const DEF={price:{30:70,45:100,60:130},rent:50,cancelH:24,dueDay:10,trial:true,room:{price:50,promo:30,code:'solo',open:9,close:22}};
const ROOMC='#56607a';
function seed(){
 const teachers=[
  {id:'anna',name:'Anna Hrabovska',instr:['piano','violin','guitar','ukulele'],color:TCOL[0],hours:{1:[14,20],2:[14,20],3:[14,20],4:[14,20],5:[14,19],6:[10,14]}},
  {id:'ed',name:'Ed Romanov',instr:['drums','guitar'],color:TCOL[1],hours:{2:[15,21],4:[15,21],5:[15,21],6:[11,16]}},
  {id:'sofiia',name:'Sofiia Protsyk',instr:['vocal'],color:TCOL[2],hours:{1:[16,21],3:[16,21],5:[16,20]}}];
 const ago=n=>ymd(addD(new Date(),-n));
 const users=[
  {id:'u1',role:'parent',name:'Marta Kowalska',email:'marta@example.com',phone:'+48 555 010 200',pass:hash('demo'),credit:0,created:ago(90)},
  {id:'u2',role:'parent',name:'Piotr Nowak',email:'piotr@example.com',phone:'+48 555 030 400',pass:hash('demo'),credit:0,created:ago(6)},
  {id:'u3',role:'parent',name:'Olena Shevchenko',email:'olena@example.com',phone:'+48 555 070 800',pass:hash('demo'),credit:0,created:ago(40)},
  {id:'s1',role:'admin',name:'Anna Hrabovska',email:'studio@grabagit.pl',phone:'+48 667 932 476',pass:hash('demo'),created:ago(160)},
  {id:'s2',role:'staff',name:'Ola (obsługa)',email:'obsluga@grabagit.pl',phone:'+48 555 090 100',pass:hash('demo'),created:ago(30)},
  {id:'t1',role:'teacher',teacherId:'ed',name:'Ed Romanov',email:'ed@grabagit.pl',phone:'',pass:hash('demo'),created:ago(20),rodo:ago(20)}];
 users[0].rodo=ago(90);users[0].photo=true;users[1].rodo=ago(6);users[1].photo=false;
 const kids=[{id:'k1',parentId:'u1',name:'Zosia',year:2017,instrument:'piano',color:0},{id:'k2',parentId:'u1',name:'Kuba',year:2014,instrument:'drums',color:1},{id:'k3',parentId:'u2',name:'Lena',year:2012,instrument:'vocal',color:2},{id:'k4',parentId:'u2',name:'Olek',year:2015,instrument:'guitar',color:3},{id:'k5',parentId:'u3',name:'Mila',year:2016,instrument:'vocal',color:4}];
 const groups=[
  {id:'g1',name:'Wokal dzieci 7–10',instrument:'vocal',teacherId:'sofiia',dur:60,cap:6,billing:'month',price:320,days:[{dow:1,start:'16:00'},{dow:3,start:'16:00'}],active:true},
  {id:'g2',name:'Ukulele od zera',instrument:'ukulele',teacherId:'anna',dur:45,cap:6,billing:'month',price:280,days:[{dow:2,start:'17:00'},{dow:4,start:'17:00'}],active:true},
  {id:'g3',name:'Gitara w parze',instrument:'guitar',teacherId:'ed',dur:45,cap:2,billing:'lesson',price:50,days:[{dow:6,start:'12:00'}],active:true}];
 const cm=curM();
 const enr=[{id:'e1',groupId:'g1',kidId:'k5',from:cm,to:null},{id:'e2',groupId:'g1',kidId:'k3',from:addM(cm,-1),to:null},{id:'e3',groupId:'g2',kidId:'k1',from:cm,to:null},{id:'e4',groupId:'g3',kidId:'k4',from:cm,to:null}];
 const plan=[['k1','anna','piano',2,'16:00',45],['k1','anna','piano',4,'16:00',45],['k2','ed','drums',5,'17:00',45],['k3','sofiia','vocal',5,'17:30',60],['k4','anna','guitar',3,'15:00',30]];
 const now=new Date(),y=now.getFullYear(),m=now.getMonth(),tk=ymd(now);
 const lessons=[],payments=[],paid={};
 for(let d=new Date(y,m,1);d<=new Date(y,m+2,0);d=addD(d,1))for(const p of plan)if(d.getDay()===p[3])lessons.push({id:uid(),kidId:p[0],teacherId:p[1],instrument:p[2],date:ymd(d),start:p[4],dur:p[5],price:DEF.price[p[5]],status:'booked',paid:false});
 {const ol=lessons.filter(l=>l.kidId==='k4').sort(cmp)[0];if(ol)Object.assign(ol,{trial:true,price:0,paid:true})}
 {const kb=lessons.filter(l=>l.kidId==='k2'&&l.date<tk).sort(cmp);kb.forEach((l,i)=>{if(i!==kb.length-1)l.attended=true});const lst=kb[kb.length-1];if(lst)lst.note='Groove ósemkowy 80 BPM + przejścia na tom. Ćwiczyć z metronomem 10 min dziennie.'}
 for(const pid of ['u1','u2']){
  const ks=kids.filter(k=>k.parentId===pid).map(k=>k.id);
  let ls=lessons.filter(l=>ks.includes(l.kidId)&&l.date<tk);
  if(pid==='u1'){const kb=ls.filter(l=>l.kidId==='k2');if(kb.length)ls=ls.filter(l=>l!==kb[kb.length-1])}
  const items=ls.map(l=>'les:'+l.id);let total=ls.reduce((s,l)=>s+l.price,0);
  ls.forEach(l=>l.paid=true);
  if(pid==='u2'){paid['sub:e2:'+addM(cm,-1)]=1;paid['sub:e2:'+cm]=1;items.push('sub:e2:'+addM(cm,-1),'sub:e2:'+cm);total+=640}
  if(!items.length)continue;
  const pay={id:uid(),parentId:pid,date:ymd(new Date(y,m,Math.min(3,now.getDate()))),items,rent:false,total,credit:0,method:pid==='u1'?'stripe_test':'cash',invoice:pid==='u1'?'req':false};
  items.forEach(k=>{if(k.startsWith('sub:'))paid[k]=pay.id});payments.push(pay);
 }
 const abs={};
 const news=[{id:'n1',title:'Koncert uczniów 14 czerwca',body:'Zapraszamy wszystkie rodziny na koncert w studiu. Zgłoszenia do występu u nauczycieli do końca maja.',pinned:true,published:true,created:ago(2)+'T10:00:00'},
  {id:'n2',title:'Przerwa świąteczna',body:'Od 24 grudnia do 1 stycznia studio jest zamknięte. Lekcje z tych dni przełożymy w porozumieniu z rodzinami.',pinned:false,published:true,created:ago(9)+'T09:00:00'}];
 const evNames=['view','login','booking_created','checkout_started','payment_succeeded','group_joined','lesson_cancelled','absence_reported'],events=[];
 for(let i=0;i<14;i++)for(let j=0;j<(3+((i*7)%5));j++){const nm=evNames[(i+j)%evNames.length];events.push({id:uid(),name:nm,userId:['u1','u2','u3'][j%3],app:'parent',props:{},path:'/',ua:'demo',at:ago(i)+'T1'+(j%9)+':00:00'})}
 events.push({id:uid(),name:'error',userId:'u2',app:'parent',props:{msg:'Przykładowy błąd: brak połączenia',src:'app.js',line:120},path:'/',ua:'demo',at:ago(1)+'T18:20:00'});
 {const zl2=lessons.filter(l=>l.kidId==='k1'&&l.date>ymd(addD(now,8))).sort(cmp)[0];if(zl2)Object.assign(zl2,{status:'cancelled',cancelNote:'Wyjeżdżamy do babci na weekend, Zosia wróci w kolejnym tygodniu.',cancelledBy:'parent',cancelledAt:new Date(Date.now()-36e5*20).toISOString()})}
 const nxt=dw=>{let d=addD(now,3);while(d.getDay()!==dw)d=addD(d,1);return ymd(d)};
 const rooms=[{id:uid(),parentId:'u2',date:nxt(6),start:'14:00',hours:2,price:100,promo:false,band:'Olek & Friends',status:'booked',paid:false},
  {id:uid(),parentId:'u1',date:nxt(3),start:'19:00',hours:1,price:30,promo:true,band:'',status:'booked',paid:false}];
 return {teachers,users,kids,lessons,payments,groups,enr,ovr:{},abs,paid,news,events,rooms,snotes:{},settings:JSON.parse(JSON.stringify(DEF))};
}
db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},news:[],events:[],rooms:[],roomBusy:[],snotes:{},settings:JSON.parse(JSON.stringify(DEF))}:(store.get(KEY)||seed());
for(const k of ['groups','enr','news','events','rooms','roomBusy']) db[k]??=[];
for(const k of ['ovr','abs','paid','snotes']) db[k]??={};
db.settings??=JSON.parse(JSON.stringify(DEF));db.settings.room??={...DEF.room};db.settings.trial??=true;
const save=()=>{if(!LIVE)store.set(KEY,db)};
save();
const price=d=>+db.settings.price[d];
const hm=s=>s?String(s).slice(0,5):s;
const memberRow=(p,m)=>({...p,role:m?m.role:null,credit:m?m.credit:0,teacher_id:m?m.teacher_id:null,rodo_at:m?m.rodo_at:null,photo_consent:m?m.photo_consent:false});
const mapUser=u=>({id:u.id,role:u.role,name:u.name,phone:u.phone,email:u.email,credit:u.credit,lang:u.lang,created:String(u.created_at||'').slice(0,10),teacherId:u.teacher_id||null,notifyEmail:u.notify_email!==false,consKnown:'rodo_at' in u,rodo:u.rodo_at?String(u.rodo_at).slice(0,10):null,photo:!!u.photo_consent});
const mapSet=st=>({price:st.price,rent:st.rent,cancelH:st.cancel_h,dueDay:st.due_day,stub:st.stub_payments,trial:st.trial_enabled!==false,room:{price:st.room_price??DEF.room.price,promo:st.room_promo_price??DEF.room.promo,code:st.room_promo_code??DEF.room.code,open:st.room_open??DEF.room.open,close:st.room_close??DEF.room.close}});
const mapLes=(l,stf)=>({roomId:l.room_id||null,seriesId:l.series_id||null,cancelNote:l.cancel_note||'',cancelledBy:l.cancelled_by||'',cancelledAt:l.cancelled_at||null,id:l.id,kidId:l.kid_id,teacherId:l.teacher_id,instrument:l.instrument,date:l.date,start:hm(l.start),dur:l.dur,price:l.price||0,status:l.status,paid:stf?true:l.paid,trial:!!l.trial,attended:l.attended??null,note:l.note||''});
const mapRoom=x=>({roomId:x.room_id||null,people:x.people||1,id:x.id,parentId:x.user_id,date:x.date,start:hm(x.start),hours:x.hours,price:x.price,promo:x.promo,band:x.band||'',status:x.status,paid:x.paid});
const R=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args);if(error)throw error;return data};
const T=async q=>{const {data,error}=await q;if(error)throw error;return data};
const Live={
 async me(){const {data:{session}}=await sb.auth.getSession();if(!session)return null;const id=session.user.id;
  const [p,m]=await Promise.all([T(sb.from('profiles').select('*').eq('id',id).single()),T(sb.from('studio_members').select('*').eq('user_id',id).eq('studio_id',ST.id))]);
  const u=mapUser(memberRow(p,m[0]));u.member=!!m[0];return u},
 async studio(){const r=await T(sb.from('studios').select('*').eq('slug',SLUG).maybeSingle());if(!r)return null;ST={...r,subtitle:r.subtitle||'',logo_url:r.logo_url||''};return ST},
 joinStudio:rodo=>R('join_studio',{p_rodo:!!rodo}),
 async saveStudio(x){await T(sb.from('studios').update(x).eq('id',ST.id));await Live.studio()},
 async myStudios(){return T(sb.from('studio_members').select('role,studios(slug,name)').eq('user_id',me.id))},
 addFamily:x=>R('admin_add_family',{p_email:x.email,p_name:x.name,p_phone:x.phone||null,p_password:x.pass||null}),
 newPass:pass=>sb.auth.updateUser({password:pass}).then(({error})=>{if(error)throw error}),
 isOwner:()=>R('is_platform_admin',{}),
 studios:()=>T(sb.from('studios').select('*').order('created_at')),
 createStudio:x=>R('create_studio',{p_slug:x.slug,p_name:x.name,p_admin_email:x.email,p_password:x.pass||null}),
 async upload(path,file,type){const {error}=await sb.storage.from('rooms').upload(`${SLUG}/${path}`,file,{contentType:type,upsert:true});if(error)throw error;return sb.storage.from('rooms').getPublicUrl(`${SLUG}/${path}`).data.publicUrl},
 async load(){await Live.load0();await Live.loadV5();try{db.myStudios=await Live.myStudios()}catch(e){db.myStudios=[]}},
 async load0(){
  const role=me&&me.role,adm=role==='admin',stf=role==='staff',studio=adm||stf,t0=ymd(addD(new Date(),-7)),t1=ymd(addD(new Date(),80)),none=Promise.resolve({data:[]});
  if(role==='teacher')return Live.loadTeacher();
  const r=await Promise.all([sb.from('settings').select('*').single(),sb.from('teachers').select('*').order('sort'),sb.from('groups').select('*').order('name'),sb.from('kids').select('*').order('created_at'),sb.from('enrollments').select('*'),
   stf?sb.rpc('staff_lessons',{p_from:ymd(addD(new Date(),-150)),p_to:ymd(addD(new Date(),200))}):sb.from('lessons').select('*'),
   sb.from('session_overrides').select('*'),sb.from('absences').select('*'),
   stf?none:sb.from('payments').select('*').order('created_at'),stf?none:sb.from('paid_items').select('*'),
   adm?sb.from('profiles').select('*'):stf?sb.rpc('staff_people'):sb.from('profiles').select('*').eq('id',me.id),adm?sb.from('studio_members').select('*').eq('studio_id',ST.id):none,
   studio?none:sb.rpc('busy_slots',{p_from:t0,p_to:t1}),studio?none:sb.rpc('group_counts',{p_from:addM(curM(),-1),p_to:addM(curM(),2)}),
   sb.from('news').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60),
   adm?sb.from('app_events').select('*').gte('created_at',new Date(Date.now()-30*864e5).toISOString()).order('created_at',{ascending:false}).limit(3000):none,
   sb.from('room_bookings').select('*').gte('date',ymd(addD(new Date(),-120))),sb.from('session_notes').select('*'),studio?none:sb.rpc('room_busy',{p_from:todayK(),p_to:ymd(addD(new Date(),40))})]);
  // news, events, room bookings, notes (13+) are optional: a missing table must not block the app
  r.slice(13).forEach(x=>{if(x.error){console.warn('optional data unavailable',x.error.message);x.data=[];x.error=null}});
  const bad=r.find(x=>x.error);if(bad)throw bad.error;
  const mem=r.splice(11,1)[0];if(mem.error)throw mem.error;
  const [st,te,gr,ki,en,le,ov,ab,pa,pi,pr0,bu,co,nw,evs,rb,sn,rbz]=r.map(x=>x.data||[]);
  const byId=new Map(pr0.map(x=>[x.id,x])),pr=adm?(mem.data||[]).filter(m=>byId.has(m.user_id)).map(m=>memberRow(byId.get(m.user_id),m)):stf?pr0:[memberRow(pr0[0]||{id:me.id},{role:me.role,credit:me.credit,teacher_id:me.teacherId,rodo_at:me.rodo,photo_consent:me.photo})];
  db={settings:mapSet(st),rooms:rb.map(mapRoom),snotes:Object.fromEntries(sn.map(n=>[n.session_id,n.note])),roomBusy:rbz.map(x=>({roomId:x.room_id,date:x.date,start:hm(x.start),dur:x.dur||x.hours*60})),
   teachers:te.filter(x=>x.active).map(x=>({id:x.id,name:x.name,instr:x.instr||[],color:x.color,hours:x.hours||{},bio:x.bio||'',locHours:x.loc_hours||{}})),
   groups:gr.map(g=>({id:g.id,name:g.name,instrument:g.instrument,teacherId:g.teacher_id,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days||[],active:g.active,roomId:g.room_id||null})),
   kids:ki.map(k=>({id:k.id,parentId:k.parent_id,name:k.name,year:k.birth_year||'',instrument:k.instrument,color:k.color,archived:!!k.archived_at,docImage:!!k.doc_image,docReg:!!k.doc_regulamin})),
   enr:en.map(e=>({id:e.id,groupId:e.group_id,kidId:e.kid_id,from:e.from_month,since:e.since,to:e.to_month})),
   lessons:le.map(l=>mapLes(l,stf)),
   ovr:Object.fromEntries(ov.map(o=>[o.session_id,Object.assign({},o.date?{date:o.date}:{},o.start?{start:hm(o.start)}:{},o.cancelled?{cancelled:true}:{})])),
   abs:Object.fromEntries(ab.map(a=>[a.session_id+':'+a.kid_id,true])),
   payments:pa.map(p=>({id:p.id,parentId:p.parent_id,date:p.date,items:p.items||[],rent:p.rent,total:p.total,credit:p.credit,method:p.method,note:p.note||'',invoice:p.invoice||false})),
   paid:Object.fromEntries(pi.map(p=>[p.key,p.payment_id||1])),
   users:pr.map(mapUser),busy:[],counts:{},
   news:nw.map(n=>({id:n.id,title:n.title,body:n.body,pinned:n.pinned,published:n.published,created:n.created_at})),
   events:evs.map(e=>({id:e.id,name:e.name,userId:e.user_id,app:e.app,props:e.props||{},path:e.path,ua:e.ua,at:e.created_at}))};
  const own=new Map(db.lessons.map(l=>[l.id,l]));
  db.busy=bu.map(b=>({roomId:b.room_id||null,id:b.id,teacherId:b.teacher_id,date:b.date,start:hm(b.start),dur:b.dur,status:'booked',kidId:own.get(b.id)?.kidId||null}));
  co.forEach(c=>{db.counts[c.group_id+'|'+c.month]=c.n});
  me=db.users.find(u=>u.id===me.id)||me;
 },
 async loadV5(){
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
 setNotify:on=>T(sb.from('profiles').update({notify_email:on}).eq('id',me.id)),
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
 async loadTeacher(){
  const r=await Promise.all([sb.from('settings').select('*').single(),sb.from('teachers').select('*').order('sort'),sb.from('groups').select('*').order('name'),sb.from('session_overrides').select('*'),
   sb.rpc('teacher_data',{p_from:ymd(addD(new Date(),-150)),p_to:ymd(addD(new Date(),200))}),
   sb.from('news').select('*').eq('published',true).order('pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60)]);
  if(r[5].error){r[5].data=[];r[5].error=null}
  const bad=r.find(x=>x.error);if(bad)throw bad.error;
  const [st,te,gr,ov,d,nw]=r.map(x=>x.data||[]);
  db={settings:mapSet(st),teacherId:d.teacher_id,
   teachers:te.filter(x=>x.active).map(x=>({id:x.id,name:x.name,instr:x.instr||[],color:x.color,hours:x.hours||{},bio:x.bio||'',locHours:x.loc_hours||{}})),
   groups:gr.map(g=>({id:g.id,name:g.name,instrument:g.instrument,teacherId:g.teacher_id,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days||[],active:g.active,roomId:g.room_id||null})),
   kids:(d.kids||[]).map(k=>({id:k.id,parentId:k.parent_id,name:k.name,year:k.birth_year||'',instrument:k.instrument,color:k.color,docImage:!!k.doc_image,docReg:!!k.doc_regulamin})),
   enr:(d.enrollments||[]).map(e=>({id:e.id,groupId:e.group_id,kidId:e.kid_id,from:e.from_month,since:e.since,to:e.to_month})),
   lessons:(d.lessons||[]).map(l=>mapLes(l,true)),
   ovr:Object.fromEntries(ov.map(o=>[o.session_id,Object.assign({},o.date?{date:o.date}:{},o.start?{start:hm(o.start)}:{},o.cancelled?{cancelled:true}:{})])),
   abs:Object.fromEntries((d.absences||[]).map(a=>[a.session_id+':'+a.kid_id,true])),
   snotes:Object.fromEntries((d.notes||[]).map(n=>[n.session_id,n.note])),
   users:(d.parents||[]).map(p=>({id:p.id,role:'parent',name:p.name,phone:p.phone,email:p.email,photo:!!p.photo_consent,consKnown:true})).concat([me]),
   payments:[],paid:{},busy:[],counts:{},events:[],rooms:[],roomBusy:[],
   news:nw.map(n=>({id:n.id,title:n.title,body:n.body,pinned:n.pinned,published:n.published,created:n.created_at}))};
 },
 book:(kid,tch,ins,dur,start,dates,trial,room)=>R('book_lessons',{p_kid:kid,p_teacher:tch,p_instrument:ins,p_dur:dur,p_start:start,p_dates:dates,...(trial?{p_trial:true}:{}),...(room?{p_room:room}:{})}),
 note:(id,att,note)=>R('set_lesson_note',{p_id:id,p_attended:att,p_note:note}),
 snote:(sid,note)=>R('set_session_note',{p_session:sid,p_note:note}),
 bookRoom:x=>R('book_room',{p_room:x.roomId,p_date:x.date,p_start:x.start,p_hours:x.hours,p_people:x.people,p_band:x.band||''}),
 cancelRoom:id=>R('cancel_room',{p_id:id}),
 createUser:(email,pass,name,role,tid)=>R('admin_create_user',{p_email:email,p_password:pass,p_name:name,p_role:role,p_teacher:tid}),
 setPass:(uid,pass)=>R('admin_set_password',{p_user:uid,p_password:pass}),
 consent:(rodo,photo)=>T(sb.from('studio_members').update(Object.assign({photo_consent:photo},rodo?{rodo_at:new Date().toISOString()}:{})).eq('user_id',me.id).eq('studio_id',ST.id)),
 cancel:(id,note,scope)=>R('cancel_lesson',{p_id:id,...(note?{p_note:note}:{}),...(scope&&scope!=='one'?{p_scope:scope}:{})}),
 join:(g,kid,m)=>R('join_group',{p_group:g,p_kid:kid,p_month:m}),
 leave:e=>R('leave_group',{p_enr:e}),
 absence:(sid,kid,on)=>on?T(sb.from('absences').insert({session_id:sid,kid_id:kid})):T(sb.from('absences').delete().eq('session_id',sid).eq('kid_id',kid)),
 async pay(keys,rent){
  if(CFG.stripe){const {data,error}=await sb.functions.invoke('create-checkout',{body:{keys,rent,return_url:location.origin+location.pathname+'?s='+SLUG}});if(error)throw error;if(data.error)throw new Error(data.error);return data}
  return R('pay_stub',{p_keys:keys,p_rent:rent});
 },
 invoice:id=>R('request_invoice',{p_payment:id}),
 invoiceDone:id=>T(sb.from('payments').update({invoice:'done'}).eq('id',id)),
 cash:(pid,keys)=>R('cash_payment',{p_parent:pid,p_keys:keys}),
 saveTeacher:(id,x)=>T(sb.from('teachers').update({name:x.name,instr:x.instr,hours:x.hours,bio:x.bio}).eq('id',id)),
 addTeacher:x=>T(sb.from('teachers').insert({name:x.name,instr:x.instr,color:x.color,hours:x.hours,sort:x.sort})),
 saveGroup:(id,g)=>{const row={name:g.name,instrument:g.instrument,teacher_id:g.teacherId,dur:g.dur,cap:g.cap,billing:g.billing,price:g.price,days:g.days,active:g.active,room_id:g.roomId||null};return id==='new'?T(sb.from('groups').insert(row)):T(sb.from('groups').update(row).eq('id',id))},
 moveSession:(sid,date,start)=>T(sb.from('session_overrides').upsert({session_id:sid,date,start,cancelled:false})),
 cancelSession:sid=>R('cancel_session',{p_session:sid}),
 restoreSession:sid=>T(sb.from('session_overrides').update({cancelled:false}).eq('session_id',sid)),
 saveSettings:s=>T(sb.from('settings').update({price:s.price,rent:s.rent,cancel_h:s.cancelH,due_day:s.dueDay,trial_enabled:s.trial,room_price:s.room.price,room_promo_price:s.room.promo,room_promo_code:s.room.code,room_open:s.room.open,room_close:s.room.close}).eq('studio_id',ST.id)),
 updateMe:x=>T(sb.from('profiles').update({name:x.name,phone:x.phone,lang:x.lang}).eq('id',me.id)),
 archiveKid:id=>R('archive_kid',{p_kid:id}),
 setRole:(email,role)=>R('set_role',{p_email:email,p_role:role}),
 saveNews:(id,n)=>{const row={title:n.title,body:n.body,pinned:n.pinned,published:n.published};return id==='new'?T(sb.from('news').insert(row)):T(sb.from('news').update({...row,updated_at:new Date().toISOString()}).eq('id',id))},
 delNews:id=>T(sb.from('news').delete().eq('id',id)),
 saveKid:(id,k,pid)=>{const row={name:k.name,birth_year:k.year||null,instrument:k.instrument,color:k.color};return id==='new'?T(sb.from('kids').insert({...row,parent_id:pid||me.id})):T(sb.from('kids').update(row).eq('id',id))}
};
const ERRS=[['bad e-mail','errMail'],['name required','errFill'],['slug taken','pf_exists'],['bad slug','pf_slugHint'],['studio not found','noStudioT'],['platform admins only','notAdmin'],['slot taken','e_slot'],['group is full','full'],['already in group','inGroup'],['too late to move','lateNote'],['already paid','e_paid'],['Invalid login','errBad'],['already registered','errExists'],['Password should','e_pass'],['Email not confirmed','confirmEmail'],['rate limit','e_rate'],['Failed to fetch','offline'],['trial only','e_trial'],['no free room','e_noroom'],['room taken','e_slot'],['another address','e_addr'],['amount is lower','e_amount'],['request is closed','mvClosed'],['only the studio','e_studio'],['switched off','e_trialOff'],['opening hours','e_open']];
const errText=e=>{const m=String(e?.message||e||'');const hit=ERRS.find(([k])=>m.includes(k));return hit?t(hit[1]):t('e_generic')+(m?': '+m.slice(0,120):'')};
async function liveDo(fn,msg,after){
 try{const r=await fn();await Live.load();if(after)after(r);else closeSheet();if(msg)toast(typeof msg==='function'?msg(r):msg);render();return r}
 catch(e){console.error(e);track('action_failed',{msg:String(e?.message||e).slice(0,200)});toast(errText(e));return null}
}
async function liveBoot(){
 sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY'){S.recover=true;render()}});
 const qs=new URLSearchParams(location.search);
 try{
  const th=qs.get('token_hash'),ty=qs.get('type');
  if(th&&ty){const {error}=await sb.auth.verifyOtp({token_hash:th,type:ty});history.replaceState(null,'',keepUrl());
   if(error)S.err=errText(error);else if(ty==='recovery')S.recover=true;else{S.welcome=true;track('email_confirmed')}}
  if(!await Live.studio()){
   // a remembered studio that is gone: fall back to the default one; a typed link that is wrong: say so
   if(!new URLSearchParams(location.search).get('s')&&SLUG!==(CFG.defaultStudio||'grab')){store.set('gag.studio',null);location.replace(location.pathname);return}
   S.nostudio=true;S.booting=false;render();return}
  me=await Live.me();
  if(me&&!me.member&&await pickStudio())return;
  if(me&&me.member&&isAdminRoute()!==isStaffRole(me.role)){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null}
  if(me&&!me.member&&isAdminRoute()){S.err=t('notAdmin');await sb.auth.signOut();me=null}
  if(me){if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;if(me.member)await Live.load()}
 }catch(e){console.error(e);S.err=errText(e);me=null}
 S.booting=false;render();
 if(S.welcome&&me)toast(t('emailOk'));
 if(qs.get('paid')==='1'){toast(t('paidOk'));history.replaceState(null,'',keepUrl())}
}
async function liveSignIn(email,pass){
 S.err='';S.info='';
 const {error}=await sb.auth.signInWithPassword({email,password:pass});
 if(error){S.err=errText(error);render();return}
 me=await Live.me();
 if(!me.member&&await pickStudio())return;
 if(isAdminRoute()?!(me.member&&isStaffRole(me.role)):(me.member&&isStaffRole(me.role))){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null;render();return}
 if(!me.member){render();return}
 if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;track('login',{role:me.role});S.view='cal';S.aview='a_dash';S.sel=todayK();
 try{await Live.load()}catch(e){toast(errText(e))}
 render();
}


const S={booting:LIVE,recover:false,info:'',view:'cal',aview:'a_dash',month:new Date(new Date().getFullYear(),new Date().getMonth(),1),week:monday(new Date()),sel:todayK(),tf:'all',pm:1,pick:null,amode:'login',err:'',q:'',payM:0,reset:false,mv:null};
const isAdminRoute=()=>window.GAG_MODE?window.GAG_MODE==='admin':location.hash==='#admin';
let me=null;
const isStaffRole=r=>r==='admin'||r==='staff'||r==='teacher';
const isTeacher=()=>!!me&&me.role==='teacher';
const isAdmin=()=>!!me&&me.role==='admin';
const isStudio=()=>!!me&&isStaffRole(me.role);
const canMoney=()=>!!me&&me.role==='admin';
const syncMe=()=>{if(LIVE)return;const id=store.get(isAdminRoute()?'gag.admin':'gag.session');const u=db.users.find(x=>x.id===id);me=u&&(isAdminRoute()?isStaffRole(u.role):u.role==='parent')?u:null};

/* events and crash reports (Supabase table app_events; demo keeps them in this browser) */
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
const kid=id=>db.kids.find(k=>k.id===id);
const teacher=id=>db.teachers.find(x=>x.id===id);
const lesson=id=>db.lessons.find(l=>l.id===id);
const group=id=>db.groups.find(g=>g.id===id);
const user=id=>db.users.find(u=>u.id===id);
const parentOf=k=>user(k.parentId)||{name:'—'};
const parents=()=>db.users.filter(u=>u.role==='parent');
const myKids=()=>(isStudio()?db.kids:db.kids.filter(k=>k.parentId===me.id)).filter(k=>!k.archived);
const kidSet=pid=>new Set(db.kids.filter(k=>k.parentId===pid).map(k=>k.id));
const kc=k=>KC[k.color%KC.length];
const live=x=>x.status!=='cancelled';

/* ---------- groups: sessions are generated from the weekly schedule ---------- */
const inM=(e,mk)=>e.from<=mk&&(!e.to||mk<=e.to);
const sinceOf=e=>e.since||e.from+'-01';
const fromTxt=e=>`${t('memberSince')} ${fmt(pd(sinceOf(e)),{day:'numeric',month:'long'})}${e.to?`, ${t('memberTo')} ${fmt(pd(mEnd(e.to)),{day:'numeric',month:'long'})}`:''}`;
const members=(gid,mk)=>db.enr.filter(e=>e.groupId===gid&&inM(e,mk));
const memberCount=(gid,mk)=>LIVE&&!isStudio()?(db.counts[gid+'|'+mk]||0):members(gid,mk).length;
const memberOf=(gid,kidId,mk)=>db.enr.find(e=>e.groupId===gid&&e.kidId===kidId&&inM(e,mk));
const subKey=(eid,mk)=>'sub:'+eid+':'+mk;
const sesKey=(sid,kidId)=>'ses:'+sid+':'+kidId;
const isPaid=k=>!!db.paid[k];
function genSessions(from,to){
 const out=[],a=addD(pd(from),-10),b=addD(pd(to),10);
 for(const g of db.groups){
  if(!g.active)continue;
  for(let d=new Date(a);d<=b;d=addD(d,1)){
   const dw=d.getDay();
   for(const s of g.days)if(s.dow===dw){
    const orig=ymd(d),id=g.id+'@'+orig,ov=db.ovr[id]||{},date=ov.date||orig,start=ov.start||s.start;
    if(date<from||date>to)continue;
    out.push({kind:'group',id,groupId:g.id,teacherId:g.teacherId,instrument:g.instrument,date,start,dur:g.dur,status:ov.cancelled?'cancelled':'booked',orig,moved:!!ov.date,roomId:g.roomId||null});
   }
  }
 }
 return out;
}
function sessionById(id){const orig=id.split('@')[1];if(!orig)return null;return genSessions(ymd(addD(pd(orig),-40)),ymd(addD(pd(orig),40))).find(s=>s.id===id)}
/* items a parent sees: individual lessons + one entry per enrolled child per group session */
function parentItems(from,to){
 const ks=kidSet(me.id);
 const ls=db.lessons.filter(l=>ks.has(l.kidId)&&l.date>=from&&l.date<=to);
 const gs=[];
 genSessions(from,to).forEach(s=>db.enr.filter(e=>ks.has(e.kidId)&&e.groupId===s.groupId&&inM(e,s.orig.slice(0,7))&&s.orig>=sinceOf(e)).forEach(e=>gs.push({...s,kidId:e.kidId,enrId:e.id})));
 const rs=db.rooms.filter(r=>r.parentId===me.id&&r.date>=from&&r.date<=to).map(roomItem);
 return ls.concat(gs,rs);
}
const adminItems=(from,to)=>db.lessons.filter(l=>l.date>=from&&l.date<=to).concat(genSessions(from,to));
const isGrp=x=>x.kind==='group';
const isRoom=x=>x.kind==='room';
const roomItem=r=>({...r,kind:'room',dur:r.hours*60});
const absKey=x=>x.id+':'+x.kidId;
function itemPaid(x){if(!isGrp(x))return x.paid;const g=group(x.groupId);return g.billing==='month'?isPaid(subKey(x.enrId,x.orig.slice(0,7))):isPaid(sesKey(x.id,x.kidId))}

/* ---------- money: one list of charges per family ---------- */
function charges(pid,uptoM,onlyM){
 const ks=kidSet(pid),out=[],last=onlyM||uptoM;
 db.lessons.forEach(l=>{
  if(!ks.has(l.kidId)||!live(l))return;const m=l.date.slice(0,7);if(onlyM?m!==onlyM:m>uptoM)return;
  out.push({key:'les:'+l.id,price:l.price,date:l.date,title:`${kid(l.kidId).name} · ${subj(l.instrument)}`,sub:`${fShort(l.date)}, ${l.start} · ${teacher(l.teacherId).name}`,paid:l.paid,lesson:l});
 });
 db.rooms.forEach(r=>{
  if(r.parentId!==pid||!live(r))return;const m=r.date.slice(0,7);if(onlyM?m!==onlyM:m>uptoM)return;
  out.push({key:'room:'+r.id,price:r.price,date:r.date,title:(spaceOf(r.roomId)?.name||t('room'))+(r.band?' · '+r.band:''),sub:`${fShort(r.date)}, ${r.start}–${fromMin(toMin(r.start)+r.hours*60)}${r.promo?' · '+t('solo'):''}`,paid:r.paid,room:r});
 });
 db.enr.forEach(e=>{
  if(!ks.has(e.kidId))return;const g=group(e.groupId);if(!g)return;
  const end=e.to&&e.to<last?e.to:last;
  monthsBetween(e.from,end).filter(m=>!onlyM||m===onlyM).forEach(m=>{
   if(g.billing==='month'){const key=subKey(e.id,m);out.push({key,price:g.price,date:m+'-01',title:`${kid(e.kidId).name} · ${t('subT')} «${g.name}»`,sub:cap(mName(m)),paid:isPaid(key)})}
   else genSessions(m+'-01',mEnd(m)).filter(s=>s.groupId===g.id&&live(s)&&s.orig.slice(0,7)===m&&s.orig>=sinceOf(e)).forEach(s=>{const key=sesKey(s.id,e.kidId);out.push({key,price:g.price,date:s.date,title:`${kid(e.kidId).name} · ${g.name}`,sub:`${fShort(s.date)}, ${s.start}`,paid:isPaid(key)})});
  });
 });
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
const dueOf=pid=>charges(pid,curM()).filter(c=>!c.paid);
const aheadOf=(pid,mk)=>charges(pid,null,mk).filter(c=>!c.paid&&(!c.lesson||c.lesson.status==='booked')&&(!c.room||c.room.status==='booked'));
function dueInfo(){const n=new Date(),d=new Date(n.getFullYear(),n.getMonth(),db.settings.dueDay);return {date:d,late:n.getDate()>db.settings.dueDay}}
const overdue=pid=>{const d=dueOf(pid);return d.length>0&&(d.some(c=>c.date.slice(0,7)<curM())||new Date().getDate()>db.settings.dueDay)};
function markPaid(keys,payId){keys.forEach(k=>{if(k.startsWith('les:')){const l=lesson(k.slice(4));if(l)l.paid=true}else if(k.startsWith('room:')){const r=db.rooms.find(x=>x.id===k.slice(5));if(r)r.paid=true}else db.paid[k]=payId})}

/* ---------- payments adapter (Stripe stub) ----------
   Production: createSession → POST /api/checkout; the server creates a Stripe Checkout Session in PLN
   (card, BLIK, Przelewy24) and the page goes to session.url; the webhook checkout.session.completed
   marks the charges paid in the database. Here both steps are simulated. */
const Payments={mode:'stub',
 async createSession(p){return {id:'cs_test_'+uid(),amount:p.amount,currency:'pln',items:p.items}},
 async confirm(s){await new Promise(r=>setTimeout(r,900));return {status:'paid',id:s.id}}};

/* ================= icons ================= */
const IC={cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',pay:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',teach:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',prof:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',fam:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2.4.6 4 2.4 4 5.4"/>',plus:'<path d="M12 5v14M5 12h14"/>',left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',out:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',check:'<circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.5 3.5L17 9"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',dash:'<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',week:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M9 9v12M15 9v12"/>',pays:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h4"/>',set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',grp:'<circle cx="7" cy="9" r="2.6"/><circle cx="17" cy="9" r="2.6"/><circle cx="12" cy="7" r="2.6"/><path d="M2 19c.5-3 2.5-4.5 5-4.5M22 19c-.5-3-2.5-4.5-5-4.5M7 20c.5-3.4 2.4-5 5-5s4.5 1.6 5 5"/>'};
IC.megaphone='<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>';IC.mail='<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>';IC.pin='<path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3z"/>';IC.chart='<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
IC.room='<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><circle cx="12" cy="14.5" r="3.6"/><circle cx="12" cy="6.8" r="1.3"/>';IC.gift='<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8c-1.5-3-5-4-5-1.5S10 8 12 8zm0 0c1.5-3 5-4 5-1.5S14 8 12 8z"/>';IC.shield='<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>';IC.key='<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>';IC.note='<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M8 12h8M8 16h6"/>';
IC.pin='<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>';IC.swap='<path d="M7 4 3 8l4 4M3 8h13M17 20l4-4-4-4M21 16H8"/>';IC.lock='<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>';IC.kid='<circle cx="12" cy="7" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/>';IC.coins='<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M9 15v2c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3"/>';
Object.assign(IC,{room:IC.room,a_kids:IC.kid,a_places:IC.pin,a_tstats:IC.coins,a_room:IC.room,t_today:IC.cal,t_students:IC.fam,a_news:IC.megaphone,a_stats:IC.chart,a_dash:IC.dash,a_week:IC.week,a_groups:IC.grp,a_fam:IC.fam,a_pays:IC.pays,a_teach:IC.teach,a_set:IC.set});
const ic=(n,s=20)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const ini=n=>String(n).split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
const chip=(a,v,label,on,c)=>`<button type="button" class="ch${on?' on':''}" data-a="${a}:${v}"${c?` style="--c:${c}"`:''}>${c?'<i></i>':''}${label}</button>`;
const langBtns=()=>`<div class="langs">${LANGS.map(([c,s,n])=>`<button class="${lang===c?'on':''}" data-a="lang:${c}" aria-label="${n}">${s}</button>`).join('')}</div>`;
const langOpts=()=>LANGS.map(([c,,n])=>`<option value="${c}"${lang===c?' selected':''}>${n}</option>`).join('');
const DEF_STUDIO={slug:'grab',name:'GRAB STUDIO',subtitle:'Muzyka i plastyka · Kraków',logo_url:'',brand:'#1e2f23',accent:'#f2ab26',email:'grabagitstudio@gmail.com',phone:'+48 667 932 476',website:'https://grabagitstudio.pl/',rules_url:'https://grabagitstudio.pl/'};
let ST={...DEF_STUDIO,...(LIVE?(SLUG==='grab'?{}:{slug:SLUG,name:'',subtitle:'',email:'',phone:'',website:'',rules_url:''}):(db.studio||{}))};
const HEX=/^#[0-9a-f]{6}$/i;
function applyStudio(){
 const r=document.documentElement.style,b=HEX.test(ST.brand)?ST.brand:'#1e2f23',a=HEX.test(ST.accent)?ST.accent:'#f2ab26';
 r.setProperty('--forest',b);r.setProperty('--forest2',`color-mix(in srgb,${b} 84%,#fff)`);r.setProperty('--brand',`light-dark(${b},#eceee9)`);r.setProperty('--acc',a);
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=b;
}
const grabMark=()=>ST.slug==='grab'&&/^grab/i.test(ST.name||'');   // the built-in GRAB mark only for GRAB itself
const logoEl=(h,cls)=>{const st=h?` style="height:${h}px${ST.logo_url||grabMark()?'':`;font-size:${Math.round(h*.52)}px`}"`:'';
 return ST.logo_url?`<img class="logo img${cls?' '+cls:''}" src="${esc(ST.logo_url)}" alt=""${st}>`:grabMark()?`<span class="logo${cls?' '+cls:''}" aria-hidden="true"${st}></span>`:`<span class="logo ini${cls?' '+cls:''}" aria-hidden="true"${st}>${esc((ST.name||'').trim().charAt(0).toUpperCase())}</span>`};
const lockup=(sub,h)=>`<div class="lock">${logoEl(h||40)}<div class="wm">${esc(ST.name)}${sub?`<small>${sub}</small>`:''}</div></div>`;
const studioLink=admin=>{const base=location.origin+location.pathname.replace(/[^/]*$/,'');return LIVE?base+(admin?'admin.html':'')+'?s='+ST.slug:location.origin+location.pathname+(admin?'#admin':'')};
const keepUrl=()=>location.pathname+(new URLSearchParams(location.search).get('s')?'?s='+SLUG:'');
const schedTxt=g=>g.days.slice().sort((a,b)=>((a.dow+6)%7)-((b.dow+6)%7)).map(d=>wdS(d.dow)).join(', ')+' · '+(g.days[0]?.start||'')+' · '+g.dur+' '+t('min');
const priceTxt=g=>`${zl(g.price)} <small>${g.billing==='month'?t('perMonth'):t('perSes')}</small>`;

/* ================= router ================= */
const root=$('#root'),ov=$('#ov'),sh=$('#sh');
function render(){
 document.documentElement.lang=lang;syncMe();
 applyStudio();
 if(S.booting){root.innerHTML=`<div class="alog">${lockup(t('loading'),64)}</div>`;return}
 if(S.nostudio){renderNoStudio();return}
 if(S.choose){renderChoose();return}
 if(S.recover){renderRecover();return}
 document.title=isAdminRoute()?ST.name+' · '+t('adm'):t('calOf').replace('{studio}',ST.name);
 if(isAdminRoute()){me?renderAdmin():renderAdminLogin()}else{me?(me.member===false?renderJoin():renderParent()):renderAuth()}
}

/* ================= PARENT APP ================= */
function renderAuth(){
 const reg=S.amode==='reg';
 root.innerHTML=`<div class="auth"><section class="hero">${logoEl(0,'mark')}<div class="wm">${esc(ST.name).replace(' ','<br>')}</div>
 <div class="copy"><h1>${t('heroT')}</h1><p>${t('heroS')}</p><ul><li>${ic('cal')} ${t('f1')}</li><li>${ic('grp')} ${t('f2')}</li><li>${ic('pay')} ${t('f3')}</li>${db.settings.trial!==false?`<li>${ic('gift')} ${t('f4')}</li>`:''}</ul></div></section>
 <section class="aw"><div class="af">${langBtns()}
 <div class="seg"><button class="${reg?'':'on'}" data-a="amode:login">${t('login')}</button><button class="${reg?'on':''}" data-a="amode:reg">${t('reg')}</button></div>
 <form id="fauth" class="form" novalidate>
 ${reg?`<label>${t('name')}<input id="a-name" name="name" type="text" autocomplete="name"></label><label>${t('phone')}<input id="a-phone" name="phone" type="tel" autocomplete="tel"></label>`:''}
 <label>${t('email')}<input id="a-email" name="email" type="email" autocomplete="email"></label>
 <label>${t('pass')}<input id="a-pass" name="pass" type="password" autocomplete="${reg?'new-password':'current-password'}"></label>
 ${reg?`<label class="cons"><input type="checkbox" name="rodo" id="a-rodo"><span>${tl('rodoL')}</span></label>`:''}
 <p class="err">${esc(S.err)}</p>${S.info?`<div class="box">${esc(S.info)}</div>`:''}
 <button class="btn pri wide" type="submit">${reg?t('doReg'):t('doLogin')}</button></form>
 ${LIVE?(reg?'':`<button class="lnk" data-a="forgot">${t('forgot')}</button>`):`<p class="note" style="margin:0">${t('demo')}</p>
 <div class="demo"><button class="btn ghost" data-a="demo:marta@example.com">${t('demoP')}</button></div>
 <p class="note">${t('demoNote')}</p>`}</div></section></div>`;
}
function renderRecover(){
 root.innerHTML=`<div class="alog"><div class="af">${lockup('',52)}<h1 style="font-size:22px">${t('newPass')}</h1><form id="fnewpass" class="form"><label>${t('pass')}<input id="np-pass" name="pass" type="password" autocomplete="new-password" minlength="8" required></label><p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('setPass')}</button></form></div></div>`;
}
function login(u){track('login',{role:u.role});store.set(isStaffRole(u.role)?'gag.admin':'gag.session',u.id);S.err='';S.view='cal';S.aview='a_dash';S.sel=todayK();render()}

/* home */
function onboard(step){
 if(!S.obShown){S.obShown=true;track('onboarding_shown',{step})}
 const tr=db.settings.trial!==false&&myKids()[0]&&trialOk(myKids()[0].id);
 const st=[['ob_s1','ob_s1d','kidedit:new','addKid'],['ob_s2',tr?'trialD':'ob_s2d','book',tr?'ob_trial':'book'],['ob_s3','ob_s3d','nav:pay','nav_pay']];
 return `<section class="panel ob"><div class="obh">${logoEl(0)}<div><h2>${t('ob_title')}</h2><p class="note">${t('ob_text')}</p></div></div>
 <ol class="obs">${st.map((x,i)=>`<li class="${i<step?'done':i===step?'cur':''}"><span class="obn">${i<step?ic('check',18):i+1}</span><div><b>${t(x[0])}</b><small>${t(x[1])}</small></div>${i===step?`<button class="btn ${i===0?'hot':'pri'}" data-a="${x[2]}">${i===0?ic('plus'):''} ${t(x[3])}</button>`:''}</li>`).join('')}</ol></section>`;
}
function newsStrip(){
 const ns=db.news.filter(n=>n.published);if(!ns.length)return '';
 const fresh=n=>Date.now()-Date.parse(n.created)<7*864e5;
 return `<section class="news">${ns.slice(0,2).map(n=>`<button class="nw" data-a="news:${n.id}"><span class="nwh">${n.pinned?ic('pin',15):ic('megaphone',15)} ${esc(fmt(new Date(n.created),{day:'numeric',month:'short'}))}${fresh(n)?`<i class="dot"></i>`:''}</span><b>${esc(n.title)}</b><small>${esc(n.body.slice(0,130))}${n.body.length>130?'…':''}</small></button>`).join('')}${ns.length>2?`<button class="nw more" data-a="newsall">${t('newsAll')} (${ns.length})</button>`:''}</section>`;
}
function vHome(){
 const ks0=myKids(),cons=consPanel();
 if(!ks0.length)return cons+newsStrip()+onboard(0);
 const now=new Date(),y=S.month.getFullYear(),mo=S.month.getMonth();
 const all=parentItems(ymd(addD(new Date(y,mo,1),-7)),ymd(addD(new Date(y,mo+1,0),14)));
 const soon=parentItems(todayK(),ymd(addD(now,62))).filter(x=>live(x)&&dtOf(x)>now).sort(cmp);
 const card=(a,icon,lb,body,cls='')=>`<button class="cd ${cls}" data-a="${a}"><span class="lb">${ic(icon,18)} ${lb}</span>${body}</button>`;
 const nx=soon.find(x=>!isRoom(x)),due=dueOf(me.id),ahead=soon.filter(x=>!isGrp(x)&&!isRoom(x)&&x.paid).length,di=dueInfo();
 const nxTitle=nx?(isGrp(nx)?group(nx.groupId).name:subj(nx.instrument)):'';
 const cards=card(nx?(isGrp(nx)?`gp:${nx.id}~${nx.kidId}`:'les:'+nx.id):'book','cal',t('c_next'),nx?`<b>${esc(kid(nx.kidId).name)} · ${esc(nxTitle)}</b><big>${nx.start}</big><small>${esc(teacher(nx.teacherId).name)}</small><span class="stub"><small>${fmt(pd(nx.date),{weekday:'short'})}</small><strong>${pd(nx.date).getDate()}</strong><small>${fmt(pd(nx.date),{month:'short'})}</small></span>`:`<big>—</big><small>${t('noNext')}</small>`,'tix')
  +card('nav:pay','pay',t('c_due'),`<big>${zl(sumP(due))}</big><small>${due.length?pN(due.length):t('allPaid')}</small>${due.length?`<em class="ddl${di.late?' late':''}">${ic('cal',14)} ${t(di.late?'dueWas':'dueDate').replace('{x}',fmt(di.date,{day:'numeric',month:'long'}))}</em>`:''}`,due.length?'warn':'')
  +card('nav:pay','check',t('c_ahead'),`<big>${ahead}</big><small>${lw(ahead)}${me.credit?' · '+t('credit')+' '+zl(me.credit):''}</small>`);
 const started=soon.length||db.enr.some(e=>ks0.some(k=>k.id===e.kidId)&&(!e.to||e.to>=curM()));
 return `${cons}${movesPanel()}<div class="cards">${cards}</div>${started?'':onboard(1)}${newsStrip()}<div class="home"><section class="panel">${calHTML(all)}</section><section class="panel dayp">${dayHTML(all)}</section></div>`;
}
const colorOf=x=>isRoom(x)?ROOMC:isStudio()?teacher(x.teacherId).color:kc(kid(x.kidId));
function calHTML(ls){
 const y=S.month.getFullYear(),mo=S.month.getMonth(),first=new Date(y,mo,1),off=(first.getDay()+6)%7,start=addD(first,-off);
 const rows=Math.ceil((off+new Date(y,mo+1,0).getDate())/7),tk=todayK(),by={};
 ls.forEach(l=>{if(live(l))(by[l.date]??=[]).push(l)});
 let cells='';
 for(let i=0;i<rows*7;i++){
  const d=addD(start,i),k=ymd(d),arr=(by[k]||[]).sort(cmp);
  const dots=arr.slice(0,4).map(l=>`<i class="${itemPaid(l)?'':'o'}" style="--c:${colorOf(l)}"></i>`).join('');
  cells+=`<button class="d${d.getMonth()!==mo?' out':''}${k===S.sel?' sel':''}${k===tk?' now':''}${d.getDay()===0?' sun':''}" data-a="day:${k}" aria-label="${esc(fLong(d))}${arr.length?', '+zN(arr.length):''}"><span>${d.getDate()}</span><em>${dots}</em></button>`;
 }
 const dow=[...Array(7)].map((_,i)=>`<span>${fmt(new Date(2024,0,1+i),{weekday:'short'})}</span>`).join('');
 const leg=myKids().map(k=>`<span><i style="--c:${kc(k)}"></i>${esc(k.name)}</span>`).join('');
 return `<div class="calh"><button class="btn ghost" data-a="today">${t('today')}</button><div class="mid"><button class="ib" data-a="prev" aria-label="‹">${ic('left')}</button><h2>${mName(ymd(S.month).slice(0,7))} ${y}</h2><button class="ib" data-a="next" aria-label="›">${ic('right')}</button></div><button class="fab" data-a="book:${S.sel}" aria-label="${t('book')}">${ic('plus')}</button></div>
 <div class="dow">${dow}</div><div class="grid">${cells}</div>
 <div class="leg">${leg}<span><i class="f"></i>${t('legPaid')}</span><span><i class="o"></i>${t('legUnpaid')}</span></div>`;
}
function dayHTML(ls){
 const arr=ls.filter(l=>l.date===S.sel).sort(cmp);
 return `<h2>${fLong(pd(S.sel))}</h2>${arr.length?`<div class="list">${arr.map(itemHTML).join('')}</div>`:`<p class="empty">${t('noLessons')}</p>`}${S.sel>=todayK()?`<button class="btn ghost wide" data-a="book:${S.sel}">${ic('plus')} ${t('bookDay')}</button>`:''}`;
}
function badge(x){
 if(!isGrp(x)&&!isRoom(x)&&x.status==='booked'&&moveFor(x.id))return `<span class="bd req">${ic('swap',13)} ${t('st_req')}</span>`;
 if(!isGrp(x)&&!isRoom(x)&&x.trial&&x.status==='booked')return `<span class="bd trial">${ic('gift',13)} ${t('st_trial')}</span>`;
 if(isStudio()&&!canMoney()&&!isGrp(x))return x.status==='cancelled'?`<span class="bd mute">${t('st_cancelled')}</span>`:x.status==='late'?`<span class="bd warn">${t('st_late')}</span>`:'';
 if(x.status==='cancelled')return `<span class="bd mute">${t('st_cancelled')}</span>`;
 if(isGrp(x)){
  if(isStudio()){const g=group(x.groupId);return `<span class="bd mute">${members(g.id,x.orig.slice(0,7)).length}/${g.cap}</span>`}
  if(db.abs[absKey(x)])return `<span class="bd mute">${t('st_absent')}</span>`;
  const g=group(x.groupId),p=itemPaid(x);
  return g.billing==='month'?`<span class="bd ${p?'ok':'warn'}">${p?t('st_subPaid'):t('st_subDue')}</span>`:`<span class="bd ${p?'ok':'warn'}">${p?t('st_paid'):t('st_unpaid')}</span>`;
 }
 if(x.status==='late')return `<span class="bd ${x.paid?'ok':'warn'}">${t('st_late')}</span>`;
 return x.paid?`<span class="bd ok">${t('st_paid')}</span>`:`<span class="bd warn">${t('st_unpaid')}</span>`;
}
function itemHTML(x){
 if(isRoom(x))return `<button class="les room ${x.status}" data-a="room:${x.id}" style="--c:${ROOMC}"><span class="tm">${x.start}<small>${x.hours} h</small></span><span class="inf"><b>${esc(spaceOf(x.roomId)?.name||t('room'))}${x.band?' · '+esc(x.band):''}</b><small>${isStudio()?esc(user(x.parentId)?.name||''):fromMin(toMin(x.start)+x.hours*60)}${x.promo?' · '+t('solo'):''}</small></span>${badge(x)}</button>`;
 const te=teacher(x.teacherId);
 if(isGrp(x)){
  const g=group(x.groupId);
  if(isStudio())return `<button class="les grp ${x.status}" data-a="gs:${x.id}" style="--c:${te.color}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(g.name)}</b><small>${t('group')} · ${subj(g.instrument)}</small></span>${badge(x)}</button>`;
  return `<button class="les grp ${x.status}" data-a="gp:${x.id}~${x.kidId}" style="--c:${colorOf(x)}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(kid(x.kidId).name)} · ${esc(g.name)}</b><small>${t('group')} · ${esc(te.name)}</small></span>${badge(x)}</button>`;
 }
 const k=kid(x.kidId);
 if(x.cancelNote&&x.status!=='booked')return `<button class="les ${x.status}" data-a="les:${x.id}" style="--c:${colorOf(x)}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(k.name)} · ${subj(x.instrument)}</b><small>„${esc(x.cancelNote.length>60?x.cancelNote.slice(0,60)+'…':x.cancelNote)}”</small></span>${badge(x)}</button>`;
 const sub=isTeacher()?(x.attended===true?'✓ '+t('wasHere'):x.attended===false?t('wasNot'):esc(parentOf(k).name)):isStudio()?esc(parentOf(k).name):esc(te.name)+(x.note?' · '+t('noteFromT'):'');
 return `<button class="les ${x.status}" data-a="les:${x.id}" style="--c:${colorOf(x)}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(k.name)} · ${subj(x.instrument)}</b><small>${sub}</small></span>${badge(x)}</button>`;
}

/* ================= sheets ================= */
let lastFocus=null;
function openSheet(html,drawer){lastFocus=document.activeElement;ov.classList.toggle('dr',!!drawer);sh.innerHTML=html;ov.hidden=false;document.body.style.overflow='hidden';sh.querySelector('button,input')?.focus({preventScroll:true})}
function closeSheet(){ov.hidden=true;sh.innerHTML='';document.body.style.overflow='';bk=null;co=null;S.mv=null;lastFocus?.focus?.({preventScroll:true})}
const head=(title,extra='')=>`<header class="shh"><h2>${title}</h2>${extra}<button class="ib" data-a="close" aria-label="${t('close')}">${ic('x')}</button></header>`;

/* booking: individual lessons or group enrollment */
let bk=null;
function fixBook(keepDate){
 const ts=db.teachers.filter(x=>x.instr.includes(bk.instrument));
 if(!ts.find(x=>x.id===bk.teacherId))bk.teacherId=ts[0]?.id;
 const te=teacher(bk.teacherId);if(!te||keepDate)return;
 const ok=k=>works(te,k)&&slots(te.id,k,bk.dur,bk.kidId,bk.editId).length;
 if(!ok(bk.date)){const b=pd(bk.date>=todayK()?bk.date:todayK());for(let i=0;i<28;i++){const k=ymd(addD(b,i));if(ok(k)){bk.date=k;break}}}
}
function bookDates(){return datesFrom(bk.date)}
const terms=()=>bk.extra.concat(bk.start?[{date:bk.date,start:bk.start}]:[]);
function datesFrom(date){
 const b=pd(date),out=[b];
 if(bk.repeat==='month'){let d=addD(b,7);while(d.getMonth()===b.getMonth()){out.push(d);d=addD(d,7)}}
 else if(bk.repeat==='4'||bk.repeat==='8'){for(let i=1;i<+bk.repeat;i++)out.push(addD(b,7*i))}
 return out;
}
function openBook(o={}){
 const ks=o.parentId?db.kids.filter(k=>k.parentId===o.parentId):myKids();
 if(!ks.length){toast(t('needKid'));if(!isStudio())openKid('new');return}
 const k=ks.find(x=>x.id===o.kidId)||ks[0];
 bk={trial:!o.edit&&trialOk(k.id),extra:[],mode:o.mode||'indiv',kidId:k.id,instrument:k.instrument,teacherId:null,dur:45,date:o.date&&o.date>=todayK()?o.date:todayK(),start:null,repeat:'once',editId:null,want:o.start||null,gid:o.gid||null,gm:curM(),pool:o.parentId||null};
 if(o.teacherId){const te=teacher(o.teacherId);bk.teacherId=te.id;if(!te.instr.includes(bk.instrument))bk.instrument=te.instr[0]}
 if(o.edit){const l=lesson(o.edit);Object.assign(bk,{kidId:l.kidId,instrument:l.instrument,teacherId:l.teacherId,dur:l.dur,date:l.date>=todayK()?l.date:todayK(),editId:l.id,scope:'one',note:'',now:false,exIds:[l.id],room:isStudio()?l.roomId||null:null,want:l.start})}
 if(o.room)bk.room=o.room;
 fixBook(!!o.start);
 if(o.start&&slots(bk.teacherId,bk.date,bk.dur,bk.kidId).includes(o.start))bk.start=o.start;
 openSheet('');renderBook();
}
function kidPicker(){
 const pool=bk.pool?db.kids.filter(k=>k.parentId===bk.pool):myKids();
 if(isStudio()&&!bk.pool)return `<select id="b-kid" data-bkid>${parents().map(p=>{const kk=db.kids.filter(x=>x.parentId===p.id);return kk.length?`<optgroup label="${esc(p.name)}">${kk.map(x=>`<option value="${x.id}"${x.id===bk.kidId?' selected':''}>${esc(x.name)} · ${subj(x.instrument)}</option>`).join('')}</optgroup>`:''}).join('')}</select>`;
 return `<div class="chips">${pool.map(x=>chip('kid',x.id,esc(x.name),x.id===bk.kidId,kc(x))).join('')}</div>`;
}
function renderBook(){
 const body=sh.querySelector('.shb'),top=body?body.scrollTop:0,strip=sh.querySelector('.strip'),sl0=strip?strip.scrollLeft:null;
 const ed=!!bk.editId,k=kid(bk.kidId);
 const modeSeg=ed?'':bookSeg();
 if(bk.mode==='group'){renderBookGroup(modeSeg);return}
 if(bk.mode==='room'){renderRoom(modeSeg);return}
 const te=teacher(bk.teacherId);
 const ts=db.teachers.filter(x=>x.instr.includes(bk.instrument));
 const sl=(te?slots(te.id,bk.date,bk.dur,bk.kidId,bk.exIds||bk.editId):[]).filter(x=>!bk.extra.some(e=>e.date===bk.date&&toMin(x)<toMin(e.start)+bk.dur&&toMin(e.start)<toMin(x)+bk.dur));
 if(ed&&bk.scope==='following'){const l0=lesson(bk.editId),set=moveSet(l0,'following'),dl=Math.round((pd(bk.date)-pd(l0.date))/864e5);sl.splice(0,sl.length,...sl.filter(st=>set.slice(1).every(x=>{const nd=ymd(addD(pd(x.date),dl)),m=toMin(st),loc=teacherLoc(te,nd,m,m+x.dur);return loc&&!busyOn(nd,te.id,x.kidId,bk.exIds).some(o=>overl(m,x.dur,o))&&pickRoom(loc,nd,st,x.dur,bk.exIds)!==false})))}
 if(bk.start&&!sl.includes(bk.start))bk.start=null;
 const days=[...Array(28)].map((_,i)=>addD(pd(todayK()),i));
 const n=ed?1:terms().reduce((a,x)=>a+datesFrom(x.date).length,0),trial=!ed&&bk.trial&&trialOk(bk.kidId),tot=price(bk.dur)*n-(trial&&n?price(bk.dur):0);
 sh.innerHTML=head(ed?t('reschedule'):t('book'))+`<div class="shb">${modeSeg}
 ${ed?`<div class="box">${esc(k.name)} · ${subj(bk.instrument)} · ${bk.dur} ${t('min')}</div>`:`
 <fieldset><legend>${t('who')}</legend>${kidPicker()}</fieldset>
 <fieldset><legend>${t('instrument')}</legend><div class="chips">${activeSubj().map(x=>x.id).map(i=>chip('ins',i,subj(i),i===bk.instrument)).join('')}</div></fieldset>`}
 ${!ed&&trialOk(bk.kidId)?`<label class="trialck"><input type="checkbox" data-trial${bk.trial?' checked':''}><span class="ti">${ic('gift',22)}</span><span><b>${t('trialOn')}</b><small>${t('trialD')}</small></span></label>`:''}
 <fieldset><legend>${t('teacher')}</legend><div class="chips">${ts.map(x=>chip('tch',x.id,esc(x.name),x.id===bk.teacherId,x.color)).join('')}</div></fieldset>
 ${ed?'':`<fieldset><legend>${t('length')}</legend><div class="chips">${[30,45,60].map(d=>chip('dur',d,`${d} ${t('min')} · ${zl(price(d))}`,d===bk.dur)).join('')}</div></fieldset>`}
 <fieldset><legend>${t('day')}</legend><div class="strip">${days.map(d=>{const kk=ymd(d);return `<button type="button" class="dy${kk===bk.date?' on':''}" data-a="bday:${kk}"${works(te,kk)?'':' disabled'}><small>${fmt(d,{weekday:'short'})}</small><b>${d.getDate()}</b><small>${fmt(d,{month:'short'})}</small></button>`}).join('')}</div></fieldset>
 <fieldset><legend>${t('time')} · ${esc(fLong(pd(bk.date)))}</legend>${sl.length?`<div class="chips tms">${sl.map(s=>chip('bt',s,s,s===bk.start)).join('')}</div>`:`<p class="note">${t('noSlots')}</p>`}</fieldset>
 ${locBlock()}${ed?moveExtras():''}
 ${ed?'':`<div class="terms">${bk.extra.map((x,i)=>`<span class="term">${esc(cap(fmt(pd(x.date),{weekday:'short'})))} ${fmt(pd(x.date),{day:'numeric',month:'short'})} · ${x.start}<button type="button" data-a="brm:${i}" aria-label="${t('delete')}">${ic('x',14)}</button></span>`).join('')}${bk.start?`<button type="button" class="btn ghost" data-a="badd">${ic('plus')} ${t('addDay')}</button>`:''}</div>${bk.extra.length?`<p class="note">${t('termsHint')}</p>`:''}`}
 ${ed?'':`<fieldset><legend>${t('repeat')}</legend><div class="chips">${['once','month','4','8'].map(r=>chip('rep',r,t('rep_'+r),r===bk.repeat)).join('')}</div></fieldset>`}
 </div><footer class="shf"><div>${ed?'':`<small>${t('total')} · ${lessonsN(n)}${trial&&n?' · '+t('trialIncl'):''}</small><b>${zl(tot)}</b>`}</div><button class="btn pri" data-a="bsave"${(ed?bk.start:terms().length)?'':' disabled'}>${ed?(bk.now?t('saveNew'):t('sendReq')):t('confirmBook')}</button></footer>`;
 sh.querySelector('.shb').scrollTop=top;
 const ns=sh.querySelector('.strip');if(sl0!==null)ns.scrollLeft=sl0;else{const on=ns.querySelector('.on');if(on)ns.scrollLeft=on.offsetLeft-ns.offsetLeft-8}
}
function groupState(g,kidId,mk){const n=memberCount(g.id,mk);return {n,full:n>=g.cap,inG:!!memberOf(g.id,kidId,mk)}}
function renderBookGroup(modeSeg){
 const gs=db.groups.filter(g=>g.active);
 if(bk.gid&&!gs.find(g=>g.id===bk.gid))bk.gid=null;
 const ms=[curM(),addM(curM(),1)];
 const g=group(bk.gid),st=g&&groupState(g,bk.kidId,bk.gm);
 sh.innerHTML=head(t('book'))+`<div class="shb">${modeSeg}<p class="note">${t('grpHint')}</p>
 <fieldset><legend>${t('who')}</legend>${kidPicker()}</fieldset>
 <fieldset><legend>${t('startFrom')}</legend><div class="chips">${ms.map(m=>chip('bgm',m,cap(mName(m)),m===bk.gm)).join('')}</div></fieldset>
 <fieldset><legend>${t('groupsT')}</legend>${gs.length?`<div class="gpick">${gs.map(x=>{const s=groupState(x,bk.kidId,bk.gm),free=x.cap-s.n;return `<button type="button" class="gc${x.id===bk.gid?' on':''}" data-a="bgid:${x.id}"${s.full&&!s.inG?' disabled':''}><b>${esc(x.name)}</b><span class="price">${priceTxt(x)}</span><small>${subj(x.instrument)} · ${esc(teacher(x.teacherId).name)}</small><small>${schedTxt(x)} · ${s.inG?t('inGroup'):s.full?t('full'):`${t('free')}: ${free} ${plw(free,'sw')}`}</small></button>`}).join('')}</div>`:`<p class="note">${t('noGroups')}</p>`}</fieldset>
 </div><footer class="shf"><div>${g?`<small>${esc(g.name)}</small><b>${zl(g.price)}</b>`:''}</div><button class="btn pri" data-a="gjoin"${g&&!st.full&&!st.inG?'':' disabled'}>${t('join')}</button></footer>`;
}
function joinGroup(){
 const g=group(bk.gid);if(!g)return;const st=groupState(g,bk.kidId,bk.gm);if(st.full||st.inG)return;
 track('group_joined',{group:g.name});
 if(LIVE)return liveDo(()=>Live.join(g.id,bk.kidId,bk.gm),t('joined')+': '+g.name);
 const prev=db.enr.find(e=>e.groupId===g.id&&e.kidId===bk.kidId&&e.to&&e.to===addM(bk.gm,-1));
 if(prev)prev.to=null;else db.enr.push({id:uid(),groupId:g.id,kidId:bk.kidId,from:bk.gm,since:bk.gm===curM()?todayK():bk.gm+'-01',to:null});
 save();closeSheet();toast(t('joined')+': '+g.name);render();
}
function jumpTo(k){S.sel=k;const d=pd(k);S.month=new Date(d.getFullYear(),d.getMonth(),1);S.week=monday(d)}

/* individual lesson detail (parents and studio) */

/* group session: parent view */
function openGroupParent(arg){
 const [sid,kidId]=arg.split('~'),s=sessionById(sid);if(!s)return;
 const g=group(s.groupId),k=kid(kidId),e=memberOf(g.id,kidId,s.orig.slice(0,7)),x={...s,kidId,enrId:e?.id};
 const fut=dtOf(s)>new Date(),ab=!!db.abs[sid+':'+kidId],paid=itemPaid(x);
 const key=g.billing==='month'?subKey(e.id,s.orig.slice(0,7)):sesKey(sid,kidId);
 const b=[];
 if(live(s)&&!paid)b.push(`<button class="btn pri" data-a="payone:${key}">${g.billing==='month'?t('paySub'):t('pay')} ${zl(g.price)}</button>`);
 if(fut&&live(s))b.push(`<button class="btn ghost" data-a="absent:${sid}~${kidId}">${ab?t('absentUndo'):t('absent')}</button>`);
 openSheet(head(esc(k.name)+' · '+esc(g.name))+`<div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(s.date)))}, ${s.start}–${fromMin(toMin(s.start)+s.dur)}${s.moved?`<br><small class="note">${t('movedFrom')} ${fShort(s.orig)}</small>`:''}</dd>
 <dt>${t('teacher')}</dt><dd>${esc(teacher(g.teacherId).name)}</dd>
 <dt>${t('group')}</dt><dd>${schedTxt(g)}</dd>
 <dt>${t('price')}</dt><dd>${priceTxt(g)} &nbsp;${badge(x)}</dd>
 <dt>${t('place')}</dt><dd>${gplace(g)}</dd></dl>${noteBox(db.snotes[sid])}${fut&&live(s)?`<div class="box">${t('absentNote')}</div>`:''}</div>
 <footer class="shf"><div class="row">${b.join('')||`<button class="btn ghost" data-a="close">${t('close')}</button>`}</div></footer>`);
}
function openLeave(eid){
 const e=db.enr.find(x=>x.id===eid),g=group(e.groupId);
 openSheet(head(t('leave'))+`<div class="shb"><p><b>${esc(kid(e.kidId).name)} · ${esc(g.name)}</b></p><div class="box">${t('leaveQ')}</div></div><footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('keep')}</button><button class="btn hot" data-a="doleave:${eid}">${t('leave')}</button></div></footer>`);
}
function leaveGroup(eid){track('group_left');if(LIVE)return liveDo(()=>Live.leave(eid),t('left'));const e=db.enr.find(x=>x.id===eid);if(e.from>curM())db.enr=db.enr.filter(x=>x!==e);else e.to=curM();save();closeSheet();toast(t('left'));render()}

/* checkout (Stripe stub) */
let co=null;
function openCheckout(items,rent){
 if(!items.length&&!rent)return;
 const subT=sumP(items)+(rent?db.settings.rent:0),cr=Math.min(me.credit||0,subT);
 co={items,rent,cr,total:subT-cr,state:'idle'};track('checkout_started',{items:items.length,total:subT-cr});openSheet('');renderCO();
}
function renderCO(){
 const rows=co.items.map(c=>`<li><span>${esc(c.title)}<small>${esc(c.sub)}</small></span><b>${zl(c.price)}</b></li>`).join('');
 sh.innerHTML=`<header class="shh stripe"><h2>${ic('lock',18)} ${t('checkout')}</h2>${LIVE&&CFG.stripe?'':'<span class="tag test">Stripe · test</span>'}<button class="ib" data-a="close" aria-label="${t('close')}">${ic('x')}</button></header><div class="shb">${co.state==='done'?`<div class="okb">${ic('check')}<b>${t('paidOk')}</b><span>${zl(co.total)}</span></div>`:`
 <ul class="rows">${rows}${co.rent?`<li><span>${t('rental')}</span><b>${zl(db.settings.rent)}</b></li>`:''}${co.cr?`<li><span>${t('credit')}</span><b>−${zl(co.cr)}</b></li>`:''}</ul>
 <div class="sumr"><span>${t('total')}</span><b>${zl(co.total)}</b></div><p class="note">${LIVE&&CFG.stripe?t('stripeLive'):t('stripeNote')}</p>`}</div>
 <footer class="shf">${co.state==='done'?`<button class="btn pri wide" data-a="close">${t('close')}</button>`:`<button class="btn pri wide" data-a="copay"${co.state==='busy'?' disabled':''}>${co.state==='busy'?t('processing'):(LIVE&&CFG.stripe?t('goPay'):t('paySim'))+' · '+zl(co.total)}</button>`}</footer>`;
}
async function doPay(){
 co.state='busy';renderCO();
 const keys=co.items.map(c=>c.key);
 if(LIVE){
  try{const r=await Live.pay(keys,co.rent);if(r&&r.url){track('stripe_redirect',{total:co.total});location.href=r.url;return}track('payment_succeeded',{total:co.total,mode:'stub'});await Live.load();S.pick=null;if(co){co.state='done';renderCO()}render()}
  catch(e){console.error(e);track('payment_failed',{msg:String(e?.message||e).slice(0,200)});if(co){co.state='idle';renderCO()}toast(errText(e))}
  return;
 }
 const s=await Payments.createSession({amount:co.total*100,items:keys,customer:me.email});
 const r=await Payments.confirm(s);
 if(r.status!=='paid'||!co)return;
 const pay={id:uid(),parentId:me.id,date:todayK(),items:keys,rent:co.rent,total:co.total,credit:co.cr,method:'stripe_test',ref:s.id,invoice:false};
 markPaid(keys,pay.id);me.credit=(me.credit||0)-co.cr;db.payments.push(pay);track('payment_succeeded',{total:co.total,mode:'demo'});track('payment_recorded',{total:pay.total,method:pay.method,items:keys.length});
 save();S.pick=null;co.state='done';renderCO();render();
}

/* payments (parent) */
function vPay(){
 const due=dueOf(me.id),tot=sumP(due),R=db.settings.rent;
 const mk=addM(curM(),S.pm),ml=aheadOf(me.id,mk);
 if(!S.pick||S.pick.m!==mk)S.pick={m:mk,keys:new Set(ml.map(c=>c.key)),rent:false};
 const picked=ml.filter(c=>S.pick.keys.has(c.key)),ptot=sumP(picked)+(S.pick.rent?R:0);
 const row=c=>`<span>${esc(c.title)}<small>${esc(c.sub)}</small></span><b>${zl(c.price)}</b>`;
 const pays=db.payments.filter(p=>p.parentId===me.id).sort((a,b)=>b.date.localeCompare(a.date));
 const mOpt=i=>{const m=addM(curM(),i);return `<button class="${S.pm===i?'on':''}" data-a="pm:${i}">${cap(mName(m))}</button>`};
 const inv=p=>p.invoice==='done'?t('invIssued'):p.invoice?t('invReq'):`<button class="lnk" data-a="inv:${p.id}">${t('invAsk')}</button>`;
 return `<div class="pt"><h1>${t('nav_pay')}</h1>${me.credit?`<span class="tag">${t('credit')}: ${zl(me.credit)}</span>`:''}</div>
 <div class="banner">${ic('info')} <span>${t('r2')} ${t('r1')} ${t('r3')}</span></div>
 <div class="two"><section class="panel"><h2>${t('dueTitle')}</h2><div class="big${tot?' warn':''}">${zl(tot)}</div>${due.length?dueLine():''}
 ${due.length?`<p class="note">${t('dueHint')}</p><ul class="rows">${due.map(c=>`<li>${row(c)}</li>`).join('')}</ul><button class="btn pri wide" data-a="paydue">${t('pay')} ${zl(Math.max(0,tot-Math.min(me.credit||0,tot)))}</button>`:`<p class="note">${t('allPaidMsg')}</p>`}</section>
 <section class="panel"><h2>${t('aheadTitle')}</h2><div class="seg">${mOpt(1)}${mOpt(2)}</div>
 ${ml.length?`<p class="note">${t('aheadHint')}</p>${ml.map(c=>`<label class="pk"><input type="checkbox" id="pk-${esc(c.key)}" data-pick="${esc(c.key)}"${S.pick.keys.has(c.key)?' checked':''}>${row(c)}</label>`).join('')}`:`<p class="note">${t('noAhead')}</p><button class="btn ghost" data-a="book:${mk}-01">${ic('plus')} ${t('bookMore')}</button>`}
 <label class="pk"><input type="checkbox" id="pk-rent" data-pick="rent"${S.pick.rent?' checked':''}><span>${t('rental')}</span><b>${zl(R)}</b></label>
 <div class="sumr"><span>${t('total')} · ${pN(picked.length)}</span><b>${zl(ptot)}</b></div>
 <button class="btn pri wide" data-a="payahead"${ptot?'':' disabled'}>${t('pay')} ${zl(ptot)}</button></section></div>
 <section class="panel"><h2>${t('history')}</h2>${pays.length?`<div class="scroll"><table class="stack"><thead><tr><th>${t('h_date')}</th><th>${t('h_desc')}</th><th>${t('h_method')}</th><th class="num">${t('h_sum')}</th><th>${t('h_inv')}</th></tr></thead><tbody>
 ${pays.map(p=>`<tr><td data-l="${t('h_date')}">${esc(fShort(p.date))}</td><td data-l="${t('h_desc')}">${pN(p.items.length)}${p.rent?' + '+t('plusRent'):''}</td><td data-l="${t('h_method')}">${t('m_'+p.method)}</td><td class="num" data-l="${t('h_sum')}">${zl(p.total)}</td><td data-l="${t('h_inv')}">${inv(p)}</td></tr>`).join('')}
 </tbody></table></div>`:`<p class="note">${t('noHistory')}</p>`}</section>`;
}

/* classes: groups + teachers (parent) */
const hoursTxt=x=>DAYS.filter(d=>x.hours[d]).map(d=>`${wdS(d)} ${x.hours[d][0]}–${x.hours[d][1]}`).join(' · ');
const bioOf=x=>x.bio||TX[lang]['bio_'+x.id]||'';

/* profile (parent) */
function vProf(){
 const ks=myKids(),mk=curM();
 return `<div class="pt"><h1>${t('nav_prof')}</h1><button class="btn ghost" data-a="logout">${ic('out')} ${t('logout')}</button></div><div class="two">
 <section class="panel"><h2>${t('myData')}</h2><form id="fme" class="form"><label>${t('name')}<input id="p-name" name="name" type="text" value="${esc(me.name)}"></label><label>${t('phone')}<input id="p-phone" name="phone" type="tel" value="${esc(me.phone||'')}"></label><label>${t('email')}<input id="p-email" type="email" value="${esc(me.email)}" readonly></label>
 <label>${t('lang')}<select id="p-lang" name="lang">${langOpts()}</select></label><button class="btn pri" type="submit">${t('save')}</button></form></section>
 <div style="display:grid;gap:20px"><section class="panel"><h2>${t('kids')}</h2><p class="note">${t('kidsHint')}</p>
 ${ks.map(k=>{const es=db.enr.filter(e=>e.kidId===k.id&&(!e.to||e.to>=mk));return `<div class="krow"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><div><b>${esc(k.name)}</b><small>${subj(k.instrument)}${k.year?' · '+esc(k.year):''}</small>${es.map(e=>{const g=group(e.groupId);return g?`<small>${t('group')}: ${esc(g.name)} (${fromTxt(e)}) ${e.to?'':`<button class="lnk" data-a="leave:${e.id}">${t('leave')}</button>`}</small>`:''}).join('')}</div><button class="btn ghost" data-a="kidedit:${k.id}">${t('edit')}</button></div>`}).join('')}
 <button class="btn ghost wide" data-a="kidedit:new" style="margin-top:12px">${ic('plus')} ${t('addKid')}</button></section>
 <section class="panel"><h2>${t('consT')}</h2>${consForm()}</section>
 <section class="panel"><h2>${t('passT')}</h2><form id="fpass" class="form"><label>${t('newPass')}<input name="pass" type="password" minlength="8" autocomplete="new-password" required></label><p class="err"></p><button class="btn ghost" type="submit">${t('setPass')}</button></form></section>
 <section class="panel"><h2>${t('notifT')}</h2><label class="cons"><input type="checkbox" data-notify${me.notifyEmail!==false?' checked':''}><span>${t('notifEmail')}<small class="note" style="color:var(--mute);font-weight:400">${t('notifHint')}</small></span></label></section>
 ${myStudios()}<section class="panel"><h2>${esc(ST.name)}</h2><p style="margin:0 0 10px">${LOCS().map(L=>esc(L.address)).join('<br>')}${LOCS().length?'<br>':''}${[ST.email,ST.phone].filter(Boolean).map(esc).join(' · ')}${ST.website?`<br><a href="${esc(ST.website)}" target="_blank" rel="noopener">${esc(ST.website.replace(/^https?:\/\//,'').replace(/\/$/,''))}</a>`:''}</p><h3 style="font-size:15px;margin:14px 0 8px">${t('rules')}</h3><ul class="rules"><li>${t('r1')}</li><li>${t('r2')}</li><li>${t('r3')}</li><li>${t('r4')}</li></ul></section></div></div>`;
}
function openKid(id,forParent){
 const k=id==='new'?{id:'new',name:'',year:'',instrument:activeSubj()[0]?.id||'piano',color:(forParent?db.kids.filter(x=>x.parentId===forParent).length:myKids().length)%KC.length}:kid(id);
 openSheet(head(id==='new'?t('addKid'):esc(k.name))+`<form id="fkid" class="form" data-id="${esc(k.id)}" data-parent="${esc(forParent||'')}"><div class="shb form">
 <label>${t('kidName')}<input id="k-name" name="name" type="text" value="${esc(k.name)}" required></label>
 <label>${t('year')}<input id="k-year" name="year" type="number" min="1940" max="2025" value="${esc(k.year)}"></label>
 <label>${t('mainInstr')}<select id="k-ins" name="instrument">${activeSubj().map(x=>x.id).map(i=>`<option value="${i}"${i===k.instrument?' selected':''}>${subj(i)}</option>`).join('')}</select></label>
 <fieldset><legend>${t('color')}</legend><div class="sw">${KC.map((c,i)=>`<input type="radio" name="color" value="${i}" style="--c:${c}" aria-label="${t('color')} ${i+1}"${i===k.color?' checked':''}>`).join('')}</div></fieldset>
 </div><footer class="shf">${id==='new'||forParent?'':`<button type="button" class="btn ghost red" data-a="kiddel:${esc(k.id)}">${t('kidDel')}</button>`}<button class="btn pri${id==='new'?' wide':''}" type="submit" style="flex:1">${t('save')}</button></footer></form>`);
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
}

// the account decides the studio: a family or a team member who signs in somewhere else is taken to their own studio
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
function renderNoStudio(){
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

/* ================= BACK OFFICE (#admin) ================= */
function renderAdminLogin(){
 root.innerHTML=`<div class="alog"><div class="af">${langBtns()}${lockup(t('adm'),52)}<h1 style="font-size:22px">${t('admT')}</h1>
 <form id="fadm" class="form" novalidate><label>${t('email')}<input id="ad-email" name="email" type="email" autocomplete="username"></label><label>${t('pass')}<input id="ad-pass" name="pass" type="password" autocomplete="current-password"></label>
 <p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('doLogin')}</button></form>
 ${LIVE?`<button class="lnk" data-a="forgot">${t('forgot')}</button>`:`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button><button class="btn ghost wide" data-a="demo:obsluga@grabagit.pl">${t('admDemoStaff')}</button><button class="btn ghost wide" data-a="demo:ed@grabagit.pl">${t('admDemoTeacher')}</button>`}
 <p class="note" style="margin:0">${t('admNote')}</p></div></div>`;
}
function renderAdmin(){
 const nav=isTeacher()?['t_today','a_week','t_students','a_news']:canMoney()?['a_dash','a_week','a_kids','a_fam','a_groups','a_room','a_pays','a_tstats','a_news','a_stats','a_teach','a_places','a_set']:['a_dash','a_week','a_kids','a_fam','a_groups','a_room','a_news','a_teach'];
 const V={a_dash:aDash,a_week:aWeek,a_groups:aGroups,a_room:aRoom,a_fam:aFam,a_news:aNews,a_pays:aPays,a_stats:aStats,a_teach:aTeach,a_set:aSet,t_today:tToday,t_students:tStudents,a_kids:aKids,a_places:aPlaces,a_tstats:aTStats};
 if(!nav.includes(S.aview))S.aview=nav[0];
 root.innerHTML=`<div class="adm"><aside class="aside">${lockup(isTeacher()?t('tCab'):t('adm'))}
 ${nav.map(v=>`<button class="nv${S.aview===v?' on':''}" data-a="anav:${v}">${ic(v)} ${t(v)}</button>`).join('')}
 <div class="who"><b>${esc(me.name)}</b><span>${esc(me.email)}</span><span class="tag">${t('role_'+me.role)}</span><button class="lnk" data-a="logout">${t('logout')}</button></div></aside>
 <div class="acont">${V[S.aview]()}</div></div>`;
}
const abar=(title,extra='')=>`<div class="abar"><h1>${title}</h1>${extra}${isTeacher()?'':`<button class="btn hot" data-a="book">${ic('plus')} ${t('book')}</button>`}</div>`;
const kpi=(lb,v,cls='')=>`<div class="kpi ${cls}"><span>${lb}</span><b>${v}</b></div>`;

function aDash(){
 const tk=todayK(),mk=curM(),ws=ymd(monday(new Date())),we=ymd(addD(monday(new Date()),6));
 const today=adminItems(tk,tk).filter(live).sort(cmp);
 const week=adminItems(ws,we).filter(live).length;
 const rev=db.payments.filter(p=>p.date.slice(0,7)===mk).reduce((s,p)=>s+p.total,0);
 const dueAll=parents().reduce((s,u)=>s+sumP(dueOf(u.id)),0);
 const over=parents().filter(u=>overdue(u.id));
 const debt=parents().map(u=>({u,d:dueOf(u.id)})).filter(x=>x.d.length).sort((a,b)=>sumP(b.d)-sumP(a.d));
 const late=db.lessons.filter(l=>l.status==='late'&&l.date.slice(0,7)===mk).sort(cmp);
 const fresh=parents().filter(u=>u.created>=ymd(addD(new Date(),-14)));
 const invs=db.payments.filter(p=>p.invoice==='req');
 const cxl=db.lessons.filter(l=>l.cancelledAt&&Date.now()-Date.parse(l.cancelledAt)<7*864e5).sort((a,b)=>String(b.cancelledAt).localeCompare(String(a.cancelledAt)));
 const absList=Object.keys(db.abs).map(k=>{const i=k.lastIndexOf(':');const s=sessionById(k.slice(0,i));return s&&s.date>=tk&&s.date<=ymd(addD(new Date(),7))?{s,kidId:k.slice(i+1)}:null}).filter(Boolean).sort((a,b)=>cmp(a.s,b.s));
 const li=(main,sub,btn='')=>`<li><span>${main}<small>${sub}</small></span>${btn}</li>`;
 const box=(title,items)=>`<section class="panel"><h2>${title}</h2>${items.length?`<ul class="al">${items.join('')}</ul>`:`<p class="note">${t('none')}</p>`}</section>`;
 const M=canMoney();
 return abar(fLong(new Date()))+movesPanel()+`<div class="kpis">${kpi(t('k_today'),today.length)}${kpi(t('k_week'),week)}${M?kpi(t('k_rev'),zl(rev))+kpi(t('k_due'),zl(dueAll),dueAll?'warn':'')+kpi(t('k_over'),over.length,over.length?'warn':''):kpi(t('a_news'),db.news.filter(n=>n.published).length)}</div>
 <div class="tcols">${db.teachers.map(x=>{const ls=today.filter(l=>l.teacherId===x.id);return `<section class="panel tcol" style="--c:${x.color}"><h3><i></i>${esc(x.name)}</h3>${ls.length?`<div class="list">${ls.map(itemHTML).join('')}</div>`:`<p class="note">${x.hours[new Date().getDay()]?t('noToday'):'—'}</p>`}</section>`}).join('')}</div>
 <div class="att">
 ${M?box(t('at_over'),debt.map(x=>li(`<button class="lnk" data-a="fam:${x.u.id}">${esc(x.u.name)}</button>`,`${zl(sumP(x.d))} · ${pN(x.d.length)}${overdue(x.u.id)?' · '+t('overdue'):''}`,`<button class="btn ghost" data-a="cashall:${x.u.id}">${t('cashAll')}</button>`))):''}
 ${box(t('at_abs'),absList.map(a=>li(`${esc(kid(a.kidId).name)} · ${esc(group(a.s.groupId).name)}`,`${fShort(a.s.date)}, ${a.s.start}`)))}
 ${box(t('at_cancel'),cxl.map(l=>li(`${esc(kid(l.kidId)?.name||'')} · ${subj(l.instrument)} <small class="note" style="display:inline">${t(l.cancelledBy==='studio'?'byStudio':'byFam')}</small>`,`${fShort(l.date)}, ${l.start}${l.cancelNote?` · „${esc(l.cancelNote.length>90?l.cancelNote.slice(0,90)+'…':l.cancelNote)}”`:''}`,`<button class="btn ghost" data-a="les:${l.id}">${t('details')}</button>`)))}
 ${box(t('at_late'),late.map(l=>li(`${esc(kid(l.kidId).name)} · ${subj(l.instrument)}`,`${fShort(l.date)}, ${l.start} · ${esc(parentOf(kid(l.kidId)).name)}`,`<button class="btn ghost" data-a="les:${l.id}">${l.paid?t('st_paid'):t('st_unpaid')}</button>`)))}
 ${box(t('at_new'),fresh.map(u=>li(`<button class="lnk" data-a="fam:${u.id}">${esc(u.name)}</button>`,`${t('since')} ${fShort(u.created)} · ${db.kids.filter(k=>k.parentId===u.id).map(k=>esc(k.name)).join(', ')||'—'}`)))}
 ${M?box(t('at_inv'),invs.map(p=>li(esc(user(p.parentId).name),`${fShort(p.date)} · ${zl(p.total)}`,`<button class="btn ghost" data-a="invdone:${p.id}">${t('invIssued')}</button>`))):''}
 </div>`;
}


/* group session: studio view */
function openGroupAdmin(sid){
 const s=sessionById(sid);if(!s)return;
 const g=group(s.groupId),mk=s.orig.slice(0,7),ms=members(g.id,mk),fut=dtOf(s)>new Date();
 const mv=S.mv===sid;
 const memb=ms.map(e=>{const k=kid(e.kidId),ab=!!db.abs[sid+':'+e.kidId],p=g.billing==='month'?isPaid(subKey(e.id,mk)):isPaid(sesKey(sid,e.kidId));return `<div class="mem"><span><b>${esc(k.name)}</b><small>${esc(parentOf(k).name)} · ${esc(parentOf(k).phone||'')}</small></span><span>${ab?`<span class="bd mute">${t('st_absent')}</span> `:''}${canMoney()?`<span class="bd ${p?'ok':'warn'}">${p?t('st_paid'):t('st_unpaid')}</span>`:''}</span></div>`}).join('');
 const foot=isTeacher()?`<form id="fsnote" class="form" data-sid="${sid}" style="width:100%"><label>${t('groupNote')}<textarea name="note" maxlength="2000" placeholder="${t('noteHint')}">${esc(db.snotes[sid]||'')}</textarea></label><button class="btn pri" type="submit">${t('save')}</button></form>`:mv?`<form id="fmove" class="row" data-sid="${sid}" style="align-items:end"><label style="flex:1">${t('newDate')}<input name="date" type="date" value="${s.date}" required></label><label style="flex:1">${t('newTime')}<input name="start" type="time" value="${s.start}" step="900" required></label><button class="btn pri" type="submit">${t('save')}</button></form>`
  :live(s)?`<div class="row">${fut?`<button class="btn ghost" data-a="gmove:${sid}">${t('moveS')}</button>`:''}<button class="btn ghost red" data-a="gcancel:${sid}">${t('cancelS')}</button></div>`
  :`<div class="row"><button class="btn pri" data-a="grestore:${sid}">${t('restoreS')}</button></div>`;
 openSheet(head(esc(g.name))+`<div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(s.date)))}, ${s.start}–${fromMin(toMin(s.start)+s.dur)}${s.moved?`<br><small class="note">${t('movedFrom')} ${fShort(s.orig)}</small>`:''} ${badge(s)}</dd>
 <dt>${t('teacher')}</dt><dd>${esc(teacher(g.teacherId).name)}</dd>
 <dt>${t('price')}</dt><dd>${priceTxt(g)}</dd></dl>
 <h3 style="font-size:15px;margin:16px 0 6px">${t('members')} · ${ms.length}/${g.cap}</h3>${memb||`<p class="note">${t('noMembers')}</p>`}
 ${isTeacher()?'':noteBox(db.snotes[sid])}${live(s)&&!isTeacher()?`<p class="note">${t('grpCancelNote')}</p>`:''}</div><footer class="shf">${foot}</footer>`,true);
}
function cancelSession(sid){
 if(LIVE)return liveDo(()=>Live.cancelSession(sid),t('cancelledT'),()=>openGroupAdmin(sid));
 const s=sessionById(sid),g=group(s.groupId);
 db.ovr[sid]={...(db.ovr[sid]||{}),cancelled:true};
 if(g.billing==='lesson')members(g.id,s.orig.slice(0,7)).forEach(e=>{const k=sesKey(sid,e.kidId);if(db.paid[k]){const p=parentOf(kid(e.kidId));p.credit=(p.credit||0)+g.price;delete db.paid[k]}});
 save();toast(t('cancelledT'));openGroupAdmin(sid);render();
}

function aGroups(){
 const mk=curM();
 return abar(t('a_groups'),`<button class="btn ghost" data-a="gedit:new">${ic('plus')} ${t('newGroup')}</button>`)+`<p class="note" style="margin-top:-8px">${t('gPriceNote')}</p><div class="sgrid">${db.groups.map(g=>{
  const te=teacher(g.teacherId),ms=db.enr.filter(e=>e.groupId===g.id&&(!e.to||e.to>=mk)).sort((a,b)=>kid(a.kidId).name.localeCompare(kid(b.kidId).name)),n=members(g.id,mk).length;
  const cand=db.kids.filter(k=>!ms.some(e=>e.kidId===k.id));
  return `<section class="panel gcard" style="--c:${te.color}"><div class="hd"><i></i><h2>${esc(g.name)}</h2><button class="btn ghost" data-a="gedit:${g.id}">${t('edit')}</button></div>
  <div class="price">${priceTxt(g)}</div><p class="hrs">${subj(g.instrument)} · ${esc(te.name)} · ${schedTxt(g)}${g.active?'':' · —'}</p>
  <div class="seats"><i style="width:${Math.min(100,n/g.cap*100)}%"></i></div><p class="hrs">${t('members')}: ${n}/${g.cap}</p>
  <div>${ms.map(e=>{const k=kid(e.kidId);return `<div class="mem"><span><b>${esc(k.name)}</b><small>${esc(parentOf(k).name)} · ${fromTxt(e)}</small></span>${e.to?'':`<button class="lnk" data-a="gleave:${e.id}">${t('leave')}</button>`}</div>`}).join('')||`<p class="note">${t('noMembers')}</p>`}</div>
  ${cand.length&&n<g.cap?`<form class="addm" data-gadd="${g.id}"><select name="kid" aria-label="${t('who')}">${cand.map(k=>`<option value="${k.id}">${esc(k.name)} (${esc(parentOf(k).name)})</option>`).join('')}</select><button class="btn ghost" type="submit">${t('addMember')}</button></form>`:''}
 </section>`}).join('')}</div>`;
}

function famRows(){
 const q=S.q.trim().toLowerCase(),mk=curM();
 return parents().map(u=>{const ks=db.kids.filter(k=>k.parentId===u.id),set=new Set(ks.map(k=>k.id));return {u,ks,month:db.lessons.filter(l=>set.has(l.kidId)&&l.date.slice(0,7)===mk&&live(l)).length,groups:db.enr.filter(e=>set.has(e.kidId)&&inM(e,mk)).length,due:dueOf(u.id)}})
 .filter(f=>!q||(f.u.name+' '+f.u.email+' '+f.u.phone+' '+f.ks.map(k=>k.name).join(' ')).toLowerCase().includes(q)).sort((a,b)=>a.u.name.localeCompare(b.u.name));
}
function famTable(){
 const fs=famRows();
 return `<table class="stack"><thead><tr><th>${t('family')}</th><th>${t('f_kids')}</th><th class="num">${t('f_month')}</th><th class="num">${t('groupsT')}</th>${canMoney()?`<th class="num">${t('f_due')}</th>`:''}<th>${t('consT')}</th><th>${t('since')}</th></tr></thead><tbody>
 ${fs.map(f=>`<tr class="trc" data-a="fam:${f.u.id}"><td data-l="${t('family')}"><b>${esc(f.u.name)}</b><br><small class="note">${esc(f.u.phone||'')} · ${esc(f.u.email)}</small></td><td data-l="${t('f_kids')}">${f.ks.filter(k=>!k.archived).map(k=>esc(k.name)+' ('+subj(k.instrument)+')').join(', ')||'—'}</td><td class="num" data-l="${t('f_month')}">${f.month}</td><td class="num" data-l="${t('groupsT')}">${f.groups}</td>${canMoney()?`<td class="num" data-l="${t('f_due')}">${f.due.length?`<span class="bd warn">${zl(sumP(f.due))}</span>`:'0 zł'}</td>`:''}<td data-l="${t('consT')}">${consTags(f.u)}</td><td data-l="${t('since')}">${esc(fShort(f.u.created))}</td></tr>`).join('')||`<tr><td colspan="6" class="note">${t('none')}</td></tr>`}
 </tbody></table>`;
}
function aFam(){return abar(t('a_fam'),`<input class="search" id="q" type="search" placeholder="${t('search')}" value="${esc(S.q)}" data-q>${isTeacher()?'':`<button class="btn pri" data-a="addfam">${ic('plus')} ${t('famAdd')}</button>`}`)+`<section class="panel"><div class="scroll" id="famt">${famTable()}</div></section>`}
function openFam(pid){
 const u=user(pid),ks=db.kids.filter(k=>k.parentId===pid),set=new Set(ks.map(k=>k.id)),now=new Date(),mk=curM();
 const up=db.lessons.filter(l=>set.has(l.kidId)&&live(l)&&dtOf(l)>now).sort(cmp).slice(0,6);
 const due=dueOf(pid),pays=db.payments.filter(p=>p.parentId===pid).sort((a,b)=>b.date.localeCompare(a.date));
 const sec=s=>`<h3 style="font-size:15px;margin:18px 0 8px">${s}</h3>`;
 openSheet(head(esc(u.name))+`<div class="shb">
 <dl class="kv"><dt>${t('contact')}</dt><dd>${esc(u.phone||'—')}<br>${esc(u.email)}</dd><dt>${t('since')}</dt><dd>${esc(fShort(u.created))}</dd><dt>${t('consT')}</dt><dd>${consTags(u)}</dd>${canMoney()&&u.credit?`<dt>${t('credit')}</dt><dd>${zl(u.credit)}</dd>`:''}</dl>
 ${sec(t('f_kids'))}${ks.map(k=>`<div class="krow"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><div><b>${esc(k.name)}</b><small>${subj(k.instrument)}${k.year?' · '+esc(k.year):''}</small>${db.enr.filter(e=>e.kidId===k.id&&inM(e,mk)).map(e=>`<small>${t('group')}: ${esc(group(e.groupId)?.name)}</small>`).join('')}</div></div>`).join('')||`<p class="note">${t('none')}</p>`}
 ${canMoney()?sec(t('unpaidL')+' · '+zl(sumP(due))):''}${canMoney()?'':'<!--'}${due.length?`<ul class="rows">${due.map(c=>`<li><span>${esc(c.title)}<small>${esc(c.sub)}</small></span><b>${zl(c.price)}</b></li>`).join('')}</ul>`:`<p class="note">${t('allPaid')}</p>`}
${canMoney()?'':'-->'} ${sec(t('upcoming'))}${up.length?`<div class="list">${up.map(itemHTML).join('')}</div>`:`<p class="note">${t('none')}</p>`}
 ${canMoney()?sec(t('history')):''}${!canMoney()?'':pays.length?`<ul class="al">${pays.map(p=>`<li><span>${fShort(p.date)}<small>${pN(p.items.length)}${p.rent?' + '+t('plusRent'):''} · ${t('m_'+p.method)}</small></span><b>${zl(p.total)}</b></li>`).join('')}</ul>`:`<p class="note">${t('noHistory')}</p>`}
 </div><footer class="shf"><div class="row">${canMoney()&&due.length?`<button class="btn pri" data-a="cashall:${pid}">${t('cashAll')} · ${zl(sumP(due))}</button>`:''}<button class="btn ghost" data-a="kidfor:${pid}">${ic('plus')} ${t('addKid')}</button><button class="btn ghost" data-a="bookfam:${pid}">${ic('plus')} ${t('bookFor')}</button></div></footer>`,true);
}

function csv(){
 const mk=addM(curM(),S.payM);
 const rows=[[t('h_date'),t('family'),t('h_desc'),t('h_method'),t('h_sum')]].concat(db.payments.filter(p=>p.date.slice(0,7)===mk).map(p=>[p.date,user(p.parentId)?.name||'',pN(p.items.length)+(p.rent?' + '+t('plusRent'):''),t('m_'+p.method),p.total]));
 return rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\n');
}


/* ================= news (studio) ================= */
function aNews(){
 const ns=db.news;
 if(isTeacher())return abar(t('a_news'))+`<section class="panel">${ns.length?ns.map(n=>`<article class="art"><small class="note">${esc(fmt(new Date(n.created),{day:'numeric',month:'long',year:'numeric'}))}</small><h3>${n.pinned?ic('pin',14)+' ':''}${esc(n.title)}</h3><p>${esc(n.body).replace(/\n/g,'<br>')}</p></article>`).join(''):`<p class="note">${t('noNews')}</p>`}</section>`;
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

/* ================= toast + cash ================= */
let tt;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2800)}
function cashPay(pid,items){
 if(!items.length)return;
 if(LIVE)return liveDo(()=>Live.cash(pid,items.map(c=>c.key)),t('saved'),()=>{});
 const pay={id:uid(),parentId:pid,date:todayK(),items:items.map(c=>c.key),rent:false,total:sumP(items),credit:0,method:'cash',invoice:false};
 markPaid(pay.items,pay.id);db.payments.push(pay);save();toast(t('saved'));
}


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
<button class="btn pri" type="submit">${t('save')}</button></form>`;
}
function consPanel(){
 if(me.consKnown===false||me.rodo)return '';
 return `<section class="panel consp"><div class="obh"><span class="ti">${ic('shield',22)}</span><div><h2>${t('consAsk')}</h2><p class="note">${t('consAskD')}</p></div></div>${consForm()}</section>`;
}
/* rehearsal room */
/* teacher cabinet */
const myKidsT=()=>{const tid=db.teacherId||me.teacherId,ids=new Set(db.lessons.filter(l=>l.teacherId===tid).map(l=>l.kidId).concat(db.enr.filter(e=>group(e.groupId)?.teacherId===tid).map(e=>e.kidId)));return db.kids.filter(k=>ids.has(k.id)&&!k.archived)};
const myItems=(from,to)=>adminItems(from,to).filter(x=>x.teacherId===(db.teacherId||me.teacherId));
function tToday(){
 S.tday??=todayK();const k=S.tday,items=myItems(k,k).filter(live).sort(cmp),tk=todayK();
 const week=myItems(ymd(monday(new Date())),ymd(addD(monday(new Date()),6))).filter(live).length;
 const cx=myItems(tk,ymd(addD(new Date(),14))).filter(x=>!isGrp(x)&&!live(x)).sort(cmp);
 const fill=db.lessons.filter(l=>l.teacherId===(db.teacherId||me.teacherId)&&l.status==='booked'&&l.attended==null&&l.date<=tk&&l.date>=ymd(addD(new Date(),-14))&&dtOf(l)<new Date()).sort(cmp).reverse();
 return movesPanel()+abar(cap(fLong(pd(k))),`<button class="btn ghost" data-a="tday:0">${t('today')}</button><button class="ib" data-a="tday:-1" aria-label="‹">${ic('left')}</button><button class="ib" data-a="tday:1" aria-label="›">${ic('right')}</button>`)
 +`<div class="kpis">${kpi(t('k_today'),myItems(tk,tk).filter(live).length)}${kpi(t('k_week'),week)}${kpi(t('k_students'),myKidsT().length)}${kpi(t('toFill'),fill.length,fill.length?'warn':'')}</div>
 <div class="two"><section class="panel"><h2>${cap(fLong(pd(k)))}</h2>${items.length?`<div class="list">${items.map(itemHTML).join('')}</div>`:`<p class="empty">${t('noLessons')}</p>`}</section>
 <section class="panel"><h2>${t('toFill')}</h2><p class="note">${t('toFillD')}</p>${fill.length?`<div class="list">${fill.map(itemHTML).join('')}</div>`:`<p class="note">${t('none')}</p>`}
 ${cx.length?`<h2 style="margin-top:20px">${t('t_cancelled')}</h2><div class="list">${cx.map(itemHTML).join('')}</div>`:''}</section></div>`;
}
function tStudents(){
 const tk=todayK(),next=k=>myItems(tk,ymd(addD(new Date(),60))).filter(x=>live(x)&&(x.kidId===k.id||(isGrp(x)&&memberOf(x.groupId,k.id,x.orig.slice(0,7))))).sort(cmp)[0];
 const ks=myKidsT().sort((a,b)=>a.name.localeCompare(b.name));
 return abar(t('t_students'))+`<section class="panel"><div class="scroll"><table class="stack"><thead><tr><th>${t('kidName')}</th><th>${t('family')}</th><th>${t('contact')}</th><th>${t('consT')}</th><th>${t('c_next')}</th></tr></thead><tbody>
 ${ks.map(k=>{const p=parentOf(k),n=next(k),gs=db.enr.filter(e=>e.kidId===k.id&&inM(e,curM())).map(e=>group(e.groupId)?.name).filter(Boolean);return `<tr><td data-l="${t('kidName')}"><span class="kn"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><span><b>${esc(k.name)}</b><small class="note">${subj(k.instrument)}${k.year?' · '+esc(k.year):''}${gs.length?' · '+esc(gs.join(', ')):''}</small></span></span></td><td data-l="${t('family')}">${esc(p.name)}</td><td data-l="${t('contact')}">${p.phone?`<a href="tel:${esc(p.phone.replace(/\s/g,''))}">${esc(p.phone)}</a><br>`:''}${p.email?`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`:''}</td><td data-l="${t('consT')}"><span class="bd ${k.docImage?'ok':'mute'}">${k.docImage?t('docImgYes'):t('docImgNo')}</span></td><td data-l="${t('c_next')}">${n?`<button class="lnk" data-a="${isGrp(n)?'gs:'+n.id:'les:'+n.id}">${esc(fShort(n.date))}, ${n.start}</button>`:'—'}</td></tr>`}).join('')||`<tr><td colspan="5" class="note">${t('none')}</td></tr>`}
 </tbody></table></div></section>`;
}
function openLessonT(id){
 const l=lesson(id),k=kid(l.kidId),p=parentOf(k);
 openSheet(head(esc(k.name)+' · '+subj(l.instrument))+`<form id="fnote" data-id="${id}"><div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(l.date)))}, ${l.start}–${fromMin(toMin(l.start)+l.dur)} ${badge(l)}</dd>
 <dt>${t('family')}</dt><dd>${esc(p.name)}<br>${p.phone?`<a href="tel:${esc(String(p.phone).replace(/\s/g,''))}">${esc(p.phone)}</a> · `:''}${esc(p.email||'')}</dd>
 <dt>${t('consT')}</dt><dd><span class="bd ${k.docImage?'ok':'mute'}">${k.docImage?t('docImgYes'):t('docImgNo')}</span></dd></dl>${cancelBox(l)}
 ${live(l)?`<fieldset><legend>${t('attended')}</legend><div class="seg att"><label><input type="radio" name="att" value="1"${l.attended===true?' checked':''}><span>✓ ${t('wasHere')}</span></label><label><input type="radio" name="att" value="0"${l.attended===false?' checked':''}><span>${t('wasNot')}</span></label></div></fieldset>
 <div class="form" style="margin-top:14px"><label>${t('noteL')}<textarea name="note" maxlength="2000" placeholder="${t('noteHint')}">${esc(l.note||'')}</textarea></label></div>`:''}
 </div><footer class="shf">${live(l)?`<button class="btn pri wide" type="submit">${t('save')}</button>`:`<button type="button" class="btn ghost wide" data-a="close">${t('close')}</button>`}</footer></form>`,true);
}
/* teacher logins (admin) */
const genPass=()=>{const a='abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=crypto.getRandomValues(new Uint32Array(12));return [...r].map(x=>a[x%a.length]).join('').replace(/(.{4})(?=.)/g,'$1-')};
const adminUrl=()=>studioLink(true);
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
function openAddFam(){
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
function showCreds(email,pass){
 const txt=`${ST.name}\n${t('loginUrl')}: ${adminUrl()}\n${t('email')}: ${email}\n${t('passL')}: ${pass}`;
 openSheet(head(t('credsT'))+`<div class="shb"><div class="creds"><dl class="kv"><dt>${t('loginUrl')}</dt><dd>${esc(adminUrl())}</dd><dt>${t('email')}</dt><dd><b>${esc(email)}</b></dd><dt>${t('passL')}</dt><dd><code>${esc(pass)}</code></dd></dl></div><p class="note">${t('credsHint')}</p></div>
 <footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('close')}</button><button class="btn pri" data-a="copycreds">${t('copyCreds')}</button></div></footer>`,true);
 S.creds=txt;
}

/* ================= v5: addresses, rooms, subjects, series, requests, pay ================= */
const bySort=(a,b)=>(a.sort||0)-(b.sort||0)||String(a.name||a.id).localeCompare(String(b.name||b.id));
const LOCS=()=>(db.locs||[]).filter(l=>l.active!==false).sort(bySort);
const locOf=id=>(db.locs||[]).find(l=>l.id===id);
const spaceOf=id=>(db.spaces||[]).find(r=>r.id===id);
const spacesAt=loc=>(db.spaces||[]).filter(r=>r.locationId===loc&&r.active!==false).sort(bySort);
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
  ${st?`<p class="note">${ic('mail',14)} ${t('famMail')}</p>`:''}<div class="form" style="margin-top:12px"><label>${st?t('cnoteLS'):t('cnoteL')}<textarea id="cnote" maxlength="500" placeholder="${t('cnotePh')}">${esc(S.cnote||'')}</textarea></label></div>`;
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
const rehRooms=()=>(db.spaces||[]).filter(r=>r.active!==false).sort((a,b)=>bySort(locOf(a.locationId)||{},locOf(b.locationId)||{})||bySort(a,b));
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
 const ck=(k,f,lb)=>`<label class="dock"><input type="checkbox" data-doc="${k.id}:${f}"${k[f]?' checked':''}${adm?'':' disabled'}><span>${k[f]?lb:t('notSigned')}</span></label>`;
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
 <small class="note">${zl(r.priceSmall)} / ${zl(r.priceGroup)} · ${t('capL')}: ${r.capacity}${db.gcal&&db.gcal['room:'+r.id]?' · Google ✓':''}</small></span></button>`).join('')}</div>`:`<p class="note">${t('noRoomsLoc')}</p>`}</section>`).join('')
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
   if(LIVE){toast(t('uploading'));S.photos.push(await Live.upload(`${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`,b,'image/jpeg'))}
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
 <aside class="side">${lockup(esc(ST.subtitle||''))}${nav.map(nb).join('')}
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
 if(LIVE&&S.owner===undefined){S.owner=false;Live.isOwner().then(async o=>{S.owner=!!o;if(o)S.studios=await Live.studios();if(S.aview==='a_set')render()}).catch(()=>{})}
 return abar(t('a_set'))+studioPanel()+`<form id="fset" class="sgrid" style="margin-top:16px"><section class="panel form"><h2>${t('s_prices')}</h2>
 ${[30,45,60].map(n=>`<label>${t('s_lesson').replace('{n}',n)}<input name="p${n}" type="number" min="0" value="${s.price[n]}"></label>`).join('')}
 <label>${t('s_rent')}<input name="rent" type="number" min="0" value="${s.rent}"></label><p class="note">${t('s_pricesNote')}</p></section>
 <section class="panel form"><h2>${t('s_rules')}</h2><label>${t('s_cancel')}<input name="cancelH" type="number" min="0" max="168" value="${s.cancelH}"></label><label>${t('s_due')}<input name="dueDay" type="number" min="1" max="28" value="${s.dueDay}"></label>
 <label class="cons"><input type="checkbox" name="trial"${s.trial!==false?' checked':''}><span>${t('s_trial')}</span></label>
 <div class="row2"><label>${t('s_open')}<input name="ropen" type="number" min="0" max="23" value="${s.room.open}"></label><label>${t('s_close')}<input name="rclose" type="number" min="1" max="24" value="${s.room.close}"></label></div>
 <label>${t('lang')}<select name="lang">${langOpts()}</select></label>
 <button class="btn pri" type="submit">${t('save')}</button></section>
 ${LIVE?'':`<section class="panel"><h2>${t('s_demo')}</h2><p class="note">${t('demoNote')}</p>${S.reset?`<div class="box hot"><p>${t('s_resetQ')}</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn ghost" data-a="reset:no">${t('no')}</button><button type="button" class="btn hot" data-a="reset:yes">${t('yes')}</button></div>`:`<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section>`}</form>
 <div class="sgrid" style="margin-top:16px">${subjPanel()}
 <section class="panel"><h2>Google Calendar</h2><p class="note" style="margin-top:0">${t('gcalSet')}</p>${LIVE?`<button class="btn ghost" data-a="gsync" style="margin-bottom:10px">${ic('swap')} ${t('gsync')}</button>`:''}<ul class="al">${[...db.teachers.map(x=>['teacher',x.id,x.name]),...(db.spaces||[]).filter(r=>r.active!==false).map(r=>['room',r.id,r.name+' · '+(locOf(r.locationId)?.name||'')])].map(([e,id,n])=>`<li><span>${esc(n)}<small>${e==='room'?t('roomL'):t('teacher')}</small></span><b>${db.gcal&&db.gcal[e+':'+id]?'✓':'—'}</b></li>`).join('')}</ul></section>
 <section class="panel"><h2>${t('team')}</h2>${db.users.filter(u=>isStaffRole(u.role)).map(u=>`<div class="mem"><span><b>${esc(u.name||u.email)}</b><small>${esc(u.email)}</small></span><span class="tag">${t('role_'+u.role)}</span></div>`).join('')}
 <form id="frole" class="form" style="margin-top:14px"><label>${t('email')}<input name="email" type="email" required></label><label>${t('role')}<select name="role"><option value="staff">${t('role_staff')}</option><option value="admin">${t('role_admin')}</option><option value="parent">${t('role_parent')}</option></select></label><button class="btn pri" type="submit">${t('setRole')}</button><p class="note">${t('teamHint')}</p></form></section></div>`+platformPanel();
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
   db.moves.push({id:uid(),lessonId:z.id,scope:'one',byRole:'studio',by:'s1',note:'W tym dniu mamy koncert w studiu — czy pasuje dzień później?',status:'pending',created:new Date().toISOString(),answer:'',items:[{lessonId:z.id,oldDate:z.date,oldStart:z.start,oldRoom:z.roomId,oldTeacher:z.teacherId,newDate:nd,newStart:s[0],newRoom:r||null,newTeacher:te.id}]})}}
  const p=fut.find(l=>kid(l.kidId)?.parentId==='u2');
  if(p){const nd=ymd(addD(pd(p.date),7)),te=teacher(p.teacherId),st=fromMin(toMin(p.start)+60);if(slots(te.id,nd,p.dur,p.kidId,[p.id]).includes(st)){const r=pickRoom(teacherLoc(te,nd,toMin(st),toMin(st)+p.dur),nd,st,p.dur,[p.id]);
   db.moves.push({id:uid(),lessonId:p.id,scope:'one',byRole:'parent',by:'u2',note:'Olek ma w tym tygodniu zawody, prosimy o godzinę później tydzień później.',status:'pending',created:new Date().toISOString(),answer:'',items:[{lessonId:p.id,oldDate:p.date,oldStart:p.start,oldRoom:p.roomId,oldTeacher:p.teacherId,newDate:nd,newStart:st,newRoom:r||null,newTeacher:te.id}]})}}
  const tm=addD(new Date(),1);db.blocks.push({id:'g1',roomId:'r1',teacherId:null,title:'Strojenie pianina',start:new Date(tm.getFullYear(),tm.getMonth(),tm.getDate(),12,0).toISOString(),end:new Date(tm.getFullYear(),tm.getMonth(),tm.getDate(),14,0).toISOString()});
 }
}

/* ================= actions ================= */
const A={
 nav:v=>{S.view=v;track('view',{v});render();window.scrollTo(0,0)},
 anav:v=>{S.aview=v;track('view',{v});render();window.scrollTo(0,0)},
 prev:()=>{S.month=new Date(S.month.getFullYear(),S.month.getMonth()-1,1);render()},
 next:()=>{S.month=new Date(S.month.getFullYear(),S.month.getMonth()+1,1);render()},
 today:()=>{jumpTo(todayK());render()},
 wprev:()=>{S.week=addD(S.week,-7);render()},
 wnext:()=>{S.week=addD(S.week,7);render()},
 wtoday:()=>{S.week=monday(new Date());render()},
 slot:(k,e,el)=>{if(e.target!==el||isTeacher())return;const r=el.getBoundingClientRect(),m=8*60+Math.round((e.clientY-r.top)/48*60/15)*15;openBook({date:k,start:fromMin(Math.min(m,21*60)),teacherId:S.tf!=='all'?S.tf:undefined})},
 day:k=>{S.view='cal';jumpTo(k);render();if(innerWidth<1000)document.querySelector('.dayp')?.scrollIntoView({behavior:'smooth',block:'start'})},
 tf:v=>{S.tf=v;render()},
 les:id=>openLesson(id),
 gp:a=>openGroupParent(a),
 gs:id=>{S.mv=null;openGroupAdmin(id)},
 fam:id=>openFam(id),
 book:k=>openBook({date:k||(isStudio()?todayK():S.sel)}),
 bookt:id=>openBook({teacherId:id}),
 bookg:id=>openBook({mode:'group',gid:id}),
 bookfam:pid=>{closeSheet();openBook({parentId:pid})},
 close:()=>closeSheet(),
 bmode:m=>{bk.mode=m;if(m==='room'){openRoom(null,true);return}renderBook()},
 roomnew:id=>openRoom(id||null,false),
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
 recpay:pid=>openRecPay(pid||null),
 gsync:async()=>{toast(t('gsyncing'));try{const {data,error}=await sb.functions.invoke('gcal-sync',{body:{}});if(error)throw error;if(data&&data.error)throw new Error(data.error);const r=data.report||[],e=r.filter(x=>x.error);await Live.load();render();toast(e.length?t('gsyncErr')+': '+e[0].error:t('gsyncOk').replace('{n}',r.length))}catch(e){toast(t('gsyncErr')+': '+errText(e))}},
 rhrs:h=>{rm.hours=+h;reRoom()},
 rday:k=>{rm.date=k;reRoom()},
 rst:s=>{rm.start=s;reRoom()},
 rsave:()=>saveRoom(),
 room:id=>openRoomDetail(id),
 rcancel:id=>openRoomDetail(id,'cancel'),
 rdocancel:id=>doCancelRoom(id),
 rcash:async id=>{const r=db.rooms.find(x=>x.id===id);const c=charges(r.parentId,'9999-12').find(x=>x.key==='room:'+id);if(c)await cashPay(r.parentId,[c]);closeSheet();render()},
 tday:d=>{S.tday=+d===0?todayK():ymd(addD(pd(S.tday||todayK()),+d));render()},
 tlogin:id=>openTLogin(id),
 tpass:uid=>{const u=user(uid);openTLogin(u.teacherId,uid)},
 genpass:()=>{const i=sh.querySelector('input[name=pass]');if(i)i.value=genPass()},
 copycreds:async()=>{try{await navigator.clipboard.writeText(S.creds||'');toast(t('copied'))}catch(e){toast(t('copyFail'))}},
 kid:id=>{bk.kidId=id;bk.instrument=kid(id).instrument;bk.trial=trialOk(id);if(bk.mode==='indiv')fixBook();renderBook()},
 ins:i=>{bk.instrument=i;fixBook();renderBook()},
 tch:id=>{bk.teacherId=id;fixBook();renderBook()},
 dur:d=>{bk.dur=+d;renderBook()},
 bday:k=>{bk.date=k;renderBook()},
 bt:s=>{bk.start=s;renderBook()},
 rep:r=>{bk.repeat=r;renderBook()},
 bgm:m=>{bk.gm=m;renderBook()},
 bgid:id=>{bk.gid=id;renderBook()},
 gjoin:()=>joinGroup(),
 bsave:()=>saveBook(),
 badd:()=>{if(!bk.start)return;bk.extra.push({date:bk.date,start:bk.start});bk.start=null;renderBook()},
 brm:i=>{bk.extra.splice(+i,1);renderBook()},
 kiddel:id=>openKidDel(id),
 kiddo:id=>archiveKid(id),
 news:id=>openNews(id),
 newsall:()=>openNews(null),
 nedit:id=>openNewsForm(id),
 ndel:id=>{const n=db.news.find(x=>x.id===id);openSheet(head(t('delete'))+`<div class="shb"><p><b>${esc(n.title)}</b></p><div class="box hot">${t('delQ')}</div></div><footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('keep')}</button><button class="btn hot" data-a="ndo:${id}">${t('delete')}</button></div></footer>`)},
 ndo:id=>{if(LIVE)return liveDo(()=>Live.delNews(id),t('saved'));db.news=db.news.filter(x=>x.id!==id);save();closeSheet();toast(t('saved'));render()},
 resch:id=>{closeSheet();openBook({edit:id})},
 cancel:id=>openLesson(id,'cancel'),
 docancel:id=>doCancel(id),
 absent:a=>{const[sid,kidId]=a.split('~'),k=sid+':'+kidId;if(!db.abs[k])track('absence_reported');if(LIVE)return liveDo(()=>Live.absence(sid,kidId,!db.abs[k]),db.abs[k]?t('saved'):t('absentSaved'),()=>openGroupParent(a));if(db.abs[k])delete db.abs[k];else db.abs[k]=true;save();toast(db.abs[k]?t('absentSaved'):t('saved'));openGroupParent(a);render()},
 leave:id=>openLeave(id),
 doleave:id=>leaveGroup(id),
 gleave:id=>leaveGroup(id),
 payone:key=>{const c=charges(me.id,addM(curM(),6)).find(x=>x.key===key);closeSheet();if(c)openCheckout([c],false)},
 paydue:()=>openCheckout(dueOf(me.id),false),
 payahead:()=>openCheckout(aheadOf(me.id,S.pick.m).filter(c=>S.pick.keys.has(c.key)),S.pick.rent),
 copay:()=>doPay(),
 cash:async id=>{const k=kid(lesson(id).kidId),p=parentOf(k);const c=charges(p.id,'9999-12').find(x=>x.key==='les:'+id);if(c)await cashPay(p.id,[c]);closeSheet();render()},
 cashall:async pid=>{const open=!ov.hidden;await cashPay(pid,dueOf(pid));if(open)openFam(pid);render()},
 gmove:sid=>{S.mv=sid;openGroupAdmin(sid)},
 gcancel:sid=>cancelSession(sid),
 grestore:sid=>{if(LIVE)return liveDo(()=>Live.restoreSession(sid),t('saved'),()=>openGroupAdmin(sid));if(db.ovr[sid]){delete db.ovr[sid].cancelled;if(!Object.keys(db.ovr[sid]).length)delete db.ovr[sid]}save();openGroupAdmin(sid);render()},
 gedit:id=>openGroupForm(id),
 pm:i=>{S.pm=+i;render()},
 pmv:d=>{S.payM+=+d;render()},
 csv:async()=>{try{await navigator.clipboard.writeText(csv());toast(t('copied'))}catch(e){toast(t('copyFail'))}},
 inv:id=>{if(LIVE)return liveDo(()=>Live.invoice(id),t('invReq'),()=>{});db.payments.find(p=>p.id===id).invoice='req';save();toast(t('invReq'));render()},
 invdone:id=>{if(LIVE)return liveDo(()=>Live.invoiceDone(id),t('saved'),()=>{});db.payments.find(p=>p.id===id).invoice='done';save();toast(t('saved'));render()},
 addteach:()=>{const used=db.teachers.length;if(LIVE)return liveDo(()=>Live.addTeacher({name:t('teacher')+' '+(used+1),instr:['guitar'],color:TCOL[used%TCOL.length],hours:{1:[15,20],3:[15,20]},sort:used+1}),t('saved'),()=>{});db.teachers.push({id:uid(),name:t('teacher')+' '+(used+1),instr:['guitar'],color:TCOL[used%TCOL.length],hours:{1:[15,20],3:[15,20]}});save();render()},
 reset:v=>{if(v==='ask')S.reset=true;else if(v==='no')S.reset=false;else{db=seed();upgradeV5();save();S.reset=false;toast(t('saved'))}render()},
 kidedit:id=>openKid(id),
 lang:l=>{lang=l;store.set('gag.lang',l);render()},
 amode:m=>{S.amode=m;S.err='';render()},
 demo:e=>login(db.users.find(u=>u.email===e)),
 forgot:async()=>{const em=($('#a-email')||$('#ad-email'))?.value?.trim();if(!em){S.err=t('errFill');render();return}const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+keepUrl()});S.err=error?errText(error):'';S.info=error?'':t('resetSent');render()},
 copylinks:async()=>{try{await navigator.clipboard.writeText(`${ST.name}\n${t('st_parentL')}: ${studioLink(false)}\n${t('st_adminL')}: ${studioLink(true)}`);toast(t('copied'))}catch(e){toast(t('copyFail'))}},
 logodel:()=>saveStudio({logo_url:''}),
 addfam:()=>openAddFam(),
 kidfor:pid=>openKid('new',pid),
 logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;S.owner=undefined;S.choose=null;S.amode='login';S.err='';S.info='';render();return}store.set(isAdminRoute()?'gag.admin':'gag.session',null);S.amode='login';S.err='';render()}
};
document.addEventListener('click',e=>{
 if(e.target===ov){closeSheet();return}
 const el=e.target.closest('[data-a]');if(!el||el.disabled)return;
 const a=el.dataset.a,i=a.indexOf(':'),cmd=i<0?a:a.slice(0,i),arg=i<0?'':a.slice(i+1);
 if(A[cmd]){e.preventDefault();A[cmd](arg,e,el)}
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.dataset&&el.dataset.bkid!==undefined&&bk){A.kid(el.value);return}
 if(el.dataset&&el.dataset.trial!==undefined&&bk){bk.trial=el.checked;renderBook();return}
 if(el.dataset&&el.dataset.bknow!==undefined&&bk){bk.now=el.checked;renderBook();return}
 if(el.dataset&&el.dataset.notify!==undefined){const on=el.checked;track('notify_email',{on});if(LIVE){liveDo(()=>Live.setNotify(on),t('saved'),()=>{});return}me.notifyEmail=on;save();toast(t('saved'));return}
 if(el.dataset&&el.dataset.doc){const [id,f]=el.dataset.doc.split(':');setDoc(id,f,el.checked);return}
 if(el.dataset&&el.dataset.rp!==undefined){S.rp=el.value;openRecPay(el.value);return}
 if(el.dataset&&el.dataset.amt!==undefined){rpSum(false);return}
 if(el.dataset&&el.dataset.photo!==undefined){addPhotos(el.files);el.value='';return}
 if(el.dataset&&el.dataset.logo!==undefined){uploadLogo(el.files[0]);el.value='';return}
 const p=el.dataset&&el.dataset.pick;if(!p||!S.pick)return;
 if(p==='rent')S.pick.rent=el.checked;else el.checked?S.pick.keys.add(p):S.pick.keys.delete(p);
 render();
});
document.addEventListener('input',e=>{const d=e.target.dataset||{};if(d.rm&&rm){rm[d.rm]=e.target.value;return}if(d.bk&&bk){bk[d.bk]=e.target.value;return}if(d.q!==undefined){S.q=e.target.value;const w=$('#famt');if(w){w.innerHTML=famTable();return}if(S.aview==='a_kids'){const p=e.target.selectionStart;render();const q=$('#q');if(q){q.focus();q.setSelectionRange(p,p)}}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)closeSheet()});
window.addEventListener('hashchange',()=>{closeSheet();S.err='';render()});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f));
 const email=(v.email||'').trim().toLowerCase();
 const ferr=m=>{const x=f.querySelector('.err');if(x)x.textContent=m;else toast(m)};
 if(f.id==='fauth'&&S.amode==='reg'){if(!v.name?.trim()||!email||!v.pass){ferr(t('errFill'));return}if(!v.rodo){ferr(t('needRodo'));f.querySelector('#a-rodo')?.focus();return}}
 if(f.id==='fnewpass'){(async()=>{const {error}=await sb.auth.updateUser({password:v.pass});if(error){S.err=errText(error);render();return}S.recover=false;S.err='';toast(t('passChanged'));history.replaceState(null,'',keepUrl());await liveBoot()})();return}
 if(LIVE&&(f.id==='fauth'||f.id==='fadm')){
  if(f.id==='fauth'&&S.amode==='reg'){
   if(!v.name?.trim()||!email||!v.pass){S.err=t('errFill');render();return}
   (async()=>{const {data,error}=await sb.auth.signUp({email,password:v.pass,options:{data:{name:v.name.trim(),phone:(v.phone||'').trim(),lang,rodo:'1',photo:v.photo?'1':'0',studio:SLUG,studio_name:ST.name},emailRedirectTo:location.origin+location.pathname+'?s='+SLUG}});
    if(error){S.err=errText(error);render();return}
    if(!data.session){S.err='';S.info=t('confirmEmail');S.amode='login';render();return}
    await liveSignInDone()})();
   return;
  }
  if(!email||!v.pass){S.err=t('errFill');render();return}
  liveSignIn(email,v.pass);return;
 }
 if(f.id==='fauth'){
  if(S.amode==='reg'){
   if(!v.name?.trim()||!email||!v.pass){S.err=t('errFill');render();return}
   if(db.users.some(u=>u.email===email)){S.err=t('errExists');render();return}
   const u={id:uid(),role:'parent',name:v.name.trim(),phone:(v.phone||'').trim(),email,pass:hash(v.pass),credit:0,created:todayK(),rodo:todayK(),photo:!!v.photo};
   db.users.push(u);save();track('signup');login(u);
  }else{
   const u=db.users.find(x=>x.email===email&&x.pass===hash(v.pass||''));
   if(!u){S.err=t('errBad');render();return}
   if(isStaffRole(u.role)){S.err=t('isAdmin');render();return}
   login(u);
  }
 }
 if(f.id==='fadm'){
  const u=db.users.find(x=>x.email===email&&x.pass===hash(v.pass||''));
  if(!u){S.err=t('errBad');render();return}
  if(!isStaffRole(u.role)){S.err=t('notAdmin');render();return}
  login(u);
 }
 if(f.id==='fcons'){
  const rodo=!me.rodo&&!!v.rodo,photo=!!me.photo;if(!me.rodo&&!rodo){toast(t('needRodo'));return}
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
 if(LIVE&&f.id==='fme'){lang=v.lang;store.set('gag.lang',lang);liveDo(()=>Live.updateMe({name:v.name.trim()||me.name,phone:(v.phone||'').trim(),lang:v.lang}),t('saved'),()=>{});return}
 if(f.id==='fme'){me.name=v.name.trim()||me.name;me.phone=(v.phone||'').trim();lang=v.lang;store.set('gag.lang',lang);save();toast(t('saved'));render()}
 if(f.id==='fkid'){
  if(!v.name?.trim())return;
  const data={name:v.name.trim(),year:v.year?+v.year:'',instrument:v.instrument,color:+(v.color??0)};
  if(f.dataset.id==='new')track('kid_added');
  const pid=f.dataset.parent||'';
  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data,pid),t('saved'),pid?()=>{closeSheet();openFam(pid)}:undefined);return}
  if(f.dataset.id==='new')db.kids.push({id:uid(),parentId:pid||me.id,...data});else Object.assign(kid(f.dataset.id),data);
  save();closeSheet();toast(t('saved'));render();if(pid)openFam(pid);
 }
 if(f.dataset.tid&&f.id.startsWith('ft-')){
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
  const d={locationId:v.locationId,name:(v.name||'').trim(),color:v.color||'#56607a',description:(v.description||'').trim(),photos:[...(S.photos||[])],rehearsal:false,priceSmall:Math.max(0,+v.priceSmall||0),priceGroup:Math.max(0,+v.priceGroup||0),capacity:Math.max(1,+v.capacity||1),active:id==='new'?true:!!v.active,sort:o?o.sort:spacesAt(v.locationId).length+1};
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
 if(f.id==='fpay'){recordPay(v);return}
 if(f.id==='fgrp'){
  const days=DAYS.filter(d=>v['on'+d]&&v['s'+d]).map(d=>({dow:d,start:v['s'+d]}));
  if(!v.name?.trim()||!days.length){toast(t('errFill'));return}
  const data={name:v.name.trim(),instrument:v.instrument,teacherId:v.teacherId,dur:+v.dur,cap:Math.max(1,+v.cap||1),billing:v.billing,price:Math.max(0,+v.price||0),days,active:!!v.active,roomId:v.roomId||null};
  if(LIVE){liveDo(()=>Live.saveGroup(f.dataset.id,data),t('saved'));return}
  if(f.dataset.id==='new')db.groups.push({id:uid(),...data});else Object.assign(group(f.dataset.id),data);
  save();closeSheet();toast(t('saved'));render();
 }
 if(f.dataset.gadd){
  const g=group(f.dataset.gadd),k=v.kid;if(!k||members(g.id,curM()).length>=g.cap)return;
  if(LIVE){liveDo(()=>Live.join(g.id,k,curM()),t('joined')+': '+g.name,()=>{});return}
  if(!memberOf(g.id,k,curM()))db.enr.push({id:uid(),groupId:g.id,kidId:k,from:curM(),since:todayK(),to:null});
  save();toast(t('joined')+': '+g.name);render();
 }
 if(f.id==='fmove'){
  const sid=f.dataset.sid;if(!v.date||!v.start)return;
  if(LIVE){liveDo(()=>Live.moveSession(sid,v.date,v.start),t('movedS'),()=>{S.mv=null;openGroupAdmin(sid)});return}
  db.ovr[sid]={...(db.ovr[sid]||{}),date:v.date,start:v.start};delete db.ovr[sid].cancelled;
  save();S.mv=null;toast(t('movedS'));openGroupAdmin(sid);render();
 }
 if(f.id==='fnews'){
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
 if(f.id==='fstudio'){const ok=u=>!u||/^https?:\/\//.test(u);if(!ok(v.website)||!ok(v.rules_url)){toast(t('st_badUrl'));return}
  saveStudio({name:v.name,subtitle:(v.subtitle||'').trim(),brand:v.brand,accent:v.accent,email:(v.email||'').trim(),phone:(v.phone||'').trim(),website:(v.website||'').trim(),rules_url:(v.rules_url||'').trim()});return}
 if(f.id==='faddfam'){addFamily(v,ferr);return}
 if(f.id==='fpass'){if((v.pass||'').length<8){ferr(t('e_pass'));return}if(!LIVE){toast(t('passChanged'));f.reset();return}Live.newPass(v.pass).then(()=>{toast(t('passChanged'));f.reset()}).catch(x=>ferr(errText(x)));return}
 if(f.id==='fjoin'){if(!v.rodo){ferr(t('joinRodo'));return}(async()=>{try{await Live.joinStudio(true);track('studio_joined');me=await Live.me();if(!me.member)throw new Error('studio not found');await Live.load();render()}catch(x){ferr(errText(x))}})();return}
 if(f.id==='fnewstudio'){const slug=(v.slug||'').trim().toLowerCase();
  (async()=>{try{const r=await Live.createStudio({slug,name:v.name.trim(),email,pass:v.pass});S.studios=await Live.studios();
   S.creds=`${v.name.trim()}\n${t('st_adminL')}: ${location.origin+location.pathname.replace(/[^/]*$/,'')}admin.html?s=${slug}\n${t('st_parentL')}: ${location.origin+location.pathname.replace(/[^/]*$/,'')}?s=${slug}\n${t('email')}: ${email}${r.created_account?`\n${t('passL')}: ${v.pass}`:''}`;
   track('studio_created');render();openSheet(head(t('pf_done'))+`<div class="shb"><pre class="creds" style="white-space:pre-wrap">${esc(S.creds)}</pre><p class="note">${r.created_account?t('pf_doneNew'):t('pf_doneOld')}</p></div><footer class="shf"><div class="row"><button class="btn ghost" data-a="close">${t('close')}</button><button class="btn pri" data-a="copycreds">${t('copyCreds')}</button></div></footer>`,true)}
  catch(x){ferr(errText(x))}})();return}
 if(f.id==='fset'&&LIVE){
  const s={price:{...db.settings.price},rent:Math.max(0,+v.rent||0),cancelH:Math.max(0,+v.cancelH||0),dueDay:Math.min(28,Math.max(1,+v.dueDay||10)),trial:!!v.trial,room:roomSet(v)};
  [30,45,60].forEach(n=>{if(v['p'+n]!=='')s.price[n]=Math.max(0,+v['p'+n])});
  lang=v.lang||lang;store.set('gag.lang',lang);liveDo(()=>Live.saveSettings(s),t('saved'),()=>{});return;
 }
 if(f.id==='fset'){
  const s=db.settings;[30,45,60].forEach(n=>{if(v['p'+n]!=='')s.price[n]=Math.max(0,+v['p'+n])});
  s.rent=Math.max(0,+v.rent||0);s.cancelH=Math.max(0,+v.cancelH||0);s.dueDay=Math.min(28,Math.max(1,+v.dueDay||10));s.trial=!!v.trial;s.room=roomSet(v);
  lang=v.lang||lang;store.set('gag.lang',lang);save();toast(t('saved'));render();
 }
});
async function liveSignInDone(){me=await Live.me();track('signup');S.view='cal';if(me.member)await Live.load();render()}
if(LIVE){render();liveBoot()}else{upgradeV5();save();render()}
}
