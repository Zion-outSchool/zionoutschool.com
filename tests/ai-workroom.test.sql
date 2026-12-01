-- Run against a disposable database after applying the Workroom base, queue, and attachment schemas.
begin;

do $$
declare
    table_name text;
begin
    foreach table_name in array array[
        'workroom_jobs', 'workroom_references', 'workroom_revisions', 'workroom_unlocks',
        'workroom_unlock_attempts', 'workroom_schedules'
    ] loop
        if has_table_privilege('anon', 'public.' || table_name, 'select')
           or has_table_privilege('authenticated', 'public.' || table_name, 'select,insert,update,delete') then
            raise exception 'Browser role can access %', table_name;
        end if;
    end loop;
    if has_function_privilege('authenticated', 'public.workroom_portal_session(uuid,uuid)', 'execute')
       or has_function_privilege('authenticated', 'public.workroom_claim_job()', 'execute')
       or has_function_privilege('anon', 'public.workroom_review_job(uuid,integer,uuid,text)', 'execute') then
        raise exception 'Browser role can call the protected API functions directly';
    end if;
end;
$$;

insert into public.portal_users (id, active, role) values
    ('10000000-0000-0000-0000-000000000001', true, 'admin'),
    ('10000000-0000-0000-0000-000000000002', true, 'teacher'),
    ('10000000-0000-0000-0000-000000000003', false, 'admin');
insert into auth.sessions (id, user_id, not_after) values
    ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', null),
    ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', null),
    ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', null),
    ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001', now() - interval '1 hour');

grant select on public.portal_users to service_role;
set local role service_role;

do $$
declare
    admin uuid := '10000000-0000-0000-0000-000000000001';
    teacher uuid := '10000000-0000-0000-0000-000000000002';
    inactive uuid := '10000000-0000-0000-0000-000000000003';
    portal_session uuid := '20000000-0000-0000-0000-000000000001';
    job public.workroom_jobs%rowtype;
    delayed_id uuid;
    active_job public.workroom_jobs%rowtype;
begin
    if not public.workroom_portal_session(admin, portal_session)
       or public.workroom_portal_session(teacher, '20000000-0000-0000-0000-000000000002')
       or public.workroom_portal_session(inactive, '20000000-0000-0000-0000-000000000003')
       or public.workroom_portal_session(admin, '20000000-0000-0000-0000-000000000004')
       or public.workroom_portal_session(admin, '20000000-0000-0000-0000-000000000002') then
        raise exception 'Portal roles and session binding failed';
    end if;

    for attempt in 1..5 loop
        if not public.workroom_reserve_attempt(admin) then raise exception 'Attempt % denied', attempt; end if;
    end loop;
    if public.workroom_reserve_attempt(admin) then raise exception 'Rate limit did not apply'; end if;
    update public.workroom_unlock_attempts set window_start = now() - interval '15 minutes' where admin_id = admin;
    if not public.workroom_reserve_attempt(admin) then raise exception 'Rate limit failed to reset'; end if;

    insert into public.workroom_references(title, category, owner, effective_on, content, status, use_for_ai) values
        ('Tuition', 'Policy', 'Finance', current_date, 'Approved effective tuition', 'approved', true),
        ('Tuition', 'Policy', 'Finance', current_date + 1, 'Future tuition', 'approved', true),
        ('Tuition', 'Policy', 'Finance', current_date, 'Private tuition', 'approved', false),
        ('Tuition', 'Policy', 'Finance', current_date, 'Retired tuition', 'retired', true);
    if (select array_agg(content) from public.workroom_select_references('tuition')) is distinct from array['Approved effective tuition'] then
        raise exception 'AI source eligibility failed';
    end if;

    insert into public.workroom_schedules(title, assignment, workflow, interval_days, next_at, created_by) values
        ('Due', 'Draft a fictional reply', 'family', 7, now() - interval '15 days', admin),
        ('Disabled admin', 'Draft an update', 'family', 1, now(), inactive);
    if public.workroom_queue_schedules() <> 1 or public.workroom_queue_schedules() <> 0 then
        raise exception 'Recurring assignments must queue once, skip backfill and require an active admin';
    end if;

    select * into job from public.workroom_claim_job();
    if not found or job.title <> 'Due' or job.status <> 'running' or job.lease is null then
        raise exception 'Job was not claimed';
    end if;
    if exists(select 1 from public.workroom_claim_job()) then raise exception 'Running job claimed twice'; end if;
    if public.workroom_complete_job(job.id, gen_random_uuid(), 'Invalid attempt')
       or not public.workroom_complete_job(job.id, job.lease, 'AI draft') then
        raise exception 'Lease did not protect completion';
    end if;
    if public.workroom_review_job(job.id, 1, teacher, null)
       or not public.workroom_review_job(job.id, 1, admin, 'Human-edited draft')
       or public.workroom_review_job(job.id, 1, admin, null)
       or not public.workroom_review_job(job.id, 2, admin, null) then
        raise exception 'Approval allowed wrong role, state or version';
    end if;
    if not exists (select 1 from public.workroom_revisions
                   where job_id = job.id and version = 2 and approved_by = admin and approved_at is not null)
       or not exists (select 1 from public.workroom_revisions where job_id = job.id and version = 1 and draft = 'AI draft') then
        raise exception 'The approval and saved draft history were not retained';
    end if;

    insert into public.workroom_jobs(title, assignment, workflow, created_by, available_at, attachments)
    values ('Delayed', 'Wait for provider retry', 'other', admin, now() + interval '1 minute',
        '[{"name":"notes.txt","text":"First","base64":"Rmlyc3Q="},
          {"name":"notes.txt","text":"Second","base64":"U2Vjb25k"}]')
    returning id into delayed_id;
    if exists(select 1 from public.workroom_claim_job()) then
        raise exception 'A future retry was claimed early';
    end if;
    update public.workroom_jobs set available_at = now() where id = delayed_id;
    select * into active_job from public.workroom_claim_job();
    if not found or active_job.id <> delayed_id then raise exception 'Due retry was not claimed'; end if;
    if active_job.attachment_names is distinct from '["notes.txt","notes.txt"]'::jsonb
       or active_job.attachments->1->>'base64' is distinct from 'U2Vjb25k' then
        raise exception 'Assignment attachments did not retain their names and order';
    end if;
    update public.workroom_jobs set status = 'canceled', lease = null, lease_until = null
    where id = delayed_id and status in ('queued', 'running');
    if public.workroom_complete_job(delayed_id, active_job.lease, 'Stale worker draft')
       or exists(select 1 from public.workroom_claim_job()) then
        raise exception 'Canceled assignment could still be processed';
    end if;
    delete from public.workroom_jobs where id = job.id;
    if exists(select 1 from public.workroom_revisions where job_id = job.id)
       or not exists(select 1 from public.workroom_jobs where id = delayed_id and status = 'canceled') then
        raise exception 'Deletion failed to remove just the selected assignment and its revisions';
    end if;
end;
$$;

rollback;
