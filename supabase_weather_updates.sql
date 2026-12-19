-- Apply only after portal and communications migrations. No messages are sent by this migration.
begin;
create table if not exists public.weather_updates (
 id uuid primary key,
 version integer not null default 1,
 status text not null check(status in ('monitoring','closed','delayed','early-dismissal','remote','open')),
 title text not null check(length(btrim(title)) between 1 and 120 and title !~ '[[:cntrl:]]'),
 body text not null check(length(btrim(body)) between 1 and 6000),
 affected_date date not null,
 expires_at timestamptz not null,
 next_update_at timestamptz,
 created_by uuid not null references public.portal_users(id),
 updated_at timestamptz not null default clock_timestamp(),
 published_at timestamptz,
 archived_at timestamptz,
 email_post_id uuid unique references public.communication_posts(id),
 check(next_update_at is null or next_update_at <= expires_at)
);
create table if not exists public.weather_current (
 singleton boolean primary key default true check(singleton),
 update_id uuid references public.weather_updates(id)
);
insert into public.weather_current(singleton) values(true) on conflict do nothing;
create table if not exists public.weather_audit (
 id bigint generated always as identity primary key,
 update_id uuid not null references public.weather_updates(id),
 actor_id uuid not null references public.portal_users(id),
 action text not null,
 snapshot jsonb not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table public.weather_updates enable row level security;
alter table public.weather_current enable row level security;
alter table public.weather_audit enable row level security;
revoke all on public.weather_updates,public.weather_current,public.weather_audit from public,anon,authenticated;
grant select on public.weather_updates,public.weather_audit to authenticated;
drop policy if exists weather_updates_admin on public.weather_updates;
create policy weather_updates_admin on public.weather_updates for select to authenticated using(public.current_portal_role()='admin');
drop policy if exists weather_audit_admin on public.weather_audit;
create policy weather_audit_admin on public.weather_audit for select to authenticated using(public.current_portal_role()='admin');

create or replace function public.weather_public_status(target_update uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('server_time',now(), 'state',case when u.id is null then 'none' when u.expires_at<=now() then 'expired' else 'current' end,
 'update',case when u.id is null then null else to_jsonb(u)-array['created_by','email_post_id','version'] end,
 'requested_update',(select to_jsonb(x)-array['created_by','email_post_id','version'] from public.weather_updates x where x.id=target_update and x.published_at is not null),
 'history',coalesce((select jsonb_agg(row_to_json(h)) from (select x.id,x.title,x.status,x.body,x.affected_date,x.published_at,x.expires_at,x.archived_at from public.weather_updates x where x.published_at is not null order by x.published_at desc limit 10) h),'[]'::jsonb))
 from public.weather_current c left join public.weather_updates u on u.id=c.update_id where c.singleton;
$$;

create or replace function public.weather_audience()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 return (select jsonb_build_object('families',count(*),'email_ready',count(*) filter(where u.email_confirmed_at is not null and nullif(u.email,'') is not null),
 'missing_email',count(*) filter(where u.email_confirmed_at is null or nullif(u.email,'') is null),'missing_accounts',coalesce((select jsonb_agg(jsonb_build_object('id',p2.id,'name',p2.display_name)) from public.portal_users p2 left join auth.users u2 on u2.id=p2.id where p2.active and p2.role='family' and (u2.email_confirmed_at is null or nullif(u2.email,'') is null)),'[]'::jsonb))
 from public.portal_users p left join auth.users u on u.id=p.id where p.active and p.role='family');
end;$$;

create or replace function public.weather_save_draft(request_id uuid,expected_version integer,school_status text,post_title text,post_body text,school_date date,expires timestamptz,next_update timestamptz default null)
returns public.weather_updates language plpgsql security definer set search_path='' as $$
declare r public.weather_updates;
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 if request_id is null or expected_version is null or expires is null or expires<=clock_timestamp() then raise exception 'Choose a future expiration time.' using errcode='22023';end if;
 if next_update is not null and next_update<=clock_timestamp() then raise exception 'Choose a future next-update time.' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(request_id::text,0));
 select * into r from public.weather_updates where id=request_id for update;
 if found then
  if r.published_at is not null then raise exception 'Published notices cannot be edited. Publish a correction as a new notice.' using errcode='22023';end if;
  -- A retry of an identical save returns the existing draft, including a lost first response.
  if r.status=school_status and r.title=btrim(post_title) and r.body=btrim(post_body) and r.affected_date=school_date and r.expires_at=expires and r.next_update_at is not distinct from next_update then return r;end if;
  if r.version<>expected_version then raise exception 'Another administrator changed this draft. Reload before saving.' using errcode='40001';end if;
  update public.weather_updates set status=school_status,title=btrim(post_title),body=btrim(post_body),affected_date=school_date,expires_at=expires,next_update_at=next_update,version=version+1,updated_at=clock_timestamp() where id=request_id returning * into r;
 else
  if expected_version<>0 then raise exception 'This draft no longer exists.' using errcode='22023';end if;
  insert into public.weather_updates(id,status,title,body,affected_date,expires_at,next_update_at,created_by)
  values(request_id,school_status,btrim(post_title),btrim(post_body),school_date,expires,next_update,auth.uid()) returning * into r;
 end if;
 insert into public.weather_audit(update_id,actor_id,action,snapshot) values(r.id,auth.uid(),'draft-saved',to_jsonb(r));return r;
end;$$;

create or replace function public.weather_publish(target_update uuid,expected_version integer,expected_current uuid,email_families boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.weather_updates; current_id uuid; queued integer:=0; email_body text;
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 if email_families is null then raise exception 'Choose whether to email families.' using errcode='22023';end if;
 select update_id into current_id from public.weather_current where singleton for update;
 select * into r from public.weather_updates where id=target_update for update;
 if not found then raise exception 'Save the draft before publishing.' using errcode='22023';end if;
 if r.published_at is not null then
  if (r.email_post_id is not null)<>email_families then raise exception 'This notice was already published with a different email choice.' using errcode='22023';end if;
  return jsonb_build_object('id',r.id,'queued',(select count(*) from public.communication_delivery where post_id=r.email_post_id),'already_published',true);
 end if;
 if r.version<>expected_version or current_id is distinct from expected_current then raise exception 'The draft or current notice changed. Reload and review before publishing.' using errcode='40001';end if;
 if r.expires_at<=clock_timestamp() then raise exception 'This notice has expired. Update the draft before publishing.' using errcode='22023';end if;
 if email_families then
  email_body:='ZION school decision: '||case r.status when 'monitoring' then 'Monitoring conditions' when 'closed' then 'School closed' when 'delayed' then 'Delayed start' when 'early-dismissal' then 'Early dismissal' when 'remote' then 'Learning at home' when 'open' then 'School open' end||E'\n'||r.title||E'\nSchool date: '||r.affected_date::text||E'\n\n'||r.body||E'\n\nPublished: '||to_char(clock_timestamp() at time zone 'America/Chicago','Mon DD, YYYY HH24:MI')||E' Central time\nExpires: '||to_char(r.expires_at at time zone 'America/Chicago','Mon DD, YYYY HH24:MI')||E' Central time\nLatest school status: https://zionoutschool.com/weather-alerts\nThis notice: https://zionoutschool.com/weather-alerts#update-'||r.id::text;
  queued:=public.communication_publish(r.id,'announcement','Weather update: '||left(r.title,104),email_body,null,true);
 end if;
 update public.weather_updates set published_at=clock_timestamp(),updated_at=clock_timestamp(),email_post_id=case when email_families then r.id else null end where id=r.id returning * into r;
 -- Superseded unsent messages must not announce an obsolete school decision.
 update public.communication_delivery set state='cancelled' where post_id=(select email_post_id from public.weather_updates where id=current_id) and state='pending';
 update public.weather_current set update_id=r.id where singleton;
 insert into public.weather_audit(update_id,actor_id,action,snapshot) values(r.id,auth.uid(),case when email_families then 'published-email-queued' else 'published' end,to_jsonb(r));
 return jsonb_build_object('id',r.id,'queued',queued,'already_published',false);
end;$$;

create or replace function public.weather_archive(target_update uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 perform 1 from public.weather_current where singleton for update;
 update public.weather_updates set archived_at=clock_timestamp() where id=target_update and published_at is not null and archived_at is null;
 if found then
  update public.weather_current set update_id=null where singleton and update_id=target_update;
  update public.communication_posts set archived_at=clock_timestamp() where id=(select email_post_id from public.weather_updates where id=target_update);
  update public.communication_delivery set state='cancelled' where post_id=(select email_post_id from public.weather_updates where id=target_update) and state='pending';
  insert into public.weather_audit(update_id,actor_id,action,snapshot) select id,auth.uid(),'archived',to_jsonb(w) from public.weather_updates w where id=target_update;
 end if;
end;$$;

create or replace function public.weather_delivery_status(target_update uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 return jsonb_build_object('counts',coalesce((select jsonb_object_agg(s.state,s.total) from (select d.state,count(*) total from public.communication_delivery d join public.weather_updates w on w.email_post_id=d.post_id where w.id=target_update group by d.state)s),'{}'::jsonb),
 'issues',coalesce((select jsonb_agg(jsonb_build_object('family_id',p.id,'name',p.display_name,'state',d.state)) from public.communication_delivery d join public.weather_updates w on w.email_post_id=d.post_id join public.portal_users p on p.id=d.family_id where w.id=target_update and d.state in ('failed','uncertain','cancelled')),'[]'::jsonb));
end;$$;
revoke all on function public.weather_public_status(uuid),public.weather_audience(),public.weather_save_draft(uuid,integer,text,text,text,date,timestamptz,timestamptz),public.weather_publish(uuid,integer,uuid,boolean),public.weather_archive(uuid),public.weather_delivery_status(uuid) from public,anon,authenticated;
grant execute on function public.weather_public_status(uuid) to anon,authenticated;
grant execute on function public.weather_audience(),public.weather_save_draft(uuid,integer,text,text,text,date,timestamptz,timestamptz),public.weather_publish(uuid,integer,uuid,boolean),public.weather_archive(uuid),public.weather_delivery_status(uuid) to authenticated;

create or replace function public.weather_email_current(target_update uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare r public.weather_updates; current_id uuid; queued integer;
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 select update_id into current_id from public.weather_current where singleton for update;
 select * into r from public.weather_updates where id=target_update for update;
 if not found or current_id is distinct from target_update or r.expires_at<=clock_timestamp() or r.archived_at is not null then raise exception 'Only the current unexpired notice can be emailed.' using errcode='22023';end if;
 if r.email_post_id is not null then return (select count(*)::integer from public.communication_delivery where post_id=r.email_post_id);end if;
 queued:=public.communication_publish(r.id,'announcement','Weather update: '||left(r.title,104),
 'ZION school decision: '||case r.status when 'monitoring' then 'Monitoring conditions' when 'closed' then 'School closed' when 'delayed' then 'Delayed start' when 'early-dismissal' then 'Early dismissal' when 'remote' then 'Learning at home' when 'open' then 'School open' end||E'\n'||r.title||E'\nSchool date: '||r.affected_date::text||E'\n\n'||r.body||E'\n\nPosted: '||to_char(r.published_at at time zone 'America/Chicago','Mon DD, YYYY HH24:MI')||E' Central time\nExpires: '||to_char(r.expires_at at time zone 'America/Chicago','Mon DD, YYYY HH24:MI')||E' Central time\nLatest school status: https://zionoutschool.com/weather-alerts\nThis notice: https://zionoutschool.com/weather-alerts#update-'||r.id::text,null,true);
 update public.weather_updates set email_post_id=r.id where id=r.id;
 insert into public.weather_audit(update_id,actor_id,action,snapshot) values(r.id,auth.uid(),'email-queued',jsonb_build_object('queued',queued));return queued;
end;$$;
create or replace function public.weather_retry_failed(target_update uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare changed integer; current_id uuid;
begin
 if public.current_portal_role() is distinct from 'admin' then raise exception 'Administrator access required.' using errcode='42501';end if;
 select update_id into current_id from public.weather_current where singleton for update;
 if current_id is distinct from target_update or not exists(select 1 from public.weather_updates where id=target_update and expires_at>clock_timestamp() and archived_at is null) then raise exception 'Only current notices can be retried.' using errcode='22023';end if;
 update public.communication_delivery set state='pending',attempts=0,next_attempt_at=clock_timestamp() where post_id=(select email_post_id from public.weather_updates where id=target_update) and state='failed';get diagnostics changed=row_count;
 insert into public.weather_audit(update_id,actor_id,action,snapshot) values(target_update,auth.uid(),'retry-failed',jsonb_build_object('queued',changed));return changed;
end;$$;
-- The existing email worker checks this immediately before handing off announcements.
create or replace function public.weather_email_allowed(delivery_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select 1 from public.communication_delivery d join public.weather_updates w on w.email_post_id=d.post_id where d.id=delivery_id)
 or exists(select 1 from public.communication_delivery d join public.weather_updates w on w.email_post_id=d.post_id join public.weather_current c on c.update_id=w.id where d.id=delivery_id and w.expires_at>now() and w.archived_at is null);
$$;
revoke all on function public.weather_email_current(uuid),public.weather_retry_failed(uuid),public.weather_email_allowed(uuid) from public,anon,authenticated;
grant execute on function public.weather_email_current(uuid),public.weather_retry_failed(uuid) to authenticated;
grant execute on function public.weather_email_allowed(uuid) to service_role;
notify pgrst, 'reload schema';
commit;
