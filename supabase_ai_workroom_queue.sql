begin;

alter table public.workroom_jobs
    add column if not exists available_at timestamptz not null default now();

alter table public.workroom_jobs drop constraint if exists workroom_jobs_status_check;
alter table public.workroom_jobs add constraint workroom_jobs_status_check
    check (status in ('queued', 'running', 'failed', 'review', 'approved', 'canceled'));

create or replace function public.workroom_claim_job()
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
        where (j.status = 'queued' and j.available_at <= now())
           or (j.status = 'running' and j.lease_until <= now())
        order by j.created_at
        limit 1 for update skip locked
    )
    update public.workroom_jobs j
        set status = 'running', attempts = j.attempts + 1, failure = null, lease = gen_random_uuid(),
            lease_until = now() + interval '4 minutes'
        from ready where j.id = ready.id
        returning j.*;
end;
$$;

notify pgrst, 'reload schema';

commit;
