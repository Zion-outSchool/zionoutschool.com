-- GoTrue can persist trusted app metadata after the initial auth.users insert.
-- Only server-controlled app metadata determines classroom roles.
begin;
create or replace function ww_private.on_user() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.ww_profiles(id,display_name,role)
 values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'display_name',''),
   nullif(new.raw_user_meta_data->>'full_name',''),'Writer'),80),
   case when new.raw_app_meta_data->>'role'='student' then 'student' else 'teacher' end)
 on conflict(id) do update set role=excluded.role;
 return new;
end;
$$;
drop trigger ww_on_auth_user on auth.users;
create trigger ww_on_auth_user after insert or update of raw_app_meta_data on auth.users
 for each row execute function ww_private.on_user();
-- Repair any profiles created before the metadata update was observed.
update public.ww_profiles p set role=case when u.raw_app_meta_data->>'role'='student'
 then 'student' else 'teacher' end from auth.users u where u.id=p.id;
commit;
