begin;
create schema if not exists zion_writing_bridge;
revoke all on schema zion_writing_bridge from public,anon;
grant usage on schema zion_writing_bridge to authenticated;
create function zion_writing_bridge.identity() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare person jsonb; sid uuid;
begin
 sid:=(auth.jwt()->>'session_id')::uuid;
 if sid is null or not exists(select 1 from auth.sessions s where s.id=sid and s.user_id=auth.uid())
 then raise exception 'A current portal session is required.' using errcode='42501';end if;
 -- Reuse the portal's verified-email, active staff and enabled student checks.
 person:=public.zion_study('session','{}'::jsonb);
 return jsonb_build_object('id',person->>'id','name',person->>'name',
   'role',case when person->>'staff'='true' then 'teacher' else 'student' end,'session_id',sid);
end;
$$;
create function public.zion_word_weaver_identity() returns jsonb
language sql stable set search_path='' as $$ select zion_writing_bridge.identity(); $$;
revoke all on function zion_writing_bridge.identity(),public.zion_word_weaver_identity() from public,anon;
grant execute on function zion_writing_bridge.identity(),public.zion_word_weaver_identity() to authenticated;
commit;
