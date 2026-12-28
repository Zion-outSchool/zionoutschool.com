-- Email/password must remain enabled for invited students. Public email signup
-- must never grant teacher powers, even if a client forges user metadata.
begin;
create or replace function ww_private.on_user() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.ww_profiles(id,display_name,role)
 values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'display_name',''),
   nullif(new.raw_user_meta_data->>'full_name',''),'Writer'),80),
   case when new.raw_app_meta_data->>'role'='student' then 'student'
    when new.raw_app_meta_data->>'role'='teacher' or new.raw_app_meta_data->>'provider'='google' then 'teacher'
    else 'student' end)
 on conflict(id) do update set role=excluded.role;
 return new;
end;
$$;
update public.ww_profiles p set role=case
 when u.raw_app_meta_data->>'role'='student' then 'student'
 when u.raw_app_meta_data->>'role'='teacher' or u.raw_app_meta_data->>'provider'='google' then 'teacher'
 else 'student' end from auth.users u where u.id=p.id;
alter table public.ww_profiles alter column role set default 'student';
commit;
