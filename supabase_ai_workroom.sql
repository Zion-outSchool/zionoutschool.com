begin;

create table public.workroom_unlocks (
    token_hash text primary key,
    admin_id uuid not null,
    portal_session uuid not null,
    password_version text not null,
    expires_at timestamptz not null
);

create table public.workroom_unlock_attempts (
    admin_id uuid primary key,
    window_start timestamptz not null,
    attempts integer not null
);

create table public.workroom_references (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    category text not null,
    owner text not null,
    effective_on date not null,
    content text not null,
    use_for_ai boolean not null default false,
    status text not null default 'draft' check (status in ('draft', 'approved', 'retired')),
    created_by uuid,
    created_at timestamptz not null default now(),
    approved_by uuid,
    approved_at timestamptz
);

create table public.workroom_jobs (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    assignment text not null,
    search_query text,
    workflow text not null,
    created_by uuid not null,
    created_at timestamptz not null default now(),
    status text not null default 'queued'
        check (status in ('queued', 'running', 'failed', 'review', 'approved')),
    attachment_name text,
    attachment_text text,
    attachment_data text,
    sources jsonb,
    stages text[],
    contributions jsonb not null default '[]',
    current_version integer,
    failure text,
    lease uuid,
    lease_until timestamptz,
    attempts integer not null default 0
);

create table public.workroom_schedules (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    assignment text not null,
    workflow text not null,
    interval_days integer not null check (interval_days in (1, 7)),
    next_at timestamptz not null,
    created_by uuid not null,
    active boolean not null default true
);

create index workroom_schedules_due on public.workroom_schedules(next_at) where active;

create index workroom_jobs_queue on public.workroom_jobs (created_at)
    where status in ('queued', 'running');

create table public.workroom_revisions (
    job_id uuid not null references public.workroom_jobs(id) on delete cascade,
    version integer not null,
    draft text not null,
    created_by uuid,
    created_at timestamptz not null default now(),
    approved_by uuid,
    approved_at timestamptz,
    primary key (job_id, version)
);

alter table public.workroom_unlocks enable row level security;
alter table public.workroom_unlock_attempts enable row level security;
alter table public.workroom_references enable row level security;
alter table public.workroom_jobs enable row level security;
alter table public.workroom_revisions enable row level security;
alter table public.workroom_schedules enable row level security;

revoke all on public.workroom_unlocks, public.workroom_unlock_attempts, public.workroom_references,
    public.workroom_jobs, public.workroom_revisions, public.workroom_schedules from public, anon, authenticated;
grant select, insert, update, delete on public.workroom_unlocks, public.workroom_unlock_attempts,
    public.workroom_references, public.workroom_jobs, public.workroom_revisions, public.workroom_schedules to service_role;

create function public.workroom_portal_session(p_admin uuid, p_session uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
    select exists (
        select 1
        from auth.sessions s
        join public.portal_users p on p.id = s.user_id
        where s.id = p_session and p.id = p_admin and p.active and p.role = 'admin'
            and (s.not_after is null or s.not_after > now())
    );
$$;

-- Reserve an attempt atomically before comparing the password.
create function public.workroom_reserve_attempt(p_admin uuid)
returns boolean language sql set search_path = ''
as $$
    with attempt as (
        insert into public.workroom_unlock_attempts as a values (p_admin, now(), 1)
        on conflict (admin_id) do update
        set attempts = case when a.window_start <= now() - interval '15 minutes' then 1 else a.attempts + 1 end,
            window_start = case when a.window_start <= now() - interval '15 minutes' then now() else a.window_start end
        where a.attempts < 5 or a.window_start <= now() - interval '15 minutes'
        returning admin_id
    )
    select exists(select 1 from attempt);
$$;

insert into public.workroom_references(title, category, owner, effective_on, use_for_ai, content)
values
    ('Family inquiry reply checklist', 'Template', 'Enrollment and Family Partnership', current_date, true,
     'Address the family’s question. Offer the next step using approved guidance. Mark visit dates, placement and commitments for staff confirmation. Review the draft before replying.'),
    ('School communication review checklist', 'Editorial guidance', 'Records and Policy', current_date, true,
     'Write in a way that reflects Zion’s Christ-centered purpose, Reason & Revelation, and partnership with parents. Verify factual claims and dates against approved references. Use only the identifying details needed for the assignment.');

create function public.workroom_list_references(p_query text, p_start integer)
returns setof public.workroom_references language sql stable set search_path = ''
as $$
    select r.* from public.workroom_references r
    where p_query = '' or strpos(lower(r.title || ' ' || r.category || ' ' || r.content), lower(p_query)) > 0
    order by r.created_at desc, r.id desc
    offset p_start limit 21;
$$;

create function public.workroom_select_references(p_assignment text)
returns setof public.workroom_references language sql stable set search_path = ''
as $$
    with terms as (
        select unnest(tsvector_to_array(to_tsvector('english', p_assignment))) as term
    )
    select r.* from public.workroom_references r
    where r.status = 'approved' and r.use_for_ai and r.effective_on <= current_date
      and exists (
          select 1 from terms
          where terms.term = any(tsvector_to_array(to_tsvector('english', r.title || ' ' || r.category || ' ' || r.content)))
      )
    order by (
        select count(*) from terms
        where terms.term = any(tsvector_to_array(to_tsvector('english', r.title || ' ' || r.category)))
    ) desc, (
        select count(*) from terms
        where terms.term = any(tsvector_to_array(to_tsvector('english', r.content)))
    ) desc, r.effective_on desc, r.created_at desc
    limit 6;
$$;

create function public.workroom_queue_schedules()
returns integer language sql set search_path = ''
as $$
    with due as (
        select s.id from public.workroom_schedules s
        join public.portal_users p on p.id = s.created_by and p.active and p.role = 'admin'
        where s.active and s.next_at <= now()
        order by s.next_at limit 10 for update of s skip locked
    ), advanced as (
        update public.workroom_schedules s
        set next_at = s.next_at + (
            (floor(extract(epoch from (now() - s.next_at)) / (s.interval_days * 86400)) + 1)
            * (s.interval_days * interval '24 hours'))
        from due where s.id = due.id
        returning s.*
    ), queued as (
        insert into public.workroom_jobs(title, assignment, workflow, created_by)
        select title, assignment, workflow, created_by from advanced
        returning id
    )
    select count(*)::integer from queued;
$$;

create function public.workroom_claim_job()
returns setof public.workroom_jobs language plpgsql set search_path = ''
as $$
begin
    delete from public.workroom_unlocks where expires_at <= now();
    update public.workroom_jobs
        set status = 'failed', failure = 'The background worker stopped. Retry this assignment.',
            lease = null, lease_until = null
        where status = 'running' and lease_until <= now() and attempts >= 3;

    return query
    with ready as (
        select j.id from public.workroom_jobs j
        where j.status = 'queued' or (j.status = 'running' and j.lease_until <= now())
        order by j.created_at
        limit 1 for update skip locked
    )
    update public.workroom_jobs j
        set status = 'running', attempts = j.attempts + 1, lease = gen_random_uuid(),
            lease_until = now() + interval '4 minutes'
        from ready where j.id = ready.id
        returning j.*;
end;
$$;

create function public.workroom_complete_job(p_id uuid, p_lease uuid, p_draft text)
returns boolean language plpgsql set search_path = ''
as $$
begin
    update public.workroom_jobs set status = 'review', current_version = 1, lease = null, lease_until = null
    where id = p_id and lease = p_lease and status = 'running';
    if not found then return false; end if;
    insert into public.workroom_revisions(job_id, version, draft) values (p_id, 1, p_draft);
    return true;
end;
$$;

create function public.workroom_review_job(p_id uuid, p_version integer, p_admin uuid, p_draft text)
returns boolean language plpgsql set search_path = ''
as $$
declare
    job public.workroom_jobs%rowtype;
begin
    select * into job from public.workroom_jobs where id = p_id for update;
    if not found or job.current_version is distinct from p_version or job.status not in ('review', 'approved')
        or not exists (select 1 from public.portal_users where id = p_admin and active and role = 'admin')
    then return false; end if;

    if p_draft is null then
        if job.status <> 'review' then return false; end if;
        update public.workroom_revisions set approved_by = p_admin, approved_at = now()
        where job_id = p_id and version = p_version;
        update public.workroom_jobs set status = 'approved' where id = p_id;
    else
        insert into public.workroom_revisions(job_id, version, draft, created_by)
        values (p_id, p_version + 1, p_draft, p_admin);
        update public.workroom_jobs set current_version = p_version + 1, status = 'review' where id = p_id;
    end if;
    return true;
end;
$$;

revoke all on function public.workroom_portal_session(uuid, uuid), public.workroom_reserve_attempt(uuid),
    public.workroom_list_references(text, integer), public.workroom_select_references(text),
    public.workroom_queue_schedules(), public.workroom_claim_job(), public.workroom_complete_job(uuid, uuid, text),
    public.workroom_review_job(uuid, integer, uuid, text) from public, anon, authenticated;
grant execute on function public.workroom_portal_session(uuid, uuid), public.workroom_reserve_attempt(uuid),
    public.workroom_list_references(text, integer), public.workroom_select_references(text),
    public.workroom_queue_schedules(), public.workroom_claim_job(), public.workroom_complete_job(uuid, uuid, text),
    public.workroom_review_job(uuid, integer, uuid, text) to service_role;

commit;
