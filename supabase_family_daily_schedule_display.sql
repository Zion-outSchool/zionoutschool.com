begin;

create table if not exists public.family_daily_schedule (
    id integer primary key check (id = 1),
    schedule jsonb not null check (jsonb_typeof(schedule) = 'array' and jsonb_array_length(schedule) > 0)
);

alter table public.family_daily_schedule enable row level security;
revoke all on public.family_daily_schedule from public, anon, authenticated;
grant select on public.family_daily_schedule to authenticated;
grant select, insert, update, delete on public.family_daily_schedule to service_role;

drop policy if exists family_daily_schedule_display_read on public.family_daily_schedule;
create policy family_daily_schedule_display_read on public.family_daily_schedule for select to authenticated using (
    (select public.current_portal_role()) = 'family'
);

notify pgrst, 'reload schema';

commit;
