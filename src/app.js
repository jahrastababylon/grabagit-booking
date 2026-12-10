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
const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey):null;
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
i_piano:'Pianino',i_violin:'Skrzypce',i_guitar:'Gitara',i_ukulele:'Ukulele',i_drums:'Perkusja',i_vocal:'Wokal',loading:'Ładowanie…',forgot:'Nie pamiętasz hasła?',resetSent:'Wysłaliśmy link do zmiany hasła na Twój e-mail.',newPass:'Ustaw nowe hasło',setPass:'Zapisz hasło',passChanged:'Hasło zmienione',confirmEmail:'Sprawdź skrzynkę: wysłaliśmy link potwierdzający konto. Po kliknięciu zaloguj się tutaj.',goPay:'Przejdź do płatności',stripeLive:'Zapłacisz na bezpiecznej stronie Stripe: karta, BLIK lub Przelewy24.',e_slot:'Ten termin jest już zajęty. Wybierz inny.',e_paid:'Ta pozycja jest już opłacona.',e_pass:'Hasło musi mieć co najmniej 8 znaków.',e_rate:'Za dużo prób. Spróbuj za chwilę.',offline:'Brak połączenia z serwerem.',e_generic:'Coś poszło nie tak',ob_title:'Witaj w GRAB A GIT!',ob_text:'Trzy kroki i gotowe. Zajmie to minutę.',ob_s1:'Dodaj ucznia',ob_s1d:'Dziecko albo Ty sam: imię, rok urodzenia i instrument.',ob_s2:'Zapisz na zajęcia',ob_s2d:'Lekcja indywidualna u wybranego nauczyciela albo grupa z abonamentem.',ob_s3:'Opłać online',ob_s3d:'Za lekcję lub za cały miesiąc z góry. Wszystko widać w zakładce Płatności.',addDay:'Dodaj kolejny dzień w tygodniu',termsHint:'Wybrane terminy zapiszemy razem. Powtarzanie dotyczy każdego z nich.',kidDel:'Usuń ucznia',kidDelQ:'Uczeń zniknie z konta. Przyszłe lekcje odwołamy: ponad {h} h wcześniej bezpłatnie, a opłacone wrócą na saldo; lekcje za mniej niż {h} h zostają. Udział w grupach kończy się z końcem miesiąca. Historia płatności zostaje.',kidDelLessons:'Zaplanowane lekcje',kidRemoved:'Uczeń usunięty',newsAll:'Wszystkie aktualności',newsNew:'Nowa wiadomość',noNews:'Brak aktualności.',a_news:'Aktualności',a_stats:'Analityka',newsTitle:'Tytuł',newsBody:'Treść',pinned:'Przypnij na górze',published:'Opublikowana (widoczna dla rodziców)',draft:'szkic',delete:'Usuń',delQ:'Usunąć tę wiadomość? Tego nie da się cofnąć.',team:'Zespół',teamHint:'Osoba musi najpierw założyć konto w aplikacji. Obsługa widzi kalendarz, grupy, rodziny i aktualności, ale nie widzi cen, płatności ani sald.',role:'Rola',role_parent:'Rodzic',role_staff:'Obsługa',role_admin:'Administrator',setRole:'Nadaj rolę',admDemoStaff:'Wejdź jako obsługa (demo)',emailOk:'Konto potwierdzone. Witamy!',noAccount:'Nie ma konta z tym adresem.',ownRole:'Nie możesz odebrać sobie roli administratora.',s_note:'Dane z ostatnich 30 dni.',s_active:'Aktywni użytkownicy (7 dni)',s_events:'Zdarzenia (7 dni)',s_errors:'Błędy (7 dni)',s_payments:'Płatności (30 dni)',s_funnel:'Lejek rodziców',f_acc:'Konto',f_kid:'Dodany uczeń',f_book:'Zapis na zajęcia',f_pay:'Płatność',s_daily:'Aktywność dzienna',s_dailyNote:'Zielone: wszystkie zdarzenia, pomarańczowe: błędy.',s_byEvent:'Zdarzenia',s_event:'Zdarzenie',last7:'7 dni',last30:'30 dni',s_recentErr:'Błędy aplikacji',s_noErr:'Brak błędów.',s_recent:'Ostatnie zdarzenia',lw:['lekcja','lekcje','lekcji'],zw:['zajęcia','zajęcia','zajęć'],pw:['pozycja','pozycje','pozycji'],sw:['miejsce','miejsca','miejsc']},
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
i_piano:'Piano',i_violin:'Violin',i_guitar:'Guitar',i_ukulele:'Ukulele',i_drums:'Drums',i_vocal:'Voice',loading:'Loading…',forgot:'Forgot your password?',resetSent:'We sent a password reset link to your e-mail.',newPass:'Set a new password',setPass:'Save password',passChanged:'Password changed',confirmEmail:'Check your inbox: we sent a link to confirm your account. After clicking it, sign in here.',goPay:'Go to payment',stripeLive:'You pay on Stripe\'s secure page: card, BLIK or Przelewy24.',e_slot:'This time is already taken. Pick another one.',e_paid:'This item is already paid.',e_pass:'The password needs at least 8 characters.',e_rate:'Too many attempts. Try again in a moment.',offline:'No connection to the server.',e_generic:'Something went wrong',ob_title:'Welcome to GRAB A GIT!',ob_text:'Three steps and you are set. It takes a minute.',ob_s1:'Add a student',ob_s1d:'Your child or yourself: name, year of birth and instrument.',ob_s2:'Book a class',ob_s2d:'An individual lesson with the teacher you choose, or a group with a membership.',ob_s3:'Pay online',ob_s3d:'Per lesson or a whole month ahead. Everything is in Payments.',addDay:'Add another day of the week',termsHint:'We book the selected times together. Repeat applies to each of them.',kidDel:'Remove student',kidDelQ:'The student disappears from your account. Future lessons are cancelled: more than {h} h ahead for free, and paid ones go back to your balance; lessons less than {h} h away stay. Group membership ends at the end of the month. Payment history is kept.',kidDelLessons:'Booked lessons',kidRemoved:'Student removed',newsAll:'All news',newsNew:'New post',noNews:'No news yet.',a_news:'News',a_stats:'Analytics',newsTitle:'Title',newsBody:'Text',pinned:'Pin to top',published:'Published (visible to parents)',draft:'draft',delete:'Delete',delQ:'Delete this post? This cannot be undone.',team:'Team',teamHint:'The person needs an account in the app first. Staff see the calendar, groups, families and news, but no prices, payments or balances.',role:'Role',role_parent:'Parent',role_staff:'Staff',role_admin:'Administrator',setRole:'Give role',admDemoStaff:'Enter as staff (demo)',emailOk:'Account confirmed. Welcome!',noAccount:'No account with this e-mail.',ownRole:'You cannot remove your own administrator role.',s_note:'Data from the last 30 days.',s_active:'Active users (7 days)',s_events:'Events (7 days)',s_errors:'Errors (7 days)',s_payments:'Payments (30 days)',s_funnel:'Parent funnel',f_acc:'Account',f_kid:'Student added',f_book:'Booked a class',f_pay:'Paid',s_daily:'Daily activity',s_dailyNote:'Green: all events, orange: errors.',s_byEvent:'Events',s_event:'Event',last7:'7 days',last30:'30 days',s_recentErr:'App errors',s_noErr:'No errors.',s_recent:'Latest events',lw:['lesson','lessons','lessons'],zw:['class','classes','classes'],pw:['item','items','items'],sw:['place','places','places']},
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
i_piano:'Фортепіано',i_violin:'Скрипка',i_guitar:'Гітара',i_ukulele:'Укулеле',i_drums:'Барабани',i_vocal:'Вокал',loading:'Завантаження…',forgot:'Забули пароль?',resetSent:'Ми надіслали посилання для зміни пароля на ваш e-mail.',newPass:'Новий пароль',setPass:'Зберегти пароль',passChanged:'Пароль змінено',confirmEmail:'Перевірте пошту: ми надіслали посилання для підтвердження акаунта. Після цього увійдіть тут.',goPay:'Перейти до оплати',stripeLive:'Оплата на захищеній сторінці Stripe: картка, BLIK або Przelewy24.',e_slot:'Цей час уже зайнятий. Оберіть інший.',e_paid:'Цю позицію вже оплачено.',e_pass:'Пароль має містити щонайменше 8 символів.',e_rate:'Забагато спроб. Спробуйте трохи згодом.',offline:'Немає зв\'язку з сервером.',e_generic:'Щось пішло не так',ob_title:'Вітаємо в GRAB A GIT!',ob_text:'Три кроки — і готово. Це займе хвилину.',ob_s1:'Додайте учня',ob_s1d:'Дитина або ви самі: ім\'я, рік народження та інструмент.',ob_s2:'Запишіться на заняття',ob_s2d:'Індивідуальний урок в обраного викладача або група з абонементом.',ob_s3:'Оплатіть онлайн',ob_s3d:'За урок або за весь місяць наперед. Усе видно у вкладці «Оплати».',addDay:'Додати ще один день тижня',termsHint:'Обрані години запишемо разом. Повтор діє для кожної з них.',kidDel:'Видалити учня',kidDelQ:'Учень зникне з акаунта. Майбутні уроки скасуємо: більш ніж за {h} год — безкоштовно, а оплачені повернуться на баланс; уроки менш ніж за {h} год залишаються. Участь у групах завершується наприкінці місяця. Історія оплат зберігається.',kidDelLessons:'Заплановані уроки',kidRemoved:'Учня видалено',newsAll:'Усі новини',newsNew:'Нова публікація',noNews:'Новин поки немає.',a_news:'Новини',a_stats:'Аналітика',newsTitle:'Заголовок',newsBody:'Текст',pinned:'Закріпити вгорі',published:'Опубліковано (видно батькам)',draft:'чернетка',delete:'Видалити',delQ:'Видалити цю публікацію? Це не можна скасувати.',team:'Команда',teamHint:'Спершу людина має створити акаунт у застосунку. Персонал бачить календар, групи, сім\'ї та новини, але не бачить цін, оплат і балансів.',role:'Роль',role_parent:'Батьки',role_staff:'Персонал',role_admin:'Адміністратор',setRole:'Надати роль',admDemoStaff:'Увійти як персонал (демо)',emailOk:'Акаунт підтверджено. Вітаємо!',noAccount:'Немає акаунта з цією адресою.',ownRole:'Ви не можете забрати в себе роль адміністратора.',s_note:'Дані за останні 30 днів.',s_active:'Активні користувачі (7 днів)',s_events:'Події (7 днів)',s_errors:'Помилки (7 днів)',s_payments:'Оплати (30 днів)',s_funnel:'Воронка батьків',f_acc:'Акаунт',f_kid:'Доданий учень',f_book:'Запис на заняття',f_pay:'Оплата',s_daily:'Щоденна активність',s_dailyNote:'Зелене — усі події, помаранчеве — помилки.',s_byEvent:'Події',s_event:'Подія',last7:'7 днів',last30:'30 днів',s_recentErr:'Помилки застосунку',s_noErr:'Помилок немає.',s_recent:'Останні події',lw:['урок','уроки','уроків'],zw:['заняття','заняття','занять'],pw:['позиція','позиції','позицій'],sw:['місце','місця','місць']}};
const LANGS=[['pl','PL','Polski'],['en','EN','English'],['uk','UA','Українська']];
let lang=store.get('gag.lang');if(!LANGS.some(l=>l[0]===lang))lang='pl';
let db;
const t=k=>{const v=TX[lang][k]??TX.pl[k]??k;return typeof v==='string'?v.replaceAll('{h}',db.settings.cancelH).replaceAll('{d}',db.settings.dueDay):v};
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
const KEY='gag.db.v4';
const DEF={price:{30:70,45:100,60:130},rent:50,cancelH:24,dueDay:10};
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
  {id:'s2',role:'staff',name:'Ola (obsługa)',email:'obsluga@grabagit.pl',phone:'+48 555 090 100',pass:hash('demo'),created:ago(30)}];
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
 return {teachers,users,kids,lessons,payments,groups,enr,ovr:{},abs,paid,news,events,settings:JSON.parse(JSON.stringify(DEF))};
}
db=LIVE?{teachers:[],users:[],kids:[],lessons:[],payments:[],groups:[],enr:[],ovr:{},abs:{},paid:{},busy:[],counts:{},news:[],events:[],settings:JSON.parse(JSON.stringify(DEF))}:(store.get(KEY)||seed());
for(const k of ['groups','enr','news','events']) db[k]??=[];
for(const k of ['ovr','abs','paid']) db[k]??={};
db.settings??=JSON.parse(JSON.stringify(DEF));
const save=()=>{if(!LIVE)store.set(KEY,db)};
save();
const price=d=>+db.settings.price[d];
const hm=s=>s?String(s).slice(0,5):s;
const mapUser=u=>({id:u.id,role:u.role,name:u.name,phone:u.phone,email:u.email,credit:u.credit,lang:u.lang,created:String(u.created_at||'').slice(0,10)});
const R=async(fn,args)=>{const {data,error}=await sb.rpc(fn,args);if(error)throw error;return data};
const T=async q=>{const {data,error}=await q;if(error)throw error;return data};
const Live={
 async me(){const {data:{session}}=await sb.auth.getSession();if(!session)return null;return mapUser(await T(sb.from('profiles').select('*').eq('id',session.user.id).single()))},
 async load(){
  const role=me&&me.role,adm=role==='admin',stf=role==='staff',studio=adm||stf,t0=ymd(addD(new Date(),-7)),t1=ymd(addD(new Date(),80)),none=Promise.resolve({data:[]});
  const r=await Promise.all([sb.from('settings').select('*').single(),sb.from('teachers').select('*').order('sort'),sb.from('groups').select('*').order('name'),sb.from('kids').select('*').order('created_at'),sb.from('enrollments').select('*'),
   stf?sb.rpc('staff_lessons',{p_from:ymd(addD(new Date(),-150)),p_to:ymd(addD(new Date(),200))}):sb.from('lessons').select('*'),
   sb.from('session_overrides').select('*'),sb.from('absences').select('*'),
   stf?none:sb.from('payments').select('*').order('created_at'),stf?none:sb.from('paid_items').select('*'),
   adm?sb.from('profiles').select('*'):stf?sb.rpc('staff_people'):sb.from('profiles').select('*').eq('id',me.id),
   studio?none:sb.rpc('busy_slots',{p_from:t0,p_to:t1}),studio?none:sb.rpc('group_counts',{p_from:addM(curM(),-1),p_to:addM(curM(),2)}),
   sb.from('news').select('*').order('pinned',{ascending:false}).order('created_at',{ascending:false}).limit(60),
   adm?sb.from('app_events').select('*').gte('created_at',new Date(Date.now()-30*864e5).toISOString()).order('created_at',{ascending:false}).limit(3000):none]);
  // news (13) and events (14) are optional: a missing table must not block the app
  r.slice(13).forEach(x=>{if(x.error){console.warn('optional data unavailable',x.error.message);x.data=[];x.error=null}});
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
 archiveKid:id=>R('archive_kid',{p_kid:id}),
 setRole:(email,role)=>R('set_role',{p_email:email,p_role:role}),
 saveNews:(id,n)=>{const row={title:n.title,body:n.body,pinned:n.pinned,published:n.published};return id==='new'?T(sb.from('news').insert(row)):T(sb.from('news').update({...row,updated_at:new Date().toISOString()}).eq('id',id))},
 delNews:id=>T(sb.from('news').delete().eq('id',id)),
 saveKid:(id,k)=>{const row={name:k.name,birth_year:k.year||null,instrument:k.instrument,color:k.color};return id==='new'?T(sb.from('kids').insert({...row,parent_id:me.id})):T(sb.from('kids').update(row).eq('id',id))}
};
const ERRS=[['slot taken','e_slot'],['group is full','full'],['already in group','inGroup'],['too late to move','lateNote'],['already paid','e_paid'],['Invalid login','errBad'],['already registered','errExists'],['Password should','e_pass'],['Email not confirmed','confirmEmail'],['rate limit','e_rate'],['Failed to fetch','offline']];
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
  if(th&&ty){const {error}=await sb.auth.verifyOtp({token_hash:th,type:ty});history.replaceState(null,'',location.pathname);
   if(error)S.err=errText(error);else if(ty==='recovery')S.recover=true;else{S.welcome=true;track('email_confirmed')}}
  me=await Live.me();
  if(me&&isAdminRoute()!==isStaffRole(me.role)){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null}
  if(me){if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;await Live.load()}
 }catch(e){console.error(e);S.err=errText(e);me=null}
 S.booting=false;render();
 if(S.welcome&&me)toast(t('emailOk'));
 if(qs.get('paid')==='1'){toast(t('paidOk'));history.replaceState(null,'',location.pathname)}
}
async function liveSignIn(email,pass){
 S.err='';S.info='';
 const {error}=await sb.auth.signInWithPassword({email,password:pass});
 if(error){S.err=errText(error);render();return}
 me=await Live.me();
 if(isAdminRoute()!==isStaffRole(me.role)){S.err=t(isAdminRoute()?'notAdmin':'isAdmin');await sb.auth.signOut();me=null;render();return}
 if(LANGS.some(l=>l[0]===me.lang))lang=me.lang;track('login',{role:me.role});S.view='cal';S.aview='a_dash';S.sel=todayK();
 try{await Live.load()}catch(e){toast(errText(e))}
 render();
}


const S={booting:LIVE,recover:false,info:'',view:'cal',aview:'a_dash',month:new Date(new Date().getFullYear(),new Date().getMonth(),1),week:monday(new Date()),sel:todayK(),tf:'all',pm:1,pick:null,amode:'login',err:'',q:'',payM:0,reset:false,mv:null};
const isAdminRoute=()=>window.GAG_MODE?window.GAG_MODE==='admin':location.hash==='#admin';
let me=null;
const isStaffRole=r=>r==='admin'||r==='staff';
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
    out.push({kind:'group',id,groupId:g.id,teacherId:g.teacherId,instrument:g.instrument,date,start,dur:g.dur,status:ov.cancelled?'cancelled':'booked',orig,moved:!!ov.date});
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
 return ls.concat(gs);
}
const adminItems=(from,to)=>db.lessons.filter(l=>l.date>=from&&l.date<=to).concat(genSessions(from,to));
const isGrp=x=>x.kind==='group';
const absKey=x=>x.id+':'+x.kidId;
function itemPaid(x){if(!isGrp(x))return x.paid;const g=group(x.groupId);return g.billing==='month'?isPaid(subKey(x.enrId,x.orig.slice(0,7))):isPaid(sesKey(x.id,x.kidId))}
function busyOn(date,tid,kidId,ex){
 const src=LIVE&&!isStudio()?db.busy:db.lessons;
 const a=src.filter(l=>l.date===date&&live(l)&&l.id!==ex&&(l.teacherId===tid||l.kidId===kidId));
 const b=genSessions(date,date).filter(s=>live(s)&&(s.teacherId===tid||(kidId&&memberOf(s.groupId,kidId,s.orig.slice(0,7)))));
 return a.concat(b);
}

/* ---------- money: one list of charges per family ---------- */
function charges(pid,uptoM,onlyM){
 const ks=kidSet(pid),out=[],last=onlyM||uptoM;
 db.lessons.forEach(l=>{
  if(!ks.has(l.kidId)||!live(l))return;const m=l.date.slice(0,7);if(onlyM?m!==onlyM:m>uptoM)return;
  out.push({key:'les:'+l.id,price:l.price,date:l.date,title:`${kid(l.kidId).name} · ${t('i_'+l.instrument)}`,sub:`${fShort(l.date)}, ${l.start} · ${teacher(l.teacherId).name}`,paid:l.paid,lesson:l});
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
const aheadOf=(pid,mk)=>charges(pid,null,mk).filter(c=>!c.paid&&(!c.lesson||c.lesson.status==='booked'));
const overdue=pid=>{const d=dueOf(pid);return d.length>0&&(d.some(c=>c.date.slice(0,7)<curM())||new Date().getDate()>db.settings.dueDay)};
function markPaid(keys,payId){keys.forEach(k=>{if(k.startsWith('les:')){const l=lesson(k.slice(4));if(l)l.paid=true}else db.paid[k]=payId})}

/* ---------- payments adapter (Stripe stub) ----------
   Production: createSession → POST /api/checkout; the server creates a Stripe Checkout Session in PLN
   (card, BLIK, Przelewy24) and the page goes to session.url; the webhook checkout.session.completed
   marks the charges paid in the database. Here both steps are simulated. */
const Payments={mode:'stub',
 async createSession(p){return {id:'cs_test_'+uid(),amount:p.amount,currency:'pln',items:p.items}},
 async confirm(s){await new Promise(r=>setTimeout(r,900));return {status:'paid',id:s.id}}};

/* ================= icons ================= */
const IC={cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',pay:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/>',teach:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',prof:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',fam:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2.4.6 4 2.4 4 5.4"/>',plus:'<path d="M12 5v14M5 12h14"/>',left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',out:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',check:'<circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.5 3.5L17 9"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',dash:'<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',week:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M9 9v12M15 9v12"/>',pays:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h4"/>',set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',grp:'<circle cx="7" cy="9" r="2.6"/><circle cx="17" cy="9" r="2.6"/><circle cx="12" cy="7" r="2.6"/><path d="M2 19c.5-3 2.5-4.5 5-4.5M22 19c-.5-3-2.5-4.5-5-4.5M7 20c.5-3.4 2.4-5 5-5s4.5 1.6 5 5"/>'};
IC.megaphone='<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>';IC.pin='<path d="M12 17v5M9 3h6l-1 6 3 3H7l3-3z"/>';IC.chart='<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
Object.assign(IC,{a_news:IC.megaphone,a_stats:IC.chart,a_dash:IC.dash,a_week:IC.week,a_groups:IC.grp,a_fam:IC.fam,a_pays:IC.pays,a_teach:IC.teach,a_set:IC.set});
const ic=(n,s=20)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
const ini=n=>String(n).split(/\s+/).map(w=>w[0]||'').join('').slice(0,2).toUpperCase();
const chip=(a,v,label,on,c)=>`<button type="button" class="ch${on?' on':''}" data-a="${a}:${v}"${c?` style="--c:${c}"`:''}>${c?'<i></i>':''}${label}</button>`;
const langBtns=()=>`<div class="langs">${LANGS.map(([c,s,n])=>`<button class="${lang===c?'on':''}" data-a="lang:${c}" aria-label="${n}">${s}</button>`).join('')}</div>`;
const langOpts=()=>LANGS.map(([c,,n])=>`<option value="${c}"${lang===c?' selected':''}>${n}</option>`).join('');
const lockup=(sub,h)=>`<div class="lock"><span class="logo" style="height:${h||40}px"></span><div class="wm">GRAB A GIT${sub?`<small>${sub}</small>`:''}</div></div>`;
const schedTxt=g=>g.days.slice().sort((a,b)=>((a.dow+6)%7)-((b.dow+6)%7)).map(d=>wdS(d.dow)).join(', ')+' · '+(g.days[0]?.start||'')+' · '+g.dur+' '+t('min');
const priceTxt=g=>`${zl(g.price)} <small>${g.billing==='month'?t('perMonth'):t('perSes')}</small>`;

/* ================= router ================= */
const root=$('#root'),ov=$('#ov'),sh=$('#sh');
function render(){
 document.documentElement.lang=lang;syncMe();
 if(S.booting){root.innerHTML=`<div class="alog"><div class="lock"><span class="logo" style="height:64px"></span><div class="wm">GRAB A GIT<small>${t('loading')}</small></div></div></div>`;return}
 if(S.recover){renderRecover();return}
 document.title=isAdminRoute()?'GRAB A GIT · '+t('adm'):'Kalendarz GRAB A GIT';
 if(isAdminRoute()){me?renderAdmin():renderAdminLogin()}else{me?renderParent():renderAuth()}
}

/* ================= PARENT APP ================= */
function renderParent(){
 const nav=['cal','pay','teach','prof'];
 const views={cal:vHome,pay:vPay,teach:vTeach,prof:vProf};
 if(!nav.includes(S.view))S.view='cal';
 const nb=v=>`<button class="nv${S.view===v?' on':''}" data-a="nav:${v}">${ic(v)} ${t('nav_'+v)}</button>`;
 const tb=v=>`<button class="tb${S.view===v?' on':''}" data-a="nav:${v}">${ic(v,22)}<span>${t('nav_'+v)}</span></button>`;
 root.innerHTML=`<div class="app">
 <aside class="side">${lockup(t('sub'))}${nav.map(nb).join('')}
 <button class="btn hot" data-a="book" style="margin-top:14px">${ic('plus')} ${t('book')}</button>
 <div class="who"><b>${esc(me.name)}</b>${esc(me.email)}</div></aside>
 <div><header class="top">${lockup('',34)}<button class="av" data-a="nav:prof" aria-label="${t('nav_prof')}">${esc(ini(me.name))}</button></header>
 <main>${views[S.view]()}</main></div>
 <nav class="tabs">${tb(nav[0])}${tb(nav[1])}<button class="fab" data-a="book" aria-label="${t('book')}">${ic('plus')}</button>${tb(nav[2])}${tb(nav[3])}</nav></div>`;
}
function renderAuth(){
 const reg=S.amode==='reg';
 root.innerHTML=`<div class="auth"><section class="hero"><span class="logo mark" aria-hidden="true"></span><div class="wm">GRAB<br>A GIT</div>
 <div class="copy"><h1>${t('heroT')}</h1><p>${t('heroS')}</p><ul><li>${ic('cal')} ${t('f1')}</li><li>${ic('grp')} ${t('f2')}</li><li>${ic('pay')} ${t('f3')}</li></ul></div></section>
 <section class="aw"><div class="af">${langBtns()}
 <div class="seg"><button class="${reg?'':'on'}" data-a="amode:login">${t('login')}</button><button class="${reg?'on':''}" data-a="amode:reg">${t('reg')}</button></div>
 <form id="fauth" class="form" novalidate>
 ${reg?`<label>${t('name')}<input id="a-name" name="name" type="text" autocomplete="name"></label><label>${t('phone')}<input id="a-phone" name="phone" type="tel" autocomplete="tel"></label>`:''}
 <label>${t('email')}<input id="a-email" name="email" type="email" autocomplete="email"></label>
 <label>${t('pass')}<input id="a-pass" name="pass" type="password" autocomplete="${reg?'new-password':'current-password'}"></label>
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
 const now=new Date(),y=S.month.getFullYear(),mo=S.month.getMonth();
 const all=parentItems(ymd(addD(new Date(y,mo,1),-7)),ymd(addD(new Date(y,mo+1,0),14)));
 const soon=parentItems(todayK(),ymd(addD(now,62))).filter(x=>live(x)&&dtOf(x)>now).sort(cmp);
 const card=(a,icon,lb,body,cls='')=>`<button class="cd ${cls}" data-a="${a}"><span class="lb">${ic(icon,18)} ${lb}</span>${body}</button>`;
 const nx=soon[0],due=dueOf(me.id),ahead=soon.filter(x=>!isGrp(x)&&x.paid).length;
 const nxTitle=nx?(isGrp(nx)?group(nx.groupId).name:t('i_'+nx.instrument)):'';
 const cards=card(nx?(isGrp(nx)?`gp:${nx.id}~${nx.kidId}`:'les:'+nx.id):'book','cal',t('c_next'),nx?`<b>${fShort(nx.date)} · ${esc(kid(nx.kidId).name)}</b><big>${nx.start}</big><small>${esc(nxTitle)} · ${esc(teacher(nx.teacherId).name)}</small>`:`<big>—</big><small>${t('noNext')}</small>`)
  +card('nav:pay','pay',t('c_due'),`<big>${zl(sumP(due))}</big><small>${due.length?pN(due.length):t('allPaid')}</small>`,due.length?'warn':'')
  +card('nav:pay','check',t('c_ahead'),`<big>${ahead}</big><small>${lw(ahead)}${me.credit?' · '+t('credit')+' '+zl(me.credit):''}</small>`);
 const started=soon.length||db.enr.some(e=>ks0.some(k=>k.id===e.kidId)&&(!e.to||e.to>=curM()));
 return `<div class="cards">${cards}</div>${started?'':onboard(1)}${newsStrip()}<div class="home"><section class="panel">${calHTML(all)}</section><section class="panel dayp">${dayHTML(all)}</section></div>`;
}
const colorOf=x=>isStudio()?teacher(x.teacherId).color:kc(kid(x.kidId));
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
 const te=teacher(x.teacherId);
 if(isGrp(x)){
  const g=group(x.groupId);
  if(isStudio())return `<button class="les grp ${x.status}" data-a="gs:${x.id}" style="--c:${te.color}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(g.name)}</b><small>${t('group')} · ${t('i_'+g.instrument)}</small></span>${badge(x)}</button>`;
  return `<button class="les grp ${x.status}" data-a="gp:${x.id}~${x.kidId}" style="--c:${colorOf(x)}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(kid(x.kidId).name)} · ${esc(g.name)}</b><small>${t('group')} · ${esc(te.name)}</small></span>${badge(x)}</button>`;
 }
 const k=kid(x.kidId);
 const sub=isStudio()?esc(parentOf(k).name):esc(te.name);
 return `<button class="les ${x.status}" data-a="les:${x.id}" style="--c:${colorOf(x)}"><span class="tm">${x.start}<small>${x.dur} ${t('min')}</small></span><span class="inf"><b>${esc(k.name)} · ${t('i_'+x.instrument)}</b><small>${sub}</small></span>${badge(x)}</button>`;
}

/* ================= sheets ================= */
let lastFocus=null;
function openSheet(html,drawer){lastFocus=document.activeElement;ov.classList.toggle('dr',!!drawer);sh.innerHTML=html;ov.hidden=false;document.body.style.overflow='hidden';sh.querySelector('button,input')?.focus({preventScroll:true})}
function closeSheet(){ov.hidden=true;sh.innerHTML='';document.body.style.overflow='';bk=null;co=null;S.mv=null;lastFocus?.focus?.({preventScroll:true})}
const head=(title,extra='')=>`<header class="shh"><h2>${title}</h2>${extra}<button class="ib" data-a="close" aria-label="${t('close')}">${ic('x')}</button></header>`;

/* booking: individual lessons or group enrollment */
let bk=null;
const works=(te,k)=>!!(te&&te.hours[pd(k).getDay()]);
function slots(tid,date,dur,kidId,ex){
 const te=teacher(tid),h=te&&te.hours[pd(date).getDay()];if(!h)return[];
 const busy=busyOn(date,tid,kidId,ex);
 const n=new Date(),min=date===todayK()?n.getHours()*60+n.getMinutes()+(isStudio()?0:60):-1;
 const cand=new Set();for(let m=h[0]*60;m<h[1]*60;m+=30)cand.add(m);
 busy.filter(l=>l.teacherId===tid).forEach(l=>cand.add(toMin(l.start)+l.dur));
 if(bk&&bk.want)cand.add(toMin(bk.want));
 return [...cand].sort((a,b)=>a-b).filter(m=>m>=min&&m>=h[0]*60&&m+dur<=h[1]*60&&!busy.some(l=>{const s=toMin(l.start);return m<s+l.dur&&s<m+dur})).map(fromMin);
}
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
 bk={extra:[],mode:o.mode||'indiv',kidId:k.id,instrument:k.instrument,teacherId:null,dur:45,date:o.date&&o.date>=todayK()?o.date:todayK(),start:null,repeat:'once',editId:null,want:o.start||null,gid:o.gid||null,gm:curM(),pool:o.parentId||null};
 if(o.teacherId){const te=teacher(o.teacherId);bk.teacherId=te.id;if(!te.instr.includes(bk.instrument))bk.instrument=te.instr[0]}
 if(o.edit){const l=lesson(o.edit);Object.assign(bk,{kidId:l.kidId,instrument:l.instrument,teacherId:l.teacherId,dur:l.dur,date:l.date>=todayK()?l.date:todayK(),editId:l.id})}
 fixBook(!!o.start);
 if(o.start&&slots(bk.teacherId,bk.date,bk.dur,bk.kidId).includes(o.start))bk.start=o.start;
 openSheet('');renderBook();
}
function kidPicker(){
 const pool=bk.pool?db.kids.filter(k=>k.parentId===bk.pool):myKids();
 if(isStudio()&&!bk.pool)return `<select id="b-kid" data-bkid>${parents().map(p=>{const kk=db.kids.filter(x=>x.parentId===p.id);return kk.length?`<optgroup label="${esc(p.name)}">${kk.map(x=>`<option value="${x.id}"${x.id===bk.kidId?' selected':''}>${esc(x.name)} · ${t('i_'+x.instrument)}</option>`).join('')}</optgroup>`:''}).join('')}</select>`;
 return `<div class="chips">${pool.map(x=>chip('kid',x.id,esc(x.name),x.id===bk.kidId,kc(x))).join('')}</div>`;
}
function renderBook(){
 const body=sh.querySelector('.shb'),top=body?body.scrollTop:0,strip=sh.querySelector('.strip'),sl0=strip?strip.scrollLeft:null;
 const ed=!!bk.editId,k=kid(bk.kidId);
 const modeSeg=ed?'':`<div class="seg" style="margin-top:4px"><button class="${bk.mode==='indiv'?'on':''}" data-a="bmode:indiv">${t('indiv')}</button><button class="${bk.mode==='group'?'on':''}" data-a="bmode:group">${t('groupT')}</button></div>`;
 if(bk.mode==='group'){renderBookGroup(modeSeg);return}
 const te=teacher(bk.teacherId);
 const ts=db.teachers.filter(x=>x.instr.includes(bk.instrument));
 const sl=(te?slots(te.id,bk.date,bk.dur,bk.kidId,bk.editId):[]).filter(x=>!bk.extra.some(e=>e.date===bk.date&&toMin(x)<toMin(e.start)+bk.dur&&toMin(e.start)<toMin(x)+bk.dur));
 if(bk.start&&!sl.includes(bk.start))bk.start=null;
 const days=[...Array(28)].map((_,i)=>addD(pd(todayK()),i));
 const n=ed?1:terms().reduce((a,x)=>a+datesFrom(x.date).length,0);
 sh.innerHTML=head(ed?t('reschedule'):t('book'))+`<div class="shb">${modeSeg}
 ${ed?`<div class="box">${esc(k.name)} · ${t('i_'+bk.instrument)} · ${bk.dur} ${t('min')}</div>`:`
 <fieldset><legend>${t('who')}</legend>${kidPicker()}</fieldset>
 <fieldset><legend>${t('instrument')}</legend><div class="chips">${INSTR.map(i=>chip('ins',i,t('i_'+i),i===bk.instrument)).join('')}</div></fieldset>`}
 <fieldset><legend>${t('teacher')}</legend><div class="chips">${ts.map(x=>chip('tch',x.id,esc(x.name),x.id===bk.teacherId,x.color)).join('')}</div></fieldset>
 ${ed?'':`<fieldset><legend>${t('length')}</legend><div class="chips">${[30,45,60].map(d=>chip('dur',d,`${d} ${t('min')} · ${zl(price(d))}`,d===bk.dur)).join('')}</div></fieldset>`}
 <fieldset><legend>${t('day')}</legend><div class="strip">${days.map(d=>{const kk=ymd(d);return `<button type="button" class="dy${kk===bk.date?' on':''}" data-a="bday:${kk}"${works(te,kk)?'':' disabled'}><small>${fmt(d,{weekday:'short'})}</small><b>${d.getDate()}</b><small>${fmt(d,{month:'short'})}</small></button>`}).join('')}</div></fieldset>
 <fieldset><legend>${t('time')} · ${esc(fLong(pd(bk.date)))}</legend>${sl.length?`<div class="chips tms">${sl.map(s=>chip('bt',s,s,s===bk.start)).join('')}</div>`:`<p class="note">${t('noSlots')}</p>`}</fieldset>
 ${ed?'':`<div class="terms">${bk.extra.map((x,i)=>`<span class="term">${esc(cap(fmt(pd(x.date),{weekday:'short'})))} ${fmt(pd(x.date),{day:'numeric',month:'short'})} · ${x.start}<button type="button" data-a="brm:${i}" aria-label="${t('delete')}">${ic('x',14)}</button></span>`).join('')}${bk.start?`<button type="button" class="btn ghost" data-a="badd">${ic('plus')} ${t('addDay')}</button>`:''}</div>${bk.extra.length?`<p class="note">${t('termsHint')}</p>`:''}`}
 ${ed?'':`<fieldset><legend>${t('repeat')}</legend><div class="chips">${['once','month','4','8'].map(r=>chip('rep',r,t('rep_'+r),r===bk.repeat)).join('')}</div></fieldset>`}
 </div><footer class="shf"><div>${ed?'':`<small>${t('total')} · ${lessonsN(n)}</small><b>${zl(price(bk.dur)*n)}</b>`}</div><button class="btn pri" data-a="bsave"${(ed?bk.start:terms().length)?'':' disabled'}>${ed?t('saveNew'):t('confirmBook')}</button></footer>`;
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
 <fieldset><legend>${t('groupsT')}</legend>${gs.length?`<div class="gpick">${gs.map(x=>{const s=groupState(x,bk.kidId,bk.gm),free=x.cap-s.n;return `<button type="button" class="gc${x.id===bk.gid?' on':''}" data-a="bgid:${x.id}"${s.full&&!s.inG?' disabled':''}><b>${esc(x.name)}</b><span class="price">${priceTxt(x)}</span><small>${t('i_'+x.instrument)} · ${esc(teacher(x.teacherId).name)}</small><small>${schedTxt(x)} · ${s.inG?t('inGroup'):s.full?t('full'):`${t('free')}: ${free} ${plw(free,'sw')}`}</small></button>`}).join('')}</div>`:`<p class="note">${t('noGroups')}</p>`}</fieldset>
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
function saveBook(){
 if(LIVE){
  if(bk.editId){const d=bk.date;return liveDo(()=>Live.move(bk.editId,bk.date,bk.start,bk.teacherId),t('moved'),()=>{track('lesson_moved');jumpTo(d);closeSheet()})}
  const b=bk,plan=terms().map(x=>({start:x.start,dates:datesFrom(x.date).map(ymd)}));if(!plan.length)return;
  return liveDo(async()=>{let made=0,skipped=0;for(const p of plan){const r=await Live.book(b.kidId,b.teacherId,b.instrument,b.dur,p.start,p.dates);made+=r.made;skipped+=r.skipped}return {made,skipped}},
   r=>`${t('booked')}: ${lessonsN(r.made)}${r.skipped?' · '+t('skipped')+': '+r.skipped:''}`,
   r=>{track('booking_created',{n:r.made,skipped:r.skipped,days:plan.length,repeat:b.repeat,by:me.role});jumpTo(plan[0].dates[0]);closeSheet();if(!isStudio())S.view='cal';S.pick=null});
 }
 if(bk.editId){
  const l=lesson(bk.editId);Object.assign(l,{date:bk.date,start:bk.start,teacherId:bk.teacherId,status:'booked'});
  save();jumpTo(l.date);closeSheet();toast(t('moved'));render();return;
 }
 let made=0,skip=0,firstK=null;const tl=terms();
 for(const x of tl)for(const d of datesFrom(x.date)){
  const k=ymd(d);
  if(slots(bk.teacherId,k,bk.dur,bk.kidId).includes(x.start)){db.lessons.push({id:uid(),kidId:bk.kidId,teacherId:bk.teacherId,instrument:bk.instrument,date:k,start:x.start,dur:bk.dur,price:price(bk.dur),status:'booked',paid:false});made++;firstK??=k}else skip++;
 }
 track('booking_created',{n:made,skipped:skip,days:tl.length,repeat:bk.repeat,by:me.role});
 save();if(firstK)jumpTo(firstK);
 closeSheet();if(!isStudio())S.view='cal';S.pick=null;toast(`${t('booked')}: ${lessonsN(made)}${skip?' · '+t('skipped')+': '+skip:''}`);render();
}

/* individual lesson detail (parents and studio) */
function openLesson(id,mode){
 const l=lesson(id),k=kid(l.kidId),te=teacher(l.teacherId),st=isStudio();
 const h=(dtOf(l)-new Date())/36e5,fut=h>0,free=h>=db.settings.cancelH;
 let foot='',note='';
 if(mode==='cancel'){
  note=`<div class="box${free||st?'':' hot'}"><p>${st?t('cancelTeacher'):free?t('cancelFree'):t('cancelLate')}</p>${l.paid&&(free||st)?`<p>${t('creditNote')}</p>`:''}</div>`;
  foot=`<div class="row"><button class="btn ghost" data-a="les:${id}">${t('keep')}</button><button class="btn hot" data-a="docancel:${id}">${t('confirmCancel')}</button></div>`;
 }else{
  const b=[];
  if(live(l)&&!l.paid&&(!st||canMoney()))b.push(st?`<button class="btn pri" data-a="cash:${id}">${t('markCash')}</button>`:`<button class="btn pri" data-a="payone:les:${id}">${t('pay')} ${zl(l.price)}</button>`);
  if(fut&&(l.status==='booked'||(st&&l.status==='cancelled'))&&(st||free))b.push(`<button class="btn ghost" data-a="resch:${id}">${t('reschedule')}</button>`);
  if(fut&&l.status==='booked')b.push(`<button class="btn ghost red" data-a="cancel:${id}">${st?t('studioCancel'):t('cancel')}</button>`);
  if(fut&&!free&&!st&&l.status==='booked')note=`<div class="box">${t('lateNote')}</div>`;
  foot=b.length?`<div class="row">${b.join('')}</div>`:`<div class="row"><button class="btn ghost" data-a="close">${t('close')}</button></div>`;
 }
 const p=parentOf(k);
 openSheet(head(esc(k.name)+' · '+t('i_'+l.instrument))+`<div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(l.date)))}, ${l.start}–${fromMin(toMin(l.start)+l.dur)}</dd>
 <dt>${t('teacher')}</dt><dd>${esc(te.name)}</dd>
 ${st?`<dt>${t('family')}</dt><dd><button class="lnk" data-a="fam:${p.id}">${esc(p.name)}</button><br>${esc(p.phone||'')} · ${esc(p.email||'')}</dd>`:''}
 ${st&&!canMoney()?`<dt>${t('length')}</dt><dd>${l.dur} ${t('min')} ${badge(l)}</dd>`:`<dt>${t('price')}</dt><dd>${zl(l.price)} · ${l.dur} ${t('min')} &nbsp;${badge(l)}</dd>`}
 <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${note}</div><footer class="shf">${foot}</footer>`,st);
}
function doCancel(id){
 track('lesson_cancelled',{by:me.role});
 if(LIVE)return liveDo(()=>Live.cancel(id),t('cancelledT'),()=>{closeSheet();S.pick=null});
 const l=lesson(id),h=(dtOf(l)-new Date())/36e5;
 if(isStudio()||h>=db.settings.cancelH){l.status='cancelled';if(l.paid){const p=parentOf(kid(l.kidId));p.credit=(p.credit||0)+l.price;l.paid=false}}
 else l.status='late';
 save();closeSheet();S.pick=null;toast(t('cancelledT'));render();
}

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
 <dt>${t('place')}</dt><dd>ul. Friedleina 3/1a, Kraków</dd></dl>${fut&&live(s)?`<div class="box">${t('absentNote')}</div>`:''}</div>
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
 <div class="two"><section class="panel"><h2>${t('dueTitle')}</h2><div class="big${tot?' warn':''}">${zl(tot)}</div>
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
function vTeach(){
 const gs=db.groups.filter(g=>g.active),mk=curM();
 return `<div class="pt"><h1>${t('nav_teach')}</h1></div>
 <h3 class="sec" style="margin-top:0">${t('groupT')}</h3><p class="note" style="margin-top:-6px">${t('grpHint')}</p>
 <div class="tgrid">${gs.map(g=>{const n=memberCount(g.id,mk),te=teacher(g.teacherId);return `<section class="panel tc"><div class="hd"><span class="ini" style="--c:${te.color}">${ic('grp',24)}</span><div><h2>${esc(g.name)}</h2><small class="note">${t('i_'+g.instrument)} · ${esc(te.name)}</small></div></div>
 <div class="price">${priceTxt(g)}</div><p class="hrs">${schedTxt(g)}</p><div class="seats" aria-label="${n}/${g.cap}"><i style="width:${Math.min(100,n/g.cap*100)}%"></i></div><p class="hrs">${n>=g.cap?t('full'):`${t('free')}: ${g.cap-n} ${plw(g.cap-n,'sw')}`}</p>
 <button class="btn pri" data-a="bookg:${g.id}">${ic('plus')} ${t('join')}</button></section>`}).join('')||`<p class="note">${t('noGroups')}</p>`}</div>
 <h3 class="sec">${t('teachers')}</h3>
 <div class="tgrid">${db.teachers.map(x=>`<section class="panel tc"><div class="hd"><span class="ini" style="--c:${x.color}">${esc(ini(x.name))}</span><h2>${esc(x.name)}</h2></div>
 <div class="tags">${x.instr.map(i=>`<span class="tag">${t('i_'+i)}</span>`).join('')}</div><p style="margin:0">${esc(bioOf(x))}</p>
 <p class="hrs">${hoursTxt(x)}</p><button class="btn ghost" data-a="bookt:${x.id}">${ic('plus')} ${t('bookWith')}</button></section>`).join('')}</div><p class="note">${t('teachHint')}</p>`;
}

/* profile (parent) */
function vProf(){
 const ks=myKids(),mk=curM();
 return `<div class="pt"><h1>${t('nav_prof')}</h1><button class="btn ghost" data-a="logout">${ic('out')} ${t('logout')}</button></div><div class="two">
 <section class="panel"><h2>${t('myData')}</h2><form id="fme" class="form"><label>${t('name')}<input id="p-name" name="name" type="text" value="${esc(me.name)}"></label><label>${t('phone')}<input id="p-phone" name="phone" type="tel" value="${esc(me.phone||'')}"></label><label>${t('email')}<input id="p-email" type="email" value="${esc(me.email)}" readonly></label>
 <label>${t('lang')}<select id="p-lang" name="lang">${langOpts()}</select></label><button class="btn pri" type="submit">${t('save')}</button></form></section>
 <div style="display:grid;gap:20px"><section class="panel"><h2>${t('kids')}</h2><p class="note">${t('kidsHint')}</p>
 ${ks.map(k=>{const es=db.enr.filter(e=>e.kidId===k.id&&(!e.to||e.to>=mk));return `<div class="krow"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><div><b>${esc(k.name)}</b><small>${t('i_'+k.instrument)}${k.year?' · '+esc(k.year):''}</small>${es.map(e=>{const g=group(e.groupId);return g?`<small>${t('group')}: ${esc(g.name)} (${fromTxt(e)}) ${e.to?'':`<button class="lnk" data-a="leave:${e.id}">${t('leave')}</button>`}</small>`:''}).join('')}</div><button class="btn ghost" data-a="kidedit:${k.id}">${t('edit')}</button></div>`}).join('')}
 <button class="btn ghost wide" data-a="kidedit:new" style="margin-top:12px">${ic('plus')} ${t('addKid')}</button></section>
 <section class="panel"><h2>GRAB A GIT</h2><p style="margin:0 0 10px">ul. Friedleina 3/1a, 30-009 Kraków<br>grabagitstudio@gmail.com · +48 667 932 476</p><h3 style="font-size:15px;margin:14px 0 8px">${t('rules')}</h3><ul class="rules"><li>${t('r1')}</li><li>${t('r2')}</li><li>${t('r3')}</li><li>${t('r4')}</li></ul></section></div></div>`;
}
function openKid(id){
 const k=id==='new'?{id:'new',name:'',year:'',instrument:'piano',color:myKids().length%KC.length}:kid(id);
 openSheet(head(id==='new'?t('addKid'):esc(k.name))+`<form id="fkid" class="form" data-id="${esc(k.id)}"><div class="shb form">
 <label>${t('kidName')}<input id="k-name" name="name" type="text" value="${esc(k.name)}" required></label>
 <label>${t('year')}<input id="k-year" name="year" type="number" min="1940" max="2025" value="${esc(k.year)}"></label>
 <label>${t('mainInstr')}<select id="k-ins" name="instrument">${INSTR.map(i=>`<option value="${i}"${i===k.instrument?' selected':''}>${t('i_'+i)}</option>`).join('')}</select></label>
 <fieldset><legend>${t('color')}</legend><div class="sw">${KC.map((c,i)=>`<input type="radio" name="color" value="${i}" style="--c:${c}" aria-label="${t('color')} ${i+1}"${i===k.color?' checked':''}>`).join('')}</div></fieldset>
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
}

/* ================= BACK OFFICE (#admin) ================= */
function renderAdminLogin(){
 root.innerHTML=`<div class="alog"><div class="af">${langBtns()}${lockup(t('adm'),52)}<h1 style="font-size:22px">${t('admT')}</h1>
 <form id="fadm" class="form" novalidate><label>${t('email')}<input id="ad-email" name="email" type="email" autocomplete="username"></label><label>${t('pass')}<input id="ad-pass" name="pass" type="password" autocomplete="current-password"></label>
 <p class="err">${esc(S.err)}</p><button class="btn pri wide" type="submit">${t('doLogin')}</button></form>
 ${LIVE?`<button class="lnk" data-a="forgot">${t('forgot')}</button>`:`<button class="btn ghost wide" data-a="demo:studio@grabagit.pl">${t('admDemo')}</button><button class="btn ghost wide" data-a="demo:obsluga@grabagit.pl">${t('admDemoStaff')}</button>`}
 <p class="note" style="margin:0">${t('admNote')}</p></div></div>`;
}
function renderAdmin(){
 const nav=canMoney()?['a_dash','a_week','a_groups','a_fam','a_news','a_pays','a_stats','a_teach','a_set']:['a_dash','a_week','a_groups','a_fam','a_news','a_teach'];
 const V={a_dash:aDash,a_week:aWeek,a_groups:aGroups,a_fam:aFam,a_news:aNews,a_pays:aPays,a_stats:aStats,a_teach:aTeach,a_set:aSet};
 if(!nav.includes(S.aview))S.aview='a_dash';
 root.innerHTML=`<div class="adm"><aside class="aside">${lockup(t('adm'))}
 ${nav.map(v=>`<button class="nv${S.aview===v?' on':''}" data-a="anav:${v}">${ic(v)} ${t(v)}</button>`).join('')}
 <div class="who"><b>${esc(me.name)}</b><span>${esc(me.email)}</span><span class="tag">${t('role_'+me.role)}</span><button class="lnk" data-a="logout">${t('logout')}</button></div></aside>
 <div class="acont">${V[S.aview]()}</div></div>`;
}
const abar=(title,extra='')=>`<div class="abar"><h1>${title}</h1>${extra}<button class="btn hot" data-a="book">${ic('plus')} ${t('book')}</button></div>`;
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
 const absList=Object.keys(db.abs).map(k=>{const i=k.lastIndexOf(':');const s=sessionById(k.slice(0,i));return s&&s.date>=tk&&s.date<=ymd(addD(new Date(),7))?{s,kidId:k.slice(i+1)}:null}).filter(Boolean).sort((a,b)=>cmp(a.s,b.s));
 const li=(main,sub,btn='')=>`<li><span>${main}<small>${sub}</small></span>${btn}</li>`;
 const box=(title,items)=>`<section class="panel"><h2>${title}</h2>${items.length?`<ul class="al">${items.join('')}</ul>`:`<p class="note">${t('none')}</p>`}</section>`;
 const M=canMoney();
 return abar(fLong(new Date()))+`<div class="kpis">${kpi(t('k_today'),today.length)}${kpi(t('k_week'),week)}${M?kpi(t('k_rev'),zl(rev))+kpi(t('k_due'),zl(dueAll),dueAll?'warn':'')+kpi(t('k_over'),over.length,over.length?'warn':''):kpi(t('a_news'),db.news.filter(n=>n.published).length)}</div>
 <div class="tcols">${db.teachers.map(x=>{const ls=today.filter(l=>l.teacherId===x.id);return `<section class="panel tcol" style="--c:${x.color}"><h3><i></i>${esc(x.name)}</h3>${ls.length?`<div class="list">${ls.map(itemHTML).join('')}</div>`:`<p class="note">${x.hours[new Date().getDay()]?t('noToday'):'—'}</p>`}</section>`}).join('')}</div>
 <div class="att">
 ${M?box(t('at_over'),debt.map(x=>li(`<button class="lnk" data-a="fam:${x.u.id}">${esc(x.u.name)}</button>`,`${zl(sumP(x.d))} · ${pN(x.d.length)}${overdue(x.u.id)?' · '+t('overdue'):''}`,`<button class="btn ghost" data-a="cashall:${x.u.id}">${t('cashAll')}</button>`))):''}
 ${box(t('at_abs'),absList.map(a=>li(`${esc(kid(a.kidId).name)} · ${esc(group(a.s.groupId).name)}`,`${fShort(a.s.date)}, ${a.s.start}`)))}
 ${box(t('at_late'),late.map(l=>li(`${esc(kid(l.kidId).name)} · ${t('i_'+l.instrument)}`,`${fShort(l.date)}, ${l.start} · ${esc(parentOf(kid(l.kidId)).name)}`,`<button class="btn ghost" data-a="les:${l.id}">${l.paid?t('st_paid'):t('st_unpaid')}</button>`)))}
 ${box(t('at_new'),fresh.map(u=>li(`<button class="lnk" data-a="fam:${u.id}">${esc(u.name)}</button>`,`${t('since')} ${fShort(u.created)} · ${db.kids.filter(k=>k.parentId===u.id).map(k=>esc(k.name)).join(', ')||'—'}`)))}
 ${M?box(t('at_inv'),invs.map(p=>li(esc(user(p.parentId).name),`${fShort(p.date)} · ${zl(p.total)}`,`<button class="btn ghost" data-a="invdone:${p.id}">${t('invIssued')}</button>`))):''}
 </div>`;
}

function aWeek(){
 const H0=8,H1=22,PX=48,ws=S.week,tk=todayK();
 const days=[...Array(7)].map((_,i)=>addD(ws,i));
 const ls=adminItems(ymd(days[0]),ymd(days[6])).filter(l=>S.tf==='all'||l.teacherId===S.tf);
 const tf=S.tf==='all'?null:teacher(S.tf);
 const title=`${fmt(days[0],{day:'numeric',month:'short'})} – ${fmt(days[6],{day:'numeric',month:'short',year:'numeric'})}`;
 const heads=days.map(d=>`<div class="wh${ymd(d)===tk?' now':''}">${fmt(d,{weekday:'short'})}<b>${d.getDate()}</b></div>`).join('');
 const times=[...Array(H1-H0)].map((_,i)=>`<span style="top:${i*PX}px">${i?pad(H0+i)+':00':''}</span>`).join('');
 const cols=days.map(d=>{
  const k=ymd(d),arr=ls.filter(l=>l.date===k).sort(cmp),lanes=[],lane=new Map();
  arr.forEach(l=>{const s=toMin(l.start);let i=lanes.findIndex(e=>e<=s);if(i<0){i=lanes.length;lanes.push(0)}lanes[i]=s+l.dur;lane.set(l,i)});
  const n=Math.max(1,lanes.length);
  let off='';if(tf){const h=tf.hours[d.getDay()];off=!h?`<div class="off" style="top:0;height:100%"></div>`:`<div class="off" style="top:0;height:${Math.max(0,h[0]-H0)*PX}px"></div><div class="off" style="top:${(h[1]-H0)*PX}px;bottom:0"></div>`}
  const blks=arr.map(l=>{
   const s=toMin(l.start)-H0*60,pos=`--c:${teacher(l.teacherId).color};top:${s/60*PX+1}px;height:${l.dur/60*PX-2}px;left:calc(${lane.get(l)}*100%/${n} + 2px);width:calc(100%/${n} - 4px)`;
   if(isGrp(l)){const g=group(l.groupId);return `<button class="blk grp ${l.status}" data-a="gs:${l.id}" style="${pos}"><b>${l.start} ${esc(g.name)}</b>${members(g.id,l.orig.slice(0,7)).length}/${g.cap}</button>`}
   return `<button class="blk ${l.status}${canMoney()&&!l.paid&&live(l)?' unpaid':''}" data-a="les:${l.id}" style="${pos}"><b>${l.start} ${esc(kid(l.kidId).name)}</b>${t('i_'+l.instrument)}</button>`;
  }).join('');
  return `<div class="col${k===tk?' now':''}" data-a="slot:${k}" style="height:${(H1-H0)*PX}px">${off}${blks}</div>`;
 }).join('');
 return abar(title,`<button class="btn ghost" data-a="wtoday">${t('today')}</button><button class="ib" data-a="wprev" aria-label="‹">${ic('left')}</button><button class="ib" data-a="wnext" aria-label="›">${ic('right')}</button>`)
 +`<div class="ch-row">${chip('tf','all',t('all'),S.tf==='all')}${db.teachers.map(x=>chip('tf',x.id,esc(x.name),S.tf===x.id,x.color)).join('')}</div>
 <div class="wkw"><div class="wk"><div class="wh"></div>${heads}<div class="tl" style="height:${(H1-H0)*PX}px">${times}</div>${cols}</div></div><p class="note">${t('clickSlot')}</p>`;
}

/* group session: studio view */
function openGroupAdmin(sid){
 const s=sessionById(sid);if(!s)return;
 const g=group(s.groupId),mk=s.orig.slice(0,7),ms=members(g.id,mk),fut=dtOf(s)>new Date();
 const mv=S.mv===sid;
 const memb=ms.map(e=>{const k=kid(e.kidId),ab=!!db.abs[sid+':'+e.kidId],p=g.billing==='month'?isPaid(subKey(e.id,mk)):isPaid(sesKey(sid,e.kidId));return `<div class="mem"><span><b>${esc(k.name)}</b><small>${esc(parentOf(k).name)} · ${esc(parentOf(k).phone||'')}</small></span><span>${ab?`<span class="bd mute">${t('st_absent')}</span> `:''}${canMoney()?`<span class="bd ${p?'ok':'warn'}">${p?t('st_paid'):t('st_unpaid')}</span>`:''}</span></div>`}).join('');
 const foot=mv?`<form id="fmove" class="row" data-sid="${sid}" style="align-items:end"><label style="flex:1">${t('newDate')}<input name="date" type="date" value="${s.date}" required></label><label style="flex:1">${t('newTime')}<input name="start" type="time" value="${s.start}" step="900" required></label><button class="btn pri" type="submit">${t('save')}</button></form>`
  :live(s)?`<div class="row">${fut?`<button class="btn ghost" data-a="gmove:${sid}">${t('moveS')}</button>`:''}<button class="btn ghost red" data-a="gcancel:${sid}">${t('cancelS')}</button></div>`
  :`<div class="row"><button class="btn pri" data-a="grestore:${sid}">${t('restoreS')}</button></div>`;
 openSheet(head(esc(g.name))+`<div class="shb"><dl class="kv">
 <dt>${t('when')}</dt><dd>${esc(fLong(pd(s.date)))}, ${s.start}–${fromMin(toMin(s.start)+s.dur)}${s.moved?`<br><small class="note">${t('movedFrom')} ${fShort(s.orig)}</small>`:''} ${badge(s)}</dd>
 <dt>${t('teacher')}</dt><dd>${esc(teacher(g.teacherId).name)}</dd>
 <dt>${t('price')}</dt><dd>${priceTxt(g)}</dd></dl>
 <h3 style="font-size:15px;margin:16px 0 6px">${t('members')} · ${ms.length}/${g.cap}</h3>${memb||`<p class="note">${t('noMembers')}</p>`}
 ${live(s)?`<p class="note">${t('grpCancelNote')}</p>`:''}</div><footer class="shf">${foot}</footer>`,true);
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
  <div class="price">${priceTxt(g)}</div><p class="hrs">${t('i_'+g.instrument)} · ${esc(te.name)} · ${schedTxt(g)}${g.active?'':' · —'}</p>
  <div class="seats"><i style="width:${Math.min(100,n/g.cap*100)}%"></i></div><p class="hrs">${t('members')}: ${n}/${g.cap}</p>
  <div>${ms.map(e=>{const k=kid(e.kidId);return `<div class="mem"><span><b>${esc(k.name)}</b><small>${esc(parentOf(k).name)} · ${fromTxt(e)}</small></span>${e.to?'':`<button class="lnk" data-a="gleave:${e.id}">${t('leave')}</button>`}</div>`}).join('')||`<p class="note">${t('noMembers')}</p>`}</div>
  ${cand.length&&n<g.cap?`<form class="addm" data-gadd="${g.id}"><select name="kid" aria-label="${t('who')}">${cand.map(k=>`<option value="${k.id}">${esc(k.name)} (${esc(parentOf(k).name)})</option>`).join('')}</select><button class="btn ghost" type="submit">${t('addMember')}</button></form>`:''}
 </section>`}).join('')}</div>`;
}
function openGroupForm(id){
 const g=id==='new'?{id:'new',name:'',instrument:'guitar',teacherId:db.teachers[0].id,dur:45,cap:6,billing:'month',price:280,days:[{dow:2,start:'17:00'},{dow:4,start:'17:00'}],active:true}:group(id);
 openSheet(head(id==='new'?t('newGroup'):esc(g.name))+`<form id="fgrp" data-id="${esc(g.id)}"><div class="shb form">
 <label>${t('gName')}<input name="name" type="text" value="${esc(g.name)}" required></label>
 <label>${t('instrument')}<select name="instrument">${INSTR.map(i=>`<option value="${i}"${i===g.instrument?' selected':''}>${t('i_'+i)}</option>`).join('')}</select></label>
 <label>${t('teacher')}<select name="teacherId">${db.teachers.map(x=>`<option value="${x.id}"${x.id===g.teacherId?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 <label>${t('length')}<select name="dur">${[30,45,60,90].map(d=>`<option value="${d}"${d===g.dur?' selected':''}>${d} ${t('min')}</option>`).join('')}</select></label>
 <label>${t('capN')}<input name="cap" type="number" min="1" max="30" value="${g.cap}"></label>
 <label>${t('billing')}<select name="billing"><option value="month"${g.billing==='month'?' selected':''}>${t('billMonth')}</option><option value="lesson"${g.billing==='lesson'?' selected':''}>${t('billLesson')}</option></select></label>
 <label>${t('gPrice')}<input name="price" type="number" min="0" value="${g.price}"></label>
 <fieldset><legend>${t('schedule')}</legend>${DAYS.map(d=>{const s=g.days.find(x=>x.dow===d);return `<div class="hrow"><label><input type="checkbox" name="on${d}"${s?' checked':''}>${wdS(d)}</label><span class="tt"><input type="time" name="s${d}" value="${s?s.start:'17:00'}" step="900" aria-label="${wdS(d)}"></span></div>`}).join('')}</fieldset>
 <label class="ckl"><span style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="active"${g.active?' checked':''}>${t('active')}</span></label>
 </div><footer class="shf"><button class="btn pri wide" type="submit">${t('save')}</button></footer></form>`);
}

function famRows(){
 const q=S.q.trim().toLowerCase(),mk=curM();
 return parents().map(u=>{const ks=db.kids.filter(k=>k.parentId===u.id),set=new Set(ks.map(k=>k.id));return {u,ks,month:db.lessons.filter(l=>set.has(l.kidId)&&l.date.slice(0,7)===mk&&live(l)).length,groups:db.enr.filter(e=>set.has(e.kidId)&&inM(e,mk)).length,due:dueOf(u.id)}})
 .filter(f=>!q||(f.u.name+' '+f.u.email+' '+f.u.phone+' '+f.ks.map(k=>k.name).join(' ')).toLowerCase().includes(q)).sort((a,b)=>a.u.name.localeCompare(b.u.name));
}
function famTable(){
 const fs=famRows();
 return `<table class="stack"><thead><tr><th>${t('family')}</th><th>${t('f_kids')}</th><th class="num">${t('f_month')}</th><th class="num">${t('groupsT')}</th>${canMoney()?`<th class="num">${t('f_due')}</th>`:''}<th>${t('since')}</th></tr></thead><tbody>
 ${fs.map(f=>`<tr class="trc" data-a="fam:${f.u.id}"><td data-l="${t('family')}"><b>${esc(f.u.name)}</b><br><small class="note">${esc(f.u.phone||'')} · ${esc(f.u.email)}</small></td><td data-l="${t('f_kids')}">${f.ks.filter(k=>!k.archived).map(k=>esc(k.name)+' ('+t('i_'+k.instrument)+')').join(', ')||'—'}</td><td class="num" data-l="${t('f_month')}">${f.month}</td><td class="num" data-l="${t('groupsT')}">${f.groups}</td>${canMoney()?`<td class="num" data-l="${t('f_due')}">${f.due.length?`<span class="bd warn">${zl(sumP(f.due))}</span>`:'0 zł'}</td>`:''}<td data-l="${t('since')}">${esc(fShort(f.u.created))}</td></tr>`).join('')||`<tr><td colspan="6" class="note">${t('none')}</td></tr>`}
 </tbody></table>`;
}
function aFam(){return abar(t('a_fam'),`<input class="search" id="q" type="search" placeholder="${t('search')}" value="${esc(S.q)}" data-q>`)+`<section class="panel"><div class="scroll" id="famt">${famTable()}</div></section>`}
function openFam(pid){
 const u=user(pid),ks=db.kids.filter(k=>k.parentId===pid),set=new Set(ks.map(k=>k.id)),now=new Date(),mk=curM();
 const up=db.lessons.filter(l=>set.has(l.kidId)&&live(l)&&dtOf(l)>now).sort(cmp).slice(0,6);
 const due=dueOf(pid),pays=db.payments.filter(p=>p.parentId===pid).sort((a,b)=>b.date.localeCompare(a.date));
 const sec=s=>`<h3 style="font-size:15px;margin:18px 0 8px">${s}</h3>`;
 openSheet(head(esc(u.name))+`<div class="shb">
 <dl class="kv"><dt>${t('contact')}</dt><dd>${esc(u.phone||'—')}<br>${esc(u.email)}</dd><dt>${t('since')}</dt><dd>${esc(fShort(u.created))}</dd>${canMoney()&&u.credit?`<dt>${t('credit')}</dt><dd>${zl(u.credit)}</dd>`:''}</dl>
 ${sec(t('f_kids'))}${ks.map(k=>`<div class="krow"><span class="ini" style="--c:${kc(k)}">${esc(ini(k.name))}</span><div><b>${esc(k.name)}</b><small>${t('i_'+k.instrument)}${k.year?' · '+esc(k.year):''}</small>${db.enr.filter(e=>e.kidId===k.id&&inM(e,mk)).map(e=>`<small>${t('group')}: ${esc(group(e.groupId)?.name)}</small>`).join('')}</div></div>`).join('')||`<p class="note">${t('none')}</p>`}
 ${canMoney()?sec(t('unpaidL')+' · '+zl(sumP(due))):''}${canMoney()?'':'<!--'}${due.length?`<ul class="rows">${due.map(c=>`<li><span>${esc(c.title)}<small>${esc(c.sub)}</small></span><b>${zl(c.price)}</b></li>`).join('')}</ul>`:`<p class="note">${t('allPaid')}</p>`}
${canMoney()?'':'-->'} ${sec(t('upcoming'))}${up.length?`<div class="list">${up.map(itemHTML).join('')}</div>`:`<p class="note">${t('none')}</p>`}
 ${canMoney()?sec(t('history')):''}${!canMoney()?'':pays.length?`<ul class="al">${pays.map(p=>`<li><span>${fShort(p.date)}<small>${pN(p.items.length)}${p.rent?' + '+t('plusRent'):''} · ${t('m_'+p.method)}</small></span><b>${zl(p.total)}</b></li>`).join('')}</ul>`:`<p class="note">${t('noHistory')}</p>`}
 </div><footer class="shf"><div class="row">${canMoney()&&due.length?`<button class="btn pri" data-a="cashall:${pid}">${t('cashAll')} · ${zl(sumP(due))}</button>`:''}<button class="btn ghost" data-a="bookfam:${pid}">${ic('plus')} ${t('bookFor')}</button></div></footer>`,true);
}

function aPays(){
 const mk=addM(curM(),S.payM);
 const ps=db.payments.filter(p=>p.date.slice(0,7)===mk).sort((a,b)=>b.date.localeCompare(a.date));
 const tot=ps.reduce((s,p)=>s+p.total,0),card=ps.filter(p=>p.method!=='cash').reduce((s,p)=>s+p.total,0);
 const debt=parents().map(u=>({u,d:dueOf(u.id)})).filter(x=>x.d.length);
 const inv=p=>p.invoice==='done'?t('invIssued'):p.invoice?`<button class="lnk" data-a="invdone:${p.id}">${t('invReq')} → ${t('invIssued')}</button>`:'—';
 return abar(cap(mName(mk))+' '+mk.slice(0,4),`<button class="ib" data-a="pmv:-1" aria-label="‹">${ic('left')}</button><button class="ib" data-a="pmv:1" aria-label="›">${ic('right')}</button><button class="btn ghost" data-a="csv">${t('copyCsv')}</button>`)
 +`<div class="kpis">${kpi(t('p_total'),zl(tot))}${kpi(t('p_card'),zl(card))}${kpi(t('p_cash'),zl(tot-card))}${kpi(t('p_out'),zl(debt.reduce((s,x)=>s+sumP(x.d),0)),debt.length?'warn':'')}</div>
 <div class="two" style="grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)"><section class="panel"><h2>${t('history')}</h2>${ps.length?`<div class="scroll"><table class="stack"><thead><tr><th>${t('h_date')}</th><th>${t('family')}</th><th>${t('h_desc')}</th><th>${t('h_method')}</th><th class="num">${t('h_sum')}</th><th>${t('h_inv')}</th></tr></thead><tbody>
 ${ps.map(p=>`<tr><td data-l="${t('h_date')}">${esc(fShort(p.date))}</td><td data-l="${t('family')}"><button class="lnk" data-a="fam:${p.parentId}">${esc(user(p.parentId)?.name)}</button></td><td data-l="${t('h_desc')}">${pN(p.items.length)}${p.rent?' + '+t('plusRent'):''}</td><td data-l="${t('h_method')}">${t('m_'+p.method)}</td><td class="num" data-l="${t('h_sum')}">${zl(p.total)}</td><td data-l="${t('h_inv')}">${inv(p)}</td></tr>`).join('')}</tbody></table></div>`:`<p class="note">${t('noPays')}</p>`}</section>
 <section class="panel"><h2>${t('debtors')}</h2>${debt.length?`<ul class="al">${debt.map(x=>`<li><span><button class="lnk" data-a="fam:${x.u.id}">${esc(x.u.name)}</button><small>${pN(x.d.length)}${overdue(x.u.id)?' · '+t('overdue'):''}</small></span><b>${zl(sumP(x.d))}</b></li>`).join('')}</ul>`:`<p class="note">${t('none')}</p>`}</section></div>`;
}
function csv(){
 const mk=addM(curM(),S.payM);
 const rows=[[t('h_date'),t('family'),t('h_desc'),t('h_method'),t('h_sum')]].concat(db.payments.filter(p=>p.date.slice(0,7)===mk).map(p=>[p.date,user(p.parentId)?.name||'',pN(p.items.length)+(p.rent?' + '+t('plusRent'):''),t('m_'+p.method),p.total]));
 return rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(';')).join('\n');
}

function aTeach(){
 const hs=[...Array(16)].map((_,i)=>i+7);
 const sel=(nm,v,lb)=>`<select name="${nm}" aria-label="${lb}">${hs.map(h=>`<option value="${h}"${h===v?' selected':''}>${pad(h)}:00</option>`).join('')}</select>`;
 return abar(t('a_teach'),`<button class="btn ghost" data-a="addteach">${ic('plus')} ${t('addTeacher')}</button>`)+`<div class="ted">${db.teachers.map(x=>`<section class="panel"><form id="ft-${x.id}" class="form" data-tid="${x.id}">
 <div style="display:flex;gap:12px;align-items:end"><span class="ini" style="--c:${x.color}">${esc(ini(x.name))}</span><label style="flex:1">${t('tName')}<input name="name" type="text" value="${esc(x.name)}"></label></div>
 <fieldset><legend>${t('instrs')}</legend><div class="ckl">${INSTR.map(i=>`<label><input type="checkbox" name="in_${i}"${x.instr.includes(i)?' checked':''}>${t('i_'+i)}</label>`).join('')}</div></fieldset>
 <fieldset><legend>${t('hours')}</legend>${DAYS.map(d=>{const h=x.hours[d];return `<div class="hrow"><label><input type="checkbox" name="on${d}"${h?' checked':''}>${wdS(d)}</label><span class="tt">${sel('f'+d,h?h[0]:15,wdS(d))} – ${sel('t'+d,h?h[1]:20,wdS(d))}</span></div>`}).join('')}</fieldset>
 <label>${t('bio')}<textarea name="bio">${esc(bioOf(x))}</textarea></label>
 <button class="btn pri" type="submit">${t('save')}</button></form></section>`).join('')}</div>`;
}
function aSet(){
 const s=db.settings;
 return abar(t('a_set'))+`<form id="fset" class="sgrid"><section class="panel form"><h2>${t('s_prices')}</h2>
 ${[30,45,60].map(n=>`<label>${t('s_lesson').replace('{n}',n)}<input name="p${n}" type="number" min="0" value="${s.price[n]}"></label>`).join('')}
 <label>${t('s_rent')}<input name="rent" type="number" min="0" value="${s.rent}"></label><p class="note">${t('s_pricesNote')}</p></section>
 <section class="panel form"><h2>${t('s_rules')}</h2><label>${t('s_cancel')}<input name="cancelH" type="number" min="0" max="168" value="${s.cancelH}"></label><label>${t('s_due')}<input name="dueDay" type="number" min="1" max="28" value="${s.dueDay}"></label>
 <label>${t('lang')}<select name="lang">${langOpts()}</select></label>
 <button class="btn pri" type="submit">${t('save')}</button></section>
 ${LIVE?'':`<section class="panel"><h2>${t('s_demo')}</h2><p class="note">${t('demoNote')}</p>${S.reset?`<div class="box hot"><p>${t('s_resetQ')}</p></div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn ghost" data-a="reset:no">${t('no')}</button><button type="button" class="btn hot" data-a="reset:yes">${t('yes')}</button></div>`:`<button type="button" class="btn ghost red" data-a="reset:ask">${t('s_reset')}</button>`}</section>`}</form>
 <div class="sgrid" style="margin-top:16px"><section class="panel"><h2>${t('team')}</h2>${db.users.filter(u=>isStaffRole(u.role)).map(u=>`<div class="mem"><span><b>${esc(u.name||u.email)}</b><small>${esc(u.email)}</small></span><span class="tag">${t('role_'+u.role)}</span></div>`).join('')}
 <form id="frole" class="form" style="margin-top:14px"><label>${t('email')}<input name="email" type="email" required></label><label>${t('role')}<select name="role"><option value="staff">${t('role_staff')}</option><option value="admin">${t('role_admin')}</option><option value="parent">${t('role_parent')}</option></select></label><button class="btn pri" type="submit">${t('setRole')}</button><p class="note">${t('teamHint')}</p></form></section></div>`;
}

/* ================= news (studio) ================= */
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

/* ================= toast + cash ================= */
let tt;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2800)}
function cashPay(pid,items){
 if(!items.length)return;
 if(LIVE)return liveDo(()=>Live.cash(pid,items.map(c=>c.key)),t('saved'),()=>{});
 const pay={id:uid(),parentId:pid,date:todayK(),items:items.map(c=>c.key),rent:false,total:sumP(items),credit:0,method:'cash',invoice:false};
 markPaid(pay.items,pay.id);db.payments.push(pay);save();toast(t('saved'));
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
 slot:(k,e,el)=>{if(e.target!==el)return;const r=el.getBoundingClientRect(),m=8*60+Math.round((e.clientY-r.top)/48*60/15)*15;openBook({date:k,start:fromMin(Math.min(m,21*60)),teacherId:S.tf!=='all'?S.tf:undefined})},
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
 bmode:m=>{bk.mode=m;renderBook()},
 kid:id=>{bk.kidId=id;bk.instrument=kid(id).instrument;if(bk.mode==='indiv')fixBook();renderBook()},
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
 reset:v=>{if(v==='ask')S.reset=true;else if(v==='no')S.reset=false;else{db=seed();save();S.reset=false;toast(t('saved'))}render()},
 kidedit:id=>openKid(id),
 lang:l=>{lang=l;store.set('gag.lang',l);render()},
 amode:m=>{S.amode=m;S.err='';render()},
 demo:e=>login(db.users.find(u=>u.email===e)),
 forgot:async()=>{const em=($('#a-email')||$('#ad-email'))?.value?.trim();if(!em){S.err=t('errFill');render();return}const {error}=await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+location.pathname});S.err=error?errText(error):'';S.info=error?'':t('resetSent');render()},
 logout:async()=>{if(LIVE){await sb.auth.signOut();me=null;S.amode='login';S.err='';S.info='';render();return}store.set(isAdminRoute()?'gag.admin':'gag.session',null);S.amode='login';S.err='';render()}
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
 const p=el.dataset&&el.dataset.pick;if(!p||!S.pick)return;
 if(p==='rent')S.pick.rent=el.checked;else el.checked?S.pick.keys.add(p):S.pick.keys.delete(p);
 render();
});
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.q!==undefined){S.q=e.target.value;const w=$('#famt');if(w)w.innerHTML=famTable()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden)closeSheet()});
window.addEventListener('hashchange',()=>{closeSheet();S.err='';render()});
document.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,v=Object.fromEntries(new FormData(f));
 const email=(v.email||'').trim().toLowerCase();
 if(f.id==='fnewpass'){(async()=>{const {error}=await sb.auth.updateUser({password:v.pass});if(error){S.err=errText(error);render();return}S.recover=false;S.err='';toast(t('passChanged'));history.replaceState(null,'',location.pathname);await liveBoot()})();return}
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
  if(S.amode==='reg'){
   if(!v.name?.trim()||!email||!v.pass){S.err=t('errFill');render();return}
   if(db.users.some(u=>u.email===email)){S.err=t('errExists');render();return}
   const u={id:uid(),role:'parent',name:v.name.trim(),phone:(v.phone||'').trim(),email,pass:hash(v.pass),credit:0,created:todayK()};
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
 if(LIVE&&f.id==='fme'){lang=v.lang;store.set('gag.lang',lang);liveDo(()=>Live.updateMe({name:v.name.trim()||me.name,phone:(v.phone||'').trim(),lang:v.lang}),t('saved'),()=>{});return}
 if(f.id==='fme'){me.name=v.name.trim()||me.name;me.phone=(v.phone||'').trim();lang=v.lang;store.set('gag.lang',lang);save();toast(t('saved'));render()}
 if(f.id==='fkid'){
  if(!v.name?.trim())return;
  const data={name:v.name.trim(),year:v.year?+v.year:'',instrument:v.instrument,color:+(v.color??0)};
  if(f.dataset.id==='new')track('kid_added');
  if(LIVE){liveDo(()=>Live.saveKid(f.dataset.id,data),t('saved'));return}
  if(f.dataset.id==='new')db.kids.push({id:uid(),parentId:me.id,...data});else Object.assign(kid(f.dataset.id),data);
  save();closeSheet();toast(t('saved'));render();
 }
 if(f.dataset.tid&&LIVE){
  const ins=INSTR.filter(i=>v['in_'+i]),hours={};DAYS.forEach(d=>{const a=+v['f'+d],b=+v['t'+d];if(v['on'+d]&&b>a)hours[d]=[a,b]});
  const x=teacher(f.dataset.tid);liveDo(()=>Live.saveTeacher(x.id,{name:(v.name||'').trim()||x.name,instr:ins.length?ins:x.instr,hours,bio:(v.bio||'').trim()}),t('saved'),()=>{});return;
 }
 if(f.dataset.tid){
  const x=teacher(f.dataset.tid);x.name=(v.name||'').trim()||x.name;
  const ins=INSTR.filter(i=>v['in_'+i]);if(ins.length)x.instr=ins;
  x.hours={};DAYS.forEach(d=>{const a=+v['f'+d],b=+v['t'+d];if(v['on'+d]&&b>a)x.hours[d]=[a,b]});
  x.bio=(v.bio||'').trim();save();toast(t('saved'));render();
 }
 if(f.id==='fgrp'){
  const days=DAYS.filter(d=>v['on'+d]&&v['s'+d]).map(d=>({dow:d,start:v['s'+d]}));
  if(!v.name?.trim()||!days.length){toast(t('errFill'));return}
  const data={name:v.name.trim(),instrument:v.instrument,teacherId:v.teacherId,dur:+v.dur,cap:Math.max(1,+v.cap||1),billing:v.billing,price:Math.max(0,+v.price||0),days,active:!!v.active};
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
 if(f.id==='fset'&&LIVE){
  const s={price:{...db.settings.price},rent:Math.max(0,+v.rent||0),cancelH:Math.max(0,+v.cancelH||0),dueDay:Math.min(28,Math.max(1,+v.dueDay||10))};
  [30,45,60].forEach(n=>{if(v['p'+n]!=='')s.price[n]=Math.max(0,+v['p'+n])});
  lang=v.lang||lang;store.set('gag.lang',lang);liveDo(()=>Live.saveSettings(s),t('saved'),()=>{});return;
 }
 if(f.id==='fset'){
  const s=db.settings;[30,45,60].forEach(n=>{if(v['p'+n]!=='')s.price[n]=Math.max(0,+v['p'+n])});
  s.rent=Math.max(0,+v.rent||0);s.cancelH=Math.max(0,+v.cancelH||0);s.dueDay=Math.min(28,Math.max(1,+v.dueDay||10));
  lang=v.lang||lang;store.set('gag.lang',lang);save();toast(t('saved'));render();
 }
});
async function liveSignInDone(){me=await Live.me();track('signup');S.view='cal';await Live.load();render()}
if(LIVE){render();liveBoot()}else render();
}
