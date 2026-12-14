# GRAB STUDIO · запись на уроки

Приложение для студии GRAB STUDIO (Краков, музыка и художка): родители записывают детей на индивидуальные уроки и в группы, просят перенести или отменяют занятия, бронируют репточку, платят за урок или за месяц вперёд. У студии есть отдельная панель: календарь по преподавателям и по кабинетам, ученики и документы, оплаты, расчёты с преподавателями, адреса и кабинеты.

- Родители: `https://jahrastababylon.github.io/grabagit-booking/`
- Студия: `https://jahrastababylon.github.io/grabagit-booking/admin.html`

Это одна платформа для многих студий: GRAB STUDIO — первая (и бесплатная), другие подключаются по подписке. У каждой студии свои данные, команда, цены, логотип и цвета; ссылки с `?s=<адрес>`, например `…/grabagit-booking/?s=nova-art` и `…/admin.html?s=nova-art`. Без `?s=` открывается GRAB STUDIO.

## Как устроено

| Часть | Где |
|---|---|
| Сайт (HTML/JS, без сборки) | `docs/`, раздаётся через GitHub Pages |
| База, вход, права доступа | Supabase (Postgres + Auth), схема в `supabase/migrations/` |
| Оплата | пока тестовая заглушка (`pay_stub`); Stripe — функции в `supabase/functions/` |
| Исходники | `src/app.js`, `src/style.css`; `python3 build/build.py` собирает `docs/` и демо `dist/demo.html` |

Все правила проверяются в базе, а не только в браузере:
- цены и занятость слотов;
- отмена меньше чем за 24 часа (урок засчитывается);
- места в группах;
- кто что видит: родитель видит только свои данные, о чужих занятиях знает только, что это время занято.

Тесты прав доступа: `test/run_all.sh` — `test_db.py` (51), `test_v2.py` (31), `test_v3.py` (35), `test_v4.py` (9), `test_v5.py` (68), `test_v6.py` (15), `test_v7.py` (36): роли, деньги, новости, аналитика, удаление ученика, пробный урок, кабинет преподавателя, репетиционная, согласия, адреса и кабинеты, серии уроков, запросы на перенос, проценты преподавателей, ручные оплаты, блокировки из Google, изоляция студий друг от друга. `test/gcal/run.sh` (14) — синхронизация с Google на тестовой базе и поддельном API Google; `test/notify/run.sh` (16) — отправка писем, у каждой студии свои.

Аналитика и ошибки пишутся в таблицу `app_events` (без внешних сервисов, RODO-friendly); оплаты попадают туда автоматически триггером. Смотреть: панель → Analityka.

## Первый запуск (один раз)

1. **База.** Supabase → SQL Editor → New query → вставить `supabase/setup_full.sql` → Run (новый проект).
   Если база уже есть: запустить `supabase/update.sql` (всё после первой версии, включая адреса, кабинеты, серии, запросы на перенос, проценты, Google, уведомления, несколько студий). Файл можно запускать повторно, данные не трогает.
2. **Адреса для входа.** Supabase → Authentication → URL Configuration:
   - Site URL: `https://jahrastababylon.github.io/grabagit-booking/`
   - Redirect URLs: добавить `https://jahrastababylon.github.io/grabagit-booking/**`
3. **Письма с брендингом.** Supabase → Authentication → Emails → Templates:
   - *Confirm signup*: тема `GRAB A GIT · Potwierdź konto`, тело — `supabase/email/confirm-signup.html`
   - *Reset password*: тема `GRAB A GIT · Ustaw nowe hasło`, тело — `supabase/email/reset-password.html`
   Ссылка в письме ведёт сразу на наш сайт (`?token_hash=…`), сайт сам подтверждает аккаунт. Site URL должен заканчиваться на `/`.
   Отправитель «GRAB A GIT» вместо «Supabase Auth» — только со своим SMTP: Authentication → Emails → SMTP Settings
   (быстро: Gmail студии, smtp.gmail.com:465, логин grabagitstudio@gmail.com + пароль приложения Google; лучше: Brevo/Resend с доменом grabagitstudio.pl).
4. **Почта (лимиты).** Встроенная почта Supabase отправляет лишь несколько писем в час. Для теста можно выключить подтверждение: Authentication → Sign In / Providers → Email → Confirm email. Перед запуском лучше подключить свой SMTP: Authentication → Emails → SMTP Settings.
5. **Админ.** Анна регистрируется в приложении для родителей, после этого в SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'grabagitstudio@gmail.com';
   ```
   Затем входит в панель студии по ссылке `admin.html`.
6. **Роли.** Админ: Ustawienia → Zespół → e-mail + роль. *Obsługa* видит календарь, группы, семьи, новости, но не цены, оплаты и балансы.
   **Преподаватели:** панель → Nauczyciele → «Utwórz login» у нужного преподавателя. Пароль генерируется, показывается один раз — передать лично. Преподаватель входит по `admin.html` и видит только свои занятия и учеников с контактами родителей, отмечает присутствие и пишет заметку/домашку (родители видят её в деталях занятия). Денег не видит. Новый пароль — кнопка «Nowe hasło».
   **Пробный урок и репетиционная:** панель → Ustawienia → «Sala prób i lekcja próbna» (вкл/выкл пробный урок, цена часа, цена с кодом, сам код `solo`, часы работы зала).
7. **Настоящие данные.** В панели проверить часы работы преподавателей, цены и группы (сейчас там примерные цены групп).

## Когда откроется Stripe

1. Stripe → Developers → API keys: взять Secret key.
2. Задать секреты и задеплоить функции (Supabase CLI):
   ```bash
   supabase secrets set STRIPE_SECRET_KEY=sk_live_... SITE_URL=https://jahrastababylon.github.io/grabagit-booking/
   supabase functions deploy create-checkout
   supabase functions deploy stripe-webhook --no-verify-jwt
   ```
3. Stripe → Webhooks → Add endpoint: `https://eirtanwdushwdddzjjqm.supabase.co/functions/v1/stripe-webhook`, события `checkout.session.completed` и `checkout.session.async_payment_succeeded`. Скопировать signing secret:
   ```bash
   supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
   ```
4. В `docs/config.js` поставить `stripe: true`, а в базе выключить тестовую оплату:
   ```sql
   update public.settings set stub_payments = false;
   ```

Способы оплаты: карта, BLIK, Przelewy24. Их нужно включить в Stripe → Settings → Payment methods.

## Данные и RODO

При регистрации обязательна онлайн-галочка RODO (ссылка на правила студии). Бумажные документы — «Regulamin» и «Zgoda na wizerunek» — отмечает только админ: панель → Uczniowie, галочки у каждого ученика (обслуга видит, но менять не может; база не даёт поменять никому, кроме админа). Преподаватель видит у своих учеников, есть ли согласие на изображение.

Данные хранятся в проекте Supabase. Регион выбирается при создании проекта, для RODO нужен EU, например Frankfurt. Номера карт обрабатывает только Stripe, в базу они не попадают. Ключ `sb_publishable_...` в `config.js` публичный по задумке: что видит каждый пользователь, решают правила доступа (RLS) в базе.

## Google Calendar (синхронизация в обе стороны)

Что делает: каждый урок, групповое занятие и бронь репточки попадает в Google-календарь своего кабинета и своего преподавателя. Любое другое событие в этих календарях (настройка пианино, выходной, ремонт) блокирует это время в CRM: туда нельзя записаться. События, отмеченные в Google как «Свободен», не блокируют. Синхронизация каждые 5 минут и по кнопке «Synchronizuj teraz» в настройках.

Один раз:
1. **Google Cloud.** console.cloud.google.com → новый проект → APIs & Services → Library → включить *Google Calendar API*.
2. **Сервисный аккаунт.** IAM & Admin → Service Accounts → Create → без ролей → Keys → Add key → JSON. Скачается файл с ключом — его никому не пересылать.
3. **Календари.** В Google Calendar создать по календарю на каждый кабинет и каждого преподавателя (или взять существующие). В настройках календаря → «Доступ для отдельных пользователей» → добавить e-mail сервисного аккаунта (`…@…iam.gserviceaccount.com`) с правом «Внесение изменений в мероприятия». Там же, в «Интеграция календаря», скопировать *Идентификатор календаря*.
4. **Связать в панели.** Adresy i sale → кабинет → «ID kalendarza Google»; Nauczyciele → «ID kalendarza Google». Пустое поле — без синхронизации.
5. **Функция.** Supabase → Edge Functions → Deploy a new function → имя `gcal-sync` → вставить `supabase/functions/gcal-sync/index.ts` → в настройках функции выключить *Verify JWT* (функция сама проверяет, что зовёт админ или расписание).
   Secrets: `GOOGLE_SA_JSON` = всё содержимое JSON-ключа; `CRON_SECRET` = любая длинная случайная строка.
6. **Расписание.** Database → Extensions → включить `pg_cron` и `pg_net`. Затем в SQL Editor (подставить свой CRON_SECRET):
   ```sql
   select cron.schedule('gcal-sync', '*/5 * * * *', $$
     select net.http_post(
       url := 'https://eirtanwdushwdddzjjqm.supabase.co/functions/v1/gcal-sync',
       headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','ВАШ_CRON_SECRET'),
       body := '{}'::jsonb, timeout_milliseconds := 60000);
   $$);
   ```
7. **Проверка.** Ustawienia → Google Calendar → «Synchronizuj teraz»: уроки появятся в Google, а событие из Google — серым заштрихованным блоком в календаре панели.

Синхронизируется окно: вчера + 120 дней вперёд. События студии помечены скрытым ключом; если их поправить вручную в Google, при следующей синхронизации вернётся версия из CRM — менять время надо в CRM.

## Уведомления на e-mail

Родитель получает письмо (по-польски и по-английски), когда студия:
- отменяет урок (один или «этот и следующие») — с сообщением студии, если оно было;
- отменяет групповое занятие — письмо получают все семьи из группы;
- предлагает новое время — со ссылкой на приложение, где нужно подтвердить.

Если отменяет или переносит сам родитель, письма нет. Несколько изменений за одну минуту приходят одним письмом. Родитель может выключить письма: Profil → Powiadomienia.

Как работает: база кладёт событие в очередь `notifications`, функция `notify` раз в минуту отправляет письма. Если почта временно не работает, письмо не теряется, будет ещё 4 попытки. Позже, когда появится мобильное приложение, из этой же очереди пойдут пуш-уведомления.

Настройка (один раз), выбрать ОДИН способ отправки:
- **Gmail студии** (проще): в аккаунте grabagitstudio@gmail.com включить двухэтапную проверку → myaccount.google.com/apppasswords → создать «пароль приложения». Secrets функции: `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=grabagitstudio@gmail.com`, `SMTP_PASS=<пароль приложения>`, `MAIL_FROM=GRAB STUDIO <grabagitstudio@gmail.com>`. Лимит Gmail — около 500 писем в день.
- **Resend** (лучше доходит, нужен доступ к DNS домена grabagitstudio.pl): resend.com → Domains → добавить домен и записи DNS → API Keys. Secrets: `RESEND_API_KEY`, `MAIL_FROM=GRAB STUDIO <powiadomienia@grabagitstudio.pl>`, `REPLY_TO=grabagitstudio@gmail.com` (куда придут ответы родителей). Тот же ключ подходит для писем входа: Authentication → Emails → SMTP Settings → host `smtp.resend.com`, port `465`, user `resend`, password = API-ключ.

Плюс `SITE_URL=https://jahrastababylon.github.io/grabagit-booking/` и тот же `CRON_SECRET`, что для Google. Функция: Supabase → Edge Functions → новая функция `notify` → вставить `supabase/functions/notify/index.ts` → выключить *Verify JWT*. Расписание (SQL Editor, нужны расширения `pg_cron` и `pg_net`):
```sql
select cron.schedule('notify', '* * * * *', $$
  select net.http_post(
    url := 'https://eirtanwdushwdddzjjqm.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','ВАШ_CRON_SECRET'),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
```
Пока функция не настроена, письма копятся в очереди и уйдут после настройки (кроме уже прошедших занятий).

## Переносы и отмены

- Перенос: «только этот урок» или «этот и следующие» (серия = уроки, записанные одной записью). Родитель отправляет просьбу — подтверждает админ, обслуга или преподаватель этого урока. Студия предлагает новое время — подтверждает родитель. Пока ответа нет, урок остаётся в старое время, а новое время держится за ним. Админ может перенести сразу, без просьбы (галочка в окне переноса).
- Смена только кабинета (то же время и адрес) применяется сразу.
- Отмена: «только этот» или «этот и следующие», с необязательным сообщением.

## Несколько студий

Как разделены данные. Все студии живут в одних таблицах, у каждой строки есть `studio_id`. Браузер присылает адрес студии в заголовке `x-studio` (из `?s=` в ссылке), база сама определяет студию и ограничивает **каждую** таблицу и функцию только её строками (политика `tenant` на всех таблицах + проверки внутри функций). Админ одной студии не увидит и не изменит данные другой, даже если подставит чужой адрес или чужой id — это проверяет `test/test_v7.py`.

Что общее, а что своё:
- Аккаунт (e-mail, пароль, имя, телефон, язык) — один на человека.
- Роль, баланс, согласия RODO и на фото — в каждой студии свои (`studio_members`). Один родитель может ходить в две студии: в каждой свои ученики, записи, оплаты и баланс.
- Родитель, который регистрируется по ссылке студии, попадает сразу в неё. Если у него уже есть аккаунт в другой студии, при входе он видит «Dołącz do …» и подтверждает RODO для новой студии. В профиле — «Moje szkoły» со ссылками.
- Студия сама меняет название, подпись, логотип, цвета, e-mail, телефон, сайт и регламент: панель → Ustawienia → «Studio i wygląd». Письма родителям приходят с её названием, цветами и ссылкой; ответы родителей идут на её e-mail.

Новая студия:
1. Один раз сделать себя владельцем платформы: SQL Editor →
   `insert into public.platform_admins (user_id) select id from auth.users where email = 'flexkiryl@gmail.com';` (свой e-mail).
2. Панель → Ustawienia → внизу «Platforma: szkoły» → «Nowa szkoła»: название, адрес для ссылки (`nova-art`), e-mail админа, стартовый пароль (если аккаунта ещё нет). Появятся ссылки для родителей и для панели.
3. Админ новой студии заходит в панель, добавляет адреса и кабинеты, преподавателей, цены, логотип и цвета, рассылает родителям ссылку.

Пока общие на всю платформу: Stripe (деньги приходят на один счёт — для других студий позже Stripe Connect), отправитель писем (`MAIL_FROM`, имя в письме подставляется студийное), шаблоны писем подтверждения регистрации (название студии берётся из данных регистрации).
