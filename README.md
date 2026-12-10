# GRAB A GIT · запись на уроки

Приложение для студии GRAB A GIT (Краков): родители записывают детей на индивидуальные уроки и в группы, переносят и отменяют занятия, платят за урок или за месяц вперёд. У студии есть отдельная панель.

- Родители: `https://jahrastababylon.github.io/grabagit-booking/`
- Студия: `https://jahrastababylon.github.io/grabagit-booking/admin.html`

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

Тесты прав доступа: `test/run_all.sh` — `test_db.py` (51), `test_v2.py` (31), `test_v3.py` (35): роли, деньги, новости, аналитика, удаление ученика, пробный урок, кабинет преподавателя, репетиционная, согласия.

Аналитика и ошибки пишутся в таблицу `app_events` (без внешних сервисов, RODO-friendly); оплаты попадают туда автоматически триггером. Смотреть: панель → Analityka.

## Первый запуск (один раз)

1. **База.** Supabase → SQL Editor → New query → вставить `supabase/setup_full.sql` → Run (новый проект).
   Если база уже есть — запустить по порядку только то, чего не хватает:
   - `supabase/migrations/20261211000000_staff_news_analytics.sql` (v2: обслуга, новости, аналитика);
   - `supabase/migrations/20261212000000_trial_teacher_room_consent.sql` (v3: пробный урок, преподаватели, репетиционная, RODO).
   Оба файла можно запускать повторно.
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

При регистрации обязательна галочка RODO (ссылка на правила студии), согласие на фото — по желанию. Дата согласия и фото-согласие видны в панели (Rodziny) и у преподавателя. Кто зарегистрировался раньше, при входе увидит просьбу подтвердить согласия; фото-согласие меняется в профиле.

Данные хранятся в проекте Supabase. Регион выбирается при создании проекта, для RODO нужен EU, например Frankfurt. Номера карт обрабатывает только Stripe, в базу они не попадают. Ключ `sb_publishable_...` в `config.js` публичный по задумке: что видит каждый пользователь, решают правила доступа (RLS) в базе.
