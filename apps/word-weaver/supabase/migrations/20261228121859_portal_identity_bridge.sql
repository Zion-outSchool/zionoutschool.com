begin;
create table ww_private.portal_identities (
 user_id uuid primary key references public.ww_profiles(id) on delete cascade,
 portal_project text not null check(portal_project='zwoivkqmnriwtokpbmdo'),
 created_at timestamptz not null default now()
);
create table ww_private.portal_leases (
 writing_session uuid primary key,
 user_id uuid not null references ww_private.portal_identities on delete cascade,
 portal_session uuid not null, verified_until timestamptz not null
);
create index on ww_private.portal_leases(user_id,portal_session);
alter table ww_private.portal_identities enable row level security;
alter table ww_private.portal_leases enable row level security;
revoke all on ww_private.portal_identities,ww_private.portal_leases from public,anon,authenticated;

create function ww_private.portal_access(p_user uuid,p_writing_session uuid,p_portal_session uuid,p_role text,p_name text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_role not in ('student','teacher') or p_role is null or p_portal_session is null
  or not exists(select 1 from auth.users u where u.id=p_user
    and u.raw_app_meta_data->>'portal_project'='zwoivkqmnriwtokpbmdo')
  or not exists(select 1 from auth.sessions s where s.id=p_writing_session and s.user_id=p_user)
 then raise exception 'Verified portal identity required' using errcode='42501';end if;
 insert into ww_private.portal_identities(user_id,portal_project) values(p_user,'zwoivkqmnriwtokpbmdo') on conflict do nothing;
 update public.ww_profiles set role=p_role,display_name=left(coalesce(nullif(btrim(p_name),''),'Writer'),80) where id=p_user;
 insert into ww_private.portal_leases values(p_writing_session,p_user,p_portal_session,now()+interval '90 seconds')
 on conflict(writing_session) do update set verified_until=excluded.verified_until,portal_session=excluded.portal_session
 where portal_leases.user_id=excluded.user_id;
 if not found then raise exception 'Portal session changed' using errcode='42501';end if;
 delete from ww_private.portal_leases where user_id=p_user and verified_until<now()-interval '1 day';
end;
$$;
create function ww_private.portal_revoke(p_user uuid,p_portal_session uuid) returns void
language sql security definer set search_path='' as $$
 delete from ww_private.portal_leases where user_id=p_user and portal_session=p_portal_session;
$$;
create function public.ww_portal_access(p_user uuid,p_writing_session uuid,p_portal_session uuid,p_role text,p_name text)
returns void language sql set search_path='' as $$ select ww_private.portal_access(p_user,p_writing_session,p_portal_session,p_role,p_name); $$;
create function public.ww_portal_revoke(p_user uuid,p_portal_session uuid) returns void
language sql set search_path='' as $$ select ww_private.portal_revoke(p_user,p_portal_session); $$;
revoke all on function public.ww_portal_access(uuid,uuid,uuid,text,text),ww_private.portal_access(uuid,uuid,uuid,text,text),
 public.ww_portal_revoke(uuid,uuid),ww_private.portal_revoke(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ww_portal_access(uuid,uuid,uuid,text,text),ww_private.portal_access(uuid,uuid,uuid,text,text),
 public.ww_portal_revoke(uuid,uuid),ww_private.portal_revoke(uuid,uuid) to service_role;

create or replace function ww_private.actor() returns uuid language sql stable security definer set search_path='' as $$
 select p.id from public.ww_profiles p join auth.users u on u.id=p.id
 where p.id=(select auth.uid()) and not p.disabled and (
  u.raw_app_meta_data->>'portal_project' is null or (
   u.raw_app_meta_data->>'portal_project'='zwoivkqmnriwtokpbmdo' and exists(
    select 1 from ww_private.portal_identities i join ww_private.portal_leases l on l.user_id=i.user_id
    join auth.sessions s on s.id=l.writing_session and s.user_id=l.user_id
    where i.user_id=p.id and l.verified_until>now()
      and l.writing_session::text=(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'session_id')
   )
  )
 );
$$;
commit;
