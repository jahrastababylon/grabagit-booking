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

Тесты прав доступа: `test/test_db.py`, 51 проверка.

## Первый запуск (один раз)

1. **База.** Supabase → SQL Editor → New query → вставить весь файл `supabase/setup_all.sql` → Run.
2. **Адреса для входа.** Supabase → Authentication → URL Configuration:
   - Site URL: `https://jahrastababylon.github.io/grabagit-booking/`
   - Redirect URLs: добавить `https://jahrastababylon.github.io/grabagit-booking/**`
3. **Почта.** Встроенная почта Supabase отправляет лишь несколько писем в час. Для теста можно выключить подтверждение: Authentication → Sign In / Providers → Email → Confirm email. Перед запуском лучше подключить свой SMTP: Authentication → Emails → SMTP Settings.
4. **Админ.** Анна регистрируется в приложении для родителей, после этого в SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'grabagitstudio@gmail.com';
   ```
   Затем входит в панель студии по ссылке `admin.html`.
5. **Настоящие данные.** В панели проверить часы работы преподавателей, цены и группы (сейчас там примерные цены групп).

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

Данные хранятся в проекте Supabase. Регион выбирается при создании проекта, для RODO нужен EU, например Frankfurt. Номера карт обрабатывает только Stripe, в базу они не попадают. Ключ `sb_publishable_...` в `config.js` публичный по задумке: что видит каждый пользователь, решают правила доступа (RLS) в базе.
