-- GRAB STUDIO platform · v8: the studio adds its own families
-- The studio (admin or staff) creates parent accounts and their students; the parent signs in and lands in that studio.
-- Run after 20261216000000_multi_studio.sql. Safe to run again.
begin;

create or replace function public.is_family(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from studio_members where user_id = p_user and studio_id = current_studio() and role = 'parent') $$;

-- staff may add and edit students for families of their studio (documents stay admin-only via kids_protect_docs)
drop policy if exists kids_insert on public.kids;
create policy kids_insert on public.kids for insert to authenticated with check (parent_id = auth.uid() or (is_staff() and is_family(parent_id)));
drop policy if exists kids_update on public.kids;
create policy kids_update on public.kids for update to authenticated using (parent_id = auth.uid() or is_staff()) with check (parent_id = auth.uid() or (is_staff() and is_family(parent_id)));

-- a new family: account (already confirmed, starting password) + membership in this studio.
-- If the e-mail already has an account, it only joins this studio and keeps its own password.
create or replace function public.admin_add_family(p_email text, p_name text, p_phone text default null, p_password text default null)
returns json language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid; em text := lower(trim(p_email)); created boolean := false; st uuid := current_studio(); r text;
begin
  if not is_staff() then raise exception 'studio staff only'; end if;
  if st is null then raise exception 'studio not found'; end if;
  if em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad e-mail'; end if;
  if coalesce(btrim(p_name), '') = '' then raise exception 'name required'; end if;
  select id into uid from auth.users where lower(email) = em;
  if uid is null then
    if length(coalesce(p_password, '')) < 8 then raise exception 'Password should be at least 8 characters'; end if;
    uid := gen_random_uuid(); created := true;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em, crypt(p_password, gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}',
            jsonb_build_object('name', btrim(p_name), 'phone', coalesce(btrim(p_phone), ''), 'lang', 'pl',
                               'studio', (select slug from studios where id = st), 'studio_name', (select name from studios where id = st)),
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true), 'email', now(), now(), now());
    update profiles set name = btrim(p_name), phone = coalesce(nullif(btrim(p_phone), ''), phone) where id = uid;
  end if;
  -- consent is collected by the studio on paper or by the parent at first sign-in, so rodo_at stays empty here
  insert into studio_members (studio_id, user_id, role) values (st, uid, 'parent') on conflict (studio_id, user_id) do nothing;
  select role into r from studio_members where studio_id = st and user_id = uid;
  return json_build_object('user', uid, 'created', created, 'role', r);
end $$;
revoke execute on function public.admin_add_family(text, text, text, text) from public, anon;
grant execute on function public.admin_add_family(text, text, text, text) to authenticated;

commit;
