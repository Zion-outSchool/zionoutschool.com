-- Additive replacement for the Base44 JSON store. Legacy tables are left intact.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do $$ begin if (select n.nspname from pg_extension e join pg_namespace n on n.oid=e.extnamespace where e.extname='pgcrypto')<>'extensions' then alter extension pgcrypto set schema extensions; end if; end $$;
create schema if not exists ww_private;
revoke all on schema ww_private from public;
grant usage on schema ww_private to authenticated, anon, service_role;
alter default privileges in schema ww_private revoke execute on functions from public;
alter default privileges in schema ww_private revoke all on tables from public,anon,authenticated;

create table public.ww_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (length(display_name) between 1 and 80),
 role text not null default 'teacher' check(role in ('teacher','student')),
 disabled boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.ww_classes (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.ww_profiles,
 name text not null check(length(name) between 1 and 100),
 join_code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
 archived boolean not null default false, created_at timestamptz not null default now()
);
create index on public.ww_classes(owner_id, created_at desc, id);
create table public.ww_members (
 class_id uuid not null references public.ww_classes on delete cascade,
 user_id uuid not null references public.ww_profiles on delete cascade,
 active boolean not null default true, joined_at timestamptz not null default now(), primary key(class_id,user_id)
);
create index on public.ww_members(user_id,class_id) where active;
create table public.ww_invitations (
 id uuid primary key default gen_random_uuid(), class_id uuid not null references public.ww_classes on delete cascade,
 display_name text not null check(length(display_name) between 1 and 80), token_hash text not null unique,
 expires_at timestamptz not null default now()+interval '7 days', claimed_by uuid references public.ww_profiles,
 claimed_at timestamptz, revoked boolean not null default false, lease_id uuid, lease_until timestamptz,
 created_at timestamptz not null default now()
);
create index on public.ww_invitations(class_id,created_at desc);
create table ww_private.student_accounts (
 username text primary key check(username ~ '^[a-z][a-z0-9_]{2,31}$'),
 user_id uuid not null unique references public.ww_profiles on delete cascade
);
create table ww_private.recoveries (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.ww_profiles on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null default now()+interval '15 minutes',
 used_at timestamptz, lease_id uuid, lease_until timestamptz
);
create table public.ww_activities (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.ww_profiles,
 class_id uuid references public.ww_classes,
 title text not null check(length(title) between 1 and 140), description text not null default '' check(length(description)<=4000),
 genre text not null default 'Adventure' check(length(genre)<=60),
 status text not null default 'active' check(status in ('draft','active','closed')), version int not null default 1,
 audience text not null default 'class' check(audience in ('class','selected','public')),
 min_words int not null default 20 check(min_words between 1 and 2000),
 max_words int not null default 500 check(max_words between 1 and 2000 and max_words>=min_words),
 deadline timestamptz, created_at timestamptz not null default now(),
 check(audience='public' or class_id is not null)
);
create index on public.ww_activities(class_id,created_at desc,id);
create index on public.ww_activities(owner_id,created_at desc,id);
create index on public.ww_activities(created_at desc,id) where audience='public' and status<>'draft';
create table public.ww_assignments (
 activity_id uuid not null references public.ww_activities on delete cascade,
 user_id uuid not null references public.ww_profiles on delete cascade, primary key(activity_id,user_id)
);
create table public.ww_prompts (
 id uuid primary key default gen_random_uuid(), activity_id uuid not null references public.ww_activities on delete cascade,
 body text not null check(length(body) between 1 and 8000), image_path text,
 word_bank text[] not null default '{}', created_at timestamptz not null default now(),
 check(cardinality(word_bank)<=100), unique(id,activity_id)
);
create index on public.ww_prompts(activity_id,created_at,id);
create table public.ww_threads (
 id uuid primary key default gen_random_uuid(), activity_id uuid not null references public.ww_activities on delete cascade,
 prompt_id uuid not null references public.ww_prompts, starter_id uuid not null references public.ww_profiles,
 title text not null check(length(title) between 1 and 140),
 version int not null default 1, segment_count int not null default 0, total_words int not null default 0,
 locked boolean not null default false, published boolean not null default false,
 request_id uuid not null, prompt_snapshot jsonb not null default '{}', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(starter_id,request_id),
 foreign key(prompt_id,activity_id) references public.ww_prompts(id,activity_id)
);
create index on public.ww_threads(activity_id,created_at desc,id);
create index on public.ww_threads(updated_at desc,id) where published;
create function ww_private.word_count(value text) returns integer language sql immutable set search_path='' as $$
 select count(*)::int from regexp_split_to_table(coalesce(value,''), '\s+') word where word<>'';
$$;
create table public.ww_segments (
 id uuid primary key default gen_random_uuid(), thread_id uuid not null references public.ww_threads on delete cascade,
 author_id uuid not null references public.ww_profiles, sequence int not null check(sequence>0),
 content text not null check(length(content) between 1 and 16000),
 word_count int generated always as (ww_private.word_count(content)) stored,
 version int not null default 1, hidden boolean not null default false, request_id uuid not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(thread_id,sequence), unique(author_id,request_id)
);
create index on public.ww_segments(author_id,created_at desc,id);
create table public.ww_revisions (
 segment_id uuid not null references public.ww_segments on delete cascade, version int not null,
 content text not null, actor_id uuid not null references public.ww_profiles,
 created_at timestamptz not null default now(), primary key(segment_id,version)
);
create table public.ww_reviews (
 segment_id uuid primary key references public.ww_segments on delete cascade,
 teacher_id uuid not null references public.ww_profiles, reviewed_version int not null,
 decision text not null check(decision in ('reviewed','revise')), feedback text not null default '' check(length(feedback)<=8000),
 rubric jsonb not null default '{}', created_at timestamptz not null default now(),
 check(decision<>'revise' or length(btrim(feedback))>0)
);
create table public.ww_drafts (
 user_id uuid not null references public.ww_profiles on delete cascade,
 kind text not null check(kind in ('start','continue')), scope_id uuid not null,
 title text not null default '' check(length(title)<=140), content text not null default '' check(length(content)<=16000),
 prompt_id uuid references public.ww_prompts on delete cascade,
 revision int not null default 1, updated_at timestamptz not null default now(), primary key(user_id,kind,scope_id)
);
create table public.ww_subscriptions (
 user_id uuid not null references public.ww_profiles on delete cascade,
 thread_id uuid not null references public.ww_threads on delete cascade,
 last_seen_at timestamptz not null default now(), primary key(user_id,thread_id)
);
create index on public.ww_subscriptions(thread_id,user_id);
create table public.ww_reports (
 id uuid primary key default gen_random_uuid(), segment_id uuid not null references public.ww_segments on delete cascade,
 reporter_id uuid not null references public.ww_profiles, reason text not null check(length(reason) between 3 and 1000),
 state text not null default 'open' check(state in ('open','resolved','dismissed')), created_at timestamptz not null default now()
);
create unique index on public.ww_reports(segment_id,reporter_id) where state='open';
create table public.ww_standards (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.ww_profiles, code text not null check(length(code)<=80),
 label text not null check(length(label) between 1 and 2000), jurisdiction text not null default '', grade text not null default '', unique(owner_id,code)
);
create table public.ww_activity_standards (
 activity_id uuid not null references public.ww_activities on delete cascade,
 standard_id uuid not null references public.ww_standards, primary key(activity_id,standard_id)
);
create table public.ww_evidence (
 segment_id uuid not null references public.ww_segments on delete cascade,
 standard_id uuid not null references public.ww_standards,
 teacher_id uuid not null references public.ww_profiles, segment_version int not null,
 primary key(segment_id,standard_id)
);
create table public.ww_audit (
 id bigint generated always as identity primary key, actor_id uuid references public.ww_profiles on delete set null,
 class_id uuid references public.ww_classes on delete cascade, entity_id uuid, action text not null,
 metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create index on public.ww_audit(class_id,created_at desc,id);
create table ww_private.quotas (
 key text primary key, window_start timestamptz not null, count int not null
);

create function ww_private.actor() returns uuid language sql stable security definer set search_path='' as $$
 select id from public.ww_profiles where id=(select auth.uid()) and not disabled;
$$;
create function ww_private.teacher() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.ww_profiles where id=ww_private.actor() and role='teacher');
$$;
create function ww_private.owns_class(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.ww_classes where id=cid and owner_id=ww_private.actor());
$$;
create function ww_private.in_class(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select ww_private.owns_class(cid) or exists(select 1 from public.ww_members where class_id=cid and user_id=ww_private.actor() and active);
$$;
create function ww_private.owns_activity(aid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.ww_activities where id=aid and owner_id=ww_private.actor());
$$;
create function ww_private.can_activity(aid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.ww_activities a where a.id=aid and
 (a.owner_id=ww_private.actor() or (a.status<>'draft' and ww_private.actor() is not null and
 (a.audience='public' or (ww_private.in_class(a.class_id) and
 (a.audience='class' or exists(select 1 from public.ww_assignments x where x.activity_id=a.id and x.user_id=ww_private.actor())))))));
$$;
create function ww_private.can_thread(tid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.ww_threads t where t.id=tid and ww_private.can_activity(t.activity_id));
$$;
create function ww_private.require_actor() returns uuid language plpgsql stable security definer set search_path='' as $$
 declare uid uuid:=ww_private.actor(); begin if uid is null then raise exception 'Sign in to continue' using errcode='42501'; end if; return uid; end;
$$;
create function ww_private.audit(cid uuid,eid uuid,verb text,details jsonb default '{}') returns void language sql security definer set search_path='' as $$
 insert into public.ww_audit(actor_id,class_id,entity_id,action,metadata) values(ww_private.actor(),cid,eid,verb,details);
$$;
create function ww_private.on_user() returns trigger language plpgsql security definer set search_path='' as $$
 begin
 insert into public.ww_profiles(id,display_name,role) values(new.id,
 left(coalesce(nullif(new.raw_user_meta_data->>'display_name',''),nullif(new.raw_user_meta_data->>'full_name',''),'Writer'),80),
 case when new.raw_app_meta_data->>'role'='student' then 'student' else 'teacher' end) on conflict(id) do nothing;
 return new; end;
$$;
create trigger ww_on_auth_user after insert on auth.users for each row execute function ww_private.on_user();
insert into public.ww_profiles(id,display_name,role)
select id,left(coalesce(nullif(raw_user_meta_data->>'full_name',''),'Writer'),80),case when raw_app_meta_data->>'role'='student' then 'student' else 'teacher' end
from auth.users on conflict(id) do nothing;

-- Read access is explicit. Browser clients never receive direct write grants.
do $$ declare t text; begin
 foreach t in array array['profiles','classes','members','invitations','activities','assignments','prompts','threads','segments','revisions','reviews','drafts','subscriptions','reports','standards','activity_standards','evidence','audit'] loop
 execute format('alter table public.%I enable row level security','ww_'||t);
 execute format('revoke all on public.%I from anon, authenticated','ww_'||t);
 if t<>'invitations' then execute format('grant select on public.%I to authenticated','ww_'||t); end if;
 end loop;
end $$;
create policy profiles_read on public.ww_profiles for select to authenticated using(
 id=ww_private.actor() or exists(select 1 from public.ww_members m where m.user_id=id and m.active and ww_private.in_class(m.class_id)));
create policy classes_read on public.ww_classes for select to authenticated using(ww_private.in_class(id));
create policy members_read on public.ww_members for select to authenticated using(ww_private.in_class(class_id));
create policy activities_read on public.ww_activities for select to authenticated using(ww_private.can_activity(id));
create policy assignments_read on public.ww_assignments for select to authenticated using(user_id=ww_private.actor() or ww_private.owns_activity(activity_id));
create policy prompts_read on public.ww_prompts for select to authenticated using(ww_private.can_activity(activity_id));
create policy threads_read on public.ww_threads for select to authenticated using(ww_private.can_activity(activity_id));
create policy segments_read on public.ww_segments for select to authenticated using(ww_private.can_thread(thread_id) and (not hidden or author_id=ww_private.actor() or exists(select 1 from public.ww_threads t where t.id=thread_id and ww_private.owns_activity(t.activity_id))));
create policy reviews_read on public.ww_reviews for select to authenticated using(teacher_id=ww_private.actor() or exists(select 1 from public.ww_segments s where s.id=segment_id and s.author_id=ww_private.actor()));
create policy revisions_read on public.ww_revisions for select to authenticated using(actor_id=ww_private.actor());
create policy drafts_read on public.ww_drafts for select to authenticated using(user_id=ww_private.actor());
create policy subscriptions_read on public.ww_subscriptions for select to authenticated using(user_id=ww_private.actor());
create policy reports_read on public.ww_reports for select to authenticated using(reporter_id=ww_private.actor() or exists(select 1 from public.ww_segments s join public.ww_threads t on t.id=s.thread_id where s.id=segment_id and ww_private.owns_activity(t.activity_id)));
create policy standards_read on public.ww_standards for select to authenticated using(owner_id=ww_private.actor() or exists(select 1 from public.ww_activity_standards x where x.standard_id=id and ww_private.can_activity(x.activity_id)));
create policy activity_standards_read on public.ww_activity_standards for select to authenticated using(ww_private.can_activity(activity_id));
create policy evidence_read on public.ww_evidence for select to authenticated using(teacher_id=ww_private.actor() or exists(select 1 from public.ww_segments s where s.id=segment_id and s.author_id=ww_private.actor()));
create policy audit_read on public.ww_audit for select to authenticated using(ww_private.owns_class(class_id));

create function ww_private.home() returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); result jsonb; begin
 select jsonb_build_object('profile',(select to_jsonb(p) from public.ww_profiles p where p.id=uid),
 'classes',coalesce((select jsonb_agg(c order by c.created_at desc) from (select * from public.ww_classes where ww_private.in_class(id) order by created_at desc limit 100)c),'[]'),
 'activities',coalesce((select jsonb_agg(a order by a.created_at desc) from (select * from public.ww_activities where id in (select id from public.ww_activities where owner_id=uid union select a.id from public.ww_activities a join public.ww_members m on m.class_id=a.class_id where m.user_id=uid and m.active union select t.activity_id from public.ww_threads t join public.ww_subscriptions sub on sub.thread_id=t.id where sub.user_id=uid) and ww_private.can_activity(id) order by created_at desc limit 100)a),'[]')) into result;
 return result; end;
$$;
create function ww_private.profile_save(p_name text) returns jsonb language plpgsql security definer set search_path='' as $$
 declare result jsonb; begin update public.ww_profiles set display_name=btrim(p_name) where id=ww_private.require_actor() returning to_jsonb(ww_profiles.*) into result; return result; end;
$$;
create function ww_private.class_save(p_id uuid,p_name text,p_archived boolean) returns uuid language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); cid uuid; begin
 if not ww_private.teacher() then raise exception 'Teacher access required' using errcode='42501'; end if;
 if p_id is null then insert into public.ww_classes(owner_id,name) values(uid,btrim(p_name)) returning id into cid;
 else update public.ww_classes set name=btrim(p_name),archived=p_archived where id=p_id and owner_id=uid returning id into cid;
 if cid is null then raise exception 'Class not found' using errcode='42501'; end if; end if;
 if p_archived then update public.ww_activities set status='closed',version=version+1 where class_id=cid and status='active'; end if;
 perform ww_private.audit(cid,cid,'class.saved'); return cid; end;
$$;
create function ww_private.invite_students(p_class uuid,p_names text[]) returns jsonb language plpgsql security definer set search_path='' as $$
 declare n text; token text; iid uuid; result jsonb:='[]'; begin
 if not ww_private.owns_class(p_class) or exists(select 1 from public.ww_classes where id=p_class and archived) then raise exception 'An active class you own is required' using errcode='42501'; end if;
 if cardinality(p_names) not between 1 and 100 then raise exception 'Invite between 1 and 100 students at a time'; end if;
 foreach n in array p_names loop
 token:=encode(extensions.gen_random_bytes(20),'hex');
 insert into public.ww_invitations(class_id,display_name,token_hash) values(p_class,btrim(n),encode(extensions.digest(token,'sha256'),'hex')) returning id into iid;
 result:=result||jsonb_build_array(jsonb_build_object('id',iid,'display_name',btrim(n),'token',token));
 end loop; perform ww_private.audit(p_class,p_class,'invitations.created',jsonb_build_object('count',cardinality(p_names))); return result; end;
$$;
create function ww_private.classroom(p_class uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin if not ww_private.owns_class(p_class) then raise exception 'Teacher access required' using errcode='42501'; end if;
 return jsonb_build_object('classroom',(select to_jsonb(c) from public.ww_classes c where id=p_class),
 'students',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'display_name',p.display_name,'active',m.active,'username',s.username) order by p.display_name)
 from public.ww_members m join public.ww_profiles p on p.id=m.user_id left join ww_private.student_accounts s on s.user_id=p.id where m.class_id=p_class),'[]'),
 'invitations',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'display_name',i.display_name,'expires_at',i.expires_at,'claimed_at',i.claimed_at,'revoked',i.revoked) order by i.created_at desc) from public.ww_invitations i where class_id=p_class),'[]'));
 end;
$$;
create function ww_private.member_save(p_class uuid,p_user uuid,p_active boolean) returns void language plpgsql security definer set search_path='' as $$
 begin if not ww_private.owns_class(p_class) then raise exception 'Teacher access required' using errcode='42501'; end if;
 update public.ww_members set active=p_active where class_id=p_class and user_id=p_user;
 perform ww_private.audit(p_class,p_user,'membership.changed',jsonb_build_object('active',p_active)); end;
$$;
create function ww_private.invite_revoke(p_invite uuid) returns void language plpgsql security definer set search_path='' as $$
 declare cid uuid; begin select class_id into cid from public.ww_invitations where id=p_invite;
 if not ww_private.owns_class(cid) then raise exception 'Teacher access required' using errcode='42501'; end if;
 update public.ww_invitations set revoked=true where id=p_invite; perform ww_private.audit(cid,p_invite,'invitation.revoked'); end;
$$;
create function ww_private.activity_save(p_id uuid,p_data jsonb) returns uuid language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); aid uuid; cid uuid:=(p_data->>'class_id')::uuid; student uuid; prompt jsonb; begin
 if not ww_private.teacher() or (cid is not null and not ww_private.owns_class(cid)) then raise exception 'Teacher access required' using errcode='42501'; end if;
 if p_id is null then
 insert into public.ww_activities(owner_id,class_id,title,description,genre,status,audience,min_words,max_words,deadline)
 values(uid,cid,btrim(p_data->>'title'),coalesce(p_data->>'description',''),coalesce(p_data->>'genre','Adventure'),coalesce(p_data->>'status','active'),coalesce(p_data->>'audience','class'),coalesce((p_data->>'min_words')::int,20),coalesce((p_data->>'max_words')::int,500),nullif(p_data->>'deadline','')::timestamptz) returning id into aid;
 if jsonb_array_length(coalesce(p_data->'prompts','[]')) not between 1 and 20 then raise exception 'Provide 1–20 prompts'; end if;
 for prompt in select value from jsonb_array_elements(p_data->'prompts') loop
 if prompt->>'image_path' is not null and (prompt->>'image_path') not like uid::text||'/%' then raise exception 'Illustration must belong to this teacher'; end if;
 if exists(select 1 from jsonb_array_elements_text(coalesce(prompt->'word_bank','[]')) w where length(w)>80) then raise exception 'Word-bank items must be at most 80 characters'; end if;
 insert into public.ww_prompts(activity_id,body,word_bank,image_path) values(aid,prompt->>'body',array(select jsonb_array_elements_text(coalesce(prompt->'word_bank','[]'))),prompt->>'image_path');
 end loop;
 else
 update public.ww_activities set title=btrim(p_data->>'title'),description=coalesce(p_data->>'description',''),status=coalesce(p_data->>'status',status),deadline=nullif(p_data->>'deadline','')::timestamptz, min_words=coalesce((p_data->>'min_words')::int,min_words),max_words=coalesce((p_data->>'max_words')::int,max_words),genre=coalesce(p_data->>'genre',genre),version=version+1
 where id=p_id and owner_id=uid and version=(p_data->>'version')::int returning id into aid;
 if aid is null then raise exception 'Activity changed or is not available. Refresh before saving.' using errcode='40001'; end if;
 end if;
 if p_id is null then
 for student in select value::text::uuid from jsonb_array_elements_text(coalesce(p_data->'students','[]')) loop
 if not exists(select 1 from public.ww_members where class_id=cid and user_id=student and active) then raise exception 'Selected student is not in this class'; end if;
 insert into public.ww_assignments values(aid,student);
 end loop;
 end if;
 if p_data ? 'standards' then
 if exists(select 1 from jsonb_array_elements_text(p_data->'standards') chosen where not exists(select 1 from public.ww_standards s where s.id=chosen::uuid and s.owner_id=uid)) then raise exception 'Standards must belong to this teacher' using errcode='42501'; end if;
 delete from public.ww_activity_standards where activity_id=aid;
 insert into public.ww_activity_standards(activity_id,standard_id) select aid,value::uuid from jsonb_array_elements_text(p_data->'standards') on conflict do nothing;
 end if;
 perform ww_private.audit(cid,aid,'activity.saved'); return aid; end;
$$;
create function ww_private.activity(p_activity uuid,p_before timestamptz default null,p_before_id uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin if not ww_private.can_activity(p_activity) then raise exception 'Activity not available' using errcode='42501'; end if;
 return jsonb_build_object('activity',(select to_jsonb(a) from public.ww_activities a where id=p_activity),
 'prompts',coalesce((select jsonb_agg(p order by created_at,id) from public.ww_prompts p where activity_id=p_activity),'[]'),
 'threads',coalesce((select jsonb_agg(t order by created_at desc,id desc) from (select * from public.ww_threads where activity_id=p_activity and (p_before is null or (created_at,id)<(p_before,p_before_id)) order by created_at desc,id desc limit 30)t),'[]'),
 'standards',coalesce((select jsonb_agg(s) from public.ww_standards s join public.ww_activity_standards x on x.standard_id=s.id where x.activity_id=p_activity),'[]'));
 end;
$$;
create function ww_private.check_open(a public.ww_activities) returns void language plpgsql stable security definer set search_path='' as $$
 begin if a.id is null or not ww_private.can_activity(a.id) then raise exception 'Activity not available' using errcode='42501'; end if;
 if a.status<>'active' or (a.deadline is not null and a.deadline<=now()) or exists(select 1 from public.ww_classes where id=a.class_id and archived) then raise exception 'This activity is closed' using errcode='55000'; end if; end;
$$;
create function ww_private.check_length(a public.ww_activities,body text) returns void language plpgsql immutable set search_path='' as $$
 begin if ww_private.word_count(body) not between a.min_words and a.max_words or length(body)>16000 then raise exception 'Contribution is outside the activity word limits' using errcode='22023'; end if; end;
$$;
create function ww_private.start_story(p_activity uuid,p_prompt uuid,p_title text,p_content text,p_request uuid,p_prompt_version int default null) returns uuid language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); a public.ww_activities; tid uuid; existing public.ww_threads; snapshot jsonb; begin
 select * into a from public.ww_activities where id=p_activity for share;
 perform ww_private.check_open(a);
 perform pg_advisory_xact_lock(hashtextextended(uid::text||p_request::text,0));
 select * into existing from public.ww_threads where starter_id=uid and request_id=p_request;
 if found then
 if existing.activity_id<>p_activity or existing.prompt_id<>p_prompt or existing.title<>btrim(p_title) or not exists(select 1 from public.ww_segments where thread_id=existing.id and sequence=1 and content=btrim(p_content)) then raise exception 'Request identifier was reused with different content' using errcode='22023'; end if;
 delete from public.ww_drafts where user_id=uid and kind='start' and scope_id=p_activity and content=btrim(p_content);
 return existing.id; end if;
 if not exists(select 1 from public.ww_prompts where id=p_prompt and activity_id=p_activity) then raise exception 'Prompt does not belong to this activity'; end if;
 select to_jsonb(p) into snapshot from public.ww_prompts p where p.id=p_prompt for share;
 if p_prompt_version is not null and (snapshot->>'version')::int is distinct from p_prompt_version then raise exception 'The starting point changed. Refresh before beginning; your draft is safe.' using errcode='40001'; end if;
 perform ww_private.check_length(a,p_content);
 insert into public.ww_threads(activity_id,prompt_id,starter_id,title,request_id,segment_count,total_words,prompt_snapshot) values(p_activity,p_prompt,uid,btrim(p_title),p_request,1,ww_private.word_count(p_content),snapshot) returning id into tid;
 insert into public.ww_segments(thread_id,author_id,sequence,content,request_id) values(tid,uid,1,btrim(p_content),p_request);
 insert into public.ww_subscriptions(user_id,thread_id) values(uid,tid);
 delete from public.ww_drafts where user_id=uid and kind='start' and scope_id=p_activity;
 perform ww_private.audit(a.class_id,tid,'story.started'); return tid; end;
$$;
create function ww_private.append_story(p_thread uuid,p_content text,p_version int,p_request uuid) returns uuid language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); a public.ww_activities; t public.ww_threads; prior public.ww_segments; sid uuid; begin
 select a0.* into a from public.ww_activities a0 join public.ww_threads t0 on t0.activity_id=a0.id where t0.id=p_thread for share of a0;
 perform ww_private.check_open(a);
 select * into t from public.ww_threads where id=p_thread for update;
 select * into prior from public.ww_segments where author_id=uid and request_id=p_request;
 if found then if prior.thread_id<>p_thread or prior.content<>btrim(p_content) then raise exception 'Request identifier was reused' using errcode='22023'; end if; delete from public.ww_drafts where user_id=uid and kind='continue' and scope_id=p_thread and content=btrim(p_content); return prior.id; end if;
 if t.version is distinct from p_version then raise exception 'The story changed. Refresh before submitting; your draft is safe.' using errcode='40001'; end if;
 if t.locked then raise exception 'This story is locked'; end if;
 if exists(select 1 from public.ww_segments where thread_id=p_thread and sequence=t.segment_count and author_id=uid) then raise exception 'Let another writer take a turn'; end if;
 perform ww_private.check_length(a,p_content);
 insert into public.ww_segments(thread_id,author_id,sequence,content,request_id) values(p_thread,uid,t.segment_count+1,btrim(p_content),p_request) returning id into sid;
 update public.ww_threads set segment_count=segment_count+1,total_words=total_words+ww_private.word_count(p_content),version=version+1,published=false,updated_at=now() where id=p_thread;
 insert into public.ww_subscriptions(user_id,thread_id) values(uid,p_thread) on conflict do nothing;
 delete from public.ww_drafts where user_id=uid and kind='continue' and scope_id=p_thread;
 perform ww_private.audit(a.class_id,sid,'contribution.created'); return sid; end;
$$;
create function ww_private.edit_segment(p_segment uuid,p_content text,p_version int) returns void language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); a public.ww_activities; t public.ww_threads; s public.ww_segments; begin
 select a0.* into a from public.ww_activities a0 join public.ww_threads t0 on t0.activity_id=a0.id join public.ww_segments s0 on s0.thread_id=t0.id where s0.id=p_segment for share of a0;
 perform ww_private.check_open(a);
 select t0.* into t from public.ww_threads t0 join public.ww_segments s0 on s0.thread_id=t0.id where s0.id=p_segment for update of t0;
 select * into s from public.ww_segments where id=p_segment for update;
 if s.author_id<>uid then raise exception 'You can only edit your own writing' using errcode='42501'; end if;
 if t.locked or s.version is distinct from p_version then raise exception 'This contribution changed or is locked. Refresh before editing.' using errcode='40001'; end if;
 perform ww_private.check_length(a,p_content);
 insert into public.ww_revisions(segment_id,version,content,actor_id) values(s.id,s.version,s.content,uid);
 update public.ww_segments set content=btrim(p_content),version=version+1,updated_at=now() where id=p_segment;
 update public.ww_threads set total_words=total_words+case when s.hidden then 0 else ww_private.word_count(p_content)-s.word_count end,version=version+1,published=false,updated_at=now() where id=t.id;
 perform ww_private.audit(a.class_id,s.id,'contribution.edited'); end;
$$;
create function ww_private.story(p_thread uuid,p_after int default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
 declare t public.ww_threads; permitted boolean; identified boolean; begin
 select * into t from public.ww_threads where id=p_thread; permitted:=ww_private.can_activity(t.activity_id); identified:=ww_private.owns_activity(t.activity_id) or ww_private.in_class((select class_id from public.ww_activities where id=t.activity_id));
 if t.id is null or (not coalesce(permitted,false) and not t.published) then raise exception 'Story not available' using errcode='42501'; end if;
 return jsonb_build_object('can_write',permitted,'can_moderate',ww_private.owns_activity(t.activity_id),'subscribed',exists(select 1 from public.ww_subscriptions where user_id=ww_private.actor() and thread_id=t.id),'thread',to_jsonb(t)-'request_id'-'starter_id',
 'activity',(select case when permitted then to_jsonb(a)-'owner_id' else jsonb_build_object('id',a.id,'title',a.title,'genre',a.genre,'description','','min_words',a.min_words,'max_words',a.max_words,'status',a.status,'deadline',a.deadline,'audience','public','class_id',null) end from public.ww_activities a where a.id=t.activity_id),
 'prompt',case when t.prompt_snapshot='{}'::jsonb then (select to_jsonb(p) from public.ww_prompts p where id=t.prompt_id) else t.prompt_snapshot end,
 'segments',coalesce((select jsonb_agg(x order by sequence) from (
 select s.id,s.sequence,s.version,s.created_at,s.updated_at,s.word_count,
 case when permitted and (not s.hidden or s.author_id=ww_private.actor() or ww_private.owns_activity(t.activity_id)) then s.content when not s.hidden then s.content else '[Hidden by teacher]' end content,
 s.hidden,case when permitted and (identified or s.author_id=ww_private.actor()) then s.author_id end author_id,
 case when permitted and (identified or s.author_id=ww_private.actor()) then p.display_name else 'Writer '||s.sequence::text end author_name,
 case when permitted and (s.author_id=ww_private.actor() or ww_private.owns_activity(t.activity_id)) then to_jsonb(r) end review,
 case when permitted and s.author_id=ww_private.actor() then true else false end is_own
 from public.ww_segments s join public.ww_profiles p on p.id=s.author_id left join public.ww_reviews r on r.segment_id=s.id
 where s.thread_id=p_thread and s.sequence>p_after order by s.sequence limit 100)x),'[]'));
 end;
$$;
create function ww_private.public_library(p_before timestamptz default null,p_before_id uuid default null) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('activities',coalesce((select jsonb_agg(a order by created_at desc,id desc) from (
 select id,title,description,genre,status,created_at from public.ww_activities where audience='public' and status<>'draft' and (p_before is null or (created_at,id)<(p_before,p_before_id)) order by created_at desc,id desc limit 30)a),'[]'),
 'stories',coalesce((select jsonb_agg(t order by updated_at desc) from (select id,title,total_words,segment_count,updated_at from public.ww_threads where published order by updated_at desc,id desc limit 30)t),'[]'));
$$;
create function ww_private.draft_save(p_kind text,p_scope uuid,p_title text,p_content text,p_prompt uuid,p_revision int) returns jsonb language plpgsql security definer set search_path='' as $$
 declare uid uuid:=ww_private.require_actor(); d public.ww_drafts; begin
 if (p_kind='start' and not ww_private.can_activity(p_scope)) or (p_kind='continue' and not ww_private.can_thread(p_scope)) or p_kind not in ('start','continue') then raise exception 'Draft scope not available' using errcode='42501'; end if;
 if p_prompt is not null and not exists(select 1 from public.ww_prompts where id=p_prompt and activity_id=case when p_kind='start' then p_scope else (select activity_id from public.ww_threads where id=p_scope) end) then raise exception 'Prompt does not belong to this draft'; end if;
 insert into public.ww_drafts(user_id,kind,scope_id,title,content,prompt_id) values(uid,p_kind,p_scope,coalesce(p_title,''),coalesce(p_content,''),p_prompt)
 on conflict(user_id,kind,scope_id) do update set title=excluded.title,content=excluded.content,prompt_id=excluded.prompt_id,revision=ww_drafts.revision+1,updated_at=now() where ww_drafts.revision=p_revision
 returning * into d;
 if d.user_id is null then raise exception 'A newer draft exists in another window. Choose which draft to keep.' using errcode='40001'; end if;
 return to_jsonb(d); end;
$$;
create function ww_private.draft_read(p_kind text,p_scope uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select to_jsonb(d) from public.ww_drafts d where user_id=ww_private.actor() and kind=p_kind and scope_id=p_scope;
$$;
create function ww_private.review_segment(p_segment uuid,p_version int,p_decision text,p_feedback text,p_rubric jsonb,p_standards uuid[]) returns void language plpgsql security definer set search_path='' as $$
 declare s public.ww_segments; a public.ww_activities; score jsonb; std uuid; begin
 select * into s from public.ww_segments where id=p_segment for update;
 select a0.* into a from public.ww_activities a0 join public.ww_threads t on t.activity_id=a0.id where t.id=s.thread_id;
 if not ww_private.owns_activity(a.id) then raise exception 'Teacher access required' using errcode='42501'; end if;
 if s.version is distinct from p_version then raise exception 'The writing changed. Refresh before reviewing.' using errcode='40001'; end if;
 if jsonb_typeof(p_rubric)<>'object' then raise exception 'Invalid rubric'; end if;
 for score in select value from jsonb_each(p_rubric) loop if jsonb_typeof(score)<>'number' or score::text::numeric not between 1 and 4 then raise exception 'Rubric scores must be between 1 and 4'; end if; end loop;
 insert into public.ww_reviews(segment_id,teacher_id,reviewed_version,decision,feedback,rubric)
 values(s.id,ww_private.actor(),s.version,p_decision,coalesce(p_feedback,''),p_rubric)
 on conflict(segment_id) do update set teacher_id=excluded.teacher_id,reviewed_version=excluded.reviewed_version,decision=excluded.decision,feedback=excluded.feedback,rubric=excluded.rubric,created_at=now();
 delete from public.ww_evidence where segment_id=s.id;
 foreach std in array coalesce(p_standards,'{}') loop
 if not exists(select 1 from public.ww_activity_standards where activity_id=a.id and standard_id=std) then raise exception 'Standard is not assigned to this activity'; end if;
 insert into public.ww_evidence values(s.id,std,ww_private.actor(),s.version);
 end loop;
 perform ww_private.audit(a.class_id,s.id,'contribution.reviewed',jsonb_build_object('decision',p_decision,'version',s.version)); end;
$$;
create function ww_private.review_queue(p_class uuid,p_after timestamptz default null,p_after_id uuid default null,p_all boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin if not ww_private.owns_class(p_class) then raise exception 'Teacher access required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(q order by created_at,id) from (
 select s.*,p.display_name author_name,t.title thread_title,a.title activity_title,a.id activity_id,to_jsonb(r) review,
 (select string_agg(prev.content,E'\n\n' order by prev.sequence) from (select content,sequence from public.ww_segments where thread_id=t.id and sequence<s.sequence and not hidden order by sequence desc limit 2)prev) context,
 coalesce((select jsonb_agg(e.standard_id) from public.ww_evidence e where e.segment_id=s.id),'[]') evidence,
 coalesce((select jsonb_agg(std) from public.ww_activity_standards ast join public.ww_standards std on std.id=ast.standard_id where ast.activity_id=a.id),'[]') standards
 from public.ww_segments s join public.ww_threads t on t.id=s.thread_id join public.ww_activities a on a.id=t.activity_id join public.ww_profiles p on p.id=s.author_id left join public.ww_reviews r on r.segment_id=s.id
 where a.class_id=p_class and (p_all or r.segment_id is null or r.reviewed_version<>s.version) and (p_after is null or (s.created_at,s.id)>(p_after,p_after_id)) order by s.created_at,s.id limit 30)q),'[]'); end;
$$;
create function ww_private.report_segment(p_segment uuid,p_reason text) returns void language plpgsql security definer set search_path='' as $$
 declare tid uuid; begin select thread_id into tid from public.ww_segments where id=p_segment;
 if not ww_private.can_thread(tid) then raise exception 'Story not available' using errcode='42501'; end if;
 insert into public.ww_reports(segment_id,reporter_id,reason) values(p_segment,ww_private.require_actor(),btrim(p_reason)) on conflict(segment_id,reporter_id) where state='open' do nothing; end;
$$;
create function ww_private.moderate(p_thread uuid,p_segment uuid,p_hidden boolean,p_locked boolean,p_published boolean) returns void language plpgsql security definer set search_path='' as $$
 declare t public.ww_threads; cid uuid; begin
 select * into t from public.ww_threads where id=p_thread for update;
 if not ww_private.owns_activity(t.activity_id) then raise exception 'Teacher access required' using errcode='42501'; end if;
 select class_id into cid from public.ww_activities where id=t.activity_id;
 if p_segment is not null then
 update public.ww_segments set hidden=p_hidden where id=p_segment and thread_id=p_thread;
 update public.ww_reports set state='resolved' where segment_id=p_segment and state='open'; end if;
 if p_published and (p_segment is not null or exists(select 1 from public.ww_reports r join public.ww_segments s on s.id=r.segment_id where s.thread_id=p_thread and r.state='open')) then raise exception 'Resolve reports before publishing'; end if;
 update public.ww_threads set locked=coalesce(p_locked,locked),published=coalesce(p_published,false),version=version+1,updated_at=now(),total_words=(select coalesce(sum(word_count),0) from public.ww_segments where thread_id=p_thread and not hidden) where id=p_thread;
 perform ww_private.audit(cid,p_thread,'story.moderated',jsonb_build_object('segment_id',p_segment,'hidden',p_hidden,'published',p_published)); end;
$$;
create function ww_private.reports(p_class uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin if not ww_private.owns_class(p_class) then raise exception 'Teacher access required' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(q) from (select r.id,r.reason,r.created_at,r.segment_id,s.thread_id,s.content,s.hidden,t.title from public.ww_reports r join public.ww_segments s on s.id=r.segment_id join public.ww_threads t on t.id=s.thread_id join public.ww_activities a on a.id=t.activity_id where a.class_id=p_class and r.state='open' order by r.created_at limit 100)q),'[]'); end;
$$;
create function ww_private.metrics(p_class uuid,p_since timestamptz default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
 begin if not ww_private.owns_class(p_class) then raise exception 'Teacher access required' using errcode='42501'; end if;
 return jsonb_build_object('students',coalesce((select jsonb_agg(q order by display_name) from (
 select p.id,p.display_name,m.active,count(s.id) contributions,coalesce(sum(s.word_count),0) words,
 count(s.id) filter(where s.sequence=1) stories_started,count(s.id) filter(where r.reviewed_version=s.version) reviewed,
 count(s.id) filter(where r.reviewed_version=s.version and r.decision='revise') revisions
 from public.ww_members m join public.ww_profiles p on p.id=m.user_id
 left join (public.ww_segments s join public.ww_threads t on t.id=s.thread_id join public.ww_activities a on a.id=t.activity_id) on s.author_id=p.id and a.class_id=p_class and (p_since is null or s.created_at>=p_since)
 left join public.ww_reviews r on r.segment_id=s.id where m.class_id=p_class group by p.id,m.active)q),'[]'),
 'standards',coalesce((select jsonb_agg(q) from (select std.id,std.code,std.label,count(distinct e.segment_id) evidence_count,count(distinct s.author_id) students
 from public.ww_standards std join public.ww_activity_standards ast on ast.standard_id=std.id join public.ww_activities a on a.id=ast.activity_id and a.class_id=p_class
 left join (public.ww_evidence e join public.ww_segments s on s.id=e.segment_id join public.ww_threads t on t.id=s.thread_id) on e.standard_id=std.id and t.activity_id=a.id and e.segment_version=s.version and (p_since is null or s.created_at>=p_since)
 group by std.id)q),'[]'));
 end;
$$;
create function ww_private.standards_save(p_items jsonb) returns void language plpgsql security definer set search_path='' as $$
 declare item jsonb; begin if not ww_private.teacher() then raise exception 'Teacher access required' using errcode='42501'; end if;
 if jsonb_array_length(p_items) not between 1 and 200 then raise exception 'Import 1–200 standards'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
 insert into public.ww_standards(owner_id,code,label,jurisdiction,grade) values(ww_private.actor(),item->>'code',item->>'label',coalesce(item->>'jurisdiction',''),coalesce(item->>'grade','')) on conflict(owner_id,code) do nothing;
 end loop; end;
$$;
create function ww_private.subscribe(p_thread uuid,p_subscribed boolean) returns void language plpgsql security definer set search_path='' as $$
 begin if not ww_private.can_thread(p_thread) then raise exception 'Story not available' using errcode='42501'; end if;
 if p_subscribed then insert into public.ww_subscriptions(user_id,thread_id) values(ww_private.actor(),p_thread) on conflict(user_id,thread_id) do update set last_seen_at=now();
 else delete from public.ww_subscriptions where user_id=ww_private.actor() and thread_id=p_thread; end if; end;
$$;
create function ww_private.feed() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(q order by updated_at desc),'[]') from (select t.id,t.title,t.updated_at,t.segment_count,t.total_words,(t.updated_at>sub.last_seen_at) unread
 from public.ww_subscriptions sub join public.ww_threads t on t.id=sub.thread_id where sub.user_id=ww_private.actor() and ww_private.can_activity(t.activity_id) order by t.updated_at desc limit 50)q;
$$;

-- Only service_role can reserve activation codes or administer student identities.
create function ww_private.reserve_invite(p_code text,p_token text,p_lease uuid) returns jsonb language plpgsql security definer set search_path='' as $$
 declare i public.ww_invitations; begin
 select i0.* into i from public.ww_invitations i0 join public.ww_classes c on c.id=i0.class_id where c.join_code=upper(p_code) and not c.archived and i0.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update of i0;
 if i.id is null or i.revoked or i.claimed_at is not null or i.expires_at<=now() then raise exception 'Invitation is invalid or expired'; end if;
 if i.lease_until>now() then raise exception 'This invitation is being activated. Please try again shortly'; end if;
 update public.ww_invitations set lease_id=p_lease,lease_until=now()+interval '2 minutes' where id=i.id;
 return jsonb_build_object('id',i.id,'class_id',i.class_id,'display_name',i.display_name); end;
$$;
create function ww_private.finish_invite(p_invite uuid,p_lease uuid,p_user uuid,p_username text) returns void language plpgsql security definer set search_path='' as $$
 declare i public.ww_invitations; begin
 select * into i from public.ww_invitations where id=p_invite for update;
 if i.id is null or i.lease_id is distinct from p_lease or i.lease_until<now() or i.claimed_at is not null or i.revoked then raise exception 'Activation expired'; end if;
 if not exists(select 1 from public.ww_profiles where id=p_user and role='student') then raise exception 'Student account required'; end if;
 insert into ww_private.student_accounts values(lower(p_username),p_user);
 insert into public.ww_members(class_id,user_id) values(i.class_id,p_user) on conflict(class_id,user_id) do update set active=true;
 update public.ww_invitations set claimed_by=p_user,claimed_at=now(),lease_id=null,lease_until=null where id=i.id;
 end;
$$;
create function ww_private.release_invite(p_invite uuid,p_lease uuid) returns void language sql security definer set search_path='' as $$
 update public.ww_invitations set lease_id=null,lease_until=null where id=p_invite and lease_id=p_lease and claimed_at is null;
$$;
create function ww_private.issue_recovery(p_class uuid,p_user uuid) returns text language plpgsql security definer set search_path='' as $$
 declare token text; begin
 if not ww_private.owns_class(p_class) or not exists(select 1 from public.ww_members where class_id=p_class and user_id=p_user and active) then raise exception 'Teacher access required' using errcode='42501'; end if;
 perform 1 from public.ww_profiles where id=p_user for update;
 perform 1 from ww_private.recoveries where user_id=p_user for update;
 if exists(select 1 from ww_private.recoveries where user_id=p_user and used_at is null and lease_until>now()) then raise exception 'Account recovery is in progress. Try again shortly.'; end if;
 delete from ww_private.recoveries where user_id=p_user;
 token:=encode(extensions.gen_random_bytes(20),'hex');
 insert into ww_private.recoveries(user_id,token_hash) values(p_user,encode(extensions.digest(token,'sha256'),'hex'));
 perform ww_private.audit(p_class,p_user,'recovery.issued'); return token; end;
$$;
create function ww_private.reserve_recovery(p_username text,p_token text,p_lease uuid) returns uuid language plpgsql security definer set search_path='' as $$
 declare r ww_private.recoveries; begin
 select r0.* into r from ww_private.recoveries r0 join ww_private.student_accounts s on s.user_id=r0.user_id where s.username=lower(p_username) and r0.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') for update of r0;
 if r.id is null or r.used_at is not null or r.expires_at<=now() or r.lease_until>now() then raise exception 'Recovery code is invalid or expired'; end if;
 update ww_private.recoveries set lease_id=p_lease,lease_until=now()+interval '2 minutes' where id=r.id; return r.user_id; end;
$$;
create function ww_private.finish_recovery(p_user uuid,p_lease uuid,p_success boolean) returns void language sql security definer set search_path='' as $$
 update ww_private.recoveries set used_at=case when p_success then now() else null end,lease_id=null,lease_until=null where user_id=p_user and lease_id=p_lease;
$$;
create function ww_private.consume_quota(p_key text,p_limit int,p_seconds int) returns boolean language plpgsql security definer set search_path='' as $$
 declare n int; begin
 insert into ww_private.quotas(key,window_start,count) values(p_key,now(),1)
 on conflict(key) do update set count=case when quotas.window_start<now()-make_interval(secs=>p_seconds) then 1 else least(quotas.count+1,p_limit+1) end,
 window_start=case when quotas.window_start<now()-make_interval(secs=>p_seconds) then now() else quotas.window_start end
 returning count into n; return n<=p_limit; end;
$$;

-- Quarantine the former JSON application, including its broadly readable auth store.
do $$ declare t text; begin
 foreach t in array array['auth_secrets','profiles','classrooms','class_members','pending_students','join_codes','writing_activities','writing_prompts','story_threads','story_segments','thread_subscriptions','feed_events','events','standards','level_profiles','class_level_profiles','utc_items','utc_standard_links','artifacts','words','featured_words','blocked_words','map_pins','user_word_interactions','word_generation_overrides'] loop
 if to_regclass('public.'||t) is not null then execute format('revoke all on table public.%I from anon, authenticated',t); end if;
 end loop;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('writing-media','writing-media',false,5242880,array['image/png','image/jpeg','image/webp']) on conflict(id) do nothing;
create policy ww_media_insert on storage.objects for insert to authenticated with check(bucket_id='writing-media' and split_part(name,'/',1)=ww_private.actor()::text and ww_private.teacher());
create policy ww_media_read on storage.objects for select to authenticated using(bucket_id='writing-media' and
 (split_part(name,'/',1)=ww_private.actor()::text or exists(select 1 from public.ww_prompts p where p.image_path=name and ww_private.can_activity(p.activity_id))));
create policy ww_media_delete on storage.objects for delete to authenticated using(bucket_id='writing-media' and split_part(name,'/',1)=ww_private.actor()::text);

-- Public RPCs are invoker wrappers; their guarded implementations live outside exposed schemas.
create function public.ww_profile_save(p_name text) returns jsonb language sql set search_path='' as $$ select ww_private.profile_save(p_name); $$;
create function public.ww_class_save(p_id uuid,p_name text,p_archived boolean) returns uuid language sql set search_path='' as $$ select ww_private.class_save(p_id, p_name, p_archived); $$;
create function public.ww_invite_students(p_class uuid,p_names text[]) returns jsonb language sql set search_path='' as $$ select ww_private.invite_students(p_class, p_names); $$;
create function public.ww_classroom(p_class uuid) returns jsonb language sql set search_path='' as $$ select ww_private.classroom(p_class); $$;
create function public.ww_member_save(p_class uuid,p_user uuid,p_active boolean) returns void language sql set search_path='' as $$ select ww_private.member_save(p_class, p_user, p_active); $$;
create function public.ww_invite_revoke(p_invite uuid) returns void language sql set search_path='' as $$ select ww_private.invite_revoke(p_invite); $$;
create function public.ww_activity_save(p_id uuid,p_data jsonb) returns uuid language sql set search_path='' as $$ select ww_private.activity_save(p_id, p_data); $$;
create function public.ww_activity(p_activity uuid,p_before timestamptz default null,p_before_id uuid default null) returns jsonb language sql set search_path='' as $$ select ww_private.activity(p_activity, p_before, p_before_id); $$;
create function public.ww_start_story(p_activity uuid,p_prompt uuid,p_title text,p_content text,p_request uuid,p_prompt_version int default null) returns uuid language sql set search_path='' as $$ select ww_private.start_story(p_activity, p_prompt, p_title, p_content, p_request, p_prompt_version); $$;
create function public.ww_append_story(p_thread uuid,p_content text,p_version int,p_request uuid) returns uuid language sql set search_path='' as $$ select ww_private.append_story(p_thread, p_content, p_version, p_request); $$;
create function public.ww_edit_segment(p_segment uuid,p_content text,p_version int) returns void language sql set search_path='' as $$ select ww_private.edit_segment(p_segment, p_content, p_version); $$;
create function public.ww_story(p_thread uuid,p_after int default 0) returns jsonb language sql set search_path='' as $$ select ww_private.story(p_thread, p_after); $$;
create function public.ww_public_library(p_before timestamptz default null,p_before_id uuid default null) returns jsonb language sql set search_path='' as $$ select ww_private.public_library(p_before, p_before_id); $$;
create function public.ww_draft_save(p_kind text,p_scope uuid,p_title text,p_content text,p_prompt uuid,p_revision int) returns jsonb language sql set search_path='' as $$ select ww_private.draft_save(p_kind, p_scope, p_title, p_content, p_prompt, p_revision); $$;
create function public.ww_draft_read(p_kind text,p_scope uuid) returns jsonb language sql set search_path='' as $$ select ww_private.draft_read(p_kind, p_scope); $$;
create function public.ww_review_segment(p_segment uuid,p_version int,p_decision text,p_feedback text,p_rubric jsonb,p_standards uuid[]) returns void language sql set search_path='' as $$ select ww_private.review_segment(p_segment, p_version, p_decision, p_feedback, p_rubric, p_standards); $$;
create function public.ww_review_queue(p_class uuid,p_after timestamptz default null,p_after_id uuid default null,p_all boolean default false) returns jsonb language sql set search_path='' as $$ select ww_private.review_queue(p_class, p_after, p_after_id, p_all); $$;
create function public.ww_report_segment(p_segment uuid,p_reason text) returns void language sql set search_path='' as $$ select ww_private.report_segment(p_segment, p_reason); $$;
create function public.ww_moderate(p_thread uuid,p_segment uuid,p_hidden boolean,p_locked boolean,p_published boolean) returns void language sql set search_path='' as $$ select ww_private.moderate(p_thread, p_segment, p_hidden, p_locked, p_published); $$;
create function public.ww_reports(p_class uuid) returns jsonb language sql set search_path='' as $$ select ww_private.reports(p_class); $$;
create function public.ww_metrics(p_class uuid,p_since timestamptz default null) returns jsonb language sql set search_path='' as $$ select ww_private.metrics(p_class, p_since); $$;
create function public.ww_standards_save(p_items jsonb) returns void language sql set search_path='' as $$ select ww_private.standards_save(p_items); $$;
create function public.ww_subscribe(p_thread uuid,p_subscribed boolean) returns void language sql set search_path='' as $$ select ww_private.subscribe(p_thread, p_subscribed); $$;
create function public.ww_feed() returns jsonb language sql set search_path='' as $$ select ww_private.feed(); $$;
create function public.ww_reserve_invite(p_code text,p_token text,p_lease uuid) returns jsonb language sql set search_path='' as $$ select ww_private.reserve_invite(p_code, p_token, p_lease); $$;
create function public.ww_finish_invite(p_invite uuid,p_lease uuid,p_user uuid,p_username text) returns void language sql set search_path='' as $$ select ww_private.finish_invite(p_invite, p_lease, p_user, p_username); $$;
create function public.ww_release_invite(p_invite uuid,p_lease uuid) returns void language sql set search_path='' as $$ select ww_private.release_invite(p_invite, p_lease); $$;
create function public.ww_issue_recovery(p_class uuid,p_user uuid) returns text language sql set search_path='' as $$ select ww_private.issue_recovery(p_class, p_user); $$;
create function public.ww_reserve_recovery(p_username text,p_token text,p_lease uuid) returns uuid language sql set search_path='' as $$ select ww_private.reserve_recovery(p_username, p_token, p_lease); $$;
create function public.ww_finish_recovery(p_user uuid,p_lease uuid,p_success boolean) returns void language sql set search_path='' as $$ select ww_private.finish_recovery(p_user, p_lease, p_success); $$;
create function public.ww_consume_quota(p_key text,p_limit int,p_seconds int) returns boolean language sql set search_path='' as $$ select ww_private.consume_quota(p_key, p_limit, p_seconds); $$;
revoke all on all functions in schema ww_private from public, anon, authenticated;
grant execute on function ww_private.actor() to authenticated, anon;
grant execute on function ww_private.teacher() to authenticated, anon;
grant execute on function ww_private.owns_class(uuid) to authenticated, anon;
grant execute on function ww_private.in_class(uuid) to authenticated, anon;
grant execute on function ww_private.owns_activity(uuid) to authenticated, anon;
grant execute on function ww_private.can_activity(uuid) to authenticated, anon;
grant execute on function ww_private.can_thread(uuid) to authenticated, anon;
grant execute on function ww_private.word_count(text) to authenticated, anon;
revoke all on function public.ww_profile_save(text) from public, anon, authenticated;
grant execute on function public.ww_profile_save(text), ww_private.profile_save(text) to authenticated;
revoke all on function public.ww_class_save(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.ww_class_save(uuid, text, boolean), ww_private.class_save(uuid, text, boolean) to authenticated;
revoke all on function public.ww_invite_students(uuid, text[]) from public, anon, authenticated;
grant execute on function public.ww_invite_students(uuid, text[]), ww_private.invite_students(uuid, text[]) to authenticated;
revoke all on function public.ww_classroom(uuid) from public, anon, authenticated;
grant execute on function public.ww_classroom(uuid), ww_private.classroom(uuid) to authenticated;
revoke all on function public.ww_member_save(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.ww_member_save(uuid, uuid, boolean), ww_private.member_save(uuid, uuid, boolean) to authenticated;
revoke all on function public.ww_invite_revoke(uuid) from public, anon, authenticated;
grant execute on function public.ww_invite_revoke(uuid), ww_private.invite_revoke(uuid) to authenticated;
revoke all on function public.ww_activity_save(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.ww_activity_save(uuid, jsonb), ww_private.activity_save(uuid, jsonb) to authenticated;
revoke all on function public.ww_activity(uuid, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.ww_activity(uuid, timestamptz, uuid), ww_private.activity(uuid, timestamptz, uuid) to authenticated;
revoke all on function public.ww_start_story(uuid, uuid, text, text, uuid, int) from public, anon, authenticated;
grant execute on function public.ww_start_story(uuid, uuid, text, text, uuid, int), ww_private.start_story(uuid, uuid, text, text, uuid, int) to authenticated;
revoke all on function public.ww_append_story(uuid, text, int, uuid) from public, anon, authenticated;
grant execute on function public.ww_append_story(uuid, text, int, uuid), ww_private.append_story(uuid, text, int, uuid) to authenticated;
revoke all on function public.ww_edit_segment(uuid, text, int) from public, anon, authenticated;
grant execute on function public.ww_edit_segment(uuid, text, int), ww_private.edit_segment(uuid, text, int) to authenticated;
revoke all on function public.ww_story(uuid, int) from public, anon, authenticated;
grant execute on function public.ww_story(uuid, int), ww_private.story(uuid, int) to anon, authenticated;
revoke all on function public.ww_public_library(timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.ww_public_library(timestamptz, uuid), ww_private.public_library(timestamptz, uuid) to anon, authenticated;
revoke all on function public.ww_draft_save(text, uuid, text, text, uuid, int) from public, anon, authenticated;
grant execute on function public.ww_draft_save(text, uuid, text, text, uuid, int), ww_private.draft_save(text, uuid, text, text, uuid, int) to authenticated;
revoke all on function public.ww_draft_read(text, uuid) from public, anon, authenticated;
grant execute on function public.ww_draft_read(text, uuid), ww_private.draft_read(text, uuid) to authenticated;
revoke all on function public.ww_review_segment(uuid, int, text, text, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.ww_review_segment(uuid, int, text, text, jsonb, uuid[]), ww_private.review_segment(uuid, int, text, text, jsonb, uuid[]) to authenticated;
revoke all on function public.ww_review_queue(uuid, timestamptz, uuid, boolean) from public, anon, authenticated;
grant execute on function public.ww_review_queue(uuid, timestamptz, uuid, boolean), ww_private.review_queue(uuid, timestamptz, uuid, boolean) to authenticated;
revoke all on function public.ww_report_segment(uuid, text) from public, anon, authenticated;
grant execute on function public.ww_report_segment(uuid, text), ww_private.report_segment(uuid, text) to authenticated;
revoke all on function public.ww_moderate(uuid, uuid, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.ww_moderate(uuid, uuid, boolean, boolean, boolean), ww_private.moderate(uuid, uuid, boolean, boolean, boolean) to authenticated;
revoke all on function public.ww_reports(uuid) from public, anon, authenticated;
grant execute on function public.ww_reports(uuid), ww_private.reports(uuid) to authenticated;
revoke all on function public.ww_metrics(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.ww_metrics(uuid, timestamptz), ww_private.metrics(uuid, timestamptz) to authenticated;
revoke all on function public.ww_standards_save(jsonb) from public, anon, authenticated;
grant execute on function public.ww_standards_save(jsonb), ww_private.standards_save(jsonb) to authenticated;
revoke all on function public.ww_subscribe(uuid, boolean) from public, anon, authenticated;
grant execute on function public.ww_subscribe(uuid, boolean), ww_private.subscribe(uuid, boolean) to authenticated;
revoke all on function public.ww_feed() from public, anon, authenticated;
grant execute on function public.ww_feed(), ww_private.feed() to authenticated;
revoke all on function public.ww_reserve_invite(text, text, uuid) from public, anon, authenticated;
grant execute on function public.ww_reserve_invite(text, text, uuid), ww_private.reserve_invite(text, text, uuid) to service_role;
revoke all on function public.ww_finish_invite(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.ww_finish_invite(uuid, uuid, uuid, text), ww_private.finish_invite(uuid, uuid, uuid, text) to service_role;
revoke all on function public.ww_release_invite(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ww_release_invite(uuid, uuid), ww_private.release_invite(uuid, uuid) to service_role;
revoke all on function public.ww_issue_recovery(uuid, uuid) from public, anon, authenticated;
grant execute on function public.ww_issue_recovery(uuid, uuid), ww_private.issue_recovery(uuid, uuid) to authenticated;
revoke all on function public.ww_reserve_recovery(text, text, uuid) from public, anon, authenticated;
grant execute on function public.ww_reserve_recovery(text, text, uuid), ww_private.reserve_recovery(text, text, uuid) to service_role;
revoke all on function public.ww_finish_recovery(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.ww_finish_recovery(uuid, uuid, boolean), ww_private.finish_recovery(uuid, uuid, boolean) to service_role;
revoke all on function public.ww_consume_quota(text, int, int) from public, anon, authenticated;
grant execute on function public.ww_consume_quota(text, int, int), ww_private.consume_quota(text, int, int) to service_role;
revoke all on all tables in schema ww_private from public,anon,authenticated;
create function public.ww_home() returns jsonb language sql set search_path='' as $$ select ww_private.home(); $$;
revoke all on function public.ww_home() from public,anon,authenticated;
grant execute on function public.ww_home(),ww_private.home() to authenticated;
grant all on all tables in schema ww_private to service_role;
grant execute on all functions in schema ww_private to service_role;
commit;
